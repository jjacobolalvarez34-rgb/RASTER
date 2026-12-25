# DERRAPE — diseño del juego (beta)

**Línea:** RASTER PLAY · **Jugadores:** 1 contra 7 rivales · **Partida:** una carrera dura de minuto y medio a dos minutos y medio · **Estado:** beta desde el 2026-12-25, como juego invitado.

## En una frase
Rally en nueve lugares que se quieren caer encima: física de verdad, carros de rally y carros armados, y una pista donde casi todo se puede derrumbar.

De la carrera de Ready Player One se toma solo la sensación (frenética, casi al azar). De los carros reales, las proporciones y los detalles. No hay marcas, logos ni personajes de nadie: los nombres y los patrocinadores son inventados.

## Hacia dónde va (visión del dueño, 2026-12-25)
Un tipo de Dakar que corra en computadores sin muchos recursos. No solo rally: también dinámicas en equipo o individuales como en Big Walk, carreras, y una parte de cartografía en la que se descubre el entorno y el camino a la meta por etapas. En partida libre, historia o multijugador. Carros y mundo con estética propia, nada genérico; mapas enormes si hace falta. Gráficos medios y altos buenos de verdad, a 30 cuadros por segundo como mínimo en su equipo (Intel HD 4600).

| Paso | Qué es | Estado |
|---|---|---|
| 1 | **Travesía:** mundo de 8 × 8 km, cinco hitos, brújula y carta en blanco | Hecho, en prueba |
| 2 | Carros de travesía con estética propia. Propuesta: pintura geométrica de chiva | Por aprobar |
| 3 | Historia por etapas, y más mundos | Sin empezar |
| 4 | Varios jugadores y equipos. Propuesta: alguien con el celular hace de copiloto y es el único que ve la carta | Por aprobar |

## La Travesía
De la costa al páramo sin camino marcado. El paisaje sale de tierras colombianas: salinas rosadas y dunas con cerros solitarios (La Guajira), laberinto de tierra roja a franjas (Tatacoa) y páramo con frailejones.

- **Hitos:** cinco torres rojas y blancas, en orden. La que sigue suelta humo rojo. Se marca al llegar a 34 m.
- **Brújula:** da el rumbo y la distancia al hito, como un libro de ruta. No dice por dónde se llega.
- **Carta:** empieza en blanco. Se dibuja 170 m alrededor del carro, y 950 m al llegar a un hito. Se abre con T o con la cruceta arriba, y la carrera no se detiene.
- **Rivales:** de cero a siete. En la carta solo salen si están a menos de 900 m; más lejos se ve su polvareda.
- **Volver** (R o Select) deja el carro en el último piso firme que pisó, no en el camino.
- Un piloto automático que conoce el camino tarda unos 5 minutos y 45 segundos. A quien no lo conoce le tomará más.

Se aprendió de Dakar Desert Rally y Big Walk (rumbo, puntos que se validan al llegar, orientarse por el paisaje) y de Rally Vendetta (luz baja y cálida, sombras largas, lectura clara). No se copió ningún mapa, nombre ni modelo.

## Cómo se maneja

| | Teclado | Mando | Celular |
|---|---|---|---|
| Girar | Flechas o A y D | Stick | Izquierda, Derecha |
| Acelerar | Arriba o W | A o RT | Acelerar |
| Frenar y reversa | Abajo o S | LT | Frenar |
| Freno de mano (derrape) | Espacio | B (LB también, en automático) | Acelerar y Frenar juntos |
| Subir y bajar cambio (a mano) | E y Q | RB y LB, o RT y LT | — (automáticos) |
| Nitro | Shift o N | X (RB también, en automático) | Nitro |
| Volver a la vía | R | Select | — (vuelve solo si queda atascado) |
| Cambiar de cámara | C o V | Y | — |
| Pausa, sonido | P o Escape, M | Start | Pausa de RASTER |

