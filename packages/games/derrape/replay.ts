// DAKART: la repetición. Con la misma semilla y las mismas teclas una carrera sale siempre igual, así que basta guardar
// lo que hizo el jugador en cada paso y volver a correrla: salen los mismos golpes, el mismo polvo y los mismos ruidos.
// Con amigos se guarda además lo que fue llegando de la red, con el paso exacto en el que llegó (D-195).
// Cada diez segundos se guarda además una copia del estado, para poder saltar a cualquier momento sin empezar de cero.

import { DT, noInput, type CarInput } from './physics.ts';
import { back, hear, stepRace, type Race, type RaceEvent } from './race.ts';
import { SIZE } from './wire.ts';

/** Números por renglón de la cinta: pasos, giro, gas, freno y botones. */
const ROW = 5;
const HAND = 1, NITRO = 2, FIX = 4, MANUAL = 8, UP = 16, DOWN = 32;
/** Cada cuántos pasos se copia el estado, y cada cuántos se apunta por dónde va cada carro. */
const COPY = 1200, SPOT = 30;
/** Un cuarto de hora: lo que pase de ahí no se graba. */
const MOST = 15 * 60 / DT;

/** Algo que le pasó a la carrera desde afuera, entre un paso y otro. */
export type Fate = (r: Race) => void;

/** Copia de una carrera. La pista, los adornos y las fichas de los carros no cambian nunca: esos se comparten. */
const SHARED = new Set(['track', 'way', 'spec', 'prop', 'camp', 'arrival', 'cues']);
function copy<T>(v: T, key = ''): T {
  if (typeof v !== 'object' || v === null || SHARED.has(key)) return v;
  if (ArrayBuffer.isView(v)) return (v as unknown as Float32Array).slice() as unknown as T;
  if (v instanceof Set) return new Set(v) as unknown as T;
  if (v instanceof Map) return new Map([...v].map(([k, q]) => [k, copy(q)])) as unknown as T;
  if (Array.isArray(v)) return v.map((q) => copy(q)) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(v)) out[k] = copy((v as Record<string, unknown>)[k], k);
  return out as T;
}

export class Reel {
  rows = new Float64Array(ROW * 4096);
  n = 0;
  steps = 0;
  /** Copias del estado: en qué renglón iban y cuántos pasos llevaban. */
  readonly stills: { row: number; steps: number; race: Race }[] = [];
  /** Por dónde fue cada carro, cuatro veces por segundo: con eso se ponen las cámaras. */
  readonly spots: number[][];
  /** Lo que llegó de afuera: en qué paso, y qué fue. Un número es una posición de la red, guardada en `poses`. */
  readonly when: number[] = [];
  readonly what: (number | Fate)[] = [];
  poses = new Float32Array(0);
  private heard = 0;
  private was = 0;

  constructor(readonly race: Race) {
    this.spots = race.racers.map(() => []);
    this.was = race.steps;
    this.still();
    this.spot();
  }
  get full(): boolean { return this.steps >= MOST; }
  get seconds(): number { return this.steps * DT; }
  /** Por dónde iba un carro en ese momento de la cinta. */
  where(who: number, seconds: number): [number, number, number] | null {
    const l = this.spots[who], n = l ? l.length / 3 : 0;
    if (!l || !n) return null;
    const q = Math.max(0, Math.min(n - 1, seconds / (SPOT * DT))), i = Math.min(n - 1, Math.floor(q)) * 3, j = Math.min((n - 1) * 3, i + 3), u = q - Math.floor(q), mix = (k: number): number => l[i + k]! + (l[j + k]! - l[i + k]!) * u;
    return [mix(0), mix(1), mix(2)];
  }
  private still(): void { this.stills.push({ row: this.n, steps: this.steps, race: copy(this.race) }); }
  private spot(): void { this.race.racers.forEach((a, n) => { this.spots[n]!.push(a.car.x, a.car.y, a.car.z); }); }
  /** Apunta algo que ya se le hizo a la carrera. */
  private note(v: number | Fate): void { if (!this.full) { this.when.push(this.steps); this.what.push(v); } }
  /** El jugador pidió volver a la vía. */
  rescued(): void { this.note((r) => back(r, 0)); }
  /** Llegó algo de la sala: se aplica a la carrera y queda en la cinta. */
  tell(act: Fate): void { act(this.race); this.note(act); }
  /** Llegó la posición de un carro. Son miles, así que van juntas en una sola lista. */
  hear(v: Float32Array): void {
    hear(this.race, v);
    if (this.full || v.length !== SIZE) return;
    const o = this.heard * SIZE;
    if (o + SIZE > this.poses.length) { const more = new Float32Array(Math.max(SIZE * 1024, this.poses.length * 2)); more.set(this.poses); this.poses = more; }
    this.poses.set(v, o);
    this.note(this.heard++);
  }
  /** Va antes de avanzar la carrera, con lo mismo que se le va a dar. */
  before(i: CarInput): void {
    if (this.full) return;
    if ((this.n + 1) * ROW > this.rows.length) { const more = new Float64Array(this.rows.length * 2); more.set(this.rows); this.rows = more; }
    const c = this.race.racers[0]!.car;
    this.rows.set([0, i.steer, i.gas, i.brake, (i.hand ? HAND : 0) + (i.nitro ? NITRO : 0) + (i.fix ? FIX : 0) + (c.manual ? MANUAL : 0) + (c.ask > 0 ? UP : c.ask < 0 ? DOWN : 0)], this.n * ROW);
  }
  /** Va después de avanzarla: apunta cuántos pasos fueron. */
  after(): void {
    const did = this.race.steps - this.was;
    this.was = this.race.steps;
    if (this.full || !did) return;
    this.rows[this.n++ * ROW] = did;
    const a = this.steps, b = (this.steps += did);
    for (let q = Math.floor(a / SPOT); q < Math.floor(b / SPOT); q++) this.spot();
    if (Math.floor(a / COPY) !== Math.floor(b / COPY)) this.still();
  }
}

