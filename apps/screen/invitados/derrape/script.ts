// DAKART: el guion de la transmisión en vivo (docs/juegos/DAKART-VOCES.md). Cada situación tiene lo que relata Chucho y lo
// que contesta Marisol. Lo que ya estaba grabado con Chucho vive en narrator.ts y se suma a estas listas.
// Si se cambia una frase hay que volver a grabarla: sin grabación sale solo escrita.

/** De Chucho y de Marisol. */
export type Pair = readonly [chucho: readonly string[], marisol: readonly string[]];

export const LIVE: Record<string, Pair> = {
  // ---- Previa y salida ----
  abre: [['¡Buenas, buenas! Esto es DAKART, y aquí nadie vino a pasear.', '¡Se prendió esto! Motores calientes y nervios de punta.', '¡Llegó la hora, señores! Agarren algo, que arrancamos.'],
    ['Buenas. Yo traje agua; Chucho trajo gritos.', 'Buenas a todos. Miren el piso antes que los carros: ahí se decide.', 'Aquí estamos. Que gane quien menos se equivoque.']],
  entra: [['¡Llegan a tiempo! ¡Esto está en lo mejor!'], ['Pónganse cómodos. Falta lo más duro.', 'Les resumo: mucho polvo y pocos amigos.']],
  solo: [['Un carro, un reloj y mucha tierra. ¡Eso también es carrera!', 'Hoy no hay rivales: hay reloj. ¡Y el reloj no perdona!'], ['Correr en solitario es más difícil: no hay a quién echarle la culpa.', 'Sin nadie adelante no hay polvo. Tampoco excusas.']],
  previa: [['¡Ya casi, ya casi! ¡No me aguanto!', '¡Silencio, que rugen!'], ['Respire, Chucho.', 'Miren las manos quietas. Así se sale bien.']],
  salen: [['¡Y arrancan! ¡Se fueron, se fueron!', '¡Allá van! ¡Qué salida tan apretada!', '¡Pie al fondo y que Dios reparta suerte!'], ['Buena salida. Ahora falta todo lo demás.', 'En los primeros metros no se gana nada, pero se puede perder todo.']],
  nosale: [['¡Se quedó, se quedó! ¡Que alguien le avise, por Dios!', '¡Hay un carro sembrado en la salida!'], ['O se apagó, o está pensando.', 'Eso también pasa en las mejores familias.']],
  // ---- Puestos ----
  pasa: [['¡Lo pasó como a un poste!', '¡Por dentro, por dentro! ¡Y pasó!', '¡Se metió donde no cabía!', '¡Le robó el puesto y ni las gracias!'], ['Frenó más tarde y le salió bien. No siempre sale.', 'Esperó la curva justa. Eso es paciencia.', 'Limpio. Así da gusto.', 'Le vio el hueco dos curvas antes.', 'Y sin tocarse. Eso se aprende con años.']],
  lider: [['¡Hay jefe nuevo en la carretera!', '¡Se cayó el líder! ¡Digo, se cayó del primer puesto!'], ['Llegar de primero es una cosa. Quedarse ahí es otra.', 'Ahora le toca abrir camino, y eso cansa.', 'De primero no hay huellas que seguir.']],
  pegado: [['¡No cabe ni una hoja de papel entre esos dos!', '¡Se están contando los tornillos!'], ['El de atrás no ve nada con ese polvo. Va por instinto.', 'El que va adelante ya está frenando mal. Son los nervios.', 'Yo esperaría. Ahí no hay por dónde.']],
  recorta: [['¡Viene, viene, viene! ¡Ojo atrás!', '¡Se lo está comiendo a pedacitos!'], ['Gana en las curvas, no en la recta. Fíjense.', 'Cuida mejor las llantas. Ahí está la diferencia.']],
  escapa: [['¡Adiós, que te vaya bonito!', '¡Eso ya es otra carrera!'], ['Al de adelante le rinde más cada curva.', 'Todavía hay tiempo, pero cada vez menos.']],
  punta0: [['¡Primer puesto prestado, señores! ¡Se lo están cobrando!'], ['Mira más el espejo que la ruta. Mala señal.']],
  punta1: [['¡Va de paseo! ¡Le falta sacar el codo por la ventana!'], ['Tiene pista limpia. Cada segundo así vale por dos.', 'Si no se equivoca, no lo alcanzan.']],
  lejos: [['Solo con su alma y su motor.', 'Ahí va, conversando con el paisaje.'], ['Lo difícil ahora es no dormirse.', 'Ese ritmo parece lento y no lo es.']],
  ultimo: [['¡El último también corre, señores!', 'Va cerrando el desfile, pero con dignidad.'], ['De atrás se ve todo. A veces sirve.', 'Falta terreno. Yo no lo daría por perdido.']],
  quien: [['Ahí lo tienen. Mírenlo bien.', 'Ese carro no vino a hacer amigos.', 'Oigan ese motor. ¡Eso es música!'], []],
  // ---- Golpes y problemas ----
  roza: [['¡Uy! ¡Le quitó la pintura!', '¡Un besito contra la piedra!', '¡Casi, casi, casi!'], ['Eso se arregla con martillo.', 'La dirección quedó bien. Siga.']],
  golpe: [['¡Ay, mamita, qué porrazo!', '¡Se lo tragó la piedra!', '¡Eso se oyó hasta en la cabina!'], ['Ese golpe se paga más adelante.', 'Entró pasado. El terreno avisó.', 'Vamos a ver esa rueda. Creo que aguanta.', 'El carro aguanta. Menos mal.', 'Eso le va a costar tiempo.']],
  mal: [['¡Va soltando piezas como migas de pan!', '¡Ese carro ya no corre, sufre!'], ['Con esa temperatura, o para o lo para el motor.', 'Que llegue al taller. Es lo único que importa ahora.', 'Ese carro quedó muy mal.']],
  pincha: [['¡Se reventó una llanta! ¡Va en tres patas!', '¡Pum! ¡Y no fue un cohete!'], ['La venía castigando desde hace rato.', 'Demasiado calor. La goma no hace milagros.']],
  fuera: [['¡No, no, no! ¡Hasta aquí llegó!', '¡Se apagó ese motor y se apagó esa ilusión!'], ['Corrió bien. La tierra corrió mejor.', 'El carro se cambia. Lo importante es que sale caminando.']],
  vuelve: [['¡Volvió, volvió! ¡Ese no se rinde!', '¡De regreso al baile!'], ['Perdió segundos, no la carrera.', 'Ahora con calma. Con calma.']],
  quieto: [['¡Pero qué hace ahí parado! ¡Que esto es una carrera!', 'Ese carro echó raíces.'], ['Puede estar mirando la carta. O arrepintiéndose.', 'Si no arranca en diez segundos, hay problema.']],
  gasolina: [['¡Se seca, se seca ese tanque!'], ['Tiene que soltar el pie ya. Rodando también se llega.', 'Mala cuenta. O buena apuesta, ya veremos.']],
  taller: [['¡Al taller! ¡Corran, muchachos, corran!'], ['Parar cuesta segundos. No parar cuesta la carrera.', 'Miren esas manos. Esa gente también compite.']],
  nuevo: [['¡Sale como de vitrina!'], ['Quedó derecho. Ahora sí, a correr.']],
  // ---- Lo que hace el carro ----
  salto: [['¡Pidan pista, que va a aterrizar!', '¡Ese carro tiene alas!', '¡Los pájaros lo saludaron!'], ['Cayó con las cuatro. Eso es lo que cuenta.', 'Bonito salto. La suspensión no opina lo mismo.']],
  derrape: [['¡De lado, de ladito! ¡Qué belleza!', '¡Está pintando la curva!'], ['Eso se ve fácil. No lo es.', 'Gasta llanta, pero sale con velocidad.']],
  rapido: [['¡Va que se las pela!', '¡Agárrense, que ese no frena!'], ['A esa velocidad una piedra chica es una pared.', 'Todo bien, mientras el piso siga derecho.']],
  peligro: [['¡Por un pelo! ¡Por un pelito!', '¡Casi lo aplasta! ¡Casi!'], ['Lo vio antes que nosotros.', 'Yo no habría pasado por ahí.']],
  agua: [['¡Al agua, patos!', '¡Se fue de baño ese carro!'], ['Despacio y parejo. Si levanta ola, se apaga.', 'Ahora los frenos no sirven por un rato.']],
  lava: [['¡Eso es lava! ¡Lava de verdad!'], ['La llanta aguanta dos segundos. Tres ya no.']],
  // ---- Clima ----
  llueve: [['¡Se vino el agua! ¡Se cayó el cielo!', '¡Aguacero, señores! ¡Esto se puso bueno!'], ['Cambió la carrera. El que iba cómodo ya no va cómodo.', 'Hay que frenar antes. Mucho antes.']],
  lluvia: [['¡No se ve ni la punta del capó!'], ['Sigan las luces del de adelante. Si es que hay alguien.']],
  niebla: [['¿Dónde están? ¡Yo oigo motores, pero no veo carros!'], ['Ahora corren de memoria.']],
  viento: [['¡Arena por todas partes! ¡Hasta en el micrófono!'], ['Cierren las ventanas y confíen en la brújula.']],
  escampa: [['¡Se abrió el cielo! ¡Ahora sí los veo!'], ['El piso no se compone tan rápido. Que no los engañe la luz.']],
  // ---- La tierra ----
  desierto: [['Eso es harina, señores. ¡Harina caliente!', '¡Arena, arena y más arena! ¿Quién se llevó el mar?'], ['En la arena no se frena: se suelta el pie.', 'El color del piso avisa: lo más claro es lo más blando.']],
  selva: [['¡Barro hasta las orejas!', '¡Esto huele a monte, señores!'], ['Debajo de esas hojas hay piedras. Siempre.', 'Bajo los árboles el piso no se seca nunca.']],
  nieve: [['¡Qué frío, y ellos sudando!', '¡Aquí hasta el chocolate se congela!'], ['En el hielo gana la mano más suave.', 'La nieve tapa los huecos. Los tapa, no los quita.']],
  costa: [['¡Qué playa! ¡Y nadie trajo toalla!', '¡Aire de mar y olor a gasolina!'], ['El viento del mar empuja en cada curva.', 'Con esa vista cualquiera se distrae. Mejor no.']],
  ciudad: [['¡Por aquí me sé todos los atajos!', '¡La ciudad no duerme, y con este ruido menos!'], ['Aquí las paredes están muy cerca.', 'Las luces engañan. Hay que mirar el piso.']],
  sal: [['¡Blanco para allá y blanco para acá!', '¡Alcanza para salar todas las papas del mundo!'], ['Sin referencias, uno cree que va lento. Y no va lento.', 'Una huella aquí dura años.']],
  volcan: [['¡La montaña está viva, señores! ¡Y está de mal genio!', '¡Qué calor! ¡Se me derrite el bigote!'], ['La ceniza se mete en todo. Sobre todo en el motor.', 'La roca nueva corta las llantas como vidrio.']],
  canon: [['¡Qué paredes! ¡Ahí grita uno y le contestan tres!', '¡Entre piedra y piedra, y sin frenar!'], ['La sombra de esa pared esconde lo que sigue.', 'Aquí el que se abre en la curva no vuelve.']],
  // ---- Hitos y final ----
  hito: [['¡Uno más y a seguir!', '¡Tocó y se fue!'], ['Buena línea. No perdió ni un metro.', 'Escogió la ruta larga, y le salió mejor.']],
  perdido: [['¿Para dónde va ese carro? ¡Es para el otro lado!'], ['La carta la leyó al revés. Le pasa a cualquiera.']],
  mitad: [['¡Vamos por la mitad, y yo ya no tengo voz!'], ['De aquí en adelante corre la cabeza.']],
  final: [['¡Se huele la meta! ¡Se huele!', '¡Falta nada! ¡Falta un suspiro!'], ['Que no mire el arco. Que mire el piso.', 'Aquí se han perdido muchas carreras ganadas.']],
  juntos: [['¡Van juntos! ¡Van juntos! ¡No respiro!', '¡Por una trompa! ¡Por media trompa!'], ['Eso fue nada. Menos que nada.', 'Doce años en esto, y todavía me hacen parar de la silla.']],
  gana: [['¡Ganó! ¡Que suenen esas bocinas!', '¡Se lleva la gloria y se lleva el polvo!'], ['Se equivocó menos. Así se gana aquí.', 'Carrera completa: cabeza, mano y carro.']],
  llega: [['¡Llegó! ¡Aplausos, que también es una hazaña!', '¡Entra a la meta entre la polvareda!'], ['Llegar entero ya es un buen resultado.', 'Se lo tomó en serio hasta el último metro.']],
  cierra: [['¡El último, y con la frente en alto!'], ['Ese aplauso es el más merecido.']],
  reloj: [['¡Paró el reloj! ¡Etapa en el bolsillo!'], ['Buen tiempo. Se puede mejorar, y ya sabe dónde.']],
  chao: [['¡Hasta aquí, señores! ¡Me voy a lavar la cara!', '¡Esto fue DAKART! ¡Vuelvan, que hay más tierra!'], ['Nos vemos en la próxima. Chucho invita el almuerzo.', 'Buenas noches. Revisen el aceite.']],
};

