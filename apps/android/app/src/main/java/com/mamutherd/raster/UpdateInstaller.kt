package com.mamutherd.raster

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import java.io.File

/**
 * Instala la versión nueva de RASTER (D-119). La APK la bajó el servidor en datos/actualizaciones y
 * ya comprobó su huella. Android pide confirmación y solo la acepta si la firmó Mamut Herd.
 */
object UpdateInstaller {
    @Volatile
    private var busy = false

    fun start(activity: Activity) {
        if (busy) return
        val apk = File(NodeRunner.dataDir, "actualizaciones")
            .listFiles { f -> f.name.startsWith("RASTER-") && f.name.endsWith(".apk") }
            ?.maxByOrNull { it.lastModified() } ?: return
        if (Build.VERSION.SDK_INT >= 26 && !activity.packageManager.canRequestPackageInstalls()) {
            say(activity, "Dale permiso a RASTER para instalar, vuelve y toca Actualizar otra vez")
            runCatching {
                activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName)))
            }.onFailure { say(activity, "En Ajustes, permite que RASTER instale aplicaciones") }
            return
        }
        busy = true
        val app = activity.applicationContext
        Thread {
            runCatching { send(app, apk) }.onFailure { err ->
                activity.runOnUiThread { say(app, "No se pudo instalar: ${err.message}") }
            }
            busy = false
        }.start()
    }

    private fun send(app: Context, apk: File) {
        val installer = app.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        params.setAppPackageName(app.packageName)
        params.setSize(apk.length())
        val id = installer.createSession(params)
        try {
            installer.openSession(id).use { session ->
                session.openWrite("raster", 0, apk.length()).use { out ->
                    apk.inputStream().use { it.copyTo(out, 256 * 1024) }
                    session.fsync(out)
                }
                val mutable = if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0
                val done = PendingIntent.getBroadcast(app, id, Intent(app, UpdateReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or mutable)
                session.commit(done.intentSender)
            }
        } catch (err: Exception) {
            runCatching { installer.abandonSession(id) }
            throw err
        }
    }

    fun say(context: Context, text: String) = Toast.makeText(context, text, Toast.LENGTH_LONG).show()
}

/** Respuesta del instalador de Android. No está abierto a otras apps (exported=false). */
class UpdateReceiver : BroadcastReceiver() {
    @Suppress("DEPRECATION")
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                val ask = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT) ?: return
                context.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            PackageInstaller.STATUS_SUCCESS, PackageInstaller.STATUS_FAILURE_ABORTED -> Unit
            PackageInstaller.STATUS_FAILURE_STORAGE -> UpdateInstaller.say(context, "No hay espacio para actualizar RASTER")
            PackageInstaller.STATUS_FAILURE_CONFLICT, PackageInstaller.STATUS_FAILURE_INCOMPATIBLE ->
                UpdateInstaller.say(context, "Esta versión no se puede poner encima de la que tienes")
            else -> UpdateInstaller.say(context, "Android no dejó instalar la versión nueva")
        }
    }
}
