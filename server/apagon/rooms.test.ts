import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { VERSION, type FromRoom } from '@raster/games/apagon/wire';
import { CityRooms } from './rooms.ts';

let http: Server, rooms: CityRooms, port = 0;
async function up(): Promise<void> {
  rooms = new CityRooms(); http = createServer((q, s) => { if (!rooms.answer(q, s, () => [{ address: '10.0.0.2:3001', kind: 'red local' }])) { s.writeHead(404); s.end(); } }); rooms.attach(http);
  await new Promise<void>((ok) => http.listen(0, '127.0.0.1', ok)); port = (http.address() as AddressInfo).port;
}
afterEach(async () => { rooms.close(); http.closeAllConnections(); await new Promise((ok) => http.close(ok)); });
class Guy {
  log: FromRoom[] = []; closed = false; ws: WebSocket;
  constructor(path: string, name: string, more: object = {}) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/ciudades/${path}`);
    this.ws.on('open', () => { this.say({ t: 'hola', v: VERSION, key: `llave-de-${name}`, name, city: `Villa ${name}`, ...more }); });
    this.ws.on('message', (d) => { this.log.push(JSON.parse((d as Buffer).toString('utf8')) as FromRoom); }); this.ws.on('close', () => { this.closed = true; }); this.ws.on('error', () => { this.closed = true; });
  }
  say(m: object): void { this.ws.send(JSON.stringify(m)); }
  last<T extends FromRoom['t']>(t: T): Extract<FromRoom, { t: T }> | undefined { return this.log.filter((m) => m.t === t).at(-1) as Extract<FromRoom, { t: T }> | undefined; }
}
const until = async (f: () => unknown): Promise<void> => { for (let i = 0; i < 300 && !f(); i++) await new Promise((ok) => setTimeout(ok, 10)); expect(f()).toBeTruthy(); };

describe('APAGÓN con amigos: conexión de verdad', () => {
  it('dos entran, juegan, y quien recarga recibe su ciudad', async () => {
    await up(); const a = new Guy('ACDEF?nueva=1', 'Ana'); await until(() => a.last('sala')); const b = new Guy('acdef', 'Beto'); await until(() => a.last('sala')!.crew.length === 2);
    expect(await (await fetch(`http://127.0.0.1:${port}/ciudades/abiertas`)).json()).toEqual({ doors: [{ address: '10.0.0.2:3001', kind: 'red local' }] });
    a.say({ t: 'empieza' }); await until(() => a.last('mundo') && b.last('mundo'));
    expect(a.last('mundo')!.w.cities[0]!.name).toBe('Villa Ana'); expect(b.last('mundo')!.w.cities[0]!.name).toBe('Villa Beto');
    a.say({ t: 'orden', n: 1, c: { t: 'tax', v: 23 } }); await until(() => a.last('hecho')); expect(a.last('hecho')!.r.ok).toBe(true); await until(() => a.log.some((m) => m.t === 'paso' && m.k === 1));
    b.ws.close(1001); await until(() => a.last('sala')!.crew.some((m) => !m.on)); const again = new Guy('ACDEF', 'Beto'); await until(() => again.last('mundo')); expect(again.last('mundo')!.w.cities[0]!.name).toBe('Villa Beto');
  });
  it('dice por qué no deja entrar', async () => {
    await up(); const a = new Guy('ACDEF', 'Ana'); await until(() => a.closed); expect(a.last('error')!.why).toBe('no-existe');
    const old = new Guy('ACDEF?nueva=1', 'Ana', { v: 999 }); await until(() => old.closed); expect(old.last('error')!.why).toBe('version'); expect(rooms.size).toBe(0);
    const short = new Guy('AB', 'Ana'); await until(() => short.closed); expect(short.log).toEqual([]);
  });
});
