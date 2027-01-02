# DAKART — el Rally 2026: guion y reglas

**Estado:** las catorce etapas se pueden correr, desde el 2026-12-26 (D-158). Desde el 2026-12-27 todo lo que se dice tiene voz (D-175) y también se lee en pantalla. Si cambia una frase, hay que volver a grabarla. Desde el 2027-01-02 se llama **Rally 2026**, porque hay otro: el [Rally 2027](DAKART-RALLY-2027.md) (D-210). No cambió nada de lo que trae.

## Cómo funciona
- **Un rally de 14 etapas** contra los mismos siete rivales. Cada etapa es su propio mundo de ocho kilómetros.
- **El carro no se arregla solo.** Los golpes, el motor y la dirección pasan de una etapa a la siguiente.
- **Cada etapa entrega un carro** al pasarla (D-164). En el campamento se puede cambiar: el que se deja queda con sus golpes y el que nunca ha corrido sale entero.
- **Repuestos.** Se empieza con tres y caben nueve. Llegar primero da 4; segundo o tercero, 3; los demás, 2. Sirven para reparar en el campamento, para el taller de un hito y para ayudar a un rival varado.
- **En plena ruta también se repara, pero gasta 2 repuestos** (desde el paso 199). Hay que parar y mantener el botón 10 segundos. No llena el tanque.
- **Sin repuestos, un hito igual ayuda:** llenan el tanque y dejan el carro andando, sin arreglarlo del todo.
- **Tabla general:** suma los tiempos de todas las etapas, con penalizaciones por chocar y descuentos por ayudar (D-182, D-183). A quien no llega se le suman 15 minutos y sigue en el rally. Si no llega el jugador, repite la etapa.
- **Carrera extra:** una antes de cada etapa, desde la segunda. No cuenta para la tabla. Gasta el carro y paga 5, 3 o 1 repuestos según el puesto.

## Quiénes hablan
| Quién | Desde dónde | Cómo es |
|---|---|---|
| Doña Berta | El radio del equipo | Jefa de mecánicos. Seca, cariñosa sin decirlo |
| Chucho Ibáñez | La transmisión | Relata, se emociona |
| Marisol Duarte | La transmisión | Explica lo que se viene |
| Los siete rivales | Radio abierta | Cada quien con su carácter y su acento |

## Cómo se portan los rivales
Cada rival tiene un papel por etapa: a cuántos metros del jugador quiere ir y qué tan bravo está. Un rival no queda fuera solo: solo si lo saca el jugador.
- El papel de cada rival está en `roles` y cambia durante la etapa. Si la historia pide que alguien se vare, ese rival se mantiene adelante para que el jugador siempre lo encuentre.
- Ayudar o no a cada uno se recuerda: cambia frases, conversaciones y quién aparece después a devolver el favor.

## La historia
Cuatro hilos que se cruzan: la deuda de Nadia, el ojo de El Tuerto, el último rally de Don Cemento y Elías, el hermano de Doña Berta, que se perdió en la etapa 13 hace años. Su cuaderno, que lleva Ruta Marín, tiene dibujada toda la ruta menos esa.

## Las etapas de un vistazo
| Etapa | Tierra | Qué tiene de distinto |
|---|---|---|
| 1. Noche de sal | Playa y salinas, de noche | Cruza San Brandón por la calle principal |
| 2. Nubes abajo | Páramo y hielo, al amanecer | Se vara Don Cemento |
| 3. El Descolgadero | Desierto alto, al atardecer | Bajada de arena hasta el mar. Se vara Nadia |
| 4. Garganta | Cañones rojos | Sin señal entre los hitos 2 y 3: ni brújula ni carta |
| 5. El Espejo | Salar inundado, espejo del cielo | Una apuesta con Las Gemelas por un repuesto |
| 6. Verde hondo | Selva | Aguacero. Kilo se vara |
| 7. La Puna | Altiplano | Tormenta de granizo |
| 8. Ceniza | Volcán despierto | Lava que calienta las llantas, temblores y ceniza |
| 9. Los Colores | Cerros pintados | La etapa de Kilo |
| 10. Viento blanco | Glaciar | Tormenta de nieve y sin señal desde el hito 2. Si ayudaste a Nadia, te guía |
| 11. Bosque rojo | Bosque de otoño | El camión de Don Cemento |
| 12. Los brazos del mar | Fiordos | Se corre entre agua y pared, con niebla |
| 13. La trece | Noche con aurora | La etapa de Elías: nieve y sin señal |
| 14. Donde se acaba la tierra | Hasta la última playa | Tormenta de polvo, final y podio |

## La presentación no se salta la primera vez
Cada etapa se presenta completa la primera vez que se llega a ella. Después, o al repetirla, se salta como siempre. Escape y Start la pausan.

## La lava
Tocar la lava no quema el carro de una vez (D-158):
1. **Las llantas se calientan.** Humean, agarran menos y sale el aviso "Llantas calientes: déjalas enfriar".
2. **Si no se enfrían, se pinchan.** Cada una por aparte. Se cambian en un hito ya marcado, con un repuesto.
3. **También se calienta el centro del carro.** Pasada la mitad empieza a dañar motor y chasis, cada vez más rápido, con el aviso "Carro recalentado: déjalo enfriar".

Fuera de la lava todo se enfría en unos diez segundos andando, o en veinte con el carro quieto. A los rivales se les dañan el motor y el chasis, pero no se les pinchan las llantas ni quedan fuera por eso. Los números están en `HEAT` (`race.ts`).

## Para agregar una mecánica
Todo el guion es dato: las tres primeras etapas en `packages/games/derrape/rally.ts` y las otras once en `rally-acts.ts`.
- Otra etapa: un elemento más en `LATER` (`rally-acts.ts`) y su tierra en `RALLY_LANDS` (`rally-lands.ts`).
- Después de cambiar un texto: `node --experimental-strip-types --no-warnings scripts/dakart-guion.ts` vuelve a escribir las tablas de abajo.
- Algo nuevo que pueda pasar: una condición más en `When` o una acción más en `Act` (`tale.ts`).
- Algo que deba recordarse: una marca en `flags`. Se guarda sola con el rally y puede cambiar frases, conversaciones y conductas.
- Lo que se lleva entre etapas y el campamento: `career.ts` y `rally-camp.ts`.

## La premiación (D-187)

Sale sola al terminar la etapa 14 y se puede volver a ver desde el campamento. Código en `ceremony.ts`.

1. **La playa:** la cámara llega al campamento de la última meta.
2. **Las cuentas:** el puesto en cada etapa, la general, el tiempo total, a cuántos ayudó y cuántos carros usó.
3. **La gente:** los siete rivales, cada uno con su despedida grabada. Nadia cierra.
4. **El podio:** tercero, segundo y primero de la tabla general, con papelitos y público. El nombre sale cuando lo dicen.
5. **Doña Berta** y el cierre de Chucho.

Con cada toque se pasa a la escena que sigue. Las frases nuevas de Chucho y Marisol salen en letras hasta que se graben: están en [DAKART-VOCES.md](DAKART-VOCES.md).

## Etapa 1: Noche de sal

**Hitos:** La Salmuera, Ojo Ciego, San Brandón, Piedra Faro, Campo Uno.

**En el campamento (La Largada).** Etapa 1 de 14. Salen ocho carros, de noche y desde el mar. La ruta cruza San Brandón por la calle principal: no hay cómo rodearlo.

- **Doña Berta**: Treinta años arreglando carros y nunca he visto ganar un rally en la primera etapa. Perderlo, sí. Muchas veces. Llevas tres repuestos. Cada arreglo en un hito gasta uno. Lo que no arregles hoy sale contigo mañana.
- **Kilo**: Primera vez que corro uno de estos. Mi mamá cree que estoy en Lima, trabajando. Si me ves parado, pita. Aunque sea para saludar.
- **Nadia Vela**: Lo corrí dos veces y dos veces terminé segunda. No me hables antes de largar, ¿dale?

**Presentación**

