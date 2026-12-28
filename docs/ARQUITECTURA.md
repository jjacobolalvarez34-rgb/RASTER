# RASTER — Arquitectura

## Idea general

```
   Celulares (control)              Computador del bar                     Pared
 ┌──────────────────┐        ┌────────────────────────────┐        ┌──────────────┐
 │ apps/controller  │ ─────▶ │ server (Node + Socket.IO)  │ ─────▶ │ apps/screen  │ ──▶ proyector
 │ web móvil vía QR │ ◀───── │ salas, estado, juegos      │ ◀───── │ navegador    │
 └──────────────────┘  wifi  └────────────────────────────┘        └──────────────┘
                       local          ▲
                                      │
                             Panel del operador (tu celular)
```

Todo corre en **un solo computador** conectado al proyector. Los celulares se conectan a ese computador por la red local (wifi del bar o un hotspot propio). No hace falta internet para jugar.

## Estructura de carpetas

```
raster/
├─ apps/
│  ├─ screen/          Lo que se proyecta. Vite + TypeScript + PixiJS (2D rápido con WebGL).
│  │  ├─ scenes/       Espera, lobby, juego, ganador, visuales.
│  │  ├─ audio/        Sonidos sintetizados con Web Audio (sin archivos); la M los apaga.
│  │  ├─ calibration/  Ajuste de 4 esquinas (homografía) y patrón de prueba.
│  │  └─ visual/       RASTER VISUAL: micrófono, escenas y capa (Etapa 4).
│  ├─ controller/      El control en el celular. Vite + TypeScript, sin framework pesado.
│  │  └─ operador/     Panel del operador (/operador/, mismo puerto 5174, D-013): iniciar, pausar, sacar.
├─ server/
│  ├─ rooms/           Salas, jugadores, reconexión.
│  ├─ loop/            Bucle del juego a paso fijo (60 pasos/s).
│  ├─ net/             Detección de la IP local para el QR.
│  ├─ night/           Tabla de la noche (se guarda en .raster/, una por noche).
│  ├─ tournament/      Torneo por llaves: cuadro puro (bracket.ts) y su uso en la sala.
│  └─ index.ts
├─ packages/
│  ├─ shared/          Protocolo de mensajes y tipos. Única fuente de verdad.
│  ├─ brand/           Marca en la web: intro del logo y logos animados que siempre se reproducen (D-013).
│  ├─ games/           Un juego por carpeta, todos con la misma interfaz.
│  │  └─ estela/       El primer juego (diseño en docs/juegos/ESTELA.md).
├─ tests/              Playwright: pantalla + controles simulados.
└─ docs/               BITACORA, ROADMAP, ARQUITECTURA, DISENO, DECISIONES, PRUEBAS, juegos/, marca/, producto/.
```

Monorepo con **pnpm workspaces**. TypeScript estricto en todo.

## Cómo viaja la información

1. La pantalla crea una sala y muestra un QR con la dirección local del control (ej. `http://192.168.0.10:5174/?sala=K7Q2`).
2. El celular abre el control, elige nombre y se une a la sala. Recibe un `playerId` que guarda en el navegador para reconectarse.
3. El celular manda **intenciones**: evento `player:input` con `{ action: "up" | "down" | "left" | "right" | "a", pressed: boolean }`.
4. El servidor aplica las intenciones al estado del juego y manda el estado a la pantalla (`room:snapshot`): **en el momento** en que llega una intención, y además después de cada avance del bucle si algo cambió.
5. La pantalla solo dibuja. Entre fotos anticipa el movimiento con la velocidad que trae cada jugador (máx. 100 ms), para que se vea fluido aunque las fotos lleguen de forma irregular. El control solo muestra botones y lo que le diga el servidor (vibrar, "perdiste", "tu turno").

Todos los mensajes están tipados en `packages/shared/protocol.ts`. Si se agrega un mensaje, se agrega ahí primero.

El enlace entre dos lugares (multijugador en línea, D-068, apagado) tiene sus propios mensajes en `packages/shared/netplay.ts`: sobre numerado, revisión de lo que llega, código del enlace, relojes y búfer de llegada. El diseño completo está en `docs/ONLINE.md`.

### Puertos y direcciones (`packages/shared/config.ts`)

