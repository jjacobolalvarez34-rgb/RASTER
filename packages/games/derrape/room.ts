// DAKART con amigos: la sala. Reparte los mensajes, dice quién manda, da la salida y anota las llegadas.
// No sabe de red ni de relojes: la usan igual el servidor de RASTER (red local o VPN) y el de Cloudflare.

import { CARS } from './cars.ts';
import { COUNTRIES, HOME } from './flags.ts';
import { MAPS, TREK_IDS } from './maps.ts';
import { cleanName, MAX_CREW, N, unpack, VERSION, type FromRoom, type Mate, type Phase, type ToRoom, type Why } from './wire.ts';

export interface Peer { send(data: string | Uint8Array): void; close(): void }
interface Seat extends Mate { key: string; peer: Peer | null; gone: number; budget: number; at: number }

const LEVELS = ['facil', 'normal', 'dificil'];
/** La cuenta atrás (3,4 s) y un poco más, para que el aviso alcance a llegarles a todos. */
const COUNT = 4200;
/** Cuánto se espera a quien todavía carga, y cuánto se le guarda el puesto a quien se le cayó la conexión. */
export const SLOW = 60_000, KEEP = 25_000;
/** Mensajes por segundo que se le aceptan a cada quien. */
const FLOOD = 60;

export class Room {
  phase: Phase = 'espera';
  map = 'travesia';
  level = 'normal';
  private seats: Seat[] = [];
  private next = 1;
  private host = 0;
  /** Cuándo empezó la carga, y a qué hora fue (o será) la salida. */
  private since = 0;
  private at = 0;
  private empty: number;

  constructor(readonly code: string, private now: () => number = Date.now, private random: () => number = Math.random) { this.empty = now(); }

  get size(): number { return this.seats.filter((s) => s.peer).length; }
  get boss(): string { return this.seats.find((s) => s.id === this.host)?.name ?? ''; }
  /** Nadie conectado hace rato: se puede borrar. */
  get dead(): boolean { return !this.size && this.now() - this.empty > KEEP; }

  /** El primer mensaje de una conexión. Devuelve su número en la sala, o null si no entró. */
  enter(peer: Peer, raw: string, create: boolean): number | null {
    const m = read(raw), no = (why: Why): null => { peer.send(JSON.stringify({ t: 'error', why } satisfies FromRoom)); peer.close(); return null; };
    if (m?.t !== 'hola' || typeof m.key !== 'string' || m.key.length < 8 || m.key.length > 64) { peer.close(); return null; }
    if (m.v !== VERSION) return no('version');
    let s = this.seats.find((q) => q.key === m.key);
    if (s) { const old = s.peer; s.peer = null; old?.close(); }
    else {
      if (create && this.seats.length) return no('ocupada');
      if (!create && !this.seats.length) return no('no-existe');
      if (this.seats.length >= MAX_CREW) return no('llena');
      s = { id: this.next++, key: m.key, peer: null, name: '', car: 'colibri', paint: 0, land: HOME, on: true, racing: false, ready: false, finish: 0, out: false, gone: 0, budget: FLOOD, at: this.now() };
      this.seats.push(s);
    }
    s.peer = peer; s.on = true; s.gone = 0;
    this.dress(s, m);
    if (!this.seats.some((q) => q.id === this.host && q.peer)) this.host = s.id;
    this.tell(s, { t: 'hola', id: s.id, code: this.code, now: this.now() });
    if (this.phase === 'carrera' && s.racing) this.tell(s, { t: 'ya', at: this.at });
    this.share();
    return s.id;
  }

  /** La conexión se cayó o se fue. Con `bye` se va del todo. */
  leave(id: number, peer?: Peer, bye = false): void {
    const s = this.seats.find((q) => q.id === id);
    if (!s || (peer && s.peer && s.peer !== peer)) return;
    s.peer = null; s.on = false; s.gone = this.now();
    if (bye) this.seats = this.seats.filter((q) => q !== s);
    if (this.host === id) this.host = this.seats.find((q) => q.peer)?.id ?? this.host;
    if (!this.size) this.empty = this.now();
    this.share();
    this.check();
  }

