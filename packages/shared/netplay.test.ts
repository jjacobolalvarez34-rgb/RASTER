import { describe, expect, it } from 'vitest';
import {
  estimateClock,
  JitterBuffer,
  LINK_ALPHABET,
  LINK_CODE_LENGTH,
  makeLinkCode,
  NETPLAY_VERSION,
  netplayEnabled,
  NetSender,
  readEnvelope,
  readLinkCode,
  remotePlayerId,
} from './netplay.ts';

describe('multijugador en línea: piezas apagadas (D-068)', () => {
  it('queda apagado salvo con relé, interruptor y plan Pro', () => {
    expect(netplayEnabled({}, 'pro')).toBe(false);
    expect(netplayEnabled({ RASTER_NETPLAY: '1' }, 'pro')).toBe(false);
    expect(netplayEnabled({ RASTER_NETPLAY: '1', RASTER_RELAY_URL: 'https://rele.example' }, 'gratis')).toBe(false);
    expect(netplayEnabled({ RASTER_NETPLAY: '1', RASTER_RELAY_URL: 'https://rele.example' }, 'pro')).toBe(true);
  });

  it('el sobre numera los mensajes y se lee de vuelta', () => {
    const s = new NetSender();
    s.ack = 7;
    const a = s.wrap({ kind: 'intent', player: 'p1', action: 'a', pressed: true }, 1000);
    const b = s.wrap({ kind: 'ping', t0: 5 }, 1001);
    expect([a.seq, b.seq]).toEqual([1, 2]);
    expect(a.ack).toBe(7);
    expect(readEnvelope(JSON.parse(JSON.stringify(a)))).toEqual(a);
  });

  it('descarta lo que no cuadra: versión, acción, nombres largos, fotos enormes', () => {
    const base = { v: NETPLAY_VERSION, seq: 1, ack: 0, sentAt: 0 };
    expect(readEnvelope(null)).toBeNull();
    expect(readEnvelope({ ...base, v: 99, body: { kind: 'bye', reason: '' } })).toBeNull();
    expect(readEnvelope({ ...base, seq: -1, body: { kind: 'bye', reason: '' } })).toBeNull();
    expect(readEnvelope({ ...base, body: { kind: 'intent', player: 'p', action: 'teleport', pressed: true } })).toBeNull();
    expect(readEnvelope({ ...base, body: { kind: 'intent', player: 'p', action: 'a', pressed: 'si' } })).toBeNull();
    expect(readEnvelope({ ...base, body: { kind: 'hello', version: 1, role: 'guest', venue: 'Bar', players: [{ id: 'x', name: 'N'.repeat(40) }] } })).toBeNull();
    expect(readEnvelope({ ...base, body: { kind: 'snapshot', tick: 1, state: 'x'.repeat(70_000) } })).toBeNull();
    expect(readEnvelope({ ...base, body: { kind: 'desconocido' } })).toBeNull();
    const hello = readEnvelope({ ...base, body: { kind: 'hello', version: 1, role: 'guest', venue: 'Bar', players: [{ id: 'x', name: 'Ana', extra: 1 }] } });
    expect(hello?.body).toEqual({ kind: 'hello', version: 1, role: 'guest', venue: 'Bar', players: [{ id: 'x', name: 'Ana' }] });
  });

  it('el código del enlace usa letras que se leen de lejos y se normaliza lo escrito', () => {
    let i = 0;
    const code = makeLinkCode(() => (i++ * 0.137) % 1);
    expect(code).toHaveLength(LINK_CODE_LENGTH);
    for (const ch of code) expect(LINK_ALPHABET).toContain(ch);
    expect(LINK_ALPHABET).not.toMatch(/[01OIL]/);
    expect(readLinkCode(` ${code.slice(0, 3).toLowerCase()}-${code.slice(3)} `)).toBe(code);
    expect(readLinkCode('ABC')).toBeNull();
    expect(readLinkCode('ABCDE0')).toBeNull();
  });

  it('los jugadores remotos no chocan con los locales', () => {
    expect(remotePlayerId('K7M2Q9', 'p1')).toBe('r:K7M2Q9:p1');
    expect(remotePlayerId('K7M2Q9', 'p1')).not.toBe('p1');
  });

  it('el reloj usa la muestra de menor ida y vuelta', () => {
    // El otro reloj va 500 ms adelante; la primera muestra se atrasó en una cola.
    const est = estimateClock([
      { t0: 0, t1: 700, t2: 400 },
      { t0: 1000, t1: 1540, t2: 1080 },
      { t0: 2000, t1: 2600, t2: 2300 },
    ]);
    expect(est).toEqual({ offset: 500, rtt: 80 });
    expect(estimateClock([])).toBeNull();
    expect(estimateClock([{ t0: 10, t1: 0, t2: 5 }])).toBeNull();
  });

  it('el búfer entrega en orden, ignora repetidos y no se traba si se pierde uno', () => {
    const buf = new JitterBuffer<string>(100);
    buf.push(2, 'b', 0);
    expect(buf.pop(10)).toEqual([]);
    buf.push(1, 'a', 20);
    buf.push(1, 'a', 21);
    expect(buf.pop(30)).toEqual(['a', 'b']);
    buf.push(1, 'viejo', 40);
    buf.push(4, 'd', 50);
    expect(buf.pop(60)).toEqual([]);
    expect(buf.waiting).toBe(1);
    // El 3 no llegó: pasados 100 ms se sigue con el 4.
    expect(buf.pop(151)).toEqual(['d']);
    expect(buf.waiting).toBe(0);
  });
});
