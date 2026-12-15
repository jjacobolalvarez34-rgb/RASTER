# Escaneo inteligente: licencias y peso de los modelos (2026-12-14)

Revisión pedida en el modo nocturno (punto 6): antes de sumar un modelo de IA al escaneo de la Etapa 9, ver qué licencia tienen sus pesos y cuánto pesan, pensando en el PC sin tarjeta de video y en el APK. Sigue a `2026-12-05-escaneo-y-generacion-procedural.md` (las licencias ya estaban revisadas ahí; aquí se suman tamaños y una recomendación). Regla de D-036: solo pesos de uso comercial.

## Lo que hay hoy (sin IA)

El escaneo ya funciona sin modelos: marcas verdes, foto (celular o webcam), enderezar y buscar repisas, cuadros y globos con visión clásica (`wall-vision.ts`, D-052). Lo que la IA agregaría:

- **Profundidad** (qué sobresale de la pared y qué es plano): hoy no se sabe; el operador lo corrige a mano.
- **Separar objetos de formas raras** (una planta, una moto colgada): hoy se encuentran sobre todo rectángulos y círculos.

## Candidatos

| Modelo | Para qué | Licencia de los pesos | Archivo más chico que sirve | Notas |
|---|---|---|---|---|
| Depth Anything V2 **Small** | Profundidad desde una foto | Apache-2.0 | int8: 27 MB (fp32: 99 MB; fp16: 50 MB) | 24,8 M de parámetros, entrada 518 × 518. Base, Large y Giant son CC-BY-NC: **prohibidos** (D-036). |
| MobileSAM | Separar objetos (con un punto o un recuadro) | Apache-2.0 (export ONNX de Acly: MIT) | fp16: 14 MB codificador + 16,5 MB decodificador | Codificador Tiny-ViT de 5 M de parámetros. Ya hay demos que corren en el navegador. |
| SlimSAM-77 | Igual que MobileSAM | Derivado de SAM (Apache-2.0); **licencia propia sin confirmar** | int8: 8,9 MB + 4,9 MB | El más liviano, pero no entra hasta confirmar la licencia del repositorio. |
| SAM 2.1 tiny | Igual, más preciso | Apache-2.0 | int8: 52,6 MB + 8,7 MB | Pesa el doble que MobileSAM para una pared quieta: no hace falta. |
| SAM 3 | Segmenta por texto ("repisa") | Licencia propia de Meta ("SAM License"), revisada abajo | — | Permite uso comercial, pero pesa demasiado para un PC sin tarjeta de video. Ver "SAM 3: la licencia". |

Para correrlos sin Python hace falta **ONNX Runtime Web** (MIT), unos 10 a 20 MB de WebAssembly. Sin tarjeta de video corre en el procesador (WASM): la profundidad de una foto tarda del orden de segundos, lo que alcanza porque el escaneo se hace una vez, no en cada cuadro.

## Recomendación

1. **Todavía no se suma** (D-059). La prioridad es que lo que hay funcione con celulares y proyector reales ("producto mínimo"), y el escaneo clásico aún no se probó con una pared de verdad. Las fotos donde se equivoque (pendiente del dueño, paso 2) son las que dirán si la IA hace falta.
2. **Cuando se haga**, la combinación sería Depth Anything V2 Small int8 (27 MB) + MobileSAM fp16 (31 MB) + ONNX Runtime Web: unos **70 a 80 MB**, como un **paquete aparte que se baja una vez** desde la tienda (igual que los juegos), nunca dentro del APK ni del `.exe`. Sin el paquete, el escaneo sigue como hoy.
3. Correría en la **pantalla** (el PC), no en el celular, junto a la foto de la webcam (D-058), y se apagaría apenas termina.
4. Cada modelo entra con su decisión en `DECISIONES.md` y la licencia de sus pesos anotada en el paquete.

## Fuentes

- Depth Anything V2 Small en ONNX (tamaños por precisión): https://huggingface.co/onnx-community/depth-anything-v2-small
- Licencias de Depth Anything V2 por tamaño: https://github.com/DepthAnything/Depth-Anything-V2
- MobileSAM en ONNX (tamaños y licencia): https://huggingface.co/t9749/mobilesam-onnx y https://huggingface.co/moonbox-dev/MobileSAM-ONNX
- Comparación de tamaños SlimSAM y SAM 2.1 tiny en el navegador: https://github.com/mliang1604/open-rt-studio/issues/121
- SAM en el navegador con Transformers.js: https://huggingface.co/posts/Xenova/240458016943176


## SAM 3: la licencia (revisada 2026-12-14, noche)

El dueño confirmó revisarla (PENDIENTES). Texto oficial: `github.com/facebookresearch/sam3/blob/main/LICENSE` ("SAM License", Meta, noviembre de 2025). También cubre SAM 3.1 y SAM 3D.

**Qué permite:** licencia "no exclusiva, mundial, intransferible y sin regalías" para usar, copiar, distribuir, modificar y hacer obras derivadas. No tiene cláusula de "no comercial", no cobra y no limita usuarios. Lo derivado (por ejemplo, una versión en ONNX) es nuestro, pero sigue bajo el mismo acuerdo.

**Qué exige o prohíbe:**
- Al distribuir los pesos o algo derivado hay que **entregar una copia del acuerdo** con ellos.
- No usarlo para fines militares, nucleares, de espionaje ni de armas. No puede usarlo nadie sancionado por controles de comercio.
- No hacer ingeniería inversa de sus componentes.
- Si se demanda a Meta diciendo que SAM viola una patente o derecho propio, la licencia se acaba.
- Hay que **indemnizar a Meta** si un tercero reclama por cómo lo usamos.
- **Meta puede cambiar el acuerdo** y seguir usándolo cuenta como aceptarlo (dice que los cambios serán "similares en espíritu").
- Ley de California y tribunales de California.
- Los pesos se bajan con registro en Hugging Face (nombre, fecha de nacimiento, país).

**Para RASTER:** la licencia no lo impide. RASTER proyecta juegos y arte, lejos de los usos prohibidos. Los problemas son otros:
1. **Peso:** SAM 3 es un modelo grande (del orden de 850 millones de parámetros, varios GB). En el PC sin tarjeta de video y en un proyector Android no corre en un tiempo razonable. MobileSAM (14 + 16,5 MB) ya separa objetos con un punto o un recuadro.
2. **Condiciones que pueden cambiar** y la indemnización: más riesgo que Apache-2.0, que es lo que usan SAM 1, SAM 2 y MobileSAM.
3. Lo que SAM 3 suma (buscar por texto, "repisa") se puede lograr con la visión clásica que ya clasifica repisas, cuadros y globos, más MobileSAM para afinar el borde.

**Recomendación:** no usar SAM 3 por ahora. Si algún día hace falta buscar por texto, la opción sería un paquete aparte, solo para equipos con tarjeta de video, que se baja aparte con su copia del acuerdo y una nota en DECISIONES. Lo decide el dueño.

Fuentes: el texto oficial de la licencia en GitHub; los resúmenes de Roboflow (`roboflow.com/model-licenses/segment-anything-3`) y de `sam3ai.com/license/` sirvieron para cruzar datos.