/** Vuelve a correr una cinta, un paso a la vez. */
export class Player {
  race!: Race;
  /** Pasos corridos desde el principio. */
  steps = 0;
  private row = 0;
  private done = 0;
  /** Cuántas cosas de afuera se han aplicado. */
  private mail = 0;
  private readonly input = noInput();
  constructor(readonly reel: Reel) { this.jump(0); }
  get seconds(): number { return this.steps * DT; }
  get end(): boolean { return this.row >= this.reel.n; }
  /** Va a un momento: parte de la copia más cercana hacia atrás. */
  jump(seconds: number): void {
    const goal = Math.max(0, Math.min(this.reel.steps - 1, Math.round(seconds / DT)));
    if (!this.race || goal < this.steps || goal - this.steps > COPY) {
      let s = this.reel.stills[0]!;
      for (const q of this.reel.stills) if (q.steps <= goal) s = q;
      this.race = copy(s.race); this.race.rest = 0; this.race.events.length = 0;
      this.row = s.row; this.steps = s.steps; this.done = 0;
      // La copia se saca apenas acaba el paso: lo que llegó después de ese paso todavía no está en ella.
      const w = this.reel.when; let lo = 0, hi = w.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (w[m]! < s.steps) lo = m + 1; else hi = m; }
      this.mail = lo;
    }
    while (this.steps < goal && !this.end) this.step();
    this.race.events.length = 0;
  }
  /** Un paso. Lo que pasó queda en `race.events`. */
  step(): void {
    if (this.end) return;
    const t = this.reel.rows, o = this.row * ROW, r = this.race, i = this.input, c = r.racers[0]!.car, bits = t[o + 4]!;
    for (const { when, what, poses } = this.reel; this.mail < when.length && when[this.mail]! <= this.steps; this.mail++) {
      const v = what[this.mail]!;
      if (typeof v === 'number') hear(r, poses.subarray(v * SIZE, (v + 1) * SIZE)); else v(r);
    }
    if (!this.done) {
      i.steer = t[o + 1]!; i.gas = t[o + 2]!; i.brake = t[o + 3]!; i.hand = !!(bits & HAND); i.nitro = !!(bits & NITRO); i.fix = !!(bits & FIX);
      c.manual = !!(bits & MANUAL); c.ask = bits & UP ? 1 : bits & DOWN ? -1 : 0;
    }
    stepRace(r, i);
    this.steps++;
    if (++this.done >= t[o]!) { this.done = 0; this.row++; }
  }
  /** Sigue hasta un momento exacto, aunque caiga entre dos pasos: así la cámara lenta también sale pareja. */
  to(seconds: number): RaceEvent[] {
    while (!this.end && this.steps * DT + DT <= seconds + 1e-9) this.step();
    this.race.rest = this.end ? 0 : Math.max(0, Math.min(DT, seconds - this.steps * DT));
    return this.race.events.splice(0);
  }
  /** Avanza segundos y devuelve lo que pasó. */
  run(seconds: number): RaceEvent[] {
    const goal = Math.round((this.steps * DT + seconds) / DT);
    while (this.steps < goal && !this.end) this.step();
    return this.race.events.splice(0);
  }
}
