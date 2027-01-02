// DAKART con amigos: la sala. Reparte los mensajes, dice quién manda, da la salida y anota las llegadas.
// No sabe de red ni de relojes: la usan igual el servidor de RASTER (red local o VPN) y el de Cloudflare.

import { CARS } from './cars.ts';
import { DOORS, LATE, LONGEST, seedOf, WARM, type DakartEvent } from './event.ts';
import { CAUSES, FINES, type Cause } from './fault.ts';
import { COUNTRIES, HOME } from './flags.ts';
import { AID } from './rescue.ts';
import { isYear, MAPS, RALLY_IDS, TREK_IDS, type Year } from './maps.ts';
import { CABLE, CALM, cleanName, FEW, MAX_CREW, MAX_VOICE, MAX_EYES, BOT, BYTES, LAG, HELPING, N, official, SHOTS, SIGNS, SOS, unpackAll, VERSION, type Can, type FromRoom, type Listed, type Mate, type Phase, type ToRoom, type Tour, type Why, yearOf } from './wire.ts';

export interface Peer { send(data: string | Uint8Array): void; close(): void }
interface Seat extends Mate { /** Cuándo dio su última seña. */ said: number; fine: number; /** Conoce la ayuda y las penalizaciones. */ rules: boolean; /** Desde cuándo está varado, o ayudando; 0 = no. */ sos: number; giving: number; /** Hora de su última penalización. */ fined: number; /** Este equipo. */ gear: string; /** Sabe del rally con amigos, y cuáles trae. */ tours: boolean; years: Year[]; /** Quién lo lleva, si es de la máquina. */ driver: number; key: string; cap: number; fresh: boolean; peer: Peer | null; gone: number; budget: number; at: number; last: Uint8Array | null; hurt: Extract<FromRoom, { t: 'golpe' }> | null }
/** Alguien del público: recibe todo y no manda nada que cambie la carrera. Su número es negativo. */
interface Eye { id: number; key: string; peer: Peer; budget: number; at: number }

const LEVELS = ['facil', 'normal', 'dificil'];
/** Cuántos rivales de la máquina caben: con quien los lleva, un solo mensaje de posiciones. */
const BOTS = FEW - 1;
/** Con toda la gente ya en la meta, cuánto se espera a que digan a qué hora llegan los de la máquina. */
const WAIT = 8000;
/** La cuenta atrás (3,4 s) y un poco más, para que el aviso alcance a llegarles a todos. */
const COUNT = 4200;
/** Cuánto se espera a quien todavía carga, y cuánto se le guarda el puesto a quien se le cayó la conexión. */
export const SLOW = 60_000, KEEP = 25_000;
/** Mensajes por segundo que se le aceptan a cada quien. */
const FLOOD = 60, FLOOD_EYE = 5;
/** Milisegundos entre lo que vio un computador de un choque y lo que vio el otro, y entre dos penalizaciones al mismo. */
const AGREE = 2500, AGAIN = 4000;
/** Con más de ocho corriendo, las posiciones salen juntas cada tantos milisegundos y no una por una. */
const BUNDLE = 60;

export class Room {
  phase: Phase = 'espera';
  map = 'travesia';
  level = 'normal';
  /** La carrera de uno solo contra la máquina: se ve, pero no se entra a correr. */
  solo = false;
  /** Quien manda la dejó en la lista de internet. */
  open = false;
  /** Se corre el rally por etapas, con tabla acumulada. */
  private rally: Tour | null = null;
  private banned = new Set<string>();
  /** Desde cuándo ya no corre nadie de carne y hueso. */
  private calm = 0;
  private seats: Seat[] = [];
  private eyes: Eye[] = [];
  /** La última salida: quien llega a mirar a mitad de carrera la necesita para armar la misma. */
  private run: Extract<FromRoom, { t: 'arranca' }> | null = null;
  /** Culpas que contó un solo computador y esperan al otro. */
  private claims: { by: number; id: number; con: number; s: number; at: number }[] = [];
  /** Quién ya ayudó a quién en esta carrera: cada ayuda se paga una vez. */
  private helped = new Set<string>();
  /** La toma que puso quien lleva la transmisión: quien llega a mirar la necesita. */
  private take: Extract<FromRoom, { t: 'toma' }> | null = null;
  private next = 1;
  private host = 0;
  /** Cuándo empezó la carga, y a qué hora fue (o será) la salida. */
  private since = 0;
  private at = 0;
  private empty: number;
  private sent = 0;

