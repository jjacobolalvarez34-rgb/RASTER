// Salas de DERRAPE por internet. Un objeto de Cloudflare por código: todos los que escriben el mismo
// código llegan al mismo lugar, estén donde estén. Las reglas son las mismas de la red local
// (packages/games/derrape/room.ts); aquí solo está la conexión.

import { Room, type Peer } from '@raster/games/derrape/room';
import { cleanCode, CODE_SIZE } from '@raster/games/derrape/wire';

// Lo poco que se usa de Cloudflare, sin traer su paquete de tipos.
interface Socket { binaryType: string; accept(): void; send(d: string | Uint8Array): void; close(code?: number): void; addEventListener(t: 'message', f: (e: { data: string | ArrayBuffer }) => void): void; addEventListener(t: 'close' | 'error', f: (e: { code?: number }) => void): void }
interface Env { SALAS: { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } } }
declare const WebSocketPair: new () => { 0: Socket; 1: Socket };

const HELLO = 5000, MAX_LINKS = 24;
/** El jugador se fue a propósito (4000) o cerró la página (1001): no se le guarda el puesto. */
const BYE = [1001, 4000];

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/sala/')) return new Response('Salas de DERRAPE', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const code = cleanCode(url.pathname.slice(6));
    if (code.length !== CODE_SIZE) return new Response(null, { status: 404 });
    if (req.headers.get('upgrade') !== 'websocket') return new Response(null, { status: 426 });
    return env.SALAS.get(env.SALAS.idFromName(code)).fetch(req);
  },
};

export class Sala {
  private room: Room | null = null;
  private links = 0;
  private timer: ReturnType<typeof setInterval> | null = null;

  async fetch(req: Request): Promise<Response> {
    if (this.links >= MAX_LINKS) return new Response(null, { status: 503 });
    const url = new URL(req.url), pair = new WebSocketPair();
    // Sin esto las posiciones llegan como Blob, que se lee tarde y en desorden.
    pair[1].binaryType = 'arraybuffer';
    pair[1].accept();
    this.join(pair[1], cleanCode(url.pathname.slice(6)), url.searchParams.get('nueva') === '1');
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }

  private join(ws: Socket, code: string, create: boolean): void {
    let id: number | null = null, gone = false;
    this.links++;
    const peer: Peer = { send: (d) => { try { ws.send(d); } catch { /* ya se cerró */ } }, close: () => { try { ws.close(1000); } catch { /* ya se cerró */ } } };
    const late = setTimeout(() => peer.close(), HELLO);
    const bye = (e: { code?: number }): void => {
      if (gone) return;
      gone = true;
      this.links--;
      peer.close();
      clearTimeout(late);
      if (id !== null) this.room?.leave(id, peer, BYE.includes(e.code ?? 0));
    };
    ws.addEventListener('close', bye);
    ws.addEventListener('error', bye);
    ws.addEventListener('message', (e) => {
      if (id !== null) { this.room?.message(id, e.data); return; }
      clearTimeout(late);
      if (typeof e.data !== 'string') return peer.close();
      const room = this.room && !this.room.dead ? this.room : new Room(code);
      id = room.enter(peer, e.data, create);
      if (id === null) return;
      this.room = room;
      this.timer ??= setInterval(() => this.tick(), 1000);
    });
  }

  /** Sin nadie, se apaga el reloj: así el objeto se duerme y no gasta. */
  private tick(): void {
    this.room?.tick();
    if (this.room && !this.room.dead) return;
    this.room = null;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
