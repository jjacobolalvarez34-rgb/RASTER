# Investigación: arte de videojuegos, juegos de mapping con objetos reales y skills (2026-12-04)

Pedido del dueño: buscar repos o skills de diseño de sprites y videojuegos, porque TRAZO "se ve terrible", y ver si está bien inventar estructuras cuando el juego lo dicta el plano 3D frente al proyector. Al final: ¿lo que hacemos ya existe? ¿es escalable?

## 1. Skills para Claude Code

| Repo | Qué hace | Licencia | ¿Depende de un servicio pago? | ¿Instalada? |
|---|---|---|---|---|
| [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | 79 skills de desarrollo de juegos con un "router" (Godot, Unity, Phaser, PixiJS, three.js…), con código probado en los motores | Apache-2.0 | No | Sí, 14 de ellas (abajo) |
| [mankidev/codixel](https://github.com/mankidev/codixel) | Pixel art con código: sprites, animación con huesos, efectos (fuego, humo, rayos). Parte de una referencia real; tramado solo en los bordes de color, cambio de tono con la luz, contornos con rim light | MIT | No | Sí (sin sus imágenes de ejemplo, 23 MB) |
| [jasonmello/pixelstrata](https://github.com/jasonmello/pixelstrata) | Juegos en pixel art con PixelLab (sprites) y ElevenLabs (sonido) | — | Sí | No |
| [Sprite-Fusion/spritefusion-skills](https://github.com/Sprite-Fusion/spritefusion-skills) | Sprites a medida, 8 direcciones, animaciones, mapas normales, con servidor MCP propio | — | Sí | No |
| [ianlintner/ai-pixel-art-image-generation](https://github.com/ianlintner/ai-pixel-art-image-generation) | Pixel art con generadores de imágenes (gpt-image, Gemini), paletas, exporta a Tiled | — | Sí | No |
| [jay6697117/game-skills](https://github.com/jay6697117/game-skills/blob/main/.claude/skills/game-character-sprites/SKILL.md) | Hojas de sprites de personajes (32/64/128 px, 4 u 8 direcciones) | — | — | No |
| [HoangLong256/spritefx](https://github.com/HoangLong256/spritefx), [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) | Efectos de pixel art desde código (244 efectos en pixelfx) | — | No | No (consulta si hace falta) |

Las que dependen de servicios pagos en internet no se instalaron: RASTER funciona sin internet y no queremos depender de una suscripción para el arte.

**Instaladas en `.claude/skills/`** (copiadas del commit `523eb36` de gamedev-skills y `604a9dc` de codixel; licencias en `.claude/skills/_licencias/`):

- `platformer`: sensación de salto (tiempo de gracia al salir de un borde, salto anticipado, altura variable), salto de pared, peligros.
- `game-feel`: temblor, pausa al golpear (hit-stop), curvas de movimiento, aplastar y estirar, empuje.
- `level-design`: medidas del jugador, bloqueos por habilidad, maquetas, ritmo.
- `pixijs-rendering`: PixiJS 8 (el que ya usan Estela y la sala).
- `create-game-assets`: guía de estilo, sprites, texturas, revisión y registro de licencias de cada recurso.
- `input-systems`, `physics-tuning`, `shader-programming`, `procedural-gen`, `game-ui-ux`, `camera-systems`, `performance-optimization`, `audio-design`, `game-docs`.
- `codixel`: pixel art por código.

No se instaló el "router" (supone que están las 79 skills y todos los motores).

## 2. Juegos de mapping con objetos reales (lo más importante)

| Proyecto | Qué hace | Notas |
|---|---|---|
| **Wall War** (May Bros Studio) | Pelea de stickmen con física de muñeco de trapo proyectada en la pared; se toca alrededor de cuadros y repisas y se vuelven plataformas | Solo iPhone, exige mandos. Ya estaba en `docs/producto/REFERENCIAS.md`. Es lo más parecido a TRAZO. |
| **Nug of War** | Copia abierta de Wall War para Android y Windows; se dibujan cajas y repisas sobre la pared | Ya estaba en `REFERENCIAS.md`. |
| [**Beam**](https://github.com/JerzySukiennik/beam) (JerzySukiennik) | Proyector + celulares por QR; se trazan los objetos de la pared (rectángulo, elipse, polígono, pincel, sumar y restar formas) y cada uno toma un material: sólido, plataforma, agua, lava, hielo, rebote, bloque sorpresa, pantalla animada, máscara | Casi nuestro mismo planteo. Detalles abajo. **No se vio licencia**: se trata como "todos los derechos reservados"; tomamos ideas, no código. |
| Tee Ken Ng, [plataformero en su cuarto](https://80.lv/articles/artist-turns-bedroom-into-interactive-game-scene) | El personaje salta sobre notas adhesivas, libros y un cuadro reales | Godot + MadMapper. "El juego es un montón de colisionadores invisibles y un sprite". |
| Tee Ken Ng, [Plato](https://daily.dev/posts/this-platformer-lets-you-use-shadows-of-real-life-objects-to-play-95oevifma) | Las sombras de objetos reales (y manos) son rampas, leídas con una cámara | TouchDesigner + Godot + MadMapper. |
| i.Ge ([ACM, 2015](https://dl.acm.org/doi/pdf/10.1145/2677199.2687910)) | Una cámara reconoce objetos reales y los vuelve plataformas | Académico. |
| EELS (B-Reel), [juego multijugador en mapping](https://projection-mapping.org/projection-mapping-multiplayer-game/) | Anguilas sobre superficies 3D, controladas con el celular | Antiguo. |
| Patentes de EE. UU. | Superficies de juego aumentadas ([8292733](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8292733)), juego en superficie proyectada ([11600132](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11600132), [12039828](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12039828)), realidad mixta ([11666825](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11666825)) | Revisadas el mismo día: sección 2b. |

**Cómo lo hace Beam (ideas que nos sirven):**
- Dibuja directo en el espacio del proyector con three.js: la cámara es la homografía pared → proyector.
- El neón es un efecto de resplandor (bloom). Los personajes se dibujan **después** del resplandor, con su propio brillo, para que sus bordes queden nítidos.
- Calibra con un objeto de tamaño conocido (una hoja A4) y mide todo en centímetros: el personaje mide lo mismo en cualquier pared.
- Con una foto de la pared tomada con el celular se traza encima y las formas calzan con lo real (detecta 4 marcas de color proyectadas).
- Se puede editar el nivel desde el celular durante la partida.
- Dos modos de control: preciso (tiempo de gracia, salto anticipado, altura variable) y "de goma" (muñeco de trapo que se cae y se agarra de los bordes).
- Física: Rapier 2D.

## 2b. Las patentes, revisadas (2026-12-04)

**Esto no es asesoría legal**: es una primera lectura hecha con Google Patents (estado y vencimiento son estimados de Google, no conclusiones legales). Antes de vender en Estados Unidos hay que pedir a un abogado un estudio de "libertad de operación", que además busca patentes que esta búsqueda rápida no encontró.

**Son solo de Estados Unidos.** Una patente vale únicamente en el país que la concede: en EE. UU. prohíbe fabricar, usar, vender o importar lo patentado allá. Ninguna de estas cuatro tiene versiones en otros países (ni internacional WO, ni europea EP, ni china CN), y ya no pueden sacarlas: el plazo para pedir protección en otros países con la misma prioridad es de 12 meses y pasó hace años, y lo publicado ya no es "nuevo". **Fuera de EE. UU. no aplican.**

| Patente | Dueño | Vence (estimado) | Qué protege | ¿Se parece a RASTER? |
|---|---|---|---|---|
| [US 8292733](https://patents.google.com/patent/US8292733B2/en) "Superficies de juego aumentadas" | Disney | 13-01-2031 | Proyector + un **mecanismo que sigue objetos físicos que se mueven** sobre la superficie + imágenes que se ajustan y animan sobre esos objetos mientras se mueven (reivindicaciones 1 y 14). | Poco. RASTER no sigue objetos que se mueven: los objetos se trazan a mano una vez y quedan fijos, y los celulares son controles, no objetos seguidos sobre la pared. **Ojo** si algún día se agrega una cámara que siga objetos o personas en movimiento (como Plato): eso se acerca a esta patente en EE. UU. |
| [US 11600132](https://patents.google.com/patent/US11600132B2/en) y [US 12039828](https://patents.google.com/patent/US12039828B2/en) | Konami Gaming | 14-10-2040 | Mesas de casino: se proyecta en la mesa, un sensor detecta lo que el jugador toca y se responde con otra imagen, unido a cuentas de jugador, fidelidad y bonos. | No. Es de casinos y de detectar toques sobre la superficie; RASTER usa celulares y no es juego de azar. |
| [US 11666825](https://patents.google.com/patent/US11666825B2/en) "Sistema de juego de realidad mixta" | Dean Delamont (persona) | 12-07-2038 | Láser tag con armas, trajes, escudos y robots seguidos, cascos de realidad aumentada y proyectores, sincronizados por un servidor. | No. |

**Conclusión:** para vender en Latinoamérica u otros países fuera de EE. UU., estas cuatro no son un obstáculo. Para EE. UU., a primera vista ninguna cubre lo que hace RASTER hoy; si se va a vender allá (o se agrega seguimiento de objetos con cámara), consultar antes a un abogado de propiedad intelectual. Si RASTER quiere protegerse, lo patentable sería algo propio y nuevo; lo de "trazar la pared" ya es público (Wall War, Beam, i.Ge), así que eso no se puede patentar.

## 3. Herramientas técnicas para que se vea bien

- **[pixi-filters v6](https://github.com/pixijs/filters)** (para PixiJS 8, el que ya tenemos): `AdvancedBloomFilter` (resplandor de neón), `GlowFilter`, `GodrayFilter` (rayos de luz), `CRTFilter`, `RGBSplitFilter`/`GlitchFilter` (golpes fuertes), `ShockwaveFilter`, `DotFilter`, `PixelateFilter`. [Demo para probar cada uno](https://pixijs.io/filters/examples/). Si se agrega, va con su entrada en `DECISIONES.md` (es una dependencia nueva).
- **`PerspectiveMesh` de PixiJS 8**: deforma una imagen con sus 4 esquinas. Cada superficie de TRAZO (pared, caras) se dibujaría en su propia textura y se pondría en la imagen del proyector con su malla, y el resplandor se aplicaría una sola vez a todo.

## 4. Por qué TRAZO se ve mal hoy

1. **Concepto:** las estructuras (torres, ciudad, luna) son inventadas y pintadas. En una pared real chocan con los muebles, la caja y lo que haya, y le quitan protagonismo al lugar. En mapping, lo real es el nivel.
2. **Arte:** rellenos planos sin luz ni jerarquía; el fondo compite con los personajes; se mezclan estilos (stickmen de neón con ciudad pintada).
3. **Técnica:** el lienzo 2D no puede hacer un resplandor de verdad sin volverse lento, y el neón sin resplandor se ve barato.

## 5. Lo que decidió el dueño (2026-12-04)

1. **TRAZO se arma trazando los objetos reales** (D-023).
2. **Estilo: neón vectorial con resplandor y "pantalla LED" en pixel art** (las dos). Se mostrarán maquetas de las dos y de una mezcla antes de programar.
3. **Instalar las skills que hagan falta** (hecho, sección 1).

## 6. ¿Lo que hacemos ya existe? ¿Es escalable?

**Sí, la mecánica ya existe.** "Trazar la pared y que sea el nivel" lo hacen Wall War, Nug of War, Beam y los proyectos de Tee Ken Ng, y hay trabajos académicos desde 2015. TRAZO por sí solo no es único y no hay que venderlo como si lo fuera.

**Pero RASTER no es un juego, es una plataforma para lugares**, y eso no lo tiene ninguno de ellos:
- **El celular es el control** escaneando un QR, sin instalar nada y hasta 6 mesas. Wall War exige mandos; Beam y Nug of War son para la casa.
- **Varios juegos** (Estela, TRAZO, PULSO como invitado) y más que se pueden sumar, con el mismo montaje.
- **Modo Fiesta** para bares y eventos: torneo, tabla de la noche, panel del operador, afiche de espera que llama a la gente.
- **Sin internet**, en la red del local; instaladores para Windows y Android (incluido el proyector con Android).
- **Varias superficies a la vez** (pared y caras de una caja, D-021), que los demás no hacen.

**Qué escala y qué no:**
- No escala competir solo con la mecánica: es fácil de copiar y ya está copiada.
- Sí escala el **paquete para el local**: instalación y calibración fáciles, que aguante 4 horas sin fallar, catálogo de juegos que crece, eventos y torneos, relación con los bares, marca. Eso es lo que hay que vender y cuidar.
- **Riesgos:** que un competidor agregue el celular como control (Wall War lo tiene como pendiente "solo táctil"), y las patentes de EE. UU. (sección 2b: fuera de EE. UU. no aplican; para vender allá, consultar a un abogado).

**Qué hacer con esto:** que el trazado de la pared sea parte de toda la plataforma y no solo de TRAZO (en Estela, lo trazado también puede ser obstáculo; ya estaba en PENDIENTES), y poner el esfuerzo de producto en lo que es del local.

## 7. Plan para TRAZO (por fases; cada una con prueba y visto bueno del dueño)

1. **Guía de arte y maquetas:** `docs/juegos/TRAZO-arte.md` (paleta de `tokens.css`, capas, grosores mínimos para leer de lejos, jerarquía: personajes > peligros > estructuras > fondo) y maquetas de neón, LED y mezcla para elegir.
2. **Trazado de objetos reales:** en el panel del operador (y después en el celular) se trazan rectángulos y líneas sobre los objetos reales y se elige el tipo: plataforma, muro (sólido o trepable), peligro, rebote, marco decorativo, máscara. Las caras calibradas siguen como hoy. Lo trazado se guarda con la calibración del lugar.
3. **Motor nuevo de TRAZO en PixiJS** con resplandor: cada superficie en su textura y su `PerspectiveMesh`; materiales animados por tipo; personajes después del resplandor.
4. **Sensación de juego** (skills `platformer` y `game-feel`): tiempo de gracia al saltar desde un borde, salto anticipado, pausa breve en cada baja, aplastar y estirar, mejores partículas.
5. **Niveles de respaldo** para paredes vacías, dibujados como estructuras de luz (no edificios pintados).
