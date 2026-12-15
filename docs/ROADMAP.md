# RASTER — Hoja de ruta

**Etapa actual: 3 construida completa (3a, 3b y 3c) el 2026-12-04; faltan sus pruebas con proyector (pendiente del usuario).** Versión 0.2 (tienda de juegos, D-032) hecha el 2026-12-04. **RISCO retomado (2026-12-05, noche):** beta jugable hecha; animaciones de daño, muerte y nado en direcciones en vista previa; generador desde el mapa del espacio (R3) construido el 2026-12-06. **Se volvió al plan original:** la 3d (construida el 2026-12-05, falta su prueba con pared real); ahora la Etapa 4 (RASTER VISUAL v0), **construida** el 2026-12-05 (falta su prueba de cierre con música real, pendiente del usuario). El generador de RISCO (R3), que usa el mapa del espacio, espera a que se retome RISCO. Etapa 0 cerrada el 2026-12-01. Etapa 1 cerrada por decisión el 2026-12-02 (con pendientes). **Etapa 2 construida: falta la prueba de 4 horas** (`pnpm dev` + `pnpm test:soak`; la versión de 5 min pasó). (Actualizar esta línea cada vez que se cierre una etapa.)

Las etapas son los pasos técnicos; las **fases del camino** (las metas del negocio) están en `docs/VISION.md`, con una tabla de qué etapas corresponden a cada fase.

Cada etapa tiene un objetivo, lo que se construye y una **prueba de cierre**: si no pasa, la etapa no está terminada.

---

## Etapa 0 — La conexión (cerrada el 2026-12-01)
**Objetivo:** que un celular mueva algo en la pantalla.

- Monorepo, `pnpm dev`, servidor con salas.
- La pantalla muestra un código QR y un código corto de sala (por si el QR falla).
- El celular escanea, escribe su nombre y aparece en la pantalla como un punto de color.
- El control tiene un joystick o flechas; el punto se mueve.
- Si el celular se desconecta y vuelve, recupera su jugador.

**Prueba de cierre:** 4 celulares reales (o 4 pestañas) moviendo 4 puntos a la vez, sin saltos visibles. Medir latencia y anotarla.

**Resultado:** pasó. Prueba con celulares reales en la red de la casa: funcionó, ping máximo 56 ms. Simulada (Playwright, 4 controles): latencia toque→pantalla mediana 1 ms, p95 3–5 ms. Ver bitácora del 2026-12-01.

## Etapa 1 — El primer juego: "Estela" (cerrada por decisión el 2026-12-02)
**Objetivo:** un juego de 2 a 6 mesas que enganche en 3 minutos.

El diseño completo está en `docs/juegos/ESTELA.md`: reglas, puntos, orbes (turbo, fantasma, borrón), modos (normal, pareja, fantasmas), pantalla, control y pruebas.

- Primero lo básico: líneas, curvas, choques, huecos, rondas, marcador y ganador.
- Después los orbes y los modos pareja y fantasmas.
- Vibración del celular y sonidos cortos.
- **Simulador de proyección** (vista previa sin proyector): un modo de la pantalla que muestra el juego como se vería proyectado sobre la foto de una pared de bar, con negros grises por la luz ambiente, menos contraste y colores corridos. Sirve para revisar que los textos se lean y que los equipos se distingan antes de tener proyector. Ver D-006. **Hecho (2026-12-04):** tecla V en la pantalla (ver `docs/PRUEBAS.md`).

**Prueba de cierre:** jugarlo con amigos en la casa, proyectado o en un televisor. Si piden "otra", pasa.

**Resultado:** cerrada por decisión del dueño del producto (D-012). Hecho: lo básico jugable (líneas, curvas, huecos, choques, puntos, rondas, al mejor de 5, marcador, ganador, podio, control de dos botones, vibración), probado por el usuario con celulares.
**Pendientes de Estela (para retomar cuando se quiera):** prueba con amigos ("piden otra"). Hechos el 2026-12-04: poderes (turbo, fantasma, borrón), modo solitario con bots (D-020), lo visual (brillo neón, chispas, orbes animados) los sonidos (sintetizados; la M los apaga), la pantalla de ganador (logo, ganador en grande y podio de tres escalones) los modos Pareja y Fantasmas (se eligen en el panel) y el simulador de proyección (tecla V).

