# Juegos invitados

Juegos web hechos por otras personas que RASTER muestra en la pared y controla con los celulares (D-016). **El juego no necesita cambios**: RASTER convierte cada botón del celular en la tecla que el juego ya espera.

## Cómo sumar uno

1. Pedirle al autor los **archivos del juego ya armado** (la carpeta que sube a Vercel/Netlify: `index.html`, `assets/`…) y su **permiso** para mostrarlo en RASTER.
2. Copiarlos en `apps/screen/public/invitados/<id>/` (el `<id>` en minúsculas y guiones, ej. `pulso`).
3. Agregar ahí un `raster.json` (ver abajo).
4. Reiniciar `pnpm dev`. La consola dice `Juegos invitados: …` (o explica qué está mal en el `raster.json`).
5. En el panel del operador aparece en **Juegos invitados** → **Jugar**. **Volver a la sala** lo cierra.
6. Probarlo **sin internet** (desconectar el wifi del computador): si el juego carga fuentes o librerías de internet, hay que pedirle al autor una versión que las traiga incluidas.

## raster.json

```json
{
  "name": "Nombre que se ve en el panel",
  "author": "Quién lo hizo",
  "entry": "index.html",
  "players": 1,
  "buttons": [
    { "action": "a", "code": "Space", "key": " ", "label": "Saltar" },
    { "action": "left", "code": "ArrowLeft", "key": "ArrowLeft", "label": "Izquierda" }
  ]
}
```

- `players`: cuántos celulares lo controlan (los primeros en entrar); el resto espera.
- `buttons`: hasta 5 (`action`: `up`, `down`, `left`, `right` o `a`). `code` y `key` son los de la tecla (`KeyboardEvent.code` / `.key`); `label` es lo que se lee en el botón del celular (máx. 16 letras).
- `touch` (opcional, `true`, D-179): el juego dibuja sus propios controles en la pantalla táctil. RASTER quita la cruz, A, B, Salir y Pausa, así que **el juego tiene que traer su salida:** `parent.postMessage({ raster: 'salir' }, '*')` vuelve al catálogo y `{ raster: 'pausa', menu: true }` abre la pausa de RASTER.
- `gestures` (opcional, `true`): el celular muestra una **zona táctil** en vez de botones: tocar o mantener = `a`; deslizar → / ← = `right` / `left` (un toque); deslizar ↓ = `down` mientras el dedo siga. Dos flechas chicas a un lado mueven los menús del juego (`up` / `down`). La persona puede volver a los botones ("Usar botones"), y queda guardado en ese celular.
- `pad` (opcional): **mando completo** sin tocar el juego. Qué tecla (`KeyboardEvent.code`) aprieta cada botón del mando: `up`, `down`, `left`, `right`, `a`, `b`, `x`, `y`, `lb`, `rb`, `lt`, `rt`, `start`. Ej.: `"pad": { "a": "Space", "rt": "Space", "b": "KeyX", "start": "KeyP" }`. Sin `pad`, el mando usa los botones del celular.
- `padEvents` (opcional, `true`): el juego lee el mando por su cuenta. RASTER le manda cada botón con el evento `raster-pad` en su ventana (`detail: { button, pressed }`, mismos nombres que `pad`). Sirve cuando un botón hace cosas distintas según la pantalla (B = volver en un menú, impulso al jugar).
- `controls` (opcional): cómo se juega, en una línea (máx. 200 letras). La muestra el menú de pausa de RASTER. Sin esto, RASTER la arma con los botones.
- **Select** del mando siempre es de RASTER: vuelve al catálogo. **Start** es la pausa del juego si la define (`pad.start` o `padEvents`); si no, abre el menú de pausa de RASTER.

## Pausa, sonido y volver a empezar (paridad, 2026-12-14)

Lo que todo juego de RASTER tiene está en `docs/juegos/PARIDAD.md`. Para cumplirlo, un invitado puede escuchar en su ventana:

- `raster-pause` (`detail: { paused }`): el menú de pausa de RASTER se abrió (`true`) o se cerró (`false`). El juego se detiene y suelta las teclas apretadas.
- `raster-sound` (`detail: { muted }`): llega al cargar y cada vez que cambia. Los juegos del mismo origen también pueden leer `localStorage["raster-sonido"]` (`"no"` = apagado) y escuchar el evento `storage`.
- `raster-lite` (`detail: { on }`): modo liviano (equipos lentos, D-062). Llega al cargar y cada vez que cambia; si está prendido, el juego debería aligerar lo que solo adorna (partículas, lluvia, luces). Opcional. Suelto, se puede leer `localStorage["raster-liviano"]` (`"si"` = prendido).
- `raster-profile` (`detail: { name, avatar, color }` o `null`, D-113): el perfil de RASTER de quien juega, sacado de su tarjeta (`docs/PERFIL.md`). `avatar` son 144 dígitos de `0` a `4` (12×12: `0` vacío, `1` el color del jugador, `2` blanco, `3` gris, `4` gris oscuro) y `color` es el suyo (`#rrggbb`). Llega al cargar y cuando cambia; `null` si nadie con tarjeta está conectado. Es de quien entró primero, mientras siga conectado. El juego debe revisarlo antes de mostrarlo y poner el nombre como texto, nunca como HTML. Opcional; PULSO lo usa.
- Pedir el menú de pausa de RASTER: `parent.postMessage({ raster: 'pausa' }, '*')`. Es lo que hace RISCO con Start o P (lee el mando con `padEvents`, así que Start le llega a él).
- "Volver a empezar" en la pausa recarga el juego: no hace falta nada.

