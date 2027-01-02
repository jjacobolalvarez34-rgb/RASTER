// DAKART con amigos: la conexión de este computador con la sala. Puede estar en este mismo equipo,
// en el de un amigo (red local o VPN) o en internet (apps/sala). Las reglas están en packages/games/derrape/room.ts.

import type { Wire } from './duo.ts';
import type { Race, Racer } from '../../../../packages/games/derrape/race.ts';
import { parseEvents, type DakartEvent } from '../../../../packages/games/derrape/event.ts';
import type { Cause } from '../../../../packages/games/derrape/fault.ts';
import { due, lineUp, mine, reach } from '../../../../packages/games/derrape/race.ts';
import { BOT, FEW, MAX_CREW, N, newCode, official, pack, RATE, RATE_MANY, SIZE, unpackAll, VERSION, type Can, type FromRoom, type Listed, type Mate, type Sign, type ToRoom, type Why } from '../../../../packages/games/derrape/wire.ts';

export type Where = 'local' | 'linea';
/** Sala por internet: solo si al compilar se dijo dónde quedó (VITE_SALA_URL). */
export const ONLINE = String(import.meta.env.VITE_SALA_URL ?? '').trim().replace(/\/+$/, '');
export const WHY: Record<Why | 'sin-red' | 'caida', string> = {
  'no-existe': 'No hay ninguna sala con ese código.',
  ocupada: 'Ese código ya está en uso. Intenta otra vez.',
  llena: 'La sala está llena.',
  version: 'Los dos juegos no tienen la misma versión. Actualicen y vuelvan a entrar.',
  publico: 'Ya hay treinta personas viendo esta carrera.',
  vacia: 'Se acabó: ya no hay nadie corriendo ahí.',
  sola: 'Esa carrera es de uno solo: la puedes ver, pero no correr.',
  temprano: 'Este evento todavía no abre. La sala se abre media hora antes de la salida.',
  expulsado: 'Quien manda en la sala te sacó.',
  llenas: 'Este equipo ya tiene demasiadas salas abiertas.',
  'sin-red': 'No se pudo conectar con la sala.',
  caida: 'Se perdió la conexión con la sala.',
};
export interface Me { name: string; car: string; paint: number; land: string }
export interface OpenRooms { rooms: Listed[]; doors: { address: string; kind: string }[] }
type Sala = Extract<FromRoom, { t: 'sala' }>;
export interface Calls {
  /** Cambió algo en la sala: gente, mapa, llegadas. */
  sala(now: Sala, before: Sala | null): void;
  arranca(m: Extract<FromRoom, { t: 'arranca' }>): void;
  golpe(id: number, d: number[], p: number[], old: boolean): void;
  fuera(id: number, boom: boolean): void;
  /** La sala penalizó a alguien, o levantaron a un varado. */
  multa(id: number, con: number, s: number, why: Cause): void;
  rescate(id: number, by: number, s: number): void;
  carro(v: Float32Array): void;
  /** Tu copiloto cantó algo, o marcó un punto en la carta. */
  sena(s: Sign): void;
  marca(at: [number, number] | null): void;
  /** Quien lleva la transmisión cambió de cámara, o la soltó. */
  toma(cam: string | null, who: number): void;
  /** Alguien quiere conectarse directo para hablar. */
  cable(id: number, d: string): void;
  /** Se acabó: la sala no dejó entrar o la conexión no volvió. */
  fin(why: string): void;
}

/** Un número al azar de este equipo, siempre el mismo. Solo lo conoce la sala: sirve para que un expulsado no vuelva a entrar. */
const gear = (): string => {
  try { const k = 'dakart-equipo', v = localStorage.getItem(k) ?? crypto.getRandomValues(new Uint32Array(4)).join('-'); localStorage.setItem(k, v); return v; } catch { return ''; }
};
const base = (where: Where): string => (where === 'linea' ? ONLINE : location.origin).replace(/^http/, 'ws');
/** Salas abiertas en este equipo. null si esta página no tiene un servidor de RASTER detrás. */
export async function openRooms(): Promise<OpenRooms | null> {
  try {
    const r = await fetch('/sala/abiertas', { signal: AbortSignal.timeout(2500) });
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) return null;
    const v = (await r.json()) as OpenRooms;
    return Array.isArray(v.rooms) && Array.isArray(v.doors) ? v : null;
  } catch { return null; }
}