| Qué | Puerto | Notas |
|---|---|---|
| Servidor (Socket.IO, solo websocket) | 3001 | `RASTER_PORT` para cambiarlo. |
| Pantalla (`apps/screen`) | 5173 | Se abre en el computador conectado al proyector. |
| Control (`apps/controller`) | 5174 | Es la dirección del QR: `http://<ip-local>:5174/?sala=K7Q2`. |

- La IP local la elige el servidor (`server/net/lan.ts`): prefiere 192.168.x.x y el wifi, descarta VPN y adaptadores virtuales. Se puede forzar con la variable `RASTER_HOST` o con `?host=` en la URL de la pantalla.
- Pantalla y control se conectan al servidor en `<mismo host>:3001`.

### Salas y jugadores (`server/rooms/`)

- Código de sala de 4 caracteres sin letras confusas (sin 0/O, 1/I/L).
- Cada jugador tiene un **look**: color + forma (8 combinaciones únicas; los 4 primeros, los 4 colores de equipo).
- Reconexión (D-009): el control guarda su `playerId` en la pestaña (`sessionStorage`) y en el celular (`localStorage`). Desde la misma pestaña siempre recupera su jugador; desde otra pestaña, solo si ese jugador está desconectado. Así 4 pestañas del mismo navegador son 4 jugadores, y un celular que vuelve a escanear recupera el suyo.
- Un jugador desconectado queda en pantalla apagado 5 minutos y luego se borra. Una sala sin pantalla ni jugadores se cierra a los 10 minutos.

### Salas de DAKART (`server/derrape/`, D-130)
Aparte de todo lo anterior. Son para jugar entre computadores, por WebSocket directo en `/sala/CODIGO`. `GET /sala/abiertas` lista las que hay; las direcciones de este equipo solo se las cuenta a su propia pantalla. La versión por internet es `apps/sala/`.

### Bucle (`server/loop/`)

Paso fijo de 1/60 s con acumulador (D-008): cada vez que el temporizador despierta se hacen los pasos que tocan según el tiempo real. La simulación es determinista y va a la velocidad correcta aunque el temporizador de Windows se atrase.

## Interfaz de un juego

Cada juego en `packages/games/<nombre>/` exporta:

| Export | Dónde corre | Qué hace |
|---|---|---|
| `meta` | todos | Nombre, jugadores mín. y máx., duración aproximada, color de submarca. |
| `createState(players)` | servidor | Estado inicial. |
| `onInput(state, playerId, input)` | servidor | Aplica una intención. |
| `tick(state, dt)` | servidor | Avanza la simulación. Determinista: misma entrada, mismo resultado. |
| `render(state, stage)` | pantalla | Dibuja el estado. |
| `controllerLayout` | control | Qué botones muestra el celular. |

La lógica (`createState`, `onInput`, `tick`) no toca el DOM ni la red, para poder probarla sola.

Lo que todo juego tiene que cumplir (pausa, sonido, ayuda de controles, salir…) está en `docs/juegos/PARIDAD.md`; el aviso a los juegos invitados (`raster-pause`, `raster-sound`, pedir la pausa) en `docs/juegos/INVITADOS.md`.

**Mando, en orden de prioridad** (`apps/screen/main.ts`, gancho `padHook` de `modes.ts`): 1) el teclado en pantalla (`apps/screen/input/osk.ts`) si está abierto o si se aprieta A sobre un campo de texto; 2) el editor de superficies si se está calibrando; 3) los menús (inicio, catálogo, pausa); 4) el juego. El teclado en pantalla vigila también el documento del juego invitado (mismo origen), así que sirve para escribir en los campos de los juegos.

## Calibración y mapping (Etapas 3 y 7)

Todo lo que se dibuja (juegos y visuales) pasa por una capa de **salida** en `apps/screen/calibration/`, que decide cómo se deforma la imagen para calzar en la superficie real. El contenido nunca sabe cómo está puesto el proyector.

| Nivel | Etapa | Cómo funciona | Para qué |
|---|---|---|---|
| Un plano | 3a | Una homografía a partir de 4 esquinas, aplicada con `matrix3d`. | Paredes. |
| Varios planos | 3b | Una homografía por cara + máscaras de polígonos en negro. El contenido normal va en la pared y las caras quedan en negro; los juegos de volumen dibujan un lienzo por cara (D-021). | Barras, cajas, escenarios. |
| Malla | 3c | La imagen se dibuja como textura en WebGL sobre una malla de N×M puntos movibles, con interpolación suave. | Globos, carpas, columnas. |
| 3D | 7 | Modelo 3D del objeto + cámara virtual con la matriz de proyección del proyector (3×4, calculada con DLT/PnP a partir de ≥ 6 puntos). Render con Three.js. | Fachadas, objetos, marcas. |

