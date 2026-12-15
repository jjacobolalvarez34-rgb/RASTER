# RASTER en el proyector: instalarlo y bajar el retraso

Para el dueño, o para quien instale RASTER en un bar. Responde a "se siente con retraso cuando juego con el celular conectado al proyector".

## De dónde viene el retraso

Desde que alguien toca su celular hasta que la pared cambia, el retraso se suma de cuatro partes:

1. **Celular del jugador → wifi → RASTER.** En una red local son de 5 a 30 ms. El control muestra el "ping" arriba.
2. **RASTER dibuja el cuadro.** A 60 cuadros por segundo son unos 17 ms. Más si el aparato es lento, aunque el modo liviano lo baja.
3. **El cable o la transmisión al proyector.** Por cable HDMI casi no se nota. Compartir la pantalla por wifi (Miracast, Smart View, Chromecast) puede sumar de 100 a 300 ms.
4. **El proyector procesa la imagen.** Los proyectores baratos suman de 50 a 150 ms (o más) cuando corrigen la forma (keystone digital), suavizan el movimiento o "mejoran" la imagen.

Casi siempre, la parte grande es la 3 o la 4. RASTER no las puede arreglar, pero sí se pueden evitar.

## Opción 1: RASTER instalado en el mismo proyector (si tiene Android)

Así no hay cable ni transmisión: el proyector dibuja directo.

1. En la página de RASTER, en **Descargar**, baja la **APK de proyector (32 bits)**: `RASTER-<versión>-proyector-32bits.apk`.
2. Pásala al proyector de una de estas formas:
   - **Memoria USB:** copia la APK a una memoria, conéctala al proyector y ábrela desde su administrador de archivos.
   - **"Enviar archivos a TV"** (app gratis en Google Play): instálala en el celular y en el proyector y manda la APK por la wifi.
   - **Descargando directo** en el navegador del proyector, si tiene.
3. El proyector va a pedir permiso para **instalar apps de orígenes desconocidos**. Se da para la app con la que abriste la APK (administrador de archivos o "Enviar archivos").
4. Abre RASTER desde el menú de apps. Si el proyector es lento, en la pausa prende el **Modo liviano** (muchos se prenden solos).
5. El panel del operador: botón de **menú** del control remoto. Muestra la dirección y la clave para abrirlo desde otro celular en la misma wifi.

## Opción 2: celular o computador conectado por cable

- Usa **cable** (USB-C a HDMI, o HDMI del computador). No compartas la pantalla por wifi.
- En el celular, la app de RASTER saca la pared por el cable y deja el panel del operador en el celular.
- En el computador, si el proyector es la única pantalla (un mini PC o la laptop en modo "duplicar"), el panel del operador sale con la tecla **O** en el Inicio o en el Modo Fiesta. Muestra el QR y la clave durante 20 segundos para abrirlo con tu celular, y se cierra con Esc o con O. Funciona con RASTER instalado; si la pantalla está abierta en un navegador, la clave sale en la consola del servidor. Si la clave quedó en una foto de la pared, cámbiala desde el panel: **Clave del panel > Cambiar la clave**. Con dos pantallas ("extender"), el panel se abre solo en la laptop.
- **Sin QR:** con RASTER instalado en Windows, la sala muestra solo la IP (por ejemplo `192.168.1.34`). Escribirla en el navegador del celular abre el control. Si otro programa usa el puerto 80, la dirección vuelve a ser la larga (`IP:3001/c`).
- Para un computador fijo en el bar (un mini PC), en el panel, en **Este computador**, prende **Abrir RASTER al prender** y **Entrar directo a Modo Fiesta**. Así, al prender el equipo, RASTER queda en la sala de espera sin tocar nada. Guarda en tu celular la dirección del panel (con su clave) para no necesitar teclado.

## Ajustes del proyector que bajan el retraso

Busca en el menú del proyector (los nombres cambian según la marca):

- **Modo Juego** ("Game", "Baja latencia", "Low latency"): si lo tiene, préndelo. Es lo que más ayuda.
- **Keystone digital o corrección de trapecio:** apágalo o déjalo en 0. Mejor endereza el proyector a mano y usa el mapeo de RASTER para calzar la imagen en la pared.
- **Suavizado de movimiento** ("MEMC", "Motion", "interpolación"): apágalo.
- **Mejoras de imagen** (contraste dinámico, reducción de ruido, "Super resolución"): apágalas.
- **Zoom digital:** en 100 %.

## Medir el retraso (la prueba de retraso de RASTER)

En la pantalla de RASTER, en la pausa de cualquier juego (modo consola), está **Prueba de retraso**. En el Modo Fiesta se abre y se cierra desde el panel del operador: **Imagen en la pared > Prueba de retraso**. También se abre agregando `?retraso` a la dirección de la pantalla. Se sale con Esc, B o Select.

1. Abre la prueba. En la pared sale un reloj en milisegundos y un cuadro que salta de lado cada vez que se aprieta un botón (del celular, el mando o el teclado).
2. Filma con otra cámara, en cámara lenta si se puede (240 cuadros por segundo es ideal), **el celular y la pared en la misma toma**.
3. Toca un botón del celular varias veces.
4. En el video, cuenta los cuadros desde que el dedo toca hasta que el cuadro salta en la pared. A 240 cuadros por segundo, cada cuadro son 4,2 ms. A 30, son 33 ms.
5. La prueba también muestra lo que RASTER mide por su lado: cuánto tarda en dibujar cada cuadro y la ida y vuelta con el servidor. Si eso es poco y el total es mucho, el retraso está en el cable o en el proyector.

Para comparar, prueba con y sin el Modo Juego del proyector, y con cable o con la APK en el proyector. Anota los números en la bitácora.

**Qué se siente bien:** menos de 100 ms en total se siente al instante. Entre 100 y 150 ms se nota en los juegos rápidos (Estela, RISCO). Más de 200 ms molesta.
