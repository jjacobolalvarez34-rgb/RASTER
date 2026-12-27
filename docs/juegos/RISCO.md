# RISCO — diseño del juego (aprobado, en construcción)

**Línea:** RASTER PLAY · **Jugadores:** 1 a 4 (cada uno su camino, o carrera) · **Partida:** un mapa dura 1 a 5 minutos · **Estado:** idea del dueño anotada el 2026-12-04; **aprobada con ese nombre el 2026-12-05**. Fases en el ROADMAP (Etapa 6, R1 a R7).

## En una frase
Un plataformas de precisión en pixel art donde **el nivel es la pared**: lo que hay donde apunta el proyector (repisas, cuadros, la caja de adelante) se vuelve el mapa; encima se ponen pinchos, resortes y cristales, se juega haciendo parkour para conseguir los fragmentos y llegar a la cumbre, y el mapa se guarda (más adelante, se sube a la comunidad).

Género: plataformas de precisión, como los que se juegan con dash, trepar paredes y morir mucho pero reaparecer al instante. Es un juego propio: personaje, arte, nombres y niveles son de RASTER.

## Qué lo hace distinto de TRAZO
- TRAZO es pelea (stickman con armas, oleadas). RISCO no tiene enemigos: el reto es el recorrido.
- TRAZO es trazo de neón vectorial. RISCO es **pixel art**.
- Los dos usan los objetos reales del montaje (D-029), pero RISCO además deja **poner piezas** encima y guardar el mapa.

## El movimiento (lo más importante: se tiene que sentir exacto)
Valores de arranque, en píxeles de la resolución interna (480×270, ver "Estilo pixel"); se ajustan jugando.

| Acción | Cómo es |
|---|---|
| Correr | Arranca casi de una (acelera en 3 cuadros), frena en 4. Velocidad 90 px/s. |
| Salto | 3 bloques de alto (unos 26 px). Soltar antes corta la subida. Caer es más rápido que subir. |
| **Doble salto** | Uno en el aire. Se recupera al tocar piso o pared. Un poco más bajo que el primero. |
| **Dash** | Ráfaga corta en 8 direcciones (unos 5 bloques en 0,15 s). Un dash por salto; se recupera al tocar piso o con un **cristal**. Durante el dash no hay gravedad. |
| **Agarrarse a la pared** | Mantener "Agarrar" pegado a un muro: queda quieto, puede subir y bajar despacio. **Cansa:** hay energía (unos 5 s quieto; trepar gasta el doble y saltar desde la pared gasta un poco). Cuando se vacía, resbala y no se puede volver a agarrar hasta tocar el piso. El cuerpo tiembla y parpadea en rojo cuando queda poca. |
| Salto de pared | Saltar pegado a un muro despide hacia el otro lado (sin gastar el doble salto). Saltar agarrado y empujando hacia el muro sube recto (gasta más energía). |
| Ayudas invisibles | Tiempo de coyote (6 cuadros después de salir del borde todavía se puede saltar), salto guardado (si se aprieta 6 cuadros antes de tocar el piso, salta al tocarlo), corrección de esquinas (si la cabeza roza un borde por 2 px, se corre y sigue). |
| Morir | Al tocar un peligro: estalla en píxeles y reaparece en el último punto de control en menos de 1 segundo. Se cuentan las muertes, sin castigo. |

**El indicador del dash va en el personaje:** un visor de luz en la cara. Encendido (verde) = tiene dash; apagado (gris) = ya lo gastó. Así se lee de lejos sin mirar ningún contador.

## Qué se consigue
- **Fragmentos** (ámbar): coleccionables puestos en lugares difíciles. Son el "conseguir cosas" del parkour. Opcionales.
- **Cumbre** (bandera): termina el mapa. Al llegar sale el tiempo, las muertes y los fragmentos.
- **Puntos de control**: banderines; al pasarlos, ahí se reaparece.
- Con varios jugadores: modo **carrera** (gana el primero en la cumbre; los fragmentos suman tiempo a favor) o **cada uno a su ritmo** (se ven como fantasmas, no chocan entre ellos).

