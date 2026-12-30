# Plan: mapping sencillo + calma visual (y lo que sigue)

Escrito el 2026-12-13 a partir de `docs/PROMPT-MAPEO-Y-VISUAL.md` y de lo que el dueño respondió. Todo en `main`, un commit pequeño por paso, `pnpm test` y `pnpm lint` en verde y una entrada en la bitácora al final de cada parte.

**Orden acordado:**
1. Parte 1: mapping desde el celular.
2. Parte 2: calma visual, más el arreglo de la pantalla cortada.
3. Lo que falta de la Etapa 8.
4. Lo que falta de la Etapa 9.
5. Lo demás del plan general.

---

## Lo que ya existe (no se rehace)

- Pared con 4 esquinas y deformación en perspectiva (homografía propia, sin librerías).
- Caras extra con 4 esquinas, recortes ("tapar"), malla curva opcional, objetos trazados.
- Montajes guardados por lugar, deshacer y rehacer, cuadrícula de prueba en la pared.
- Los juegos ya leen la geometría (mapa del espacio).

**El problema:** casi todo eso se traza en la pantalla del proyector con mouse y teclas. En el celular solo se mueven las 4 esquinas de la pared. La Parte 1 lleva todo el editor al celular.

---

## Parte 1: mapping como las apps de celular (hecha el 2026-12-13; falta tu prueba con proyector)

Cada paso es un commit.

1. **La pantalla dice su tamaño.** La pantalla le avisa al servidor qué forma tiene (16:9, 4:3…), y el lienzo del celular usa esa misma forma. Así, lo que tocas en el celular cae en el mismo lugar de la pared.
2. **Movimiento en vivo sin guardar a cada rato.** Mientras arrastras, el celular manda "vista previa" y la pared cambia al instante (meta: menos de 100 ms). Se guarda en disco solo al soltar. Hoy se guarda en cada movimiento.
3. **Capas con forma.**
   - Cada cara pasa a ser una "capa", con una forma de la biblioteca: rectángulo, círculo, triángulo, rombo o polígono libre (puntos a toques).
   - Las 4 esquinas de la capa deforman la forma en perspectiva.
   - Las caras que ya existen quedan como rectángulos: nada guardado se pierde.
4. **Contenido de cada capa.** Cada capa elige qué muestra:
   - **Negro.** Como hoy, y sigue siendo lo que viene por defecto.
   - **Visuales.** La escena de RASTER VISUAL.
   - **Un arte del Estudio.**
   - Los juegos de volumen (TRAZO) siguen dibujando en ellas como hoy.
5. **Recortes con las mismas formas.** Un recorte es una forma de la biblioteca en modo "tapar luz", con sus 4 esquinas para moverlo. Los recortes viejos (polígonos) siguen funcionando.
6. **El editor en el celular.** Nueva sección "Mapear" en el panel del operador:
   - El lienzo con la pared, las capas y los recortes.
   - La lista de capas: agregar, elegir forma, renombrar, contenido y borrar.
   - Arrastrar esquinas.
   - Deshacer y rehacer siempre a la vista.
7. **Precisión.**
   - Zoom con dos dedos.
   - Los puntos se imantan a los de otras capas cercanas, para que las caras de una caja calcen sin huecos.
   - Botón "Fino": el punto se mueve a 1/4 de la velocidad del dedo.
8. **"Curvar".** Botón que prende la malla, apagada por defecto. En el celular se mueve una cuadrícula de 4×4 puntos, y la pantalla la convierte a su malla.
9. **La pared muestra lo que editas.** Mientras editas desde el celular, la pared muestra los bordes de cada capa, sus puntos y la cuadrícula, con la capa elegida resaltada. Sin los botones ni la ayuda del editor de teclado. Al salir, todo eso desaparece.
10. **Guardar, exportar e importar.**
    - Los montajes ya se guardan por lugar. El nombre se muestra como "Lugar – montaje" ("Bar X – pared barra").
    - Botones "Exportar" (descarga un JSON) e "Importar" (subes el JSON).
11. **Geometría para cualquier escena.** El mapa del espacio incluye cada capa con su forma y su contenido, para que escenas, logos y juegos sepan qué cara es cuál y dónde están sus bordes.
12. **Prueba de cierre.**
    - Prueba automática (Playwright) con una pestaña de proyector y otra de celular: crear 3 capas, deformarlas, poner un recorte, guardar, recargar y que todo vuelva igual.
    - Guía escrita para tu prueba: que alguien que nunca lo usó calce una capa en una pared torcida en menos de 2 minutos.
    - Se actualiza la Etapa 3 en el ROADMAP y se escribe la decisión en DECISIONES ("El mapping sigue el flujo de las apps de celular: capas, esquinas, recortes; la malla es opcional").

---

## Parte 2: calma visual (con tu propuesta aceptada) (hecha el 2026-12-13; falta mirarla en el proyector)

1. **Inventario.**
   - Capturas de todo: sala de espera, Inicio, Catálogo, visuales, Estudio, el control y el panel del celular.
   - En `docs/DISENO.md`, qué cansa y por qué.
   - Las capturas de "antes" van a `docs/diseno/antes-despues/`.
2. **La pantalla cabe en cualquier tamaño** (lo que viste cortado):
   - Revisar todas las pantallas en 1366×768, 1280×720, 1920×1080, 4:3 y el tamaño del proyector Android.
   - Que nada se corte.
3. **Entrar sin QR:**
   - Mostrar siempre, grandes y legibles a distancia, la dirección corta y el código de sala, también en el Catálogo y no solo en la sala de espera.
   - No incluye la APK que encuentra sola el RASTER de la red: eso queda para después.
