# Identidad de los juegos propios de RASTER

Pedido del dueño (2026-12-14): los juegos propios "se ven genéricos". Cada uno necesita una pantalla principal que se entienda, una intro corta, una identidad visual propia y, si se puede, un nombre mejor. PULSO ya tiene la suya.

El código está en `apps/screen/modes/game-art.ts` (dibujos y frases) y en `apps/screen/style.css` (sección "Identidad de los juegos propios"). La decisión es D-075.

## Lo que ya está hecho

- **En el catálogo**, cada juego propio tiene su dibujo en lugar de la letra grande. Los invitados de otros siguen con la letra.
- **"¿Quién juega?" es la pantalla principal del juego.** Arriba va el dibujo a lo ancho, el nombre escrito con la letra del juego y una frase que dice de qué se trata.
- **La intro corta**, de menos de un segundo, se arma cada vez que se abre: el dibujo entra por franjas de abajo hacia arriba y las letras llegan una por una, cada juego a su manera. No hay destellos, como pide D-054.
- Los dibujos son SVG dentro del código: no pesan, se ven nítidos en cualquier pared y no hay archivos que bajar.

## Cada juego

| Juego | De qué se trata | Dibujo | Letra del nombre | Cómo llega en la intro | Colores |
|---|---|---|---|---|---|
| Estela | Motos de luz: cada uno deja su estela y el que choca queda fuera | Tres estelas con giros en ángulo recto sobre una rejilla, con la cabeza blanca | Blanca con brillo verde, subrayada por una estela | Las letras se corren desde la izquierda, como la luz | Rojo, verde y azul (los de las mesas) |
| TRAZO | Un stickman con armas contra sombras, en la pared y en las caras de una caja | El stickman de tiza con la espada y el arco del corte, una caja de fondo y dos sombras de ojos rojos | Tiza blanca un poco torcida, con sombra verde | Las letras suben | Blanco tiza, verde del corte, negro y rojo de las sombras |
| ORUGA | Tanques que se disparan en arco y rompen la tierra | Dos tanques en lomas, el arco punteado de la bala y un sol ámbar | Ámbar, espaciada, con las letras a distinta altura (el terreno) | Las letras caen y rebotan apenas, como un tanque | Ámbar, rojo y azul de los tanques, cielo magenta oscuro |
| RISCO | Subir una pared de saliente en saliente | Un acantilado en escalones, una persona trepando y la bandera verde arriba | Cada letra un escalón más arriba | Las letras suben | Azul frío de noche, blanco de los salientes, verde de la meta |

RISCO, por ahora, solo tiene su dibujo en el catálogo: entra como juego invitado y no pasa por "¿Quién juega?".

## Nombres elegidos por el dueño (2026-12-15)

| En el código | En pantalla |
|---|---|
| Estela | **SLATER.IO** |
| TRAZO | **STICKBRAWL** |
| ORUGA | **TANKS TANKS** |
| RISCO | RISCO (se queda) |

Se cambiaron los textos que ve la gente: el catálogo, "¿Quién juega?", la presentación de cada partida, el panel del operador, el control, la Cuenta y la landing. Los identificadores internos (`estela`, `trazo`, `oruga`) siguen igual. Los nombres largos usan una letra más chica en el catálogo y en "¿Quién juega?" para no cortarse.

Aviso dado al dueño: SLATER.IO se parece mucho a slither.io, un juego que existe. Ninguno de los tres nombres se revisó en registros de marca.

## Nombres: propuestas de antes (2026-12-14)

Cambiar un nombre es una decisión del dueño, así que el código sigue con los de hoy. Cada nombre está en un solo lugar del catálogo (`apps/screen/modes/modes.ts`), y cambiarlo es una línea.

Antes de usar cualquiera, falta buscar si hay otro juego o marca con ese nombre. Ninguno de estos se revisó en tiendas ni en registros de marca.

| Hoy | Propuestas | Por qué |
|---|---|---|
| Estela | **RASTRO**, HILO, LUMBRE | RASTRO suena a RASTER y dice lo que pasa: cada uno deja su rastro. Es corto y se grita fácil en un bar. |
| TRAZO | **TIZA**, GARABATO, ESBOZO | TIZA es la identidad visual en una palabra (líneas blancas en la pared). GARABATO es más gracioso y muy de aquí. |
| ORUGA | **CRÁTER**, ORUGA (dejarlo), BOMBARDA | CRÁTER dice lo que deja cada disparo. ORUGA tiene gracia y ya se usa; se puede quedar. |
| RISCO | **CUMBRE**, RISCO (dejarlo), SALIENTE | RISCO ya es bueno. CUMBRE dice la meta. |

Recomendación: RASTRO para Estela (es la que más gana), y dejar ORUGA y RISCO. TRAZO o TIZA queda a gusto del dueño.

## Qué sigue

- Cuando el dueño elija nombres: cambiar el catálogo, los documentos de cada juego, el panel del operador, la landing y `docs/producto/RASTER-HOY.md`.
- Que el escenario de cada juego use la misma identidad. TRAZO ya tiene su arte (`TRAZO-arte.md`); faltan los títulos dentro del juego, como "RONDA 1".
- Al terminar las identidades: el tráiler (PENDIENTES), para que salgan los dibujos nuevos.