  constructor(readonly code: string, private now: () => number = Date.now, private random: () => number = Math.random, /** El evento de esta sala, hasta que se corre; después queda como una sala cualquiera. */ public event: DakartEvent | null = null) {
    this.empty = now();
    if (event) { this.map = event.map; this.level = event.level; this.open = true; }
  }

  /** Cuántos caben: lo que sepa el juego más viejo de la sala. */
  get max(): number { return this.seats.reduce((n, s) => Math.min(n, s.bot ? n : s.cap), MAX_CREW); }
  get size(): number { return this.seats.filter((s) => s.peer).length; }
  get boss(): string { return this.event?.name ?? this.seats.find((s) => s.id === this.host)?.name ?? ''; }
  /** Lo que se cuenta de ella en la lista de carreras, o null si no hay nada que ver. */
  get brief(): Listed | null { return !this.size || (this.solo && this.phase === 'espera') ? null : { code: this.code, host: this.boss, players: this.size, busy: this.phase !== 'espera', map: this.map, solo: this.solo, max: this.max }; }
  /** Nadie conectado hace rato: se puede borrar. */
  get dead(): boolean { return !this.size && !(this.event && this.eyes.length) && this.now() - this.empty > KEEP; }

  /** El primer mensaje de una conexión. Devuelve su número en la sala, o null si no entró. */
  enter(peer: Peer, raw: string, create: boolean): number | null {
    const m = read(raw), no = (why: Why): null => { peer.send(JSON.stringify({ t: 'error', why } satisfies FromRoom)); peer.close(); return null; };
    if (m?.t !== 'hola' || typeof m.key !== 'string' || m.key.length < 8 || m.key.length > 64) { peer.close(); return null; }
    if (m.v !== VERSION) return no('version');
    if (this.event && this.now() < this.event.at - DOORS) return no('temprano');
    const gear = typeof m.gear === 'string' ? m.gear.slice(0, 64) : '';
    if (this.banned.has(m.key) || (gear && this.banned.has(gear))) return no('expulsado');
    const years = m.rally !== true ? [] : Array.isArray(m.years) ? m.years.filter(isYear).slice(0, 2) : [2026 as Year];
    if (this.rally && !years.includes(yearOf(this.rally))) return no('version');
    if (m.ver === true) return this.watch(peer, m.key, no);
    let s = this.seats.find((q) => q.key === m.key);
    if (s) { const old = s.peer; s.peer = null; old?.close(); }
    else {
      if (create && (this.seats.length || this.event)) return no('ocupada');
      if (!create && !this.seats.length && !this.event) return no('no-existe');
      if (this.solo) return no('sola');
      const cap = Number.isInteger(m.cap) ? Math.min(MAX_CREW, Math.max(FEW, m.cap!)) : FEW;
      // La gente va primero: si no cabe, le deja el puesto uno de la máquina.
      if (this.seats.length >= Math.min(cap, this.max) && this.phase === 'espera' && this.seats.some((q) => q.bot)) this.seats.splice(this.seats.map((q) => !!q.bot).lastIndexOf(true), 1);
      if (this.seats.length >= Math.min(cap, this.max)) return no('llena');
      s = this.seat(this.next++, m.key);
      s.cap = cap;
      s.gear = gear; s.tours = m.rally === true; s.years = years; s.rules = m.rules === true;
      this.seats.push(s);
    }
    s.peer = peer; s.on = true; s.gone = 0;
    this.dress(s, m);
    this.lead();
    this.tell(s, { t: 'hola', id: s.id, code: this.code, now: this.now() });
    if (this.phase === 'carrera' && s.racing) this.tell(s, { t: 'ya', at: this.at });
    this.share();
    // Quien no maneja se había caído: se le vuelve a contar la carrera, como al público.
    if (s.post && this.phase !== 'espera' && this.run) this.tell(s, this.run);
    return s.id;
  }

