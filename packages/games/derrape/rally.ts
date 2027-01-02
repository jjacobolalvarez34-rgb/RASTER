// DAKART: el guion de los rallys (D-153, D-210): qué se dice, qué hace cada rival en cada etapa, qué se conversa en el
// campamento y qué carrera extra hay antes de salir. Todo es dato: para escribir otra etapa se agrega un elemento a la
// lista del suyo. Aquí están las tres primeras del Rally 2026; las demás, en rally-acts.ts, y el Rally 2027, en rally-2027.ts.

import { standing, type Career } from './career.ts';
import { YEARS, type Year } from './maps.ts';
import { END27, SAYS27, STAGES27 } from './rally-2027.ts';
import { END, LATER } from './rally-acts.ts';
import { RIVALS } from './race.ts';
import { newTale, type Cue, type Role, type Say, type Speaker, type Tale } from './tale.ts';

/** Quién es cada voz y desde dónde habla. Los rivales van por su nombre. */
export const VOICES: Record<string, { name: string; from: string }> = {
  chucho: { name: 'Chucho Ibáñez', from: 'Transmisión' },
  marisol: { name: 'Marisol Duarte', from: 'Transmisión' },
  berta: { name: 'Doña Berta', from: 'Tu equipo' },
  salma: { name: 'Salma Al-Yohani', from: 'Guía de la ruta' },
};
export const voiceOf = (who: Speaker): { name: string; from: string } => VOICES[who] ?? { name: who, from: 'Radio abierta' };

export interface Talk { who: Speaker; /** Solo si está (o no está, con `!`) esta marca. */ only?: string; lines: readonly string[] }
export interface Stage {
  map: string;
  /** El campamento de donde se sale. */
  camp: string;
  brief: string;
  /** Lo que se dice al presentarla, en orden: la tierra, el recorrido y el consejo antes de salir. */
  open: readonly Say[];
  roles: Record<string, Role>;
  cues: readonly Cue[];
  talks: readonly Talk[];
  /** Pista de la carrera extra que se corre antes de salir. */
  extra?: { map: string; why: string };
  /** Etapa maratón: se duerme lejos del camión. No hay taller, ni puesta a punto, ni otro carro: se sale como se llegó. */
  alone?: boolean;
}