/** Carreras abiertas en internet, si esta versión sabe dónde están las salas. */
export async function openOnline(): Promise<Listed[]> {
  if (!ONLINE) return [];
  try { const v = (await (await fetch(`${ONLINE}/sala/abiertas`, { signal: AbortSignal.timeout(4000) })).json()) as { rooms: Listed[] }; return Array.isArray(v.rooms) ? v.rooms : []; } catch { return []; }
}

/** Los eventos programados, y cuánto adelanta el reloj del servidor al de este equipo. null si no se pudo preguntar. */
export async function openEvents(): Promise<{ events: DakartEvent[]; shift: number } | null> {
  if (!ONLINE) return null;
  try { const v = (await (await fetch(`${ONLINE}/sala/eventos`, { signal: AbortSignal.timeout(5000) })).json()) as { now: number; events: unknown }; return Number.isFinite(v.now) ? { events: parseEvents(v.events), shift: v.now - Date.now() } : null; } catch { return null; }
}

/** En una partida para dos en el mismo computador, la sala está en la página y no en la red. */
let inside: ((code: string, create: boolean) => Wire) | null = null;
export const stayInside = (f: typeof inside): void => { inside = f; };
/** Cuánto se intenta volver cuando se cae la conexión: menos de lo que la sala guarda el puesto. */
const RETRY = 20_000;
export class Link {
  id = 0;
  sala: Sala | null = null;
  /** Hora de la salida, en el reloj de la sala. 0 = todavía no se sabe. */
  at = 0;
  /** Ida y vuelta de un mensaje, en milisegundos. */
  ping = 0;
  online = false;
  /** La última salida que dio la sala. */
  run: Extract<FromRoom, { t: 'arranca' }> | null = null;
  private ws: Wire | null = null;
  private key = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  private offset = 0;
  private bestTrip = Infinity;
  private beats = 0;
  private lostAt = 0;
  private done = false;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private wait = 0;
  private dentT = 0;
  private dentSum = 0;
  /** Todavía no ha contado cómo sale su carro. */
  private dentNew = true;
  private out: Float32Array | null = null;
  private sums: number[] = [];
  private told: boolean[] = [];

  constructor(readonly where: Where, readonly code: string, private create: boolean, private me: Me, private on: Calls, /** Solo mira la carrera. */ readonly watch = false) {
    this.open();
    const beat = (): void => { this.echo(); this.timers[0] = setTimeout(beat, this.bestTrip === Infinity ? 400 : this.watch && ++this.beats > 4 ? 20_000 : 2500); };
    beat();
    addEventListener('pagehide', this.bye);
  }
  static create(where: Where, me: Me, on: Calls): Link { return new Link(where, newCode(), true, me, on); }

  get host(): boolean { return !!this.sala && this.sala.host === this.id; }
  get crew(): Mate[] { return this.sala?.crew ?? []; }
  /** Uno mismo, como lo ve la sala. El público no está en la lista. */
  get mine(): Mate | undefined { return this.crew.find((m) => m.id === this.id); }
  /** Lo que sabe hacer esta sala: una publicada antes puede no tenerlo. */
  can(what: Can): boolean { return this.sala?.can?.includes(what) ?? false; }
  /** Este computador lleva los carros de la máquina en la carrera que corre. */
  get drives(): boolean { return !!this.id && this.run?.drive === this.id; }
  /** Segundos de carrera según la sala: negativo es la cuenta atrás. null si aún no hay salida. */
  get time(): number | null { return this.at ? (Date.now() + this.offset - this.at) / 1000 : null; }

  /** La hora de la sala. */
  get clock(): number { return Date.now() + this.offset; }