/** Charla de la cabina, cuando no pasa nada. La primera mitad ya estaba grabada con Chucho (`mesa`, en narrator.ts). */
export const CHAT: readonly (readonly [chucho: string, marisol: string])[] = [
  ['Mi abuela maneja más despacio, pero llega siempre. ¡Respeten a las abuelas!', 'Tu abuela habría ganado esta etapa, Chucho.'],
  ['¿Saben qué hay en esta ruta? Tierra. ¿Y después? ¡Más tierra!', 'Doce años narrando para llegar a esa conclusión.'],
  ['Yo una vez corrí una de estas. Llegué de noche... ¡del día siguiente!', 'Y en la meta todavía lo están esperando.'],
  ['Si usted también quiere correr, junte a sus amigos y abran una sala en DAKART.', 'Eso sí: el que se estrelle paga el almuerzo.'],
  ['Un saludo a los mecánicos, que duermen menos que este narrador.', 'Y trabajan más que este narrador, también.'],
  ['Aquí sufre la suspensión, sufre el motor, ¡y sufro yo, señores!', 'El único que no sufre es el que va de primero.'],
  ['Marisol, ¿usted cuántas de estas ha corrido?', 'Las suficientes para narrarlas sentada.'],
  ['Yo a ese carro le pondría una bocina más grande.', 'Usted ya es la bocina, Chucho.'],
  ['¿Y si uno se pierde por allá, qué hace?', 'Apaga el motor, toma agua y espera. Gritar no sirve. Ya sé que usted gritaría.'],
  ['¡Huele a caucho y a empanada!', 'La empanada es suya.'],
  ['Mi mamá me está viendo. ¡Hola, mamá!', 'Señora, está comiendo bien.'],
  ['¿Qué lleva un copiloto en la mochila?', 'Agua, una linterna y paciencia. Sobre todo paciencia.'],
  ['Dicen que aquí hay culebras del tamaño de un carro.', 'Dicen. El que las vio iba muy rápido para medirlas.'],
  ['¡Si yo corriera, ganaría!', 'Usted no pasa ni la revisión del cinturón.'],
  ['¿Y ese ruidito? ¡Suena como un silbido!', 'Es el turbo. Cuando deje de sonar, preocúpese.'],
  ['¡Qué trabajo tan bonito tenemos!', 'Ese es el primer dato correcto que da hoy.'],
];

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
  heli: ['Qué imagen nos trae el helicóptero. Miren el tamaño de esta tierra.', 'Desde el helicóptero se ve clarito: el polvo cuenta toda la historia.', 'Desde arriba parece fácil. Abajo no se ve ni la trompa del carro.', 'El helicóptero no se le despega.'],
  abordo: ['Vamos a bordo. Así se siente cada piedra.', 'Miren cómo trabaja esa suspensión.', 'Esto es lo que ve quien maneja. Ahora imagínenselo por horas.'],
  dato: ['Hay que cuidar las llantas: lo que se gana corriendo se pierde en el taller.', 'Este es el momento de la carrera en que la cabeza pesa más que el pie.', 'Aquí la gente viene desde lejos a ver pasar el polvo.', 'Una carrera así no la gana el motor. La gana el que duerme bien.', 'Los equipos están pegados a la radio.', 'El que mira lejos frena menos. Así de simple.'],
  mapa: ['Cada quien escogió su ruta. En la meta se sabrá quién leyó mejor el mapa.', 'La línea recta es la más corta. Casi nunca es la más rápida.'],
  ruta: ['Aquí no hay camino marcado: cada quien escoge el suyo.'],
  curvas: ['En estas curvas, el que frena tarde paga caro.', 'La curva se gana al salir, no al entrar.'],
};