- Las calibraciones se guardan por lugar (`venues/<nombre>.json`) con el tipo de nivel y sus puntos.
- La homografía y la matriz de proyección viven en `packages/shared/geometry/` con pruebas propias (casos conocidos, error de reproyección).
- Una superficie puede combinar niveles (ej. pared plana + globo con malla).

Mapping desde el celular (2026-12-13, D-053):

- `packages/shared/layers.ts`: las cuentas, puras y con pruebas. La forma de cada capa dentro de sus 4 esquinas (`shapeOutline`, `shapePolygon`, `shapeClipPath` para recortar el lienzo de una capa antes de deformarlo), la forma libre a toques (`freeShape`), el imán (`snapPoint`, `snapTargets`), el modo fino (`fineMove`), la cuadrícula de 4×4 de Curvar (`meshFromCoarse`, `coarseFromMesh`) y exportar e importar (`exportLayout`, `importLayout`).
- `apps/controller/operador/mapear.ts`: el editor del celular. Dibuja en un SVG y hace él mismo el toque (agarrar un punto, mover la capa entera, elegir otra, dos dedos para acercar). Guarda una copia del montaje; mientras arrastras manda `calibration:preview` una vez por cuadro y al soltar `calibration:layout` con el montaje entero. Deshacer y rehacer son copias de ese montaje.
- `server/index.ts`: `calibration:preview` pasa por `cleanLayout` (la misma validación de lo guardado) y va solo a las pantallas, sin tocar el disco. `calibration:mapping` guarda quién mapea; si ese celular se desconecta, se apaga solo.
- `apps/screen/calibration/output.ts`: aplica la vista previa (si no se está editando con el teclado), pinta los recortes y, mientras se mapea, las guías (`calib-guides`). La pantalla avisa su forma con `calibration:viewport`.
- `apps/screen/visual/facelight.ts`: cada capa recorta su lienzo a su forma y dibuja su contenido (visuales, un arte del Estudio o negro).

Cómo está hecha la parte 3D hasta ahora (2026-12-06, D-047):

- `packages/shared/projector3d.ts`: la cuenta, pura y con pruebas. `solveProjection` (DLT normalizado de Hartley con ≥ 6 puntos que no estén en un plano), `project`, `faceVisible`, `boxModel` (caja de ancho × alto × fondo en cm) y `solveBox`, que de las medidas y las esquinas marcadas saca el proyector y las caras que se ven, ya como caras de calibración (Arriba queda horizontal). Filtra lo que el servidor rechazaría (fuera de −0,5 a 1,5, caras de canto, nombres de más de 24 letras).
- `apps/screen/calibration/object3d.ts` (`Object3DTool`): el asistente del editor (tecla D, "+ Objeto 3D"). 8 marcas que se arrastran (o con Tab, 1–8 y flechas), una casilla por esquina para quitar las que no se ven, el alambre de la caja y el error en píxeles en vivo. Enter suma las caras al montaje con el mismo `commit` del editor (se deshace con Ctrl+Z).
- Las caras que salen son caras normales de la Etapa 3b: todo lo que ya sabe dibujar en caras (juegos de volumen, visuales) funciona sobre el objeto sin cambios.
- `apps/screen/visual/facelight.ts` (`FaceLights`): primer efecto 3D. Con RASTER VISUAL prendido, cada cara (en vez de quedar en negro) se pinta como muro de LED con una luz virtual que da la vuelta al objeto cada 9 s: la cara que mira a la luz brilla, la que le da la espalda queda tenue, y el borde late con cada golpe. Hacia dónde mira cada cara sale de su nombre (Frente, Derecha, Izquierda, Arriba, Atrás) o de su orientación. Cada cara es un lienzo de 64×36 celdas agrandado 4 veces sin suavizar y deformado con `cssMatrix3d`, encima del negro de las caras.
- Sombras en la pared (D-048): el asistente guarda en el montaje la caja medida y la matriz del proyector (`CalibrationSolid`, campo `solids`, hasta 3). `boxShadow` (en `projector3d.ts`) calcula el polígono de sombra con la misma luz que gira y `FaceLights` lo pinta en un lienzo de LED gruesos debajo de las caras (`.face-shadow`), con el borde tramado; se apaga cuando la luz pasa por detrás del objeto.
- Relieve: `boxTunnel` (en `projector3d.ts`) da los marcos de un túnel que se hunde en el frente de la caja (más hondo que la caja real), proyectados con P. Cada 32 s, durante la mitad, el frente se apaga y `FaceLights` dibuja el túnel en otro lienzo (`.face-relief`, 1 de cada 4 píxeles) encima de las caras, recortado al frente. Como se dibuja con la matriz del proyector, la ilusión calza mejor mirando desde cerca de él.

