// DAKART: la repetición (D-194). La carrera se vuelve a correr desde su cinta, con las cámaras de la transmisión o la del
// piloto. Aquí van los momentos que vale la pena ver y la toma: lo mismo que se ve al mirarla es lo que sale en el video.

import type { Race, RaceEvent } from '../../../../packages/games/derrape/race.ts';
import { Player, type Reel } from '../../../../packages/games/derrape/replay.ts';
import { CAMS, Director, Heli, type Cam, type Tv } from './broadcast.ts';

/** Con qué se mira: el director escoge, la vista de quien manejó, o una cámara fija. */
export type Lens = 'auto' | 'piloto' | Exclude<Cam, 'estudio'>;
export const LENSES: readonly Lens[] = ['auto', 'piloto', 'helicoptero', 'dron', 'lado', 'poste', 'bajo', 'grua', 'abordo'];
export const lensName = (l: Lens): string => (l === 'auto' ? 'Automática' : l === 'piloto' ? 'La del piloto' : CAMS[l]);

/** Algo que vale la pena volver a ver. `at`: segundos de la cinta. */
export interface Moment { at: number; name: string; who: number; good: number }
/** Dos cosas casi al tiempo son un solo momento: se queda la mejor. */
const NEAR = 2.2;
export class Moments {
  readonly list: Moment[] = [];
  /** `at`: por dónde va la cinta. */
  hear(e: RaceEvent, r: Race, at: number): void {
    const m = named(e, r);
    if (!m) return;
    const now = { ...m, at: Math.max(0, at - (e.type === 'salto' ? e.time : 0)) }, i = this.list.findIndex((q) => Math.abs(q.at - now.at) < NEAR);
    if (i < 0) this.list.push(now); else if (now.good > this.list[i]!.good) this.list[i] = now; else return;
    this.list.sort((a, b) => a.at - b.at);
  }
  /** El mejor de todos, para abrir por ahí. */
  get best(): Moment | null { return this.list.reduce<Moment | null>((a, m) => (!a || m.good > a.good ? m : a), null); }
  /** El que sigue o el anterior, contando desde un segundo. */
  beside(at: number, by: 1 | -1): Moment | null {
    return (by > 0 ? this.list.find((m) => m.at > at + 0.3) : this.list.filter((m) => m.at < at - 0.3).at(-1)) ?? null;
  }
}
function named(e: RaceEvent, r: Race): Omit<Moment, 'at'> | null {
  const of = (n: number): string => (n ? `: ${r.racers[n]?.name ?? ''}` : '');
  switch (e.type) {
    case 'cuenta': return e.n ? null : { name: 'Salida', who: 0, good: 3 };
    case 'salto': return e.time > 0.8 ? { name: `Salto de ${e.time.toFixed(1).replace('.', ',')} s`, who: 0, good: 3 + e.time * 2.4 } : null;
    case 'derrape': return e.meters > 35 ? { name: `Derrape de ${Math.round(e.meters)} m`, who: 0, good: 3 + Math.min(3, e.meters / 40) } : null;
    case 'derribo': return { name: `Derribo: ${e.name}`, who: 0, good: 8 };
    case 'explota': return { name: `Explota${of(e.who)}`, who: e.who, good: e.who ? 6.5 : 7.5 };
    case 'fuera': return { name: `Fuera de carrera${of(e.who)}`, who: e.who, good: e.who ? 4 : 6 };
    case 'choque': return e.hard > 11 ? { name: `Choque${of(e.who)}`, who: e.who, good: (e.who ? 2.5 : 4) + Math.min(2.5, (e.hard - 11) / 5) } : null;
    case 'puesto': return e.up && r.time > 6 ? { name: `Adelantas: ${e.place}.º`, who: 0, good: 3.5 } : null;
    case 'meta': return e.who ? null : { name: 'Meta', who: 0, good: 5 };
    default: return null;
  }
}

/** Lo más largo que se guarda, en segundos de la cinta. */
export const MOST = 60;
export interface Range { from: number; to: number }
/** El trozo alrededor de un momento. */
export function around(m: Moment | null, end: number): Range {
  const at = m?.at ?? Math.max(0, end - 6), from = Math.max(0, Math.min(at - 4, end - 7));
  return { from, to: Math.min(end, Math.max(from + 2, at + 4)) };
}
/** Mueve una punta del trozo sin que quede al revés, ni muy corto, ni más largo de lo que se guarda. */
export function trim(r: Range, side: 'from' | 'to', at: number, end: number): Range {
  const least = Math.min(1, end);
  if (side === 'from') { const from = Math.max(0, Math.min(at, end - least)); return { from, to: r.to < from + least ? Math.min(end, from + 8) : Math.min(r.to, from + MOST) }; }
  const to = Math.min(end, Math.max(at, least));
  return { from: r.from > to - least ? Math.max(0, to - 8) : Math.max(r.from, to - MOST), to };
}

/** Desde dónde y con qué cámaras. `who` vacío: el carro que quiera el director. `take`: otra tanda de cortes. */
export interface Look { lens: Lens; who: number | null; take: number }
/** Una toma: corre la cinta y mueve las cámaras. Con lo mismo y al mismo paso sale siempre igual. */
export class Take {
  readonly player: Player;
  tv: Tv | null = null;
  private director!: Director;
  private at = 0;
  constructor(readonly reel: Reel, from: number, private look: Look, private readonly heli = new Heli()) { this.player = new Player(reel); this.seek(from); }
  get race(): Race { return this.player.race; }
  get seconds(): number { return this.at; }
  get end(): boolean { return this.player.end; }
  /** El carro que se está viendo. */
  get who(): number { return this.tv?.who ?? 0; }
  /** Cambia la cámara sin mover la cinta. */
  aim(look: Look): void { this.look = look; this.heli.reset(); this.start(); this.film(0); }
  seek(seconds: number): void {
    this.player.jump(seconds);
    this.at = this.player.seconds;
    this.heli.reset();
    this.start();
    this.film(0);
  }
  private start(): void {
    const { lens, who, take } = this.look, d = (this.director = new Director(this.reel.race.seed * 31 + take * 7919 + 1, (n, s) => this.reel.where(n, this.at + s)));
    // Este director está en la ruta: en una repetición no hay cabina.
    d.field = true; d.who = who; d.cam = lens === 'auto' || lens === 'piloto' ? null : lens;
  }
  step(dt: number): RaceEvent[] {
    this.at = Math.min(this.at + dt, this.reel.seconds);
    const events = this.player.to(this.at);
    this.film(dt);
    return events;
  }
  private film(dt: number): void {
    if (this.look.lens === 'piloto') { this.tv = null; return; }
    this.heli.step(this.race, this.race.racers[this.tv?.who ?? this.look.who ?? 0]!.car, dt);
    this.tv = this.director.step(this.race, this.heli, dt);
  }
}
