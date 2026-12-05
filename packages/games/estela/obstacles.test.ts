import { describe, expect, it } from 'vitest';
import { createState, setObstacles, tick, type EstelaState } from './logic.ts';
import { blocked, parseObstacles, touch, type Obstacle } from './obstacles.ts';

const DT = 1 / 60;
const box = (x1: number, y1: number, x2: number, y2: number, role: Obstacle['role'] = 'solido'): Obstacle => ({
  role,
  points: [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ],
});

/** Una sola línea en juego (con otra lejos y quieta para que la ronda no termine). */
function playing(obstacles: Obstacle[], x: number, y: number, angle: number): EstelaState {
  const s = createState(['a', 'b'], 3, undefined, obstacles);
  s.phase = 'playing';
  s.time = 0;
  Object.assign(s.lines.get('a')!, { x, y, angle, nextGapAt: 1e9, gapUntil: 0 });
  Object.assign(s.lines.get('b')!, { x: 1500, y: 850, angle: Math.PI, nextGapAt: 1e9, gapUntil: 0 });
  return s;
}

describe('Estela con objetos reales (la pared es el nivel)', () => {
  it('limpia lo que manda la pantalla: papeles, números y tamaño', () => {
    const ok = parseObstacles([box(100, 100, 200, 150), { role: 'raro', points: [] }, { role: 'rebote', points: [{ x: 1, y: Number.NaN }, { x: 2, y: 2 }, { x: 3, y: 3 }] }, box(-500, -500, -400, -400)], 1600, 900);
    expect(ok).toHaveLength(1);
    expect(parseObstacles('nada', 1600, 900)).toEqual([]);
  });

  it('toca: dentro, cerca del borde y lejos', () => {
    const o = box(100, 100, 200, 200);
    expect(touch(o, 150, 150, 6)).not.toBeNull();
    const near = touch(o, 204, 150, 6)!;
    expect(near.nx).toBeCloseTo(1);
    expect(touch(o, 220, 150, 6)).toBeNull();
    expect(blocked([o], 230, 150, 40)).toBe(true);
  });

  it('una repisa sólida hace chocar la línea', () => {
    const s = playing([box(700, 400, 900, 440)], 500, 420, 0);
    for (let i = 0; i < 120 && s.lines.get('a')!.alive; i++) tick(s, DT);
    const a = s.lines.get('a')!;
    expect(a.alive).toBe(false);
    expect(a.x).toBeLessThan(710);
  });

  it('un objeto de rebote la devuelve en vez de chocar', () => {
    const s = playing([box(700, 300, 760, 600, 'rebote')], 500, 450, 0);
    let bounced = false;
    for (let i = 0; i < 150; i++) {
      tick(s, DT);
      if (s.events.some((e) => e.type === 'bounce')) bounced = true;
    }
    const a = s.lines.get('a')!;
    expect(bounced).toBe(true);
    expect(a.alive).toBe(true);
    expect(Math.cos(a.angle)).toBeLessThan(-0.7); // ahora va hacia la izquierda (algo desviada)
    expect(a.x).toBeLessThan(700);
  });

  it('nadie sale encima de un objeto, aunque lleguen en la cuenta regresiva', () => {
    const big = [box(0, 0, 1600, 250), box(0, 650, 1600, 900)];
    const s = createState(['a', 'b', 'c', 'd'], 11, undefined, big);
    for (const l of s.lines.values()) expect(blocked(big, l.x, l.y, 40)).toBe(false);
    const t = createState(['a', 'b', 'c', 'd'], 11);
    setObstacles(t, big);
    for (const l of t.lines.values()) expect(blocked(big, l.x, l.y, 40)).toBe(false);
  });
});