  private seat(id: number, key: string): Seat { return { id, key, fine: 0, rules: false, sos: 0, giving: 0, fined: 0, gear: '', tours: false, years: [], driver: 0, cap: FEW, fresh: false, peer: null, name: '', car: 'colibri', paint: 0, land: HOME, on: true, racing: false, ready: false, finish: 0, out: false, gone: 0, budget: FLOOD, at: this.now(), said: 0, last: null, hurt: null }; }
  /** Entra alguien a mirar. No ocupa puesto y nadie lo espera para dar la salida. */
  private watch(peer: Peer, key: string, no: (why: Why) => null): number | null {
    if (!this.seats.length && !this.event) return no('no-existe');
    const old = this.eyes.find((e) => e.key === key);
    if (!old && this.eyes.length >= MAX_EYES) return no('publico');
    if (old) { this.eyes = this.eyes.filter((e) => e !== old); old.peer.close(); }
    const e: Eye = { id: old?.id ?? -this.next++, key, peer, budget: FLOOD_EYE * 2, at: this.now() };
    this.eyes.push(e);
    this.tell(e, { t: 'hola', id: e.id, code: this.code, now: this.now() });
    this.share();
    if (this.phase !== 'espera' && this.run) this.tell(e, this.run);
    if (this.phase === 'carrera' && !this.solo) this.tell(e, { t: 'ya', at: this.at });
    return e.id;
  }
  /** Ya cargó: se le cuenta cómo va la carrera hasta ahora. */
  private catchUp(e: Seat | Eye): void {
    if (this.phase !== 'carrera') return;
    // En la carrera de uno solo el reloj es el suyo (puede ponerla en pausa) y viene en las posiciones.
    if (!this.solo) this.tell(e, { t: 'ya', at: this.at });
    for (const s of this.seats) {
      if (!s.racing) continue;
      if (s.last) e.peer?.send(s.last);
      if (s.hurt) this.tell(e, { ...s.hurt, old: true });
    }
    if (this.take) this.tell(e, this.take);
  }

  /** Manda quien la creó; si se fue, el que sigue. En un evento, nadie. */
  private lead(): void { if (this.event) this.host = 0; else if (!this.seats.some((q) => q.id === this.host && q.peer)) this.host = this.seats.find((q) => q.peer)?.id ?? this.host; }

  /** La conexión se cayó o se fue. Con `bye` se va del todo. */
  leave(id: number, peer?: Peer, bye = false): void {
    if (id < 0) {
      const left = this.eyes.filter((e) => e.id !== id || (peer && e.peer !== peer));
      if (left.length !== this.eyes.length) { this.eyes = left; this.share(); }
      return;
    }
    const s = this.seats.find((q) => q.id === id);
    if (!s || (peer && s.peer && s.peer !== peer)) return;
    s.peer = null; s.on = false; s.gone = this.now();
    if (bye) { this.seats = this.seats.filter((q) => q !== s); this.orphans(); }
    this.lead();
    if (!this.size) this.empty = this.solo && bye ? -Infinity : this.now();
    this.share();
    this.check();
  }