- **Chucho Ibáñez**: ¡Buenas noches! Ocho carros, catorce etapas y el mar de testigo. ¡Esto es el DAKART!
- **Marisol Duarte**: Se sale de la playa, se cruza San Brandón por la calle principal y se duerme en Campo Uno.
- **Doña Berta**: Soy Berta. Yo arreglo, tú manejas. Marca los cinco hitos en orden y no me rompas el carro la primera noche.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Arrancó el DAKART! Catorce etapas, ocho carros y una sola luna. |
|  | Doña Berta | Aquí Berta, desde el camión. Te oigo clarito. Tú maneja, yo cuento. |
| Llevas el 7 % de la ruta | Doña Berta | El primer hito es La Salmuera. Busca el humo y no le creas a las luces ajenas. |
| Marcas el hito 1 | Doña Berta | Marcado. Uno de cinco. El que corre de noche corre con lo que alcanza a ver. |
|  | Marisol Duarte | Ojo a Las Gemelas: una maneja y la otra canta la ruta. Casi no frenan. |
| Tienes cerca a Óxido | Óxido | Bonito carro. Lástima. |
|  | Doña Berta | Ese es Óxido. No le contestes: quiere que mires para atrás. |
| Marcas el hito 2 | Chucho Ibáñez | ¡Ojo Ciego superado! Y desde aquí ya se ven las luces de San Brandón. |
|  | Doña Berta | Viene el pueblo. La calle es angosta y la gente salió a mirar. Con cabeza. |
| Marcas el hito 3 | Marisol Duarte | San Brandón entero en la calle a estas horas. Esto no pasa en ningún otro deporte. |
|  | Doña Berta | Me dicen que tocaron la campana cuando pasaste. Sigue, sigue. |
| Tienes cerca a Las Gemelas | Las Gemelas | Mi hermana dice que por la derecha. Yo digo que nos sigas, si puedes. |
| Marcas el hito 4 | Doña Berta | Queda uno. Escucha el motor: si suena parejo, písalo. |
|  | Chucho Ibáñez | Último tramo de la noche. ¡Nadia Vela ya ve las antorchas del campo! |
| Carro muy golpeado | Doña Berta | Oigo latas sueltas. Para en un hito ya marcado y lo cosemos: nos cuesta un repuesto. |
| Llegas | Doña Berta | Llegaste. Apaga y baja despacio, que las piernas se demoran en creerlo. |
|  | Chucho Ibáñez | Se acabó la primera noche. ¡Faltan trece! |

## Etapa 2: Nubes abajo

**Hitos:** Las Señoras, Laguna Sorda, La Cornisa, Boca Fría, Campo Dos.

**En el campamento (Campo Uno).** Etapa 2 de 14. Se sale al amanecer entre frailejones y se termina sobre el hielo. Arriba hay poco aire y ninguna sombra.

- **Doña Berta**: Revisé el carro mientras dormías. Lo que está en rojo no aguanta otra noche. Si no alcanzan los repuestos, arregla primero el motor y la dirección. Las puertas son vanidad.
- **Don Cemento**: Este camión ha llevado cemento, papa y dos matrimonios. Un rally no lo asusta. Mañana salgo temprano. Lo mío no es correr: es no parar.
- **Óxido**: ¿Te asusté anoche? Era cariño. Cuando te asuste de verdad no vas a tener tiempo de preguntar.
- **Las Gemelas**: Ella maneja las impares y yo las pares. Hoy me toca a mí. Reza, meu bem.

**Carrera extra:** Costa brava. La gente de San Brandón armó una carrera en la carretera del mar. Gasta el carro, pero pagan en repuestos.

**Presentación**

- **Chucho Ibáñez**: ¡Segunda etapa! Del mar a las nubes, y de las nubes para arriba.
- **Marisol Duarte**: Primero frailejones, después hielo. Las llantas son las mismas para las dos cosas.
- **Doña Berta**: Arriba hay poco aire y ninguna sombra. Si ves a alguien parado, piénsalo antes de pasar derecho.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | Buenos días desde el páramo. ¡Segunda etapa, y el termómetro no quiere trabajar! |
|  | Marisol Duarte | Hoy no gana el que más corre. Gana el que no se resbala. |
| Llevas el 10 % de la ruta | Doña Berta | Don Cemento salió adelante, y con ese camión. Algo le está exigiendo al motor. |
| Marcas el hito 1 | Doña Berta | Las Señoras son esos frailejones. Los más viejos ya estaban ahí antes que mi abuela. No me tumbes ninguno. |
| Marcas el hito 2 | Marisol Duarte | Desde Laguna Sorda empieza el hielo. Volante quieto y freno con cariño. |
| Tienes cerca a Ruta Marín | Ruta Marín | ¿Tú también vienes por la cornisa? Pues cabe uno. Lo siento. |
| Marcas el hito 2 | | *Don Cemento se vara más adelante.* |
| Se vara Don Cemento | Chucho Ibáñez | ¡Atención! Se detuvo Don Cemento. Sale humo del camión, justo al lado del hito. |
|  | Doña Berta | Lo vas a ver apenas llegues. Si le prestas un repuesto pierdes unos segundos. Tú decides: aquí no hay reglamento para eso. |
| Tienes cerca a Don Cemento | Don Cemento | Se me fue la correa, compadre. Un repuesto y salgo. Si no puedes, sigue nomás: yo no lo cuento. |
| Ayudaste a Don Cemento | Don Cemento | Esto no se me olvida. |
|  | Chucho Ibáñez | ¡Paró a ayudar! ¡En plena etapa! Señoras y señores, esto es un rally. |
|  | Doña Berta | Un repuesto menos. Yo habría hecho lo mismo. Ahora corre. |
| Marcas el hito 3 | Doña Berta | Viene lo más alto. El motor respira la mitad que tú, así que no lo ahogues. |
| Tienes cerca a El Tuerto | El Tuerto | Con un ojo te veo mejor que tú con dos, compa. |
| Marcas el hito 4 | Marisol Duarte | De Boca Fría para abajo todo es bajada. El que frene tarde llega primero, o no llega. |
| Carro muy golpeado | Doña Berta | Con ese ruido no bajas entero. Busca un hito marcado. |
| Llegas *(solo si ayudaste a Don Cemento)* | Doña Berta | Todo el campo está hablando de ti, y no por el tiempo que hiciste. |
| Llegas *(solo si no ayudaste a Don Cemento)* | Doña Berta | Buena etapa. Quítate los guantes, que hoy el frío no perdona ni sentado. |
| Llegas *(solo si no ayudaste a Don Cemento)* | Doña Berta | Don Cemento salió solo, con un alambre. Llega cuando llegue. |

## Etapa 3: El Descolgadero

**Hitos:** Los Rieles, Oficina Muda, Animita, El Filo, Campo Tres.

**En el campamento (Campo Dos).** Etapa 3 de 14. Del desierto alto a la playa, al atardecer. El final es El Descolgadero: una pared de arena que termina en el mar.

- **Doña Berta**: Mañana bajamos al mar. La arena entra por donde no entra ni el agua. Y si alguien se queda botado, piénsalo bien. Los repuestos se cuentan. Los favores también.
- **Don Cemento** *(solo si ayudaste a Don Cemento)*: En cuarenta años de carretera me han dejado tirado muchas veces. Tú no. Mañana, cuando veas mi polvo, síguelo. Y a la entrada del pueblo muerto, mira bien.
- **Don Cemento** *(solo si no ayudaste a Don Cemento)*: Allá arriba el frío se mete hasta en los tornillos. Un alambre me salvó el día. No le reclamo nada a nadie. Pero me acuerdo de todos.
- **Ruta Marín**: ¿Sabes que El Descolgadero no sale en ningún mapa? Lo dibujé yo, el año pasado, desde el fondo. No preguntes.
- **El Tuerto**: ¿El ojo? Me lo ganó Óxido en una apuesta. Mañana se la cobro.
- **Kilo**: Ya soy el piloto de mi casa que más lejos ha llegado. También soy el único, pero cuenta.

**Carrera extra:** Paso helado. Los del refugio corren sobre el lago congelado por apuesta. El premio son repuestos.

**Presentación**