## Etapa 2 — Modo bar (construida el 2026-12-03; falta la prueba de 4 horas del usuario)
**Objetivo:** que funcione una noche entera sin que tú estés encima.

- Pantalla de espera con el logo animado y el QR, mientras nadie juega.
- Nombres de mesa, tabla de puntajes de la noche.
- Torneo simple (llaves) para la "noche de torneo".
- Panel del operador desde tu celular: iniciar, pausar, cambiar de juego, expulsar a alguien.
- Aguanta 4 horas sin reiniciarse; se recupera solo si se cae el servidor.

**Prueba de cierre:** dejarlo corriendo 4 horas con controles simulados (Playwright) sin errores ni fugas de memoria.

## Etapa 3 — Calibración y mapping
**Objetivo:** que la imagen calce en cualquier superficie, aunque el proyector esté torcido. Se hace en tres partes, cada una con su prueba de cierre.

Mientras no haya proyector, 3a, 3b y 3c se construyen y prueban **sobre una foto** (una pared o una caja fotografiada en ángulo): se carga la foto, se arrastran los puntos y se ve el contenido calzar encima. Las pruebas de cierre sí requieren un proyector real (uno barato sirve; anotar cuánto retraso agrega). Ver D-006.

### 3a — Un plano (4 esquinas) (construida el 2026-12-03; falta la prueba con proyector)
- Arrastras cada esquina desde el celular del operador y la imagen se deforma para calzar (homografía, `matrix3d`).
- Patrón de prueba: cuadrícula, colores y zona segura.
- Guarda la calibración por lugar.

**Prueba de cierre:** proyectar en ángulo sobre una pared y dejar la cuadrícula derecha en menos de 2 minutos.

**Cómo probarla (usuario):** proyector apuntando en ángulo a una pared → en el computador, pantalla `http://localhost:5173` a pantalla completa → **C** (o "Calibrar" en el panel) → arrastrar las 4 esquinas hasta los bordes de la pared, afinar con las flechas → **Enter**. Medir el tiempo. Sin proyector se puede practicar soltando una foto de una pared sobre la ventana.

### 3b — Varios planos + máscaras (construida el 2026-12-04; falta la prueba con proyector)
- Varias zonas, cada una con sus propias 4 esquinas (una homografía por cara): barras de bar, cajas, escenarios, fondo del DJ.
- Máscaras: todo lo que no es superficie queda en negro (polígonos que el operador dibuja).
- El contenido sabe en qué cara está cada cosa (una línea puede pasar de una cara a otra).

**Prueba de cierre:** mapear dos o tres caras de una caja o de un mueble sin que se vea luz por fuera y con los bordes calzando.

**Cómo probarla (usuario):** caja frente a una pared, proyector apuntando a las dos → en el computador, **C** → acomodar la pared con sus 4 esquinas → **N** por cada cara de la caja que se vea (frente, costado, tapa) y arrastrar sus esquinas a las de la caja (las esquinas cercanas se pegan solas, así la arista queda compartida) → **P** cambia de superficie, **Supr** quita una cara → **Enter**. Fuera de calibrar, las caras quedan en negro con el afiche y los juegos normales; TRAZO camina por ellas. También se puede desde el panel del operador (Calibrar → elegir la superficie → Agregar cara).

### 3c — Malla curva (construida el 2026-12-04; falta la prueba con proyector)
- La imagen se divide en una malla de puntos (ej. 8×8) que el operador mueve para pegarla a superficies curvas: globos, carpas, columnas.
- Interpolación suave entre puntos para que no se vean quiebres.

**Cómo probarla (usuario):** proyector apuntando a un objeto curvo (globo grande, columna, carpa) → **C** → acomodar la pared con sus 4 esquinas → **K** (o "Curvar" en la lista, con la pared elegida) → arrastrar los puntos rosados hasta que la cuadrícula del patrón siga la curva del objeto (flechas: de a 1 px; Tab: otro punto; R: aplanar; Supr: quitar la malla) → **Enter**. Cada punto se mueve como mucho un 15 % de la pared.

