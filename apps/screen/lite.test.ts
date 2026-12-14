import { describe, expect, it } from 'vitest';
import { Lite, LITE_KEY, medianFps, weakDevice } from './lite.ts';

class Mem {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

/** Cuadros de mentira cada `gap` ms. */
const frames = (gap: number) => {
  let t = 0;
  return (cb: (t: number) => void) => void queueMicrotask(() => cb((t += gap)));
};

describe('modo liviano', () => {
  it('equipo chico: 2 núcleos o 2 GB', () => {
    expect(weakDevice({ hardwareConcurrency: 2 })).toBe(true);
    expect(weakDevice({ deviceMemory: 1 })).toBe(true);
    expect(weakDevice({ hardwareConcurrency: 8, deviceMemory: 8 })).toBe(false);
    expect(weakDevice({})).toBe(false);
  });

  it('cuadros por segundo: la mediana, sin los saltos raros', () => {
    expect(medianFps([16, 17, 16, 5000, 16])).toBeCloseTo(62.5);
    expect(medianFps([])).toBe(0);
  });

  it('se prende solo en un equipo chico o con ?liviano, si nadie eligió', () => {
    const big = { hardwareConcurrency: 8 };
    expect(new Lite(new Mem(), false, big).on).toBe(false);
    const small = new Lite(new Mem(), false, { hardwareConcurrency: 2 });
    expect(small.on).toBe(true);
    expect(small.auto).toBe(true);
    expect(new Lite(new Mem(), true, big).on).toBe(true);
    const chose = new Mem();
    chose.setItem(LITE_KEY, 'no');
    expect(new Lite(chose, false, { hardwareConcurrency: 2 }).on).toBe(false);
  });

  it('lo elegido queda guardado y avisa a quien escuche', () => {
    const store = new Mem();
    const lite = new Lite(store, false, { hardwareConcurrency: 8 });
    const seen: boolean[] = [];
    lite.onChange((on) => seen.push(on));
    lite.set(true);
    lite.set(true);
    lite.set(false);
    expect(seen).toEqual([true, false]);
    expect(store.getItem(LITE_KEY)).toBe('no');
  });

  it('si los primeros segundos van lentos, se prende; si van bien o alguien eligió, no', async () => {
    const slow = new Lite(new Mem(), false, { hardwareConcurrency: 8 });
    expect(await slow.watch(frames(50), 1000)).toBeCloseTo(20);
    expect(slow.on).toBe(true);
    expect(slow.auto).toBe(true);
    const fast = new Lite(new Mem(), false, { hardwareConcurrency: 8 });
    await fast.watch(frames(16), 1000);
    expect(fast.on).toBe(false);
    const store = new Mem();
    store.setItem(LITE_KEY, 'no');
    const chose = new Lite(store, false, { hardwareConcurrency: 8 });
    await chose.watch(frames(50), 1000);
    expect(chose.on).toBe(false);
  });
});
