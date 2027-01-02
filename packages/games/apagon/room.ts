// APAGÓN en línea: la sala. Lleva la partida, el reloj y a quién le toca contestar qué. No sabe de red ni de relojes:
// la usan igual el servidor de RASTER (misma red) y el de Cloudflare (internet).
import { act, choose, eventOf, makeWorld, step, takePerk, TICK_SECONDS, type Cmd, type Difficulty, type World } from './index.ts';
import { PERSONAS, atDesk } from './world.ts';
import { diff, real, viewFor } from './view.ts';
import { ANSWER, CITY_SIZE, MOST, NAME_SIZE, PAUSES, PICK, REST, VERSION, clean, readCmd, type FromRoom, type Lobby, type NetMode, type Phase, type ToRoom, type Why } from './wire.ts';

export interface Peer { send(data: string): void; close(): void }
interface Seat { id: number; key: string; name: string; city: string; peer: Peer | null; gone: number; want: number; pauses: number; /** Su ciudad en el mundo; −1 si no está jugando. */ at: number; out: boolean; /** Lo último que se le mandó y la última orden contada. */ sent: World | null; k: number; dirty: boolean; budget: number; /** Segundos que lleva sin contestar. */ slow: number }
/** Lo que se guarda para seguir si el servidor se reinicia. */
export interface Saved { v: number; world: World; mode: NetMode; level: Difficulty; host: number; seats: Pick<Seat, 'id' | 'key' | 'name' | 'city' | 'pauses' | 'at' | 'out'>[] }

/** Segundos: lo que se espera a quien se le cayó la conexión antes de que la máquina cuide su ciudad, y lo que dura la sala sin nadie. */
export const CARE = 20, EMPTY = 300, EMPTY_LOBBY = 25;
/** Mensajes por segundo que se le aceptan a cada quien. */
const FLOOD = 25;
const SPEEDS = [1, 2, 4], LEVELS = ['aprendiz', 'normal', 'dificil', 'brutal'];

export class Room {
  phase: Phase = 'espera'; world: World | null = null;
  private mode: NetMode = 'rondas'; private level: Difficulty = 'normal'; private host = 0; private next = 1; private seats: Seat[] = []; private banned = new Set<string>();
  private pause: { by: number; left: number } | null = null; private acc = 0; private last: number; private empty: number; private told = ''; private since = 0;
  constructor(readonly code: string, private now: () => number = Date.now, private random: () => number = Math.random, saved?: Saved) {
    this.last = this.empty = now();
    if (!saved || saved.v !== VERSION) return;
    Object.assign(this, { world: saved.world, mode: saved.mode, level: saved.level, host: saved.host, phase: 'partida' });
    this.seats = saved.seats.map((s) => ({ ...this.seat(s.id, s.key), ...s, gone: now() })); this.next = Math.max(0, ...this.seats.map((s) => s.id)) + 1;
  }
  get size(): number { return this.seats.filter((s) => s.peer).length; }
  get dead(): boolean { return !this.size && this.now() - this.empty > (this.phase === 'partida' ? EMPTY : EMPTY_LOBBY) * 1000; }
  get saved(): Saved | null { return this.phase === 'partida' && this.world ? { v: VERSION, world: this.world, mode: this.mode, level: this.level, host: this.host, seats: this.seats.map(({ id, key, name, city, pauses, at, out }) => ({ id, key, name, city, pauses, at, out })) } : null; }

  /** El primer mensaje de una conexión. Devuelve su número en la sala, o null si no entró. */
  enter(peer: Peer, raw: string, create: boolean): number | null {
    const m = read(raw), no = (why: Why): null => { peer.send(JSON.stringify({ t: 'error', why } satisfies FromRoom)); peer.close(); return null; };
    if (m?.t !== 'hola' || typeof m.key !== 'string' || m.key.length < 8 || m.key.length > 64) { peer.close(); return null; }
    if (m.v !== VERSION) return no('version'); if (this.banned.has(m.key)) return no('expulsado');
    let s = this.seats.find((q) => q.key === m.key);
    if (s) { const old = s.peer; s.peer = null; old?.close(); }
    else {
      if (create && this.seats.length) return no('ocupada'); if (!create && !this.seats.length) return no('no-existe');
      if (this.phase === 'partida') return no('empezada'); if (this.seats.length >= MOST) return no('llena');
      s = this.seat(this.next++, m.key); this.seats.push(s);
    }
    s.peer = peer; s.gone = 0; s.sent = null; s.k = 0; if (this.phase !== 'partida') this.dress(s, m);
    if (this.world && s.at >= 0) delete this.world.cities[s.at]?.away;
    this.lead(); this.tell(s, { t: 'hola', id: s.id }); this.share(true); this.show(s);
    return s.id;
  }
  private seat(id: number, key: string): Seat { return { id, key, name: '', city: '', peer: null, gone: 0, want: 1, pauses: PAUSES, at: -1, out: false, sent: null, k: 0, dirty: false, budget: FLOOD, slow: 0 }; }
  /** Nombre y ciudad, sin repetir ninguna: dos ciudades iguales confunden las noticias. */
  private dress(s: Seat, m: { name: unknown; city: unknown }): void {
    s.name = clean(m.name, NAME_SIZE, 'Alcaldía'); const want = clean(m.city, CITY_SIZE, 'Vela'), used = [...this.seats.filter((q) => q !== s).map((q) => q.city), ...PERSONAS.map((p) => p.name)].map((n) => n.toLowerCase());
    let n = want; for (let i = 2; used.includes(n.toLowerCase()); i++) n = `${want.slice(0, CITY_SIZE - 2)} ${String(i)}`; s.city = n;
  }
  /** Manda quien lleva más tiempo conectado. */
  private lead(): void { if (!this.seats.some((s) => s.id === this.host && s.peer)) this.host = this.seats.find((s) => s.peer)?.id ?? 0; }