**Prueba de cierre:** proyectar sobre un objeto curvo (un globo grande o una columna) y que un patrón de cuadrícula se vea continuo.

### 3d — Mapa del espacio (construida el 2026-12-05; falta la prueba con una pared real; D-033)
**Cómo probarla (usuario):**
1. Pegar una hoja A4 en la pared.
2. **C** para calibrar.
3. Acomodar la pared.
4. Trazar la hoja con **+ Objeto (O)** y llamarla "Hoja A4".
5. Elegir la pared y apretar **Medir con hoja A4**, o escribir el ancho y el alto en cm.
6. Trazar una repisa y un cuadro con **+ Objeto**, y un globo con **+ Óvalo (E)**.
7. Agregar una **+ Pantalla** para la mesa, pegar sus esquinas al borde de abajo de la pared y elegir "Acostada (mesa…)".
8. En cada objeto, revisar "Es" (se adivina por el nombre).
9. Comparar con un metro: el ancho de la repisa y del cuadro deben dar ±10 %.

La lógica está en `packages/shared/spacemap.ts`; el montaje guarda `clase`, `orientacion` y `escala`.
- Formato común: superficies, bordes compartidos, orientación (pared o mesa), objetos con clase (cuadro, repisa, mesa, pantalla, puerta, ventana, globo, planta, mueble, otro) y escala en cm.
- El montaje de hoy se convierte a ese formato (sin perder lo guardado).
- Forma **círculo/óvalo** al trazar (globos y objetos redondos).
- Escala: una medida que da el operador o una hoja A4 en la pared.

**Prueba de cierre:** trazar una pared con una repisa, un cuadro, un globo y una mesa; el mapa guardado tiene las 4 cosas con su clase, la mesa como horizontal y su borde con la pared, y las medidas en cm se parecen a las reales (±10 %).

### 3e — Mapping desde el celular, como las apps de mapping (construida el 2026-12-13; falta la prueba con proyector; D-053)
- Botón **Mapear desde el celular** en el panel del operador: el lienzo con la forma de la pantalla, la pared, las capas y los recortes.
- Capas con forma (rectángulo, círculo, triángulo, rombo o libre a toques), cada una dentro de 4 esquinas que la deforman en perspectiva.
- Cada capa elige qué muestra: como siempre, negro, visuales o un arte del Estudio.
- Recortes con las mismas formas: lo que cubren queda en negro.
- Mientras arrastras, la pared cambia en vivo sin guardar; al soltar se guarda. Deshacer y rehacer siempre a la vista.
- Precisión: zoom con dos dedos, imán entre puntos de capas distintas, botón **Fino** (el punto va a 1/4 del dedo).
- **Curvar** (apagado por defecto): una cuadrícula de 4×4 puntos que la pantalla convierte en su malla.
- La pared muestra bordes, puntos y la capa elegida mientras se mapea; al salir, nada.
- **Exportar** e **Importar** un montaje en un JSON. El mapa del espacio lleva la forma, el borde y el contenido de cada capa, y los recortes.
- Prueba automática: `Mapear (D-053)` en `tests/e2e/etapa0.spec.ts` (3 capas, deformar, recorte, recargar y todo vuelve igual).

**Prueba de cierre:** alguien que nunca lo usó calza una capa en una pared torcida en menos de 2 minutos, solo con el celular.

**Cómo probarla (usuario):**
1. Proyector apuntando en ángulo a una pared con algo encima (un cuadro, una caja, una puerta).
2. En el computador, la pantalla a pantalla completa. En el celular, el panel del operador.
3. Darle el celular a alguien que no lo haya usado. Tocar **Mapear desde el celular** y empezar a medir el tiempo.
4. Elegir **Pared** y arrastrar los números 1 a 4 hasta las esquinas reales de la pared.
5. **Agregar capa** → Rectángulo, y arrastrar sus 4 números a las esquinas del cuadro o la caja. Con **Fino** se afina; con dos dedos se acerca.
6. En **Muestra**, elegir **Visuales** y comprobar que solo esa capa se ilumina.
7. **Agregar recorte** → la forma que sirva, sobre algo que no debe recibir luz (una tele, una ventana).
8. Tocar **Listo**. Parar el tiempo: menos de 2 minutos y la capa calzada, sin luz por fuera.
9. Recargar el panel y volver a **Mapear**: todo tiene que seguir igual.

