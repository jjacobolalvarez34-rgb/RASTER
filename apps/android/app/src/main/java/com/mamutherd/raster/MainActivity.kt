package com.mamutherd.raster

import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.app.AlertDialog
import android.app.ApplicationExitInfo
import android.os.Build
import java.io.File
import android.app.Presentation
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.graphics.Typeface
import android.hardware.display.DisplayManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Display
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.Manifest
import android.content.pm.PackageManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import java.net.HttpURLConnection
import java.net.URL

/**
 * RASTER para Android (D-017).
 *
 * - Proyector Android, Android TV o TV box: la pantalla de RASTER ocupa todo.
 * - Celular conectado a un televisor o proyector (cable HDMI o pantalla inalámbrica):
 *   la pantalla de RASTER sale por el televisor y el celular queda como panel del operador.
 *
 * El servidor corre adentro (NodeRunner). Sin internet: los celulares de los jugadores
 * entran por la red local escaneando el QR, igual que en el computador.
 */
class MainActivity : Activity() {
    private val main = Handler(Looper.getMainLooper())
    private lateinit var web: WebView
    private lateinit var status: TextView
    private var base: String? = null
    private var wall: WallPresentation? = null
    private val displays by lazy { getSystemService(DisplayManager::class.java) }

    private val displayListener = object : DisplayManager.DisplayListener {
        override fun onDisplayAdded(displayId: Int) = arrange()
        override fun onDisplayRemoved(displayId: Int) = arrange()
        override fun onDisplayChanged(displayId: Int) = Unit
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        web = makeWebView(this, { quitApp() }, { UpdateInstaller.start(this) })
        status = TextView(this).apply {
            text = "RASTER\n\nArrancando…"
            setTextColor(Color.rgb(242, 242, 242))
            typeface = Typeface.MONOSPACE
            textSize = 22f
            gravity = Gravity.CENTER
            setBackgroundColor(Color.BLACK)
        }
        setContentView(FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            addView(web)
            addView(status)
        })
        // Mantener presionado (pantalla táctil): ver la dirección y la clave del panel.
        web.setOnLongClickListener { showOperatorAccess(); true }
        hideSystemBars()

