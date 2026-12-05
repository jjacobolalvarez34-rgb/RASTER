# RASTER para Android (RASTER ONE, D-017)

Una sola APK para:
- **Proyectores con Android, Android TV y TV box:** RASTER ocupa toda la pantalla (aparece también en el menú de apps del televisor).
- **Celular conectado a un televisor o proyector** (cable USB-C a HDMI, o pantalla inalámbrica): la pared sale por el televisor y el celular queda como **panel del operador**.

El servidor de RASTER corre dentro de la app (nodejs-mobile, Node 18). No necesita internet: los jugadores entran por la red wifi del lugar escaneando el QR.

## Cómo se usa
1. Instalar la APK (en Android: permitir "instalar apps de orígenes desconocidos" para el navegador o el administrador de archivos).
2. Abrir RASTER. Sale el afiche con el QR.
3. Panel del operador:
   - Con un celular conectado al televisor: el panel queda en el celular, solo.
   - En un proyector o televisor sin segunda pantalla: botón de **menú** del control remoto (o mantener presionado en pantallas táctiles). Muestra la dirección del panel y la clave durante 20 segundos; se abre desde otro celular en la misma wifi.
4. Si el celular comparte su propia zona wifi (sin router), los jugadores se conectan a esa zona.

## Cómo se compila
Requisitos (todo en D):
- SDK de Android en `D:/Android/sdk` con NDK 27.2.12479018 y CMake 3.22.1 (`local.properties`: `sdk.dir=D\:/Android/sdk`).
- JDK 17 o más nuevo (`JAVA_HOME`).
- nodejs-mobile v18.20.4 para Android descomprimido en `D:/.cache/nodejs-mobile/android` (o `-PnodejsMobileDir=...`). Se baja con `node .tmp/tools/get-nodejs-mobile.mjs` desde la raíz.

Pasos:
```
pnpm build                       # en la raíz: deja dist/raster/
cd apps/android
JAVA_HOME="C:/Program Files/Java/jdk-21" GRADLE_USER_HOME=D:/.gradle ./gradlew assembleRelease --offline
```
La APK queda en `app/build/outputs/apk/release/`.

**Firma (D-030):** si están las variables `RASTER_ANDROID_KEYSTORE`, `RASTER_ANDROID_KEY_ALIAS` y `RASTER_ANDROID_KEY_PASSWORD` (en `.env.local`, que no se sube), se firma con la llave de Mamut Herd (`D:/.keys/raster-mamut-release.jks`). Antes de compilar: `set -a; . ./.env.local; set +a` desde la raíz. Sin esas variables se firma con la clave de depuración (sirve para pruebas, pero no actualiza encima de una APK de Mamut Herd). Para revisar quién firmó: `apksigner verify --print-certs` (de `D:/Android/sdk/build-tools`) debe decir `CN=Mamut Herd`.

## Cómo se revisa si algo falla
Con el aparato conectado por USB (depuración activada): `adb logcat -s RASTER-node` muestra lo que imprime el servidor (puerto, dirección de los controles, errores).