4. **Fondo casi negro fuera de los juegos.**
   - Un color nuevo en `tokens.css` (casi negro con un poco de tinte azul) y la decisión anotada.
   - Dentro de los juegos sigue como está.
   - **Ojo:** en el proyector, un casi negro emite un poco de luz y puede verse el borde de la imagen como un rectángulo tenue. Lo tienes que mirar tú en la pared.
5. **El muro LED se queda,** más tenue y más lento.
6. **Un acento a la vez (70/20/10).**
   - 70 % fondo, 20 % un tono suave, 10 % un acento fuerte.
   - Se baja la saturación de lo que no es protagonista.
   - Glow y bloom sutiles, nunca encima de todo.
7. **Respirar.** Movimiento más lento por defecto, con suavizado, sin parpadeo constante. Las escenas alternan calma y pico, y los picos llegan con la música.
8. **Presupuesto de brillo.** Un script que saca capturas de cada escena y mide el brillo promedio y los picos. Pasa si ninguna escena se sale del límite.
9. **Seguridad (fotosensibilidad).**
   - Un script que revisa que ninguna escena tenga destellos fuertes más de 3 veces por segundo (regla WCAG 2.3.1).
   - Si un juego falla, se le baja el destello (por ejemplo, el destello blanco de RISCO), sin cambiar cómo se juega.
10. **El control del celular más calmado.** Menos bordes y menos colores, botones grandes y claros, un solo acento.
11. **"Reglas de calma" en `docs/DISENO.md`,** para todas las escenas y juegos futuros. Capturas de "después" al lado de las de "antes".

**Lecciones de los otros productos de Mamut que entran en las Reglas de calma** (revisadas el 2026-12-13):
- **Tino** ("para no cansar la vista", jornadas largas): el color de marca ocupa poco espacio y nunca va en fondos grandes; fondo que no es el extremo puro y texto casi negro (o casi blanco); los colores fuertes aparecen solo donde hay algo que mirar ("un día sin problemas se ve casi todo neutro").
- **Portal Mamut:** el acento se usa para **una sola cosa por pantalla**.
- **Prodigia web** (presupuesto "sin saturación"): nunca más de **dos sistemas de partículas** a la vez; las partículas nunca tapan texto; **nada se mueve detrás de lo que se está leyendo**; solo se anima `transform` y `opacity`; la salida es más rápida que la entrada.
- **Antesala:** **un efecto protagonista por pantalla**; los fondos animados no van encima de lo importante. Nada depende de los efectos reducidos del sistema (regla 11 de `docs/DISENO.md`).
- **Cuadre y Prodigia web:** el color nunca es la única señal (también forma o palabra); probar en varios tamaños sin que nada se corte ni aparezca scroll de lado.

---

## Pedidos nuevos del dueño (2026-12-13)

1. **Paridad de juegos.** Un documento (`docs/juegos/PARIDAD.md`) con lo que todo juego de la plataforma debe tener y, juego por juego (Estela, TRAZO, PULSO, RISCO, Salto), qué le falta: soporte de mando, botón de pausa, salir al catálogo, sonido sí o no, controles en el celular, ayuda de controles, etc. Y arreglarlo de una vez en los juegos que ya están.
2. **Teclado en pantalla para el mando.** Con mando no se puede escribir (nombres, códigos, búsquedas). Un teclado en pantalla que se maneja con la cruz y A/B, para cualquier campo de texto de RASTER y de los juegos.
3. **Convertidor de YouTube en PULSO.** El dueño decidió hacerlo ya: buscar la canción en YouTube y bajar el MP3 dentro de PULSO. Mientras RASTER no se cobre está bien; **cuando se empiece a cobrar, se quita** y se usa un catálogo de música propio. Por eso va aparte y fácil de apagar (una sola opción que lo quita entero). PULSO vive en la rama `raster` de `feps345/ballmusic`.

## Después: lo que falta de la Etapa 8

- **Importar modelos 3D de Blender (glTF)** para el mapping 3D: subir el modelo y usarlo en lugar de la caja medida a mano. Necesita revisar peso y licencia del lector, o escribir uno propio.
- **Temas y recetas de la comunidad:** necesitan el modo online y las cuentas. Quedan anotados para cuando exista el modo online.
- **Pendiente tuyo:** la prueba de cierre (alguien que no programa proyecta su logo en menos de 15 minutos).

## Después: lo que falta de la Etapa 9

- **Webcam USB** además del celular, para tomar la foto del escaneo.
- **Escaneo inteligente con IA, función Pro (SAM y Depth Anything):** son modelos pesados. Antes de meterlos hay que revisar licencia, peso y si corren sin internet en el aparato. Se anota la decisión antes de agregar nada.
- **Pendiente tuyo:** las 20 fotos de paredes reales y la prueba de cierre con una pared nueva.

## Después: lo demás del plan general

- RISCO:
  - Pausa (Esc, P y Start).
  - Que se sienta vivo: sonido primero, después estirarse y aplastarse.
  - R4: editor de mapas.
  - R5: varios jugadores con el celular.
- Modo online (comunidad, liga entre bares) y, al final, el modo liviano.

---

## Lo que vas a tener que probar tú con el proyector

- Calzar capas desde el celular en una pared torcida y en una caja (que calcen sin huecos).
- Que el movimiento en la pared se sienta inmediato al arrastrar.
- Que el fondo casi negro no se vea como un rectángulo gris en la pared (si molesta, se vuelve al negro).
- Que todo quepa en la pantalla del proyector, y entrar escribiendo la dirección y el código.
