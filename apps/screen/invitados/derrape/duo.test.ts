import { expect, it } from 'vitest';
import { newRace } from '../../../../packages/games/derrape/race.ts';
import { Room } from '../../../../packages/games/derrape/room.ts';
import { N, pack, unpackAll, VERSION, type FromRoom } from '../../../../packages/games/derrape/wire.ts';
import { localWire } from './duo.ts';

const breathe = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0));
function join(room: Room, n: number): { got: FromRoom[]; cars: Float32Array[]; w: ReturnType<typeof localWire>; closed: () => boolean } {
  const got: FromRoom[] = [], cars: Float32Array[] = [], w = localWire(() => room, !n);
  let closed = false;
  w.onopen = () => w.send(JSON.stringify({ t: 'hola', v: VERSION, key: `llave-de-prueba-${n}`, cap: 20, name: `J${n + 1}`, car: 'colibri', paint: n, land: 'co' }));
  w.onmessage = (e: MessageEvent<string | ArrayBuffer>) => { if (typeof e.data === 'string') got.push(JSON.parse(e.data) as FromRoom); else cars.push(...unpackAll(e.data)); };
  w.onclose = () => { closed = true; };
  return { got, cars, w, closed: () => closed };
}
it('cuatro caben en la misma sala y arrancan juntos', async () => {
  const room = new Room('ABCDE'), all: ReturnType<typeof join>[] = [];
  for (let n = 0; n < 4; n++) { all.push(join(room, n)); await breathe(); }
  expect(room.size).toBe(4);
  all[0]!.w.send(JSON.stringify({ t: 'arranca' }));
  await breathe();
  for (const q of all) expect(q.got.some((m) => m.t === 'arranca' && m.grid.length === 4)).toBe(true);
  for (const q of all) q.w.send(JSON.stringify({ t: 'listo' }));
  await breathe();
  for (const q of all) expect(q.got.some((m) => m.t === 'ya')).toBe(true);
});
it('dos mitades corren en una sala que no sale de la página', async () => {
  const room = new Room('ABCDE'), a = join(room, 0);
  await breathe();
  const b = join(room, 1);
  await breathe();
  expect(room.size).toBe(2);
  a.w.send(JSON.stringify({ t: 'arranca' }));
  await breathe();
  expect(b.got.some((m) => m.t === 'arranca' && m.grid.length === 2)).toBe(true);
  for (const q of [a, b]) q.w.send(JSON.stringify({ t: 'listo' }));
  await breathe();
  expect(a.got.some((m) => m.t === 'ya')).toBe(true);
  // El carro de una le llega a la otra, aunque quien lo mandó vuelva a usar esa memoria enseguida.
  const v = pack(newRace({ map: 'costa', car: 'colibri', level: 'normal', seed: 1 }).racers[0]!, 1.5, 0);
  a.w.send(v as Float32Array<ArrayBuffer>);
  v.fill(0);
  await breathe();
  expect(b.cars).toHaveLength(1);
  expect(b.cars[0]![N.time]).toBeCloseTo(1.5);
  expect(a.cars).toHaveLength(0);
  b.w.close(4000);
  await breathe();
  expect(b.closed()).toBe(true);
  expect(room.size).toBe(1);
});