- **Chucho Ibáñez**: ¡Tercera etapa! Desierto, un pueblo muerto y una pared de arena que termina en el mar.
- **Marisol Duarte**: La llaman El Descolgadero. Son quinientos metros de bajada. No hay frenos para eso.
- **Doña Berta**: En la bajada, derecho y sin tocar el freno. Si te atraviesas, das vueltas hasta la playa.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Tercera etapa! Con el sol de frente y el mar allá abajo, donde todavía no se ve. |
|  | Doña Berta | Hoy hay polvo. Si no ves al de adelante, está más cerca de lo que crees. |
| Llevas el 6 % de la ruta *(solo si ayudaste a Don Cemento)* | Don Cemento | Pégate atrás mío, compadre. Yo abro el camino hasta la oficina. |
| Llevas el 6 % de la ruta *(solo si no ayudaste a Don Cemento)* | Doña Berta | Don Cemento salió sin saludar. El desierto es grande, pero la memoria es más. |
| Marcas el hito 1 | Marisol Duarte | Los rieles son del tren del salitre. Ya no pasa el tren, pero los durmientes siguen rompiendo llantas. |
| Marcas el hito 2 *(solo si ayudaste a Don Cemento)* | | *Ganas un repuesto.* |
|  | Don Cemento | Te dejé un repuesto en la entrada del pueblo. Con esto quedamos a mano. |
|  | Doña Berta | Lo tengo. Un repuesto más. |
| Marcas el hito 2 | Doña Berta | Oficina Muda. Vivieron cuatro mil personas y un día no volvió a sonar la sirena. |
|  | Chucho Ibáñez | Pasan los motores por la calle del pueblo vacío. Bajemos un segundo la voz. |
| Llevas el 50 % de la ruta | Marisol Duarte | Óxido y El Tuerto vienen a los golpes. Al que quede en la mitad le va a tocar pagar. |
| Tienes cerca a El Tuerto | El Tuerto | ¡Quítate, que con este no es contigo! |
| Marcas el hito 3 | Doña Berta | Esas crucecitas del camino son animitas. La gente les deja agua. Pasa derecho y con respeto. |
| Marcas el hito 3 | | *Nadia Vela se vara más adelante.* |
| Se vara Nadia Vela | Chucho Ibáñez | ¡No puede ser! ¡Se quedó Nadia Vela! Está parada arriba, en El Filo. |
|  | Doña Berta | Si sigues derecho, le ganas la etapa. Si paras, le salvas el rally. Yo no digo nada. |
| Tienes cerca a Nadia Vela | Nadia Vela | No me mirés así. Seguí. Yo en tu lugar seguiría. |
| Ayudaste a Nadia Vela | Nadia Vela | ¿Por qué paraste? … Gracias. Nos vemos abajo. |
|  | Marisol Duarte | Esto cambia el rally. Acuérdense de este momento. |
| Marcas el hito 4 | Doña Berta | El Filo. De aquí para abajo no se frena: se apunta. Derecho y sin miedo. |
|  | Chucho Ibáñez | ¡Quinientos metros de arena y al fondo el mar! ¡Agárrense! |
| Carro muy golpeado | Doña Berta | Así no bajas El Descolgadero. Párate en un hito y lo arreglamos. |
| Llegas | Chucho Ibáñez | ¡A la playa! Tres etapas completas y esto apenas calienta. |
|  | Doña Berta | Mójate la cara. Te la ganaste. Después hablamos del carro. |

## Etapa 4: Garganta

**Hitos:** La Grieta, Paso del Eco, Las Agujas, Pozo Hondo, Campo Cuatro.

**En el campamento (Campo Tres).** Etapa 4 de 14. Por el fondo de los cañones, a pleno sol. Allá abajo no entra la señal: en un tramo te quedas sin brújula y sin carta.

- **Doña Berta**: Tres de catorce. Lo que viene no está en los mapas que me dieron. Mañana vas a andar un rato sin nadie. No es malo. Uno maneja distinto cuando nadie lo está oyendo.
- **Nadia Vela** *(solo si ayudaste a Nadia Vela)*: No duermo bien cuando le debo algo a alguien. Vas a dormir vos por los dos. Cuando me necesites, no llames por la radio. Yo voy a estar.
- **Nadia Vela** *(solo si no ayudaste a Nadia Vela)*: En El Filo se me apagó el motor y nadie paró. Bien hecho. Yo habría hecho lo mismo. Eso es lo que me preocupa.
- **Óxido**: Tres etapas y sigues aquí. Empiezas a caerme mal.
- **Kilo**: Mi mamá me preguntó por qué se oye tanto viento en la oficina. Le dije que era el ventilador.

**Carrera extra:** Garganta roja. En el cañón de al lado corren contra la crecida. Si sales entero, te llevas repuestos para lo que viene.

**Presentación**

- **Chucho Ibáñez**: ¡Cuarta etapa! Paredes de doscientos metros y ocho carros allá abajo, chiquiticos.
- **Marisol Duarte**: Entre el segundo y el tercer hito no hay señal. Nadie va a poder decirles por dónde es.
- **Doña Berta**: Fíjate dónde queda el sol cuando salgas. Es lo único que no se te va a apagar.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Adentro! El que mire para arriba se marea y el que mire para abajo se estrella. |
|  | Doña Berta | Este cañón devuelve todo lo que le gritas. Lo de los motores, también. |
| Marcas el hito 1 | Marisol Duarte | La Grieta marcada. Ahora sigue el Paso del Eco: ahí es normal oír carros que no están. |
| Llevas el 24 % de la ruta | Doña Berta | ¿Oyes ese motor atrás? Es el tuyo. O no. Mejor no averigües. |
| Marcas el hito 2 | | *Se van la brújula y la carta.* |
|  | Doña Berta | Aquí te pierdo. Se va la brújula, se va la carta y me voy yo. Nos oímos… otro lado… |
|  | Ruta Marín | Calma, que para eso estoy yo. Sígueme el polvo y en silencio. |
| Tienes cerca a Ruta Marín | Ruta Marín | Por aquí vine hace un año con un cuaderno viejo. No es mío. Ya te contaré, o no. |
| Marcas el hito 3 | | *Vuelve la señal.* |
|  | Doña Berta | ¡Ahí estás! Llevo rato hablándole a la pared. Ya tienes brújula y carta otra vez. |
|  | Chucho Ibáñez | ¡Salió de la zona muerta! Y desde el helicóptero parecía que se conocía el camino. |
| Tienes cerca a Óxido | Óxido | Los cañones son angostos. Uno de los dos sobra. |
|  | Doña Berta | Déjalo pasar en lo ancho. En lo angosto ni se te ocurra. |
| Marcas el hito 4 | Marisol Duarte | De Pozo Hondo a la meta el cañón se abre. Es el momento de los que guardaron motor. |
| Carro muy golpeado | Doña Berta | Le estás dejando pintura a las paredes. Arrímate a un hito y lo arreglamos. |
| Llegas | Doña Berta | De una pieza, y sin brújula. Hay gente que tarda años en aprender eso. |
|  | Chucho Ibáñez | ¡Cuatro completas! Mañana, el espejo más grande del mundo. |

## Etapa 5: El Espejo

**Hitos:** Isla Sola, El Reflejo, Ojos de Sal, Las Tres Hermanas, Campo Cinco.

**En el campamento (Campo Cuatro).** Etapa 5 de 14. El salar amaneció con un dedo de agua: el cielo queda arriba y abajo. No hay dónde esconderse ni con qué medir la distancia.

- **Doña Berta**: Mi hermano decía que en el salar uno no llega: el salar lo suelta cuando quiere. No, nunca te hablé de él. Duerme.
- **Ruta Marín**: El cuaderno me lo vendió un señor en una feria, por nada. Tiene dibujadas las catorce etapas, con letra apretada. En la trece no hay dibujo. Solo una raya y un nombre. Vete a dormir, anda.
- **Las Gemelas**: ¿Quieres saber cuál es cuál? La que te está mintiendo es la otra.
- **Don Cemento**: Mi señora me hizo prometer que este era el último. Le dije que sí, igual que los nueve anteriores.

**Carrera extra:** Mar de sal. Los salineros corren por la tarde, cuando seca. Ponen los repuestos ellos, y no regalan ninguno.

**Presentación**

