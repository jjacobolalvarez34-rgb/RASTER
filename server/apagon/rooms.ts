/**
 * APAGÓN con amigos en la misma red o por VPN (D-209). Aquí corre la partida: cada persona solo manda lo que quiere
 * hacer y recibe lo que su ciudad puede ver. Las reglas de la sala están en packages/games/apagon/room.ts.
 *
 *   WS  /ciudades/CODIGO            entra a una sala que ya existe
 *   WS  /ciudades/CODIGO?nueva=1    la crea
 *   GET /ciudades/abiertas          si este servidor tiene salas y, solo para este mismo equipo, por dónde entran los demás
 */
import type { IncomingMessage, Server as HttpServer, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { Room, type Peer } from '@raster/games/apagon/room';
import { cleanCode, CODE_SIZE } from '@raster/games/apagon/wire';
import type { Doors } from '../derrape/rooms.ts';

const MAX_ROOMS = 8, MAX_LINKS = 60, HELLO = 5000, BEAT = 250;
/** La persona se fue a propósito (4000) o cerró la página (1001): la máquina cuida su ciudad de una vez. */
const BYE = [1001, 4000];

export class CityRooms {
  private rooms = new Map<string, Room>();
  private wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
  private timer: ReturnType<typeof setInterval>;
  constructor() {
    this.timer = setInterval(() => { for (const [code, room] of this.rooms) { room.tick(); if (room.dead) this.rooms.delete(code); } }, BEAT);
    this.timer.unref();
  }
  get size(): number { return this.rooms.size; }

  attach(http: HttpServer): void {
    http.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const url = new URL(req.url ?? '/', 'http://x'); if (!url.pathname.startsWith('/ciudades/')) return;
      const code = cleanCode(url.pathname.slice(10)); if (code.length !== CODE_SIZE || this.wss.clients.size >= MAX_LINKS) { socket.destroy(); return; }
      this.wss.handleUpgrade(req, socket, head, (ws) => { this.join(ws, code, url.searchParams.get('nueva') === '1'); });
    });
  }
  private join(ws: WebSocket, code: string, create: boolean): void {
    let id: number | null = null;
    // Con más de 2 MB sin salir, esa conexión ya no alcanza: se corta y al volver recibe el mundo entero.
    const peer: Peer = { send: (d) => { if (ws.readyState !== ws.OPEN) return; if (ws.bufferedAmount > 2e6) ws.terminate(); else ws.send(d); }, close: () => { ws.close(); } };
    const late = setTimeout(() => { ws.terminate(); }, HELLO);
    ws.on('error', () => { ws.terminate(); });
    ws.on('close', (why: number) => { clearTimeout(late); if (id !== null) this.rooms.get(code)?.leave(id, peer, BYE.includes(why)); });
    ws.on('message', (data: RawData, binary: boolean) => {
      if (binary) { ws.close(); return; } const text = (data as Buffer).toString('utf8'); let room = this.rooms.get(code);
      if (id !== null) { room?.message(id, text); return; }
      clearTimeout(late);
      if (!room) { if (create && this.rooms.size >= MAX_ROOMS) { peer.send('{"t":"error","why":"llenas"}'); ws.close(); return; } room = new Room(code); }
      id = room.enter(peer, text, create); if (id !== null) this.rooms.set(code, room);
    });
  }
  /** `/ciudades/abiertas`. Devuelve true si la petición era para aquí. */
  answer(req: IncomingMessage, res: ServerResponse, doors: () => Doors[]): boolean {
    if (!req.url?.startsWith('/ciudades/')) return false;
    if (req.url !== '/ciudades/abiertas') { res.writeHead(404); res.end(); return true; }
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify({ doors: doors() })); return true;
  }
  close(): void { clearInterval(this.timer); for (const ws of this.wss.clients) ws.terminate(); this.wss.close(); }
}
