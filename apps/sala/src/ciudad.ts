// APAGÓN con amigos por internet (D-209). Un objeto por código. A diferencia de DAKART, aquí la sala lleva la partida:
// las reglas y el reloj están en packages/games/apagon/room.ts; aquí solo están la conexión y el disco.
import { Room, type Peer, type Saved } from '@raster/games/apagon/room';
import { cleanCode, MOST } from '@raster/games/apagon/wire';

interface Socket { accept(): void; send(d: string): void; close(code?: number): void; addEventListener(t: 'message', f: (e: { data: string | ArrayBuffer }) => void): void; addEventListener(t: 'close' | 'error', f: (e: { code?: number }) => void): void }
interface Disk { get<T>(k: string): Promise<T | undefined>; put(k: string, v: unknown): Promise<void>; delete(k: string): Promise<unknown> }
declare const WebSocketPair: new () => { 0: Socket; 1: Socket };

const HELLO = 5000, MAX_LINKS = MOST + 6, BYE = [1001, 4000];
/** Cada cuánto se mueve el reloj y cada cuánto se guarda el mundo. Uno guardado hace más de diez minutos ya no le sirve a nadie. */
const BEAT = 250, SAVE = 60_000, OLD = 600_000;

export class Ciudad {
  private room: Room | null = null;
  private links = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private savedAt = 0;
  private kept = false;
  constructor(private state: { storage: Disk; blockConcurrencyWhile<T>(f: () => Promise<T>): Promise<T> }) {}

  async fetch(req: Request): Promise<Response> {
    if (this.links >= MAX_LINKS) return new Response(null, { status: 503 });
    const url = new URL(req.url), code = cleanCode(url.pathname.slice(10)), pair = new WebSocketPair();
    if (!this.room) await this.state.blockConcurrencyWhile(async () => {
      const old = await this.state.storage.get<{ at: number; text: string }>('mundo').catch(() => undefined);
      if (!old || this.room) return;
      this.kept = true;
      if (Date.now() - old.at < OLD) this.open(new Room(code, undefined, undefined, JSON.parse(old.text) as Saved));
    });
    pair[1].accept();
    this.join(pair[1], code, url.searchParams.get('nueva') === '1');
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }
  private open(room: Room): void { this.room = room; this.timer ??= setInterval(() => { this.tick(); }, BEAT); }

  private join(ws: Socket, code: string, create: boolean): void {
    let id: number | null = null, gone = false;
    this.links++;
    const peer: Peer = { send: (d) => { try { ws.send(d); } catch { /* ya se cerró */ } }, close: () => { try { ws.close(1000); } catch { /* ya se cerró */ } } };
    const late = setTimeout(() => { peer.close(); }, HELLO);
    const bye = (e: { code?: number }): void => {
      if (gone) return;
      gone = true; this.links--; peer.close(); clearTimeout(late);
      if (id !== null) this.room?.leave(id, peer, BYE.includes(e.code ?? 0));
    };
    ws.addEventListener('close', bye);
    ws.addEventListener('error', bye);
    ws.addEventListener('message', (e) => {
      if (typeof e.data !== 'string') { peer.close(); return; }
      if (id !== null) { this.room?.message(id, e.data); return; }
      clearTimeout(late);
      const room = this.room && !this.room.dead ? this.room : new Room(code);
      id = room.enter(peer, e.data, create);
      if (id !== null) this.open(room);
    });
  }

  /** Sin nadie, se apaga el reloj y se borra lo guardado: así el objeto se duerme y no gasta. */
  private tick(): void {
    const room = this.room, now = Date.now(); room?.tick();
    const keep = room && !room.dead ? room.saved : null;
    if (keep && now - this.savedAt > SAVE) { this.savedAt = now; this.kept = true; void this.state.storage.put('mundo', { at: now, text: JSON.stringify(keep) }).catch(() => { this.savedAt = 0; }); }
    if (!keep && this.kept) { this.kept = false; void this.state.storage.delete('mundo'); }
    if (room && !room.dead) return;
    this.room = null;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