- **Chucho Ibáñez**: ¡Esto no es un truco de cámara! Llovió anoche y el salar es un espejo de punta a punta.
- **Marisol Duarte**: Sin nada alrededor, uno cree que va despacio. Miren el velocímetro, no el paisaje.
- **Doña Berta**: La sal se come los frenos. Y las islas no se mueven: las que se mueven son las otras.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Arrancan ocho carros y se ven dieciséis! |
|  | Doña Berta | Hoy se corre derecho. Suelta el volante un poquito: él solo sabe. |
| Tienes cerca a Las Gemelas | Las Gemelas | Una apuesta, meu bem: el primero que marque el tercer hito se lleva un repuesto del otro. |
|  | Doña Berta | Yo no oí nada. Pero písalo. |
| Marcas el hito 1 | Marisol Duarte | Isla Sola: un pedazo de cerro lleno de cactus en la mitad de la nada. El más viejo tiene mil años. |
| Marcas el hito 2 | Chucho Ibáñez | El Reflejo. Aquí se casa la gente, y aquí se va a acabar más de una amistad. |
| Marcas el hito 3 *(solo si Las Gemelas no marcaron primero)* | | *Ganas un repuesto.* |
|  | Las Gemelas | Perdimos. Bueno, perdió ella, que hoy manejaba. Te lo dejamos en el hito. |
|  | Doña Berta | Un repuesto más. Gente seria, esas dos. |
| Marcas el hito 3 *(solo si las Gemelas marcaron primero)* | | *Pierdes un repuesto.* |
|  | Las Gemelas | ¡Primeras! No llores: el repuesto queda en buenas manos. En cuatro. |
|  | Doña Berta | Eso te pasa por apostar con gente que se turna para dormir. |
| Marcas el hito 3 | Doña Berta | Ojos de Sal. Donde el agua burbujea, el piso es delgado. Pasa rápido y no lo pienses. |
| Llevas el 62 % de la ruta | Kilo | ¿Alguien más siente que va volando? ¿No? ¿Solo yo? Ya, ya, me concentro. |
| Marcas el hito 4 | Marisol Duarte | Las Tres Hermanas. Detrás de la última isla está la meta, aunque parezca que está ahí mismo. |
| Carro muy golpeado | Doña Berta | Con la sal entrando por esos huecos no llegas al fin de semana. Un hito, ya. |
| Llegas | Chucho Ibáñez | ¡Cruzaron el cielo de lado a lado! |
|  | Doña Berta | Échale agua dulce antes de sentarte. La sal no espera. |

## Etapa 6: Verde hondo

**Hitos:** Quebrada Honda, La Ceiba, Vado Verde, Los Micos, Campo Seis.

**En el campamento (Campo Cinco).** Etapa 6 de 14. Bajamos a la selva. Acaba de llover, va a volver a llover y el barro no avisa.

- **Doña Berta**: Lo que se dañó en la sal, el barro lo termina. Mira bien los frenos. Y si te sobra un repuesto, no te sobra: todavía no sabes para quién es.
- **Kilo**: Mañana pasamos por mi tierra. No le cuentes a nadie, pero anoche me aprendí la ruta de memoria. Si gano una etapa le digo la verdad a mi mamá. Una sola. Con eso me alcanza.
- **Las Gemelas** *(solo si ganaste la recta)*: El repuesto que te dimos era el bueno. Nos quedamos con el otro. Así somos.
- **El Tuerto**: Óxido no corre para ganar, compa. Corre para que otros no lleguen. Pregúntale por qué. A mí no me contesta.

**Carrera extra:** Río arriba. En el caserío hay carrera todos los domingos. Hoy no es domingo, pero les dio lo mismo.

**Presentación**

- **Chucho Ibáñez**: ¡Del espejo al barro! Treinta grados, árboles por todas partes y un aguacero en camino.
- **Marisol Duarte**: Se corre por donde corren los ríos. Las lomas se ven fáciles. No lo son.
- **Doña Berta**: El barro no se frena: se negocia. Y cuando llueva, luces y paciencia.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Y miren quién salió adelante! ¡Kilo! ¡El debutante va de puntero! |
|  | Kilo | Esta sí me la sé. Aquí cerquita vive mi tía. ¡Y mi mamá la visita los jueves! |
| Llevas el 12 % de la ruta | Doña Berta | Hoy es jueves. |
| Marcas el hito 1 | Marisol Duarte | Quebrada Honda. El agua va bajita todavía. En veinte minutos no pasa ni una lancha. |
| Llevas el 30 % de la ruta | | *Llega una tormenta de lluvia.* |
|  | Doña Berta | Ahí viene. Cuando se ponga gris, no levantes el pie de golpe: suave, suave. |
|  | Chucho Ibáñez | ¡Se vino el aguacero! ¡Los limpiaparabrisas no dan abasto! |
| Marcas el hito 2 | | *Kilo se vara más adelante.* |
|  | Marisol Duarte | La Ceiba. Dicen que si le das la vuelta en silencio, llegas. Nadie en este rally sabe callarse. |
| Se vara Kilo | Kilo | Eh… amigos… me quedé en Vado Verde. Le entró agua al motor. No le digan a mi mamá. |
|  | Doña Berta | Si le prestas un repuesto, sale. Si no, lo sacan mañana con un tractor. |
| Tienes cerca a Kilo | Kilo | ¡Paraste! O vas a parar, ¿no? Hay una señora con paraguas en la orilla y creo que es mi tía. |
| Ayudaste a Kilo | Kilo | ¡Prendió! ¡Prendió! Tía, no estoy aquí, usted no me ha visto. |
|  | Chucho Ibáñez | ¡El público de la orilla aplaude bajo el agua! ¡Qué momento! |
| Tienes cerca a Óxido | Óxido | Con lluvia no se ve quién empujó a quién. |
| Marcas el hito 3 | Doña Berta | Lo peor ya pasó por encima. Sécate las manos, una primero y la otra después. |
| Llevas el 74 % de la ruta | | *Se abre el cielo.* |
|  | Marisol Duarte | Está abriendo. Y sale vapor de todo: del suelo, de los árboles y de los motores. |
| Marcas el hito 4 | Doña Berta | Los Micos. Si algo te cae en el techo, no es una falla. |
| Carro muy golpeado | Doña Berta | Ese ruido no es la lluvia. Busca un hito. |
| Llegas *(solo si ayudaste a Kilo)* | Kilo | Mi mamá lo vio por televisión. Está furiosa. Dice que te dé las gracias. |
| Llegas *(solo si no ayudaste a Kilo)* | Doña Berta | A Kilo lo sacó la tía, con dos bueyes. Llegó de último y muerto de risa. |

## Etapa 7: La Puna

**Hitos:** Laguna Roja, Los Flamencos, Tola Vieja, El Suspiro, Campo Siete.

**En el campamento (Campo Seis).** Etapa 7 de 14. La mitad del rally, a cuatro mil metros. Lagunas de colores, viento de frente y una tormenta que llega antes que nosotros.

- **Doña Berta**: Siete quedan atrás si mañana llegas. A mitad de rally la gente deja de preguntarse si puede y empieza a preguntarse para qué. Cuando sepas para qué, me cuentas.
- **Kilo** *(solo si ayudaste a Kilo)*: Mi mamá te manda esto. Son humitas. Dice que al que ayuda a su hijo no le falta comida. Y a mí me dijo que si no termino el rally, no vuelva.
- **Kilo** *(solo si no ayudaste a Kilo)*: Mi mamá ya sabe. Me colgó, me volvió a llamar y me dijo que me abrigue.
- **Óxido**: ¿Doce años? Sí. Yo también los cuento. Vete. Mañana no me sigas de cerca.
- **Ruta Marín**: El cuaderno es de un tal Elías. Corría esto cuando no había ni hitos. Le pregunté a tu Berta si le sonaba. Se le cayó la llave de la mano, y a ella no se le cae nada.

**Carrera extra:** La refinería. La gente de la planta corre de noche entre las tuberías. Pagan bien y no preguntan el nombre.

**Presentación**

