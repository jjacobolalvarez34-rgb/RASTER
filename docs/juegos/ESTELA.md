# Estela (en pantalla: SLATER.IO) — diseño del juego

El nombre que ve la gente lo eligió el dueño el 2026-12-15. En el código, los archivos y los documentos el juego sigue llamándose como antes (los identificadores no cambian, así no se pierden récords ni ajustes guardados).

**Línea:** RASTER PLAY · **Jugadores:** 2 a 6 mesas (o 1 persona contra bots) · **Partida:** 3 a 5 minutos · **Etapa:** 1

## En una frase
Cada mesa es una línea de luz que avanza sola y deja rastro; solo puedes curvar a la izquierda o a la derecha, y el último que no choca gana la ronda.

Inspiración: las motos de luz de Tron y el clásico *Achtung, die Kurve*.

## Reglas

- Cada mesa (equipo) es una línea de un color que **avanza siempre**, a velocidad constante dentro de la ronda.
- **Mantener izquierda** curva a la izquierda; **mantener derecha** curva a la derecha; soltar sigue derecho. Las curvas son suaves (radio de giro fijo), no giros de 90°.
- La línea deja una **estela** permanente durante la ronda.
- Choca y queda fuera si toca: una estela (propia o ajena), otra cabeza, o el borde de la zona de juego.
- **Huecos:** cada 2 a 4 segundos (al azar) la estela deja un hueco corto, por donde otras líneas pueden pasar. Mientras está en hueco, la cabeza se ve como un **anillo hueco** (así se entiende que es a propósito y no una falla).
- **Aceleración:** la velocidad base sube un poco cada 10 segundos para que la ronda no se alargue.
- **Inicio:** las líneas salen desde los bordes, repartidas y apuntando hacia el centro, tras una cuenta regresiva 3-2-1.

## Puntos y partida

- Cuando una mesa choca, **todas las que siguen vivas suman 1 punto**.
- La última viva suma 1 punto extra.
- Partida: **al mejor de 5 rondas**: gana la primera mesa que gana **3 rondas**. Los puntos se siguen sumando y desempatan. Si en 5 rondas nadie llega a 3 (por empates), gana quien tenga más puntos; con empate arriba, una ronda más.
- Empate en el mismo instante: ninguno de los dos suma por el otro.

## Poderes (orbes)

Aparecen en la pared cada 8 a 12 segundos, en un sitio libre. Los toma la cabeza de la línea que pase por encima.

| Orbe | Color | Efecto | Duración |
|---|---|---|---|
| Turbo | Rojo `#FF2D55` | Tu línea va más rápido | 3 s |
| Fantasma | Verde `#00FF85` | Atraviesas estelas sin chocar (no el borde); tu línea se ve punteada | 2 s |
| Borrón | Azul `#5C8BFF` | Borra todas las estelas de la pared | instantáneo |

Máximo 2 orbes a la vez en la pared.

Cómo quedó (2026-12-04):
- Turbo: ×1,6 de velocidad durante 3 s. En pantalla, la cabeza late más grande y lleva tres rayas de velocidad.
- Fantasma: 2 s sin chocar con estelas (sí con el borde y con otras cabezas) y **sin dejar estela** mientras dura (más claro que una estela punteada: por donde pasa el fantasma se puede volver a pasar). La cabeza parpadea con un anillo punteado.
- Borrón: la pared queda limpia y una franja azul la barre de arriba abajo.
- Al tomar un orbe: onda del color del orbe, su nombre flotando y una vibración corta en el celular de quien lo tomó.
- Los orbes usan su propio azar (semilla aparte): una ronda con o sin orbes tiene los mismos huecos.
- Salen en un sitio libre: a más de 100 del borde, lejos de estelas, de cabezas (160) y de otros orbes (200).

## Modos

- **Normal:** un celular por mesa, con los dos botones.
- **Solitario (con bots):** si hay una sola persona (celular, teclado o mando), la partida se completa con 2 bots ("Bot Verde", "Bot Azul": los colores que nadie usa). Funciona en la consola, en el Modo Fiesta (Espacio) y desde el panel. Los bots no cuentan para la tabla de la noche y nunca entran al torneo (D-020).
  - Cómo piensan (`packages/games/estela/bot.ts`): prueban izquierda, derecho y derecha; imaginan por dónde pasarían manteniendo cada uno (o girando un rato y enderezando) y se quedan con el que más tarda en chocar. Deciden cada 0,1 s (no son perfectos). Si el camino está libre, van por los orbes cercanos.
  - Hay dos niveles en el código (normal y fácil); hoy se usa el normal.
- **Pareja:** dos celulares por mesa: uno solo tiene el botón izquierdo y el otro solo el derecho. Tienen que coordinarse.
- **Fantasmas (los eliminados):** cuando tu mesa queda fuera, tu celular muestra un botón "Soltar orbe": tocas y cae un orbe al azar en la pared. Uno cada 5 segundos por mesa eliminada.

