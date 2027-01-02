// APAGÓN: la partida en curso. Lleva el reloj, guarda sola cada mes y avisa cuando algo cambia.
import { TICKS, TICK_SECONDS, act, choose, indexOf, makeWorld, monthOf, step, takePerk, widen, type City, type Cmd, type Difficulty, type Mode, type Result, type World } from './rules.ts';
const KEY = 'apagon:partida', OPT = 'apagon:ajustes', PAST = 'apagon:ciudades';
/** Una partida terminada, para recordarla en la portada. */
export interface Past { city: string; level: Difficulty; mode: Mode; won: boolean; how: string; by: string; month: number; score: number; people: number }
export const past = (): Past[] => { try { const l = JSON.parse(localStorage.getItem(PAST) ?? '[]') as unknown; return Array.isArray(l) ? (l as Past[]).filter((q) => typeof q?.city === 'string' && typeof q.month === 'number').slice(0, 20) : []; } catch { return []; } };
export interface Options { music: number; sfx: number; pauseOnEvent: boolean; tips: boolean; calm: boolean; /** Qué paneles están abiertos. */ hints: boolean; steps: boolean; feed: boolean; rank: boolean; /** Si habla el gabinete. */ council: boolean; /** Gráficos: resolución siempre completa, y desenfoque de lo lejano. */ crisp: boolean; blur: boolean }
export const options: Options = { music: 0.7, sfx: 0.8, pauseOnEvent: true, tips: true, calm: false, hints: true, steps: true, feed: true, rank: innerHeight > 500, council: true, crisp: false, blur: false };
try { Object.assign(options, JSON.parse(localStorage.getItem(OPT) ?? '{}')); } catch { /* sin memoria del navegador se juega igual */ }
export const saveOptions = (): void => { try { localStorage.setItem(OPT, JSON.stringify(options)); } catch { /* igual */ } };

/** Dentro de RASTER el sonido y la pausa los puede pedir la pantalla; suelto, nadie. */
export const host = { on: window.parent !== window, muted: false };
if (host.on) try { host.muted = localStorage.getItem('raster-sonido') === 'no'; } catch { /* sin almacenamiento */ }

/** Lo que solo existe en una partida con amigos. */
export interface Live {
  /** Segundos que quedan para contestar o escoger antes de que se decida sin ti. */
  readonly left: number; /** La velocidad que pide esta persona, y las pausas que le quedan. */ readonly want: number; readonly pauses: number;
  /** Quién hace que vaya más despacio de lo que pediste. */ readonly slowest: string;
  /** Lo que tiene quieta la partida, si algo la tiene. */ readonly notice: { text: string; kind: 'red' | 'pausa' | 'espera' } | null;
}
export class Session {
  world: World; private rate = 1; private still = false;
  get speed(): number { return this.rate; } set speed(v: number) { this.rate = v; } get paused(): boolean { return this.still; } set paused(v: boolean) { this.still = v; }
  /** Nulo cuando se juega contra la máquina. */
  readonly live: Live | null = null;
  /** Lo que contesta la sala a algo que no se pudo adelantar. */
  onSay: (text: string, bad: boolean) => void = () => undefined;
  /** Pausas que pone la interfaz (menú, suceso): no tocan la que pidió la persona. */
  held = new Set<string>();
  protected acc = 0;
  onStep: () => void = () => undefined;
  constructor(world: World) { this.world = world; }
  static fresh(o: { name: string; difficulty: Difficulty; mode: Mode; seed: number }): Session { return new Session(makeWorld(o)); }
  static saved(): World | null { try { const t = localStorage.getItem(KEY); if (!t) return null; const w = JSON.parse(t) as World; return w.v === 1 && !w.over && w.cities.length === 4 ? widen(w) : null; } catch { return null; } }
  /** Guarda cómo terminó, la más reciente primero. */
  static remember(w: World): void { if (w.lesson) return; const me = w.cities[0]!, o = w.over; if (!o || w.doneEvents.recordada) return; w.doneEvents.recordada = 1; const q: Past = { city: me.name, level: w.difficulty, mode: w.mode, won: o.winner === 0, how: o.how, by: w.cities[o.winner]?.name ?? '', month: monthOf(w), score: w.round ? w.round.points[0] ?? 0 : indexOf(w, me), people: Math.round(me.people) }; try { localStorage.setItem(PAST, JSON.stringify([q, ...past()].slice(0, 20))); } catch { /* igual */ } }
  static forget(): void { try { localStorage.removeItem(KEY); } catch { /* igual */ } }
  save(): void { if (this.world.lesson) return; try { if (this.world.over) Session.forget(); else localStorage.setItem(KEY, JSON.stringify(this.world)); } catch { /* sin espacio: la partida sigue */ } }
  get me(): City { return this.world.cities[0]!; }
  get running(): boolean { return !this.paused && this.held.size === 0 && !this.world.over; }
  hold(why: string, on: boolean): void { if (on) this.held.add(why); else this.held.delete(why); }
  /** Cuánto va del mes, de 0 a 1. */
  get part(): number { return ((this.world.tick % TICKS) + this.acc / TICK_SECONDS) / TICKS; }
  advance(dt: number): boolean {
    if (!this.running) return false; this.acc += dt * this.speed; let did = false;
    while (this.acc >= TICK_SECONDS && this.running) { this.acc -= TICK_SECONDS; const m = monthOf(this.world); step(this.world); did = true; if (monthOf(this.world) !== m) this.save(); this.onStep(); }
    return did;
  }
  do(cmd: Cmd): Result { return act(this.world, 0, cmd); }
  answer(i: number): string | null { return choose(this.world, i); }
  /** La ayuda entre ronda y ronda. */
  perk(id: string): string | null { const s = takePerk(this.world, id); if (s) this.save(); return s; }
}