## El mundo se arma donde apunta el proyector
1. Se calibra el montaje como siempre (D-029): pared, caras, objetos con su papel.
2. Los objetos se vuelven bloques del mapa, dibujados en pixel art:
   - **plataforma** → repisa que se pisa por arriba (se atraviesa desde abajo);
   - **muro** → bloque sólido que se trepa;
   - **peligro** → pinchos en su borde;
   - **rebote** → resorte;
   - **decorativo** → no cuenta (se puede iluminar).
3. **Editor de mapa** (en la pantalla, con mouse o mando, como el editor de superficies): poner piezas sobre una cuadrícula de 8 px: inicio, cumbre, fragmento, cristal de dash, punto de control, pinchos, resorte, bloque que se cae, bloque normal (para paredes sin nada). Botón "Probar" que juega al instante desde donde está el cursor.
4. Se guarda como **mapa** con nombre, pegado al montaje. Un montaje puede tener varios mapas.

**El nivel se genera solo (D-034, pedido del dueño 2026-12-05):** RISCO es el primer juego con generador. Lee el **mapa del espacio** (D-033: superficies, objetos con clase, escala en cm) y arma el nivel: pone inicio, cumbre, fragmentos, cristales y pinchos donde el salto real alcanza, comprueba que se puede terminar y, si no, prueba otra semilla. Botón "otro nivel". El editor sirve para retocar lo generado. Con escaneo (Etapa 9) basta una foto. Diseño completo: `docs/diseno/ESCANEO-Y-GENERACION.md`.

## Mundo abierto (D-066, 2026-12-14)
Pedido del dueño: más niveles, mecánicas y biomas, como un mapa de mundo abierto que pueda pasar a 2.5D para probar los objetos 3D. En la portada se elige **Mundo abierto** o **Subida**, con izquierda y derecha.

**El mapa** (3 × 3 escenas del tamaño de la pantalla; se pasa a la vecina saliendo por su borde, con el mismo impulso):

| | Columna 1 | Columna 2 | Columna 3 |
|---|---|---|---|
| Arriba | **La azotea** (Neón): resorte, corriente hasta el **sello** | **La avenida** (Neón): sale la corriente del pozo; alcantarilla que baja | **La cumbre** (Noche): **puerta de los sellos** y la bandera |
| Medio | **La copa** (Selva): hongos y enredaderas hasta el **sello** | **El pozo** (Noche): pileta, corriente que sube a la avenida | **El horno** (Brasa): lava, chorro de fuego, **sello** arriba |
| Abajo | **La espesura** (Selva): pozo de pinchos que se cruza con un hongo | **Tu pared** (inicio): una enredadera sube al pozo | **La fragua** (Brasa): pilares sobre lava, chorros de fuego, corriente de calor que sube al horno |

- Las enredaderas se suben y se bajan. Las corrientes solo suben: para volver se usa otro camino (la alcantarilla de la avenida cae a la pileta del pozo).
- **Mecánicas:** hongo o resorte (pisarlo despide unos 5 bloques y devuelve el doble salto y el dash), enredadera (arriba o agarrar para trepar; no cansa; se suelta saltando), corriente (sube sola y devuelve el dash), lava (mata) y chorros de fuego (1 s prendidos cada 2,4 s; antes de prenderse la llamita tiembla).
- **Sellos:** uno en cada rama. Con los tres se abre la puerta de la cumbre. Se ven en el marcador, en la puerta y en el mapa chico de la esquina.
- **Reaparecer:** en el último piso firme que se pisó (sin hongos ni peligros cerca), aunque sea en otra escena.
- **Biomas:** Noche (azul), Selva (verde), Brasa (naranja quemado y roca ámbar, sin lluvia) y Neón (violeta y metal azulado). Todo más oscuro que lo que se pisa. Cada uno tiene su lugar propio (D-109, abajo).
- **Tu pared:** lo trazado en la pared y cada caja del Objeto 3D entran como bloques, con un fragmento encima. Nunca tapan el pasillo del piso ni la enredadera.
- **Vista 2.5D** (V o Select): los bloques ganan tapa y costado. Si hay una caja del Objeto 3D, la profundidad va hacia donde va el fondo de esa caja, así el mundo dibujado tiene su misma perspectiva.
- Se prueba con la física de verdad que todo se recorre: de cada entrada a cada salida, a cada sello y a la bandera (`pnpm test:paredes`). Para capturas: `__risco.goto('copa')`, `__risco.toggleDepth()`, `__risco.pickGame('subida')`.

