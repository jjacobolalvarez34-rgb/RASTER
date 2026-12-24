package com.mamutherd.raster

import android.content.Context
import android.net.ConnectivityManager
import android.os.Build
import java.io.File
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket

/**
 * Arranca el servidor de RASTER (el mismo de dist/raster/server.mjs) con nodejs-mobile.
 * Node solo puede arrancar una vez por proceso: si la pantalla se vuelve a abrir, se
 * reutiliza el servidor que ya corre.
 */
object NodeRunner {
    init {
        System.loadLibrary("node")
        System.loadLibrary("native-lib")
    }

    private external fun setEnv(name: String, value: String)
    private external fun startNode(arguments: Array<String>): Int

    @Volatile
    var port = 0
        private set

    @Volatile
    var host: String? = null
        private set

    lateinit var dataDir: File
        private set

    private var started = false

    /** Copia los archivos (si la app cambió), elige puerto y arranca Node en su propio hilo. */
    @Synchronized
    fun start(context: Context): Int {
        if (started) return port
        val app = context.applicationContext
        val rasterDir = prepareFiles(app)
        dataDir = File(app.filesDir, "datos").apply { mkdirs() }
        port = freePort(3001)
        host = lanAddress(app)

        setEnv("RASTER_PORT", port.toString())
        setEnv("RASTER_PROD", "1")
        setEnv("RASTER_PUBLIC_DIR", File(rasterDir, "public").absolutePath)
        setEnv("RASTER_DATA_DIR", dataDir.absolutePath)
        setEnv("RASTER_NODE_LOG", NodeLog.file(app).absolutePath)
        NodeLog.trimErrors(app)
        setEnv("RASTER_NODE_ERR", NodeLog.errors(app).absolutePath)
        host?.let { setEnv("RASTER_HOST", it) }

        // Qué APK le toca a este aparato cuando sale una versión nueva (D-119).
        setEnv(
            "RASTER_UPDATE_KIND",
            when (Build.SUPPORTED_ABIS.firstOrNull()) {
                "arm64-v8a" -> "android-64"
                "armeabi-v7a" -> "android-32"
                else -> "android-otro"
            },
        )

        // boot.cjs anota los errores y no deja que Node cierre la app; él carga server.mjs.
        val script = File(rasterDir, "boot.cjs").absolutePath
        // Pila grande: V8 la necesita para el hilo principal de Node.
        Thread(null, { startNode(arrayOf("node", script)) }, "raster-node", 8L * 1024 * 1024).start()
        started = true
        return port
    }

    /** Clave del panel del operador (la escribe el servidor al arrancar). */
    fun operatorKey(): String? = runCatching { File(dataDir, "operator-key").readText().trim() }.getOrNull()

    /** Copia assets/raster a la memoria de la app la primera vez y cada vez que se actualiza la app. */
    private fun prepareFiles(context: Context): File {
        val target = File(context.filesDir, "raster")
        val info = context.packageManager.getPackageInfo(context.packageName, 0)
        val stamp = "${info.lastUpdateTime}"
        val marker = File(target, ".version")
        if (marker.exists() && marker.readText() == stamp) return target
        target.deleteRecursively()
        copyAssets(context, "raster", target)
        marker.writeText(stamp)
        return target
    }

    private fun copyAssets(context: Context, path: String, dest: File) {
        val children = context.assets.list(path).orEmpty()
        if (children.isEmpty()) {
            dest.parentFile?.mkdirs()
            context.assets.open(path).use { input -> dest.outputStream().use { input.copyTo(it) } }
            return
        }
        dest.mkdirs()
        for (child in children) copyAssets(context, "$path/$child", File(dest, child))
    }

    private fun freePort(preferred: Int): Int {
        for (p in preferred until preferred + 20) {
            val ok = runCatching {
                ServerSocket().use { it.reuseAddress = true; it.bind(InetSocketAddress(p)) }
            }.isSuccess
            if (ok) return p
        }
        return preferred
    }

    /**
     * IP de este aparato en la red local, para el QR. Node no la puede leer en Android 11+,
     * así que la da la app. Primero la red activa (wifi o cable); si no hay (por ejemplo, el
     * celular comparte su propia zona wifi), la primera dirección privada que encuentre.
     */
    private fun lanAddress(context: Context): String? {
        val cm = context.getSystemService(ConnectivityManager::class.java)
        if (Build.VERSION.SDK_INT >= 23) {
            val props = cm?.activeNetwork?.let { cm.getLinkProperties(it) }
            props?.linkAddresses
                ?.map { it.address }
                ?.firstOrNull { it is Inet4Address && it.isSiteLocalAddress }
                ?.let { return it.hostAddress }
        }
        val candidates = runCatching { NetworkInterface.getNetworkInterfaces().toList() }.getOrDefault(emptyList())
            .filter { it.isUp && !it.isLoopback }
            .flatMap { nif -> nif.inetAddresses.toList().map { nif.name to it } }
            .filter { (_, a) -> a is Inet4Address && a.isSiteLocalAddress }
        return candidates.maxByOrNull { (name, a) ->
            var s = 0
            if (a.hostAddress?.startsWith("192.168.") == true) s += 30
            if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan")) s += 10
            if (name.startsWith("eth")) s += 8
            s
        }?.second?.hostAddress
    }
}

/** Registro de Node, aparte de NodeRunner para poder leerlo sin cargar Node. */
object NodeLog {
    /** Archivo donde queda lo que imprime Node (lo escribe native-lib.cpp). */
    fun file(context: Context): File = File(context.filesDir, "node.log")

    /** Últimas líneas de lo que imprimió Node (para mostrar si algo falla). */
    fun tail(context: Context, lines: Int = 25): String =
        runCatching { file(context).readLines().takeLast(lines).joinToString("\n") }.getOrDefault("")

    /** Errores del servidor (los anota boot.cjs; sobreviven aunque la app se cierre). */
    fun errors(context: Context): File = File(context.filesDir, "node-errores.txt")

    fun errorsTail(context: Context, lines: Int = 30): String =
        runCatching { errors(context).readLines().takeLast(lines).joinToString("\n") }.getOrDefault("")

    /** Que el archivo de errores no crezca sin fin. */
    fun trimErrors(context: Context) {
        val f = errors(context)
        if (f.length() > 64 * 1024) runCatching { f.writeText(errorsTail(context, 60) + "\n") }
    }
}