## RASTER VISUAL (Etapa 4)

Cómo está hecho (2026-12-05, D-042):

- `packages/shared/visual.ts`: el estado (`VisualState`: prendidas, escena, rotar, cada cuántos minutos, horario) y la validación de los pedidos (`applyVisualRequest`). Mensajes: `visual:set` (pantalla con la tecla I, o panel) y `visual:state` (servidor a pantalla y panel).
- `server/visual/visual.ts` (`VisualControl`): el servidor manda. Guarda en `.raster/visual.json`; cada 5 s revisa el horario (actúa solo al **pasar** por la hora, así un cambio a mano se respeta hasta la próxima) y la rotación.
- `apps/screen/visual/audio.ts`: micrófono sin cancelación de eco ni supresión de ruido, analizador de 2048; graves 30–150 Hz, medios 250–2000 Hz, agudos 4–12 kHz, espectro de 32 bandas (40 Hz a 14 kHz, escala del oído); control de ganancia por banda; golpes cuando los graves saltan 1,35 veces sobre su promedio. Sin micrófono, ritmo de muestra de 120 BPM.
- `apps/screen/visual/scenes.ts`: escenas puras (escriben píxeles en un arreglo de 160×90, se prueban sin navegador) con tramado Bayer en colores de la marca.
- `apps/screen/visual/layer.ts` (`VisualLayer`): capa dentro del escenario (así la deforma la misma calibración), a unos 30 cuadros por segundo. Pide el micrófono al mostrarse y lo suelta al esconderse. Mientras se ve, el fondo de la sala se detiene.

**Pensado para que otros diseñen (D-011):** una escena visual no es código suelto sino **datos**: una plantilla (efecto) + recursos (imágenes, video, logos, colores) + parámetros (qué reacciona al bajo, a los agudos, velocidad). Así, más adelante, el Estudio RASTER (Etapa 8) podrá crear escenas sin programar.

## Versión web (Etapa 6, D-044)

La pantalla con **el mismo servidor de RASTER corriendo dentro de la página**, para jugar en un solo aparato sin instalar nada. Nada del juego se reescribe:

- `apps/screen/vite.web.config.ts` compila la pantalla arrancando por `web/boot.ts` y cambia, solo en esa compilación, lo que es de Node: `socket.io` y `socket.io-client` por `web/bus.ts` (Socket.IO en memoria: salas, respuestas, timeout; los mensajes viajan copiados y en otra tarea, como por la red), `node:fs` por archivos en memoria guardados en localStorage, y `node:path`, `url`, `os`, `crypto`, `http`, `zlib` por versiones mínimas (`web/shims/`).
- `web/boot.ts` siembra los manifiestos de los juegos invitados (Salto y PULSO), importa `server/index.ts` y después `main.ts`. En la web se esconden Modo Fiesta, Cuenta y Tienda (`window.__RASTER_WEB__`).
- **Se instala como aplicación** (D-180): `web/install.ts` ofrece instalarla y maneja el "atrás" de Android; `web/app/` tiene el manifiesto, los íconos y el guardador `sw.js`. La compilación le escribe la versión y la lista de archivos.
- **Mando en pantalla** (D-179): `input/touch-pad.ts`. `gameBox()` dice qué espacio dejan los pulgares, y ahí se dibujan TRAZO y ORUGA.
- `pnpm build:web` deja `dist/web/`; la landing la compila en `dist/landing/jugar/`.

## RASTER ONE (Etapa 6)

Opción A: el mismo software web en un mini PC que arranca directo en la pantalla (modo kiosco). Opción B: **app nativa** para proyectores y televisores con Android, sin Capacitor ni envoltorios web (D-010). El control sigue siendo web en los celulares (QR) en ambos casos. Pendiente antes de la Etapa 6: decidir si la app nativa trae su propio servidor y motor de dibujo, o si se conecta a un servidor RASTER en la red.

