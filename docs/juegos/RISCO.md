# RISCO — diseño del juego (idea, todavía sin construir)

**Línea:** RASTER PLAY · **Jugadores:** 1 a 4 (cada uno su camino, o carrera) · **Partida:** un mapa dura 1 a 5 minutos · **Estado:** idea del dueño anotada el 2026-12-04. Nombre provisional: lo decide el dueño.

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

**Comunidad (después, con cuentas y nube: D-027 y D-018):** subir un mapa, jugar los de otros, ranking de tiempo por mapa. Un mapa de otra pared no calza con la tuya, así que al jugarlo sus objetos se dibujan como bloques pixel sobre tu pared (como si estuviera vacía). Hace falta moderar lo que se sube (nombres y reportes).

## Al abrir un juego de volumen: "Elige el montaje"
Pedido del dueño (2026-12-04), para RISCO, TRAZO y todo juego que use superficies y objetos: antes de empezar sale en la pared una lista con los montajes guardados ("Montaje 1", "Bar La Esquina", etc.), más **"Pared vacía"** (sin objetos) y **"Armar uno nuevo"** (abre el editor). Se elige con el mando, el teclado o desde el panel del operador. Si solo hay uno, se usa ese sin preguntar. En RISCO, después del montaje se elige el mapa (o "Mapa nuevo").

## Estilo pixel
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

## Controles
- **Mando (lo recomendado para precisión):** stick o cruz para moverse, A saltar, X dash, RT o RB mantener para agarrarse.
- **Celular:** cruz a la izquierda; a la derecha tres botones grandes: Saltar, Dash y Agarrar (mantener). Vibra corto al morir y al tomar un fragmento.
- **Teclado:** flechas, Z saltar, X dash, C agarrar.

## Riesgos (para decidir antes de construir)
1. **Latencia:** el servidor manda (las reglas de RASTER). Un plataformas de precisión con 100 ms entre el dedo y la pared se siente tarde. Propuesta: la física corre en el servidor a 60 pasos, el celular manda solo intenciones con número de cuadro, y la pantalla dibuja el personaje adelantado (predicción) para que no se sienta tarde. Hay que medirlo con celulares reales antes de pulir nada.
2. **Celular como control:** sin botones físicos, el dash y el agarre en diagonal son difíciles. Por eso el mando es lo recomendado y los mapas de la comunidad dicen su dificultad.
3. **Comunidad:** depende de cuentas y nube (D-027, D-018) y de moderar lo que se sube. Va después.
4. **Producto mínimo:** la prioridad de hoy es que lo que ya hay funcione bien con celulares reales. RISCO entra después de eso.

## Cómo se construiría (fases)
1. Movimiento solo, en una sala de prueba con bloques fijos y teclado o mando: correr, salto, doble salto, dash, agarre con cansancio, ayudas invisibles. Pruebas de lógica para cada uno. **Prueba de cierre: que el dueño diga que se siente bien.**
2. Sprites, animaciones, los 4 estilos y el fondo en paralaje.
3. El mapa desde el montaje (objetos → bloques) y "Elige el montaje".
4. Editor de mapa, guardar mapas, "Probar".
5. Varios jugadores (carrera y fantasmas), celular como control, medición de latencia.
6. Comunidad (subir, bajar, ranking), con el modo online.