  leave(id: number, peer: Peer, bye: boolean): void {
    const s = this.seats.find((q) => q.id === id); if (!s || s.peer !== peer) return;
    s.peer = null; s.gone = this.now(); s.sent = null; if (bye) { if (this.phase === 'partida') this.care(s); else this.seats = this.seats.filter((q) => q !== s); }
    if (this.pause?.by === s.id) this.pause = null; if (!this.size) this.empty = this.now(); this.lead(); this.share();
  }
  /** La máquina cuida su ciudad hasta que vuelva. */
  private care(s: Seat): void { const c = this.world?.cities[s.at]; if (c?.human) c.away = true; }

  message(id: number, data: unknown): void {
    const s = this.seats.find((q) => q.id === id); if (!s || typeof data !== 'string' || data.length > 2000 || --s.budget < 0) return;
    const m = read(data); if (!m) return; const boss = s.id === this.host, w = this.world, play = this.phase === 'partida' && !!w && s.at >= 0 && !s.out;
    switch (m.t) {
      case 'eco': this.tell(s, { t: 'eco' }); return;
      case 'yo': if (this.phase === 'espera') { this.dress(s, m); this.share(); } return;
      case 'reglas': if (boss && this.phase === 'espera' && (m.mode === 'partida' || m.mode === 'rondas') && LEVELS.includes(m.level)) { this.mode = m.mode; this.level = m.level; this.share(); } return;
      case 'empieza': if (boss && this.phase === 'espera' && this.size >= 2) this.start(); return;
      case 'otra': if (boss && this.phase === 'final') this.lobby(); return;
      case 'saca': { const q = this.seats.find((x) => x.id === m.id); if (!boss || !q || q === s || this.phase !== 'espera') return; this.banned.add(q.key); this.seats = this.seats.filter((x) => x !== q); this.tell(q, { t: 'error', why: 'expulsado' }); q.peer?.close(); this.share(); return; }
      case 'ritmo': if (SPEEDS.includes(m.v)) { s.want = m.v; if (this.pause?.by === s.id) this.pause = null; this.share(); } return;
      case 'pausa': if (m.on === false) { if (this.pause?.by === s.id) this.pause = null; } else if (play && !this.pause && s.pauses > 0) { s.pauses--; this.pause = { by: s.id, left: REST }; } this.share(); return;
      case 'orden': {
        if (!Number.isInteger(m.n) || m.n <= s.k) return; const c = play ? readCmd(m.c) : null; s.k = m.n; s.dirty = true;
        this.tell(s, { t: 'hecho', n: m.n, r: c && !w!.recess ? act(w!, s.at, turned(c, s.at)) : { ok: false, why: w?.recess ? 'Entre rondas el tiempo está quieto' : 'No se puede' } }); if (c && 'to' in c) for (const q of this.seats) q.dirty = true; return;
      }
      case 'responde': { if (!play) return; const said = Number.isInteger(m.i) ? this.answer(s, m.i, m.e) : null; if (said) this.tell(s, { t: 'dijo', s: said }); for (const q of this.seats) q.dirty = true; return; }
      case 'ayuda': { if (!play || typeof m.id !== 'string') return; const n = takePerk(w!, m.id, w!.cities[s.at]); if (n) { this.tell(s, { t: 'dijo', s: n }); this.picked(); } return; }
      default:
    }
  }
  private answer(s: Seat, i: number, event?: string): string | null {
    const w = this.world!, c = w.cities[s.at]!; if (event !== undefined && w.desks?.[s.at]?.pending?.event !== event) return null;
    const said = atDesk(w, c, () => choose(w, i, c)); if (said !== null) s.slow = 0; return said;
  }
  /** Alguien escogió su ayuda: si era la última persona, el tiempo vuelve a correr. */
  private picked(): void { this.since = this.world?.recess ? this.since : 0; for (const q of this.seats) q.dirty = true; this.share(); }