## Mapa del espacio para los juegos (`/espacio`)
El servidor entrega en `GET /espacio` el mapa del espacio del lugar (D-033), armado desde la calibración. Lo usa RISCO para generar su nivel con lo que hay en la pared (D-034, D-046). En desarrollo Vite lo pasa al servidor (proxy, como `/juegos/`). La versión web no lo tiene: RISCO usa sus salas de respaldo.

## RASTER Estudio (Etapa 8, D-049)

- `packages/shared/studio.ts`: el modelo (`StudioAsset`, `StudioArt`, efectos, colores, fondos), `sniffImage` (qué imagen es por sus bytes) y `cleanArt` (valida lo que llega del panel).
- `packages/shared/studio-render.ts`: `logoCells` (la imagen a celdas del muro, separando el logo del fondo) y `renderArt` (pulso, glitch, partículas). La usan la pantalla y la vista previa del panel.
- `server/studio/studio.ts` (`StudioStore`): imágenes en `.raster/estudio/<id>.<ext>` y la lista en `estudio.json`. En `server/index.ts`: `POST /estudio/subir`, `GET /estudio/<id>`, eventos `studio:art`, `studio:delete` (el panel o la pantalla, D-065) y `studio:state` (a pantallas y paneles). Si se borra el arte que se muestra, las visuales vuelven a la escena.
- `apps/screen/visual/layer.ts`: si `VisualState.art` apunta a un arte, dibuja su fondo (negro o una escena más tenue) y el logo encima.
- `apps/controller/operador/studio.ts`: la sección Estudio del panel (subir, escribir un cartel, editar con vista previa, proyectar, borrar).
- DAKART (D-125): `packages/games/derrape/` tiene las pistas, la física, los peligros, los rivales y la historia, sin nada de pantalla. `apps/screen/invitados/derrape/` es el juego invitado: `stage.ts` arma la escena, `renderer.ts` y `shaders.ts` la dibujan en WebGL2 según la calidad, `livery.ts` pinta los carros y `sound.ts` hace el sonido.
- RISCO mundo abierto (D-066): `packages/games/risco/world.ts` (las nueve escenas, el paso entre ellas, sellos, puerta, chorros de fuego y el piso seguro para reaparecer; `worldDepth` saca la dirección de la vista 2.5D de la caja 3D). `world-trip.ts` y `world.paredes.ts` prueban con la física de verdad que todo se recorre. El mapa del espacio trae `solidos` (las cajas del Objeto 3D con sus 8 esquinas proyectadas).
- `apps/screen/studio/art-panel.ts` (D-065): lo mismo desde la pantalla (Inicio > Arte), con mouse, teclado o mando. Sube con la ficha de la pantalla (`x-raster-pantalla`) y edita con `studio:art` y `studio:delete`, que el servidor acepta de la pantalla o del panel (`canCalibrate`). "Arte de muestra" trae las piezas de `apps/screen/public/muestras/` (las dibuja `scripts/arte-muestra.mjs`).
- Carteles: `packages/shared/pixelfont.ts` (letra de píxeles 5×7 propia, sin archivos de fuente). `artCells` (en `studio-render.ts`) arma imagen + texto (o solo texto, partido en renglones con la letra más grande que quepa) y, si el texto no entra, lo deja para que corra (`renderArtCells`). Un arte sin imagen tiene `asset: null` y necesita texto.
- Horario por arte: `desde`/`hasta` en `StudioArt`; `artScheduleAction` (en `studio.ts`, pura) dice qué hacer al pasar de un minuto a otro y `VisualControl.tick` lo aplica con los artes del Estudio (el reloj del servidor corre cada 5 s).
- Cuenta regresiva: `cuenta` en `StudioArt`; `artText` (en `studio.ts`) arma el texto de ese momento (el del arte y la cuenta en su propio renglón, con `"\n"`), que la pantalla y la vista previa rehacen cada segundo. La cuenta usa la hora del aparato que proyecta.
- Videos y GIF animados: `sniffImage` reconoce también MP4 y WebM (hasta 40 MB; las imágenes siguen en 3 MB). `GET /estudio/<id>` responde por partes (Range, `byteRange` en `server/studio/studio.ts`), como lo piden los navegadores para los videos. En el navegador, `packages/brand/studio-source.ts` (`StudioSource`) da el cuadro de ahora de una imagen, un GIF (con `ImageDecoder`, respetando el tiempo de cada cuadro; si el navegador no lo tiene, quieto) o un video (en silencio y en loop); la pantalla y la vista previa rehacen las celdas solo cuando cambia el cuadro, y solo corre el video que se está mostrando. Los videos se dibujan en modo foto (`logoCells(..., photo)`): sin buscar fondo, lo negro queda apagado y lo claro prende con su color.
- Vista previa en la pared: `packages/shared/wall-preview.ts`. `wallLookup` arma una vez por calibración la tabla "qué celda del arte cae en cada punto de la ventana del proyector" (con la homografía de las 4 esquinas; lo tapado y lo de fuera de la pared marcados aparte) y `renderWallPreview` la lee en cada cuadro. El panel la recibe con `calibration:state` (`setCalibration` en `operador/studio.ts`). La malla curva no se dibuja.
- Lottie (D-050): `packages/shared/lottie.ts` (puro). `parseLottie` lee y lista lo que no se dibuja; `isLottie` lo usa el servidor (`sniffAsset` en `studio.ts`, mime `application/json`); `lottieFrame` da para un fotograma la lista de rellenos y contornos con sus trazados ya en coordenadas de la animación. `StudioSource` los pinta con `Path2D` al tamaño del muro y pasa los pixeles a `logoCells` como cualquier imagen con transparencia.

