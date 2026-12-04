# TRAZO — Guía de arte

**Estado:** aprobada. El dueño eligió el **estilo 1, Neón** (2026-12-04). También le gustaron los stickmen de la maqueta y pidió más poses para que se muevan con más fluidez. Los estilos 2 y 3 quedan como referencia.
**Maquetas:** `apps/screen/maquetas/trazo-arte.html` (con `pnpm dev`, abrir `http://localhost:5173/maquetas/trazo-arte.html`). Teclas: 1 neón, 2 LED, 3 mezcla, W pared o solo proyección, L luz del bar, Espacio pausa. Capturas en `.tmp/shots/arte-*.png`.

Esta guía sigue la plantilla de la skill `create-game-assets` (`.claude/skills/create-game-assets/assets/art-direction-brief.md`).

## La idea en una línea

**Lo real es el nivel; el proyector solo lo traza y lo ilumina.** Los objetos de la pared (repisa, cuadro, televisor, bafle, caja, barra) son las plataformas y los muros. No se pintan encima: se dibuja luz alrededor de ellos.

## Marco del juego

- **Fantasía del jugador:** "mi muñeco corre por las cosas del bar": salta a la repisa, trepa el bafle, pelea encima del cuadro.
- **Verbos:** correr, saltar, trepar muros saltando de pared, golpear, recoger armas.
- **Motor:** pantalla en el navegador. Hoy Canvas2D por superficie; el motor nuevo (fase 3) usa PixiJS 8 con `pixi-filters` (resplandor) y `PerspectiveMesh` por superficie.
- **Plataformas:** proyector sobre pared real (lo principal), televisor y monitor (respaldo).
- **Cámara:** fija, de frente a la pared; cada superficie con su homografía (D-021).
- **Resolución de trabajo:** 1920 × 1080 del proyector. La pared de LED es de 320 × 180 puntos (un punto cada 6 px).
- **Tamaño en pantalla:** stickman de unos 140 px de alto (un 13 % del alto); en una pared de 3 m mide unos 40 cm.

## Sistema visual

- **Formas:** los objetos reales son rectángulos y siluetas simples; la luz los sigue por fuera, a 8 px del borde. Personajes de trazo, cabeza redonda, extremos redondos.
- **Siluetas (prioridad):** 1) personajes, 2) bordes que se pisan, 3) golpes y tinta, 4) halos y fondo. Si algo del fondo compite con un personaje, se apaga.
- **Valores:** fondo muy oscuro (la pared casi apagada), bordes que se pisan en blanco puro, personajes al máximo de brillo de su color. Encima de los objetos, nada (negro): un objeto oscuro (televisor, bafle) no refleja la proyección, así que dibujar encima se desperdicia y ensucia.
- **Roles de color (de `docs/marca/tokens.css`):**
  - Héroes: el color de su mesa (`--raster-red` #FF2D55, `--raster-green` #00FF85, `--raster-blue` #2E6BFF, y ámbar o magenta para mesas 5 y 6).
  - Sombras (enemigos): ámbar `--raster-amber` #FFB020, huecas y con cuernos (forma distinta, no solo color).
  - Estructuras: blanco `--raster-white` #F2F2F2 en lo que se pisa, gris `--raster-gray` #9A9A9A en el contorno.
  - Halo de LED detrás de los objetos: violeta (no es color de ninguna mesa).
  - Fondo: azul noche muy oscuro (LED con tramado y barrido raster, el estilo que el dueño aprobó).
- **Materiales:** ninguno pintado. La "textura" es la del objeto real, y en el estilo LED la de los puntos.
- **Bordes:** lo que se pisa tiene línea gruesa con remates hacia abajo en las puntas; lo que se trepa, marcas de agarre cada 30 px a los costados; lo decorativo (botellas), línea fina gris o halo suave.
- **Luz:** cada héroe ilumina un poco la pared a su alrededor con su color. Sin sombras falsas.
- **Detalle:** poco y donde se juega. Nada de ciudades, lunas ni edificios inventados (eso era D-022 y se reemplaza).
- **Movimiento:** stickman con ragdoll activo (ya existe), chispas cortas al golpear, tinta que queda pegada en los bordes y chorrea, barrido raster lento en el fondo.
- **Exclusiones:** nada pintado encima de los objetos reales; nada de synthwave (cuadrículas de neón en perspectiva, soles a rayas); nada de copiar arte de Stick Fight; sin emojis ni íconos de stock.

## Los tres estilos de las maquetas

| Estilo | Fondo y objetos | Personajes y golpes | A favor | En contra |
|---|---|---|---|---|
| **1. Neón** | Velo azul noche; cada objeto con contorno gris y borde de luz blanco con resplandor | Trazo nítido con resplandor (bloom) | Lo más limpio y legible de lejos; el objeto real se ve tal cual | Puede sentirse vacío en paredes grandes |
| **2. Pantalla LED** | Toda la pared es un muro de LED: tramado, barrido raster, halo violeta detrás de cada objeto | En pixel art, dentro del mismo muro de puntos | Muy de la marca (muro de LED aprobado); se ve "lleno" | Personajes menos nítidos; de cerca se ven los puntos |
| **3. Mezcla** | Lo del LED (fondo y halos) | Bordes que se pisan, personajes, tinta y chispas en neón | Lleno y a la vez nítido donde importa | Lo más costoso de dibujar (las dos capas) |

## Contrato técnico (para el motor nuevo)

- **Capas por superficie:** fondo (LED o velo) → halos de objetos → bordes → tinta → personajes → chispas. Lo de LED se dibuja en una textura de 320 × 180 y se agranda sin suavizar, con una máscara de puntos encima.
- **Paleta del LED:** paleta corta (17 a 19 colores de la marca) con tramado Bayer 4 × 4. Ningún color fuera de la paleta.
- **Resplandor:** `AdvancedBloomFilter` de `pixi-filters` solo en la capa de neón, con el área del filtro fijada a la superficie para que no se recorte.
- **Medidas de los objetos:** salen del trazado del operador (fase 2), en unidades de juego; el arte se acomoda a lo que haya, no al revés.
- **Rendimiento:** meta 60 cuadros por segundo en el computador del bar. El tramado del LED se hace en la CPU (57 600 puntos por cuadro); si cuesta, se pasa a un shader.

## Objetivo visual

- **Referencias aprobadas:** `.tmp/shots/arte-neon-pared.png` (estilo de TRAZO) y el muro de LED con tramado y barrido raster (pantalla de espera, landing; no se usa en TRAZO).
- **Sí:** objetos reales intactos y bordeados de luz; personajes que se distinguen por color y por forma; tinta que cuenta la pelea.
- **No:** fondos pintados encima de los objetos; colores de mesa usados en estructuras; brillos tan fuertes que tapen a los personajes.
- **Captura de referencia:** `.tmp/shots/arte-neon-pared.png`, `arte-led-pared.png`, `arte-mezcla-pared.png` (sobre la pared simulada, bar oscuro) y sus versiones `-cruda` (solo lo que sale del proyector).
- **Aprobación:** dueño, 2026-12-04: estilo 1, Neón.
