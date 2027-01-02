// DAKART: el guion de la transmisión en vivo (docs/juegos/DAKART-VOCES.md). Se escribe por conversaciones: lo que relata Chucho,
// lo que le contesta Marisol a eso mismo y, a veces, con qué remata él. Lo que Chucho grabó primero vive en narrator.ts.
// Si se cambia una frase hay que volver a grabarla: sin grabación sale solo escrita.

/** Una conversación. Lo que contesta Marisol va con esa frase y con ninguna otra. */
export type Say = readonly [chucho: string, marisol: string, remate?: string];

export const LIVE: Record<string, readonly Say[]> = {
  // ---- Antes y en la salida ----
  abre: [
    ['¡Buenas, buenas! Esto es DAKART, y aquí nadie vino a pasear.', 'Yo sí vine a pasear. Me sentaron al lado suyo.', '¡Y qué suerte la suya!'],
    ['¡Se prendió esto! Motores calientes y nervios de punta.', 'Los nervios son suyos, Chucho. Ellos están tranquilos.'],
    ['¡Llegó la hora, señores! Agarren algo, que arrancamos.', 'Respire, Chucho. Respire.'],
    ['¡Muy buenas! Estamos en vivo, y ya rugen los motores en la línea de salida.', 'Buenas a todos. Y rugen parejo, que es buena señal.'],
    ['¡Bienvenidos a DAKART! Esta tierra no perdona, y hoy la van a conocer.', 'Perdona poco. Pero avisa.'],
    ['¡Arranca la transmisión! Todos en fila, todos mirando al horizonte.', 'Yo estoy mirando el piso. Ahí está la carrera.'],
  ],
  solo: [
    ['Un carro, un reloj y mucha tierra. ¡Eso también es carrera!', 'Más difícil todavía: no hay a quién echarle la culpa.'],
    ['Hoy no hay rivales: hay reloj. ¡Y el reloj no perdona!', 'Más difícil todavía: no hay a quién echarle la culpa.'],
  ],
  entra: [
    ['¡Estamos en vivo, y esta carrera está que arde!', 'Llegaron justo. Ahora es cuando se decide.'],
    ['¡Seguimos en carrera! Y esto todavía no tiene dueño.', 'Dueño no, pero pretendientes hay varios.', '¡Y ninguno trae flores!'],
  ],
  previa: [
    ['¡Ya casi, ya casi! ¡No me aguanto!', 'Respire, Chucho. Respire.'],
    ['¡Silencio, que rugen!', 'El único que no hace silencio es usted.'],
  ],
  salen: [
    ['¡Y arrancan! ¡Se fueron, se fueron!', '¡Y se fueron bien! Todos derechos.'],
    ['¡Allá van! ¡Qué salida tan apretada!', 'Demasiado apretada. Alguien tiene que ceder.'],
    ['¡Pie al fondo y que Dios reparta suerte!', 'Suerte y frenos, Chucho. Más que todo frenos.'],
  ],
  nosale: [
    ['¡Se quedó, se quedó! ¡Que alguien le avise, por Dios!', 'Con ese grito ya le avisó usted.'],
    ['¡Hay un carro sembrado en la salida!', 'O se apagó, o está pensando.'],
    ['Todos se fueron, y ese carro sigue en la salida.', 'O se apagó, o está pensando.'],
    ['¡Arranque, arranque, que la carrera es para allá!', 'Con ese grito ya le avisó usted.'],
  ],
  // ---- La pelea por el puesto ----
  pasa: [
    ['¡Lo pasó como a un poste!', 'Es que lo dejó parado. Frenó mucho más tarde.'],
    ['¡Por dentro, por dentro! ¡Y pasó!', 'Por dentro se pasa una vez. La segunda ya lo esperan.'],
    ['¡Se metió donde no cabía!', 'Cabía, Chucho. Con dos dedos de sobra, pero cabía.', '¡Pues yo cerré los ojos!'],
    ['¡Le robó el puesto y ni las gracias!', 'Es que lo dejó parado. Frenó mucho más tarde.'],
    ['¡Adelantó! ¡Qué maniobra!', 'Y la venía preparando hace rato. ¿La vio?', '¡La vi, la vi! Bueno, casi.'],
    ['¡Pasa por un lado y no pide permiso!', 'Aquí el que pide permiso llega de último.'],
    ['¡Pasó, pasó, pasó!', 'Ya entendimos, Chucho. Pasó.'],
    ['¡Gana un puesto! ¡Y va por más!', 'Con ese ritmo, no me extrañaría.'],
  ],
  lider: [
    ['¡Hay jefe nuevo en la carretera!', 'Llegar ahí es una cosa. Quedarse es otra.'],
    ['¡Se cayó el líder! ¡Digo, se cayó del primer puesto!', 'Aclare a tiempo, que asusta a la familia.', '¡Perdón, señora! ¡Está bien!'],
    ['¡Tenemos líder nuevo!', 'Y ahora le toca abrir camino. Eso cansa.'],
    ['¡Cambia la punta! ¡Qué carrera, señores!', 'Y ahora le toca abrir camino. Eso cansa.'],
    ['¡Pasa y se va de primero!', 'Llegar ahí es una cosa. Quedarse es otra.'],
  ],
  pegado: [
    ['¡No cabe ni una hoja de papel entre esos dos!', 'El de atrás va a ciegas, con todo ese polvo.'],
    ['¡Se están contando los tornillos!', 'Y el de adelante ya frena mal. Lo pusieron nervioso.'],
    ['¡Ahí, ahí! Buscando por dónde pasar.', 'Yo esperaría. Ahí no hay por dónde.'],
    ['¡Qué pelea! ¡Rueda con rueda!', 'Y ninguno afloja. Así me gusta.'],
    ['Se le pega, y no lo suelta.', 'Y el de adelante ya frena mal. Lo pusieron nervioso.'],
  ],
  recorta: [
    ['¡Viene, viene, viene! ¡Ojo atrás!', 'Viene más rápido en las curvas. Fíjese.'],
    ['¡Se lo está comiendo a pedacitos!', 'Pues que mastique, porque falta poco.', '¡Ay, Marisol, me dio hambre!'],
    ['¡Le está recortando! ¡Cada vez más cerca!', 'Viene más rápido en las curvas. Fíjese.'],
    ['¡Ojo, que se le viene encima!', 'Ya lo vio en el espejo. Se le nota.'],
    ['Ya lo ve, ya lo huele, ya casi lo tiene.', 'Casi no cuenta, Chucho. Hay que pasarlo.'],
  ],
  escapa: [
    ['¡Adiós, que te vaya bonito!', 'No lo despida tan rápido. Falta terreno.'],
    ['¡Eso ya es otra carrera!', 'Todavía hay tiempo. Pero cada vez menos.'],
    ['Se le va, se le va. Está perdiendo terreno.', 'Todavía hay tiempo. Pero cada vez menos.'],
    ['Le toca remar desde atrás.', 'Rema bien, eso sí. No lo descarte.'],
  ],
  punta0: [
    ['¡Primer puesto prestado, señores! ¡Se lo están cobrando!', 'Por eso mira más el espejo que la ruta. Mala señal.'],
    ['Manda, pero le respiran en la nuca.', 'Por eso mira más el espejo que la ruta. Mala señal.'],
    ['Va adelante, pero no puede ni parpadear.', 'Usted tampoco parpadea desde que arrancaron.', '¡Es la emoción!'],
  ],
  punta1: [
    ['¡Va de paseo! ¡Le falta sacar el codo por la ventana!', 'Que no lo saque. Por ahí pasa cada piedra.'],
    ['Sigue en la punta y no mira para atrás.', 'No le hace falta. Atrás no hay nadie cerca.'],
    ['Manda, y con ventaja. ¡Qué ritmo!', 'Si no se equivoca, no lo alcanzan.'],
    ['Se escapa, se escapa en la punta.', 'Si no se equivoca, no lo alcanzan.'],
  ],
  lejos: [
    ['Solo con su alma y su motor.', 'Lo difícil ahora es no dormirse.'],
    ['Ahí va, conversando con el paisaje.', 'Lo difícil ahora es no dormirse.'],
    ['Nadie cerca, pero no afloja el paso.', 'Bien hecho. Ese ritmo parece lento y no lo es.'],
    ['Paciencia, que esta carrera es larga.', '¿Usted hablando de paciencia, Chucho?', '¡Yo la recomiendo, no la uso!'],
  ],
  ultimo: [
    ['¡El último también corre, señores!', 'Y tiene algo a favor: de atrás se ve todo.'],
    ['Va cerrando el desfile, pero con dignidad.', 'Y tiene algo a favor: de atrás se ve todo.'],
  ],
  // ---- Lo que le pasa a un carro ----
  roza: [
    ['¡Uy! ¡Le quitó la pintura!', 'Eso se arregla con martillo.'],
    ['¡Un besito contra la piedra!', 'Cariñosa, la piedra.'],
    ['¡Casi, casi, casi!', 'La dirección quedó bien. Que siga.'],
  ],
  golpe: [
    ['¡Ay, mamita, qué porrazo!', '¡Uy! Ese dolió hasta acá. Vamos a ver si todavía va derecho.'],
    ['¡Se lo tragó la piedra!', 'Entró pasado. El terreno avisó.'],
    ['¡Eso se oyó hasta en la cabina!', 'Y usted gritó más duro que el golpe.'],
    ['¡Uy, qué golpe!', '¡Uy! Ese dolió hasta acá. Vamos a ver si todavía va derecho.'],
    ['¡Se fue contra todo!', 'Entró pasado. El terreno avisó.'],
    ['¡Durísimo! ¡Eso tuvo que doler!', '¡Uy! Ese dolió hasta acá. Vamos a ver si todavía va derecho.'],
    ['¡Accidente, accidente!', 'Tranquilo, Chucho, tranquilo. Se mueve.'],
    ['¡Cuidado! ¡Eso sonó feo!', 'Sonó a lata. Si suena a motor, ahí sí me preocupo.'],
    ['¡No, no, no! ¡Se estrelló!', 'Tranquilo, Chucho, tranquilo. Se mueve.'],
  ],
  mal: [
    ['¡Va soltando piezas como migas de pan!', 'Al menos sabrá cómo volver.'],
    ['¡Ese carro ya no corre, sufre!', 'Que llegue al taller. Es lo único que importa ahora.'],
  ],
  pincha: [
    ['¡Se reventó una llanta! ¡Va en tres patas!', 'La venía castigando desde hace rato.'],
    ['¡Pum! ¡Y no fue un cohete!', 'La venía castigando desde hace rato.'],
  ],
  fuera: [
    ['¡No, no, no! ¡Hasta aquí llegó!', 'Qué lástima. Venía corriendo bien.'],
    ['¡Se apagó ese motor y se apagó esa ilusión!', 'El carro se cambia. Lo importante es que sale caminando.'],
    ['¡Se acabó la carrera! El carro no da más.', 'El carro se cambia. Lo importante es que sale caminando.'],
    ['¡Queda fuera! Qué lástima, señores.', 'Qué lástima. Venía corriendo bien.'],
  ],
  vuelve: [
    ['¡Volvió, volvió! ¡Ese no se rinde!', 'Perdió segundos, no la carrera.'],
    ['¡De regreso al baile!', 'Perdió segundos, no la carrera.'],
  ],
  quieto: [
    ['¡Pero qué hace ahí parado! ¡Que esto es una carrera!', 'Puede estar mirando la carta. O arrepintiéndose.'],
    ['Ese carro echó raíces.', 'Riéguelo, a ver si florece.'],
    ['¿Y qué pasa ahí? Ese carro no se mueve.', 'Si no arranca en diez segundos, hay problema.'],
    ['Se quedó en plena ruta.', 'Si no arranca en diez segundos, hay problema.'],
  ],
  gasolina: [
    ['¡Se seca, se seca ese tanque!', 'Que suelte el pie ya. Rodando también se llega.'],
  ],
  taller: [
    ['¡Al taller! ¡Corran, muchachos, corran!', 'Miren esas manos. Esa gente también compite.'],
  ],
  nuevo: [
    ['¡Sale como de vitrina!', 'De vitrina no, pero quedó derecho.'],
  ],
  salto: [
    ['¡Pidan pista, que va a aterrizar!', '¡Y aterrizó! Con las cuatro.'],
    ['¡Ese carro tiene alas!', 'Alas no. Suspensión, y de la buena.'],
    ['¡Los pájaros lo saludaron!', 'Y él ni contestó. Muy ocupado.'],
    ['¡Vuela, vuela, vuela!', '¡Y aterrizó! Con las cuatro.'],
    ['¡Miren ese salto!', 'Bonito. La suspensión no opina lo mismo.'],
    ['¡Se elevó! ¡Y aterriza de milagro!', 'Milagro no, Chucho. Manos.'],
    ['¡Por los aires, señores!', '¡Y aterrizó! Con las cuatro.'],
  ],
  derrape: [
    ['¡De lado, de ladito! ¡Qué belleza!', 'Eso se ve fácil. No lo es.'],
    ['¡Está pintando la curva!', 'Y gastando llanta. Pero sale con velocidad.'],
  ],
  rapido: [
    ['¡Va que se las pela!', 'A esa velocidad, una piedra chica es una pared.'],
    ['¡Agárrense, que ese no frena!', 'Frena, Chucho. Pero al final.'],
    ['¡A fondo! ¡No quita el pie!', 'Frena, Chucho. Pero al final.'],
    ['¡Qué velocidad, por favor!', 'A esa velocidad, una piedra chica es una pared.'],
    ['¡Eso ya no es un carro, es un cohete!', 'Un cohete con barro, en todo caso.'],
  ],
  peligro: [
    ['¡Por un pelo! ¡Por un pelito!', 'Lo vio antes que nosotros. Eso son reflejos.'],
    ['¡Casi lo aplasta! ¡Casi!', 'Yo no habría pasado por ahí. Ni loca.'],
  ],
  agua: [
    ['¡Al agua, patos!', 'Despacio. Si levanta ola, se apaga.'],
    ['¡Se fue de baño ese carro!', 'Falta que le hacía. Ojo, que ahora no frena.'],
  ],
  lava: [
    ['¡Eso es lava! ¡Lava de verdad!', '¡Que salga ya! La llanta aguanta dos segundos.'],
  ],
  // ---- El cielo y la tierra ----
  llueve: [
    ['¡Se vino el agua! ¡Se cayó el cielo!', 'Cambió la carrera. El que iba cómodo ya no va cómodo.'],
    ['¡Aguacero, señores! ¡Esto se puso bueno!', 'Bueno para usted, que está bajo techo.', '¡Y con cafecito!'],
  ],
  lluvia: [
    ['¡No se ve ni la punta del capó!', 'Que sigan las luces del de adelante. Si es que hay alguien.'],
  ],
  niebla: [
    ['¿Dónde están? ¡Yo oigo motores, pero no veo carros!', 'Ellos tampoco ven nada. Corren de memoria.'],
  ],
  viento: [
    ['¡Arena por todas partes! ¡Hasta en el micrófono!', 'Cierre la boca un momento y no le entra.'],
  ],
  escampa: [
    ['¡Se abrió el cielo! ¡Ahora sí los veo!', 'Usted los ve, pero el piso sigue mojado.'],
  ],
  desierto: [
    ['Eso es harina, señores. ¡Harina caliente!', 'Y en la harina no se frena: se suelta el pie.'],
    ['¡Arena, arena y más arena! ¿Quién se llevó el mar?', 'Aquí hubo mar, Chucho. Hace mucho.', '¡Llegué tarde a la playa!'],
  ],
  selva: [
    ['¡Barro hasta las orejas!', 'Y debajo del barro, piedras. Siempre hay piedras.'],
    ['¡Esto huele a monte, señores!', 'Huele a mojado. Aquí el piso no se seca nunca.'],
  ],
  nieve: [
    ['¡Qué frío, y ellos sudando!', 'En el hielo gana la mano más suave.'],
    ['¡Aquí hasta el chocolate se congela!', '¿Trajo chocolate y no me dijo?', '¡Es que solo hay para uno!'],
  ],
  costa: [
    ['¡Qué playa! ¡Y nadie trajo toalla!', 'Con ese viento, la toalla ya iría en la otra curva.'],
    ['¡Aire de mar y olor a gasolina!', 'Con esa vista cualquiera se distrae. Mejor no.'],
  ],
  ciudad: [
    ['¡Por aquí me sé todos los atajos!', 'Seguro. Por eso llega tarde todos los días.'],
    ['¡La ciudad no duerme, y con este ruido menos!', 'Los vecinos nos van a mandar la cuenta.'],
  ],
  sal: [
    ['¡Blanco para allá y blanco para acá!', 'Sin referencias, uno cree que va lento. Y no va lento.'],
    ['¡Alcanza para salar todas las papas del mundo!', 'Usted siempre pensando en comida.', '¡Alguien tiene que hacerlo!'],
  ],
  volcan: [
    ['¡La montaña está viva, señores! ¡Y está de mal genio!', 'No le grite, entonces.'],
    ['¡Qué calor! ¡Se me derrite el bigote!', 'Déjelo así, que le queda mejor.', '¡Oiga, respete el bigote!'],
  ],
  canon: [
    ['¡Qué paredes! ¡Ahí grita uno y le contestan tres!', 'No les dé ideas a los tres.'],
    ['¡Entre piedra y piedra, y sin frenar!', 'Y con sombra. No se ve lo que sigue.'],
  ],
  // ---- Hitos y final ----
  hito: [
    ['¡Uno más y a seguir!', 'Buena línea. No perdió ni un metro.'],
    ['¡Tocó y se fue!', 'Buena línea. No perdió ni un metro.'],
    ['¡Marca el hito y sigue de largo!', 'Buena línea. No perdió ni un metro.'],
    ['¡Otro hito para la bolsa!', 'Va juntando de a uno, sin afán.'],
  ],
  hito1: [
    ['¡Le falta uno solo!', 'El último siempre es el más largo.'],
  ],
  hito0: [
    ['¡Último hito! ¡Ahora, a la meta!', 'Que no mire la meta. Que mire el piso.'],
  ],
  perdido: [
    ['¿Para dónde va ese carro? ¡Es para el otro lado!', 'Leyó la carta al revés. Le pasa a cualquiera.', '¡A mí me pasa caminando!'],
  ],
  mitad: [
    ['¡Vamos por la mitad, y yo ya no tengo voz!', 'Eso dijo la carrera pasada, y mírelo.'],
  ],
  final: [
    ['¡Se huele la meta! ¡Se huele!', 'Aquí se han perdido muchas carreras ganadas.'],
    ['¡Falta nada! ¡Falta un suspiro!', 'Pues no suspire todavía.'],
  ],
  juntos: [
    ['¡Van juntos! ¡Van juntos! ¡No respiro!', '¡Qué final! Me paré de la silla.'],
    ['¡Por una trompa! ¡Por media trompa!', '¡Qué final! Me paré de la silla.'],
  ],
  gana: [
    ['¡Ganó! ¡Que suenen esas bocinas!', '¡Qué carrera, sí! Cabeza, mano y carro.'],
    ['¡Se lleva la gloria y se lleva el polvo!', 'El polvo se lava. Lo otro queda.'],
    ['¡Bandera a cuadros! ¡Ganó, ganó, ganó! ¡Qué carrera!', '¡Qué carrera, sí! Cabeza, mano y carro.'],
    ['¡Y cruza la meta en primer lugar! ¡Increíble!', 'Increíble no: trabajado. Felicitaciones.'],
  ],
  llega: [
    ['¡Llegó! ¡Aplausos, que también es una hazaña!', 'Llegar entero ya es un buen resultado.'],
    ['¡Entra a la meta entre la polvareda!', 'Llegar entero ya es un buen resultado.'],
    ['¡Llegó! ¡Cruza la meta!', 'Muy bien. Ahora, agua y sombra.'],
    ['¡Etapa cumplida! Y el carro entero... más o menos.', 'Más menos que más. Pero llegó.'],
  ],
  cierra: [
    ['¡El último, y con la frente en alto!', 'Ese aplauso es el más merecido.'],
  ],
  reloj: [
    ['¡Paró el reloj! ¡Etapa en el bolsillo!', 'Buen tiempo. Se puede mejorar, y ya sabe dónde.'],
  ],
  chao: [
    ['¡Hasta aquí, señores! ¡Me voy a lavar la cara!', 'Lávese también el bigote. Nos vemos en la próxima.'],
    ['¡Esto fue DAKART! ¡Vuelvan, que hay más tierra!', 'Buenas noches. Chucho invita el almuerzo.', '¿Yo? ¡Se cortó la señal, se cortó!'],
  ],
  // ---- Charla de la cabina, cuando no pasa nada ----
  mesa: [
    ['Mi abuela maneja más despacio, pero llega siempre. ¡Respeten a las abuelas!', 'Su abuela habría ganado esta etapa, Chucho.'],
    ['¿Saben qué hay en esta ruta? Tierra. ¿Y después? ¡Más tierra!', 'Doce años narrando para llegar a esa conclusión.'],
    ['Yo una vez corrí una de estas. Llegué de noche... ¡del día siguiente!', 'Y en la meta todavía lo están esperando.'],
    ['Si usted también quiere correr, junte a sus amigos y abran una sala en DAKART.', 'Eso sí: el que se estrelle paga el almuerzo.'],
    ['Un saludo a los mecánicos, que duermen menos que este narrador.', 'Y trabajan más que este narrador, también.'],
    ['Aquí sufre la suspensión, sufre el motor, ¡y sufro yo, señores!', 'El único que no sufre es el que va de primero.'],
    ['Marisol, ¿usted cuántas de estas ha corrido?', 'Las suficientes para narrarlas sentada.'],
    ['Yo a ese carro le pondría una bocina más grande.', 'Usted ya es la bocina, Chucho.'],
    ['¿Y si uno se pierde por allá, qué hace?', 'Apaga el motor, toma agua y espera. Gritar no sirve.', 'Entonces yo me muero.'],
    ['¡Huele a caucho y a empanada!', 'La empanada es suya.', '¿Quiere?'],
    ['Mi mamá me está viendo. ¡Hola, mamá!', 'Señora, está comiendo bien.'],
    ['¿Qué lleva un copiloto en la mochila?', 'Agua, una linterna y paciencia. Sobre todo paciencia.'],
    ['Dicen que aquí hay culebras del tamaño de un carro.', 'El que las vio iba muy rápido para medirlas.'],
    ['¡Si yo corriera, ganaría!', 'Usted no pasa ni la revisión del cinturón.', '¡Eso fue un golpe bajo!'],
    ['¿Y ese ruidito? ¡Suena como un silbido!', 'Es el turbo. Cuando deje de sonar, preocúpese.'],
    ['¡Qué trabajo tan bonito tenemos!', 'En eso sí estamos de acuerdo.'],
  ],
};

