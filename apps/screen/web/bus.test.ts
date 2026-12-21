import { describe, expect, it } from 'vitest';
import { isLocalScreen } from '../../../server/net/lan.ts';
import { ClientSocket, memServer, type ServerSocket } from './bus.ts';

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('versión web: Socket.IO dentro de la página', () => {
  const server = memServer();
  const seen: ServerSocket[] = [];
  server.on('connection', (s) => {
    const sock = s as ServerSocket;
    seen.push(sock);
    sock.on('hola', (msg, ack) => {
      sock.join('pantallas');
      (ack as (r: unknown) => void)({ eco: msg, id: sock.id });
    });
    sock.on('callado', () => undefined); // nunca responde
  });

  it('trae handshake como socket.io y cuenta como la pantalla de este equipo (si no, se quedaba "Conectando")', async () => {
    new ClientSocket();
    await tick();
    const s = seen.at(-1)!;
    expect(isLocalScreen(s.handshake.address, s.handshake.headers.origin)).toBe(true);
  });

  it('conecta, responde con ack y entrega copias (nadie comparte objetos)', async () => {
    const c = new ClientSocket();
    let connected = false;
    c.on('connect', () => (connected = true));
    await tick();
    expect(connected).toBe(true);
    const msg = { n: 1 };
    const res = await new Promise<{ eco: { n: number }; id: string }>((r) => c.emit('hola', msg, r));
    expect(res.eco).toEqual({ n: 1 });
    expect(res.eco).not.toBe(msg);
    expect(res.id).toBe(c.id);
  });

  it('salas: to(sala).emit llega solo a los que entraron', async () => {
    const a = new ClientSocket(), b = new ClientSocket();
    await tick();
    await new Promise((r) => a.emit('hola', 'a', r));
    const got: string[] = [];
    a.on('aviso', (x) => got.push(`a:${x}`));
    b.on('aviso', (x) => got.push(`b:${x}`));
    server.to('pantallas').emit('aviso', 'listo');
    await tick();
    expect(got).toContain('a:listo');
    expect(got).not.toContain('b:listo');
  });

  it('timeout: si el servidor no responde, avisa con error', async () => {
    const c = new ClientSocket();
    await tick();
    const err = await new Promise((r) => c.timeout(20).emit('callado', {}, (e: unknown) => r(e)));
    expect(err).toBeInstanceOf(Error);
  });

  it('desconectar: el servidor se entera y lo saca de sus salas', async () => {
    const c = new ClientSocket();
    await tick();
    await new Promise((r) => c.emit('hola', 'x', r));
    const peer = seen.find((s) => s.id === c.id)!;
    let reason = '';
    peer.on('disconnect', (r) => (reason = String(r)));
    c.disconnect();
    await tick();
    expect(reason).toBe('client namespace disconnect');
    expect(server.sockets.sockets.has(peer.id)).toBe(false);
    expect(server.sockets.adapter.rooms.get('pantallas')?.has(peer.id) ?? false).toBe(false);
  });
});