- **Chucho Ibáñez**: ¡Mitad de camino! Y para celebrar, nos quitaron el aire.
- **Marisol Duarte**: Hay una tormenta entrando por el oeste. El que llegue tarde a Tola Vieja se la come entera.
- **Doña Berta**: No te sorprendas si el carro anda flojo: a él también le falta el aire. Dale tiempo.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Salen con el sol en la espalda y las nubes en la frente! |
|  | Doña Berta | Respira por la nariz. Y no hables: escucha. |
| Llevas el 10 % de la ruta | Marisol Duarte | Óxido y El Tuerto otra vez puerta con puerta. Algún día uno de los dos va a decir la verdad. |
| Marcas el hito 1 | Doña Berta | Laguna Roja. El color es de unos bichitos. El rojo de tu temperatura, en cambio, es tuyo: afloja. |
| Tienes cerca a El Tuerto | El Tuerto | ¡No te metas en medio, compa! Esto es entre él y yo desde hace once años. |
|  | Óxido | Doce. |
| Marcas el hito 2 | Marisol Duarte | Los Flamencos levantaron vuelo todos a la vez. Eso no es por los carros: es por lo que viene. |
| Llevas el 42 % de la ruta | | *Llega una tormenta de nieve.* |
|  | Doña Berta | La tienes encima. Luces, dos manos en el volante, y si no ves el camino, mira la brújula. |
|  | Chucho Ibáñez | ¡Desapareció el paisaje! ¡Granizo de lado y ochenta por hora de viento! |
| Llevas el 52 % de la ruta *(solo si ayudaste a Don Cemento)* | Don Cemento | Soy yo, compadre, el bulto grande de adelante. Métase detrás del camión, que aquí no pega el viento. |
| Llevas el 52 % de la ruta *(solo si no ayudaste a Don Cemento)* | Doña Berta | Don Cemento va por ahí cerca, tapando el viento. No creo que te espere. |
| Marcas el hito 3 | Doña Berta | Tola Vieja. Prendieron las luces de todas las casas para que los vean. Pita al pasar. |
|  | Marisol Duarte | Veintidós habitantes y los veintidós están en la calle, con cobijas. |
| Llevas el 80 % de la ruta | | *Se abre el cielo.* |
|  | Chucho Ibáñez | ¡Se abrió! ¡Y quedó todo blanco! |
| Marcas el hito 4 | Marisol Duarte | El Suspiro, el punto más alto del día. De aquí en adelante, por fin, se respira. |
| Carro muy golpeado | Doña Berta | Con ese carro y ese viento, no. Para en un hito. |
| Llegas | Doña Berta | Siete. Ya estás más cerca del final que de tu casa. |
|  | Chucho Ibáñez | ¡Media vuelta completa! Mañana, señoras y señores, hay un volcán. Y está despierto. |

## Etapa 8: Ceniza

**Hitos:** Boca Vieja, La Lengua, Tizón, Cuello Negro, Campo Ocho.

**En el campamento (Campo Siete).** Etapa 8 de 14. La vuelta a un volcán que no está dormido. Ceniza en el aire, coladas que brillan y el suelo que se mueve cuando quiere.

- **Doña Berta**: Mañana es vuelta completa: si te pierdes, deja el volcán a tu derecha y ya. Elías era mi hermano. Eso es todo lo que vas a oír hoy.
- **El Tuerto**: Los volcanes no me gustan. Huelen a algo que ya olí una vez.
- **Don Cemento** *(solo si ayudaste a Don Cemento)*: ¿Vio que el camión sirve de techo? Cuando quiera, compadre. Le estuve hablando a mi señora de usted. Lo invitó a almorzar. No se puede negar, se lo advierto.
- **Don Cemento** *(solo si no ayudaste a Don Cemento)*: La tormenta de ayer me la comí solito. No importa: el camión ya me conoce el silencio.
- **Las Gemelas**: Hoy manejamos las dos. No preguntes cómo.

**Carrera extra:** Garganta de fuego. En la ladera vieja se corre desde antes de que hubiera carros. El premio son repuestos, y seguir vivo.

**Presentación**

- **Chucho Ibáñez**: ¡Buenas noches a las cuatro de la tarde! El volcán tapó el sol.
- **Marisol Duarte**: Se corre alrededor del cono. Las coladas están duras por encima; por dentro siguen ardiendo.
- **Doña Berta**: Si el suelo tiembla, tú sigue. Lo que cae, cae atrás.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Arrancó la vuelta al volcán! El que se pierda, que mire para arriba. |
|  | Doña Berta | Cierra todo. Esa ceniza raya hasta los pensamientos. |
| Llevas el 13 % de la ruta | | *Tiembla el suelo. Llega una tormenta de ceniza.* |
|  | Doña Berta | ¿Lo sentiste? Yo también. Sigue. |
| Marcas el hito 1 | Marisol Duarte | Boca Vieja. Por ahí salió la última erupción grande. La anterior a esta, quiero decir. |
| Marcas el hito 2 | | *El Tuerto se vara más adelante. Tiembla el suelo.* |
|  | Doña Berta | Esto es La Lengua. Pasa por lo negro. Si algo brilla, no es para tocarlo. |
| Se vara El Tuerto | Chucho Ibáñez | ¡Fuego en el carro del Tuerto! ¡Está parado en Tizón y sale humo del motor! |
|  | Óxido | No. Otra vez no. |
|  | Marisol Duarte | Óxido… Óxido está acelerando hacia allá. Va a parar. |
| Tienes cerca a El Tuerto | El Tuerto | Estoy bien, compa, estoy bien. Se quemaron los cables. ¿Traes un repuesto? |
| Ayudaste a El Tuerto | El Tuerto | Con esto ando. Te debo una, y yo pago, no como otros. |
|  | Óxido | …Gracias por parar. |
| Marcas el hito 3 | El Tuerto | Nunca hubo apuesta, compa. El ojo lo perdí sacándolo a él de un carro en llamas. |
|  | Óxido | Y yo le digo a todos que se lo gané jugando. Es más fácil que dar las gracias. |
|  | Doña Berta | Doce años para decir eso. Los hombres son lentísimos. |
| Llevas el 68 % de la ruta | | *Tiembla el suelo. Llega una tormenta de ceniza.* |
|  | Chucho Ibáñez | ¡Reventó! ¡Reventó el volcán! ¡Miren esa columna! |
|  | Doña Berta | Ahora sí: a fondo. No mires atrás, yo miro por ti. |
| Llevas el 75 % de la ruta | | *Tiembla el suelo.* |
| Marcas el hito 4 | | *Se cierra la niebla.* |
|  | Marisol Duarte | Cuello Negro. Un kilómetro y medio más y quedan fuera del alcance de la ceniza. |
| Carro muy golpeado | Doña Berta | Te sale más humo a ti que al volcán. Hito, rápido. |
| Llegas | Doña Berta | Sacude la ceniza antes de entrar. Y ven, que hoy todos comen en la misma mesa. |
|  | Chucho Ibáñez | ¡Ocho etapas! Y dos señores hablándose después de doce años. ¿Quién necesita novelas? |

## Etapa 9: Los Colores

**Hitos:** Siete Capas, Barro Rojo, La Paleta, El Velo, Campo Nueve.

**En el campamento (Campo Ocho).** Etapa 9 de 14. Cerros pintados a capas y la luz de la mañana. La etapa más linda del rally y la más rápida: hoy todos quieren ganarla.

- **Doña Berta**: Elías y yo empezamos esto con un carro prestado. Él manejaba y yo escuchaba el motor. Hace veinte años salió a la trece de noche. Encontraron el carro. A él, no. Desde entonces esa etapa no se corre.
- **El Tuerto** *(solo si ayudaste a El Tuerto)*: Me prestaste un repuesto en pleno volcán. En mi pueblo por menos te hacen un corrido.
- **El Tuerto** *(solo si no ayudaste a El Tuerto)*: Al final Óxido me remendó los cables. Con las manos temblando, el muy bruto. Quedó bien.
- **Óxido**: Yo era el aprendiz de Elías. Yo le ajusté las luces esa noche. Una se apagó. Por eso empujo. El que se asusta conmigo no llega hasta la trece. ¿Ahora entiendes?
- **Nadia Vela**: Mañana no pienses en los demás. Pensá en la curva que sigue. Es el único consejo que tengo, y es gratis.

**Carrera extra:** Bosque mojado. Una carrera entre pinos, barro y neblina. Corta y resbalosa, como las buenas excusas.

