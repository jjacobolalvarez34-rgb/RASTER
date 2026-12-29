// DAKART: el final del rally (D-187). En la última playa, frente al mar: el resumen de las catorce etapas, la despedida de
// cada rival junto a su carro, el podio de la tabla general, Doña Berta y el cierre. Se graba en vivo dentro del juego, con
// los carros como llegaron. Lo que dicen los rivales y Berta ya estaba grabado; lo que falta por grabar sale en letras.

import { DAYS, table, type Career } from '../../../../packages/games/derrape/career.ts';
import { carById } from '../../../../packages/games/derrape/cars.ts';
import { countryById, flagSvg } from '../../../../packages/games/derrape/flags.ts';
import { park, type Race } from '../../../../packages/games/derrape/race.ts';
import { airtime, talksOf, voiceOf, type Talk } from '../../../../packages/games/derrape/rally.ts';
import { gridHeight } from '../../../../packages/games/derrape/track.ts';
import { clamp, smooth } from '../../../../packages/games/derrape/util.ts';
import type { Tv } from './broadcast.ts';
import type { V3 } from './gl.ts';
import { dakartLogo } from './logo.ts';
import { told, type Clip } from './narrator.ts';

export type Moment = 'playa' | 'cuentas' | 'gente' | 'podio' | 'berta' | 'fin';
export interface Words { who: string; text: string; clip?: Clip }
/** Un corte. En `gente`, `who` es el carro del que se despide; en `podio`, el que sube, y `place` su puesto. */
export interface Beat { scene: Moment; shot: number; seconds: number; who: number; place?: number; say: Words[] }

const said = (who: string, text: string): Words => { const clip = told(who, text); return { who, text, ...(clip ? { clip } : {}) }; };
export const lasts = (l: Words): number => (l.clip ? l.clip[2] + 0.55 : airtime([l.who, l.text]));
const sum = (l: readonly Words[]): number => l.reduce((n, v) => n + lasts(v), 0);
/** Quién es cada nombre de la tabla en la carrera. */
const seat = (r: Race, name: string): number => (name === 'yo' ? 0 : r.racers.findIndex((a, n) => n > 0 && a.name === name));
/** Los tres primeros de la tabla general, en orden. */
export const topThree = (r: Race, c: Career): number[] => table(c).map((q) => seat(r, q.name)).filter((n) => n >= 0).slice(0, 3);
/** Nadia es la rival de toda la historia: se despide de última. */
const lastWord = (t: Talk): number => (t.who === 'Nadia Vela' ? 1 : 0);

export function program(r: Race, c: Career): Beat[] {
  const talks = talksOf(c), name = (n: number): string => r.racers[n]!.name, top = topThree(r, c), mine = table(c).findIndex((q) => q.name === 'yo') + 1;
  const beat = (scene: Moment, least: number, say: Words[], more: Partial<Beat> = {}): Beat => ({ scene, shot: 0, who: 0, say, ...more, seconds: Math.max(least, sum(say) + 0.6) });
  const people = talks.filter((t) => seat(r, t.who) > 0).sort((a, b) => lastWord(a) - lastWord(b));
  const call = (place: number): Words[] => {
    const n = top[place - 1]!, me = !n;
    if (place === 3) return [said('chucho', 'Y ahora sí, al podio.'), said('chucho', me ? '¡En el tercer lugar, tú!' : `En el tercer lugar, ${name(n)}.`)];
    if (place === 2) return [said('chucho', me ? '¡En el segundo, tú!' : `En el segundo, ${name(n)}.`)];
    return [said('chucho', 'Y quien gana el DAKART, después de catorce etapas…'), said('chucho', me ? `¡Eres tú, con el ${carById(c.car).name}!` : `¡${name(n)}!`), ...(mine > 3 ? [said('marisol', `Y hay que decirlo: llegaste de ${mine}.º. De todos los que han salido, casi nadie llega.`)] : [])];
  };
  const berta = talks.find((t) => t.who === 'berta');
  return [
    beat('playa', 7, [said('chucho', 'Ocho salieron de la primera playa y ocho llegaron a la última.')]),
    beat('cuentas', 9, [said('marisol', 'Catorce etapas. Por todo esto pasaste.')]),
    ...people.map((t, shot) => beat('gente', 4, t.lines.map((l) => said(t.who, l)), { shot, who: seat(r, t.who) })),
    ...[3, 2, 1].filter((p) => top.length >= p).map((place, shot) => beat('podio', place === 1 ? 11 : 5, call(place), { shot, place, who: top[place - 1]! })),
    ...(berta ? [beat('berta', 6, berta.lines.map((l) => said('berta', l)))] : []),
    beat('fin', 8, [said('chucho', 'Esto fue el DAKART. Nos vemos en la próxima largada.')]),
  ];
}
/** Lo que quedó de las catorce etapas. */
export function tally(c: Career): { place: number; won: number; helped: number; cars: number; time: number } {
  return { place: table(c).findIndex((q) => q.name === 'yo') + 1, won: c.places.filter((p) => p === 1).length, helped: new Set(c.flags.filter((f) => f.startsWith('ayudó '))).size, cars: Object.keys(c.parked).length + 1, time: c.clock.yo ?? 0 };
}
export const longTime = (s: number): string => { const t = Math.round(s), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60); return `${h ? `${h} h ` : ''}${m} min ${String(t % 60).padStart(2, '0')} s`; };

