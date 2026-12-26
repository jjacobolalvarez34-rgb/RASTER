# DAKART — el rally: guion y reglas

**Estado:** tres etapas de catorce, desde el 2026-12-26. Los textos están **por aprobar** por el dueño: hoy se leen en pantalla. Cuando los apruebe se graban las voces.

## Cómo funciona
- **Un rally de 14 etapas** contra los mismos siete rivales, con un solo carro. Cada etapa es su propio mundo de ocho kilómetros.
- **El carro no se arregla solo.** Los golpes, el motor y la dirección pasan de una etapa a la siguiente.
- **Repuestos.** Se empieza con tres y caben nueve. Llegar primero da 4; segundo o tercero, 3; los demás, 2. Sirven para reparar en el campamento, para el taller de un hito y para ayudar a un rival varado.
- **Sin repuestos, un hito igual ayuda:** llenan el tanque y dejan el carro andando, sin arreglarlo del todo.
- **Tabla general:** suma los tiempos de todas las etapas. A quien no llega se le suman 15 minutos y sigue en el rally. Si no llega el jugador, repite la etapa.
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
- **Etapa 1:** Nadia adelante. Óxido llega por detrás y molesta. En San Brandón, Las Gemelas aflojan y se dejan alcanzar.
- **Etapa 2:** Don Cemento sale fuerte y se vara en La Cornisa. Parar a su lado cuatro segundos le presta un repuesto.
- **Etapa 3:** si lo ayudaste, abre el camino y devuelve el repuesto. Óxido y El Tuerto pelean entre ellos. En El Filo se vara Nadia, que va adelante.

## Para agregar una mecánica
Todo el guion es dato, en `packages/games/derrape/rally.ts`.
- Otra etapa: un elemento más en `STAGES` y su tierra en `RALLY_LANDS` (`lands.ts`).
- Algo nuevo que pueda pasar: una condición más en `When` o una acción más en `Act` (`tale.ts`).
- Algo que deba recordarse: una marca en `flags`. Se guarda sola con el rally y puede cambiar frases, conversaciones y conductas.
- Lo que se lleva entre etapas y el campamento: `career.ts` y `rally-camp.ts`.

## Etapa 1: Noche de sal

**Hitos:** La Salmuera, Ojo Ciego, San Brandón, Piedra Faro, Campo Uno.

**En el campamento (La Largada).** Etapa 1 de 14. Salen ocho carros, de noche y desde el mar. La ruta cruza San Brandón por la calle principal: no hay cómo rodearlo.

- **Doña Berta**: Treinta años arreglando carros y nunca he visto ganar un rally en la primera etapa. Perderlo, sí. Muchas veces. Llevas tres repuestos. Cada arreglo en un hito gasta uno. Lo que no arregles hoy sale contigo mañana.
- **Kilo**: Primera vez que corro uno de estos. Mi mamá cree que estoy en Lima, trabajando. Si me ves parado, pita. Aunque sea para saludar.
- **Nadia Vela**: Lo corrí dos veces y dos veces terminé segunda. No me hables antes de largar, ¿dale?

**En carrera**

| Cuándo | Quién | Qué dice |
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

**En carrera**

| Cuándo | Quién | Qué dice |
|---|---|---|
| Al salir | Chucho Ibáñez | Buenos días desde el páramo. ¡Segunda etapa, y el termómetro no quiere trabajar! |
|  | Marisol Duarte | Hoy no gana el que más corre. Gana el que no se resbala. |
| Llevas el 10 % de la ruta | Doña Berta | Don Cemento salió adelante, y con ese camión. Algo le está exigiendo al motor. |
| Marcas el hito 1 | Doña Berta | Las Señoras son esos frailejones. Los más viejos ya estaban ahí antes que mi abuela. No me tumbes ninguno. |
| Marcas el hito 2 | Marisol Duarte | Desde Laguna Sorda empieza el hielo. Volante quieto y freno con cariño. |
| Tienes cerca a Ruta Marín | Ruta Marín | ¿Tú también vienes por la cornisa? Pues cabe uno. Lo siento. |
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

**En carrera**

| Cuándo | Quién | Qué dice |
|---|---|---|
| Al salir | Chucho Ibáñez | ¡Tercera etapa! Con el sol de frente y el mar allá abajo, donde todavía no se ve. |
|  | Doña Berta | Hoy hay polvo. Si no ves al de adelante, está más cerca de lo que crees. |
| Llevas el 6 % de la ruta *(solo si ayudaste a Don Cemento)* | Don Cemento | Pégate atrás mío, compadre. Yo abro el camino hasta la oficina. |
| Llevas el 6 % de la ruta *(solo si no ayudaste a Don Cemento)* | Doña Berta | Don Cemento salió sin saludar. El desierto es grande, pero la memoria es más. |
| Marcas el hito 1 | Marisol Duarte | Los rieles son del tren del salitre. Ya no pasa el tren, pero los durmientes siguen rompiendo llantas. |
| Marcas el hito 2 *(solo si ayudaste a Don Cemento)* | Don Cemento | Te dejé un repuesto en la entrada del pueblo. Con esto quedamos a mano. |
|  | Doña Berta | Lo tengo. Un repuesto más. |
| Marcas el hito 2 | Doña Berta | Oficina Muda. Vivieron cuatro mil personas y un día no volvió a sonar la sirena. |
|  | Chucho Ibáñez | Pasan los motores por la calle del pueblo vacío. Bajemos un segundo la voz. |
| Llevas el 50 % de la ruta | Marisol Duarte | Óxido y El Tuerto vienen a los golpes. Al que quede en la mitad le va a tocar pagar. |
| Tienes cerca a El Tuerto | El Tuerto | ¡Quítate, que con este no es contigo! |
| Marcas el hito 3 | Doña Berta | Esas crucecitas del camino son animitas. La gente les deja agua. Pasa derecho y con respeto. |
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

## Campo Tres, después de la etapa 3

Terminaste las tres primeras etapas. La cuarta todavía se está trazando: tu carro, tus repuestos y la tabla quedan guardados para cuando salga.

- **Doña Berta**: Tres de catorce. Descansa. Lo que viene no está en los mapas que me dieron.
- **Nadia Vela** *(solo si ayudaste a Nadia Vela)*: No duermo bien cuando le debo algo a alguien. Vas a dormir vos por los dos. Cuando me necesites, no llames por la radio. Yo voy a estar.
- **Nadia Vela** *(solo si no ayudaste a Nadia Vela)*: En El Filo se me apagó el motor y nadie paró. Bien hecho. Yo habría hecho lo mismo. Eso es lo que me preocupa.
- **Óxido**: Tres etapas y sigues aquí. Empiezas a caerme mal.

**Carrera extra:** Garganta roja. En el cañón corren contra la crecida. Si sales entero, te llevas repuestos para lo que viene.