## Subida: la torre (D-124, 2026-12-25)
Una sola torre continua, de nueve pantallas de alto. La cámara sube con el personaje y la marea viene detrás. Reemplaza a las salas sueltas del 2026-12-14.

| Zona | Bioma | Lo suyo |
|---|---|---|
| Los cimientos | Noche | bloques que se caen, muros para trepar, pinchos |
| La enredadera | Selva | enredaderas, hongos que lanzan |
| La chimenea | Brasa | chorros de fuego, corrientes que suben |
| La antena | Neón | saltos largos con cristal, resortes, fuego |

- **Marea:** espera 4 s y sube más rápido en cada zona. Si el jugador se le escapa, acelera hasta quedar a unas 17 filas. En La chimenea se ve como lava.
- **Refugio:** al entrar a cada zona hay una repisa larga. La marea descansa 3 s y se gana una vida (hasta 5).
- **Vidas:** se empieza con 3. Al morir se vuelve al último piso firme, y la marea baja un poco.
- **Bloques que se caen:** se reconocen por las rajas. Aguantan 0,55 s pisados y vuelven a los 3 s.
- **Cumbre:** la siguiente partida es otra torre con la marea 12 % más rápida, hasta cinco cumbres seguidas. Al perder se repite la misma torre a velocidad normal.
- **Marcador:** altura en metros (un bloque es un metro) y, a la derecha, la torre en chico con la marea y el récord. Los récords quedan en el equipo.
- **Tu pared:** si hay objetos trazados, la primera pantalla los usa y el camino pasa por ellos. En la portada, abajo cambia de torre.
- **Siempre se puede subir:** cada tipo de salto se comprueba con la física real en `tower.test.ts`, y su espacio queda reservado. `pnpm test:paredes` sube torres enteras.
- Los números están en `TIDE`, `CRUMBLE` y `MIX` (`packages/games/risco/tower.ts`).

**Mundo plegado (D-038):** modo de RISCO donde el personaje baja de la pared a la mesa y la vista pasa de lado a desde arriba. Ver `docs/juegos/MUNDO-PLEGADO.md`.

**Comunidad (después, con cuentas y nube: D-027 y D-018):** subir un mapa, jugar los de otros, ranking de tiempo por mapa. Un mapa de otra pared no calza con la tuya, así que al jugarlo sus objetos se dibujan como bloques pixel sobre tu pared (como si estuviera vacía). Hace falta moderar lo que se sube (nombres y reportes).

## Al abrir un juego de volumen: "Elige el montaje"
Pedido del dueño (2026-12-04), para RISCO, TRAZO y todo juego que use superficies y objetos: antes de empezar sale en la pared una lista con los montajes guardados ("Montaje 1", "Bar La Esquina", etc.), más **"Pared vacía"** (sin objetos) y **"Armar uno nuevo"** (abre el editor). Se elige con el mando, el teclado o desde el panel del operador. Si solo hay uno, se usa ese sin preguntar. En RISCO, después del montaje se elige el mapa (o "Mapa nuevo").

## Dirección de arte (decidida el 2026-12-05: D-040 y D-041)

**Decidido:** 640×360 y ampliable (en una pared más grande cabe más mundo; el bloque mide lo mismo en cm). Los 4 estilos le gustaron al dueño. Personaje: lienzo de **32×32**, cuerpo de unos 14-16 × 22-24 px, 4 a 6 colores más el visor. Lo dibuja el dueño.

### Propuesta original
El dueño ve 480×270 bajito y se imagina algo como Celeste o Rain World. Dato: Celeste se dibuja a 320×180; lo que da el aire de Rain World no es la resolución sino las capas de fondo con niebla, la luz y las paletas por zona. Propuesta:
- **Resolución 640×360**, ampliada ×3 a 1920×1080 (sigue siendo pixel nítido). Bloques de 16×16; el personaje, alrededor de 1 bloque de ancho por 1,5 de alto (el tamaño final sale del boceto del dueño).
- **Fondo con profundidad:** cielo con **tramado** (como el muro de LED de la marca), dos o tres capas de siluetas con niebla (más lejos, más niebla), haces de luz diagonales tramados y brillo alrededor del fuego, los cristales y los fragmentos.
- **Paletas más ricas:** cada estilo mezcla dos colores de la marca entre sí y con negro (por ejemplo, Noche = azul con un toque de magenta en el horizonte). Sigue sin inventarse ningún color.
- **Maqueta para decidir:** `.tmp/risco/maqueta.html` (abrir con doble clic): cambia la resolución (320×180, 480×270, 640×360), el estilo y la semilla, y prende o apaga cada ficha.