/** Dónde queda alguien de pie junto a su carro, en su carpa de la meta. */
export function beside(r: Race, n: number, side: 1 | -1 = 1): { x: number; y: number; z: number; rot: number } {
  const p = r.arrival!.parking[n]!, x = p.x + Math.sin(p.rot) * 0.9 - Math.cos(p.rot) * 1.75 * side, z = p.z + Math.cos(p.rot) * 0.9 + Math.sin(p.rot) * 1.75 * side;
  return { x, y: gridHeight(r.track, x, z), z, rot: p.rot + 0.5 * side };
}
/** Dónde está la cámara a los `s` segundos de un corte. */
export function frameOf(r: Race, b: Beat, s: number): Tv {
  const a = r.arrival!, k = clamp(s / b.seconds, 0, 1), over = (q: V3, up: number): V3 => [q[0], Math.max(q[1], gridHeight(r.track, q[0], q[2]) + up), q[2]];
  if (b.scene === 'gente' || b.scene === 'berta') {
    const p = beside(r, b.who, b.scene === 'berta' ? -1 : 1), turn = p.rot + (b.shot % 2 ? 0.34 - k * 0.16 : -0.3 + k * 0.16), far = 3.5 - k * 0.45;
    // Queda a un lado del cuadro: el letrero con su nombre va al otro.
    const x = p.x + Math.sin(turn) * far, z = p.z + Math.cos(turn) * far, off = 0.55;
    return { cam: 'bajo', who: b.who, eye: over([x, p.y + 1.55, z], 1.1), look: [p.x - Math.cos(turn) * off, p.y + 1.28, p.z + Math.sin(turn) * off], fov: 0.8 };
  }
  if (b.scene === 'podio') {
    const p = a.all.find((q) => q.what === 'podio')!, C = Math.cos(p.rot), S = Math.sin(p.rot), at = (q: V3): V3 => [p.x + C * q[0] + S * q[2], p.y + q[1], p.z - S * q[0] + C * q[2]];
    if (b.place !== 1) { const x = b.place === 3 ? 1.75 : -1.75; return { cam: 'grua', who: b.who, eye: over(at([x * 0.4, 2.5, 6.4 - k]), 1.2), look: at([x, 2.35, -0.6]), fov: 0.72 }; }
    // Quien gana: primero de cerca, y después se abre para que se vea todo.
    const wide = smooth(0.42, 0.85, k);
    return { cam: 'grua', who: b.who, eye: over(at([-2.6 + k * 4.4, 2.5 + wide * 1.7, 5.6 + wide * 6]), 1.2), look: at([0, 2.7 + wide * 0.5, -0.6]), fov: 0.74 };
  }
  // Vuelos: sobre la meta al llegar, a lo largo de la calle en las cuentas, y mar adentro para despedirse.
  const g = a.arch, sin = Math.sin(g.rot), cos = Math.cos(g.rot), at = (d: number, f: number, y: number): V3 => [g.x + sin * f + cos * d, g.y + y, g.z + cos * f - sin * d];
  const [eye, look] = b.scene === 'playa' ? [at(-26 + k * 14, -58 + k * 46, 25 - k * 6), at(0, 60 + k * 40, 0)] : b.scene === 'cuentas' ? [at(40, -10 + k * 60, 20), at(-6, 60 + k * 40, 0)] : [at(-9 + k * 6, 20 - k * 62, 12 + k * 26), at(0, 130, 6)];
  return { cam: 'dron', who: 0, eye: over(eye, 7), look, fov: 0.95 };
}