## Etapa 4 — RASTER VISUAL v0 (en construcción desde el 2026-12-05; D-042)
**Objetivo:** que la pared se vuelva arte cuando no se juega.

**Estado (2026-12-05):**
- [x] Escuchar el micrófono: graves, medios, agudos, espectro y golpes, con control de ganancia (`apps/screen/visual/audio.ts`). Sin micrófono, ritmo de muestra de 120 BPM.
- [x] 3 escenas en el estilo muro de LED: **latido** (anillos con cada golpe), **ecualizador** (columnas con su pico), **marea** (ondas y barrido de luz con cada golpe) (`apps/screen/visual/scenes.ts`).
- [x] El servidor decide: prendidas o no, escena, rotación cada N minutos y horario "visuales desde / juegos desde" (`server/visual/visual.ts`, se guarda en `.raster/visual.json`).
- [x] En la pantalla: van dentro del escenario calibrado; se ven en modo fiesta, en la sala de espera, sin juego invitado ni calibración. Tecla **I** las prende y apaga (la V es del simulador de proyección).
- [x] Botones en el panel del operador, sección **Visuales** (prender, escena, rotar, horario).
- [x] Permiso de micrófono en Android (pregunta una vez; Electron lo da solo).
- [x] `pnpm test`, `pnpm lint` y e2e de visuales en verde. Va en la versión 0.3.1.
- [ ] Prueba de cierre con el dueño (pendiente del usuario): poner música cerca del aparato, prender Visuales desde el panel y ver que la pared sigue el ritmo; probar las 3 escenas y el horario.

- 3 escenas visuales que reaccionan al sonido (micrófono del computador, Web Audio API): pulso con el bajo, color con los agudos.
- Cambio de escena manual desde el panel o por horario (ej. juegos hasta las 11 pm, visuales después).
- Las escenas usan el mismo sistema de calibración de la Etapa 3.

**Prueba de cierre:** poner música y que se note el ritmo en la pared sin tocar nada.

## Etapa 5 — Piloto
**Objetivo:** una noche real en un bar.

- Lista de montaje (ver `docs/PRUEBAS.md`).
- [hecho 2026-12-05] **Para imprimir** (panel del operador, "Abrir para imprimir"): tarjetas con QR para las mesas (6 por hoja A4) y guía rápida del personal con la lista de montaje (`apps/controller/operador/imprimir.html`).
- Grabar video para el portafolio y anotar todo lo que falló.

**Prueba de cierre:** el bar quiere repetir.

## Etapa 6 — App RASTER ONE (adelantada por pedido del dueño, en curso)

Es la fase 2 del camino (Casa). La caja propia RASTER ONE es la fase 4 y no tiene etapa todavía (ver `docs/VISION.md`).
**Objetivo:** que el sistema se instale sin ti, con o sin internet, en cualquier aparato. Ver D-017.