Ejemplos: `apps/screen/public/invitados/demo-salto/index.html` (escucha la pausa) y `apps/screen/invitados/risco/risco.ts` (pide la pausa, escucha pausa y sonido).
- El juego se ve a pantalla completa y se deforma con la calibración, como todo lo proyectado.

## PULSO (juego musical de un amigo)

PULSO es un juego musical de plataformas de una persona: la letra de la canción es el mapa. Repositorio privado `feps345/ballmusic` (el dueño es colaborador). La rama **`raster`** lo prepara para RASTER sin cambiar cómo se juega en su página: trae su `raster.json`, cierra ayuda y ajustes con teclado, Espacio vuelve a jugar en resultados y la ayuda no se abre sola dentro de un marco. Detalle en su `docs/RASTER.md`; cómo va el juego, en `docs/ESTADO.md`.

Botones (en `raster.json` de esa rama):

| Celular | Tecla | Menú | Jugando |
|---|---|---|---|
| A | Espacio | elegir canción | saltar |
| Arriba | Flecha arriba | subir | saltar |
| Abajo | Flecha abajo | bajar | caer rápido |
| Derecha | X | — | impulso |
| Izquierda | R | — | rebobinar |

Mando (2026-12-04, `"padEvents": true`): PULSO usa su propia lógica de mando con los botones que le pasa RASTER.

**Convertidor de YouTube (2026-12-14, D-056, temporal):** dentro de RASTER, en "tu canción", BAJAR AUDIO baja el audio del video elegido por el servidor de RASTER (`/youtube/audio`) y lo deja cargado para jugar; GUARDAR ARCHIVO lo guarda. Se apaga con `RASTER_YOUTUBE=no`. Se quita cuando RASTER se cobre. PULSO también escucha la pausa y el sonido de RASTER y trae `"controls"` (versión 1.1.0 de la tienda: hay que volver a subir el paquete de la tienda para que les llegue a los equipos instalados).

**Respaldo (2026-12-24):** si los servidores públicos no contestan en 5 s, o YouTube rechaza su enlace, el audio y la búsqueda (`/youtube/buscar`) salen por Sonora web, que viene con RASTER. Con `RASTER_MUSICA=0` no hay respaldo.

| Mando | Menú | Jugando |
|---|---|---|
| A o RT | elegir | saltar (mantener = más alto) |
| B o RB | volver | impulso |
| LT o abajo | bajar | caer rápido |
| X / Y | — | onda / golpe |
| LB | — | rebobinar |
| Start | — | pausa de PULSO |
| Select | volver al catálogo de RASTER | volver al catálogo de RASTER |

Probado (2026-12-03) en producción: el operador lo lanza, se abre en la pared sin ayuda, el celular mueve el menú y "Saltar" empieza la canción. Sin errores. Prueba: `.tmp/tools/pulso-check.mjs`.

**Actualizado (2026-12-04):** gestos en el celular (`"gestures": true`), salto más bajo, tutorial (primera canción), editor de controles, mando directo fuera de RASTER, calidad automática, letras automáticas (LRCLIB) y las canciones de fábrica empiezan en menos de medio segundo (antes esperaban unos 10 s analizando la música). Detalle en el `RASTER.md` de la rama. e2e: "gestos: con PULSO el celular es una zona táctil".

**Disparadores y letras (2026-12-04, commit ffa5d56 de la rama):** efectos al estilo del editor de Geometry Dash 2.2 (color, alfa, pulso, rotación, cámara, mover, temblor, área y letra), armados solos por sección (verso, coro, puente, final) y también escribibles por canción. Las letras cambian de estructura y de efecto según la sección (coro grande y plano, puente en escalera y en ola, final con glitch); todo es solo dibujo y no cambia cómo se juega. Tecla T: línea de tiempo de los disparadores mientras se juega. Detalle en el `RASTER.md` de la rama.

**En la tienda de RASTER desde la versión 0.2 (D-032), con permiso del autor.** Del 2026-12-03 al 2026-12-04 venía incluido; ahora se baja desde la tarjeta "Tienda" del catálogo. La fuente está en `store/juegos/pulso/`. Para actualizarlo: en la rama `raster` de ballmusic, `npm run build`; copiar `public/*` a `store/juegos/pulso/`; subir la versión en `store/juegos/pulso/tienda.json`; `pnpm tienda`; y subir lo que queda en `dist/tienda/` a la versión `juegos` de GitHub (reemplazando `catalogo.json`).

Notas:
- Es de una persona: en un bar sirve como "reto" por turnos.
- La onda (C) y el golpe (Z) no tienen botón: RASTER da cinco por celular. Si hacen falta, sumar un botón B al control.
- Audio: en las apps de RASTER (computador y Android) suena solo; en un navegador común, Chrome puede pedir un toque o tecla en la pantalla antes.
- Hay un juego de prueba en `apps/screen/public/invitados/demo-salto/` para ver cómo funciona todo sin PULSO. Desde el 2026-12-14 lleva `"soloPruebas": true` en su `raster.json`: no sale en el catálogo salvo con `RASTER_DEMOS=1`, que solo pone el lanzador de las e2e (`scripts/dev-e2e.mjs`). Cualquier invitado con `soloPruebas` queda igual de escondido.
