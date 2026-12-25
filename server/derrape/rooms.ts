/**
 * DERRAPE con amigos en red local o por VPN (D-130). Este servidor solo reparte: cada computador
 * calcula su propio carro y la sala (packages/games/derrape/room.ts) anota quién manda y quién llegó.
 *
 *   WS  /sala/CODIGO            entra a una sala que ya existe
 *   WS  /sala/CODIGO?nueva=1    la crea
 *   GET /sala/abiertas          salas abiertas y, solo para este mismo equipo, por dónde entran los demás
 */
import type { IncomingMessage, Server as HttpServer, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { Room, type Peer } from '@raster/games/derrape/room';
import { cleanCode, CODE_SIZE } from '@raster/games/derrape/wire';

/** Salas a la vez y conexiones sin saludar: de sobra para un bar, y un tope si alguien molesta. */
const MAX_ROOMS = 12, MAX_LINKS = 120, HELLO = 5000;
/** El jugador se fue a propósito (4000) o cerró la página (1001): no se le guarda el puesto. */
const BYE = [1001, 4000];

export interface Doors { address: string; kind: string }
export interface OpenRooms { rooms: { code: string; host: string; players: number; busy: boolean }[]; doors: Doors[] }

export class DerrapeRooms {
  private rooms = new Map<string, Room>();
  private wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
  private timer: ReturnType<typeof setInterval>;

  constructor() {
    this.timer = setInterval(() => {
      for (const [code, room] of this.rooms) { room.tick(); if (room.dead) this.rooms.delete(code); }
    }, 1000);
    this.timer.unref();
  }

  get size(): number { return this.rooms.size; }

  /** Atiende las conexiones de juego de este servidor web. Las de los celulares siguen con socket.io. */
  attach(http: HttpServer, allow: (req: IncomingMessage) => boolean = () => true): void {
    http.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const url = new URL(req.url ?? '/', 'http://x');
      if (!url.pathname.startsWith('/sala/')) return;
      const code = cleanCode(url.pathname.slice(6));
      if (code.length !== CODE_SIZE || this.wss.clients.size >= MAX_LINKS || !allow(req)) { socket.destroy(); return; }
      this.wss.handleUpgrade(req, socket, head, (ws) => this.join(ws, code, url.searchParams.get('nueva') === '1'));
    });
  }

  private join(ws: WebSocket, code: string, create: boolean): void {
    let id: number | null = null;
    const peer: Peer = { send: (d) => { if (ws.readyState === ws.OPEN && ws.bufferedAmount < 200_000) ws.send(d); }, close: () => ws.close() };
    const late = setTimeout(() => ws.terminate(), HELLO);
    ws.on('error', () => ws.terminate());
    ws.on('close', (why: number) => { clearTimeout(late); if (id !== null) this.rooms.get(code)?.leave(id, peer, BYE.includes(why)); });
    ws.on('message', (data: RawData, binary: boolean) => {
      let room = this.rooms.get(code);
      if (id !== null) { room?.message(id, binary ? (data as Buffer) : (data as Buffer).toString('utf8')); return; }
      clearTimeout(late);
      if (binary) return ws.close();
      if (!room) {
        if (create && this.rooms.size >= MAX_ROOMS) { peer.send('{"t":"error","why":"llenas"}'); return ws.close(); }
        room = new Room(code);
        if (create) this.rooms.set(code, room);
      }
      id = room.enter(peer, (data as Buffer).toString('utf8'), create);
      if (id === null && !room.size && this.rooms.get(code) === room) this.rooms.delete(code);
    });
  }

  list(): OpenRooms['rooms'] {
    return [...this.rooms].filter(([, r]) => r.size).map(([code, r]) => ({ code, host: r.boss, players: r.size, busy: r.phase !== 'espera' }));
  }

  /** `/sala/abiertas`. Devuelve true si la petición era para aquí. */
  answer(req: IncomingMessage, res: ServerResponse, doors: () => Doors[]): boolean {
    if (!req.url?.startsWith('/sala/')) return false;
    if (req.url !== '/sala/abiertas') { res.writeHead(404); res.end(); return true; }
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ rooms: this.list(), doors: doors() } satisfies OpenRooms));
    return true;
  }

  close(): void {
    clearInterval(this.timer);
    for (const ws of this.wss.clients) ws.terminate();
    this.wss.close();
  }
}