**Presentación**

- **Chucho Ibáñez**: ¡Qué mañana! Parece que alguien dejó caer una caja de colores.
- **Marisol Duarte**: Es una etapa corta y sin trampas. Por eso mismo nadie va a perdonar un error.
- **Doña Berta**: Hoy no hay tormentas, ni fuego, ni nada. Hoy se corre. Disfrútala, que no hay muchas así.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Salieron todos juntos! ¡Los ocho en un pañuelo! |
|  | Nadia Vela | Hoy sin excusas. El que quiera esta etapa me la tiene que quitar. |
| Marcas el hito 1 | Marisol Duarte | Siete Capas. Cada franja son diez millones de años. Y ellos aquí peleando por un segundo. |
| Tienes cerca a Nadia Vela | Nadia Vela | Ahí estás. Ya me estaba aburriendo. |
| Marcas el hito 2 | | *Ganas un repuesto.* |
|  | Doña Berta | Barro Rojo. La señora de la primera casa me mandó un repuesto para ti. Dice que era de su hijo. |
|  | Chucho Ibáñez | ¡Papelitos de colores en la calle! ¡El pueblo entero está de fiesta! |
| Tienes cerca a Kilo | Kilo | ¡Hoy es mi día! ¡Hoy sí es mi día! Perdón. ¡Permiso! |
| Marcas el hito 3 | Marisol Duarte | La Paleta. Sigue el tramo más rápido del día. Aquí se gana o se regala. |
| Llevas el 66 % de la ruta | Don Cemento | Yo voy atrás, mirando los cerros. Alguien tiene que mirarlos. |
| Marcas el hito 4 | Chucho Ibáñez | ¡Último tramo y no hay nada decidido! ¡Me voy a quedar sin voz! |
|  | Doña Berta | Todo lo que tenga el motor. Todo. |
| Carro muy golpeado | Doña Berta | Lindo día para andar en pedazos. Un hito, anda. |
| Llegas *(solo si Kilo llegó)* | Kilo | ¡Mamá! ¡Mamá, prende la tele! ¡Llegué antes que los grandes! |
|  | Doña Berta | Míralo. Yo por ver esa cara hasta habría frenado. ¿No frenaste, verdad? |
| Llegas *(solo si Kilo no llegó)* | Doña Berta | Así se corre. Hoy no te ayudó nadie ni te estorbó nadie. Hoy fuiste tú. |

## Etapa 10: Viento blanco

**Hitos:** Grieta Azul, El Crujido, Diente Blanco, Refugio Cero, Campo Diez.

**En el campamento (Campo Nueve).** Etapa 10 de 14. Un glaciar que cruje y un viento que levanta la nieve hasta que no se ve ni el capó. Cuando llegue, se apaga todo.

- **Doña Berta**: Óxido me contó que te contó. Nunca lo culpé. Él sí, todos los días. Mañana cruzas hielo. Si se apaga todo, acuérdate: el que se detiene se enfría.
- **Kilo** *(solo si Kilo te ganó la nueve)*: ¡Mi mamá enmarcó la foto! ¡Salgo con los ojos cerrados, pero salgo!
- **Kilo** *(solo si Kilo no te ganó la nueve)*: Ayer casi. ¡Casi! Mi mamá dice que casi también se enmarca.
- **Ruta Marín**: Le di el cuaderno a Berta. Lo abrió en la última página y lo cerró. Ahora los organizadores dicen que la trece se corre. ¿Sabes quién firmó la petición? Ella.
- **Nadia Vela** *(solo si ayudaste a Nadia Vela)*: Dicen que mañana se pone feo. Prendé la luz de atrás y mirá la mía.
- **Nadia Vela** *(solo si no ayudaste a Nadia Vela)*: Si mañana se pone blanco, cada uno por la suya. Así es esto, ¿no?

**Presentación**

- **Chucho Ibáñez**: ¡Diez grados bajo cero y ocho motores que no querían prender!
- **Marisol Duarte**: Hay aviso de viento blanco. Si les toca en el hielo, no van a ver nada. Y nada es nada.
- **Doña Berta**: Aprende esto: con viento blanco no se frena en seco ni se gira. Se sigue. Derechito. Aunque dé miedo.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Doña Berta | El hielo azul es viejo y duro. El blanco es de ayer. Tú sabrás en cuál confías. |
|  | Chucho Ibáñez | ¡Arrancaron patinando los ocho! ¡Esto es un ballet de tonelada y media! |
| Llevas el 12 % de la ruta | | *Tiembla el suelo.* |
|  | Doña Berta | Eso que crujió fue el glaciar. Lo hace todos los días. Tú, como si nada. |
| Marcas el hito 1 | Marisol Duarte | Grieta Azul. No tiene fondo conocido, y hoy no es el día para averiguarlo. |
| Llevas el 27 % de la ruta | | *Llega una tormenta de nieve.* |
|  | Doña Berta | Ahí viene. ¿Lo ves? Es una pared. Escúchame bien: derecho y… |
| Marcas el hito 2 | | *Se van la brújula y la carta.* |
|  | Chucho Ibáñez | Perdimos la señal de todos los carros. De todos. |
| Marcas el hito 2 *(solo si ayudaste a Nadia Vela)* | Nadia Vela | Soy yo. Luz roja, adelante tuyo. No la pierdas y no hables. Yo te llevo. |
|  | Nadia Vela | Te dije que iba a estar. |
| Marcas el hito 2 *(solo si no ayudaste a Nadia Vela)* | Kilo | ¿Alguien ve algo? ¿Alguien ve a alguien? …¿Hola? |
| Llevas el 50 % de la ruta | | *Tiembla el suelo.* |
| Marcas el hito 3 | | *Vuelve la señal.* |
|  | Doña Berta | ¡…ahí! ¡Contéstame! ¡Contéstame! …Bueno. Bueno. Ya te veo en la carta. Respira tú, que yo también. |
| Marcas el hito 3 *(solo si quedaste a mano con Nadia Vela)* | Nadia Vela | Listo. Estamos a mano. De acá en adelante te quiero ganar. |
| Llevas el 70 % de la ruta | | *Se abre el cielo.* |
|  | Marisol Duarte | Empieza a verse el sol. Los estoy contando… seis, siete, ocho. Están los ocho. |
| Marcas el hito 4 | Doña Berta | Refugio Cero. Hay una estufa y una olla de sopa. No es para ti: es para el que venga atrás. Sigue. |
| Carro muy golpeado | Doña Berta | El frío parte lo que ya está rajado. Arréglalo en un hito marcado. |
| Llegas | Doña Berta | Ven, siéntate aquí. No, no digas nada. Hoy no. |
|  | Chucho Ibáñez | Diez etapas. Y hoy, por un rato, aquí nadie estaba narrando una carrera. |

## Etapa 11: Bosque rojo

**Hitos:** Lago Quieto, Los Caídos, Puente Viejo, Hoja Seca, Campo Once.

**En el campamento (Campo Diez).** Etapa 11 de 14. Otoño entre lagos. Hojas en el suelo, llovizna y troncos caídos. Don Cemento avisó que hoy corre su última etapa larga.

- **Doña Berta**: Quedan cuatro. Los repuestos que tengas, ya no los estés guardando para después. Esto ya es después.
- **Don Cemento**: Este sí es el último, compadre. Me lo dijeron las rodillas, que no saben mentir. Le voy a regalar el camión a mi nieta. Tiene ocho años. Ya sabe pitar.
- **Óxido**: Berta pidió que se corra la trece. Yo voy a ir adelante. Alguien tiene que llevar las luces.
- **Las Gemelas**: Mañana no discutimos. Lo juramos las dos. Una de las dos está mintiendo.

**Carrera extra:** Última noche. En la ciudad corren de noche y con lluvia, donde nadie los ve. Es la última antes de la trece.

**Presentación**

