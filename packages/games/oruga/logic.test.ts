import { describe, expect, it } from 'vitest';
import { buildPlanes } from '../volumen/geometry.ts';
import { CONFIG, createState, explode, groundY, makeHills, muzzle, onInput, powerAt, tick, type OrugaEvent, type OrugaState } from './logic.ts';

const DT = 1 / 60;
const run = (s: OrugaState, seconds: number, each?: () => void) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each?.();
    tick(s, DT);
  }
};
/** Pared sin repisas (mapa vacío de objetos) con dos tanques, ya en la ronda 1. */
function duel(seed = 5): OrugaState {
  const [wall] = buildPlanes(null, [], 'repisas');
  const plane = { ...wall!, ledges: [], blocks: [] };
  const s = createState(plane, [
    { id: 'a', name: 'Ana' },
    { id: 'b', name: 'Beto' },
  ], seed);
  run(s, CONFIG.intro + 0.05);
  for (const t of s.tanks.values()) {
    t.safeUntil = 0;
    t.readyAt = 0;
  }
  return s;
}
/** Tierra plana a esta altura, para medir sin lomas. */
function flat(s: OrugaState, top: number): void {
  s.ground = s.ground.map(() => top);
  for (const t of s.tanks.values()) t.y = top;
}

describe('ORUGA: tierra', () => {
  it('las lomas quedan entre el mínimo y el máximo, y la misma semilla da las mismas', () => {
    const h = 800;
    const g = makeHills(1400, h, 9);
    for (const y of g) {
      expect(h - y).toBeGreaterThanOrEqual(h * CONFIG.hillMin - 0.01);
      expect(h - y).toBeLessThanOrEqual(h * CONFIG.hillMax + 0.01);
    }
    expect(makeHills(1400, h, 9)).toEqual(g);
    expect(makeHills(1400, h, 10)).not.toEqual(g);
  });

  it('la explosión muerde la tierra en círculo, más en el centro', () => {
    const s = duel();
    flat(s, 700);
    explode(s, 400, 700, null);
    expect(groundY(s, 400)).toBeCloseTo(700 + CONFIG.blast, 0);
    expect(groundY(s, 400 + CONFIG.blast * 0.8)).toBeGreaterThan(700);
    expect(groundY(s, 400 + CONFIG.blast * 0.8)).toBeLessThan(groundY(s, 400));
    expect(groundY(s, 400 + CONFIG.blast * 1.2)).toBe(700);
  });

  it('si explota bajo la superficie, lo de arriba se cae: la columna baja lo que se le quitó', () => {
    const s = duel();
    flat(s, 600);
    explode(s, 300, 700, null);
    expect(groundY(s, 300)).toBeCloseTo(600 + 2 * CONFIG.blast, 0);
  });
});

describe('ORUGA: tanques', () => {
  it('anda por las lomas y queda apoyado', () => {
    const s = duel();
    const a = s.tanks.get('a')!;
    const x0 = a.x;
    onInput(s, 'a', 'right', true);
    run(s, 1.5);
    expect(a.x).toBeGreaterThan(x0 + 100);
    expect(a.y).toBeCloseTo(groundY(s, a.x), 0);
  });

  it('no sube una pared empinada (un cráter lo atrapa), pero con B salta', () => {
    const s = duel();
    flat(s, 700);
    const a = s.tanks.get('a')!;
    a.x = 300;
    a.y = 700;
    // Un escalón de 40 a la derecha.
    for (let i = 0; i < s.ground.length; i++) if (i * CONFIG.col > 330) s.ground[i] = 660;
    onInput(s, 'a', 'right', true);
    run(s, 1);
    expect(a.x).toBeLessThan(330);
    onInput(s, 'a', 'b', true);
    run(s, 1);
    expect(a.x).toBeGreaterThan(330);
    expect(a.y).toBeCloseTo(660, 0);
  });

  it('el cañón va con un resorte: llega tarde y se pasa un poco', () => {
    const s = duel();
    const a = s.tanks.get('a')!;
    a.aim = a.aimGoal = 0.2;
    onInput(s, 'a', 'up', true);
    run(s, 0.3);
    onInput(s, 'a', 'up', false);
    const goal = a.aimGoal;
    expect(a.aim).toBeLessThan(goal);
    let peak = 0;
    run(s, 0.6, () => (peak = Math.max(peak, a.aim)));
    expect(peak).toBeGreaterThan(goal);
    run(s, 1);
    expect(a.aim).toBeCloseTo(goal, 2);
  });

  it('la barra de fuerza sube y baja sola', () => {
    expect(powerAt(0, 0)).toBeCloseTo(0);
    expect(powerAt(0, CONFIG.powerCycle / 2)).toBeCloseTo(1);
    expect(powerAt(0, CONFIG.powerCycle)).toBeCloseTo(0);
    expect(powerAt(0, CONFIG.powerCycle / 4)).toBeCloseTo(0.5);
  });

  it('mantener y soltar A dispara; hay que esperar la recarga', () => {
    const s = duel();
    const fired: OrugaEvent[] = [];
    const watch = () => fired.push(...s.events.filter((e) => e.type === 'fire'));
    onInput(s, 'a', 'a', true);
    run(s, 0.4);
    onInput(s, 'a', 'a', false);
    expect(s.shells).toHaveLength(1);
    onInput(s, 'a', 'a', true);
    onInput(s, 'a', 'a', false);
    expect(s.shells.length).toBeLessThanOrEqual(1);
    run(s, CONFIG.reload + 0.05, watch);
    onInput(s, 'a', 'a', true);
    run(s, 0.2);
    onInput(s, 'a', 'a', false);
    expect(s.shells.length).toBeGreaterThanOrEqual(1);
  });

  it('el mismo tiro cae siempre en el mismo lugar (determinista)', () => {
    const landing = () => {
      const s = duel(11);
      flat(s, 700);
      const a = s.tanks.get('a')!;
      a.aim = a.aimGoal = 0.7;
      a.aimVel = 0;
      onInput(s, 'a', 'a', true);
      run(s, 0.5);
      onInput(s, 'a', 'a', false);
      let at = -1;
      run(s, 4, () => {
        const c = s.events.find((e) => e.type === 'crater');
        if (c && at < 0 && c.type === 'crater') at = c.x;
      });
      return at;
    };
    const x = landing();
    expect(x).toBeGreaterThan(0);
    expect(landing()).toBe(x);
  });
});