- [hecho] Núcleo de producción: `pnpm build` deja todo en `dist/raster/` (servidor en un archivo + pantalla + control), un solo puerto. `pnpm start` lo corre con Node 18 o más nuevo.
- [hecho] Computador (Windows): app de escritorio (`apps/desktop`, Electron). Arranca el servidor adentro y abre la pantalla a pantalla completa; con proyector como segundo monitor, la pantalla va al proyector y el panel del operador queda en la laptop. Ejecutables en `dist/desktop/` (portable e instalador).
- [construida, falta probar en un aparato] Android (proyector Android, Android TV, TV box, o celular conectado a un televisor): app Kotlin (`apps/android`) que corre el mismo servidor con nodejs-mobile y muestra la pantalla; con televisor conectado, la pared sale allá y el celular queda como panel. APK en `dist/android/`.
- [hecho] Tienda de juegos (versión 0.2, D-032): la tarjeta "Tienda" del catálogo baja juegos de GitHub a los datos de RASTER; después se juegan sin internet. PULSO pasó a la tienda.
- [hecho 2026-12-05, opción A, D-044] **Versión web** para jugar sin instalar nada, en un solo aparato (teclado o mandos, sin celulares): `pnpm build:web` deja `dist/web/`; la landing la incluye en `/jugar/` con el botón "Probar en el navegador". La versión completa en la nube (con celulares, opción B) queda para el modo online.
- Modo online (D-018), por partes (`supabase/LEEME.md`): cuenta (D-027, hecha); [construido 2026-12-14, D-060] **lugar en la nube**: con Pro, en Inicio > Cuenta, "Guardar este lugar" sube la calibración (todos los montajes) y "Traer de la nube" la baja en otro equipo, con confirmación. [construido 2026-12-14, D-061] **resultados en la nube**: con Pro, cada partida de Estela y TRAZO que termina en la pantalla se anota en la cuenta (sin internet queda en espera y se sube después); en Cuenta, "Ver récords" muestra los mejores puntajes. Migraciones aplicadas el 2026-12-14 (la cuenta del dueño quedó en Pro); pendiente del usuario: probarlo en dos equipos. [construida 2026-12-14, D-063] **comunidad**: Inicio > Comunidad para explorar, traer, publicar (Pro, con moderación) y revisar artes del Estudio, más el archivo `.raster` para pasar artes y lugares sin internet. Faltan: pagos y jugar desde fuera de la red local (los dos necesitan al dueño).
- Segundo y tercer juego. (TRAZO, el segundo, hecho el 2026-12-04: `docs/juegos/TRAZO.md`.)
- **RISCO** (tercer juego, aprobado el 2026-12-05: `docs/juegos/RISCO.md`), por fases:
  - R1 [construida, falta el visto bueno del dueño] Movimiento en una sala de prueba, con teclado o mando (`/maquetas/risco-sala.html`). Cierre: el dueño dice que se siente bien.
  - **Beta [construida el 2026-12-05, pedido del dueño]** "RISCO (beta)" en el panel: cinco salas de respaldo, fragmentos, cristales, cumbre, fondo con niebla y profundidad, pasto vivo. Pendiente del dueño: jugarla (teclado, mando y celular) y aprobar las animaciones nuevas (`.tmp/risco/pj-nuevas-blanco.gif`).
  - **Mundo abierto y vista 2.5D [construidos el 2026-12-14, pedido del dueño, D-066]** Nueve escenas en 3 × 3 con cuatro biomas (Noche, Selva, Brasa, Neón), mecánicas nuevas (hongos y resortes, enredaderas, corrientes, lava, chorros de fuego), tres sellos que abren la cumbre. "Tu pared" lleva lo trazado y la caja del Objeto 3D como bloque; la vista 2.5D (V o Select) toma la perspectiva de esa caja. Pendiente del dueño: jugarlo con mando y con una caja calibrada.
  - **R3 generador [construido el 2026-12-06]** La subida se arma con lo trazado en la pared (D-046), con grafo de alcanzabilidad y simulador de paredes (`pnpm test:paredes`). Pendiente del dueño: trazar su pared (repisas, cuadros, la tele) y jugar el nivel que sale. Falta: medidas en cm, caras y mesa, "Elige el montaje".
  - R2 Personaje y arte desde el boceto del dueño: sprites, animaciones, 4 estilos y fondo en capas. (Personaje con sus 7 animaciones aprobado el 2026-12-05; faltan los sprites de recibir daño y morir, los estilos y el fondo.)
  - R3 Generador desde el mapa del espacio (D-034, necesita la 3d), con simulador de paredes; "Elige el montaje".
  - R4 Editor de mapa, guardar, "Probar".
  - R5 Varios jugadores, celular como control, latencia medida con celulares reales.
  - R6 Mundo plegado: de la pared a la mesa (D-038).
  - R7 Comunidad: mapas y recetas, ranking (con el modo online).

**Prueba de cierre:** instalar RASTER en un computador y en un aparato Android sin ayuda, sin internet, y jugar una partida con 4 celulares.

## Etapa 7 — Mapping 3D (espacios completos; también shows de marcas y fachadas)
**Objetivo:** proyectar sobre objetos y fachadas con un modelo 3D, como en los shows grandes.