  message(id: number, raw: string | ArrayBuffer | ArrayBufferView): void {
    const now = this.now(), fair = (s: Seat | Eye, flood: number): boolean => {
      s.budget = Math.min(flood * 2, s.budget + ((now - s.at) / 1000) * flood);
      s.at = now;
      return --s.budget >= 0;
    };
    if (id < 0) {
      const e = this.eyes.find((q) => q.id === id), m = e && fair(e, FLOOD_EYE) ? read(raw) : null;
      if (e && m?.t === 'eco' && Number.isFinite(m.c)) this.tell(e, { t: 'eco', c: m.c, s: now });
      else if (e && m?.t === 'listo') this.catchUp(e);
      return;
    }
    const s = this.seats.find((q) => q.id === id);
    if (!s?.peer || !fair(s, FLOOD)) return;
    if (typeof raw !== 'string') {
      if (this.phase !== 'carrera' || !s.racing) return;
      const list: Float32Array[] = [];
      for (const v of unpackAll(raw)) {
        const who = this.speaks(s, v[N.id]!);
        if (!who) continue;
        v[N.id] = who.id;
        const flags = v[N.flags]!;
        who.sos = flags & SOS ? who.sos || now : 0;
        who.giving = flags & HELPING ? who.giving || now : 0;
        who.last = new Uint8Array(v.buffer);
        who.fresh = true;
        list.push(v);
      }
      if (!list.length) return;
      if (this.seats.filter((q) => q.racing).length > FEW) {
        if (now - this.sent >= BUNDLE) this.bundle(now);
        return;
      }
      const data = new Uint8Array(list.length * BYTES);
      list.forEach((v, i) => data.set(new Uint8Array(v.buffer), i * BYTES));
      for (const q of this.seats) if (q !== s && (q.racing || q.post)) q.peer?.send(data);
      for (const e of this.eyes) e.peer.send(data);
      return;
    }
    const m = read(raw);
    if (!m) return;
    // Por quién habla: él mismo, o uno de los rivales que lleva su computador.
    const w = this.speaks(s, 'id' in m ? Number(m.id) : 0), id2 = w?.id ?? 0, run = this.phase === 'carrera' && !!w?.racing && !w.finish && !w.out;
    if (m.t === 'eco') { if (Number.isFinite(m.c)) this.tell(s, { t: 'eco', c: m.c, s: now }); }
    else if (m.t === 'yo') { if (this.phase !== 'espera') return; this.dress(s, m); this.share(); }
    else if (m.t === 'golpe') { if (this.phase === 'carrera' && w?.racing) { w.hurt = { t: 'golpe', id: w.id, d: nums(m.d, 32), p: nums(m.p, 7), ...(m.old === true ? { old: true } : {}) }; this.all(w.hurt, s); } }
    else if (m.t === 'listo') { if (s.post) return this.catchUp(s); if (this.phase !== 'carga' || !s.racing) { if (this.phase === 'carrera' && s.racing) this.tell(s, { t: 'ya', at: this.at }); return; } s.ready = true; this.share(); this.check(); }
    else if (m.t === 'llego') {
      if (!run) return;
      // La hora la pone la sala. La del jugador solo se acepta si coincide: así no cuenta la demora de la red.
      const real = (now - this.at) / 1000, said = Number(m.time);
      w.finish = Math.max(0.1, Number.isFinite(said) && (this.solo ? said < 86_400 : w.bot ? said > real - 2 && said < real + 3600 : Math.abs(said - real) < 2) ? said : real);
      this.share(); this.check();
    } else if (m.t === 'fuera') { if (!run) return; w.out = true; this.all({ t: 'fuera', id: id2, boom: m.boom === true }, s); this.share(); this.check(); }
    else if (m.t === 'voz') this.speak(s, m.on === true);
    else if (m.t === 'cable') this.pass(s, m);
    else if (m.t === 'puesto') this.place(s, m);
    else if (m.t === 'sena' || m.t === 'marca') this.guide(s, m, now);
    else if (m.t === 'toma') this.shoot(s, m);
    else if (m.t === 'culpa') this.blame(s, m, now);
    else if (m.t === 'rescate') this.thank(s, Number(m.by), now);
    else if (id !== this.host) return;
    else if (m.t === 'plan') {
      if (this.phase !== 'espera') return;
      if (TREK_IDS.includes(m.map) || MAPS.some((q) => q.id === m.map)) this.map = m.map;
      if (LEVELS.includes(m.level)) this.level = m.level;
      if (typeof m.open === 'boolean') this.open = m.open;
      if (m.rally === null) { if (this.rally) { const was = this.stages; this.rally = null; if (was.includes(this.map)) this.map = TREK_IDS[0]!; this.clear(); } }
      else if (Number.isInteger(m.rally)) {
        const year: Year = m.year === 2027 ? 2027 : 2026, map = RALLY_IDS[year][m.rally!];
        if (map && this.can.includes(year === 2027 ? 'rally27' : 'rally')) { this.rally = { stage: m.rally!, ran: 0, ...(year === 2027 ? { year } : {}) }; this.map = map; this.clear(); }
      }
      this.share();
    } else if (m.t === 'arranca') { if (!this.solo) this.start(); }
    else if (m.t === 'saca') this.kick(Number(m.id));
    else if (m.t === 'bots') { if (this.phase === 'espera' && !this.solo && Array.isArray(m.list)) this.crowd(s, m.list); }
    else if (m.t === 'emite') this.air(s, m);
    else if (m.t === 'cierra') { if (this.phase !== 'espera') this.end(); }
  }

