import { describe, expect, it } from 'vitest';
import { buildPlanes } from '../volumen/geometry.ts';
import { aimAt, ARMS, BOT_LEVELS, CONFIG, CRATE, createState, POWER, explode, groundY, makeHills, muzzle, onInput, powerAt, powerFor, tick, WEAPON, type OrugaEvent, type OrugaState, type Shell, type Weapon } from './logic.ts';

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

  it('el cañón muerde poquito la tierra; las armas especiales, más', () => {
    const s = duel();
    flat(s, 700);
    const c = WEAPON.canon;
    explode(s, 400, 700, null, c.blast, c.damage, c.crater);
    expect(groundY(s, 400)).toBeCloseTo(700 + c.crater, 0);
    expect(groundY(s, 400 + c.crater + 4)).toBe(700);
    expect(c.crater).toBeLessThan(c.blast / 2);
    for (const w of ['rebote', 'taladro', 'mortero', 'mina'] as const) expect(WEAPON[w].crater).toBeGreaterThan(c.crater);
    expect(Math.max(...Object.values(WEAPON).map((w) => w.crater))).toBe(WEAPON.mortero.crater);
  });

  it('si explota bajo la superficie, lo de arriba se cae: la columna baja lo que se le quitó', () => {
    const s = duel();
    flat(s, 600);
    explode(s, 300, 700, null);
    expect(groundY(s, 300)).toBeCloseTo(600 + 2 * CONFIG.blast, 0);
  });
});