## La física
- Cuatro ruedas con suspensión, reparto de peso, agarre que baja al patinar, resistencia del aire y tracción de dos o cuatro ruedas. Corre a paso fijo, igual en cualquier equipo.
- **Giro:** el agarre de lado es casi el doble del real, a propósito, para que el carro responda al tocar. En grava, a 90 km/h, los carros giran unos 40 a 50 grados en un segundo.
- **Derrape:** el freno de mano en curva lo arranca y después se puede soltar. La curva y el gas lo sostienen, el volante abre o cierra el ángulo (entre 30 y 40 grados), y soltar o girar al otro lado lo cierra. Dobla mucho más que girar normal y pierde algo de velocidad. Un golpe fuerte lo corta.
- **El piso cambia el manejo:** asfalto, grava, barro, arena, nieve, hielo, roca, sal, pasto, metal y agua.
- **Cambios:** automáticos o a mano, en el menú Cambios. Con teclado vienen automáticos y con mando, a mano; con el celular siempre son automáticos. A mano: E sube y Q baja; en el mando, RB y LB, o RT y LT si se eligen los gatillos (ahí A acelera, X frena y RB es nitro). El tacómetro se pone rojo cuando toca subir. Cada carro tiene su propia caja, y la automática mira acelerador, freno y si las llantas patinan.
- **Golpes:** cada choque es una fuerza en el punto donde pegó, respecto al centro de masa: de frente la trompa se clava, y a quien embisten por detrás le levantan la cola. Postes, faroles, avisos, cactus, palmas y pinos se parten si el golpe alcanza, y caen; rocas, robles y edificios no.
- **Daño:** la lata se hunde donde pegaron. Un golpe de frente quita fuerza al motor; uno en las esquinas de adelante tuerce la dirección y el carro jala hacia un lado. Las cajas de arreglo devuelven parte.
- **Fuera de carrera:** cuando el carro no aguanta más queda inutilizable y ahí termina para él, sea el jugador o un rival. Los rivales destruidos se quedan botados en la pista. Caer al vacío devuelve a la vía, con el golpe encima.
- **Mapa:** una carta de papel con relieve, curvas de nivel, agua, saltos y kilómetros, que gira con el carro. Muestra las curvas que vienen, los rivales y a quien persigue.
- **Nitro en el derrape:** sostiene el derrape aunque no se acelere y empuja hacia donde va el carro, así que lo alarga.
- **Sonido:** cada motor se calcula por cilindros, con su orden de encendido y su escape (D-126). Los motores suenan muy por encima del suelo y de la música.
- **Turbo:** carga con el motor alto y tarda distinto en cada carro. Sin carga el motor rinde menos. Al soltar el acelerador se descarga con un "psss"; los de rally lo mantienen cargado y truenan por el escape. El Buitre lleva compresor: responde al instante y silba.
- **Nitro:** se llena con derrapes, saltos, rozar peligros y cajas de la pista.
- **Daño:** los golpes fuertes bajan la vida del carro. Sin vida o al caer a un vacío, vuelve a la vía unos segundos después.

## Los siete carros

| Carro | Cómo es | De dónde sale la idea | Se gana en |
|---|---|---|---|
| Colibrí | Compacto de rally, 4x4, el más noble | Compactos del Grupo B: guardabarros cuadrados, alerón alto | Desde el comienzo |
| Mula | Camioneta de monte, pesada y dura | Camionetas de rally raid | Desde el comienzo |
| Avispa | Motor atrás, cola suelta | Grupo B de motor central | Garganta roja |
| Sapo | Buggy de tubos, salta mucho | Buggies de desierto | Mar de sal |
| Buitre | Coupé armado con compresor al aire | Coupés del cine posapocalíptico | Río arriba |
| Toro | Tractomula recortada | Camiones armados | La refinería |
| Cometa | Prototipo, el más rápido | Prototipos de subida de montaña | Última noche |

## Los nueve mapas
Van en este orden. Cada recorrido está dibujado a mano; lo que cae en la pista cambia en cada carrera.