/** "¡Ya va de segundo!": del segundo al octavo. */
export const PLACE: readonly string[] = ['¡Ya va de segundo!', '¡Se mete en el podio! ¡Tercero!', '¡Ya es cuarto!', '¡Quinto lugar!', '¡Sube al sexto!', '¡Séptimo, y subiendo!', '¡Octavo lugar!'];
/** Los tres de adelante, con el nombre de cada uno pegado. */
export const PODIUM: readonly string[] = ['Primero,', 'Segundo,', 'Y tercero,'];
/** Nombres comunes: si el apodo trae uno, se dice ese. */
export const NAMES: readonly string[] = `Alejandra Alejandro Alex Alicia Álvaro Amelia Ana Andrea Andrés Ángel Ángela Antonio Antonia Arturo Bárbara Beatriz Benjamín Brayan Bruno Camila Camilo Carla Carlos Carmen Carolina Catalina César Clara Claudia Cristian Cristina Daniel Daniela David Diana Diego Edison Eduardo Elena Elías Emilia Emiliano Emilio Emma Enrique Ernesto Esteban Eva Fabián Federico Felipe Fernanda Fernando Francisco Gabriel Gabriela Germán Gloria Guillermo Gustavo Héctor Hernán Hugo Ignacio Inés Irene Isaac Isabel Isabela Iván Jacobo Jaime Javier Jerónimo Jesús Jimena Joaquín Jorge José Josefa Juan Juana Juliana Julián Julio Karen Karla Kevin Laura Leandro Leo Leonardo Lorena Lorenzo Lucas Lucía Luis Luisa Luna Manuel Manuela Marcela Marcelo Marco Marcos Margarita María Mariana Mario Marta Martín Martina Mateo Matías Mauricio Mauro Maximiliano Melissa Miguel Mónica Nancy Natalia Nicolás Nicole Óscar Pablo Paola Patricia Paula Paulina Pedro Pilar Rafael Ramón Raquel Raúl Renata Ricardo Roberto Rocío Rodrigo Rosa Rubén Salomé Salvador Samuel Sandra Santiago Sara Sebastián Sergio Silvia Simón Sofía Susana Tatiana Teresa Tomás Valentín Valentina Valeria Vanessa Verónica Vicente Víctor Violeta Viviana Ximena Yolanda`.split(' ');