describe('ORUGA: daño y rondas', () => {
  it('el daño es mayor en el centro, empuja, y también le pega al que disparó', () => {
    const s = duel();
    flat(s, 700);
    const a = s.tanks.get('a')!;
    const b = s.tanks.get('b')!;
    b.x = 600;
    explode(s, 600, 700, 'a');
    const center = CONFIG.hp - b.hp;
    const t = duel();
    flat(t, 700);
    const c = t.tanks.get('b')!;
    c.x = 600;
    explode(t, 600 + CONFIG.blast, 700, 'a');
    expect(CONFIG.hp - c.hp).toBeLessThan(center);
    expect(center).toBeGreaterThan(30);
    a.x = 200;
    explode(s, 200, 700, 'a');
    expect(a.hp).toBeLessThan(CONFIG.hp);
  });

  it('al empezar la ronda nadie recibe daño un instante', () => {
    const s = duel();
    const b = s.tanks.get('b')!;
    b.safeUntil = s.time + 1;
    explode(s, b.x, b.y, 'a');
    expect(b.hp).toBe(CONFIG.hp);
  });

  it('el último en pie gana la ronda; el primero en ganar 3, la partida', () => {
    const s = duel();
    const rounds: OrugaEvent[] = [];
    for (let r = 0; r < 3; r++) {
      const a = s.tanks.get('a')!;
      const b = s.tanks.get('b')!;
      b.safeUntil = 0;
      b.hp = 1;
      explode(s, b.x, b.y, 'a');
      run(s, DT * 2, () => rounds.push(...s.events.filter((e) => e.type === 'roundOver')));
      expect(a.wins).toBe(r + 1);
      if (r < 2) {
        expect(s.phase).toBe('rest');
        run(s, CONFIG.rest + 0.05);
        expect(s.phase).toBe('play');
        expect(b.alive).toBe(true);
        expect(b.hp).toBe(CONFIG.hp);
      }
    }
    expect(s.phase).toBe('over');
    expect(s.winner).toBe('a');
    expect(s.tanks.get('a')!.kills).toBe(3);
    expect(rounds).toHaveLength(3);
  });

  it('un tiro de verdad: apuntando hacia el otro, la bala explota cerca de él', () => {
    const s = duel(3);
    flat(s, 700);
    const a = s.tanks.get('a')!;
    const b = s.tanks.get('b')!;
    a.x = 300;
    b.x = 700;
    a.face = 1;
    a.aim = a.aimGoal = Math.PI / 4;
    a.aimVel = 0;
    // Buscar la fuerza que llega a b: probar cargas de distinto largo (la barra es determinista).
    let best = Infinity;
    for (let k = 0.05; k < CONFIG.powerCycle / 2; k += 0.05) {
      const t = duel(3);
      flat(t, 700);
      Object.assign(t.tanks.get('a')!, { x: 300, face: 1, aim: Math.PI / 4, aimGoal: Math.PI / 4, aimVel: 0 });
      Object.assign(t.tanks.get('b')!, { x: 700 });
      onInput(t, 'a', 'a', true);
      run(t, k);
      onInput(t, 'a', 'a', false);
      let at = Infinity;
      run(t, 4, () => {
        for (const e of t.events) if (e.type === 'crater' && at === Infinity) at = e.x;
      });
      best = Math.min(best, Math.abs(at - 700));
    }
    expect(best).toBeLessThan(CONFIG.blast);
    expect(muzzle(a).x).toBeGreaterThan(a.x);
  });
});