1. **Bosque mojado:** barro y grava, árboles que se caen.
2. **Garganta roja:** saltos sobre vacíos y derrumbes.
3. **Costa brava:** curvas pegadas al mar y olas que barren la vía.
4. **Mar de sal:** abierto y rápido, con los chatarreros.
5. **Río arriba:** selva, cuatro cruces de río y un gigante que pisa.
6. **Paso helado:** nieve y hielo, y una avalancha que viene detrás.
7. **La refinería:** prensas con ritmo, trenes y barriles.
8. **Garganta de fuego:** un volcán de bajada, con géiseres, meteoros y la lava detrás.
9. **Última noche:** la ciudad, con siete clases de peligros a la vez y El Demoledor detrás.

Todo peligro avisa antes de golpear: nunca pega sin verse venir.

## Historia y dificultad
- Para pasar hay que llegar entre los primeros: quinto en Fácil, tercero en Normal, segundo en Difícil.
- Cada carrera da hasta tres estrellas: pasar, ganar y cumplir el reto del mapa (derrapar, saltar, no chocar, dejar rivales fuera).
- También hay carrera libre y contrarreloj. El avance se guarda en el equipo.

## Gráficos
Motor propio en WebGL2, sin librerías nuevas (D-125). Las texturas se calculan por código: no hay imágenes que descargar.

Lo que se dibuja: ruido procedural, relieve (normal mapping), rugosidad, oclusión ambiental, sombras suaves del sol, luz que atraviesa hojas y nieve, reflejo del agua, cáusticas, borde de luz Fresnel, niebla con rayos de luz, brillo (bloom) y tono ACES. Los carros llevan pintura en capas: color, escamas metálicas, laca con reflejo, óxido, calcomanías, y barro que se acumula durante la carrera.

La calidad es Automática, Mínima, Baja, Media, Alta o Ultra. En Automática mide el equipo y baja sola si hace falta. Medido en una Intel HD 4600 a 1366x641:

| Calidad | Cuadros por segundo | Qué lleva |
|---|---|---|
| Baja | 59 a 60 | Sin sombras, brillo ni oclusión |
| Media | 34 a 43 | Sombras, relieve, brillo, cáusticas |
| Alta | 17 a 23 a tamaño completo | Todo |

Desde el paso 138, si se baja de 30 cuadros el dibujo se achica solo, hasta el 70 % del tamaño, en cualquier calidad. En la Travesía, medido jugando: Media 40 a 45 a tamaño completo; Alta alrededor de 30 al 70 %.

Mínima y Ultra no se han medido.

## Lo que falta
- Probarlo en el proyector, con celulares reales y con mando.
- Abrir la carta de la Travesía desde el celular: hoy solo se puede con teclado o mando.
- Que la Travesía guarde el mejor tiempo.
- Varios jugadores a la vez: hoy es de uno.
- La primera carrera en Alta demora hasta unos 10 segundos en cargar en ese mismo equipo.

## Dónde está el código
- Reglas, física y mapas: `packages/games/derrape/`.
- Dibujo, sonido y menús: `apps/screen/invitados/derrape/`.
- Travesía: `world.ts` y `trek.ts` (mundo y reglas), `ground.ts` (terreno y pasto) y `trek-map.ts` (carta y brújula).

## Referencias de los carros
- Grupo B: [Hagerty](https://www.hagerty.com/media/motorsports/driving-the-group-b-stars-that-define-rallys-wildest-era/), [Classic & Sports Car](https://www.classicandsportscar.com/gallery/z-every-group-b-road-car), [Lancia Delta S4](https://en.wikipedia.org/wiki/Lancia_Delta_S4)
- Turbo y anti-lag: [Wikipedia](https://en.wikipedia.org/wiki/Antilag_system), [Rally Action](https://rallyaction.com.au/what-is-anti-lag-why-so-important-in-rally/)
- Carros armados: [Autocar India](https://www.autocarindia.com/auto-features/features-395073), [CBS News](https://www.cbsnews.com/pictures/the-cars-of-mad-max-fury-road/)
- Pintura por capas: [88cars3d](https://88cars3d.com/2025/11/26/deconstructing-the-anatomy-of-real-car-paint/)