  message(id: number, raw: string | ArrayBuffer | ArrayBufferView): void {
    const s = this.seats.find((q) => q.id === id);
    if (!s?.peer) return;
    const now = this.now();
    s.budget = Math.min(FLOOD * 2, s.budget + ((now - s.at) / 1000) * FLOOD);
    s.at = now;
    if (--s.budget < 0) return;
    if (typeof raw !== 'string') {
      const v = this.phase === 'carrera' && s.racing ? unpack(raw) : null;
      if (!v) return;
      v[N.id] = s.id;
      const data = new Uint8Array(v.buffer);
      for (const q of this.seats) if (q !== s && q.racing) q.peer?.send(data);
      return;
    }
    const m = read(raw);
    if (!m) return;
    const run = this.phase === 'carrera' && s.racing && !s.finish && !s.out;
    if (m.t === 'eco') { if (Number.isFinite(m.c)) this.tell(s, { t: 'eco', c: m.c, s: now }); }
    else if (m.t === 'yo') { if (this.phase !== 'espera') return; this.dress(s, m); this.share(); }
    else if (m.t === 'golpe') { if (this.phase === 'carrera' && s.racing) this.all({ t: 'golpe', id, d: nums(m.d, 32), p: nums(m.p, 7) }, s); }
    else if (m.t === 'listo') { if (this.phase !== 'carga' || !s.racing) { if (this.phase === 'carrera' && s.racing) this.tell(s, { t: 'ya', at: this.at }); return; } s.ready = true; this.share(); this.check(); }
    else if (m.t === 'llego') {
      if (!run) return;
      // La hora la pone la sala. La del jugador solo se acepta si coincide: así no cuenta la demora de la red.
      const real = (now - this.at) / 1000, said = Number(m.time);
      s.finish = Math.max(0.1, Number.isFinite(said) && Math.abs(said - real) < 2 ? said : real);
      this.share(); this.check();
    } else if (m.t === 'fuera') { if (!run) return; s.out = true; this.all({ t: 'fuera', id, boom: m.boom === true }, s); this.share(); this.check(); }
    else if (id !== this.host) return;
    else if (m.t === 'plan') {
      if (this.phase !== 'espera') return;
      if (TREK_IDS.includes(m.map) || MAPS.some((q) => q.id === m.map)) this.map = m.map;
      if (LEVELS.includes(m.level)) this.level = m.level;
      this.share();
    } else if (m.t === 'arranca') this.start();
    else if (m.t === 'cierra') { if (this.phase !== 'espera') this.end(); }
  }

  /** Una vez por segundo: salidas que esperan a alguien y puestos guardados que ya vencieron. */
  tick(): void {
    const now = this.now(), left = this.seats.filter((s) => s.peer || now - s.gone < KEEP);
    if (left.length !== this.seats.length) { this.seats = left; if (!left.some((s) => s.id === this.host)) this.host = left.find((s) => s.peer)?.id ?? 0; this.share(); }
    this.check();
  }

  private start(): void {
    if (this.phase !== 'espera') return;
    this.phase = 'carga';
    this.since = this.now();
    for (const s of this.seats) { s.racing = !!s.peer; s.ready = false; s.finish = 0; s.out = false; }
    const run = this.seats.filter((s) => s.racing), turn = Math.floor(this.random() * run.length);
    this.share();
    this.all({ t: 'arranca', map: this.map, level: this.level, seed: Math.floor(this.random() * 1e6), grid: [...run.slice(turn), ...run.slice(0, turn)].map(({ id, name, car, paint, land }) => ({ id, name, car, paint, land })) });
  }
  private check(): void {
    const run = this.seats.filter((s) => s.racing), now = this.now();
    if (this.phase === 'carga') {
      const on = run.filter((s) => s.peer);
      if (!on.length) { if (now - this.since > SLOW) this.end(); return; }
      if (!on.every((s) => s.ready) && !(now - this.since > SLOW && on.some((s) => s.ready))) return;
      this.phase = 'carrera';
      this.at = now + COUNT;
      this.share();
      this.all({ t: 'ya', at: this.at });
    } else if (this.phase === 'carrera' && run.every((s) => s.finish || s.out)) this.end();
  }
  private end(): void { this.phase = 'espera'; for (const s of this.seats) s.ready = false; this.share(); }
  private dress(s: Seat, m: { name: unknown; car: unknown; paint: unknown; land?: unknown }): void {
    s.name = cleanName(m.name);
    if (CARS.some((c) => c.id === m.car)) s.car = m.car as string;
    if (Number.isInteger(m.paint) && (m.paint as number) >= 0 && (m.paint as number) < 24) s.paint = m.paint as number;
    if (COUNTRIES.some((c) => c.id === m.land)) s.land = m.land as string;
  }
  private share(): void {
    this.all({ t: 'sala', host: this.host, phase: this.phase, map: this.map, level: this.level, crew: this.seats.map(({ id, name, car, paint, land, on, racing, ready, finish, out }) => ({ id, name, car, paint, land, on, racing, ready, finish, out })) });
  }
  private tell(s: Seat, m: FromRoom): void { s.peer?.send(JSON.stringify(m)); }
  private all(m: FromRoom, but?: Seat): void { const d = JSON.stringify(m); for (const s of this.seats) if (s !== but) s.peer?.send(d); }
}

const nums = (v: unknown, n: number): number[] => Array.from({ length: n }, (_, i) => { const q = Number(Array.isArray(v) ? v[i] : 0); return Number.isFinite(q) ? Math.round(Math.min(5, Math.max(-5, q)) * 1000) / 1000 : 0; });
function read(raw: unknown): ToRoom | null {
  if (typeof raw !== 'string' || raw.length > 1500) return null;
  try { const m = JSON.parse(raw) as ToRoom; return m && typeof m === 'object' && typeof m.t === 'string' ? m : null; } catch { return null; }
}
