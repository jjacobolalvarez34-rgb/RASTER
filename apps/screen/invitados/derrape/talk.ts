// DAKART: quienes narran la transmisión. Miran la carrera y dicen lo que pasa, en letras siempre. Quien relata tiene además
// su voz grabada (narrator.ts): ahí las frases son las de la grabación, para que lo escrito sea lo que se oye.

import { carById } from '../../../../packages/games/derrape/cars.ts';
import { countryById } from '../../../../packages/games/derrape/flags.ts';
import { along, rank, type Race, type RaceEvent } from '../../../../packages/games/derrape/race.ts';
import { rng } from '../../../../packages/games/derrape/util.ts';
import type { Cam } from './broadcast.ts';
import { CLIPS, type Clip } from './narrator.ts';

/** Quien relata y quien comenta. */
/** Los dos de la cabina y, en el rally, Doña Berta. */
export const HOSTS = ['Chucho Ibáñez', 'Marisol Duarte', 'Doña Berta'] as const;
export interface Line { who: 0 | 1 | 2; text: string; clips?: readonly Clip[] }
/** Lo que responde quien comenta a cada frase de la cabina (`mesa`), en el mismo orden. */
export const REPLY = ['Tu abuela habría ganado esta etapa, Chucho.', 'Doce años narrando para llegar a esa conclusión.', 'Y en la meta todavía lo están esperando.', 'Eso sí: el que se estrelle paga el almuerzo.', 'Y trabajan más que este narrador, también.', 'El único que no sufre es el que va de primero.'];
const PLACES = ['primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo', 'undécimo', 'duodécimo', 'decimotercero', 'decimocuarto', 'decimoquinto', 'decimosexto', 'decimoséptimo', 'decimoctavo', 'decimonoveno', 'vigésimo'];
/** Los países que se nombran con artículo: "del Perú". */
const OF: Record<string, string> = { ecuador: 'del Ecuador', peru: 'del Perú', uruguay: 'del Uruguay', paraguay: 'del Paraguay', brasil: 'del Brasil', japon: 'del Japón', eeuu: 'de los Estados Unidos' };
const from = (id: string): string => OF[id] ?? `de ${countryById(id).name}`;
const meters = (m: number): string => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} metros` : m < 1500 ? 'un kilómetro' : `${Math.round(m / 1000)} kilómetros`);

/** Lo que hay que mostrar ya: a quién y por qué. */
export interface Hot { who: number; why: 'golpe' | 'fuera' | 'adelanta' | 'hito' }

export class Talk {
  private line: Line | null = null;
  private hold = 0;
  private wait: { line: Line; until: number }[] = [];
  private readonly met = new Set<number>();
  private readonly told = new Map<string, number>();
  private readonly used = new Map<string, Set<number>>();
  private readonly dice: () => number;
  private clock = 0;
  private quiet = 0;
  /** El orden que ya se contó, el que parece haber cambiado y desde cuándo. */
  private order: number[] = [];
  private maybe: { key: string; since: number } = { key: '', since: 0 };
  /** Distancia de cada carro al de adelante hace un rato, para saber quién le recorta a quién. */
  private gaps: number[] = [];
  private gapT = -99;
  private still: number[] = [];
  /** Noticia para la cámara. Quien la lee la borra. */
  hot: Hot | null = null;
  /** Hay grabación y se puede oír. */
  voiced = false;
  constructor(seed: number) { this.dice = rng(seed + 77); }
  get now(): Line | null { return this.hold > 0 ? this.line : null; }
  /** Escoge una frase sin repetir ninguna hasta haberlas dicho todas. */
  private one(key: string, list: string[]): string {
    let u = this.used.get(key);
    if (!u) this.used.set(key, (u = new Set()));
    if (u.size >= list.length) u.clear();
    const left = list.map((_, i) => i).filter((i) => !u.has(i)), i = left[Math.floor(this.dice() * left.length)]!;
    u.add(i);
    return list[i]!;
  }
  /** Pone una frase en la fila. Lo que no alcance a decirse en `keep` segundos ya no viene al caso. */
  private say(who: 0 | 1, text: string, keep = 5, first = false, clips?: readonly Clip[]): void {
    const q = { line: { who, text, ...(clips ? { clips } : {}) }, until: this.clock + keep };
    // Una noticia corta lo que se estuviera diciendo.
    if (first) { this.wait.unshift(q); if (this.hold > 0.6) this.hold = 0; } else this.wait.push(q);
    if (this.wait.length > 3) this.wait.pop();
  }
  /** Lo dice quien relata: con la grabación de `key` si se puede oír; si no, con una frase de la lista. El nombre se oye solo si está grabado. */
  private call(key: string, name: string, list: string[], keep = 5, first = false, loud = true): void {
    const bank = this.voiced ? CLIPS[key] : undefined;
    if (!bank) return this.say(0, this.one(key, list), keep, first);
    const text = this.one(`voz ${key}`, bank.map((c) => c[0])), clip = bank.find((c) => c[0] === text)!, own = name ? CLIPS[`${loud ? 'nombre' : 'calma'}:${name}`]?.[0] : undefined;
    this.say(0, name ? `${loud ? `¡${name}!` : `${name}.`} ${text}` : text, keep, first, own ? [own, clip] : [clip]);
  }
  /** Un rato con los dos en la cabina: uno suelta algo y la otra le contesta. */
  private desk(): void {
    const bank = CLIPS.mesa!, text = this.one('mesa', bank.map((c) => c[0])), n = bank.findIndex((c) => c[0] === text);
    this.wait = [];
    this.say(0, text, 6, false, this.voiced ? [bank[n]!] : undefined);
    this.say(1, REPLY[n]!, 14);
  }
  /** Para no repetir lo mismo a cada rato. */
  private due(key: string, gap: number): boolean {
    if (this.clock - (this.told.get(key) ?? -1e9) < gap) return false;
    this.told.set(key, this.clock);
    return true;
  }
  open(r: Race): void {
    const place = r.track.map.name, n = r.racers.length, by = byRank(r), a = r.racers[by[0]!]!, b = r.racers[by[1] ?? 0]!;
    this.order = by;
    if (r.time < 1) this.call('abre', '', [`Muy buenas. Estamos en vivo desde ${place}, y ya están en la línea ${n === 1 ? 'para salir' : `los ${n} equipos`}.`, `Bienvenidos a ${place}. ${n === 1 ? 'Un solo equipo contra el reloj.' : `${n} equipos, una sola meta.`}`, `Arranca la transmisión desde ${place}. Se oyen los motores hasta aquí arriba.`], 9);
    else this.call('entra', '', n === 1 ? [`En vivo desde ${place}. Acompañamos a ${a.name} en esta etapa.`, `Nos unimos a ${a.name}, que corre solo contra el reloj en ${place}.`] : [`En vivo desde ${place}. Manda ${a.name}, y detrás viene ${b.name}.`, `Nos unimos a la carrera: ${a.name} va de líder, con ${b.name} a ${meters(along(r, a) - along(r, b))}.`, `Seguimos en ${place} con ${a.name} en la punta.`], 9);
    this.say(1, this.one('saluda', ['Y hoy el terreno no perdona a nadie, Chucho.', 'Esto no se gana corriendo: se gana llegando.', 'El que no lea bien el camino se queda en la mitad.', 'Buen día para correr, y mal día para equivocarse.']), 12);
  }
  /** Entró un plano nuevo: se cuenta quién es y cómo va, con lo que está pasando en ese momento. */
  cut(r: Race, cam: Cam, who: number): void {
    const a = r.racers[who]!, car = carById(a.car.spec.id).name, by = byRank(r), p = by.indexOf(who), v = Math.round(Math.hypot(a.car.vx, a.car.vz) * 3.6), t = this.still[who] ?? 0;
    if (cam === 'estudio') { if (r.time > 5) this.desk(); return; }
    if (a.out) return;
    if (t > 3 && r.time > 3) { this.stopped(r, who); return; }
    if (!this.met.has(who)) {
      this.met.add(who);
      this.call('quien', a.name, r.racers.length > 1 && r.time > 8 ? [`${a.name}, ${from(a.land)}, va ${PLACES[p]} con el ${car}.`, `Este es ${a.name}, ${from(a.land)}: ${PLACES[p]} en el ${car}.`, `En el ${/(prim|terc)ero$/.test(PLACES[p]!) ? PLACES[p]!.slice(0, -1) : PLACES[p]} lugar, ${a.name}, con los colores ${from(a.land)}.`] : [`Ahí tienen a ${a.name}, ${from(a.land)}, al volante del ${car}.`, `${a.name} trae el ${car}, representando a ${countryById(a.land).name}.`], 4, false, false);
      if (this.dice() < 0.5) this.say(1, this.about(a.car.spec.id), 9);
      return;
    }
    if (this.quiet < 1.6 || r.time < 5) return;
    if (v > 145 && this.due(`rapido${who}`, 25)) return this.call('rapido', a.name, [`¡${v} kilómetros por hora para ${a.name}!`, `${a.name} a fondo: ${v} por hora sobre esta tierra.`, `Ahí va ${a.name}, a ${v}. No quita el pie.`], 3);
    if (a.health < 45 && this.due(`mal${who}`, 40)) return this.say(1, this.one('mal', [`Ese carro de ${a.name} viene muy golpeado. Le toca parar.`, `Miren la lata de ${a.name}. Así no llega.`, `${a.name} viene soltando humo. Mala señal.`]));
    if (this.gap(r, who, by, p)) return;
    if (cam === 'helicoptero' && this.due('heli', 45)) this.say(1, this.one('heli', ['Qué imagen nos trae el helicóptero. Miren el tamaño de esta tierra.', 'Desde el helicóptero se ve clarito: el polvo cuenta toda la historia.', 'Desde arriba parece fácil. Abajo no se ve ni la trompa del carro.', 'El helicóptero no se le despega.']));
    else if (cam === 'abordo' && this.due('abordo', 45)) this.say(1, this.one('abordo', [`Vamos a bordo con ${a.name}. Así se siente cada piedra.`, 'Miren cómo trabaja esa suspensión.', `Esto es lo que ve ${a.name}. Ahora imagínenselo por horas.`]));
    else this.goal(r, who);
  }
  /** Cómo va contra el de adelante, comparado con hace unos segundos. */
  private gap(r: Race, who: number, by: number[], p: number): boolean {
    if (r.racers.length < 2 || !this.due(`dif${who}`, 16)) return false;
    const a = r.racers[who]!, far = along(r, a);
    if (!p) { const b = r.racers[by[1]!]!, g = far - along(r, b); this.call(g < 45 ? 'punta0' : 'punta1', a.name, g < 45 ? [`${a.name} manda, pero ${b.name} le respira en la nuca.`, `Nada de ventaja: ${b.name} viene pegado a ${a.name}.`] : [`${a.name} sigue adelante, con ${meters(g)} sobre ${b.name}.`, `La punta es de ${a.name}. ${b.name}, a ${meters(g)}.`, `${meters(g)[0]!.toUpperCase()}${meters(g).slice(1)} de ventaja para ${a.name}.`], 5, false, false); return true; }
    const b = r.racers[by[p - 1]!]!, g = along(r, b) - far, was = this.gaps[who];
    if (b.out || b.finish) return false;
    if (was !== undefined && was - g > 25) this.call('recorta', a.name, [`${a.name} le está recortando a ${b.name}: ya lo tiene a ${meters(g)}.`, `¡Ojo con ${a.name}! Venía a ${meters(was)} de ${b.name} y ahora está a ${meters(g)}.`, `${b.name} ya debe estar viendo a ${a.name} en el espejo.`]);
    else if (was !== undefined && g - was > 25) this.call('escapa', a.name, [`${b.name} se le escapa a ${a.name}: ${meters(g)} de diferencia.`, `${a.name} va perdiendo terreno. ${b.name} ya le saca ${meters(g)}.`], 5, false, false);
    else this.call(g < 45 ? 'pegado' : 'lejos', a.name, g < 45 ? [`${a.name} va pegado a ${b.name}, buscando por dónde pasar.`, `Qué pelea entre ${a.name} y ${b.name} por el ${p}.º lugar.`] : [`${a.name} corre ${PLACES[p]}, a ${meters(g)} de ${b.name}.`, `Entre ${b.name} y ${a.name} hay ${meters(g)}.`], 5, false, g < 45);
    return true;
  }
  /** Hacia dónde va, en la Travesía. */
  private goal(r: Race, who: number): void {
    const a = r.racers[who]!, list = r.track.world?.hitos, n = who ? a.passed : (r.trek?.next ?? 0), h = list?.[n];
    if (!h || !this.due(`meta${who}`, 30)) return;
    const far = Math.hypot(h.x - a.car.x, h.z - a.car.z);
    this.say(1, far < 260 ? `${a.name} ya tiene a la vista ${h.name}.` : this.one('rumbo', [`${a.name} busca ${h.name}. Le quedan ${meters(far)} en línea recta.`, `El que sigue para ${a.name} es ${h.name}, a ${meters(far)}.`]));
  }
  private stopped(r: Race, who: number): void {
    const a = r.racers[who]!, start = Math.hypot(a.car.x - (r.camp[who]?.x ?? 1e9), a.car.z - (r.camp[who]?.z ?? 0)) < 60;
    if (!this.due(`quieto${who}`, 9)) return;
    this.met.add(who);
    if (a.fix > 0.3) this.say(1, this.one('taller', [`${a.name} está en el taller. Los mecánicos vuelan.`, `Parada para ${a.name}. Diez segundos que valen oro.`]));
    else if (start) {
      const list = [`${a.name} sigue quieto en la salida. ¿Qué pasa con ${countryById(a.land).name}?`, `Todos se fueron, menos ${a.name}.`, `El ${carById(a.car.spec.id).name} de ${a.name} está prendido, pero no arranca. Raro.`, `Mientras los demás tragan polvo, ${a.name} mira el paisaje.`, `Yo creo que ${a.name} se fue por un café.`, `Se le va la carrera a ${a.name}. Ya le sacan ${meters(along(r, r.racers[byRank(r)[0]!]!) - along(r, a))}.`];
      if (this.dice() < 0.5) this.call('nosale', a.name, list, 6, false, false); else this.say(1, this.one('nosale', list), 6);
    } else this.call('quieto', a.name, [`${a.name} está detenido. Vamos a ver si puede seguir.`, `Se quedó ${a.name} en plena ruta.`, `${a.name} no se mueve. Puede estar mirando el mapa.`], 6, false, false);
  }
  private about(id: string): string {
    return ({ colibri: 'El Colibrí es liviano y noble: perdona casi todo.', mula: 'La Mula no esquiva las piedras: las cuenta.', grillo: 'El Grillo es una cosita de nada, pero por lo angosto no hay quién lo alcance.', lince: 'El Lince es pura mordida: barro, nieve, lo que le pongan.', tapir: 'El Tapir no gana en la recta, pero siempre llega.', avispa: 'La Avispa vuela en lo plano. En lo roto, hay que llevarla con cariño.', sapo: 'Ese Sapo salta donde los demás frenan.', buitre: 'Miren el capó del Buitre: ahí adentro hay seis cilindros con muchas ganas.', toro: 'El Toro es un camión, sí. Y va a la misma velocidad que los demás.', cometa: 'El Cometa nació para subir montañas. Es el más rápido, y el más delicado.', mamut: 'El Mamut no busca la ruta: la hace. Miren el tamaño de esas llantas.', condor: 'El Cóndor es un prototipo hecho para esto. En lo roto no hay otro igual.', zorro: 'El Zorro va pegado al piso, y la cola nunca se le queda quieta.', iguana: 'La Iguana trepa por donde los demás ni miran.', armadillo: 'Sí, es una furgoneta. Y no, no viene a entregar nada.' } as Record<string, string>)[id] ?? 'Buen carro para esta tierra.';
  }
  on(e: RaceEvent, r: Race): void {
    const name = (n: number): string => r.racers[n]?.name ?? '', own = e.type === 'hito' || e.type === 'meta' ? (e.who ?? 0) : 0, me = name(own);
    if (e.type === 'choque' && e.hard > 6.5 && r.racers[e.who]!.down <= 0 && this.due(`choque${e.who}`, 10) && this.due('choque', 3.5)) {
      this.hot = { who: e.who, why: 'golpe' };
      this.call('golpe', name(e.who), [`¡Uy, qué golpe el de ${name(e.who)}!`, `¡Se fue contra todo ${name(e.who)}!`, `¡Durísimo ese golpe de ${name(e.who)}!`, `¡Accidente! ${name(e.who)} se estrelló.`, `¡Cuidado, ${name(e.who)}! Eso sonó feo.`], 3, true);
      if (this.dice() < 0.6) this.say(1, r.racers[e.who]!.health < 40 ? this.one('golpe2', ['Ese carro quedó muy mal.', 'No sé si pueda seguir así.']) : this.one('golpe3', ['El carro aguanta. Menos mal.', 'Eso le va a costar tiempo.', 'Se confió, y esta tierra cobra.']), 7);
    } else if (e.type === 'salto' && e.time > 0.9 && this.due('salto', 10)) this.call('salto', me, [`¡Vuela ${me}! ${e.time.toFixed(1).replace('.', ',')} segundos en el aire.`, `¡Miren ese salto de ${me}!`, `¡Se elevó ${me}! Y cae parado.`], 2.5, true);
    else if (e.type === 'derrape' && e.meters > 45 && this.due('derrape', 18)) this.say(1, this.one('derrape', [`Qué derrape de ${me}: ${e.meters} metros de lado.`, `${e.meters} metros cruzado, ${me}. Eso no se enseña.`]), 3);
    else if (e.type === 'fuera') { this.hot = { who: e.who, why: 'fuera' }; this.call('fuera', e.name, [`Se acabó la carrera para ${e.name}. El carro no da más.`, `¡Queda fuera ${e.name}! Qué lástima.`], 6, true); }
    else if (e.type === 'hito') { this.hot = { who: own, why: 'hito' }; this.call(e.left > 1 ? 'hito' : `hito${e.left}`, me, [e.left ? `${me} marca ${e.name}. ${e.left === 1 ? 'Le falta uno solo.' : `Le faltan ${e.left}.`}` : `¡Último hito para ${me}! Ahora, a la meta.`], 5, true); }
    else if (e.type === 'reparado') this.say(1, this.one('nuevo', ['Diez segundos y como nuevo. Buen trabajo de los mecánicos.', `Listo ${me}. Ese carro quedó de estreno.`]), 4);
    else if (e.type === 'gasolina' && this.due('gasolina', 40)) this.say(1, `Ojo, que a ${me} se le acaba la gasolina.`, 5);
    else if (e.type === 'meta') { this.hot = { who: own, why: 'hito' }; this.call(e.place === 1 && !r.solo ? 'gana' : 'llega', me, [e.place === 1 && !r.solo ? `¡Bandera a cuadros! ¡Gana ${me}, ${from(r.racers[own]!.land)}!` : `¡Llegó ${me}! ${r.solo ? 'Etapa cumplida.' : `Termina ${PLACES[e.place - 1]}.`}`], 9, true); }
  }
  /** Mira quién adelantó a quién. Un cambio cuenta cuando se sostiene un momento. */
  private watch(r: Race): void {
    const by = byRank(r), key = by.join();
    if (r.time < 6 || this.order.length !== by.length) { this.order = by; return; }
    if (key === this.order.join()) { this.maybe.key = ''; return; }
    if (this.maybe.key !== key) { this.maybe = { key, since: this.clock }; return; }
    if (this.clock - this.maybe.since < 1.3) return;
    const up = by.find((n, i) => { const j = this.order.indexOf(n), a = r.racers[n]!; return i < j && !a.out && !a.finish && !r.racers[this.order[i]!]!.out; });
    const past = up === undefined ? undefined : by[by.indexOf(up) + 1];
    this.order = by;
    if (up === undefined || past === undefined || !this.due('pasa', 6)) return;
    const a = r.racers[up]!, b = r.racers[past]!, p = by.indexOf(up);
    this.hot = { who: up, why: 'adelanta' };
    this.call(p ? 'pasa' : 'lider', a.name, p ? [`¡${a.name} pasa a ${b.name}! Ahora es ${PLACES[p]}.`, `¡Adelantó ${a.name}! Le quita el ${p + 1}.º lugar a ${b.name}.`, `${b.name} no pudo aguantar: pasa ${a.name}.`] : [`¡Tenemos líder nuevo! ${a.name} pasa a ${b.name}.`, `¡Cambia la punta! Ahora manda ${a.name}, ${from(a.land)}.`], 4, true);
  }
  /** Si hace rato nadie dice nada, se cuenta cómo va la carrera. */
  private fill(r: Race, who: number): void {
    if (r.time < 5) return;
    if ((this.still[who] ?? 0) > 3 && !r.racers[who]!.finish && !r.racers[who]!.out) return this.stopped(r, who);
    const by = byRank(r), kind = this.dice();
    if (r.racers.length > 1 && kind < 0.45 && this.gap(r, who, by, by.indexOf(who))) return;
    if (r.racers.length > 2 && kind < 0.7 && this.due('orden', 35)) { const [a, b, c] = by.map((n) => r.racers[n]!.name); return this.call('orden', '', [`Así van: ${a}, ${b} y ${c}.`, `El podio, por ahora: ${a}, ${b} y ${c}.`, `Primero ${a}, segundo ${b}, tercero ${c}. Y falta mucho.`]); }
    if (kind < 0.85) this.goal(r, who);
    if (!this.wait.length && this.due('dato', 20)) this.say(1, this.one('dato', [r.track.world ? 'Cada quien escogió su ruta. En la meta se sabrá quién leyó mejor el mapa.' : 'En estas curvas, el que frena tarde paga caro.', 'Hay que cuidar las llantas: lo que se gana corriendo se pierde en el taller.', 'Con esta luz el terreno engaña. Parece plano y no lo es.', 'Aquí la gente viene desde lejos a ver pasar el polvo.', 'Este es el momento de la carrera en que la cabeza pesa más que el pie.', 'Los equipos están pegados a la radio.']));
  }
  /** `who`: a quién se está viendo. */
  step(r: Race, who: number, dt: number): void {
    this.clock += dt;
    r.racers.forEach((a, n) => { this.still[n] = Math.hypot(a.car.vx, a.car.vz) < 1.5 ? (this.still[n] ?? 0) + dt : 0; });
    this.watch(r);
    if (this.clock - this.gapT > 12) { this.gapT = this.clock; const by = byRank(r); by.forEach((n, i) => { if (i) this.gaps[n] = along(r, r.racers[by[i - 1]!]!) - along(r, r.racers[n]!); }); }
    if (this.hold > 0) { this.hold -= dt; this.quiet = 0; return; }
    this.quiet += dt;
    while (this.wait.length && this.wait[0]!.until < this.clock) this.wait.shift();
    if (!this.wait.length && this.quiet > 3.5) this.fill(r, who);
    if (!this.wait.length || this.quiet < 0.35) return;
    this.line = this.wait.shift()!.line;
    // Lo que se demora en leerse con calma.
    this.hold = this.line.clips ? this.line.clips.reduce((s, c) => s + c[2] + 0.06, 0.35) : 1.2 + this.line.text.length * 0.056;
  }
}
/** Los carros, del primero al último. */
export const byRank = (r: Race): number[] => r.racers.map((_, n) => n).sort((a, b) => rank(r, a) - rank(r, b) || a - b);

/** Voces del equipo en español, solo las que funcionan sin internet. */
function voices(): SpeechSynthesisVoice[] {
  try { return speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith('es')); } catch { return []; }
}
export function speak(l: Line): void {
  const list = voices();
  if (!list.length) return;
  const u = new SpeechSynthesisUtterance(l.text), other = list.find((v) => v.name !== list[0]!.name);
  u.voice = l.who && other ? other : list[0]!;
  u.lang = u.voice.lang;
  u.rate = l.who ? 1.12 : 1.25;
  u.pitch = l.who ? (other ? 0.95 : 0.7) : 1.08;
  u.volume = 0.95;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
/** Detiene la voz del equipo, o la suelta donde iba. */
export function wait(on: boolean): void { try { if (on) speechSynthesis.pause(); else speechSynthesis.resume(); } catch { /* este navegador no tiene voz */ } }
export function hush(): void { try { speechSynthesis.cancel(); } catch { /* este navegador no tiene voz */ } }