## Fichas de diseño (idea del dueño, 2026-12-05)
En vez de dibujar cada cosa fija, el mundo se arma con **fichas**: piezas que se dibujan y se animan solas, y que el generador (D-034) pone donde tienen sentido.
- **Qué tiene una ficha:** nombre; **dónde puede ir** (sobre un bloque con aire arriba, colgando de un techo, llenando un hueco, en una pared); tamaño mínimo y máximo; cómo se anima; qué colores usa (los toma de la paleta del estilo); y la **semilla**, que decide su forma exacta. Misma semilla = misma ficha.
- **Primeras fichas** (en la maqueta):
  - **fuego**: autómata de calor de píxeles, sobre un brasero, con brillo;
  - **agua** (o **lava** en Brasa): llena huecos, con olas, brillo en la superficie y burbujas; la lava es peligro;
  - **enredaderas**: cuelgan de los bloques con aire debajo y se mecen;
  - **pasto y flores**: sobre los bloques, se mecen;
  - **partículas** según el estilo: polvo, brasas, luciérnagas o lluvia.
- **Ya en la maqueta (segunda versión):** lava, ácido, **cuadros de agua para nadar o de lava que quema**, **portales**, ventanas, cadenas, raíces, estalactitas, hongos que brillan, cristales de roca, faroles, cascada y niebla baja. Todas cambiables desde la maqueta.
- **Anotadas para después** (pedido del dueño, para no quedarse solo en el arte):
  - **bordes de los bloques como ficha:** borde de fuego, borde futurista (líneas de luz), borde de hielo, de musgo, de metal oxidado...;
  - letreros de neón y cables con chispas (hechos el 2026-12-15, en Neón).
- **En el juego (2026-12-15, D-092):** cada bioma es un tema con su juego de fichas. Dónde va cada una lo decide `packages/games/risco/decor.ts` (con pruebas); el dibujo está en `apps/screen/invitados/risco/fichas.ts`.

  | Bioma | Bordes | Encima | Colgando | Luces |
  |---|---|---|---|---|
  | Noche | lisos | cristales de roca | estalactitas | faroles |
  | Selva | musgo | hongos que brillan | más raíces | ninguna |
  | Brasa | brasas que respiran, casi sin pasto | cristales ámbar | estalactitas | fogatas |
  | Neón | líneas de luz con un brillo que corre | nada | cables con chispa | letreros |

  - **Reglas:** lo de encima necesita aire arriba y lo que cuelga, aire debajo (nada bajo el agua ni dentro de un bloque). Ninguna ficha tapa fragmentos, cristales, la bandera ni los sellos. Las luces van separadas por 8 celdas y lejos de pinchos, lava y chorros.
  - **Topes por sala:** 10 de encima, 10 colgando y 2 cables.
  - **Hielo y metal:** sus bordes ya existen para los temas que vengan.
- **Fichas que se juegan** (no solo decoran): el agua frena, la lava mata, la enredadera se puede trepar, la flor que rebota. Esas reglas las pone el juego, no la ficha.
- **Cómo se une con lo procedural:** el generador primero decide la forma del nivel (por dónde se pasa, D-034) y después **viste** el mapa con fichas según sus reglas y el estilo. Un **tema** (D-035) es una paleta más su juego de fichas. Las fichas de la comunidad son datos (hojas de sprites y parámetros), nunca código; el fuego y el agua son motores de RASTER que se ajustan con parámetros.

