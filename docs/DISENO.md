# RASTER — Reglas de diseño

Los colores y fuentes exactos están en `docs/marca/tokens.css`. El manual de marca completo está en `docs/marca/manual.md`. Aquí van las reglas para construir pantallas.

## Marca

- **Fondo negro siempre** (`--raster-black`). La proyección vive en lo oscuro, y en un proyector el negro es "no luz": todo lo demás brilla encima.
  - Excepción (D-022): un juego puede pintar su escenario si es oscuro y poco saturado y lo que se juega resalta encima (TRAZO lo hace: en una pared blanca, el negro desperdicia la imagen).
- **Un color por submarca:** rojo `--raster-red` = PLAY (juegos), azul `--raster-blue` = VISUAL (arte), verde `--raster-green` = ONE (consola).
- **El efecto RGB** (tres capas desplazadas) es solo para el logo y momentos especiales (inicio, ganador). No en botones ni textos normales.
- **Fuentes:** Unbounded para títulos, números grandes y el logo. IBM Plex Mono para todo lo demás.
- **Animaciones del logo:** "intro" al arrancar la pantalla (se reproduce una vez, 2,6 s, y queda quieto; ver `docs/marca/animados/raster-logo-intro.svg` y `docs/marca/intro/`), "encendido" en bucle y "glitch" en la pantalla de espera. Están en `docs/marca/animados/`; los logos fijos en `docs/marca/`.
- Nada de degradados, sombras suaves ni emojis.

## Pantalla proyectada (`apps/screen`)

Se ve desde lejos, en un lugar con luz y en una pared que no es perfecta.

- **Zona segura:** nada importante a menos del 5 % del borde (los proyectores recortan y la calibración deforma las orillas).
- **Tamaños mínimos** (pantalla de 1920×1080): texto normal 36 px, nombres de jugadores 48 px, marcador 96 px, títulos 140 px o más.
- **Contraste alto:** texto blanco o en color de submarca sobre negro. Nunca gris claro sobre negro para algo que hay que leer.
- **Cada equipo se distingue por color y por algo más** (forma, nombre, patrón), porque hay daltónicos y los proyectores baratos cambian los colores.
- **Colores de equipo:** rojo `#FF2D55`, verde `#00FF85`, azul `#5C8BFF` (versión clara para que se vea proyectado), blanco `#F2F2F2`.
  - Revisado con el simulador de proyección (2026-12-04): en pared pintada clara, con o sin luces, rojo, verde y azul se distinguen bien. **Sobre ladrillo** el azul se apaga (queda gris violeta) y el gris de los eliminados se ve naranja: ahí la mesa se reconoce más por su nombre que por su color. Si el bar tiene ladrillo, proyectar sobre una parte pintada o un telón; confirmarlo con el proyector real.
- **Movimiento claro:** las cosas importantes se mueven poco y en un solo sitio a la vez. El glitch es un detalle, nunca encima de algo que hay que leer.
- **Siempre visible:** QR y código de sala en la pantalla de espera y en el lobby.
- Pensar en 16:9, pero que funcione en 4:3 (algunos proyectores).
- **RASTER VISUAL** (Etapa 4): mismo lenguaje del muro de LED (campo de 160×90 celdas, tramado, sin suavizar). Azul de base; los agudos lo llevan al magenta y al rojo; el blanco solo para acentos. Un rótulo chico "RASTER VISUAL · escena" que late con los graves, para que se note de lejos que escucha. Sin micrófono, una nota discreta: "Sin micrófono: ritmo de muestra". Nunca tapa una partida. Mientras se ven, tapan también el QR y el código de sala (la pared queda solo para el arte): para jugar, el operador las apaga desde el panel.

## Control en el celular (`apps/controller`)

Se usa con una mano, de noche, con trago en la otra y mirando la pared, no el celular.

- **Botones gigantes:** mínimo 96 px de alto, idealmente media pantalla cada uno. Nada pequeño ni preciso.
- **Sin leer:** el control funciona sin mirarlo. Vibración al tocar, al chocar y al ganar.
- **El color del equipo llena el fondo** del control, para que cada persona sepa qué color es en la pared.
- **Modo oscuro siempre**, brillo bajo para no encandilar en el bar.
- **Entrar en menos de 10 segundos:** escanear, escribir nombre (o usar uno al azar) y jugar. Sin registro, sin descargar nada.
- **Orientación:** siempre horizontal, con un grupo de botones por pulgar. Al tocar "Jugar" el control pide pantalla completa y gira solo (Android). En iPhone, que no deja forzarlo, aparece "Gira el celular" con la opción "Seguir vertical" (para quien tenga el giro bloqueado).
- Accesible: botones reales (`<button>`), etiquetas claras, nada que dependa solo del color.

## Panel del operador (`apps/operator`)