  /** Los mapas del rally que se corre, en orden. */
  private get stages(): readonly string[] { return RALLY_IDS[yearOf(this.rally ?? undefined)]; }
  /** Todos los juegos de la sala conocen la ayuda y las penalizaciones. */
  private get fair(): boolean { return this.seats.every((s) => s.bot || s.rules); }
  get can(): Can[] { return this.event || this.solo ? [] : ['saca', 'bots', 'voz', 'puestos', ...(this.seats.every((s) => s.bot || s.tours) ? ['rally' as const] : []), ...(this.seats.every((s) => s.bot || s.years.includes(2027)) ? ['rally27' as const] : []), ...(this.fair ? ['reglas' as const] : [])]; }
  /** Piloto, copiloto o transmisión. En plena carrera solo lo escoge quien no la está corriendo, y entra de una vez. */
  private place(s: Seat, m: Extract<ToRoom, { t: 'puesto' }>): void {
    if (!this.can.includes('puestos') || (this.phase !== 'espera' && s.racing)) return;
    if (m.as === 'tele' ? this.seats.some((q) => q !== s && q.post === 'tele') : m.as === 'copi' ? !this.pilotFor(s, m.con) : m.as !== null) return;
    const was = s.post, rode = s.with;
    delete s.post; delete s.with;
    if (m.as) s.post = m.as;
    if (m.as === 'copi') s.with = this.pilotFor(s, m.con);
    this.share();
    if (s.post && this.phase !== 'espera' && this.run && (s.post !== was || s.with !== rode)) this.tell(s, this.run);
  }
  /** El piloto que pidió, si puede llevarlo; si no pidió ninguno, el primero que vaya solo. */
  private pilotFor(s: Seat, id?: number): number | undefined {
    const free = this.seats.filter((q) => q !== s && !q.bot && !q.post && (this.phase === 'espera' || q.racing) && !this.seats.some((v) => v !== s && v.with === q.id));
    return id === undefined ? free[0]?.id : free.find((q) => q.id === id)?.id;
  }
  /** Mientras se espera la salida, el copiloto que se quedó sin piloto pasa a otro que vaya solo; si no hay, vuelve a ser piloto. */
  private pair(): void {
    if (this.phase !== 'espera') return;
    for (const s of this.seats) {
      if (s.post !== 'copi' || this.seats.some((q) => q.id === s.with && !q.post)) continue;
      const id = this.pilotFor(s);
      if (id === undefined) { delete s.post; delete s.with; } else s.with = id;
    }
  }
  /** Lo que el copiloto le dice a su piloto, y a nadie más. */
  private guide(s: Seat, m: Extract<ToRoom, { t: 'sena' | 'marca' }>, now: number): void {
    const to = s.post === 'copi' && this.phase === 'carrera' && now - s.said >= CALM ? this.seats.find((q) => q.id === s.with && q.racing) : undefined;
    if (!to) return;
    if (m.t === 'sena') { if (!SIGNS.includes(m.s)) return; this.tell(to, { t: 'sena', s: m.s }); }
    else {
      if (m.at !== null && !(Array.isArray(m.at) && m.at.length === 2 && m.at.every((v) => Number.isFinite(v) && Math.abs(v) < 20_000))) return;
      this.tell(to, { t: 'marca', at: m.at && [Math.round(m.at[0]), Math.round(m.at[1])] });
    }
    s.said = now;
  }
  /** Lo que escoge quien lleva la transmisión lo ven todos los que la tengan abierta. */
  private shoot(s: Seat, m: Extract<ToRoom, { t: 'toma' }>): void {
    if (s.post !== 'tele' || this.phase !== 'carrera') return;
    if (m.cam === null) return this.cue(null, s);
    if ((SHOTS as readonly string[]).includes(m.cam) && this.seats.some((q) => q.id === m.who && q.racing)) this.cue({ t: 'toma', cam: m.cam, who: m.who }, s);
  }
  private cue(take: Extract<FromRoom, { t: 'toma' }> | null, but?: Seat): void {
    if (!take && !this.take) return;
    this.take = take;
    this.all(take ?? { t: 'toma', cam: null, who: 0 }, but);
  }
  /** Prende o apaga su voz. En un evento o en la carrera de uno solo no hay: ahí no son amigos. */
  private speak(s: Seat, on: boolean): void {
    if (on && (!this.can.includes('voz') || this.seats.filter((q) => q.voice && q !== s).length >= MAX_VOICE)) return;
    if (on === !!s.voice) return;
    if (on) s.voice = true; else delete s.voice;
    this.share();
  }
  /** Le lleva a otro lo que necesita para conectarse directo. Solo entre dos que prendieron la voz. */
  private pass(s: Seat, m: Extract<ToRoom, { t: 'cable' }>): void {
    const to = this.seats.find((q) => q.id === m.id && q !== s && !q.bot);
    if (s.voice && to?.voice && typeof m.d === 'string' && m.d.length <= CABLE) this.tell(to, { t: 'cable', id: s.id, d: m.d });
  }
  /** Un computador dice de quién fue la culpa de un choque. Se cobra cuando el del otro carro dice lo mismo; si los dos carros los lleva él, basta con él. */
  private blame(s: Seat, m: Extract<ToRoom, { t: 'culpa' }>, now: number): void {
    const p = this.seats.find((q) => q.id === m.id), q = this.seats.find((v) => v.id === m.con), runs = (v: Seat | undefined): v is Seat => !!v && v.racing && !v.finish && !v.out, voice = (v: Seat): number => (v.bot ? v.driver : v.id);
    if (this.phase !== 'carrera' || !this.run?.rules || p === q || !runs(p) || !runs(q) || !(FINES as readonly number[]).includes(m.s) || !Object.hasOwn(CAUSES, m.why)) return;
    if (voice(p) !== s.id && voice(q) !== s.id) return;
    this.claims = this.claims.filter((c) => now - c.at < AGREE);
    const same = this.claims.find((c) => c.id === p.id && c.con === q.id && c.by !== s.id);
    if (voice(p) !== voice(q) && !same) { this.claims.push({ by: s.id, id: p.id, con: q.id, s: m.s, at: now }); return; }
    this.claims = this.claims.filter((c) => c !== same);
    if (now - p.fined < AGAIN) return;
    p.fined = now;
    const cost = Math.min(m.s, same?.s ?? m.s), why: Cause = m.why;
    p.fine += cost;
    this.all({ t: 'multa', id: p.id, con: q.id, s: cost, why });
    this.share();
  }
  /** Levantaron a un varado. A quien lo ayudó se le devuelve el tiempo que la sala lo vio parado ahí. */
  private thank(s: Seat, by: number, now: number): void {
    if (this.phase !== 'carrera' || !this.run?.rules || !s.racing || !s.sos || now - s.sos < AID.secs * 900) return;
    s.sos = 0;
    const b = this.seats.find((q) => q.id === by && q !== s && !q.bot && q.racing && !q.finish && !q.out && q.giving), pair = `${by}-${s.id}`, back = b && !this.helped.has(pair) ? Math.round(Math.min(AID.most, (now - b.giving) / 1000) + AID.back) : 0;
    if (b && back) { this.helped.add(pair); b.fine -= back; }
    this.all({ t: 'rescate', id: s.id, by: b?.id ?? 0, s: back }, s);
    this.share();
  }
  /** Fuera de la sala, y sin volver a entrar mientras exista. */
  private kick(id: number): void {
    const s = this.seats.find((q) => q.id === id);
    if (!s || s.id === this.host) return;
    this.seats = this.seats.filter((q) => q !== s);
    if (!s.bot) {
      this.banned.add(s.key);
      if (s.gear) this.banned.add(s.gear);
      this.tell(s, { t: 'error', why: 'expulsado' });
      s.peer?.close();
      s.peer = null;
    }
    this.share();
    this.check();
  }
  /** Los rivales de la máquina, tal como los pide quien manda. En pleno rally cada uno conserva su tiempo. */
  private crowd(s: Seat, list: readonly unknown[]): void {
    const was = this.seats.filter((q) => q.bot), people = this.seats.filter((q) => !q.bot);
    this.seats = [...people, ...list.slice(0, Math.min(BOTS, this.max - people.length)).filter((g) => g && typeof g === 'object').map((g, i) => {
      const q: Seat = { ...this.seat(BOT + i, ''), bot: true, driver: s.id };
      this.dress(q, g as Parameters<Room['dress']>[1]);
      const old = was.find((b) => b.name === q.name);
      if (old?.total !== undefined) q.total = old.total;
      return q;
    })];
    this.share();
  }
  /** Se fue quien llevaba los carros de la máquina: los que iban corriendo se quedan ahí. */
  private orphans(): void {
    for (const q of this.seats) {
      if (!q.bot || !q.racing || q.finish || q.out || this.phase !== 'carrera' || this.seats.some((s) => s.id === q.driver)) continue;
      q.out = true;
      this.all({ t: 'fuera', id: q.id, boom: false });
    }
  }
  private clear(): void { for (const s of this.seats) { delete s.total; s.finish = 0; s.fine = 0; s.out = false; } }

