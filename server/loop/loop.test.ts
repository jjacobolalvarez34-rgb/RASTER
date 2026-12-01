import { afterEach, describe, expect, it, vi } from 'vitest';
import { startLoop } from './loop.ts';

describe('bucle a paso fijo', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('hace 60 pasos por segundo de tiempo real, aunque el temporizador despierte tarde', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance', 'Date'] });
    const dts: number[] = [];
    let wakes = 0;
    const loop = startLoop(60, (dt) => dts.push(dt), () => wakes++);

    // Simula un temporizador de Windows que despierta cada ~33 ms en vez de 16,7.
    for (let i = 0; i < 30; i++) {
      vi.advanceTimersByTime(33.3);
    }
    loop.stop();

    expect(dts.every((d) => d === 1 / 60)).toBe(true); // pasos siempre iguales
    expect(dts.length).toBeGreaterThanOrEqual(58);
    expect(dts.length).toBeLessThanOrEqual(61);
    expect(wakes).toBeGreaterThan(0);
  });

  it('no recupera más de 10 pasos de golpe si el proceso se congela', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance', 'Date'] });
    let steps = 0;
    const loop = startLoop(60, () => steps++, () => {});
    vi.advanceTimersByTime(17);
    const before = steps;
    // Congelamos: el reloj avanza 2 s sin que corra el temporizador.
    vi.setSystemTime(Date.now() + 2000);
    vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 2000);
    vi.advanceTimersByTime(17);
    loop.stop();
    expect(steps - before).toBeLessThanOrEqual(10);
  });
});