- Pensado para tu celular, en el bar, rápido.
- Acciones grandes: Iniciar, Pausar, Siguiente juego, Modo visual, Calibrar.
- Acciones peligrosas (expulsar, reiniciar) piden confirmación.
- Orden de lectura: arriba "Ahora" (qué está pasando, con franja de color: verde = sala de espera, rojo = jugando, blanco = pausa), luego la acción principal grande (rojo RASTER PLAY), el marcador y la lista de jugadores.
- Confirmaciones en una hoja que sube desde abajo (franja roja), con "Cancelar" a la izquierda y la acción peligrosa en rojo a la derecha.
- Se entra con la clave que muestra la consola del computador (con QR). La clave no aparece en la pantalla proyectada.

## Intro del logo

- Se reproduce **siempre** al abrir la pantalla, el control y el panel, aunque el celular tenga "reducir movimiento" o ahorro de batería (decisión del dueño, D-013). Tocarla la salta. Dura 2,6 s + un instante quieto.

## Sonido

- Sonidos cortos y secos, estilo arcade. Nunca música encima de la música del bar.
- Volumen configurable desde el panel; en bares con DJ, el sonido del juego va apagado por defecto.

## Textos

- Español, corto, tono de juego: "¡Ganó la mesa 4!", "Escanea y juega", "Última ronda".
- Nada de jerga técnica en la pantalla ni en el control.

## Reglas de calma (D-054)

RASTER se proyecta horas en un bar. Estas reglas valen para todas las pantallas, escenas y juegos, también los que se hagan después. Salen del inventario del 2026-12-13 (capturas del antes en `docs/diseno/antes-despues/antes/`) y de lo que ya aprendieron los otros productos de Mamut (Tino, Portal, Prodigia web, Antesala y Cuadre).

**Lo que cansaba (inventario):**
- El muro LED de la sala, saturado en casi toda la pared y con un haz que barría cada 6 s: el fondo competía con el QR.
- La cinta de abajo, una franja roja entera que corría sin parar.
- Textos con efecto RGB y un código de sala que se sacudía cada 5 s.
- El Catálogo cortado en cualquier tamaño (medía más que la pantalla).

**Reglas:**
1. **Un protagonista por pantalla.** En la sala es la forma de entrar (QR, dirección y código); en el Catálogo, el juego elegido; en un juego, el juego. Lo demás es fondo.
2. **70/20/10.** 70 % fondo oscuro (`--raster-ink` fuera de los juegos, `--raster-black` dentro), 20 % un tono suave, 10 % un acento fuerte. El color de marca ocupa poco espacio y nunca va en fondos grandes.
3. **Un acento a la vez.** El acento (rojo en la sala, verde para "lo elegido" en el mapping) se usa para una sola cosa por pantalla.
4. **El fondo no se mueve detrás de lo que se lee.** El muro LED va tenue (celdas a media luz) y lento (ondas a la mitad de velocidad, un barrido cada 16 s). Nunca más de dos sistemas de partículas a la vez, y nunca encima de texto.
5. **Respirar.** Movimiento lento y suave por defecto; los picos llegan con la música, no todo el tiempo. Nada de parpadeo constante: un glitch, como mucho cada 10 s o más.
6. **Presupuesto de brillo.** Sala: brillo promedio 0,12 como mucho; Catálogo: 0,15; visuales: 0,10 y pico 0,85. Se mide con `node scripts/brillo-destellos.mjs`.
7. **Seguridad (WCAG 2.3.1).** Nunca más de 3 destellos por segundo. Un destello de pantalla entera queda por debajo de 0,1 de cambio de luz y como mucho uno por segundo (ejemplo: la muerte en RISCO). El mismo script lo revisa (`--autoprueba` comprueba que el detector funciona).
8. **El color nunca es la única señal.** Lo elegido también cambia de forma o lleva palabra (botón presionado, borde, número).
9. **Cabe en cualquier tamaño.** Nada se corta ni hay scroll de lado en 1366×768, 1280×720, 1920×1080, 4:3, 960×540 (proyector Android), 2K, 4K y ultra ancha; el control, de pie y acostado. Se revisa con `node scripts/capturas.mjs`.
10. **Se puede entrar sin QR.** La dirección corta y el código de sala, grandes, en la sala y en el Catálogo.
11. **Nada depende de los efectos reducidos del sistema** (`prefers-reduced-motion`). Regla del dueño: mucha gente apaga las animaciones de Windows para aligerar el equipo y vería todo congelado. Si un juego ofrece menos movimiento, es un ajuste suyo, apagado de entrada.

**Ojo en el proyector:** el casi negro emite un poco de luz; si en la pared se ve el borde de la imagen como un rectángulo tenue, se vuelve a `--raster-black` en `.fx-bg`.