export interface Desk {
  say(l: Words | null): void;
  keys(): string;
  /** Quiénes ya subieron al podio, de los tres primeros de la tabla. */
  award(order: number[], called: number): void;
  /** Papelillo sobre un puesto del podio. */
  confetti(place: number, amount: number): void;
  cheer(level: number): void;
  end(): void;
}
/** Tiene los mismos botones que la presentación de una etapa: B pasa a lo que sigue y Enter la cierra. */
export class Ceremony {
  tv: Tv;
  readonly beats: Beat[];
  readonly whole = false;
  private readonly box = document.createElement('div');
  private readonly el: Record<'title' | 'place' | 'sub' | 'card' | 'flag' | 'name' | 'car' | 'sum' | 'step' | 'nth' | 'who' | 'what' | 'end' | 'talk' | 'host' | 'text' | 'skip' | 'black', HTMLElement>;
  private readonly order: number[];
  private n = 0;
  private age = 0;
  private line: Words | null = null;
  private over = false;
  private rain = 0;

  constructor(private readonly r: Race, private readonly c: Career, private readonly host: Desk) {
    r.racers.forEach((_, n) => park(r, n));
    this.beats = program(r, c);
    this.order = topThree(r, c);
    this.tv = frameOf(r, this.beats[0]!, 0);
    const b = this.box, t = tally(c);
    b.id = 'opening';
    b.className = 'gala';
    b.dataset.testid = 'derrape-premiacion';
    b.innerHTML = '<div class="op-title" data-k="title"><b data-k="place">La última playa</b><span data-k="sub">Se acabó el rally</span></div><div class="op-sum" data-k="sum"></div><div class="op-card" data-k="card"><i data-k="flag"></i><p><strong data-k="name"></strong><span data-k="car"></span></p></div><div class="op-step" data-k="step"><b data-k="nth"></b><p><strong data-k="who"></strong><span data-k="what"></span></p></div><div class="op-end" data-k="end"></div><div class="op-talk" data-k="talk" hidden><b data-k="host"></b><span data-k="text"></span></div><div class="op-black" data-k="black"></div><span class="op-skip" data-k="skip"></span>';
    this.el = Object.fromEntries([...b.querySelectorAll<HTMLElement>('[data-k]')].map((e) => [e.dataset.k!, e])) as Ceremony['el'];
    const fact = (n: string, v: string): string => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
    this.el.sum.innerHTML = `<h2>Tus ${DAYS} etapas</h2><ol>${c.places.map((p, i) => `<li data-p="${Math.min(p, 4)}" style="--i:${i}"><small>${i + 1}</small><b>${p}.º</b></li>`).join('')}</ol><dl>${fact('En la general', `${t.place}.º`)}${fact('Tiempo total', longTime(t.time))}${fact('Etapas ganadas', String(t.won))}${fact('Rivales que ayudaste', String(t.helped))}${fact('Carros que usaste', String(t.cars))}</dl>`;
    this.el.end.innerHTML = `${dakartLogo()}<p>${t.place === 1 ? 'Ganaste el rally' : `${t.place}.º en la general`}</p><span>Un juego de Mamut Herd</span>`;
    document.body.append(b);
    document.body.classList.add('opening');
    this.enter();
  }
  get now(): Beat | undefined { return this.beats[this.n]; }