## Archivo .raster y comunidad (D-063)

- `packages/shared/pack.ts` (puro): `encodePack` / `decodePack`. Forma: `RASTERPK`, versión, largo del manifiesto (4 bytes), manifiesto JSON (`tipo`, `nombre`, `autor`, `creado`, `datos`, largos de `archivos`) y los archivos seguidos. Tipos: `arte` y `lugar`. `decodePack` revisa forma y largos; lo de adentro lo revisa quien lo abre.
- `server/studio/pack.ts`: `artPack` (arte sin id ni horario + su imagen), `venuePack` (`calibration.exportVenue()`) y `openPack` (un arte entra por `StudioStore.importArt`, que reconoce el archivo por sus bytes y da ids nuevos; un lugar va a `importVenue` solo con `replaceVenue`). Rutas en `server/index.ts`: `GET /paquete/arte/<id>`, `GET /paquete/lugar`, `POST /paquete/abrir` (clave del panel en `x-raster-key` o la ficha `packToken` que la pantalla recibe en `screen:hello`; `x-reemplazar: si` para un lugar).
- Comunidad en la pantalla: `apps/screen/account/community.ts` (`CommunityCloud`: tabla `community_items` y depósito privado `comunidad` de Supabase, por la API directa; vistas previas con URL firmadas), `thumb.ts` (vista previa JPEG 640 × 360 del arte dibujado como muro de LED con `renderArtCells`) y `community-panel.ts` (la ventana, con foco espacial para el mando). `Auth.api` llama como visitante si no hay sesión (lo público) y `Auth.raw` sube y baja archivos.
- Reglas en la base: `supabase/migrations/20261214_comunidad.sql` (ver lo publicado sin cuenta; publicar con Pro y en revisión; moderar con `profiles.moderador`).

## Escaneo con cámara (Etapa 9, D-051)

- `packages/shared/scan.ts` (puro): `SCAN_MARKERS` (dónde van las 4 marcas en la ventana), `findMarkers` (manchas verdes en la foto, ordenadas, con la homografía foto ↔ ventana o un mensaje de qué hacer), `rectify` (la foto enderezada, como la ve el proyector) y `windowInPhoto`.
- La pantalla muestra las marcas con `CalibrationState.scan` (pasajero, como el patrón de prueba; evento `calibration:scan`), en una capa de la ventana encima de todo (`calibration/output.ts`, `.scan-markers`).
- `apps/controller/operador/scan.ts`: la sección "Escanear la pared" del panel. La foto se revisa en el celular y no viaja; el resultado (320 × 180) queda en `scanPanel.result` para los pasos siguientes (visión clásica, corrección).
- Paso 2 y 3 (D-052): `packages/shared/wall-vision.ts` (`findWallObjects`, puro) busca en la foto enderezada lo que no es pared y lo clasifica (repisa, cuadro, globo, otro) en su propia inclinación; devuelve objetos en coordenadas de la ventana. El panel (`operador/scan.ts`) los dibuja numerados sobre la foto, deja cambiar la clase o quitarlos y los agrega con `calibration:objects` (ids `e1`, `e2`…, hasta 24 por montaje).