export const STAGES: readonly Stage[] = [
  {
    map: 'rally1', camp: 'La Largada',
    brief: 'Etapa 1 de 14. Salen ocho carros, de noche y desde el mar. La ruta cruza San Brandón por la calle principal: no hay cómo rodearlo.',
    open: [['chucho', '¡Buenas noches! Ocho carros, catorce etapas y el mar de testigo. ¡Esto es el DAKART!'], ['marisol', 'Se sale de la playa, se cruza San Brandón por la calle principal y se duerme en Campo Uno.'], ['berta', 'Soy Berta. Yo arreglo, tú manejas. Marca los cinco hitos en orden y no me rompas el carro la primera noche.']],
    roles: {
      'Nadia Vela': { gap: 170 }, 'Las Gemelas': { gap: 90 }, 'El Tuerto': { gap: 35, rage: 0.4 }, 'Ruta Marín': { gap: 10 },
      'Óxido': { gap: -30, rage: 0.5 }, 'Don Cemento': { gap: -110, rage: 0 }, Kilo: { gap: -190 },
    },
    cues: [
      { id: 'salida', when: { time: 3 }, say: [['chucho', '¡Arrancó el DAKART! Catorce etapas, ocho carros y una sola luna.'], ['berta', 'Aquí Berta, desde el camión. Te oigo clarito. Tú maneja, yo cuento.']] },
      { id: 'mar', when: { far: 0.07 }, say: [['berta', 'El primer hito es La Salmuera. Busca el humo y no le creas a las luces ajenas.']] },
      { id: 'hito1', when: { mark: 1 }, say: [['berta', 'Marcado. Uno de cinco. El que corre de noche corre con lo que alcanza a ver.'], ['marisol', 'Ojo a Las Gemelas: una maneja y la otra canta la ruta. Casi no frenan.']] },
      { id: 'oxido', when: { near: 'Óxido', within: 22 }, say: [['Óxido', 'Bonito carro. Lástima.'], ['berta', 'Ese es Óxido. No le contestes: quiere que mires para atrás.']], acts: [{ who: 'Óxido', role: { rage: 1, gap: 8 } }] },
      { id: 'hito2', when: { mark: 2 }, say: [['chucho', '¡Ojo Ciego superado! Y desde aquí ya se ven las luces de San Brandón.'], ['berta', 'Viene el pueblo. La calle es angosta y la gente salió a mirar. Con cabeza.']], acts: [{ who: 'El Tuerto', role: { gap: 60 } }] },
      { id: 'hito3', when: { mark: 3 }, say: [['marisol', 'San Brandón entero en la calle a estas horas. Esto no pasa en ningún otro deporte.'], ['berta', 'Me dicen que tocaron la campana cuando pasaste. Sigue, sigue.']], acts: [{ who: 'Las Gemelas', role: { gap: 25 } }, { who: 'Ruta Marín', role: { gap: -60 } }] },
      { id: 'gemelas', when: { near: 'Las Gemelas', within: 28 }, say: [['Las Gemelas', 'Mi hermana dice que por la derecha. Yo digo que nos sigas, si puedes.']], acts: [{ who: 'Las Gemelas', role: { gap: 60 } }] },
      { id: 'hito4', when: { mark: 4 }, say: [['berta', 'Queda uno. Escucha el motor: si suena parejo, písalo.'], ['chucho', 'Último tramo de la noche. ¡Nadia Vela ya ve las antorchas del campo!']], acts: [{ who: 'Nadia Vela', role: { gap: 80 } }, { who: 'Óxido', role: { gap: -20, rage: 0.7 } }] },
      { id: 'golpes', when: { hurt: 45 }, say: [['berta', 'Oigo latas sueltas. Para en un hito ya marcado y lo cosemos: nos cuesta un repuesto.']] },
      { id: 'llegada', when: { done: true }, say: [['berta', 'Llegaste. Apaga y baja despacio, que las piernas se demoran en creerlo.'], ['chucho', 'Se acabó la primera noche. ¡Faltan trece!']] },
    ],
    talks: [
      { who: 'berta', lines: ['Treinta años arreglando carros y nunca he visto ganar un rally en la primera etapa. Perderlo, sí. Muchas veces.', 'Llevas tres repuestos. Cada arreglo en un hito gasta uno. Lo que no arregles hoy sale contigo mañana.'] },
      { who: 'Kilo', lines: ['Primera vez que corro uno de estos. Mi mamá cree que estoy en Lima, trabajando.', 'Si me ves parado, pita. Aunque sea para saludar.'] },
      { who: 'Nadia Vela', lines: ['Lo corrí dos veces y dos veces terminé segunda. No me hables antes de largar, ¿dale?'] },
    ],
  },
  {
    map: 'rally2', camp: 'Campo Uno',
    brief: 'Etapa 2 de 14. Se sale al amanecer entre frailejones y se termina sobre el hielo. Arriba hay poco aire y ninguna sombra.',
    open: [['chucho', '¡Segunda etapa! Del mar a las nubes, y de las nubes para arriba.'], ['marisol', 'Primero frailejones, después hielo. Las llantas son las mismas para las dos cosas.'], ['berta', 'Arriba hay poco aire y ninguna sombra. Si ves a alguien parado, piénsalo antes de pasar derecho.']],
    extra: { map: 'costa', why: 'La gente de San Brandón armó una carrera en la carretera del mar. Gasta el carro, pero pagan en repuestos.' },
    roles: {
      'Nadia Vela': { gap: 110, main: true }, 'Ruta Marín': { gap: 60, main: true }, 'Don Cemento': { gap: 230, rage: 0 }, 'El Tuerto': { gap: 20, rage: 0.6 },
      'Las Gemelas': { gap: -40 }, 'Óxido': { gap: -90, rage: 0.8, main: true }, Kilo: { gap: -170 },
    },
    cues: [
      { id: 'salida', when: { time: 3 }, say: [['chucho', 'Buenos días desde el páramo. ¡Segunda etapa, y el termómetro no quiere trabajar!'], ['marisol', 'Hoy no gana el que más corre. Gana el que no se resbala.']] },
      { id: 'cemento', when: { far: 0.1 }, say: [['berta', 'Don Cemento salió adelante, y con ese camión. Algo le está exigiendo al motor.']] },
      { id: 'hito1', when: { mark: 1 }, say: [['berta', 'Las Señoras son esos frailejones. Los más viejos ya estaban ahí antes que mi abuela. No me tumbes ninguno.']] },
      { id: 'hito2', when: { mark: 2 }, say: [['marisol', 'Desde Laguna Sorda empieza el hielo. Volante quieto y freno con cariño.']], acts: [{ who: 'Ruta Marín', role: { gap: 30 } }] },
      { id: 'ruta', when: { near: 'Ruta Marín', within: 26 }, say: [['Ruta Marín', '¿Tú también vienes por la cornisa? Pues cabe uno. Lo siento.']], acts: [{ who: 'Ruta Marín', role: { gap: 70 } }] },
      { id: 'falla', when: { mark: 2 }, acts: [{ stuck: 'Don Cemento', secs: 260 }] },
      { id: 'varado', when: { flag: 'varado Don Cemento' }, say: [['chucho', '¡Atención! Se detuvo Don Cemento. Sale humo del camión, justo al lado del hito.'], ['berta', 'Lo vas a ver apenas llegues. Si le prestas un repuesto pierdes unos segundos. Tú decides: aquí no hay reglamento para eso.']] },
      { id: 'pide', when: { near: 'Don Cemento', within: 75 }, after: 'varado Don Cemento', acts: [{ flag: 'vio a Don Cemento' }], say: [['Don Cemento', 'Se me fue la correa, compadre. Un repuesto y salgo. Si no puedes, sigue nomás: yo no lo cuento.']] },
      { id: 'ayuda', when: { flag: 'ayudó Don Cemento' }, say: [['Don Cemento', 'Esto no se me olvida.'], ['chucho', '¡Paró a ayudar! ¡En plena etapa! Señoras y señores, esto es un rally.'], ['berta', 'Un repuesto menos. Yo habría hecho lo mismo. Ahora corre.']], acts: [{ who: 'Don Cemento', role: { gap: -40, pace: 1 } }] },
      { id: 'hito3', when: { mark: 3 }, say: [['berta', 'Viene lo más alto. El motor respira la mitad que tú, así que no lo ahogues.']], acts: [{ who: 'El Tuerto', role: { gap: 15, rage: 1 } }] },
      { id: 'tuerto', when: { near: 'El Tuerto', within: 20 }, say: [['El Tuerto', 'Con un ojo te veo mejor que tú con dos, compa.']], acts: [{ who: 'El Tuerto', role: { gap: 45 } }] },
      { id: 'hito4', when: { mark: 4 }, say: [['marisol', 'De Boca Fría para abajo todo es bajada. El que frene tarde llega primero, o no llega.']], acts: [{ who: 'Nadia Vela', role: { gap: 50 } }, { who: 'Óxido', role: { gap: -25 } }] },
      { id: 'golpes', when: { hurt: 45 }, say: [['berta', 'Con ese ruido no bajas entero. Busca un hito marcado.']] },
      { id: 'llegadaA', when: { done: true }, only: 'ayudó Don Cemento', say: [['berta', 'Todo el campo está hablando de ti, y no por el tiempo que hiciste.']] },
      { id: 'llegadaB', when: { done: true }, only: '!ayudó Don Cemento', say: [['berta', 'Buena etapa. Quítate los guantes, que hoy el frío no perdona ni sentado.']] },
      { id: 'llegadaC', when: { done: true }, after: 'vio a Don Cemento', only: '!ayudó Don Cemento', wait: 1, say: [['berta', 'Don Cemento salió solo, con un alambre. Llega cuando llegue.']] },
    ],
    talks: [
      { who: 'berta', lines: ['Revisé el carro mientras dormías. Lo que está en rojo no aguanta otra noche.', 'Si no alcanzan los repuestos, arregla primero el motor y la dirección. Las puertas son vanidad.'] },
      { who: 'Don Cemento', lines: ['Este camión ha llevado cemento, papa y dos matrimonios. Un rally no lo asusta.', 'Mañana salgo temprano. Lo mío no es correr: es no parar.'] },
      { who: 'Óxido', lines: ['¿Te asusté anoche? Era cariño.', 'Cuando te asuste de verdad no vas a tener tiempo de preguntar.'] },
      { who: 'Las Gemelas', lines: ['Ella maneja las impares y yo las pares. Hoy me toca a mí. Reza, meu bem.'] },
    ],
  },
  {
    map: 'rally3', camp: 'Campo Dos',
    brief: 'Etapa 3 de 14. Del desierto alto a la playa, al atardecer. El final es El Descolgadero: una pared de arena que termina en el mar.',
    open: [['chucho', '¡Tercera etapa! Desierto, un pueblo muerto y una pared de arena que termina en el mar.'], ['marisol', 'La llaman El Descolgadero. Son quinientos metros de bajada. No hay frenos para eso.'], ['berta', 'En la bajada, derecho y sin tocar el freno. Si te atraviesas, das vueltas hasta la playa.']],
    extra: { map: 'nieve', why: 'Los del refugio corren sobre el lago congelado por apuesta. El premio son repuestos.' },
    roles: {
      'Nadia Vela': { gap: 140, main: true }, 'Las Gemelas': { gap: 40 }, 'Don Cemento': { gap: 30, rage: 0, main: true }, 'El Tuerto': { gap: -15, rage: 0.8 },
      'Óxido': { gap: 15, rage: 1 }, 'Ruta Marín': { gap: -70 }, Kilo: { gap: -130 },
    },
    cues: [
      { id: 'salida', when: { time: 3 }, say: [['chucho', '¡Tercera etapa! Con el sol de frente y el mar allá abajo, donde todavía no se ve.'], ['berta', 'Hoy hay polvo. Si no ves al de adelante, está más cerca de lo que crees.']] },
      { id: 'amigo', when: { far: 0.06 }, only: 'ayudó Don Cemento', say: [['Don Cemento', 'Pégate atrás mío, compadre. Yo abro el camino hasta la oficina.']], acts: [{ who: 'Don Cemento', role: { gap: 28 } }] },
      { id: 'solo', when: { far: 0.06 }, only: '!ayudó Don Cemento', acts: [{ who: 'Don Cemento', role: { gap: 120 } }] },
      { id: 'seco', when: { far: 0.06 }, after: 'vio a Don Cemento', only: '!ayudó Don Cemento', say: [['berta', 'Don Cemento salió sin saludar. El desierto es grande, pero la memoria es más.']] },
      { id: 'hito1', when: { mark: 1 }, say: [['marisol', 'Los rieles son del tren del salitre. Ya no pasa el tren, pero los durmientes siguen rompiendo llantas.']] },
      { id: 'regalo', when: { mark: 2 }, only: 'ayudó Don Cemento', acts: [{ kits: 1 }, { flag: 'a mano con Don Cemento' }], say: [['Don Cemento', 'Te dejé un repuesto en la entrada del pueblo. Con esto quedamos a mano.'], ['berta', 'Lo tengo. Un repuesto más.']] },
      { id: 'muda', when: { mark: 2 }, say: [['berta', 'Oficina Muda. Vivieron cuatro mil personas y un día no volvió a sonar la sirena.'], ['chucho', 'Pasan los motores por la calle del pueblo vacío. Bajemos un segundo la voz.']], wait: 7 },
      { id: 'pelea', when: { far: 0.5 }, say: [['marisol', 'Óxido y El Tuerto vienen a los golpes. Al que quede en la mitad le va a tocar pagar.']], acts: [{ who: 'Óxido', role: { gap: 5 } }, { who: 'El Tuerto', role: { gap: -5, rage: 1 } }] },
      { id: 'tuerto', when: { near: 'El Tuerto', within: 22 }, after: 'zona de pelea', say: [['El Tuerto', '¡Quítate, que con este no es contigo!']] },
      { id: 'hito3', when: { mark: 3 }, acts: [{ flag: 'zona de pelea' }], say: [['berta', 'Esas crucecitas del camino son animitas. La gente les deja agua. Pasa derecho y con respeto.']] },
      { id: 'falla', when: { mark: 3 }, acts: [{ stuck: 'Nadia Vela', secs: 200 }] },
      { id: 'nadia', when: { flag: 'varado Nadia Vela' }, say: [['chucho', '¡No puede ser! ¡Se quedó Nadia Vela! Está parada arriba, en El Filo.'], ['berta', 'Si sigues derecho, le ganas la etapa. Si paras, le salvas el rally. Yo no digo nada.']] },
      { id: 'nadiaPide', when: { near: 'Nadia Vela', within: 75 }, after: 'varado Nadia Vela', acts: [{ flag: 'vio a Nadia Vela' }], say: [['Nadia Vela', 'No me mirés así. Seguí. Yo en tu lugar seguiría.']] },
      { id: 'nadiaVa', when: { flag: 'ayudó Nadia Vela' }, say: [['Nadia Vela', '¿Por qué paraste? … Gracias. Nos vemos abajo.'], ['marisol', 'Esto cambia el rally. Acuérdense de este momento.']], acts: [{ who: 'Nadia Vela', role: { gap: 10, pace: 1.03 } }] },
      { id: 'hito4', when: { mark: 4 }, say: [['berta', 'El Filo. De aquí para abajo no se frena: se apunta. Derecho y sin miedo.'], ['chucho', '¡Quinientos metros de arena y al fondo el mar! ¡Agárrense!']] },
      { id: 'golpes', when: { hurt: 45 }, say: [['berta', 'Así no bajas El Descolgadero. Párate en un hito y lo arreglamos.']] },
      { id: 'llegada', when: { done: true }, say: [['chucho', '¡A la playa! Tres etapas completas y esto apenas calienta.'], ['berta', 'Mójate la cara. Te la ganaste. Después hablamos del carro.']] },
    ],
    talks: [
      { who: 'berta', lines: ['Mañana bajamos al mar. La arena entra por donde no entra ni el agua.', 'Y si alguien se queda botado, piénsalo bien. Los repuestos se cuentan. Los favores también.'] },
      { who: 'Don Cemento', only: 'ayudó Don Cemento', lines: ['En cuarenta años de carretera me han dejado tirado muchas veces. Tú no.', 'Mañana, cuando veas mi polvo, síguelo. Y a la entrada del pueblo muerto, mira bien.'] },
      { who: 'Don Cemento', only: '!ayudó Don Cemento', lines: ['Allá arriba el frío se mete hasta en los tornillos. Un alambre me salvó el día.', 'No le reclamo nada a nadie. Pero me acuerdo de todos.'] },
      { who: 'Ruta Marín', lines: ['¿Sabes que El Descolgadero no sale en ningún mapa? Lo dibujé yo, el año pasado, desde el fondo. No preguntes.'] },
      { who: 'El Tuerto', lines: ['¿El ojo? Me lo ganó Óxido en una apuesta. Mañana se la cobro.'] },
      { who: 'Kilo', lines: ['Ya soy el piloto de mi casa que más lejos ha llegado. También soy el único, pero cuenta.'] },
    ],
  },
  ...LATER,
];
export type Camp = Omit<Stage, 'map' | 'roles' | 'cues' | 'open'>;
/** Un rally completo (D-210). */
export interface Rally {
  year: Year;
  name: string;
  /** Dónde se corre y de qué se trata, para el menú. */
  about: string;
  stages: readonly Stage[];
  /** El campamento de después de la última. */
  end: Omit<Camp, 'brief'>;
  /** Cómo se dice cuántas etapas son, y con qué se cierra. */
  count: string; close: string;
  /** Lo que dice la cabina en la premiación, antes de nombrar a nadie. */
  says: { beach: string; sum: string; winner: string };
}
export const RALLIES: Record<Year, Rally> = {
  2026: {
    year: 2026, name: 'Rally 2026', about: 'Catorce etapas de mar a mar, por páramos, cañones, selva y hielo.', stages: STAGES, end: END, count: 'catorce', close: 'No hay más tierra después de esta playa.',
    says: { beach: 'Ocho salieron de la primera playa y ocho llegaron a la última.', sum: 'Catorce etapas. Por todo esto pasaste.', winner: 'Y quien gana el DAKART, después de catorce etapas…' },
  },
  2027: { year: 2027, name: 'Rally 2027', about: 'Diez etapas por Arabia: del mar Rojo a las dunas más grandes del mundo, y de vuelta al mar.', stages: STAGES27, end: END27, count: 'diez', close: 'Del mar Rojo saliste y al mar Rojo volviste.', says: SAYS27 },
};
export const rallies = (): Rally[] => YEARS.map((y) => RALLIES[y]);
/** De qué rally es una etapa, por su mapa. */
export const rallyOf = (map: string): Rally | undefined => rallies().find((r) => r.stages.some((s) => s.map === map));
export const stageOf = (c: Career): Stage | null => RALLIES[c.year].stages[c.stage] ?? null;
/** El campamento de ahora. Después de la última etapa, la playa, con lo que se logró. */
export function campOf(c: Career): Camp {
  const s = stageOf(c), r = RALLIES[c.year], n = standing(c), wins = c.places.filter((p) => p === 1).length;
  return s ?? { ...r.end, brief: `${n === 1 ? 'Ganaste el rally' : n <= 3 ? `Terminaste el rally de ${n}.º, en el podio` : `Terminaste el rally de ${n}.º`}: ${r.count} etapas${wins ? `, ${wins === 1 ? 'una ganada' : `${wins} ganadas`}` : ''}${Object.keys(c.parked).length ? '' : ', con un solo carro'}. ${r.close}` };
}
/** Lo que la historia recuerda, más cómo va en la tabla. */
export const marksOf = (c: Career): Set<string> => new Set([...c.flags, ...(c.stage && standing(c) === 1 ? ['va primero'] : [])]);
export const allowed = (only: string | undefined, flags: { has(f: string): boolean }): boolean => !only || flags.has(only.replace('!', '')) !== only.startsWith('!');
export const talksOf = (c: Career): Talk[] => campOf(c).talks.filter((t) => allowed(t.only, marksOf(c)));
export const extraOf = (c: Career): Stage['extra'] => (c.extras.includes(c.stage) ? undefined : campOf(c).extra);
/** El guion de la etapa que sigue, con lo que la historia ya recuerda. */
export function taleOf(c: Career): Tale { const s = stageOf(c)!; return newTale(s.cues, s.roles, c.flags, c.kits); }
/** El guion de una etapa para correrla con amigos: quedan la ruta, el cielo y las voces. Sale lo que depende de los rivales de la historia o de lo hecho en otras etapas, y lo que nombra a quien no está corriendo. */
export function taleWith(stage: number, names: readonly string[], year: Year = 2026): Tale | null {
  const s = RALLIES[year].stages[stage];
  if (!s) return null;
  const gone = RIVALS.map((v) => v.name).filter((n) => !names.includes(n)), here = (l: Say): boolean => !gone.some((n) => l[0] === n || l[1].includes(n));
  const cues = s.cues.flatMap((c): Cue[] => {
    if (c.after || (c.only && !c.only.startsWith('!')) || 'flag' in c.when || 'aid' in c.when) return [];
    const say = c.say?.filter(here) ?? [], acts = c.acts?.filter((a) => 'sky' in a || 'chart' in a || 'quake' in a) ?? [];
    return say.length || acts.length ? [{ ...c, say, acts }] : [];
  });
  return newTale(cues, {}, [], 3);
}
/** Segundos que se deja cada frase: lo que toma leerla mientras se maneja. */
export const airtime = (line: Say): number => 2 + line[1].length / 16;
