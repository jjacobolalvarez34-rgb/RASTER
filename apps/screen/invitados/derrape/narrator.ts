// DAKART: las voces de la transmisión. Hay dos archivos junto al juego: narrador.mp3, con las primeras 78 frases de Chucho, y
// envivo.mp3, con todo lo demás de los dos. El rally trae el suyo, rally.mp3, con lo que dicen todos sus personajes, y se
// baja solo al entrar al rally. Aquí se dice dónde está cada frase y se saca solo la que se va a oír.

import { TAKES as TOLD } from './rally-takes.ts';
import { TAKES } from './takes.ts';

/** Una frase grabada: lo que dice, dónde empieza y cuánto dura, en segundos. Con `size`, va suelta en envivo.mp3 (o en rally.mp3, con `tale`) y empieza en ese byte. */
export type Clip = readonly [text: string, at: number, seconds: number, size?: number, tale?: true];
/** `nombre:` va con las noticias y `calma:` con el relato. */
export const CLIPS: Record<string, readonly Clip[]> = {
  'golpe': [['¡Uy, qué golpe!', 0.12, 1.112], ['¡Se fue contra todo!', 1.352, 1.063], ['¡Durísimo! ¡Eso tuvo que doler!', 2.534, 2.335], ['¡Accidente, accidente!', 4.99, 1.086], ['¡Cuidado! ¡Eso sonó feo!', 6.195, 1.84], ['¡No, no, no! ¡Se estrelló!', 8.156, 1.49]],
  'salto': [['¡Vuela, vuela, vuela!', 9.766, 1.076], ['¡Miren ese salto!', 10.962, 1.195], ['¡Se elevó! ¡Y aterriza de milagro!', 12.277, 2.5], ['¡Por los aires, señores!', 14.897, 1.45]],
  'lider': [['¡Tenemos líder nuevo!', 16.467, 1.35], ['¡Cambia la punta! ¡Qué carrera, señores!', 17.937, 2.565], ['¡Pasa y se va de primero!', 20.622, 1.46]],
  'pasa': [['¡Adelantó! ¡Qué maniobra!', 22.202, 1.84], ['¡Pasa por un lado y no pide permiso!', 24.162, 2.075], ['¡Pasó, pasó, pasó!', 26.357, 1.27], ['¡Gana un puesto! ¡Y va por más!', 27.747, 1.983]],
  'nombre:Nadia Vela': [['¡Nadia Vela!', 29.85, 0.794]],
  'nombre:El Tuerto': [['¡El Tuerto!', 30.764, 0.767]],
  'nombre:Ruta Marín': [['¡Ruta Marín!', 31.651, 0.869]],
  'nombre:Don Cemento': [['¡Don Cemento!', 32.64, 0.954]],
  'nombre:Las Gemelas': [['¡Las Gemelas!', 33.714, 0.882]],
  'nombre:Óxido': [['¡Óxido!', 34.716, 0.646]],
  'nombre:Kilo': [['¡Kilo!', 35.482, 0.478]],
  'gana': [['¡Bandera a cuadros! ¡Ganó, ganó, ganó! ¡Qué carrera!', 36.08, 3.62], ['¡Y cruza la meta en primer lugar! ¡Increíble!', 39.82, 2.76]],
  'llega': [['¡Llegó! ¡Cruza la meta!', 42.7, 1.605], ['¡Etapa cumplida! Y el carro entero... más o menos.', 44.425, 3.265]],
  'hito': [['¡Marca el hito y sigue de largo!', 47.81, 1.805], ['¡Otro hito para la bolsa!', 49.735, 1.405]],
  'hito1': [['¡Le falta uno solo!', 51.26, 1.36]],
  'hito0': [['¡Último hito! ¡Ahora, a la meta!', 52.74, 2.155]],
  'rapido': [['¡A fondo! ¡No quita el pie!', 55.015, 1.765], ['¡Qué velocidad, por favor!', 56.9, 1.57], ['¡Eso ya no es un carro, es un cohete!', 58.59, 2.065]],
  'fuera': [['¡Se acabó la carrera! El carro no da más.', 60.775, 2.55], ['¡Queda fuera! Qué lástima, señores.', 63.445, 2.178]],
  'abre': [['¡Muy buenas! Estamos en vivo, y ya rugen los motores en la línea de salida.', 65.742, 4.615], ['¡Bienvenidos a DAKART! Esta tierra no perdona, y hoy la van a conocer.', 70.478, 5.179], ['¡Arranca la transmisión! Todos en fila, todos mirando al horizonte.', 75.777, 4.37]],
  'entra': [['¡Estamos en vivo, y esta carrera está que arde!', 80.267, 2.98], ['¡Seguimos en carrera! Y esto todavía no tiene dueño.', 83.367, 3.143]],
  'recorta': [['¡Le está recortando! ¡Cada vez más cerca!', 86.629, 2.751], ['¡Ojo, que se le viene encima!', 89.5, 1.805], ['Ya lo ve, ya lo huele, ya casi lo tiene.', 91.425, 2.755]],
  'pegado': [['¡Ahí, ahí! Buscando por dónde pasar.', 94.3, 2.655], ['¡Qué pelea! ¡Rueda con rueda!', 97.075, 2.055], ['Se le pega, y no lo suelta.', 99.25, 1.676]],
  'calma:Nadia Vela': [['Nadia Vela.', 101.046, 0.739]],
  'calma:El Tuerto': [['El Tuerto.', 101.905, 0.677]],
  'calma:Ruta Marín': [['Ruta Marín.', 102.703, 0.772]],
  'calma:Don Cemento': [['Don Cemento.', 103.595, 0.908]],
  'calma:Las Gemelas': [['Las Gemelas.', 104.623, 0.892]],
  'calma:Óxido': [['Óxido.', 105.635, 0.597]],
  'calma:Kilo': [['Kilo.', 106.351, 0.443]],
  'punta0': [['Manda, pero le respiran en la nuca.', 106.914, 2.007], ['Va adelante, pero no puede ni parpadear.', 109.041, 2.258]],
  'punta1': [['Sigue en la punta y no mira para atrás.', 111.419, 1.939], ['Manda, y con ventaja. ¡Qué ritmo!', 113.478, 2.535], ['Se escapa, se escapa en la punta.', 116.133, 1.885]],
  'escapa': [['Se le va, se le va. Está perdiendo terreno.', 118.138, 2.655], ['Le toca remar desde atrás.', 120.913, 1.67]],
  'lejos': [['Nadie cerca, pero no afloja el paso.', 122.703, 2.23], ['Paciencia, que esta carrera es larga.', 125.053, 2.275]],
  'quien': [['Atentos a ese carro, que viene con todo.', 127.448, 2.105], ['Vean cómo maneja sobre esta tierra.', 129.673, 2.085], ['Tragando polvo y pidiendo más.', 131.878, 1.975]],
  'quieto': [['¿Y qué pasa ahí? Ese carro no se mueve.', 133.973, 2.405], ['Se quedó en plena ruta.', 136.498, 1.58]],
  'nosale': [['Todos se fueron, y ese carro sigue en la salida.', 138.198, 2.72], ['¡Arranque, arranque, que la carrera es para allá!', 141.038, 2.655]],
  'orden': [['Así va la tabla, y todavía falta mucho.', 143.813, 2.401]],
  'mesa': [['Mi abuela maneja más despacio, pero llega siempre. ¡Respeten a las abuelas!', 146.334, 4.77], ['¿Saben qué hay en esta ruta? Tierra. ¿Y después? ¡Más tierra!', 151.224, 3.913], ['Yo una vez corrí una de estas. Llegué de noche... ¡del día siguiente!', 155.257, 3.916], ['Si usted también quiere correr, junte a sus amigos y abran una sala en DAKART.', 159.294, 3.816], ['Un saludo a los mecánicos, que duermen menos que este narrador.', 163.23, 3.087], ['Aquí sufre la suspensión, sufre el motor, ¡y sufro yo, señores!', 166.436, 4.338]],
};

