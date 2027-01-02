// APAGÓN con amigos: la conexión de este computador con la sala (D-209). La partida corre allá: de aquí solo salen intenciones.
import { CODE_SIZE, VERSION, cleanCode, newCode, type FromRoom, type Lobby, type Mate, type ToRoom, type Why } from '../../../../packages/games/apagon/wire.ts';
export { CODE_SIZE, cleanCode };
export type { Lobby, Mate };
export type Where = 'local' | 'linea';
/** Salas por internet: solo si al compilar se dijo dónde quedaron (VITE_SALA_URL). */
export const ONLINE = String(import.meta.env.VITE_SALA_URL ?? '').trim().replace(/\/+$/, '');
export const WHY: Record<Why | 'sin-red' | 'caida', string> = {
  'no-existe': 'No hay ninguna sala con ese código.', ocupada: 'Ese código ya está en uso. Intenta otra vez.', llena: 'La sala ya tiene cuatro personas.',
  empezada: 'Esa partida ya empezó. Pide que te avisen cuando abran otra.', version: 'Los dos juegos no tienen la misma versión. Actualicen y vuelvan a entrar.',
  expulsado: 'Quien manda en la sala te sacó.', llenas: 'Este equipo ya tiene demasiadas salas abiertas.', 'sin-red': 'No se pudo conectar con la sala.', caida: 'Se perdió la conexión con la sala.',
};
export interface Door { address: string; kind: string }
/** Por dónde entran los demás si este programa sirve salas en la red. Nulo si no las sirve. */
export async function localDoors(): Promise<Door[] | null> {
  try { const r = await fetch('/ciudades/abiertas', { signal: AbortSignal.timeout(2500) }); if (!r.ok || !r.headers.get('content-type')?.includes('json')) return null; const v = (await r.json()) as { doors: Door[] }; return Array.isArray(v.doors) ? v.doors : null; } catch { return null; }
}

const LAST = 'apagon:sala', KEY = 'apagon:equipo', hex = (): string => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
/** La llave con la que la sala reconoce a esta pestaña si se recarga la página. */
const gear = (): string => { try { const v = sessionStorage.getItem(KEY) ?? hex(); sessionStorage.setItem(KEY, v); return v; } catch { return hex(); } };
export interface Last { where: Where; code: string; key: string; at: number }
/** La partida de la que se salió hace poco: la sala guarda el puesto unos minutos. */
export const lastRoom = (): Last | null => { try { const v = JSON.parse(localStorage.getItem(LAST) ?? 'null') as Last | null; return v && cleanCode(v.code) === v.code && typeof v.key === 'string' && Date.now() - v.at < 300_000 ? v : null; } catch { return null; } };
export const forgetRoom = (): void => { try { localStorage.removeItem(LAST); } catch { /* sin memoria */ } };

export interface Calls {
  sala(now: Lobby, before: Lobby | null): void;
  mundo(m: Extract<FromRoom, { t: 'mundo' }>): void; paso(m: Extract<FromRoom, { t: 'paso' }>): void; hecho(m: Extract<FromRoom, { t: 'hecho' }>): void; dijo(s: string): void;
  /** Cambió si hay conexión o no. */
  red(): void;
  /** No se pudo entrar, sacaron a esta persona o la conexión no volvió. */
  fin(why: string): void;
}
/** Lo que se insiste en volver con la partida andando: lo mismo que la sala espera sin nadie. */
const RETRY = 280_000;
export class Link {
  id = 0; lobby: Lobby | null = null; /** Cuándo llegó lo último de la sala. */ at = 0; online = false; where: Where;
  private ws: WebSocket | null = null; private key: string; private lostAt = 0; private done = false; private tries = 0; private again = 0; private beat = 0; private seen = 0;
  /** `ways`: dónde buscar la sala, en orden. Se prueba la siguiente solo si en la primera no está. */
  constructor(private ways: Where[], readonly code: string, private create: boolean, private me: { name: string; city: string }, private on: Calls, key?: string) {
    this.where = ways[0]!; this.key = key ?? gear(); this.open(); addEventListener('pagehide', this.bye);
    // Un latido cada tanto: así se nota una red que se cayó sin avisar.
    this.beat = window.setInterval(() => { this.send({ t: 'eco' }); if (this.online && performance.now() - this.seen > 25_000) this.ws?.close(); }, 8000);
  }
  static open(where: Where, me: { name: string; city: string }, on: Calls): Link { return new Link([where], newCode(), true, me, on); }
  get host(): boolean { return !!this.lobby && this.lobby.host === this.id; }
  get mine(): Mate | undefined { return this.lobby?.crew.find((m) => m.id === this.id); }
  name(id: number): string { return this.lobby?.crew.find((m) => m.id === id)?.name ?? ''; }