const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const BY = new Map(NAMES.map((n) => [plain(n), n]));
/** El nombre común que trae un apodo: "juan123" y "Juan Pérez" son Juan; "x_Camila_x" es Camila. Si no hay, nada. */
export function common(nick: string): string | null {
  for (const w of plain(nick.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')).split(/[^a-z]+/)) { const n = BY.get(w); if (n) return n; }
  return null;
}
/** Qué se dice de cada pista: por la tierra que tiene. */
export const LAND: Record<string, string> = {
  bosque: 'selva', canon: 'canon', costa: 'costa', sal: 'sal', travesia: 'desierto', nevado: 'nieve', duna: 'desierto', selva: 'selva', nieve: 'nieve', volcan: 'volcan', ciudad: 'ciudad',
  rally1: 'desierto', rally2: 'nieve', rally3: 'desierto', rally4: 'canon', rally5: 'sal', rally6: 'selva', rally7: 'desierto', rally8: 'volcan', rally9: 'canon', rally10: 'nieve', rally11: 'selva', rally12: 'costa', rally13: 'nieve', rally14: 'costa',
};
/** Pistas donde llueve siempre. */
export const WET: ReadonlySet<string> = new Set(['bosque', 'ciudad', 'rally6', 'rally11']);
/** Cómo se nombra un carro. */
export const carName = (name: string): string => `${/^(Mula|Avispa|Iguana)$/.test(name) ? 'La' : 'El'} ${name}`;
