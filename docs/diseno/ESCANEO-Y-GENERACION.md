# RASTER — Escaneo del espacio y generación procedural

**Estado:** diseño aprobado por el dueño (2026-12-05); decisiones D-033 a D-039. El dueño pidió aplicarlo **primero a RISCO** (`docs/juegos/RISCO.md`), no a TRAZO.
**Investigación de respaldo:** `docs/investigacion/2026-12-05-escaneo-y-generacion-procedural.md` y `docs/investigacion/2026-12-05-juegos-de-espacio-estudios-y-viabilidad.md`.

## Por qué

Cada pared es distinta, así que los niveles fijos no sirven. En vez de que alguien arme cada nivel a mano, RASTER **entiende el espacio** y **cada juego arma su nivel** con sus propias reglas y su estética. Es lo que convierte "trazar la pared" (que ya existe en otros productos) en algo que nadie tiene en proyección para grupos: **apuntas, tomas una foto y en segundos hay un nivel jugable hecho para ese lugar**.

## Cómo funciona (5 pasos)

```
1. Captura ──▶ 2. Entender ──▶ 3. Mapa del espacio ──▶ 4. Generador del juego ──▶ 5. Corrección humana ──▶ jugar
   (foto)        (visión)         (datos neutros)         (reglas + tema)            (30 s)
```

### 1. Captura
- El proyector muestra marcas de calibración (por ejemplo 4 marcas de color o un patrón) y el usuario toma una foto con el celular desde el control del operador, o la toma una webcam USB conectada al computador.
- Con las marcas se calcula la homografía **foto → proyector**: así cada punto detectado en la foto se convierte en pixeles del proyector.
- Escala: una referencia de tamaño conocido (hoja A4, como Beam) o una medida que da el operador. Todo el mapa queda en **centímetros**.
- Opcional, más preciso: luz estructurada (patrones de rayas proyectados y leídos por la cámara) para correspondencia pixel a pixel.

### 2. Entender la foto
Por capas, de lo más liviano a lo más pesado:
1. **Visión clásica (OpenCV, sin internet, siempre):** bordes, líneas, rectángulos (cuadros, repisas, borde de la mesa), círculos (globos).
2. **Segmentación (SAM 2, Apache-2.0):** separa objetos que no son rectángulos (plantas, muebles, globos).
3. **Profundidad desde una foto (Depth Anything V2 Small, Apache-2.0):** estima qué superficies son verticales u horizontales. Sirve para el mundo plegado.

Reglas: solo modelos con **pesos** de licencia comercial (ver tabla en la investigación); cada modelo nuevo entra con su entrada en `DECISIONES.md`.

### 3. El mapa del espacio (la pieza clave)
Un formato **neutro**, igual para todos los juegos, guardado con la calibración del lugar. Ejemplo:

```json
{
  "version": 1,
  "escala": { "cmPorPixelProyector": 0.21, "fuente": "a4" },
  "superficies": [
    { "id": "pared", "tipo": "pared", "orientacion": "vertical", "poligono": [[0,0],[1920,0],[1920,860],[0,860]] },
    { "id": "mesa",  "tipo": "mesa",  "orientacion": "horizontal", "poligono": [[300,860],[1500,860],[1700,1080],[150,1080]] }
  ],
  "bordes": [
    { "entre": ["pared", "mesa"], "segmento": [[300,860],[1500,860]] }
  ],
  "objetos": [
    { "id": "c1", "clase": "cuadro",  "forma": "rect",  "superficie": "pared", "poligono": [[200,150],[420,150],[420,380],[200,380]] },
    { "id": "r1", "clase": "repisa",  "forma": "linea", "superficie": "pared", "segmento": [[900,500],[1300,500]] },
    { "id": "g1", "clase": "globo",   "forma": "ovalo", "superficie": "pared", "centro": [1600,300], "radios": [90,110] },
    { "id": "tv", "clase": "pantalla","forma": "rect",  "superficie": "pared", "poligono": [[1450,520],[1800,520],[1800,760],[1450,760]] }
  ],
  "zonasLibres": [ { "superficie": "pared", "poligono": [[500,100],[850,100],[850,450],[500,450]] } ],
  "origen": { "metodo": "foto+opencv+sam2", "confianza": 0.82, "corregidoPorHumano": true }
}
```

- Todo en coordenadas del proyector + escala en centímetros.
- `bordes` dice qué superficies se tocan (lo da también la calibración por caras de D-021, donde las esquinas cercanas se pegan).
- `orientacion` (vertical / horizontal) es lo que permite el **mundo plegado** (`docs/juegos/MUNDO-PLEGADO.md`).
- Las clases de objeto son un vocabulario cerrado y pequeño (cuadro, repisa, mesa, pantalla, puerta, ventana, globo, planta, mueble, otro).
- El mapa también se puede crear **a mano** (el trazado de hoy): el escaneo solo lo llena más rápido.
- Desde el mapping del celular (D-053), cada superficie trae además `forma` (rect, circulo, triangulo, rombo, libre), `borde` (la forma ya deformada, en la ventana 0–1) y `contenido` (auto, negro, visuales, arte, con `arte` si muestra uno del Estudio), y el mapa trae `recortes`: las zonas que no reciben luz. Un objeto cae en la superficie cuyo borde real lo contiene, no en su caja. El formato exacto está en `packages/shared/spacemap.ts`.

### 4. Generadores por juego
Cada juego trae un generador: `generar(mapa, tema, semilla) → nivel`.