## Estilo pixel (base de la primera versión; la resolución puede cambiar a 640×360, ver arriba)
- **Resolución interna 480×270**, escalada ×4 a 1920×1080 sin suavizado (píxeles cuadrados y nítidos). En la pared se deforma con la calibración como todo lo demás.
- Bloques de 8×8. Personaje de 10×14 dentro de un cuadro de 16×16 (de lejos se ve de unos 4 cm por cada 10 cm de pared a 3 m).
- **Animación:** quieto (4 cuadros, respira), correr (6), saltar, caer, doble salto (giro de 4), dash (estiramiento con estela de 3 copias que se desvanecen), agarrado (2), trepando (4), cansado (tiembla), aterrizar (aplastado 2 cuadros), morir (estalla en 12 píxeles). Polvo al aterrizar y al saltar de pared.
- **Fluidez:** la física corre a 60 pasos fijos por segundo; la pantalla dibuja a la frecuencia del monitor e interpola. Todo en un solo atlas de imágenes (una textura) para que PixiJS lo dibuje en una sola pasada. Meta: 60 fps estables en una laptop sin tarjeta de video.
- **Fondo:** tres capas en paralaje (cielo, lejos, cerca) más partículas del estilo (polvo, nieve, chispas). Oscuro, para que el personaje y los peligros resalten (en juegos se puede pintar el escenario, siempre oscuro).

## Estilos predefinidos (paletas)
Reglas fijas en todos: **peligro = rojo RASTER `#FF2D55`**, **fragmento = ámbar `#FFB020`**, **cristal de dash = magenta `#FF3DCB`**, visor con dash = verde `#00FF85`, texto y bordes claros = blanco `#F2F2F2`. Jugadores con los colores de equipo de siempre. Los tonos de fondo salen de mezclar un color de la marca con negro (no se inventan colores):

| Estilo | Cielo | Capa lejana | Capa cercana | Bloques | Borde de bloques | Partículas |
|---|---|---|---|---|---|---|
| **Noche** (azul, el de siempre) | `#040914` (azul 8 %) | `#0A1838` (22 %) | `#102559` (35 %) | `#060F24` (14 %) | `#193B8C` (55 %) | polvo blanco `#555555` |
| **Brasa** (cueva caliente) | `#140407` (rojo 8 %) | `#380A13` (22 %) | `#59101E` (35 %) | `#241904` (ámbar 14 %) | `#8C6112` (ámbar 55 %) | chispas ámbar |
| **Selva** (verde, húmedo) | `#00140B` (verde 8 %) | `#00381D` (22 %) | `#00592F` (35 %) | `#002413` (14 %) | `#008C49` (55 %) | esporas verdes |
| **Neón** (ciudad de noche) | `#140510` (magenta 8 %) | `#380D2D` (22 %) | `#591547` (35 %) | `#131313` (gris 8 %) | `#858585` (gris 55 %) | lluvia azul `#5C8BFF` |

El estilo se elige por mapa. Con fondo pintado igual se respetan las máscaras: lo tapado queda negro.

## El dibujo de cada bioma (D-109, 2026-12-22)
- **Fondos:** cada bioma tiene sus tres capas (`fondo/<bioma>-lejos|medio|cerca.png`). Las genera `node scripts/risco-fondos.mjs` (con el nombre de un bioma hace solo ese; `--preview` deja la lámina en `.tmp/risco/fondos.png`).
  | Bioma | Lejos | Medio |
  |---|---|---|
  | Noche | ciudad en ruinas bajo la luna, acueducto | pilares de ladrillo, arcos y árboles coral |
  | Selva | troncos gigantes en la niebla | troncos con corteza, ramas, lianas, hongos repisa |
  | Brasa | volcanes, hornos con chimeneas | tanques, tuberías, engranajes, pasarelas, cucharones |
  | Neón | torres con ventanas y vías elevadas | fachadas, escaleras de incendio, letreros |
  - En Noche y Selva la luz viene de arriba; en Brasa y Neón, del piso.
  - Los letreros son barras que parecen letras: no dicen nada ni imitan una marca.
- **Terreno** (`piedra.ts`): se pinta punto por punto una vez por sala. Noche es ladrillo con losa; Selva, tierra con piedras y raíces; Brasa, roca quebrada con vetas tibias; Neón, paneles de metal. El filo de arriba es siempre lo más claro: es lo que se pisa.
- **Luz en la roca:** faroles, braseros, letreros, hongos, lava y chorros tiñen los bloques que tienen cerca. Va horneada en el dibujo.
- **Peligros:** pinchos con cara de luz y de sombra, lava con costra y chorros en tres capas. El rojo RASTER sigue siendo lo que más se ve; el fondo de Brasa ya no es rojo para no competir con él.
- **Carga:** cada sala se dibuja la primera vez que se necesita, y en la portada se adelantan de a una.