- Modelo 3D del objeto (medido o escaneado con fotos).
- Ubicar el proyector como una cámara virtual: el operador marca al menos 6 puntos conocidos y se calcula la matriz de proyección del proyector (DLT / PnP).
  - [hecho 2026-12-05] La cuenta: `packages/shared/projector3d.ts` (DLT normalizado, sin dependencias; modelo medido de caja; qué caras se ven). Falta la pantalla para marcar los puntos y el render 3D.
  - [hecho 2026-12-06] La pantalla para marcar: asistente "Objeto 3D" del editor (tecla D). Medidas de la caja en cm, 8 marcas a las esquinas (mínimo 6), alambre y error en vivo; Enter crea las caras que se ven como caras de calibración (D-047). Pendiente del usuario: probarlo con una caja real y el proyector.
- Render del contenido desde el punto de vista del proyector (Three.js).
  - [hecho 2026-12-15, D-087] Sin Three.js: con un modelo que no es una caja (una casita, un mueble en L), las marcas van a sus puntas reales y se crean sus caras planas con su contorno (hasta 6, las que más se ven). La sombra sale con su forma y la luz que gira ilumina cada cara según hacia dónde mira. Pendiente del usuario: la prueba de cierre con una maqueta de 5 caras o más y su .glb.
- Efectos 3D: sombras falsas, relieve, ilusiones pensadas para un punto de vista del público.
  - [hecho 2026-12-06] Primero: con RASTER VISUAL prendido, las caras del objeto se iluminan con una luz virtual que gira (`apps/screen/visual/facelight.ts`). Faltan sombras proyectadas en la pared y relieve, que necesitan guardar la matriz del proyector.
  - [hecho 2026-12-06] Sombras en la pared: el montaje guarda cada caja medida y la matriz del proyector (`solids`, D-048) y la misma luz que gira echa la sombra de la caja sobre la pared (tramada, se apaga cuando la luz pasa por detrás).
  - [hecho 2026-12-06] Relieve: cada 16 s el frente de la caja se apaga y se abre en un túnel que se hunde (marcos que avanzan hacia adentro, dibujados con la matriz del proyector y recortados al frente). Falta: objetos con más formas que una caja, y probar las ilusiones desde el lugar del público con el proyector.
- Opcional: calibración automática con luz estructurada (el proyector lanza patrones de rayas y una webcam los lee).

**Prueba de cierre:** mapear una maqueta o un objeto real con al menos 5 caras usando su modelo 3D, con error de borde menor a 1 cm.

---

## Etapa 8 — RASTER Estudio (que otros diseñen sus artes)
**Objetivo:** que bares, marcas, artistas y VJs creen y suban sus propias artes para proyectarlas, sin programar.

- Subir recursos propios: imágenes, logos, videos, animaciones.
  - [hecho 2026-12-06] Estudio v0 (D-049): desde el panel del operador se sube una imagen (PNG, JPG, GIF o WebP, hasta 3 MB), se elige movimiento (pulso con el bajo, glitch, partículas), color, tamaño, cuánto sigue la música y fondo, con vista previa animada, y "Proyectar" la pone en la pared como muro de LED. [2026-12-15, D-093] Más plantillas: 8 listas para bares (bienvenida, hora feliz, promo, cumpleaños, cuenta regresiva, karaoke, última ronda, wifi) en la ventana Arte y en el panel, y dos efectos nuevos (barrido raster y ola). Falta: importar glTF. Pendiente del usuario: la prueba de cierre con alguien que no programa.
  - [hecho 2026-12-06] Carteles: un arte puede llevar texto (hasta 48 letras) debajo de la imagen o solo ("Escribir un cartel"), con letra de píxeles propia (5×7, con Ñ, $, %, ¡!, ¿?). El texto se parte en renglones con la letra más grande que quepa; si ni así entra, corre de lado a lado.
  - [hecho 2026-12-06] Videos y GIF animados: se sube un video corto (MP4 o WebM, hasta 40 MB, sin sonido) o un GIF animado y se ve en la pared cuadro a cuadro como muro de LED, con los mismos efectos, colores y texto. Lo negro del video queda apagado. Pendiente del usuario: probar con un video real del bar (por ejemplo, un loop de su marca) en el proyector.