  /** Reparte juntas las posiciones que llegaron desde la última vez. */
  private bundle(now: number): void {
    this.sent = now;
    const list = this.seats.filter((q) => q.fresh && q.last);
    for (let i = 0; i < list.length; i += FEW) {
      const part = list.slice(i, i + FEW), data = new Uint8Array(part.length * BYTES);
      part.forEach((q, k) => { data.set(q.last!, k * BYTES); q.fresh = false; });
      for (const q of this.seats) if (q.racing || q.post) q.peer?.send(data);
      for (const e of this.eyes) e.peer.send(data);
    }
  }

  /** Una vez por segundo: salidas que esperan a alguien y puestos guardados que ya vencieron. */
  tick(): void {
    const now = this.now(), left = this.seats.filter((s) => s.peer || s.bot || now - s.gone < KEEP);
    if (left.length !== this.seats.length) { this.seats = left; this.orphans(); if (!left.some((s) => s.id === this.host)) this.host = this.event ? 0 : (left.find((s) => s.peer)?.id ?? 0); this.share(); }
    const e = this.event;
    if (e && this.phase === 'espera') { if (now > e.at + LATE) this.end(); else if (now >= e.at - WARM && this.size) this.start(); }
    if (e && now > e.at + LONGEST) this.end();
    this.check();
    // Sin nadie que corra no hay nada que ver.
    if (this.dead) { for (const e of this.eyes) { this.tell(e, { t: 'error', why: 'vacia' }); e.peer.close(); } this.eyes = []; }
  }

