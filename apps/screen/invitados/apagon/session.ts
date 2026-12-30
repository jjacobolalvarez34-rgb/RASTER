// APAGÓN: la partida en curso. Lleva el reloj, guarda sola cada mes y avisa cuando algo cambia.
import { TICKS, TICK_SECONDS, act, choose, makeWorld, monthOf, step, takePerk, type City, type Cmd, type Difficulty, type Mode, type Result, type World } from './rules.ts';
const KEY = 'apagon:partida', OPT = 'apagon:ajustes';
export interface Options { music: number; sfx: number; pauseOnEvent: boolean; tips: boolean; calm: boolean }
export const options: Options = { music: 0.7, sfx: 0.8, pauseOnEvent: true, tips: true, calm: false };
try { Object.assign(options, JSON.parse(localStorage.getItem(OPT) ?? '{}')); } catch { /* sin memoria del navegador se juega igual */ }
export const saveOptions = (): void => { try { localStorage.setItem(OPT, JSON.stringify(options)); } catch { /* igual */ } };

export class Session {
  world: World; speed = 1; paused = false;
  /** Pausas que pone la interfaz (menú, suceso): no tocan la que pidió la persona. */
  held = new Set<string>();
  private acc = 0;
  onStep: () => void = () => undefined;
  constructor(world: World) { this.world = world; }
  static fresh(o: { name: string; difficulty: Difficulty; mode: Mode; seed: number }): Session { return new Session(makeWorld(o)); }
  static saved(): World | null { try { const t = localStorage.getItem(KEY); if (!t) return null; const w = JSON.parse(t) as World; return w.v === 1 && !w.over && w.cities.length === 4 ? w : null; } catch { return null; } }
  static forget(): void { try { localStorage.removeItem(KEY); } catch { /* igual */ } }
  save(): void { try { if (this.world.over) Session.forget(); else localStorage.setItem(KEY, JSON.stringify(this.world)); } catch { /* sin espacio: la partida sigue */ } }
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