- Armar escenas con plantillas de efectos (pulso con el bajo, color con los agudos, glitch, partículas) y ajustar parámetros.
  - [hecho 2026-12-06] Están los cuatro: pulso con el bajo, color con los agudos (el arte recorre los colores de la marca según los agudos, con un destello en cada golpe), glitch y partículas, con color, tamaño, cuánto sigue la música y fondo.
- Vista previa con el simulador de proyección y sobre la superficie calibrada.
  - [hecho 2026-12-06] En el editor del arte, "En tu pared" muestra el arte como cae en la pared calibrada: en perspectiva, con lo de fuera de la pared más oscuro, lo tapado con rayas y la luz del lugar. Se ve antes de proyectar (por ejemplo, si una zona tapada se come parte del texto). No dibuja la malla curva (usa la pared plana de sus 4 esquinas).
- Importar desde herramientas que ya usan los diseñadores (video, After Effects/Lottie, Blender/glTF para el 3D de la Etapa 7).
  - [hecho 2026-12-06] Video (ver arriba) y animaciones Lottie de After Effects (D-050): se suben como el JSON de Bodymovin y se ven en la pared cuadro a cuadro. Lector propio, sin `eval`; lo que no entiende (máscaras, texto, efectos…) se avisa en el panel. Pendiente del usuario: probar con un Lottie real de su marca (o uno de LottieFiles).
  - [hecho 2026-12-14] Blender/glTF (D-057): en el Objeto 3D (tecla D del editor), "Cargar modelo (.glb)" lee el modelo exportado de Blender (o cualquier programa 3D), pone solas las medidas de su caja en cm y el nombre, y dibuja su forma real (en magenta) encima de la pared mientras se llevan las marcas, para alinear a ojo. Lector propio, sin Three.js; hasta 200 mil triángulos y 30 MB. Las caras que se crean siguen siendo las de la caja. Pendiente del usuario: exportar un objeto real del bar como .glb (Blender: Archivo → Exportar → glTF 2.0, formato "glTF binario") y alinearlo con el proyector.
- Programar qué escena va a qué hora.
  - [hecho 2026-12-06] Horario por arte: cada arte puede tener "sale a las" y "se va a las"; al pasar por esa hora sale solo en la pared (y se prenden las visuales) y después vuelven las escenas. Como el horario de la noche, respeta lo que el operador cambie a mano entre medio.
  - [hecho 2026-12-06] Cuenta regresiva: un arte puede contar hasta una hora ("AÑO NUEVO" y debajo "0:12:34"); al llegar muestra "¡YA!" 10 minutos.
- Temas y recetas de la comunidad para los juegos (D-035): subir, revisar y publicar en el catálogo.
  - [hecho 2026-12-14, D-063] Primero los artes del Estudio: se publican en la comunidad (con revisión de un moderador) y otros los traen a su RASTER; el archivo `.raster` lleva un arte o un lugar. Temas y recetas usarán el mismo archivo cuando existan.

**Prueba de cierre:** alguien que no programa diseña una escena con su logo y la proyecta en menos de 15 minutos.

Puede adelantarse si el negocio lo pide (por ejemplo, marcas que quieren su logo en la pared); la Etapa 4 ya se construye pensando en esto (D-011).

## Etapa 9 — Escaneo con cámara: el nivel nace del lugar (D-033 a D-037)
**Objetivo:** apuntar, tomar una foto y que RASTER entienda el espacio y arme el nivel en segundos.

1. Captura: el proyector muestra marcas y se toma una foto con el celular del operador o una webcam; con las marcas se pasa de la foto a la pared.
   - [hecho 2026-12-06] Paso 1 (D-051): en el panel, "Escanear la pared": "Mostrar marcas" pone 4 marcas verdes en la pantalla, "Tomar foto" abre la cámara, el celular las encuentra y muestra la foto enderezada (la pared como la ve el proyector); las marcas se apagan solas. Pendiente del usuario: probar con el proyector y su celular, de frente y un poco de lado, con la luz de siempre.
   - [hecho 2026-12-14] Webcam USB (D-058): "Usar la webcam" en el panel prende las marcas y la pantalla saca la foto con la webcam de su equipo (prueba hasta 4 cámaras hasta ver las marcas), la endereza ahí mismo y el panel la recibe lista; desde ahí es igual que con la foto del celular. Funciona en el navegador y en el .exe; en el APK de Android todavía no (solo pide el micrófono). Pendiente del usuario: conectar una webcam USB al PC de la pantalla, apuntarla a la pared y probar "Usar la webcam".
