// Salas de DAKART por internet. Un objeto de Cloudflare por código: todos los que escriben el mismo
// código llegan al mismo lugar, estén donde estén. Las reglas son las mismas de la red local
// (packages/games/derrape/room.ts); aquí solo está la conexión.

import { Room, type Peer } from '@raster/games/derrape/room';
import { cleanCode, CODE_SIZE, MAX_CREW, MAX_EYES, type Listed } from '@raster/games/derrape/wire';

// Lo poco que se usa de Cloudflare, sin traer su paquete de tipos.
interface Socket { binaryType: string; accept(): void; send(d: string | Uint8Array): void; close(code?: number): void; addEventListener(t: 'message', f: (e: { data: string | ArrayBuffer }) => void): void; addEventListener(t: 'close' | 'error', f: (e: { code?: number }) => void): void }
interface Space { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } }
interface Disk { put(k: string, v: unknown): Promise<void>; delete(k: string | string[]): Promise<unknown>; list<T>(): Promise<Map<string, T>> }
interface Env { SALAS: Space; LISTA: Space }
declare const WebSocketPair: new () => { 0: Socket; 1: Socket };

/** Todos los que corren, todo el público y unos cuantos que apenas están entrando. */
const HELLO = 5000, MAX_LINKS = MAX_CREW + MAX_EYES + 10;
/** El jugador se fue a propósito (4000) o cerró la página (1001): no se le guarda el puesto. */
const BYE = [1001, 4000];

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/sala/')) return new Response('Salas de DAKART', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (url.pathname === '/sala/abiertas') return req.method === 'GET' ? board(env).fetch(new Request('https://lista/')) : new Response(null, { status: 405 });
    const code = cleanCode(url.pathname.slice(6));
    if (code.length !== CODE_SIZE) return new Response(null, { status: 404 });
    if (req.headers.get('upgrade') !== 'websocket') return new Response(null, { status: 426 });
    return env.SALAS.get(env.SALAS.idFromName(code)).fetch(req);
  },
};

const board = (env: Env): { fetch(r: Request): Promise<Response> } => env.LISTA.get(env.LISTA.idFromName('todas'));
/** Cada cuánto repite una sala que sigue abierta, y cuándo se da por cerrada la que no volvió a avisar. */
const AGAIN = 60_000, STALE = 150_000;

/**
 * Las carreras que se pueden ver ahora mismo. Va en el disco del objeto: Cloudflare lo apaga a los pocos segundos
 * sin preguntas y en memoria se perdería. Solo se le habla desde las salas; por fuera nada más se lee.
 */
export class Lista {
  constructor(private state: { storage: Disk }) {}

  async fetch(req: Request): Promise<Response> {
    const now = Date.now(), disk = this.state.storage;
    if (req.method === 'POST') {
      const { code, room } = (await req.json()) as { code: string; room: Listed | null };
      if (room) await disk.put(code, { ...room, at: now }); else await disk.delete(code);
      return new Response(null, { status: 204 });
    }
    const all = await disk.list<Listed & { at: number }>(), old = [...all].filter(([, r]) => now - r.at > STALE).map(([code]) => code);
    // De a 128, que es lo que acepta Cloudflare de una vez.
    for (let i = 0; i < old.length; i += 128) await disk.delete(old.slice(i, i + 128));
    const rooms = [...all.values()].filter((r) => now - r.at <= STALE).sort((a, b) => Number(b.busy) - Number(a.busy) || b.at - a.at).slice(0, 20).map(({ at: _, ...r }) => r);
    return new Response(JSON.stringify({ rooms }), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
  }
}

export class Sala {
  private listed = '';
  private listedAt = 0;
  constructor(_state: unknown, private env: Env) {}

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

  /** Avisa a la lista cuando cambia lo que se ve de ella, y de vez en cuando para que no la borren. */
  private post(): void {
    const room = this.room?.open ? this.room.brief : null, text = room ? JSON.stringify(room) : '', now = Date.now();
    if (text === this.listed && !(text && now - this.listedAt > AGAIN)) return;
    const code = room?.code ?? (JSON.parse(this.listed) as Listed).code;
    this.listed = text;
    this.listedAt = now;
    board(this.env).fetch(new Request('https://lista/', { method: 'POST', body: JSON.stringify({ code, room }) })).catch(() => { this.listedAt = 0; });
  }

  /** Sin nadie, se apaga el reloj: así el objeto se duerme y no gasta. */
  private tick(): void {
    this.room?.tick();
    this.post();
    if (this.room && !this.room.dead) return;
    this.room = null;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