  private open(): void {
    const base = (this.where === 'linea' ? ONLINE : location.origin).replace(/^http/, 'ws'), ws = new WebSocket(`${base}/ciudades/${this.code}${this.create ? '?nueva=1' : ''}`); this.ws = ws; this.tries++;
    ws.onopen = () => { this.seen = performance.now(); ws.send(JSON.stringify({ t: 'hola', v: VERSION, key: this.key, ...this.me } satisfies ToRoom)); };
    ws.onmessage = (e) => { if (ws !== this.ws || typeof e.data !== 'string') return; this.seen = performance.now(); this.read(JSON.parse(e.data) as FromRoom); };
    ws.onclose = () => { if (ws === this.ws) this.lost(); };
  }
  private read(m: FromRoom): void {
    switch (m.t) {
      case 'hola': this.id = m.id; this.create = false; this.lostAt = 0; this.tries = 0; this.online = true; this.keep(); this.on.red(); return;
      case 'sala': { const was = this.lobby; this.lobby = m; this.at = performance.now(); this.keep(); this.on.sala(m, was); return; }
      case 'mundo': this.on.mundo(m); return; case 'paso': this.on.paso(m); return; case 'hecho': this.on.hecho(m); return; case 'dijo': this.on.dijo(m.s); return;
      case 'error': if (m.why === 'no-existe' && !this.id && this.next()) return; this.end(WHY[m.why]); return;
      default:
    }
  }
  /** Pasa al siguiente sitio donde puede estar la sala. */
  private next(): boolean { const i = this.ways.indexOf(this.where) + 1, w = this.ways[i]; if (!w) return false; this.where = w; const old = this.ws; this.ws = null; old?.close(); this.open(); return true; }
  private lost(): void {
    if (this.done) return; if (!this.id) { if (this.next()) return; if (this.tries >= 3) { this.end(WHY['sin-red']); return; } this.again = window.setTimeout(() => { this.open(); }, 900); return; }
    const was = this.online; this.online = false; this.lostAt ||= performance.now(); if (was) this.on.red();
    if (performance.now() - this.lostAt > RETRY) { this.end(WHY.caida); return; } this.again = window.setTimeout(() => { this.open(); }, Math.min(5000, 400 * 1.6 ** Math.min(8, this.tries)));
  }
  private keep(): void { try { if (this.lobby?.phase === 'partida') localStorage.setItem(LAST, JSON.stringify({ where: this.where, code: this.code, key: this.key, at: Date.now() } satisfies Last)); else forgetRoom(); } catch { /* sin memoria */ } }
  send(m: ToRoom): boolean { if (this.ws?.readyState !== WebSocket.OPEN) return false; this.ws.send(JSON.stringify(m)); return true; }
  rename(me: { name: string; city: string }): void { this.me = me; this.send({ t: 'yo', ...me }); }
  private bye = (): void => { this.keep(); this.ws?.close(4000); };
  private stop(): void { this.done = true; this.online = false; clearTimeout(this.again); clearInterval(this.beat); removeEventListener('pagehide', this.bye); }
  private end(why: string): void { if (this.done) return; this.stop(); const ws = this.ws; this.ws = null; ws?.close(); if (this.id) forgetRoom(); this.on.fin(why); }
  /** Salir a propósito: la máquina cuida la ciudad de una vez. */
  leave(): void { if (this.done) return; this.keep(); this.stop(); const ws = this.ws; this.ws = null; ws?.close(4000); }
}