- **Chucho Ibáñez**: ¡Miren ese bosque! Rojo, naranja, amarillo… y en el medio, un camión de cemento.
- **Marisol Duarte**: Las hojas tapan las piedras y la llovizna las vuelve jabón. Bonito y traicionero.
- **Doña Berta**: Hoy pásale cerca a Don Cemento. No por la carrera. Por él.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Don Cemento sale primero! ¡Setenta años y una bocina que se oye en tres países! |
|  | Don Cemento | Hoy no voy a cuidar el motor, compadres. ¿Para qué lo guardo? |
| Marcas el hito 1 | Marisol Duarte | Lago Quieto. Alguien dejó una silla en la orilla. Debe ser el mejor puesto del rally. |
| Llevas el 25 % de la ruta | | *Llega una tormenta de lluvia.* |
|  | Doña Berta | Llovizna. Con hojas es peor que con barro. Frena antes de lo que crees. |
| Marcas el hito 2 | Doña Berta | Los Caídos. Son árboles, no te pongas serio. Un viento los tumbó a todos el mismo día. |
| Tienes cerca a Don Cemento | Don Cemento | ¡Pase, pase! No, mentira. ¡Alcánceme si puede! |
| Marcas el hito 3 | | *Don Cemento se vara más adelante.* |
| Marcas el hito 3 | Marisol Duarte | Puente Viejo. Lo hicieron para caballos y aguanta camiones. Ya no hacen puentes así. Ni camiones. |
| Se vara Don Cemento | Chucho Ibáñez | Se detuvo Don Cemento. En Hoja Seca. Esta vez no sale humo. |
|  | Don Cemento | Se cansó el camión. Y yo también, un poco. Está bonito aquí. Sigan nomás. |
|  | Doña Berta | Le faltan tres kilómetros para terminar once. Tú verás. |
| Tienes cerca a Don Cemento | Don Cemento | No gaste repuestos en un viejo, compadre… Bueno. Si insiste. |
| Ayudaste a Don Cemento | Don Cemento | ¡Anda! ¡Todavía anda! Vamos juntos, compadre. Los dos hasta la meta. |
|  | Chucho Ibáñez | Yo… denme un segundo. Se me metió una hoja en el ojo. |
| Llevas el 85 % de la ruta | | *Se abre el cielo.* |
| Marcas el hito 4 | Doña Berta | Sale el sol por debajo de las nubes. Falta poquito. No corras por correr. |
| Carro muy golpeado | Doña Berta | Cuidado con los troncos, que ellos no se quitan. Pasa por un hito. |
| Llegas *(solo si llegaste con Don Cemento)* | Don Cemento | Once. Nunca había llegado a la once. Mi señora no me lo va a creer. |
|  | Doña Berta | El campo entero salió a recibir el camión. Mira. |
| Llegas *(solo si no llegaste con Don Cemento)* | Doña Berta | A Don Cemento lo trajeron en grúa, tocando la bocina todo el camino. Venía contento. |

## Etapa 12: Los brazos del mar

**Hitos:** El Mirador, La Angostura, Puerto Calma, Viento Largo, Campo Doce.

**En el campamento (Campo Once).** Etapa 12 de 14. El mar se mete entre las montañas y la niebla sube del agua. A un lado, piedra. Al otro, nada.

- **Doña Berta**: ¿Que por qué pedí que la corran? Porque un camino que nadie usa se lo come la nieve. Y él se queda ahí debajo. Mañana maneja bien. Pasado mañana hablamos de lo otro.
- **Don Cemento** *(solo si llegaste con Don Cemento)*: Usted me regaló la once, compadre. Yo la doce la corro de propina. Tome: es la bocina vieja. No sirve para nada. Suena precioso.
- **Don Cemento** *(solo si no llegaste con Don Cemento)*: El camión prendió esta mañana, solito, como si nada. Terco. Sale al dueño.
- **Nadia Vela**: ¿Sabés qué es lo peor de llegar segunda? Que todos te felicitan.
- **Kilo**: Mi mamá compró pasaje. Viene a la meta. ¡A la última! Así que ya no puedo quedar fuera, ¿me entiendes? No puedo.

**Carrera extra:** Costa brava. Los pescadores corren por la carretera de los acantilados. Es la última de todas: mañana nadie corre por gusto.

**Presentación**

- **Chucho Ibáñez**: ¡Olor a mar otra vez! Doce etapas para volver a verlo.
- **Marisol Duarte**: La niebla sube cuando baja la marea. Va a entrar justo cuando lleguen a La Angostura.
- **Doña Berta**: La general se está cerrando. Hoy miran tu tiempo, y yo miro tus frenos.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Doce! ¡Y la tabla general está para comerse las uñas! |
|  | Nadia Vela | Dos veces segunda, dije. Tres no. |
| Marcas el hito 1 | Doña Berta | El Mirador. No mires. |
| Llevas el 24 % de la ruta | | *Se cierra la niebla.* |
|  | Marisol Duarte | Ahí sube la niebla. En dos minutos no van a distinguir el mar del cielo. |
|  | Doña Berta | Pégate a la montaña. La montaña no se mueve y no te suelta. |
| Tienes cerca a Las Gemelas | Las Gemelas | ¡Derecha! ¡No, izquierda! ¡Que derecha! …Perdón, la radio estaba abierta. |
| Marcas el hito 2 | Marisol Duarte | La Angostura. Agua a los dos lados. En la carta parece un puente. No es un puente. |
| Llevas el 45 % de la ruta | Doña Berta | ¿Oyes esa sirena? Es del puerto. La tocan para los barcos, pero hoy la están tocando para ustedes. |
| Marcas el hito 3 | | *Se cierra la niebla.* |
|  | Chucho Ibáñez | ¡Puerto Calma! ¡Los pescadores colgaron faroles en todas las casas! |
|  | Doña Berta | Un café me tomaría yo ahí. Cuando acabe esto. Sigue. |
| Tienes cerca a Óxido | Óxido | Calma. Hoy no empujo. Mañana te necesito de una pieza. |
| Marcas el hito 4 | | *Se abre el cielo.* |
|  | Marisol Duarte | Viento Largo hace honor al nombre: se llevó la niebla entera. Tres kilómetros a cielo abierto. |
| Carro muy golpeado | Doña Berta | Mañana es la trece. A la trece no se entra así. Arréglalo donde puedas. |
| Llegas | Chucho Ibáñez | Doce. Esta noche no hay música en el campo. |
|  | Doña Berta | Come y acuéstate temprano. Yo voy a revisar tus luces. Dos veces. |

## Etapa 13: La trece

**Hitos:** Estancia Sola, El Cencerro, La curva de Elías, Mojón Veinte, Campo Trece.

**En el campamento (Campo Doce).** Etapa 13 de 14. La que no se corría hace veinte años. De noche, sin transmisión y con lo que alumbren los faros.

- **Doña Berta**: Las luces están bien. Las revisé tres veces. No me mires así. Si en algún momento no me oyes, es que me quedé callada. No que me fui.
- **Óxido**: Me pasé veinte años asustando gente para que nadie volviera a esa curva. Y mañana voy yo. Si me ves parado… bueno. Tú ya sabes qué se hace.
- **Ruta Marín**: El nombre de la última página no es de la etapa. Es de ella. "Berta: por aquí no". Eso dice.
- **El Tuerto**: Yo con un ojo y él con una luz. Entre los dos hacemos un carro completo, compa.

**Presentación**