describe('ORUGA: dificultad de los bots', () => {
  it('mientras más fácil, más fallan, más piensan y más se pelean entre ellos', () => {
    const { facil, normal, dificil } = BOT_LEVELS;
    expect(facil.error).toBeGreaterThan(normal.error);
    expect(normal.error).toBeGreaterThan(dificil.error);
    expect(facil.aimError).toBeGreaterThan(normal.aimError);
    expect(facil.think[0]).toBeGreaterThan(normal.think[0]);
    expect(normal.think[0]).toBeGreaterThan(dificil.think[0]);
    expect(facil.spread).toBeGreaterThan(dificil.spread);
    expect(duel().botLevel).toBe('normal');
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

  it('un muro no lo sube, pero una cuesta empinada sí, despacio (un cráter no lo atrapa para siempre)', () => {
    const climb = (rise: number) => {
      const s = duel();
      flat(s, 700);
      const a = s.tanks.get('a')!;
      a.x = 300;
      a.y = 700;
      // Una rampa a la derecha: sube `rise` por cada unidad de ancho, hasta 60 de alto.
      for (let i = 0; i < s.ground.length; i++) {
        const x = i * CONFIG.col;
        if (x > 330) s.ground[i] = Math.max(640, 700 - (x - 330) * rise);
      }
      onInput(s, 'a', 'right', true);
      run(s, 2);
      return a;
    };
    const gentle = climb(1);
    const steep = climb(2.5);
    const wall = climb(100); // un escalón: de golpe 60 más alto
    expect(gentle.y).toBeCloseTo(640, 0);
    expect(steep.y).toBeLessThan(700 - 20);
    expect(steep.x).toBeLessThan(gentle.x);
    expect(wall.x).toBeLessThan(332);
    expect(wall.y).toBeCloseTo(700, 0);
  });

  it('B sin poder no salta: un tanque no salta', () => {
    const s = duel();
    const a = s.tanks.get('a')!;
    const y = a.y;
    onInput(s, 'a', 'b', true);
    run(s, 0.3);
    expect(a.y).toBeCloseTo(y, 0);
  });

  it('el cañón sigue a arriba y abajo suave y sin pasarse', () => {
    const s = duel();
    const a = s.tanks.get('a')!;
    a.aim = a.aimGoal = 0.2;
    onInput(s, 'a', 'up', true);
    run(s, 0.3);
    onInput(s, 'a', 'up', false);
    const goal = a.aimGoal;
    expect(goal).toBeCloseTo(0.2 + CONFIG.aimSpeed * 0.3, 1);
    let peak = 0;
    run(s, 1, () => (peak = Math.max(peak, a.aim)));
    expect(peak).toBeLessThanOrEqual(goal + 1e-9);
    expect(a.aim).toBeCloseTo(goal, 3);
  });

  it('apuntar con el stick o el mouse: mira hacia ese lado, a esa elevación, y andar no lo da vuelta', () => {
    const s = duel();
    const a = s.tanks.get('a')!;
    a.face = 1;
    aimAt(s, 'a', (3 * Math.PI) / 4); // arriba a la izquierda
    expect(a.face).toBe(-1);
    expect(a.aimGoal).toBeCloseTo(Math.PI / 4, 5);
    run(s, 0.5);
    expect(a.aim).toBeCloseTo(Math.PI / 4, 2);
    // Hacia abajo queda horizontal; muy arriba, en el tope.
    aimAt(s, 'a', -0.5);
    expect(a.face).toBe(1);
    expect(a.aimGoal).toBe(0);
    aimAt(s, 'a', Math.PI / 2 - 0.02);
    expect(a.aimGoal).toBeLessThanOrEqual(CONFIG.aimMax);
    // Anda hacia la izquierda sin darse vuelta: el cañón sigue apuntando a la derecha.
    aimAt(s, 'a', 0.3);
    onInput(s, 'a', 'left', true);
    run(s, 0.5);
    expect(a.face).toBe(1);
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

// ─── Armas y cajas (paso 4) ────────────────────────────────────────────────

/** Duelo en tierra plana, sin cajas, con `a` en 300 mirando a `b` en 700 y el arma dada. */
function armed(weapon: Weapon, aim = Math.PI / 4): OrugaState {
  const s = duel(3);
  flat(s, 700);
  s.nextCrateAt = Infinity;
  Object.assign(s.tanks.get('a')!, { x: 300, face: 1, aim, aimGoal: aim, aimVel: 0, weapon, ammo: WEAPON[weapon].ammo });
  Object.assign(s.tanks.get('b')!, { x: 700, face: -1 });
  return s;
}
function shoot(s: OrugaState, hold = 0.3): void {
  onInput(s, 'a', 'a', true);
  run(s, hold);
  onInput(s, 'a', 'a', false);
}
/** Junta los eventos de los próximos segundos (los que deja el disparo, también). */
function watch(s: OrugaState, seconds: number): OrugaEvent[] {
  // Antes de cada paso se juntan los del paso anterior (el primero: los que dejó el disparo).
  const out: OrugaEvent[] = [];
  run(s, seconds, () => out.push(...s.events));
  out.push(...s.events);
  return out;
}
function shell(s: OrugaState, kind: Shell['kind'], x: number, y: number, vx: number, vy: number): Shell {
  const b: Shell = { id: ++s.seq, owner: 'a', born: -1, x, y, vx, vy, kind, bounces: 0, drilled: 0 };
  s.shells.push(b);
  return b;
}

describe('ORUGA: armas', () => {
  it('las armas de caja tienen disparos contados; al acabarse se vuelve al cañón', () => {
    const s = armed('rebote');
    const a = s.tanks.get('a')!;
    expect(a.ammo).toBe(3);
    for (let i = 0; i < 3; i++) {
      shoot(s);
      run(s, WEAPON.rebote.reload + 0.05);
    }
    expect(a.weapon).toBe('canon');
    expect(a.ammo).toBe(0);
  });

  it('racimo: en lo alto del arco se abre en 4 bolitas que hacen 4 cráteres chicos', () => {
    const s = armed('racimo', Math.PI / 3);
    shoot(s);
    const ev = watch(s, 4);
    expect(ev.filter((e) => e.type === 'split')).toHaveLength(1);
    const craters = ev.filter((e) => e.type === 'crater');
    expect(craters).toHaveLength(ARMS.cluster.length);
    expect(craters.every((e) => e.type === 'crater' && e.r === WEAPON.racimo.blast)).toBe(true);
  });

  it('rebote: rebota 2 veces en la tierra y después explota', () => {
    const s = armed('canon');
    shell(s, 'rebote', 400, 600, 200, 300);
    const ev = watch(s, 5);
    expect(ev.filter((e) => e.type === 'bounce')).toHaveLength(ARMS.bounces);
    expect(ev.filter((e) => e.type === 'crater')).toHaveLength(1);
  });

  it('taladro: atraviesa la tierra y explota adentro (la tierra de arriba se cae)', () => {
    const s = armed('canon');
    shell(s, 'taladro', 500, 650, 0, 600);
    const ev = watch(s, 2);
    expect(ev.some((e) => e.type === 'drill')).toBe(true);
    const c = ev.find((e) => e.type === 'crater');
    expect(c && c.type === 'crater' && c.y).toBeGreaterThan(700 + 40);
    expect(groundY(s, 500)).toBeGreaterThan(700 + 40);
  });

  it('mortero: sale empinado aunque el cañón apunte bajo, y explota grande', () => {
    const s = armed('mortero', 0.1);
    shoot(s);
    const b = s.shells[0]!;
    expect(Math.atan2(-b.vy, b.vx)).toBeGreaterThanOrEqual(ARMS.mortarAim - 0.05);
    const c = watch(s, 4).find((e) => e.type === 'crater');
    expect(c && c.type === 'crater' && c.r).toBe(WEAPON.mortero.blast);
  });

  it('mina: queda en el piso; recién armada explota cuando un tanque pasa por encima', () => {
    const s = armed('canon');
    const b = s.tanks.get('b')!;
    shell(s, 'mina', 900, 650, 0, 200);
    let ev = watch(s, 0.4);
    expect(ev.some((e) => e.type === 'mine')).toBe(true);
    expect(ev.some((e) => e.type === 'crater')).toBe(false);
    expect(s.mines).toHaveLength(1);
    // Antes de armarse no explota.
    b.x = 900;
    ev = watch(s, 0.1);
    expect(ev.some((e) => e.type === 'crater')).toBe(false);
    ev = watch(s, ARMS.mineArm);
    expect(ev.some((e) => e.type === 'crater')).toBe(true);
    expect(b.hp).toBeLessThan(CONFIG.hp - 30);
    expect(s.mines).toHaveLength(0);
  });

  it('rayo: avisa medio segundo y pega en línea recta un daño fijo, sin cráter', () => {
    const s = armed('rayo', 0);
    const b = s.tanks.get('b')!;
    shoot(s);
    expect(s.beams).toHaveLength(1);
    expect(watch(s, ARMS.beamWarn - 0.1).some((e) => e.type === 'beam')).toBe(false);
    expect(b.hp).toBe(CONFIG.hp);
    const ev = watch(s, 0.2);
    expect(ev.some((e) => e.type === 'beam')).toBe(true);
    expect(ev.some((e) => e.type === 'crater')).toBe(false);
    expect(b.hp).toBe(CONFIG.hp - WEAPON.rayo.damage);
    expect(s.tanks.get('a')!.weapon).toBe('canon');
  });
});

describe('ORUGA: cajas', () => {
  it('caen cada tanto (como mucho 3), se apoyan en el suelo y el que pasa se lleva el arma', () => {
    const s = armed('canon');
    s.nextCrateAt = s.time;
    const ev = watch(s, 30);
    expect(ev.filter((e) => e.type === 'crate').length).toBeGreaterThanOrEqual(CRATE.max);
    expect(s.crates.length).toBeLessThanOrEqual(CRATE.max);
    const c = s.crates.find((k) => k.landed)!;
    expect(c.y).toBeCloseTo(700, 0);
    // Una caja con arma, para ver que se la lleva.
    c.weapon = 'mortero';
    delete c.power;
    const b = s.tanks.get('b')!;
    b.x = c.x;
    const got = watch(s, 0.1).find((e) => e.type === 'pickup');
    expect(got).toEqual({ type: 'pickup', id: 'b', weapon: 'mortero' });
    expect(b.weapon).toBe('mortero');
    expect(b.ammo).toBe(WEAPON.mortero.ammo);
  });

  it('una ronda nueva vuelve todos al cañón y limpia cajas y minas', () => {
    const s = armed('mina');
    s.crates.push({ id: 99, x: 500, y: 700, landed: true, weapon: 'rayo' });
    s.tanks.get('a')!.power = 'escudo';
    s.mines.push({ id: 98, owner: 'a', x: 1000, y: 700, armAt: 0 });
    const b = s.tanks.get('b')!;
    b.hp = 1;
    explode(s, b.x, b.y, 'a');
    run(s, CONFIG.rest + 0.1);
    expect(s.phase).toBe('play');
    expect(s.tanks.get('a')!.weapon).toBe('canon');
    expect(s.tanks.get('a')!.power).toBeNull();
    expect(s.crates).toHaveLength(0);
    expect(s.mines).toHaveLength(0);
  });
});

describe('ORUGA: poderes (B)', () => {
  /** `a` con un poder guardado. */
  function holding(power: NonNullable<OrugaState['tanks'] extends Map<string, infer T> ? T : never>['power']): OrugaState {
    const s = armed('canon');
    s.tanks.get('a')!.power = power;
    return s;
  }
  const pressB = (s: OrugaState) => {
    onInput(s, 'a', 'b', true);
    onInput(s, 'a', 'b', false);
  };

  it('una de cada tres cajas (más o menos) trae un poder en vez de un arma', () => {
    const s = armed('canon');
    let powers = 0;
    let weapons = 0;
    for (let i = 0; i < 90; i++) {
      s.crates = [];
      s.nextCrateAt = s.time;
      tick(s, DT);
      const c = s.crates[0]!;
      if (c.power) powers++;
      if (c.weapon) weapons++;
      expect(!!c.power !== !!c.weapon).toBe(true);
    }
    expect(powers / 90).toBeGreaterThan(0.18);
    expect(powers / 90).toBeLessThan(0.5);
    expect(weapons).toBeGreaterThan(powers);
  });

  it('juntar una caja de poder lo guarda (uno a la vez); B lo usa y no salta', () => {
    const s = armed('canon');
    const a = s.tanks.get('a')!;
    s.crates.push({ id: 90, x: a.x, y: 700, landed: true, power: 'reparar' });
    const got = watch(s, 0.05).find((e) => e.type === 'pickup');
    expect(got).toEqual({ type: 'pickup', id: 'a', power: 'reparar' });
    expect(a.power).toBe('reparar');
    a.hp = 50;
    pressB(s);
    expect(a.power).toBeNull();
    expect(a.vy).toBe(0);
    expect(s.events.some((e) => e.type === 'power' && e.power === 'reparar')).toBe(true);
  });

  it('escudo: aguanta un golpe y se rompe; el siguiente sí daña', () => {
    const s = holding('escudo');
    const a = s.tanks.get('a')!;
    pressB(s);
    explode(s, a.x, a.y, 'b');
    expect(a.hp).toBe(CONFIG.hp);
    expect(s.events.some((e) => e.type === 'shield' && e.id === 'a')).toBe(true);
    explode(s, a.x, a.y, 'b');
    expect(a.hp).toBeLessThan(CONFIG.hp);
  });

  it('escudo: se acaba solo a los 8 s', () => {
    const s = holding('escudo');
    const a = s.tanks.get('a')!;
    pressB(s);
    run(s, POWER.shield + 0.1);
    explode(s, a.x, a.y, 'b');
    expect(a.hp).toBeLessThan(CONFIG.hp);
  });

  it('turbo: anda mucho más rápido un rato', () => {
    const far = (power: 'turbo' | null) => {
      const s = power ? holding(power) : armed('canon');
      const a = s.tanks.get('a')!;
      const x0 = a.x;
      pressB(s);
      onInput(s, 'a', 'right', true);
      run(s, 1);
      return a.x - x0;
    };
    expect(far('turbo')).toBeGreaterThan(far(null) * 1.8);
  });

  it('B sin poder cambia entre el cañón y el arma de caja, que guarda sus disparos', () => {
    const s = armed('racimo');
    const a = s.tanks.get('a')!;
    a.ammo = 2;
    pressB(s);
    expect(a.weapon).toBe('canon');
    expect(s.events.some((e) => e.type === 'swap' && e.weapon === 'canon')).toBe(true);
    pressB(s);
    expect(a.weapon).toBe('racimo');
    expect(a.ammo).toBe(2);
    // Con solo el cañón, B no hace nada.
    const t = armed('canon');
    pressB(t);
    expect(t.tanks.get('a')!.weapon).toBe('canon');
  });

  it('reparar: suma 35 sin pasar de 100', () => {
    const s = holding('reparar');
    const a = s.tanks.get('a')!;
    a.hp = 40;
    pressB(s);
    expect(a.hp).toBe(40 + POWER.repair);
    a.power = 'reparar';
    a.hp = 90;
    pressB(s);
    expect(a.hp).toBe(CONFIG.hp);
  });

  it('doble: el próximo disparo sale dos veces y gasta un solo disparo del arma', () => {
    const s = holding('doble');
    const a = s.tanks.get('a')!;
    Object.assign(a, { weapon: 'rebote', ammo: 3 });
    pressB(s);
    shoot(s);
    const ev = watch(s, POWER.echo + 0.1);
    expect(ev.filter((e) => e.type === 'fire')).toHaveLength(2);
    expect(a.ammo).toBe(2);
    // El siguiente ya es simple.
    run(s, WEAPON.rebote.reload);
    shoot(s);
    expect(watch(s, POWER.echo + 0.1).filter((e) => e.type === 'fire')).toHaveLength(1);
  });

  it('ancla: las explosiones dañan pero no lo empujan, durante 6 s', () => {
    const s = holding('ancla');
    const a = s.tanks.get('a')!;
    pressB(s);
    explode(s, a.x + 30, a.y, 'b');
    expect(a.vx).toBe(0);
    expect(a.ground).toBe(true);
    expect(a.hp).toBeLessThan(CONFIG.hp);
    run(s, POWER.anchor + 0.1);
    explode(s, a.x + 30, a.y, 'b');
    expect(a.vx).toBeLessThan(0);
  });
});

describe('ORUGA: muerte súbita y bots', () => {
  it('antes de los 90 s no hay agua; después sube, avisa y lastima al que toca, aunque tenga escudo', () => {
    const s = duel();
    flat(s, s.plane.h - 20);
    run(s, CONFIG.sudden - 1);
    expect(s.water).toBe(s.plane.h);
    const events: OrugaEvent[] = [];
    const a = s.tanks.get('a')!;
    a.shieldUntil = s.time + 60;
    run(s, 4, () => events.push(...s.events));
    events.push(...s.events);
    expect(events.some((e) => e.type === 'sudden')).toBe(true);
    expect(s.water).toBeLessThan(s.plane.h - 20);
    expect(a.hp).toBeLessThan(CONFIG.hp);
  });

  it('el agua termina la ronda sí o sí (nadie se esconde para siempre)', () => {
    const s = duel();
    run(s, CONFIG.sudden + 90);
    expect(s.round > 1 || s.phase !== 'play').toBe(true);
  });

  it('la cuenta del tiro: con la fuerza que da powerFor, la bala cae en el blanco', () => {
    const s = duel();
    flat(s, s.plane.h - 60);
    const a = s.tanks.get('a')!;
    const b = s.tanks.get('b')!;
    a.face = b.x > a.x ? 1 : -1;
    a.aim = a.aimGoal = 0.75;
    const m = muzzle(a);
    const p = powerFor(m.x, m.y, b.x, b.y, 0.75)!;
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThanOrEqual(1);
    // Con esa fuerza, la explosión queda cerca del otro tanque.
    s.tanks.delete('b');
    const speed = CONFIG.shotMin + (CONFIG.shotMax - CONFIG.shotMin) * p;
    s.shells.push({ id: 99, owner: 'a', born: s.time, x: m.x, y: m.y, vx: m.dx * speed, vy: m.dy * speed, kind: 'canon', bounces: 0, drilled: 0 });
    let crater: { x: number } | undefined;
    run(s, 4, () => {
      const c = s.events.find((e) => e.type === 'crater') as { x: number } | undefined;
      if (c && !crater) crater = c;
    });
    expect(crater).toBeDefined();
    expect(Math.abs(crater!.x - b.x)).toBeLessThan(40);
  });

  it('un bot apunta, carga, dispara solo y acaba ganándole a un tanque quieto', () => {
    const [wall] = buildPlanes(null, [], 'repisas');
    const plane = { ...wall!, ledges: [], blocks: [] };
    const s = createState(plane, [
      { id: 'yo', name: 'Yo' },
      { id: 'bot-1', name: 'Bot Verde', bot: true },
    ], 3, false, 'dificil');
    const fired: string[] = [];
    run(s, 60, () => {
      for (const e of s.events) if (e.type === 'fire') fired.push(e.id);
    });
    expect(fired.filter((id) => id === 'bot-1').length).toBeGreaterThan(3);
    expect(fired).not.toContain('yo');
    expect(s.tanks.get('bot-1')!.wins).toBeGreaterThan(0);
  });

  it('el mismo bot con la misma semilla hace lo mismo (determinista)', () => {
    const play = () => {
      const [wall] = buildPlanes(null, [], 'repisas');
      const s = createState({ ...wall!, ledges: [], blocks: [] }, [
        { id: 'yo', name: 'Yo' },
        { id: 'bot-1', name: 'Bot', bot: true },
      ], 11);
      run(s, 20);
      return [...s.tanks.values()].map((t) => [Math.round(t.x), t.hp, t.wins]);
    };
    expect(play()).toEqual(play());
  });

  it('por equipos: entre compañeros no se dañan, los bots no se apuntan entre ellos y gana el equipo', () => {
    const [wall] = buildPlanes(null, [], 'repisas');
    const s = createState({ ...wall!, ledges: [], blocks: [] }, [
      { id: 'yo', name: 'Yo' },
      { id: 'vos', name: 'Vos' },
      { id: 'bot-1', name: 'Bot', bot: true },
    ], 5, true);
    run(s, CONFIG.intro + CONFIG.safe + 0.1);
    const yo = s.tanks.get('yo')!;
    const vos = s.tanks.get('vos')!;
    const bot = s.tanks.get('bot-1')!;
    explode(s, vos.x, vos.y, 'yo');
    expect(vos.hp).toBe(CONFIG.hp);
    explode(s, bot.x, bot.y, 'yo');
    expect(bot.hp).toBeLessThan(CONFIG.hp);
    // El bot cae: ganan los dos del equipo, aunque uno solo lo haya derribado.
    bot.hp = 1;
    explode(s, bot.x, bot.y, 'yo');
    tick(s, DT);
    expect(yo.wins).toBe(1);
    expect(vos.wins).toBe(1);
    expect(s.phase).toBe('rest');
  });
});