| Juego | Qué hace con el mapa |
|---|---|
| **RISCO** (el primero) | Repisas → plataformas; muros → bloques que se trepan; cuadros → portales o zonas de cristales; mesa → zona vista desde arriba (mundo plegado); pantalla → peligro; globos → rebote. Pone inicio, cumbre, fragmentos y cristales donde el salto real alcanza. |
| **TRAZO** | Ya usa los objetos del montaje (D-029); más adelante puede usar el mapa del espacio para ubicar oleadas y peligros. |
| **Estela** | Los objetos son obstáculos que las líneas deben esquivar; las zonas libres son la pista. |
| **Juegos invitados** | No usan el mapa (se muestran en la superficie principal). |
| **Futuros** | Puzzle de portales entre cuadros; terror con "puertas" que se abren en orden; etc. |

Reglas de todo generador:
1. **Jugable siempre:** se comprueba con un grafo de alcanzabilidad (qué plataformas se alcanzan desde cuáles con las medidas reales del salto en cm) que se puede llegar a la meta y que no hay trampas imposibles. Si falla, otra semilla.
2. **Medidas reales:** el personaje mide lo mismo en cm en cualquier pared (idea de Beam).
3. **Determinista con semilla:** el mismo mapa + la misma semilla = el mismo nivel (para pruebas y para compartir).
4. **Botón "otro nivel":** nueva semilla.
5. **Respaldo:** si la pared está vacía, niveles base dibujados como estructuras de luz (D-023).

### 5. Corrección humana (≈30 s)
- RASTER proyecta sobre la pared lo que entendió ("repisa", "mesa", "cuadro") con su color.
- El operador corrige desde el celular: tocar un objeto para cambiar su clase, borrar lo que sobra, trazar lo que faltó (rectángulo, línea, **círculo/óvalo**, polígono).
- Lo corregido queda marcado (`corregidoPorHumano`) y se guarda con el lugar.

## Temas: el arte va aparte del nivel

- El generador decide **la forma** del nivel; el **tema** decide **cómo se ve** (plataforma, portal, peligro, personaje, partículas, sonidos).
- Al inicio, cada juego trae 1 o 2 temas propios (neón y LED, D-023), muchos dibujados por código.
- **Fichas** (idea del dueño, 2026-12-05; detalle en `docs/juegos/RISCO.md`): un tema es una paleta más un juego de fichas (fuego, agua, plantas, partículas...). Cada ficha sabe dónde puede ir y se dibuja sola con la semilla. El generador decide la forma del nivel y después lo viste con fichas.
- Después, la comunidad sube temas.

### Formatos aceptados para temas y contenido
| Tipo | Formatos |
|---|---|
| Imágenes y sprites | PNG, WebP; hojas de sprites con JSON (formato de Aseprite o TexturePacker); SVG |
| Niveles hechos a mano | Tiled (.tmj) |
| Animaciones | Lottie (JSON), hojas de sprites |
| Sonido | OGG, MP3, WAV |
| Video (RASTER VISUAL) | MP4, WebM |
| 3D (Etapa 7) | glTF / GLB |
| Fuentes | WOFF2 |
| Descripción del tema | `tema.json` (manifiesto: nombre, autor, licencia, qué archivo es cada pieza) |

### Seguridad del contenido de la comunidad
- Se suben **datos, nunca código**. Las recetas son reglas declarativas, no programas.
- Límites de tamaño por archivo y por tema.
- Revisión antes de publicar en el catálogo.
- El autor declara que tiene derechos sobre el arte y elige una licencia.

## Comunidad: recetas, no mapas fijos

Como cada pared es distinta, lo que más vale compartir son **recetas**: reglas que se adaptan a cualquier espacio, por ejemplo "cada cuadro es un portal, la mesa es lava, las repisas desaparecen cada 5 s". Una receta funciona en cualquier casa o bar.

También se pueden compartir:
- **Lugares:** el mapa de un bar concreto con su nivel (útil para torneos y para la liga entre bares).
- **Temas:** paquetes de arte.

Al inicio, RASTER siembra las primeras recetas y temas (una comunidad vacía no arranca sola).

## Gratis y premium (encaja con D-018)

| Gratis (sin internet) | Premium |
|---|---|
| Trazado a mano, generadores básicos, temas incluidos, visión clásica en el computador | **Escaneo inteligente** (segmentación + profundidad: foto → nivel en segundos), recetas y temas de la comunidad, lugares guardados en la nube, niveles destacados |

Lo que necesita modelos pesados puede correr en el computador si alcanza, o en la nube (premium, con internet). **Jugar nunca requiere internet.**

## Simulador de paredes (herramienta de desarrollo)

- Colección de mapas del espacio de prueba: paredes reales escaneadas (meta inicial: **20 fotos de paredes reales**: casa, amigos, bares) y paredes inventadas raras (muy chica, llena de objetos, vacía, con esquina, con mesa).
- Cada generador se prueba automáticamente contra todas: debe producir siempre un nivel jugable (prueba de alcanzabilidad) y dentro de un tiempo máximo.
- La detección (paso 2) se mide contra las fotos reales con etiquetas hechas a mano: % de objetos bien detectados.

## Etapas sugeridas (para integrar al ROADMAP)

1. **Formato del mapa del espacio** + convertir el trazado actual a ese formato + forma círculo/óvalo en el trazado.
2. **Generador de RISCO** sobre el mapa (con alcanzabilidad y semilla) + simulador de paredes.
3. **Captura con marcas + visión clásica** (OpenCV) + corrección humana desde el celular.
4. **Mundo plegado** en RISCO (`docs/juegos/MUNDO-PLEGADO.md`).
5. **Escaneo inteligente** (SAM 2 + Depth Anything V2 Small), como premium.
6. **Temas y recetas de la comunidad** (subida, revisión, catálogo).

Cada etapa con su prueba de cierre; la 1 y la 2 son las que más valor dan primero.
