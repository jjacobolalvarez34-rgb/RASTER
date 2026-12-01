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
│  │  └─ calibration/  Ajuste de 4 esquinas (homografía) y patrón de prueba.
│  ├─ controller/      El control en el celular. Vite + TypeScript, sin framework pesado.
│  └─ operator/        Panel del operador: iniciar, pausar, cambiar juego, calibrar.
├─ server/
│  ├─ rooms/           Salas, jugadores, reconexión.
│  ├─ loop/            Bucle del juego a ritmo fijo (30–60 ticks/s).
│  └─ index.ts
├─ packages/
│  ├─ shared/          Protocolo de mensajes y tipos. Única fuente de verdad.
│  ├─ games/           Un juego por carpeta, todos con la misma interfaz.
│  │  └─ estela/       El primer juego (diseño en docs/juegos/ESTELA.md).
│  └─ visuals/         Escenas de RASTER VISUAL (Etapa 4).
├─ tests/              Playwright: pantalla + controles simulados.
└─ docs/               BITACORA, ROADMAP, ARQUITECTURA, DISENO, DECISIONES, PRUEBAS, juegos/, marca/, producto/.
```

Monorepo con **pnpm workspaces**. TypeScript estricto en todo.

## Cómo viaja la información

1. La pantalla crea una sala y muestra un QR con la dirección local del control (ej. `http://192.168.0.10:5174/?sala=K7Q2`).
2. El celular abre el control, elige nombre y se une a la sala. Recibe un `playerId` que guarda en el navegador para reconectarse.
3. El celular manda **intenciones**: `{ type: "input", action: "left" | "right" | "a", pressed: boolean }`.
4. El servidor aplica las intenciones al estado del juego en cada tick y manda el estado a la pantalla.
5. La pantalla solo dibuja. El control solo muestra botones y lo que le diga el servidor (vibrar, "perdiste", "tu turno").

Todos los mensajes están tipados en `packages/shared/protocol.ts`. Si se agrega un mensaje, se agrega ahí primero.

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

## Calibración y mapping (Etapas 3 y 7)

Todo lo que se dibuja (juegos y visuales) pasa por una capa de **salida** en `apps/screen/calibration/`, que decide cómo se deforma la imagen para calzar en la superficie real. El contenido nunca sabe cómo está puesto el proyector.

| Nivel | Etapa | Cómo funciona | Para qué |
|---|---|---|---|
| Un plano | 3a | Una homografía a partir de 4 esquinas, aplicada con `matrix3d`. | Paredes. |
| Varios planos | 3b | Una homografía por zona + máscaras de polígonos en negro. Cada zona recibe su parte del contenido. | Barras, cajas, escenarios. |
| Malla | 3c | La imagen se dibuja como textura en WebGL sobre una malla de N×M puntos movibles, con interpolación suave. | Globos, carpas, columnas. |
| 3D | 7 | Modelo 3D del objeto + cámara virtual con la matriz de proyección del proyector (3×4, calculada con DLT/PnP a partir de ≥ 6 puntos). Render con Three.js. | Fachadas, objetos, marcas. |

- Las calibraciones se guardan por lugar (`venues/<nombre>.json`) con el tipo de nivel y sus puntos.
- La homografía y la matriz de proyección viven en `packages/shared/geometry/` con pruebas propias (casos conocidos, error de reproyección).
- Una superficie puede combinar niveles (ej. pared plana + globo con malla).

## RASTER VISUAL (Etapa 4)

Escenas en `packages/visuals/` que leen el micrófono del computador con la Web Audio API (análisis de frecuencias) y reaccionan al bajo y a los agudos. Usan el mismo contenedor calibrado que los juegos.

## RASTER ONE (Etapa 6)

El mismo software empaquetado: un mini PC que arranca directo en la pantalla (modo kiosco) o una app para proyectores y televisores con Android. Por eso todo es web desde el inicio.