/** Lo que Marisol sabe de cada carro. Solo se dice mientras se está viendo. */
export const ABOUT: Record<string, string> = {
  colibri: 'El Colibrí es liviano y noble: perdona casi todo.', mula: 'La Mula no esquiva las piedras: las cuenta.', grillo: 'El Grillo es una cosita de nada, pero por lo angosto no hay quién lo alcance.',
  lince: 'El Lince es pura mordida: barro, nieve, lo que le pongan.', tapir: 'El Tapir no gana en la recta, pero siempre llega.', avispa: 'La Avispa vuela en lo plano. En lo roto, hay que llevarla con cariño.',
  sapo: 'Ese Sapo salta donde los demás frenan.', buitre: 'Miren el capó del Buitre: ahí adentro hay seis cilindros con muchas ganas.', toro: 'El Toro es un camión, sí. Y va a la misma velocidad que los demás.',
  cometa: 'El Cometa nació para subir montañas. Es el más rápido, y el más delicado.', mamut: 'El Mamut no busca la ruta: la hace. Miren el tamaño de esas llantas.', condor: 'El Cóndor es un prototipo hecho para esto. En lo roto no hay otro igual.',
  zorro: 'El Zorro va pegado al piso, y la cola nunca se le queda quieta.', iguana: 'La Iguana trepa por donde los demás ni miran.', armadillo: 'Sí, es una furgoneta. Y no, no viene a entregar nada.',
};
/** Lo que comenta ella por su cuenta, según la cámara o para llenar un silencio. */
export const HERS: Record<string, readonly string[]> = {
  heli: ['Desde el helicóptero se ve clarito: el polvo cuenta toda la historia.', 'Desde arriba parece fácil. Abajo no se ve ni la trompa del carro.'],
  abordo: ['Vamos a bordo. Así se siente cada piedra.', 'Esto es lo que ve quien maneja. Ahora imagínenselo por horas.'],
  dato: ['Aquí la gente viene desde lejos a ver pasar el polvo.', 'Una carrera así no la gana el motor. La gana el que duerme bien.', 'El que mira lejos frena menos. Así de simple.'],
  mapa: ['La línea recta es la más corta. Casi nunca es la más rápida.'],
  curvas: ['La curva se gana al salir, no al entrar.'],
};