## Volumen y luz (D-123, 2026-12-25)
Pedido del dueño: la profundidad, la iluminación y el nivel de detalle de Rain World y REPLACED. Se toma la técnica, nada de su contenido. Todo está en `apps/screen/invitados/risco/volumen.ts` y se hornea una vez por sala.
- **La roca tiene fondo.** Cada bloque se repite quince veces hacia atrás, un poco más chico y más oscuro cada vez. Queda en dos planos que se mueven distinto cuando el personaje camina.
- **Las repisas se apoyan en algo:** pilares en Noche, troncos en Selva, vigas y tubos en Brasa y Neón.
- **Luz con sombra.** Un sol o luna en diagonal, más los faroles, braseros y letreros. La roca los tapa, así que se ven rincones oscuros.
- **Primer plano desenfocado:** siluetas solo en los bordes de arriba y de abajo. No tapan el piso ni los peligros.
- **El personaje recibe la luz del lugar,** deja sombra en el piso y, en Noche y Neón, reflejo.

## Ambiente: clima, cosas que cuelgan y agua viva (D-055, 2026-12-14)
El dueño pidió llevar la fluidez y el detalle de los fondos al nivel de los juegos de atmósfera densa (su referencia fue Rain World). Se toma **la sensación** (mundo húmedo, cosas con peso que se mueven solas, luz que cambia lento), nunca personajes, criaturas, nombres ni niveles de otro juego. Todo vive en `apps/screen/invitados/risco/ambiente.ts`:
- **Lluvia en ciclo** de unos 2,5 minutos: calma, llovizna, aguacero, escampa. Dos capas (lejos detrás de los bloques, cerca por delante). Con lluvia el piso brilla mojado, las repisas delgadas chorrean en curva, las gotas salpican en el piso, en el agua y en la cabeza del personaje, el aire se pone más espeso (más niebla) y los haces de luz se apagan. **Sin relámpagos** (reglas de calma).
- **Cuerdas con física** (verlet): las raíces de los techos y hasta 3 cadenas largas con un farol de hierro por sala. Se mecen con el viento y el personaje las aparta y les pasa su impulso.
- **Agua con resortes**: la superficie de cada estanque responde al entrar y salir, a la lluvia y a las goteras; donde sube, brilla.
- **Goteras** bajo los techos (gota que se forma, cae y salpica), más seguidas cuando llueve.
- **Polillas** que vuelan sin rumbo y huyen del personaje; con lluvia se refugian arriba.
- **Fondo vivo** (detrás de la niebla): cadenas gigantes que se mecen lento, luces lejanas que respiran, caídas de agua lejanas y una bandada que cruza de vez en cuando.
- **Haces de luz** en diagonal, del color del bioma, que respiran lento, una luz suave alrededor del personaje y viñeta en los bordes.
- **Cuerpo con peso**: se estira al saltar y se aplasta al caer (un resorte, más fuerte cuanto más rápido cae), polvo al correr y al resbalar por la pared, y gotea un rato al salir del agua.
- **Costo**: sin gráfica, mismo rendimiento que antes (unos 42 cuadros por segundo en la prueba sin gráfica con aguacero, contra 44 sin ambiente). Todo son rectángulos lisos e imágenes ya hechas; nada de mezclas "lighter" a pantalla completa.
- **Regla**: nada en primer plano tapa el piso ni los peligros.
- Pruebas y capturas: `__risco.ambient.forceRain = 1` fija la lluvia (null vuelve al ciclo); `__risco.squash` da el estirado del cuerpo.

Muestra visual (2026-12-05): `.tmp/risco/paletas.html`. A ajustar: en Brasa las chispas se confunden con los fragmentos y en Selva las esporas con el visor; bajarles el brillo.

