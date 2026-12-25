# Paridad de juegos

Lo que **todo juego de RASTER** tiene que tener, y en qué está cada uno. Si se suma un juego, se agrega su columna; si se suma un requisito, se revisa en todos. Pedido del dueño (2026-12-13).

## Lo que todo juego debe tener

1. **Celular**: se juega con el control del QR (botones con nombre, o zona táctil).
2. **Mando**: se juega con un mando conectado a la pantalla.
3. **Teclado**: se juega con el teclado (en el computador de la pantalla).
4. **Pausa**: Start del mando o P del teclado abre el menú de pausa y **el juego se detiene de verdad**.
5. **Volver a empezar** desde la pausa.
6. **Salir al catálogo**: Select del mando, mantener Esc, o desde la pausa. Siempre lo hace RASTER.
7. **Sonido sí o no**: desde la pausa (y M en los juegos propios). Uno solo para toda la pantalla: si se apaga en un lado, se apaga en todos.
8. **Ayuda de controles**: cómo se juega, en la portada del juego o en la pausa.
9. **Resultados y "otra"**: al terminar, qué pasó y cómo jugar otra vez.
10. **Calma** (D-054): sin destellos de más de 3 por segundo, brillo dentro del presupuesto (`scripts/brillo-destellos.mjs`).
11. **Resoluciones**: se ve bien de 1280×720 a 4K y en ultra ancha (`scripts/capturas.mjs`).
12. **Sin internet**: nada que dependa de un servicio de afuera para jugar.
13. **Escribir con mando**: si el juego pide texto, se puede escribir con el mando (teclado en pantalla, punto 4 del modo nocturno).

## Cómo lo cumple un juego invitado

RASTER pone la mitad (salir, sonido, ayuda y "volver a empezar" desde su menú). El juego pone la otra mitad escuchando estos avisos en su ventana (todo en `docs/juegos/INVITADOS.md`):

- `raster-pause` (`detail: { paused }`): el menú de pausa de RASTER se abrió o se cerró. El juego se detiene.
- `raster-sound` (`detail: { muted }`): sonido sí o no. Los del mismo origen además pueden leer `localStorage["raster-sonido"]` (`"no"` = apagado) y el evento `storage`.
- `raster-profile` (`detail: { name, avatar, color }` o `null`): el perfil de RASTER de quien juega (D-113), opcional. PULSO lo muestra y guarda sus récords por jugador.
- `raster-lite` (`detail: { on }`): modo liviano (D-062), opcional. RISCO lo usa (menos lluvia, sin haces de luz ni polillas).
- `parent.postMessage({ raster: 'pausa' }, '*')`: el juego pide el menú de pausa de RASTER (para los que leen el mando por su cuenta y reciben Start).
- `"controls"` en `raster.json`: la línea de ayuda que muestra la pausa. Sin ella, RASTER la arma con los botones.
- "Volver a empezar" recarga el juego: funciona con cualquier invitado sin que haga nada.

## En qué está cada juego (2026-12-14)

✓ = lo tiene · ✗ = le falta · — = no aplica