  send(m: ToRoom): void { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  dress(me: Me): void { this.me = me; this.send({ t: 'yo', ...me }); }

  /** Cuenta dónde va el carro de aquí, y sus golpes cuando cambian. Si lleva los de la máquina, también los de ellos. */
  tell(r: Race, dt: number, booms: ReadonlySet<number>): void {
    if (this.ws?.readyState !== 1 || r.time < 0) return;
    const bots = this.drives ? r.racers.filter((q) => q.id !== undefined && !q.net) : [];
    for (const q of bots) {
      if (this.told[q.id!] || (!q.finish && !q.out)) continue;
      this.told[q.id!] = true;
      this.send(q.out ? { t: 'fuera', boom: booms.has(r.racers.indexOf(q)), id: q.id! } : { t: 'llego', time: q.finish, id: q.id! });
    }
    const a: Racer = r.racers[0]!;
    this.wait -= dt;
    this.dentT -= dt;
    if (this.dentT <= 0) {
      this.dentT = 0.6;
      let sum = 0;
      for (const v of a.dents) sum += v;
      for (const v of a.parts) sum += v;
      // Los golpes que trae de la etapa anterior no son nuevos.
      if (sum !== this.dentSum) { this.dentSum = sum; this.send({ t: 'golpe', d: [...a.dents], p: [...a.parts], ...(this.dentNew ? { old: true } : {}) }); }
      this.dentNew = false;
      for (const q of bots) {
        let all = 0;
        for (const v of q.dents) all += v;
        for (const v of q.parts) all += v;
        if (all === (this.sums[q.id!] ?? 0)) continue;
        this.sums[q.id!] = all;
        this.send({ t: 'golpe', d: [...q.dents], p: [...q.parts], id: q.id! });
      }
    }
    // Si la red está atascada, mejor saltarse un dato viejo que hacer fila.
    if (this.wait > 0 || this.ws.bufferedAmount > 4000) return;
    this.wait = Math.max(0, this.wait + 1 / (r.racers.length > FEW ? RATE_MANY : RATE));
    if (this.out?.length !== SIZE * (1 + bots.length)) this.out = new Float32Array(SIZE * (1 + bots.length));
    pack(a, r.time, reach(r, a.car, r.trek?.next), this.out.subarray(0, SIZE));
    bots.forEach((q, n) => { const v = this.out!.subarray((n + 1) * SIZE, (n + 2) * SIZE); pack(q, r.time, reach(r, q.car, q.passed), v); v[N.id] = q.id!; });
    this.ws.send(this.out as Float32Array<ArrayBuffer>);
  }
  /** Deja de llevar los carros de la máquina: a los que siguen corriendo se les calcula la hora de llegada. */
  release(r: Race): void {
    if (!this.drives || this.sala?.phase !== 'carrera' || r.time < 0) return;
    for (const q of mine(r)) { if (this.told[q.id!]) continue; this.told[q.id!] = true; this.send({ t: 'llego', time: due(r, q), id: q.id! }); }
  }
  /** Cuenta la carrera de uno solo, con sus rivales. Las posiciones solo viajan si alguien la está viendo. */
  tellAll(r: Race, dt: number, booms: ReadonlySet<number>): void {
    if (this.ws?.readyState !== 1 || this.sala?.phase !== 'carrera') return;
    const id = (n: number): number => (n ? BOT + n - 1 : 0);
    r.racers.forEach((a, n) => {
      if (this.told[n] || (!a.finish && !a.out)) return;
      this.told[n] = true;
      this.send(a.out ? { t: 'fuera', boom: booms.has(n), id: id(n) } : { t: 'llego', time: official(a), id: id(n) });
    });
    if (!this.sala.eyes) { this.sums = []; return; }
    this.wait -= dt;
    this.dentT -= dt;
    if (this.dentT <= 0) {
      this.dentT = 0.6;
      r.racers.forEach((a, n) => {
        let sum = 0;
        for (const v of a.dents) sum += v;
        for (const v of a.parts) sum += v;
        if (sum === (this.sums[n] ?? 0)) { this.sums[n] = sum; return; }
        // Lo que ya traía cuando alguien empezó a mirar no es un golpe nuevo.
        this.send({ t: 'golpe', d: [...a.dents], p: [...a.parts], id: id(n), ...(this.sums[n] === undefined ? { old: true } : {}) });
        this.sums[n] = sum;
      });
    }
    if (this.wait > 0 || this.ws.bufferedAmount > 8000) return;
    this.wait = Math.max(0, this.wait + 1 / RATE);
    const all = new Float32Array(SIZE * r.racers.length);
    r.racers.forEach((a, n) => { const v = all.subarray(n * SIZE, (n + 1) * SIZE); pack(a, r.time, reach(r, a.car, n ? a.passed : r.trek?.next), v); v[N.id] = id(n); });
    this.ws.send(all as Float32Array<ArrayBuffer>);
  }
  /** Empieza a mostrar una carrera contra la máquina. */
  emit(r: Race, luck: number | null): void {
    const { me, order } = lineUp(r);
    this.fresh();
    this.send({ t: 'emite', map: r.track.map.id, level: r.level, seed: r.seed, luck, me, grid: order.map((n) => { const a = r.racers[n]!; return { name: a.name, car: a.car.spec.id, paint: a.paint, land: a.land }; }) });
  }
  /** El reloj de una carrera ajena sale de sus posiciones: la que llegó más rápido manda, y de un golpe si hubo pausa. */
  private sync(time: number): void {
    const at = Date.now() + this.offset - time * 1000;
    this.at = !this.at || Math.abs(at - this.at) > 1500 ? at : Math.min(at, this.at + 3);
  }
  /** Antes de cada carrera. */
  fresh(): void { this.at = 0; this.wait = 0; this.dentT = 0; this.dentSum = 0; this.dentNew = true; this.sums = []; this.told = []; }

  leave(): void { this.bye(); }
  private bye = (): void => {
    if (this.done) return;
    this.stop();
    this.ws?.close(4000);
  };
  private stop(): void {
    this.done = true;
    this.online = false;
    this.timers.forEach(clearTimeout);
    removeEventListener('pagehide', this.bye);
  }
  private end(why: string): void { if (this.done) return; this.stop(); this.ws?.close(4000); this.on.fin(why); }

  private echo(): void { this.send({ t: 'eco', c: Date.now() }); }
  private open(): void {
    let ws: Wire;
    try { ws = inside ? inside(this.code, this.create) : new WebSocket(`${base(this.where)}/sala/${this.code}${this.create ? '?nueva=1' : ''}`); } catch { this.end(WHY['sin-red']); return; }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    const slow = setTimeout(() => ws.close(), 6000);
    ws.onopen = () => { ws.send(JSON.stringify({ t: 'hola', v: VERSION, key: this.key, cap: MAX_CREW, rally: true, years: [2026, 2027], rules: true, gear: gear(), ...this.me, ...(this.watch ? { ver: true } : {}) } satisfies ToRoom)); this.echo(); };
    ws.onmessage = (e: MessageEvent<string | ArrayBuffer>) => {
      if (this.done || ws !== this.ws) return;
      if (typeof e.data !== 'string') { for (const v of unpackAll(e.data)) { if (this.watch && this.run?.luck !== undefined) this.sync(v[N.time]!); this.on.carro(v); } return; }
      let m: FromRoom;
      try { m = JSON.parse(e.data) as FromRoom; } catch { return; }
      if (m.t === 'hola') { clearTimeout(slow); this.id = m.id; this.online = true; this.create = false; this.lostAt = 0; }
      else if (m.t === 'eco') {
        const now = Date.now(), trip = now - m.c;
        this.ping = this.ping ? this.ping * 0.7 + trip * 0.3 : trip;
        // La medida más rápida es la que menos se equivoca; se deja envejecer por si cambia la red.
        this.bestTrip += 0.4;
        if (trip <= this.bestTrip) { this.bestTrip = trip; this.offset = m.s - (m.c + now) / 2; }
      } else if (m.t === 'sala') { const before = this.sala; this.sala = m; this.on.sala(m, before); }
      else if (m.t === 'arranca') { this.fresh(); this.run = m; this.on.arranca(m); }
      else if (m.t === 'ya') this.at = m.at;
      else if (m.t === 'golpe') this.on.golpe(m.id, m.d, m.p, m.old === true);
      else if (m.t === 'fuera') this.on.fuera(m.id, m.boom);
      else if (m.t === 'multa') this.on.multa(m.id, m.con, m.s, m.why);
      else if (m.t === 'rescate') this.on.rescate(m.id, m.by, m.s);
      else if (m.t === 'cable') this.on.cable(m.id, m.d);
      else if (m.t === 'sena') this.on.sena(m.s);
      else if (m.t === 'marca') this.on.marca(m.at);
      else if (m.t === 'toma') this.on.toma(m.cam, m.who);
      else if (m.t === 'error') this.end(WHY[m.why] ?? WHY['sin-red']);
    };
    ws.onclose = () => {
      clearTimeout(slow);
      if (this.done || ws !== this.ws) return;
      this.online = false;
      // Nunca entró: no hay a qué volver.
      if (!this.id) return this.end(WHY['sin-red']);
      this.lostAt ||= Date.now();
      if (Date.now() - this.lostAt > RETRY) return this.end(WHY.caida);
      this.timers[1] = setTimeout(() => { if (!this.done) this.open(); }, 1200);
    };
  }
}