**Personaje (aprobado por el dueño el 2026-12-05):** un gato babosa, desde su boceto.
- Lienzo de 32×32 y cuerpo de unos 22×19 px quieto.
- Contorno de color, no negro: en el proyector el negro no emite luz y sobre fondo oscuro se pierde.
- Los ojos son el visor del dash: verdes con dash, grises sin dash. Llevan un píxel oscuro al lado para que se lean sobre cualquier color de cuerpo.
- Animaciones: quieto (respira y parpadea), estirarse (mira arriba), correr (onda de babosa: estira y encoge), dash (se hace bolita), salto (anticipación, despegue, cima, caída, aterrizaje), pared (agarre y cansancio) y nadar.
- Se genera con código: `node scripts/risco-personaje.mjs` deja las hojas en `apps/screen/public/risco/` (con `--preview`, también una hoja ampliada y un GIF en `.tmp/risco/`). El cuerpo son formas fundidas, así que un cambio de proporción vale para todos los cuadros.
- **Redibujado el 2026-12-25:** seis tonos según hacia dónde mira cada parte del cuerpo, con patas, orejas y cola. Son 18 animaciones; las nuevas son girar, trepar, aterrizar, frenar, acicalarse y mover una oreja.
- **Faltan sprites** (anotado por el dueño el 2026-12-05): **recibir daño** y **morir**.
- Colores: por ahora blanco y azul. El dueño quiere que cada jugador lo personalice; eso se habla después (el rojo choca con los peligros y el verde con el visor).

## Controles
- **Mando (lo recomendado para precisión):** stick o cruz para moverse, A saltar, X dash, RT o RB mantener para agarrarse.
- **Celular:** cruz a la izquierda; a la derecha tres botones grandes: Saltar, Dash y Agarrar (mantener). Vibra corto al morir y al tomar un fragmento.
- **Teclado:** flechas, Z saltar, X dash, C agarrar.

## Riesgos (para decidir antes de construir)
1. **Latencia:** el servidor manda (las reglas de RASTER). Un plataformas de precisión con 100 ms entre el dedo y la pared se siente tarde. Propuesta: la física corre en el servidor a 60 pasos, el celular manda solo intenciones con número de cuadro, y la pantalla dibuja el personaje adelantado (predicción) para que no se sienta tarde. Hay que medirlo con celulares reales antes de pulir nada.
2. **Celular como control:** sin botones físicos, el dash y el agarre en diagonal son difíciles. Por eso el mando es lo recomendado y los mapas de la comunidad dicen su dificultad.
3. **Comunidad:** depende de cuentas y nube (D-027, D-018) y de moderar lo que se sube. Va después.
4. **Producto mínimo:** la prioridad de hoy es que lo que ya hay funcione bien con celulares reales. RISCO entra después de eso.

## Cómo se construye (fases, igual que en el ROADMAP)
1. **R1** Movimiento solo, en una sala de prueba con bloques fijos y teclado o mando: correr, salto, doble salto, dash, agarre con cansancio, ayudas invisibles. Pruebas de lógica para cada uno. **Prueba de cierre: que el dueño diga que se siente bien.**
   - Hecho (2026-12-05):
     - Física en `packages/games/risco/physics.ts`, pura y determinista, con paso de 1/60 s, lista para que la corra el servidor en R5.
     - Movimientos: correr, salto variable, doble salto, dash en 8 direcciones (uno en el aire, se recupera en el piso o en el agua), agarre con cansancio, trepar, salto de pared, deslizar por la pared, nadar y pinchos.
     - Ayudas invisibles: salto tardío, salto adelantado y esquinas.
     - 20 pruebas.
     - Sala de prueba: `pnpm dev` y abrir `http://localhost:5173/maquetas/risco-sala.html`. Teclado: flechas, Z saltar, X dash, C agarrar, R reiniciar, T color. Mando: A saltar, X dash, RB o RT agarrar.
     - Los números se ajustan en `CONFIG`.