  /** Por quién puede hablar: por él, o por los rivales que lleva. */
  private speaks(s: Seat, id: number): Seat | undefined { return id >= BOT ? this.seats.find((q) => q.bot && q.id === id && q.driver === s.id) : s; }
  /** Uno solo deja ver su carrera contra la máquina. La lleva su computador: aquí solo se reparte. */
  private air(s: Seat, m: Extract<ToRoom, { t: 'emite' }>): void {
    if (this.seats.some((q) => q !== s && !q.bot) || !Array.isArray(m.grid) || !m.grid.length || m.grid.length > FEW || !m.grid[m.me]) return;
    if (!TREK_IDS.includes(m.map) && !MAPS.some((q) => q.id === m.map)) return;
    if (!LEVELS.includes(m.level) || !Number.isSafeInteger(m.seed) || !(m.luck === null || Number.isSafeInteger(m.luck))) return;
    this.solo = this.open = true;
    this.rally = null;
    this.map = m.map; this.level = m.level;
    let n = 0;
    this.seats = m.grid.map((g, i) => { const q = i === m.me ? s : { ...this.seat(BOT + n++, ''), bot: true, driver: s.id }; this.dress(q, g); q.racing = true; q.finish = 0; q.fine = 0; q.out = false; q.last = null; q.hurt = null; return q; });
    this.phase = 'carrera';
    this.at = this.now();
    this.share();
    this.run = { t: 'arranca', map: m.map, level: m.level, seed: m.seed, luck: m.luck, grid: this.seats.map(({ id, name, car, paint, land }) => ({ id, name, car, paint, land })) };
    for (const e of this.eyes) this.tell(e, this.run);
  }
  private start(): void {
    // Sin nadie que maneje no hay carrera.
    if (this.phase !== 'espera' || (this.rally && !this.stages[this.rally.stage]) || !this.seats.some((s) => s.peer && !s.post)) return;
    this.phase = 'carga';
    this.take = null;
    this.calm = 0;
    this.since = this.now();
    for (const s of this.seats) { s.racing = !s.post && (!!s.peer || !!s.bot); s.driver = this.host; s.ready = false; s.finish = 0; s.fine = 0; s.sos = 0; s.giving = 0; s.fined = 0; s.out = false; s.last = null; s.fresh = false; s.hurt = null; }
    this.claims = []; this.helped.clear();
    const run = this.seats.filter((s) => s.racing), turn = Math.floor(this.random() * run.length);
    this.share();
    this.run = { t: 'arranca', ...(run.some((s) => s.bot) ? { drive: this.host } : {}), ...(this.rally ? { stage: this.rally.stage, ...(this.rally.year ? { year: this.rally.year } : {}) } : {}), ...(this.fair ? { rules: true } : {}), map: this.map, level: this.level, seed: this.event ? seedOf(this.code) : Math.floor(this.random() * 1e6), grid: [...run.slice(turn), ...run.slice(0, turn)].map(({ id, name, car, paint, land }) => ({ id, name, car, paint, land })) };
    this.all(this.run);
  }
  private check(): void {
    const run = this.seats.filter((s) => s.racing), now = this.now();
    if (this.phase === 'carga') {
      const on = run.filter((s) => s.peer);
      if (!on.length) { if (now - this.since > SLOW) this.end(); return; }
      if (!on.every((s) => s.ready) && !(now - this.since > SLOW && on.some((s) => s.ready))) return;
      this.phase = 'carrera';
      this.at = Math.max(now + COUNT, this.event?.at ?? 0);
      this.share();
      this.all({ t: 'ya', at: this.at });
    } else if (this.phase === 'carrera') {
      if (run.every((s) => s.finish || s.out)) return this.end();
      if (this.solo || !run.every((s) => s.bot || s.finish || s.out)) return;
      this.calm ||= now;
      if (now - this.calm > WAIT) this.end();
    }
  }
  /** Cierra la etapa: suma los tiempos y pasa a la que sigue. Si no llegó nadie, se repite. */
  private tally(k: Tour): void {
    const times = this.seats.filter((s) => s.racing && s.finish).map(official), last = Math.max(...times), worst = Math.max(0, ...this.seats.map((s) => s.total ?? 0));
    if (!times.length) return;
    // Quien entra a mitad del rally arranca con el tiempo del último de la tabla.
    for (const s of this.seats) if (s.racing || s.total !== undefined) s.total = (s.total ?? worst) + (s.racing && s.finish ? official(s) : last + LAG);
    k.stage++; k.ran++;
    this.map = this.stages[k.stage] ?? this.map;
  }
  private end(): void { if (this.rally && this.phase === 'carrera') this.tally(this.rally); this.phase = 'espera'; this.take = null; for (const s of this.seats) s.ready = false; this.event = null; this.lead(); this.share(); }
  private dress(s: Seat, m: { name: unknown; car: unknown; paint: unknown; land?: unknown }): void {
    s.name = cleanName(m.name);
    if (CARS.some((c) => c.id === m.car)) s.car = m.car as string;
    if (Number.isInteger(m.paint) && (m.paint as number) >= 0 && (m.paint as number) < 24) s.paint = m.paint as number;
    if (COUNTRIES.some((c) => c.id === m.land)) s.land = m.land as string;
  }
  private share(): void {
    this.pair();
    if (this.take && !this.seats.some((q) => q.post === 'tele' && q.peer)) this.cue(null);
    this.all({ t: 'sala', can: this.can, ...(this.rally ? { rally: this.rally } : {}), host: this.host, phase: this.phase, map: this.map, level: this.level, solo: this.solo, open: this.open, ...(this.event ? { event: this.event } : {}), max: this.max, crew: this.seats.map(({ id, name, car, paint, land, on, racing, ready, finish, fine, out, bot, voice, total, post, with: rides }) => ({ id, name, car, paint, land, on, racing, ready, finish, out, ...(fine ? { fine } : {}), ...(bot ? { bot } : {}), ...(voice ? { voice } : {}), ...(total === undefined ? {} : { total }), ...(post ? { post } : {}), ...(rides === undefined ? {} : { with: rides }) })), eyes: this.eyes.length });
  }
  private tell(s: Seat | Eye, m: FromRoom): void { s.peer?.send(JSON.stringify(m)); }
  private all(m: FromRoom, but?: Seat): void { const d = JSON.stringify(m); for (const s of this.seats) if (s !== but) s.peer?.send(d); for (const e of this.eyes) e.peer.send(d); }
}

const nums = (v: unknown, n: number): number[] => Array.from({ length: n }, (_, i) => { const q = Number(Array.isArray(v) ? v[i] : 0); return Number.isFinite(q) ? Math.round(Math.min(5, Math.max(-5, q)) * 1000) / 1000 : 0; });
function read(raw: unknown): ToRoom | null {
  if (typeof raw !== 'string' || raw.length > (raw.startsWith('{"t":"cable"') ? CABLE * 2 : 1500)) return null;
  try { const m = JSON.parse(raw) as ToRoom; return m && typeof m === 'object' && typeof m.t === 'string' ? m : null; } catch { return null; }
}