  private enter(): void {
    const b = this.now, { el, r, c } = this;
    if (!b) return this.close();
    this.age = 0;
    this.box.dataset.scene = b.scene;
    const show = { title: 'playa', sum: 'cuentas', card: 'gente', step: 'podio', end: 'fin' } as const;
    for (const [k, s] of Object.entries(show)) el[k as keyof typeof show].hidden = b.scene !== s;
    if (b.scene === 'gente' || b.scene === 'berta') {
      const a = r.racers[b.who]!, own = b.scene === 'berta';
      el.card.hidden = false;
      el.flag.hidden = own;
      if (!own) el.flag.innerHTML = flagSvg(countryById(a.land));
      el.name.textContent = own ? 'Doña Berta' : a.name;
      el.car.textContent = own ? 'Tu equipo' : `${table(c).findIndex((q) => q.name === a.name) + 1}.º en la general · ${carById(a.car.spec.id).name}`;
    }
    if (b.place) {
      const q = table(c)[b.place - 1]!;
      el.nth.textContent = `${b.place}.º`; el.who.textContent = q.name === 'yo' ? 'Tú' : q.name; el.what.textContent = longTime(q.time);
      // El nombre sale cuando lo dicen, no antes.
      el.step.classList.toggle('late', b.place !== 2);
      this.enters();
    }
    this.host.award(this.order, b.scene === 'podio' ? (b.place === 3 ? 0 : 2) : b.scene === 'berta' || b.scene === 'fin' ? 3 : 0);
    if (b.place === 2) { this.host.confetti(2, 40); this.host.cheer(0.4); } else this.host.cheer(b.scene === 'podio' ? 0.16 : b.scene === 'fin' ? 0.14 : b.scene === 'playa' ? 0.2 : 0);
    this.rain = 0;
    el.black.classList.remove('in'); void el.black.offsetWidth; el.black.classList.add('in');
    this.step(0);
  }
  step(dt: number): void {
    const b = this.now;
    if (!b || this.over) return;
    this.age += dt;
    if (this.age > b.seconds) return this.skip();
    this.tv = frameOf(this.r, b, this.age);
    let t = this.age, i = 0;
    while (i < b.say.length && t > lasts(b.say[i]!)) t -= lasts(b.say[i++]!);
    this.talk(b.say[i] ?? null);
    // El nombre de quien gana, y ahí sí: papelillo y gente.
    if (b.place === 3 && !this.rain && this.age > lasts(b.say[0]!)) { this.rain = 1; this.host.award(this.order, 1); this.host.cheer(0.4); this.host.confetti(3, 40); this.show(); }
    if (b.place === 1 && this.age > lasts(b.say[0]!)) {
      if (!this.rain) { this.host.award(this.order, 3); this.host.cheer(0.6); this.host.confetti(1, 130); this.show(); }
      if ((this.rain += dt) > 0.55) { this.rain = 0.01; if (this.age < b.seconds - 2) this.host.confetti(1 + (Math.floor(this.age * 2) % 3), 45); }
    }
    const keys = this.host.keys();
    if (this.el.skip.textContent !== keys) this.el.skip.textContent = keys;
  }
  private enters(): void { const e = this.el.step; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; }
  private show(): void { this.el.step.classList.remove('late'); this.enters(); }
  private talk(l: Words | null): void {
    if (l === this.line) return;
    this.line = l;
    this.host.say(l);
    const e = this.el;
    e.talk.hidden = !l;
    if (l) { e.host.textContent = voiceOf(l.who).name; e.text.textContent = l.text; e.talk.dataset.who = l.who === 'chucho' ? '0' : l.who === 'marisol' ? '1' : '2'; }
  }
  ask(all: boolean): boolean { if (all) this.close(); else this.skip(); return true; }
  pause(): void { /* no hay video que detener */ }
  mute(): void { /* no hay video que callar */ }
  skip(): void { this.n++; this.line = null; this.enter(); }
  close(): void {
    if (this.over) return;
    this.over = true;
    this.host.say(null);
    this.host.cheer(0);
    this.box.remove();
    document.body.classList.remove('opening');
    this.host.end();
  }
}