/** Quién dijo qué: 0 es Chucho y 1 es Marisol. */
const FOUND = new Map<string, Clip>();
for (const list of Object.values(CLIPS)) for (const c of list) if (!FOUND.has(`0|${c[0]}`)) FOUND.set(`0|${c[0]}`, c);
for (const [who, text, at, size, seconds] of TAKES) FOUND.set(`${who}|${text}`, [text, at, seconds, size]);
/** La grabación de una frase, si la hay. */
export const take = (who: number, text: string): Clip | undefined => FOUND.get(`${who}|${text}`);
/** Lo mismo en el rally, donde cada quien va por su nombre. */
const STORY = new Map<string, Clip>(TOLD.map(([who, text, at, size, seconds]) => [`${who}|${text}`, [text, at, seconds, size, true]]));
export const told = (who: string, text: string): Clip | undefined => STORY.get(`${who}|${text}`);

/** Un pedazo de sonido listo para oírse. `radio`: suena como por el radio del carro. `seat`: de quién es el puesto en la cabina. `rest`: el silencio que deja después. */
export interface Bit { buf: AudioBuffer; from: number; long: number; radio?: boolean; seat?: 0 | 1; rest?: number }
let tape: Promise<AudioBuffer | null> | null = null, lost = false, ready: AudioBuffer | null = null, pack: ArrayBuffer | null = null, story: ArrayBuffer | null = null, asked = false;
const near = new Map<string, AudioBuffer>();
const get = (name: string): Promise<ArrayBuffer | null> => fetch(new URL(name, location.href)).then((r) => (r.ok ? r.arrayBuffer() : null));
/** Baja las grabaciones una sola vez. Si no se puede, la transmisión sigue en letras. */
export function loadVoice(ctx: BaseAudioContext): Promise<AudioBuffer | null> {
  return (tape ??= Promise.all([get('narrador.mp3'), get('envivo.mp3')]).then(async ([a, b]) => { pack = b; return (ready = a && b ? await ctx.decodeAudioData(a) : null); }).catch(() => null).then((v) => { lost = !v; return v; }));
}
export const voiceTape = (): AudioBuffer | null => ready;
/** Se intentó cargar la grabación y no se pudo. */
export const voiceLost = (): boolean => lost;
/** Baja las voces del rally una sola vez. Si no se pudo, se vuelve a pedir la próxima vez que se entre. */
export function loadStory(): void {
  if (asked) return;
  asked = true;
  void get('rally.mp3').then((b) => { story = b; asked = !!b; }).catch(() => { asked = false; });
}
export const storyTape = (): boolean => !!story;
/** Prepara lo que se va a decir. Lo que ya se oyó hace poco sale de una vez; lo demás toma unos milisegundos. */
export function bits(ctx: BaseAudioContext, clips: readonly Clip[]): Promise<Bit[]> {
  return Promise.all(clips.map(async (c): Promise<Bit | null> => {
    const [, at, long, size, tale] = c, from = tale ? story : pack, key = `${tale ? 'r' : ''}${at}`;
    if (!size) return ready && { buf: ready, from: at, long };
    let buf = near.get(key);
    if (!buf) {
      if (!from) return null;
      buf = await ctx.decodeAudioData(from.slice(at, at + size));
      if (near.size > 30) near.delete(near.keys().next().value!);
      near.set(key, buf);
    }
    return { buf, from: 0, long: Math.min(long, buf.duration) };
  })).then((all) => all.filter((b) => !!b));
}