2. Visión clásica (OpenCV, sin internet): bordes, repisas, cuadros, globos.
   - [hecho 2026-12-06] Paso 2 (D-052): con la foto enderezada, el celular encuentra repisas, cuadros, globos y otras cosas (sin OpenCV), aunque la foto salga un poco girada. Pendiente del usuario: probar con su pared real; las fotos donde se equivoque sirven para el paso 5.
3. Corrección humana desde el celular (unos 30 s): cambiar la clase, borrar, trazar lo que faltó.
   - [hecho 2026-12-06] Paso 3: lo encontrado se ve numerado sobre la foto y en una lista; se cambia qué es o se quita, y "Agregar al montaje" lo suma a los objetos. Lo que faltó se traza en la pantalla (Calibrar), como siempre.
   - [hecho 2026-12-06] De la foto al nivel: lo agregado desde el escaneo entra al mapa del espacio y RISCO arma su subida con eso (repisas = plataformas, cuadros = cristales); una prueba recorre la cadena entera con una foto sintética y revisa que cada sala se pueda subir. Pendiente del usuario: la prueba de cierre con una pared real, cronometrada.
4. Escaneo inteligente (SAM 2 y Depth Anything V2 Small), como función Pro (D-037).
   - [revisado 2026-12-14] Licencias y peso (`docs/investigacion/2026-12-14-escaneo-inteligente-licencias-y-peso.md`, D-059): Depth Anything V2 Small int8 (27 MB) + MobileSAM (31 MB) + ONNX Runtime Web, todo Apache-2.0 o MIT, unos 70 a 80 MB como paquete aparte. No se suma hasta tener las fotos de paredes reales del paso 5.
5. Medir la detección con **20 fotos de paredes reales** etiquetadas a mano.

**Prueba de cierre:** en una pared que RASTER nunca vio, de la foto a un nivel de RISCO jugable en menos de 2 minutos, con a lo sumo 30 s de corrección.

Va después de RISCO R3. Es lo que justificaría la caja RASTER ONE (D-039).

---

## Etapa 10 — Perfil del jugador: la tarjeta (diseñada el 2026-12-14; D-067)
**Objetivo:** que cada jugador se reconozca en la pared con su tarjeta (avatar de píxeles, marco, color, letra, banner, insignias y entrada), al estilo de Discord, sin romper la marca ni la regla de calma.

Diseño completo en `docs/PERFIL.md`, tomado de la Placa de Prodigia: slugs en el perfil, un catálogo en código, el editor como lógica pura con "cómo se consigue" y la misma tarjeta en varios tamaños. Sin monedas ni tienda de cosméticos por ahora.

1. [x] Catálogo, tipos y `validateCard()` en `packages/shared/profile.ts`, con pruebas (2026-12-15, D-091).
2. [x] "Mi tarjeta" en el celular, guardada en el celular (funciona sin cuenta y sin internet) (2026-12-15).
3. [~] La tarjeta en la sala de espera (avatar junto al punto y anuncio grande al entrar) y en "¿Quién juega?" (2026-12-15); falta en resultados.
4. Insignias de los juegos, que da el servidor.
5. Guardarla en la cuenta (migración con el sí del dueño).

**Prueba de cierre:** cuatro personas arman su tarjeta en menos de un minuto cada una, se unen y se reconocen en la pared de lejos, sin destellos y sin subir la latencia.

Va después del producto mínimo (que todo funcione bien con celulares reales).

---

## Orden y ritmo
Una etapa a la vez. No empezar la siguiente sin cerrar la anterior. Las etapas 0 y 1 son las que importan para tener la demo. La 7 es para cuando RASTER ya esté vendiendo.
