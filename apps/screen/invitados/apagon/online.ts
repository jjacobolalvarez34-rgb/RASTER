// APAGÓN con amigos: la partida vista desde esta ciudad. El mundo llega de la sala; lo propio se adelanta aquí para que el toque se sienta.
import { TICK_SECONDS, act, type Cmd, type Result, type World } from './rules.ts';
import { patch } from '../../../../packages/games/apagon/view.ts';
import { ANSWER, PICK, waits, type FromRoom } from '../../../../packages/games/apagon/wire.ts';
import type { Link } from './net.ts';
import { Session, type Live } from './session.ts';

/** Lo que se espera a que la sala confirme una respuesta antes de volver a preguntarla. */
const SURE = 4000;
export class OnlineSession extends Session implements Live {
  override readonly live = this;
  /** La copia de la sala, sin lo que falta por confirmar. */
  private base: World; private orders: { n: number; c: Cmd }[] = []; private n: number; private fresh = true; private said: { id: string; at: number } | null = null; private took: { n: number; at: number } | null = null; /** Segundos que llevan abiertos la carta y el receso, contados como los cuenta la sala. */ private since = 0; private rest = 0; private what = ''; private which = 0;
  constructor(readonly link: Link, m: Extract<FromRoom, { t: 'mundo' }>) { super(structuredClone(m.w)); this.base = m.w; this.n = m.k; this.acc = m.part * TICK_SECONDS; }

  /** Volvió la conexión: llega el mundo entero y lo que no alcanzó a salir se pierde. */
  reset(m: Extract<FromRoom, { t: 'mundo' }>): void { this.base = m.w; this.orders = []; this.n = Math.max(this.n, m.k); this.acc = m.part * TICK_SECONDS; this.build(); }
  step(m: Extract<FromRoom, { t: 'paso' }>): void { if (m.d !== 0) this.base = patch(this.base, m.d) as World; this.orders = this.orders.filter((q) => q.n > m.k); this.acc = m.part * TICK_SECONDS; this.build(); }
  done(m: Extract<FromRoom, { t: 'hecho' }>): void { const q = this.orders.find((x) => x.n === m.n); if (!m.r.ok) { this.orders = this.orders.filter((x) => x !== q); this.build(); this.onSay(m.r.why, true); } else if (q && waits(q.c)) this.onSay(m.r.note || 'Hecho', /dijo que no/.test(m.r.note ?? '')); }
  /** Rehace el mundo que se ve: la copia de la sala más lo propio que falta por confirmar. Siempre es el mismo objeto, porque la interfaz lo guarda. */
  private build(): void {
    const w = this.world as unknown as Record<string, unknown>, now = structuredClone(this.base), mine = this.me.told, old = this.world.doneEvents;
    for (const [k, v] of Object.entries(mine)) if (k.startsWith('gab:')) now.cities[0]!.told[k] = v; for (const [k, v] of Object.entries(old)) if (k.startsWith('tip:') || k === 'recordada') now.doneEvents[k] = v;
    const t = performance.now(); if (this.said && (now.pending?.event !== this.said.id || t - this.said.at > SURE)) this.said = null; if (this.said) now.pending = null; if (this.took && (!now.recess || t - this.took.at > SURE)) this.took = null; if (this.took) now.recess = null;
    for (const k of Object.keys(w)) if (!(k in now)) delete w[k]; Object.assign(w, now); for (const q of this.orders) if (!waits(q.c)) act(this.world, 0, q.c); this.fresh = true;
    if ((now.pending?.event ?? '') !== this.what) { this.what = now.pending?.event ?? ''; this.since = 0; } if ((now.recess ? now.round?.n ?? 0 : 0) !== this.which) { this.which = now.recess ? now.round?.n ?? 0 : 0; this.rest = 0; }
  }
  override save(): void { /* la guarda la sala */ }
  override get speed(): number { return this.link.lobby?.speed ?? 1; } override set speed(v: number) { this.link.send({ t: 'ritmo', v }); }
  override get paused(): boolean { return !!this.link.lobby?.pause; }
  override set paused(on: boolean) {
    const p = this.link.lobby?.pause, me = this.link.mine; if (on) { if (p) return; if (!me?.pauses) { this.onSay('Ya usaste tus tres pausas', true); return; } this.link.send({ t: 'pausa', on: true }); return; }
    if (p && p.by !== this.link.id) { this.onSay(`Solo ${this.link.name(p.by)} puede quitar su pausa`, true); return; } this.link.send({ t: 'pausa', on: false });
  }
  /** Si corre el tiempo de verdad. Ni el menú ni una carta lo paran. */
  override get running(): boolean { return this.link.online && !this.paused && !this.world.over && !this.link.lobby?.crew.some((m) => m.due); }
  override advance(dt: number): boolean { if (this.world.recess) { if (this.link.online && !this.paused) this.rest += dt; } else if (this.running) this.since += dt; if (this.running) this.acc = Math.min(TICK_SECONDS * 0.999, this.acc + dt * this.speed); if (!this.fresh) return false; this.fresh = false; this.onStep(); return true; }
  override do(cmd: Cmd): Result {
    if (!this.link.online) return { ok: false, why: 'Sin conexión con la sala. Espera un momento' }; const wait = waits(cmd), r: Result = wait ? { ok: true } : act(this.world, 0, cmd); if (!r.ok) return r;
    const n = ++this.n; this.orders.push({ n, c: cmd }); this.link.send({ t: 'orden', n, c: cmd }); return r;
  }
  override answer(i: number): string | null { const p = this.world.pending; if (!p || !this.link.send({ t: 'responde', e: p.event, i })) return null; this.said = { id: p.event, at: performance.now() }; this.world.pending = null; return null; }
  override perk(id: string): string | null { if (!this.world.recess || !this.link.send({ t: 'ayuda', id })) return null; this.took = { n: this.world.round?.n ?? 0, at: performance.now() }; this.world.recess = null; return null; }

  // ---------- lo que la interfaz cuenta de los demás ----------
  get left(): number { return Math.max(0, Math.ceil(this.world.recess ? PICK - this.rest : ANSWER - this.since)); }
  get want(): number { return this.link.mine?.want ?? 1; }
  get pauses(): number { return this.link.mine?.pauses ?? 0; }
  get slowest(): string { const l = this.link.lobby; if (!l) return ''; const q = l.crew.filter((m) => m.on && !m.out && m.want === l.speed && m.id !== this.link.id); return this.want > l.speed ? q.map((m) => m.name).join(' y ') : ''; }
  get notice(): { text: string; kind: 'red' | 'pausa' | 'espera' } | null {
    const l = this.link.lobby; if (!this.link.online) return { text: 'Se cayó la conexión. Intentando volver', kind: 'red' }; if (!l || this.world.over) return null;
    if (l.pause) { const n = Math.max(0, Math.ceil(l.pause.left - (performance.now() - this.link.at) / 1000)); return { text: `${l.pause.by === this.link.id ? 'Paraste el reloj para todos' : `${this.link.name(l.pause.by)} paró el reloj`}. Quedan ${n} s`, kind: 'pausa' }; }
    const due = l.crew.filter((m) => m.due && m.id !== this.link.id).map((m) => m.name); return due.length && !this.world.recess ? { text: `Falta que escoja${due.length > 1 ? 'n' : ''} ${due.join(' y ')}`, kind: 'espera' } : null;
  }
}
