import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { BYTES, N, unpack, VERSION, type FromRoom } from '@raster/games/derrape/wire';
import { DerrapeRooms, type OpenRooms } from './rooms.ts';

let http: Server, rooms: DerrapeRooms, port = 0;
async function up(): Promise<void> {
  rooms = new DerrapeRooms();
  http = createServer((q, s) => { if (!rooms.answer(q, s, () => [{ address: '10.0.0.2:3001', kind: 'red local' }])) { s.writeHead(404); s.end(); } });
  rooms.attach(http);
  await new Promise<void>((ok) => http.listen(0, '127.0.0.1', ok));
  port = (http.address() as AddressInfo).port;
}
afterEach(async () => { rooms.close(); http.closeAllConnections(); await new Promise((ok) => http.close(ok)); });

class Guy {
  log: FromRoom[] = []; raw: Uint8Array[] = []; closed = false;
  ws: WebSocket;
  constructor(path: string, name: string, more: object = {}) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/sala/${path}`);
    this.ws.on('open', () => this.say({ t: 'hola', v: VERSION, key: `llave-de-${name}`, name, car: 'toro', paint: 1, ...more }));
    this.ws.on('message', (d, bin) => { if (bin) this.raw.push(d as Buffer); else this.log.push(JSON.parse(String(d)) as FromRoom); });
    this.ws.on('close', () => { this.closed = true; });
    this.ws.on('error', () => { this.closed = true; });
  }
  say(m: object): void { this.ws.send(JSON.stringify(m)); }
  last<T extends FromRoom['t']>(t: T): Extract<FromRoom, { t: T }> | undefined { return this.log.filter((m) => m.t === t).at(-1) as Extract<FromRoom, { t: T }> | undefined; }
}
const until = async (f: () => unknown): Promise<void> => { for (let i = 0; i < 200 && !f(); i++) await new Promise((ok) => setTimeout(ok, 10)); expect(f()).toBeTruthy(); };

describe('DAKART con amigos: conexión de verdad', () => {
  it('dos entran a la misma sala, corren y se ven', async () => {
    await up();
    const a = new Guy('ACDEF?nueva=1', 'Ana');
    await until(() => a.last('sala'));
    const b = new Guy('acdef', 'Beto');
    await until(() => a.last('sala')!.crew.length === 2);
    const open = (await (await fetch(`http://127.0.0.1:${port}/sala/abiertas`)).json()) as OpenRooms;
    expect(open).toEqual({ rooms: [{ code: 'ACDEF', host: 'Ana', players: 2, busy: false, map: 'travesia', solo: false, max: 8 }], doors: [{ address: '10.0.0.2:3001', kind: 'red local' }] });
    a.say({ t: 'arranca' });
    await until(() => a.last('arranca') && b.last('arranca'));
    a.say({ t: 'listo' }); b.say({ t: 'listo' });
    await until(() => a.last('ya') && b.last('ya'));
    const v = new Float32Array(BYTES / 4); v[N.qw] = 1; v[N.x] = 42;
    a.ws.send(new Uint8Array(v.buffer));
    await until(() => b.raw.length);
    expect(unpack(b.raw[0]!)![N.x]).toBe(42);
    expect(unpack(b.raw[0]!)![N.id]).toBe(a.last('hola')!.id);
    // Alguien llega tarde a mirar: arma la misma carrera y ve las mismas posiciones.
    const c = new Guy('ACDEF', 'Caro', { ver: true });
    await until(() => c.last('ya'));
    expect(c.last('arranca')).toEqual(a.last('arranca'));
    c.say({ t: 'listo' });
    await until(() => c.raw.length);
    expect(unpack(c.raw[0]!)![N.x]).toBe(42);
    expect(a.last('sala')).toMatchObject({ eyes: 1, phase: 'carrera' });
    // Cerrar a propósito libera el puesto de una vez.
    b.ws.close(4000);
    await until(() => a.last('sala')!.crew.length === 1);
  });
  it('sin sala, sin saludo o con mensajes enormes se cierra, y no queda nada guardado', async () => {
    await up();
    const no = new Guy('ACDEF', 'Ana');
    await until(() => no.closed);
    expect(no.last('error')!.why).toBe('no-existe');
    expect(rooms.size).toBe(0);
    const bad = new Guy('AC', 'Ana');
    await until(() => bad.closed);
    const big = new Guy('ACDEF?nueva=1', 'Ana');
    await until(() => big.last('sala'));
    big.ws.send('x'.repeat(20_000));
    await until(() => big.closed);
  });
});