2. **R2** Personaje (desde el boceto del dueño), sprites, animaciones, los 4 estilos y el fondo en paralaje.
   - **Beta jugable (2026-12-05, pedido del dueño):** "RISCO (beta)" en la lista de juegos del panel, como juego invitado que viene con RASTER (D-045).
     - Cinco salas que se suben una tras otra (`packages/games/risco/levels.ts`): La entrada (saltar), El muro (doble salto y paredes), Los cristales (dash), La cisterna (bucear) y La cumbre. Son los **niveles de respaldo** de D-034: cuando haya generador, se usan si la pared está vacía.
     - Fragmentos (12), cristales que devuelven el dash y la fuerza (vuelven a los 2,5 s), pinchos, cumbre con bandera, pantalla de título y pantalla final con tiempo, muertes y fragmentos.
     - Reglas en `packages/games/risco/game.ts` (puras). Comprobador `solver.ts`: con la física de verdad busca cómo pasar cada sala; la prueba falla si una sala queda imposible. Encontró un atajo en La cisterna (se podía pasar por encima del agua) y se tapó.
     - Fondo con profundidad (técnica tipo Rain World, colores propios): capas lejana, media y cercana con niebla, árboles coral en magenta apagado, ruinas con textura, cables, haces de luz; velo de niebla y niebla baja que se mueven; polvo en el aire. Desde D-109 cada bioma tiene las suyas.
     - Todo vivo: el pasto, las flores y las raíces se mecen con el viento y se apartan cuando pasa el personaje; burbujas en el agua.
     - Fluidez: la física a 60 pasos fijos, el dibujo interpola y se pinta en la pantalla grande con escala entera (×3 en 1080p), así el personaje avanza de a un píxel de pantalla.
     - Controles: teclado (flechas, Z, X, C), mando (A saltar, X o B dash, RB o RT agarrar) y celular: cruz y Saltar; **dos toques seguidos en una flecha = dash** y **mantener hacia la pared = agarrarse** (el celular no tiene esos botones).
     - Muerte: estallido de píxeles, destello y temblor. Si la hoja trae `dano` y `morir`, se usan; nado en direcciones (`nadarArriba`, etc.) igual.
   - **Animaciones nuevas en vista previa, esperando el visto bueno del dueño** (`node scripts/risco-personaje.mjs --nuevas` → `.tmp/risco/pj-nuevas-*`): nado en 5 direcciones (con espejo, 8), recibir daño (respingo, destello, susto) y morir (bolita, se infla, destella y estalla). No están en la hoja del juego hasta que el dueño diga.
3. **R3** Generador desde el mapa del espacio (D-034, necesita la Etapa 3d), simulador de paredes y "Elige el montaje".
   - **Generador hecho (2026-12-06, pedido del dueño: "los mapas los genera el entorno"):** `packages/games/risco/generate.ts` (D-046).
     - Lee el mapa del espacio que da el servidor en `/espacio` (el de la calibración del lugar). Cada objeto trazado en la pared entra a todas las salas según su papel: plataforma → repisa (su borde de arriba), muro → bloque, peligro → zona roja, rebote → cristal. Si es decorativo, cuenta la clase: cuadro o globo → cristal; pantalla → peligro; repisa → plataforma; mueble o mesa → bloque.
     - Después pone el inicio (abajo, del lado libre), la salida en el techo y los escalones que falten, comprobándolo con un **grafo de alcanzabilidad** con las medidas del salto (`REACH`). Fragmentos sobre tramos alcanzables. Tres salas; la última con bandera.
     - Determinista: misma pared y misma semilla = mismo nivel. En la pantalla de título, **Abajo = otro nivel**.
     - Sin objetos que jueguen (o abierto sin RASTER): las cinco salas de respaldo.
     - **Simulador de paredes** (`paredes/index.ts`): vacía, repisas, bar, llena, esquina (pared en trapecio), chica y peligrosa. 355 de 360 combinaciones de pared y semilla dan nivel (las 5 que no, de la pared "peligrosa", usan el respaldo). `pnpm test:paredes` comprueba con la física de verdad que todo se puede pasar.
     - Falta: medidas reales en cm (que el personaje mida lo mismo en cualquier pared), las caras y la mesa (mundo plegado, R6), "Elige el montaje" y vestir con fichas según el tema.
4. **R4** Editor de mapa, guardar mapas, "Probar".
5. **R5** Varios jugadores (carrera y fantasmas), celular como control, medición de latencia.
6. **R6** Mundo plegado (D-038).
7. **R7** Comunidad (mapas y recetas, ranking), con el modo online.

## La pausa (D-172)

Start, P o Escape abren la pausa del juego: seguir, volver a empezar, sonido, vista 2.5D y salir a la portada, con los controles debajo. Dentro de RASTER suma "Configuración RASTER". En la portada y en el final, dentro de la app, Start abre directo el menú de RASTER.