        // Si la app se cayó la vez anterior, mostrar por qué antes de volver a arrancar.
        installCrashRecorder()
        val previous = previousCrash()
        if (previous != null) {
            status.text = "RASTER se cerró la última vez.\nMándale una foto de esto a soporte.\n\n$previous\n\nToca la pantalla para intentar de nuevo."
            status.textSize = 13f
            status.gravity = Gravity.START or Gravity.CENTER_VERTICAL
            status.setPadding(48, 48, 48, 48)
            status.isClickable = true
            status.isFocusable = true
            status.setOnClickListener {
                status.setOnClickListener(null)
                status.textSize = 22f
                status.gravity = Gravity.CENTER
                status.text = "RASTER\n\nArrancando…"
                bootServer()
            }
            status.requestFocus()
            return
        }
        bootServer()
    }

    /** Guarda en un archivo cualquier error de la app (Kotlin) antes de que Android la cierre. */
    private fun installCrashRecorder() {
        val previousHandler = Thread.getDefaultUncaughtExceptionHandler()
        val file = File(filesDir, "error-app.txt")
        Thread.setDefaultUncaughtExceptionHandler { thread, err ->
            runCatching { file.writeText("Hilo " + thread.name + ":\n" + err.stackTraceToString().take(4000)) }
            previousHandler?.uncaughtException(thread, err)
        }
    }

    /** Qué pasó la última vez, si la app terminó mal (null si todo bien). */
    private fun previousCrash(): String? {
        val parts = mutableListOf<String>()
        val appError = File(filesDir, "error-app.txt")
        if (appError.exists()) {
            parts += appError.readText()
            appError.delete()
        }
        if (Build.VERSION.SDK_INT >= 30) {
            val am = getSystemService(ActivityManager::class.java)
            val last = am?.getHistoricalProcessExitReasons(packageName, 0, 1)?.firstOrNull()
            val bad = setOf(
                ApplicationExitInfo.REASON_CRASH,
                ApplicationExitInfo.REASON_CRASH_NATIVE,
                ApplicationExitInfo.REASON_EXIT_SELF,
                ApplicationExitInfo.REASON_SIGNALED,
                ApplicationExitInfo.REASON_ANR,
                ApplicationExitInfo.REASON_INITIALIZATION_FAILURE,
            )
            val seenFile = File(filesDir, "ultima-salida-vista")
            val seen = runCatching { seenFile.readText().toLong() }.getOrDefault(0L)
            if (last != null && last.timestamp > seen && last.reason in bad) {
                seenFile.writeText(last.timestamp.toString())
                parts += "Motivo: " + last.reason + " (" + (last.description ?: "sin detalle") + "), estado " + last.status
            }
        }
        if (parts.isEmpty()) return null
        val node = NodeLog.tail(this)
        if (node.isNotBlank()) parts += "Servidor (últimas líneas):\n" + node
        val errors = NodeLog.errorsTail(this, 20)
        if (errors.isNotBlank()) parts += "Errores del servidor:\n" + errors
        return parts.joinToString("\n\n")
    }

    private fun bootServer() {
        Thread {
            val port = runCatching { NodeRunner.start(this) }.getOrElse { err ->
                main.post { status.text = "RASTER\n\nNo pudo arrancar:\n${err.message}" }
                return@Thread
            }
            val url = "http://localhost:$port"
            if (waitForServer(url)) {
                main.post {
                    base = url
                    status.visibility = View.GONE
                    arrange()
                }
            } else {
                val node = NodeLog.tail(this, 10)
                val errors = NodeLog.errorsTail(this, 25)
                main.post {
                    status.textSize = 12f
                    status.gravity = Gravity.START or Gravity.CENTER_VERTICAL
                    status.setPadding(48, 48, 48, 48)
                    status.text = "RASTER\n\nEl servidor no arrancó (puerto $port). Mándale una foto de esto a soporte.\n\n$errors\n\n$node"
                }
            }
        }.start()
    }

    override fun onResume() {
        super.onResume()
        displays.registerDisplayListener(displayListener, main)
        hideSystemBars()
        arrange()
    }

    override fun onPause() {
        displays.unregisterDisplayListener(displayListener)
        super.onPause()
    }

    override fun onDestroy() {
        wall?.dismiss()
        wall = null
        super.onDestroy()
    }

    /** Con pantalla externa: la pared allá y el panel aquí. Sin pantalla externa: la pared aquí. */
    private fun arrange() {
        val url = base ?: return
        val external = displays.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION).firstOrNull()
        if (external != null) {
            if (wall?.display?.displayId != external.displayId) {
                wall?.dismiss()
                wall = WallPresentation(this, external, "$url/", { quitApp() }, { UpdateInstaller.start(this) }).also { it.show() }
            }
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            val key = NodeRunner.operatorKey()
            val panel = if (key != null) "$url/c/operador/?key=$key" else "$url/c/operador/"
            if (web.url?.contains("/c/operador/") != true) web.loadUrl(panel)
        } else {
            wall?.dismiss()
            wall = null
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            if (web.url == null || web.url?.contains("/c/operador/") == true) web.loadUrl("$url/")
        }
    }

    /**
     * Botón de menú del control remoto: muestra cómo abrir el panel desde otro celular.
     * Se ve en la pared, por eso solo aparece cuando se pide y se cierra solo.
     */
    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_MENU || keyCode == KeyEvent.KEYCODE_SETTINGS) {
            showOperatorAccess()
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    private fun showOperatorAccess() {
        val port = NodeRunner.port.takeIf { it > 0 } ?: return
        val host = NodeRunner.host ?: "esta-ip"
        val key = NodeRunner.operatorKey() ?: "(todavía no)"
        val dialog = AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("Panel del operador")
            .setMessage("En tu celular (misma red wifi), abre:\n\n$host:$port/c/operador/\n\nClave: $key\n\nSe cierra solo en 20 segundos.")
            .setPositiveButton("Cerrar", null)
            .show()
        main.postDelayed({ if (dialog.isShowing) dialog.dismiss() }, 20_000)
    }

    /**
     * Atrás de Android: la página decide (juego → catálogo → inicio). En el inicio, la app pasa
     * a segundo plano sin cerrarse (el servidor sigue y la sala no se pierde).
     * Con pantalla externa, aquí está el panel del operador: atrás solo lo manda a segundo plano.
     */
    @Suppress("DEPRECATION")
    // RASTER VISUAL (Etapa 4): respuesta al permiso de micrófono que pidió la página.
    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != REQ_MIC) return
        val req = pendingMic ?: return
        pendingMic = null
        if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) req.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) else req.deny()
    }

    override fun onBackPressed() {
        if (wall != null || base == null) {
            moveTaskToBack(true)
            return
        }
        web.evaluateJavascript("(window.__rasterBack ? window.__rasterBack() : false)") { handled ->
            if (handled != "true") moveTaskToBack(true)
        }
    }

    @Suppress("DEPRECATION")
    private fun hideSystemBars() {
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_FULLSCREEN
            or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION)
    }

    private fun waitForServer(url: String): Boolean {
        repeat(150) {
            val ok = runCatching {
                (URL("$url/salud").openConnection() as HttpURLConnection).run {
                    connectTimeout = 300
                    readTimeout = 300
                    val code = responseCode
                    disconnect()
                    code == 200
                }
            }.getOrDefault(false)
            if (ok) return true
            Thread.sleep(100)
        }
        return false
    }

    /** La pared en la pantalla externa (televisor o proyector conectado al celular). */
    private class WallPresentation(
        context: Context,
        display: Display,
        private val url: String,
        private val onQuit: () -> Unit,
        private val onUpdate: () -> Unit,
    ) :
        Presentation(context, display) {
        override fun onCreate(savedInstanceState: Bundle?) {
            super.onCreate(savedInstanceState)
            window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            val web = makeWebView(context, onQuit, onUpdate, ownerActivity) // la pared pide el micrófono a través de la actividad
            setContentView(web)
            web.loadUrl(url)
        }
    }

    /**
     * Puente para que la página cierre la app o instale la versión nueva (D-119). `update` no recibe
     * nada: solo instala lo que bajó y comprobó el servidor, y Android siempre pregunta.
     */
    private class QuitBridge(private val onQuit: () -> Unit, private val onUpdate: () -> Unit) {
        private val main = Handler(Looper.getMainLooper())

        @JavascriptInterface
        fun quit() {
            main.post(onQuit)
        }

        @JavascriptInterface
        fun update() {
            main.post(onUpdate)
        }
    }

    /**
     * Salir de verdad: Node no puede arrancar dos veces en el mismo proceso, así que se cierra
     * el proceso entero. Se marca como salida normal para no mostrar el aviso de error al volver.
     */
    private fun quitApp() {
        runCatching { File(filesDir, "ultima-salida-vista").writeText((System.currentTimeMillis() + 10_000).toString()) }
        wall?.dismiss()
        wall = null
        finishAndRemoveTask()
        main.postDelayed({ android.os.Process.killProcess(android.os.Process.myPid()) }, 300)
    }

    companion object {
        private const val REQ_MIC = 42
        /** Pedido de micrófono de la página, esperando a que la persona diga sí o no. */
        private var pendingMic: PermissionRequest? = null

        /** ¿El enlace sale de la red local? (RASTER corre en este aparato o en la red del lugar.) */
        fun isExternal(uri: Uri): Boolean {
            val scheme = uri.scheme ?: return false
            if (scheme != "http" && scheme != "https") return scheme != "about" && scheme != "data" && scheme != "blob" && scheme != "javascript"
            val host = uri.host ?: return false
            if (host == "localhost" || host.startsWith("127.") || host.startsWith("10.") || host.startsWith("192.168.")) return false
            val m = Regex("""^172\.(\d+)\.""").find(host)
            if (m != null && m.groupValues[1].toInt() in 16..31) return false
            return true
        }

        @SuppressLint("SetJavaScriptEnabled")
        fun makeWebView(context: Context, onQuit: () -> Unit, onUpdate: () -> Unit, host: Activity? = context as? Activity): WebView = WebView(context).apply {
            // Botón Salir del inicio de RASTER (D-019): la página llama RasterApp.quit().
            addJavascriptInterface(QuitBridge(onQuit, onUpdate), "RasterApp")
            setBackgroundColor(Color.BLACK)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false // la intro del logo suena y se ve sola
            // La página se escala sola (1920×1080 al tamaño de la pantalla): nada de zoom de
            // "vista general", ni pellizcos, ni letra agrandada por el sistema.
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = false
            settings.setSupportZoom(false)
            settings.builtInZoomControls = false
            settings.displayZoomControls = false
            settings.textZoom = 100
            // Los enlaces a internet (por ejemplo el de YouTube que da PULSO) se abren afuera, en el
            // navegador o la app de YouTube: la pantalla de RASTER nunca se reemplaza por otra página.
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val uri = request.url
                    if (!isExternal(uri)) return false
                    try {
                        context.startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    } catch (_: Exception) {
                        // Sin navegador en el aparato (algunos proyectores): no se hace nada.
                    }
                    return true
                }
            }
            // RASTER VISUAL escucha la música del lugar: la página pide el micrófono y aquí se da,
            // solo a la página de RASTER (servidor local) y solo el micrófono. Sin permiso del
            // sistema se pregunta una vez; si dicen que no, las visuales usan el ritmo de muestra.
            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest) {
                    val wantsMic = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                    if (!wantsMic || isExternal(request.origin)) return request.deny()
                    val audio = arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                    if (context.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) return request.grant(audio)
                    val activity = host ?: return request.deny()
                    pendingMic?.deny()
                    pendingMic = request
                    activity.requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), REQ_MIC)
                }
            }
            WebView.setWebContentsDebuggingEnabled(true)
        }
    }
}