**Pareja y Fantasmas, hechos (2026-12-04):** el operador elige el modo en el panel (Normal, Fantasmas, Pareja) y queda para las partidas siguientes de esa sala.
- Pareja: de a dos por línea en orden de llegada; la primera persona solo tiene el botón izquierdo y la segunda solo el derecho. Si sobra una, maneja sola con los dos. El celular dice "En pareja con X: tú giras a la izquierda". En la pantalla la línea lleva los dos nombres ("Ana + Beto"). Los dos vibran y los dos suman en la tabla de la noche. Con menos de 2 líneas se juega normal; el torneo siempre es normal.
- Fantasmas: con la mesa fuera, el celular muestra "Soltar orbe" (o "Recargando…") y la nota "Eres fantasma: suelta un orbe cada 5 s". El orbe cae en un sitio libre (mismas reglas que los normales) hasta un máximo de 5 en la pared, y en la pantalla cae con un anillo del color de la mesa fantasma que se cierra sobre él (así se ve quién lo soltó) y un sonido. Al recargar, el celular vibra corto. Fuera de la ronda en juego no se puede soltar.

## La pared es el nivel (objetos reales, 2026-12-04)
Los objetos trazados en el editor de superficies (D-029) son parte del campo:
- **plataforma, muro y peligro:** la línea choca contra ellos, como contra el borde (también en fantasma: son de verdad);
- **rebote:** la línea rebota como una bola de billar; si pega de frente sale algo desviada (unos 34°, hacia donde gira) para no volver por su propia estela; el celular vibra corto;
- **decorativo:** no cuenta.

En la pared se ve un borde blanco tenue sobre el objeto sólido y uno ámbar sobre el de rebote. Nadie sale encima de un objeto: las salidas se corren al lado o más adentro, y los orbes no aparecen encima. Los bots los esquivan.

Cómo funciona: la pantalla sabe dónde quedó el campo en la pared, así que convierte cada objeto (ventana → escenario con la homografía y la malla → campo) y se lo manda al servidor (`screen:obstacles`). El servidor limpia lo que llega y decide los choques.

## Pantalla (pared)

Sigue `docs/DISENO.md`.

- Fondo negro. Estelas de 6 a 10 px de grosor en el color de su mesa. Cabeza de la línea un poco más grande.
- Colores de mesa, en orden: rojo `#FF2D55`, verde `#00FF85`, azul `#5C8BFF`, blanco `#F2F2F2`, ámbar `#FFB020`, magenta `#FF3DCB`. Cada mesa también se identifica por su nombre junto a la cabeza al inicio de la ronda.
- Marcador arriba: nombre de mesa y puntos, en su color. Las eliminadas en gris.
- Choque: la cabeza explota con el efecto glitch RGB (corto, menos de 0,5 s) y la estela de esa mesa se apaga a gris.
- Fin de ronda: "¡Ganó la mesa X!" grande, 3 segundos, y siguiente ronda.
- Fin de partida: podio con las 3 primeras y el logo RASTER en glitch.
  - **Hecho (2026-12-04):** logo RASTER en glitch, "Ganó la partida" y el nombre del ganador en grande con su color (el tamaño se ajusta para que entre entero), y un podio de tres escalones (2.º, 1.º, 3.º) del color de cada mesa, con rondas y puntos, que sube escalón por escalón.

## Control (celular)

- Fondo del color de la mesa. Arriba: nombre de la mesa y estado (vivo / fuera / esperando).
- Dos botones que ocupan cada uno media pantalla, en horizontal: flecha izquierda y flecha derecha. Mantener presionado = curvar.
- Vibración: corta al empezar la ronda, larga al chocar, doble al ganar.
- Eliminado: los botones se reemplazan por "Soltar orbe" (modo fantasmas) y el puntaje.

## Sonido

Cortos y secos: cuenta regresiva, orbe tomado, choque, ganador. Apagados por defecto si hay DJ.

**Hecho (2026-12-04):** sintetizados en la pantalla (`apps/screen/audio/sfx.ts`, sin archivos): cuenta, salida, choque, orbe, ronda ganada y partida ganada. Si hay DJ, el operador los apaga con la **M** en el teclado de la pantalla (queda guardado) o abre la pantalla con `?silencio`.

## Detalles técnicos

- Simulación en el servidor a 60 ticks por segundo; la pantalla interpola.
- Estela guardada como lista de segmentos por mesa. Choque: distancia de la cabeza a los segmentos (ignorando los últimos segmentos propios para no chocar con uno mismo al girar). Usar una rejilla espacial para que sea rápido con 6 mesas.
- Los huecos son tramos de la estela sin colisión ni dibujo.
- Todo determinista con semilla por ronda (para poder repetir una ronda en las pruebas).

## Pruebas específicas

- Lógica: choque con el borde, con estela propia, con estela ajena, cabeza contra cabeza, paso por un hueco, cada orbe.
- Playwright: partida completa de 5 rondas con 4 controles simulados que giran al azar; debe terminar con un ganador y sin errores.
- Real: jugarlo con amigos. Prueba de cierre de la Etapa 1: piden "otra".

## Ideas para después (no para la Etapa 1)

- Mapas con obstáculos (muros de luz).
- Modo torneo por llaves para la noche de torneo (Etapa 2).
- Pared con forma rara: jugar sobre una superficie mapeada en varios planos (Etapa 3b).