  private start(): void {
    const team = this.seats.filter((s) => s.peer); this.seats = team;
    this.world = makeWorld({ seed: Math.floor(this.random() * 1e6), difficulty: this.level, mode: this.mode, people: team.map((s) => ({ city: s.city, by: s.name })) });
    team.forEach((s, i) => { s.at = i; s.out = false; s.sent = null; s.k = 0; s.want = 1; s.pauses = PAUSES; s.slow = 0; });
    step(this.world); this.phase = 'partida'; this.acc = 0; this.since = 0; this.pause = null; this.last = this.now(); this.share(); for (const s of team) this.show(s);
  }
  private lobby(): void { this.phase = 'espera'; this.world = null; this.pause = null; this.seats = this.seats.filter((s) => s.peer); for (const s of this.seats) { s.at = -1; s.out = false; s.sent = null; } this.lead(); this.share(); }

  /** La velocidad de todos es la más baja que pida alguien conectado. */
  get speed(): number { const on = this.seats.filter((s) => s.peer && !s.out); return on.length ? Math.min(...on.map((s) => s.want)) : 1; }
  /** Se llama varias veces por segundo. */
  tick(): void {
    const now = this.now(), dt = Math.min(2, Math.max(0, (now - this.last) / 1000)); this.last = now;
    for (const s of this.seats) s.budget = Math.min(FLOOD, s.budget + FLOOD * dt);
    if (this.phase !== 'partida' || !this.world) { const old = this.seats.filter((s) => !s.peer && now - s.gone > EMPTY_LOBBY * 1000); if (old.length) { this.seats = this.seats.filter((s) => !old.includes(s)); this.share(); } return; }
    const w = this.world; for (const s of this.seats) if (!s.peer && now - s.gone > CARE * 1000) this.care(s);
    if (!this.size) return;
    if (this.pause) { this.pause.left -= dt; if (this.pause.left <= 0) { this.pause = null; this.share(); } }
    else if (w.recess) {
      if (!this.since) { this.since = 0.001; this.share(); } this.since += dt;
      for (const s of this.seats) { const c = w.cities[s.at]; if (!w.recess || !c?.human || w.recess.done?.includes(s.at) || !(c.away || this.since > PICK)) continue; takePerk(w, w.recess.perks[Math.floor(this.random() * w.recess.perks.length)]!, c); this.picked(); }
    } else {
      this.since = 0; this.acc += dt * this.speed;
      for (const s of this.seats) { const c = w.cities[s.at], p = w.desks?.[s.at]?.pending; if (!c?.human || !p) { s.slow = 0; continue; } s.slow += dt; if (!c.away && s.slow < ANSWER) continue;
        // Nadie contestó: la última salida que se pueda, que casi siempre es la de no hacer nada.
        for (let i = (eventOf(p.event)?.choices.length ?? 1) - 1; i >= 0; i--) if (this.answer(s, i) !== null) break; const d = w.desks?.[s.at]; if (d?.pending === p) d.pending = null; s.slow = 0; s.dirty = true; }
      for (let n = 0; n < 3 && this.acc >= TICK_SECONDS && !w.over && !w.recess; n++) { this.acc -= TICK_SECONDS; step(w); for (const s of this.seats) if (!s.out) s.dirty = true; }
      for (const s of this.seats) if (!s.out && s.at >= 0 && w.cities[s.at]!.fell) { s.out = true; this.share(); }
    }
    for (const s of this.seats) if (s.dirty) this.show(s);
    if (w.over) { this.phase = 'final'; this.pause = null; for (const s of this.seats) s.at = -1; this.share(); }
  }

  /** Le manda a una persona lo que cambió en su copia del mundo, o la copia entera si no tiene ninguna. */
  private show(s: Seat): void {
    s.dirty = false; if (!this.world || !s.peer || s.at < 0) return; const v = viewFor(this.world, s.at), part = this.acc / TICK_SECONDS;
    if (s.sent) this.tell(s, { t: 'paso', d: diff(s.sent, v) ?? 0, k: s.k, part }); else this.tell(s, { t: 'mundo', w: v, k: s.k, part }); s.sent = v;
  }
  private tell(s: Seat, m: FromRoom): void { s.peer?.send(JSON.stringify(m)); }
  private share(force = false): void {
    const r = this.world?.recess, m: Lobby = { t: 'sala', code: this.code, phase: this.phase, host: this.host, mode: this.mode, level: this.level, speed: this.speed, pause: this.pause && { by: this.pause.by, left: Math.ceil(this.pause.left) }, crew: this.seats.map((s) => ({ id: s.id, name: s.name, city: s.city, on: !!s.peer, out: s.out, want: s.want, pauses: s.pauses, due: !!r && s.at >= 0 && !!this.world!.cities[s.at]?.human && !r.done?.includes(s.at) })) };
    const text = JSON.stringify(m); if (text === this.told && !force) return; this.told = text; for (const s of this.seats) s.peer?.send(text);
  }
}
/** La persona nombra las ciudades como las ve; el mundo, por su número de verdad. */
const turned = (c: Cmd, me: number): Cmd => ('to' in c ? { ...c, to: real(me, c.to) } : c);
function read(raw: string): ToRoom | null { try { const m = JSON.parse(raw) as unknown; return m && typeof m === 'object' && typeof (m as { t?: unknown }).t === 'string' ? (m as ToRoom) : null; } catch { return null; } }