/** "¡Ya va de segundo!": del segundo al octavo. */
export const PLACE: readonly string[] = ['¡Ya va de segundo!', '¡Se mete en el podio! ¡Tercero!', '¡Ya es cuarto!', '¡Quinto lugar!', '¡Sube al sexto!', '¡Séptimo, y subiendo!', '¡Octavo lugar!'];
/** Los tres de adelante, con el nombre de cada uno pegado. */
export const PODIUM: readonly string[] = ['Primero,', 'Segundo,', 'Y tercero,'];
/** Nombres comunes: si el apodo trae uno, se dice ese. */
export const NAMES: readonly string[] = `Alejandra Alejandro Alex Alicia Álvaro Amelia Ana Andrea Andrés Ángel Ángela Antonio Antonia Arturo Bárbara Beatriz Benjamín Brayan Bruno Camila Camilo Carla Carlos Carmen Carolina Catalina César Clara Claudia Cristian Cristina Daniel Daniela David Diana Diego Edison Eduardo Elena Elías Emilia Emiliano Emilio Emma Enrique Ernesto Esteban Eva Fabián Federico Felipe Fernanda Fernando Francisco Gabriel Gabriela Germán Gloria Guillermo Gustavo Héctor Hernán Hugo Ignacio Inés Irene Isaac Isabel Isabela Iván Jacobo Jaime Javier Jerónimo Jesús Jimena Joaquín Jorge José Josefa Juan Juana Juliana Julián Julio Karen Karla Kevin Laura Leandro Leo Leonardo Lorena Lorenzo Lucas Lucía Luis Luisa Luna Manuel Manuela Marcela Marcelo Marco Marcos Margarita María Mariana Mario Marta Martín Martina Mateo Matías Mauricio Mauro Maximiliano Melissa Miguel Mónica Nancy Natalia Nicolás Nicole Óscar Pablo Paola Patricia Paula Paulina Pedro Pilar Rafael Ramón Raquel Raúl Renata Ricardo Roberto Rocío Rodrigo Rosa Rubén Salomé Salvador Samuel Sandra Santiago Sara Sebastián Sergio Silvia Simón Sofía Susana Tatiana Teresa Tomás Valentín Valentina Valeria Vanessa Verónica Vicente Víctor Violeta Viviana Ximena Yolanda`.split(' ');