| | Estela | TRAZO | RISCO | Salto (demo, solo pruebas) | PULSO | DERRAPE |
|---|---|---|---|---|---|---|
| 1. Celular | ✓ | ✓ | ✓ (dos toques = dash) | ✓ | ✓ (gestos) | ✓ |
| 2. Mando | ✓ | ✓ | ✓ | ✓ (botones del celular) | ✓ (propio) | ✓ (propio) |
| 3. Teclado | ✓ (dos jugadores) | ✓ (dos jugadores) | ✓ | ✓ | ✓ | ✓ |
| 4. Pausa que detiene | ✓ | ✓ | ✓ **nuevo** | ✓ **nuevo** | ✓ la suya y la de RASTER **nuevo** | ✓ la suya y la de RASTER |
| 5. Volver a empezar | ✓ | ✓ | ✓ **nuevo** (nivel nuevo) | ✓ **nuevo** | ✓ el suyo | ✓ |
| 6. Salir al catálogo | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 7. Sonido sí o no | ✓ | ✓ | ✓ **nuevo** (sonidos y lluvia) | — (no tiene sonidos) | ✓ **nuevo** (escucha `raster-sound`) | ✓ (escucha `raster-sound`) |
| 8. Ayuda de controles | ✓ **nuevo** (pausa) | ✓ **nuevo** (pausa) | ✓ portada y pausa | ✓ **nuevo** (pausa) | ✓ la suya y `controls` **nuevo** | ✓ (pausa) |
| 9. Resultados y otra | ✓ (podio) | ✓ | ✓ (Cumbre) | — (demo sin meta) | ✓ | ✓ |
| 10. Calma | por medir | por medir | ✓ (destello suave, uno por segundo) | ✓ | por medir | por medir |
| 11. Resoluciones | ✓ | ✓ | ✓ (escala entera) | ✓ | ✓ | ✓ |
| 12. Sin internet | ✓ | ✓ | ✓ | ✓ | ✓ (menos el buscador y el convertidor de YouTube, D-056) | ✓ |
| 13. Escribir con mando | — | — | — | — | ✓ **nuevo** (el teclado en pantalla entra al buscador) | — |

## Lo que se arregló (2026-12-14)

- **El menú de pausa quedaba debajo del juego invitado** a pantalla completa (no se veía ni se podía tocar): ahora va encima.
- **RISCO con mando no tenía pausa**: Start se le pasaba al juego y el juego lo ignoraba. Ahora Start o P piden la pausa de RASTER y el juego se detiene. Abierto solo, tiene su propia pausa.
- **RISCO no tenía sonido**: sonidos cortos sintetizados (salto, doble salto, pared, caída, dash, fragmento, cristal, muerte, agua, sala nueva, cumbre) y lluvia de fondo que sigue al clima. M lo prende y lo apaga.
- **Los invitados seguían corriendo debajo de la pausa de RASTER**: ahora RASTER avisa con `raster-pause` (RISCO y Salto lo escuchan).
- **La pausa no decía cómo se juega**: ahora muestra los controles del juego en pantalla.
- **Sonido desde la pausa** en todos los juegos, y "Volver a empezar" también en los invitados.
- **Teclado en pantalla** (`apps/screen/input/osk.ts`): con el mando se escribe en cualquier campo de la pantalla (cuenta, nombres del mapping, medidas) y de los juegos invitados. Se abre solo al enfocar un campo si se viene usando el mando, o con A sobre un campo. Cruz o stick mueven (mantener repite), A escribe, B borra, X espacio, Y mayúscula, LB/RB cursor, Start "Listo" (pasa al campo siguiente o envía), Select cierra. Las medidas abren un teclado numérico.

## Pendiente

- ~~PULSO: escuchar `raster-pause` y `raster-sound`, y `"controls"`~~: hecho el 2026-12-14 (rama `raster`, commit 6ab07dc).
- ~~**Calma de Estela, TRAZO y PULSO**~~: medido el 2026-12-14 con `node scripts/brillo-destellos.mjs --juegos`. Estela (bots) brillo 0,009, pico 0,55, 0,5 destellos por segundo; TRAZO brillo 0,070, pico 0,98, 0; PULSO (portada) brillo 0,021, pico 0,90, 0. Todo dentro del presupuesto. **Ojo:** Estela se grabó a solo 4 cuadros por segundo (Pixi sin tarjeta de video), así que no se pueden descartar destellos rápidos: mirarlo en el proyector. PULSO solo se midió en su portada, no jugando.
- ~~**Ajustar proyección** desde la pausa de un invitado~~: hecho el 2026-12-14. El juego queda quieto y escondido mientras se calibra; al salir vuelve el menú de pausa.
- ~~**Escribir con mando en PULSO**: probarlo con su buscador de canciones.~~ Hecho 2026-12-14: con el mando a mano, enfocar el buscador abre el teclado de RASTER; A escribe y B borra sin cerrarle el panel a PULSO, porque dentro de RASTER el juego recibe el mando por `raster-pad` y el teclado lo consume antes (e2e "teclado en pantalla en PULSO").
- En el modo bar (Fiesta) la pausa la maneja el panel del operador; no cambia.
