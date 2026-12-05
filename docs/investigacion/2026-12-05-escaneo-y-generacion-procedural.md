# Investigación: escaneo del espacio y generación procedural de niveles (2026-12-05)

Pedido del dueño: ¿se pueden generar los niveles automáticamente a partir de una foto de donde apunta el proyector, en vez de armarlos a mano? ¿Los modelos son gratis? ¿Funcionaría bien? ¿Alguien lo ha hecho?

Diseño que sale de esta investigación: `docs/diseno/ESCANEO-Y-GENERACION.md`.

---

## 1. Cómo lo hace un artista a mano (referencia: dfifty, "The Bubba Crook")

Video de Instagram de @dfifty: cuadrículas de neón sobre la esquina de un cuarto y sobre globos, con un proyector láser Valerion en trípode. Lo hace con After Effects y Photoshop.

Cómo funciona (y por qué no necesita "un buen ángulo"):
- Conecta el computador al proyector como segunda pantalla; lo que ve en After Effects sale en vivo en la pared.
- Dibuja una cuadrícula rectangular y arrastra sus 4 esquinas (*Corner Pin*) mirando la pared hasta que calzan con las esquinas reales. En el monitor se ve torcida; en la pared, perfecta. Es una **homografía por plano**.
- La esquina del cuarto son **dos planos**, cada uno con su cuadrícula (= varias caras, D-021).
- Los globos son círculos puestos donde cae cada globo, con el resto en negro (máscaras). La cuadrícula se ve curva porque la superficie es curva.
- Su contenido es **video pre-renderizado**: si algo se mueve, hay que ajustar y exportar de nuevo.

Lecciones para RASTER: valida que lo hacemos (y lo automatizamos en vivo, desde el celular); agregar la forma **círculo/óvalo** al trazado; dibujos simples de líneas brillantes sobre negro se ven muy bien proyectados (confirma D-023).

## 2. ¿Alguien genera niveles a partir del espacio real?

| Proyecto | Qué hace | Plataforma | Fuente |
|---|---|---|---|
| **Laser Dance** (Thomas Van Bouwel) | Analiza la forma del cuarto y personaliza cada nivel; las posiciones de los láseres no están predeterminadas, se calculan paramétricamente según el cuarto; usa un algoritmo propio de búsqueda de caminos. Hay ajustes de accesibilidad (altura mínima para gatear) y el nivel se adapta. | Gafas Meta Quest 3 (realidad mixta) | https://roadtovr.com/designing-mixed-reality-apps-dynamic-spaces-laser-dance-case-study/ · https://roadtovr.com/laser-dance-mixed-reality-quest-3-hands-on-preview/ |
| **RoomAlive** (Microsoft, 2014) | Detecta superficies planas (paredes, piso) y adapta el contenido (enemigos solo en el piso); personaje que trepa muebles y camina por paredes. | Proyectores + Kinect (prototipo) | https://core.ac.uk/download/357276336.pdf |
| **Lightform** (2014–2022) | Escaneaba el espacio con luz estructurada y ponía efectos generativos encima del escaneo. Efectos visuales, no niveles de juego. Cerró. | Proyector + cámara | https://lightform.com/?p=3093 |

**Conclusión:** en gafas de realidad mixta ya existe (Laser Dance). En **proyección para grupos, generando niveles jugables desde una foto, no encontramos ningún producto.** Es un hueco real, sin nadie que haya descubierto antes los problemas.

**Advertencia de Laser Dance:** su creador cuenta que las técnicas adaptativas a veces dan resultados inesperados o errores en distribuciones de cuarto concretas, y por eso construyó herramientas para simular cuartos y probar rápido. → RASTER necesita un **simulador de paredes** (colección de paredes de prueba) para probar cada generador automáticamente.

## 3. Modelos y herramientas: qué se puede usar en un producto pago

| Herramienta | Para qué | Licencia | ¿Uso comercial? |
|---|---|---|---|
| OpenCV | Bordes, líneas, rectángulos, homografías, detección de marcas | Apache-2.0 | Sí |
| Segment Anything (SAM 1, 2023) | Separar objetos de una foto | Apache-2.0 | Sí. Fuente: https://playground.roboflow.com/models/meta/sam |
| Segment Anything 2 (SAM 2, 2024) | Igual, más rápido; también video | Apache-2.0 (código y pesos) | Sí. Fuente: https://ai.meta.com/blog/segment-anything-2/ |
| Segment Anything 3 | Segmenta por texto ("repisa") | Licencia propia de Meta ("SAM License"): libre de regalías y permite uso comercial, con restricciones | Revisar condiciones antes. Fuente: https://roboflow.com/model-licenses/segment-anything-3 |
| **Depth Anything V2 – Small** | Profundidad relativa desde una foto (qué es vertical u horizontal) | **Apache-2.0** | Sí |
| Depth Anything V2 – Base / Large / Giant | Igual, más precisos | **CC-BY-NC-4.0** | **No (no comercial). No usar.** Fuente: https://github.com/DepthAnything/Depth-Anything-V2 |

Notas:
- Los modelos de profundidad desde una foto dan profundidad **relativa**, no en centímetros: la escala sale de otra referencia (hoja A4, medida conocida).
- Hay versiones ONNX de Depth Anything V2 Small (para correr en el navegador o en Node sin Python).
- Regla: **antes de agregar cualquier modelo, revisar la licencia de los pesos, no solo la del código**, y anotarlo en `DECISIONES.md`.

## 4. ¿Funcionaría bien "solo montándolo"?

No automáticamente. Problemas esperables:
1. La luz del proyector cambia la apariencia de la pared en la foto: la captura debe hacerse con un patrón controlado (o con el proyector en negro y luego con marcas).
2. Bares oscuros, superficies brillantes (vidrio, TV apagada), objetos raros: la detección se equivoca.
3. La profundidad es relativa: la escala se calibra aparte.
4. Rendimiento: modelos pesados en un portátil viejo o en un proyector Android van lentos.

Por eso el diseño incluye siempre un paso de **corrección humana** (≈30 s) y el plan de **probar con fotos de 20 paredes reales** antes de construir encima.

## 5. ¿La consola es viable con esto?

- El problema de la proyección en casa **no es el proyector** (ya es barato), es **la calibración**: el artista de la referencia tarda una tarde en lo que un usuario normal no va a hacer.
- Lo que haría viable a RASTER ONE: **que se calibre y arme el nivel sola** (proyector + cámara + RASTER, un botón). Eso es lo que justificaría una caja propia frente a los proyectores con miles de juegos retro.
- Camino: software primero (computador y proyectores Android, D-017) → escaneo automático con webcam USB → señales de demanda → aparato en marca blanca con cámara.
- Cuidado legal (ver `2026-12-04-arte-mapping-y-skills.md`): capturar el espacio **una vez** está bien; seguir objetos o personas **en movimiento** con cámara se acerca a una patente de Disney en EE. UU.

*No es asesoría legal ni financiera.*