const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const BY = new Map(NAMES.map((n) => [plain(n), n]));
/** Quién maneja el carro del jugador cuando no hay jugador. Todos tienen el nombre grabado. */
export const GUESTS = ['Valentina', 'Mateo', 'Camila', 'Andrés', 'Sofía', 'Tomás'] as const;
/** El nombre común que trae un apodo: "juan123" y "Juan Pérez" son Juan; "x_Camila_x" es Camila. Si no hay, nada. */
export function common(nick: string): string | null {
  for (const w of plain(nick.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')).split(/[^a-z]+/)) { const n = BY.get(w); if (n) return n; }
  return null;
}
/** Qué se dice de cada pista: por la tierra que tiene. */
export const LAND: Record<string, string> = {
  bosque: 'selva', canon: 'canon', costa: 'costa', sal: 'sal', travesia: 'desierto', nevado: 'nieve', duna: 'desierto', selva: 'selva', nieve: 'nieve', volcan: 'volcan', ciudad: 'ciudad',
  rally1: 'desierto', rally2: 'nieve', rally3: 'desierto', rally4: 'canon', rally5: 'sal', rally6: 'selva', rally7: 'desierto', rally8: 'volcan', rally9: 'canon', rally10: 'nieve', rally11: 'selva', rally12: 'costa', rally13: 'nieve', rally14: 'costa',
  arabia1: 'costa', arabia2: 'canon', arabia3: 'canon', arabia4: 'desierto', arabia5: 'desierto', arabia6: 'canon', arabia7: 'desierto', arabia8: 'desierto', arabia9: 'selva', arabia10: 'costa',
};
/** Pistas donde llueve siempre. */
export const WET: ReadonlySet<string> = new Set(['bosque', 'ciudad', 'rally6', 'rally11', 'arabia9']);
/** Cómo se nombra un carro. */
export const carName = (name: string): string => `${/^(Mula|Avispa|Iguana)$/.test(name) ? 'La' : 'El'} ${name}`;