- **Marisol Duarte**: Esta noche no hay cabina. Doña Berta pidió silencio y se lo vamos a dar.
- **Chucho Ibáñez**: Yo solo quiero decir… buen viaje. A todos.
- **Doña Berta**: El cuaderno dice cinco hitos. En el tercero hay una curva que no está señalada. Es esa. Ve despacio ahí.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Doña Berta | Vamos. Yo voy contigo. |
| Llevas el 8 % de la ruta | Óxido | Aquí Óxido, adelante. Luces arriba. Que se vean. |
|  | Las Gemelas | Aquí las dos. |
|  | Kilo | Aquí Kilo. |
|  | Don Cemento | Aquí el camión, compadres. Cerrando la fila. |
| Marcas el hito 1 | Doña Berta | Estancia Sola. Ahí desayunamos esa vez. Café y pan duro. Él dijo que era el mejor pan de su vida. |
| Llevas el 30 % de la ruta | | *Se van la brújula y la carta.* |
|  | Ruta Marín | Hasta aquí llega mi carta. Desde aquí el cuaderno no tiene dibujos. |
|  | Doña Berta | Sigue las luces de adelante. O el humo. O lo que tengas adentro. |
| Marcas el hito 2 | | *Óxido se vara más adelante.* |
|  | Doña Berta | El Cencerro. Había una oveja con campana. Nos hizo reír una hora entera. |
| Llevas el 42 % de la ruta | | *Llega una tormenta de nieve.* |
| Se vara Óxido | Óxido | Llegué. Es aquí. Me quedé sin luces, igual que él. No voy a poder seguir así. |
|  | Doña Berta | … |
|  | Doña Berta | Si alguien le presta un repuesto, esta vez sí llegan todos. |
| Tienes cerca a Óxido | Óxido | Traje un farol. Se lo voy a dejar encendido. ¿Me ayudas con las luces? |
| Ayudaste a Óxido | Óxido | Prendieron. Prendieron las dos. |
|  | Doña Berta | Gracias. A los dos. Ahora sáquenlo de ahí. Sáquenlo a él también. |
| Marcas el hito 3 | Doña Berta | Buenas noches, Elías. |
| Llevas el 68 % de la ruta | | *Se abre el cielo. Vuelve la señal.* |
|  | Ruta Marín | He dibujado lo que faltaba. La trece ya tiene mapa. |
|  | Nadia Vela | Miren para arriba. Todos. Un segundo. |
| Marcas el hito 4 | Doña Berta | Mojón Veinte. Lo que sigue él no lo alcanzó a ver. Cuéntamelo tú. |
| Carro muy golpeado | Doña Berta | No. En esta no. Para en un hito y arréglalo. Por favor. |
| Llegas *(solo si prendiste el farol de Elías)* | Doña Berta | Trece. Completa. Con luces. Deja que te abrace alguien, aunque sea yo. |
| Llegas *(solo si no prendiste el farol de Elías)* | Doña Berta | Trece. A Óxido lo sacó El Tuerto, empujándolo con el parachoques. Llegaron de últimos y a la par. |

## Etapa 14: Donde se acaba la tierra

**Hitos:** La Tranquera, El Ventarrón, Pasto Largo, San Fin, La última playa.

**En el campamento (Campo Trece).** Etapa 14 de 14. Amanece. Pasto largo, un pueblo que se llama San Fin y, detrás, la última playa. No hay más tierra después.

- **Doña Berta** *(solo si prendiste el farol de Elías)*: Anoche, por primera vez en veinte años, dormí de corrido. Termina esto. Y después me invitas ese café en Puerto Calma.
- **Doña Berta** *(solo si no prendiste el farol de Elías)*: Fue como volver a una casa vacía. Pero volvimos. Gracias por manejar. Hoy termina. No guardes nada.
- **Nadia Vela** *(solo si vas primero en la tabla)*: Vas primero. Te lo digo mirándote a los ojos: hoy te voy a ir a buscar.
- **Nadia Vela** *(solo si no vas primero en la tabla)*: Hoy hay que salir a ganar. Los dos. Que decida la playa.
- **Kilo**: Mi mamá ya está en San Fin. Llevó un letrero. No sé qué dice. Me da miedo.
- **Óxido** *(solo si ayudaste a Óxido)*: No te voy a empujar más. A los demás, sí. Un poquito. Por costumbre.
- **Óxido** *(solo si no ayudaste a Óxido)*: El Tuerto me sacó de ahí a empujones. Me lo va a cobrar toda la vida. Qué bueno.
- **Don Cemento**: Le dije a mi señora que este era el último. Me dijo: "¿Y si hacemos uno los dos?". Cuarenta años casados y todavía me asusta.

**Presentación**

- **Chucho Ibáñez**: ¡Última etapa! ¡Catorce! ¡Yo tampoco puedo creer que estemos todos aquí!
- **Marisol Duarte**: La general se decide hoy, sobre arena y frente al mar. Igual que empezó.
- **Doña Berta**: Ya te enseñé todo lo que sé. Hoy yo solo cuento.

**En carrera**

| Cuándo | Quién | Qué dice o qué pasa |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Arrancó el último día del DAKART! ¡Ocho salieron y ocho siguen! |
|  | Doña Berta | Uno. |
| Al salir | Doña Berta | Perdón. Estoy contando los que quedan. Quedan cinco hitos. Dale. |
| Marcas el hito 1 | Doña Berta | Uno. |
|  | Marisol Duarte | La Tranquera quedó abierta. Alguien se levantó temprano a abrirla. |
| Tienes cerca a Nadia Vela *(solo si ayudaste a Nadia Vela)* | Nadia Vela | Si hay alguien a quien no me molestaría verle la espalda, sos vos. Pero hoy no. |
| Tienes cerca a Nadia Vela *(solo si no ayudaste a Nadia Vela)* | Nadia Vela | Nadie frenó por mí en El Filo. Hoy no voy a frenar yo. |
| Llevas el 26 % de la ruta | | *Llega una tormenta de polvo.* |
|  | Chucho Ibáñez | ¡El viento en El Ventarrón acuesta el pasto y tuerce los árboles! |
| Marcas el hito 2 | Doña Berta | Dos. |
|  | Don Cemento | Voy a pitar hasta la meta, compadres. Vayan acostumbrándose. |
| Llevas el 50 % de la ruta | | *Se abre el cielo.* |
|  | Las Gemelas | Hoy manejo yo. |
|  | Las Gemelas | Hoy manejo YO. |
| Marcas el hito 3 | Doña Berta | Tres. Ya huele a mar. |
|  | El Tuerto | ¡Ey, Óxido! ¡El último invita la cena! |
|  | Óxido | Trato. Y sin apuestas de ojos. |
| Marcas el hito 4 | Doña Berta | Cuatro. |
|  | Kilo | ¡Ahí está mi mamá! ¡En la calle! ¡La del letrero! ¡Mamáaa! |
|  | Chucho Ibáñez | ¡San Fin! ¡Se acaba el pueblo, se acaba la tierra, queda la playa! |
| Llevas el 93 % de la ruta | Doña Berta | Mira eso. Mira el mar. Todo lo que tengas, ahora. |
| Carro muy golpeado | Doña Berta | Falta muy poco para quedarnos aquí. Un hito. Rápido. |
| Llegas | Doña Berta | Cinco. |
|  | Chucho Ibáñez | ¡TERMINÓ EL DAKART! ¡CATORCE ETAPAS! ¡Señoras y señores, qué viaje! |
|  | Doña Berta | Apaga el motor. Escucha. …Ya no hay que ir a ningún lado. |

## La última playa, después de la etapa 14

- **Doña Berta** *(solo si vas primero en la tabla)*: Treinta años arreglando carros y nunca había visto a nadie ganar esto con uno que arreglé yo. No voy a llorar. Es la sal. Dame acá esas llaves.
- **Doña Berta** *(solo si no vas primero en la tabla)*: Llegaste. ¿Sabes cuántos han llegado, de todos los que han salido? Yo sí: los tengo contados. El otro año ganamos. O no. Pero salimos.
- **Nadia Vela** *(solo si vas primero en la tabla)*: Segunda otra vez, o tercera, qué sé yo. ¿Sabés qué? Esta vez no me molesta. Pero el año que viene entreno.
- **Nadia Vela** *(solo si no vas primero en la tabla)*: Vení, sentate. La arena está tibia. Hoy no hay que ganarle a nadie más.
- **Don Cemento**: La bocina se quedó pegada. Lleva una hora sonando. Nadie se ha quejado, compadre.
- **Kilo**: El letrero decía "Estoy orgullosa y castigado". Lo voy a poner en el techo del carro.
- **Óxido** *(solo si prendiste el farol de Elías)*: Desde la carretera todavía se ve el farol. Pasé a mirar. Alguien le puso flores. Hay que ser muy cursi. …Fui yo.
- **El Tuerto**: Perdí la cena, compa. Me tocó invitarlos a los ocho. Óxido pidió dos postres, el muy desgraciado.
- **Las Gemelas**: El año que viene corremos en dos carros. Así por fin sabemos cuál es la mejor. Ya sabemos cuál. Pero así lo sabe ella.
- **Ruta Marín**: El cuaderno quedó completo. En la última página puse los ocho nombres. Y el de él, el primero.
