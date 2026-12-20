import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { NormQuad } from '@raster/shared';
import { BODY_HALF, buildPlanes, insideQuad, planeAt, PROJ_H, PROJ_W, toProj } from './geometry.ts';
import { AIM, aimOf, ammoOf, BREAK, breakLedges, biomeFor, biomeOf, CONFIG, createState, DROP_POOL, foeHp, OBSTACLE, OBSTACLE_OF, onInput, pickDrop, rebuildLedges, standings, tick, VS, waveFoes, WEAPONS, type Foe, type Obstacle, type TrazoEvent, type TrazoState } from './logic.ts';

const DT = 1 / 60;
const run = (s: TrazoState, seconds: number, each?: () => void) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each?.();
    tick(s, DT);
  }
};
/** Rectángulo en coordenadas normalizadas (0–1). */
const rect = (x1: number, y1: number, x2: number, y2: number): NormQuad => [
  { x: x1, y: y1 },
  { x: x2, y: y1 },
  { x: x2, y: y2 },
  { x: x1, y: y2 },
];
// Casi todas las pruebas miden "un golpe = una vida". Los 2 golpes del stickman se prueban aparte, al final.
const HERO_HITS = CONFIG.heroHits;
beforeEach(() => {
  CONFIG.heroHits = 1;
});
afterEach(() => {
  CONFIG.heroHits = HERO_HITS;
});

// Una caja frente a la pared: frente (A) y costado en perspectiva (B), con la arista compartida.
const FRONT = rect(0.42, 0.6, 0.57, 1.02);
const SIDE: NormQuad = [FRONT[1], { x: 0.64, y: 0.55 }, { x: 0.64, y: 0.95 }, FRONT[2]];
const box = () => buildPlanes(null, [
  { name: 'Frente', corners: FRONT },
  { name: 'Costado', corners: SIDE },
]);

/** Estado con un héroe, ya en la oleada 1 pero sin enemigos (para probar movimiento). */
function quiet(planes = box()): TrazoState {
  const s = createState(planes, [{ id: 'h', name: 'Ana' }], 7);
  s.phase = 'rest';
  // Descanso eterno: que no lleguen enemigos.
  s.phaseAt = 1e9;
  s.wave = 1;
  return s;
}

describe('TRAZO: superficies', () => {
  it('sin calibrar, la pared es toda la imagen con tres repisas', () => {
    const [wall, ...rest] = buildPlanes(null, []);
    expect(rest).toHaveLength(0);
    expect(wall!.w).toBeCloseTo(PROJ_W);
    expect(wall!.h).toBeCloseTo(PROJ_H);
    expect(wall!.ledges).toHaveLength(3);
    const p = toProj(wall!, PROJ_W / 2, PROJ_H / 2);
    expect(p.x).toBeCloseTo(PROJ_W / 2);
    expect(p.y).toBeCloseTo(PROJ_H / 2);
  });

  it('objetos reales (D-029): la repisa es plataforma, el cuadro es muro y no se inventan repisas', () => {
    const shelf = rect(0.1, 0.5, 0.3, 0.53);
    const tower = rect(0.6, 0.4, 0.7, 1);
    const [wall] = buildPlanes(null, [], 'torres', [
      { role: 'plataforma', points: shelf },
      { role: 'muro', points: tower },
      { role: 'decorativo', points: rect(0.8, 0.1, 0.9, 0.2) },
    ]);
    // Una repisa (la real) y el techo del muro; nada inventado.
    expect(wall!.ledges).toHaveLength(2);
    const top = wall!.ledges.find((l) => !l.solid)!;
    expect(top.y1).toBeCloseTo(0.5 * PROJ_H);
    expect(top.x1).toBeCloseTo(0.1 * PROJ_W);
    expect(wall!.blocks).toHaveLength(1);
    expect(wall!.blocks[0]!.top).toBeCloseTo(0.4 * PROJ_H);
  });

  it('un globo (óvalo de 24 puntos) llega con su contorno para dibujarlo, liviano', () => {
    const oval = Array.from({ length: 24 }, (_, k) => ({ x: 0.5 + 0.08 * Math.cos((k / 24) * Math.PI * 2), y: 0.5 + 0.1 * Math.sin((k / 24) * Math.PI * 2) }));
    const [wall] = buildPlanes(null, [], 'torres', [
      { role: 'plataforma', points: oval },
      { role: 'decorativo', points: rect(0.8, 0.1, 0.9, 0.2) },
    ]);
    expect(wall!.shapes).toHaveLength(1); // el decorativo no
    const pts = wall!.shapes![0]!.pts;
    expect(pts.length).toBeLessThanOrEqual(16);
    expect(pts.length).toBeGreaterThanOrEqual(8);
    expect(Math.min(...pts.map((p) => p.y))).toBeCloseTo(0.4 * PROJ_H, -1);
    expect(pts.every((p) => Number.isInteger(p.x) && Number.isInteger(p.y))).toBe(true);
  });

  it('peligro y rebote: el resorte lanza más alto que el salto y el peligro quita una vida', () => {
    const planes = buildPlanes(null, [], 'torres', [
      { role: 'rebote', points: rect(0.1, 0.85, 0.3, 0.9) },
      { role: 'peligro', points: rect(0.7, 0.9, 0.85, 1) },
    ]);
    const wall = planes[0]!;
    expect(wall.ledges.filter((l) => l.bounce)).toHaveLength(1);
    expect(wall.hazards).toHaveLength(1);
    // Cae sobre el resorte: sale disparado bien arriba.
    const s = quiet(planes);
    const h = s.heroes.get('h')!;
    h.x = 0.2 * PROJ_W;
    h.y = 0.7 * PROJ_H;
    h.vy = 0;
    let highest = h.y;
    run(s, 1.2, () => (highest = Math.min(highest, h.y)));
    const springTop = 0.85 * PROJ_H;
    expect(springTop - highest).toBeGreaterThan(300);
    // Camina hacia el peligro: pierde una vida.
    const t = quiet(planes);
    const g = t.heroes.get('h')!;
    g.x = 0.6 * PROJ_W;
    g.y = PROJ_H;
    g.invulnerableUntil = 0;
    const lives = g.lives;
    onInput(t, 'h', 'right', true);
    run(t, 1.5);
    expect(g.lives).toBe(lives - 1);
  });

  it('con una caja: el borde de arriba de cada cara es una plataforma de la pared', () => {
    const planes = box();
    expect(planes.map((p) => p.name)).toEqual(['Pared', 'Frente', 'Costado']);
    const tops = planes[0]!.ledges.filter((l) => l.face >= 0);
    expect(tops.map((l) => l.face).sort()).toEqual([1, 2]);
    // El costado está en perspectiva: su borde de arriba sube hacia la derecha.
    const side = tops.find((l) => l.face === 2)!;
    expect(side.y2).toBeLessThan(side.y1);
    // Ninguna repisa suelta cae encima de la caja.
    for (const l of planes[0]!.ledges.filter((x) => x.face < 0)) {
      const mid = toProj(planes[0]!, (l.x1 + l.x2) / 2, l.y1);
      expect(planeAt(planes, mid)).toBe(0);
    }
  });

  it('las caras tapan a la pared: el punto del frente es del frente', () => {
    const planes = box();
    expect(planeAt(planes, { x: 0.5 * PROJ_W, y: 0.8 * PROJ_H })).toBe(1);
    expect(planeAt(planes, { x: 0.6 * PROJ_W, y: 0.8 * PROJ_H })).toBe(2);
    expect(planeAt(planes, { x: 0.2 * PROJ_W, y: 0.8 * PROJ_H })).toBe(0);
    expect(insideQuad(planes[1]!.quad, { x: 0.3 * PROJ_W, y: 0.8 * PROJ_H })).toBe(false);
  });
});

describe('TRAZO: caminar por las superficies', () => {
  it('camina y salta en la pared sin salirse', () => {
    const s = quiet(buildPlanes(null, []));
    const h = s.heroes.get('h')!;
    const x0 = h.x;
    onInput(s, 'h', 'right', true);
    run(s, 1);
    expect(h.x).toBeGreaterThan(x0 + 250);
    expect(h.ground).toBe(true);
    onInput(s, 'h', 'b', true);
    run(s, 0.2);
    expect(h.y).toBeLessThan(s.planes[0]!.h - 100);
    run(s, 1.5);
    expect(h.ground).toBe(true);
    onInput(s, 'h', 'right', true);
    run(s, 6);
    expect(h.x).toBeLessThanOrEqual(s.planes[0]!.w);
  });

  it('de la pared entra al frente de la caja sin que su punto en la imagen salte', () => {
    const s = quiet();
    const h = s.heroes.get('h')!;
    onInput(s, 'h', 'right', true);
    let jump = 0;
    for (let i = 0; i < 600 && h.plane === 0; i++) {
      const before = toProj(s.planes[h.plane]!, h.x, h.y);
      tick(s, DT);
      if (h.plane !== 0) {
        const after = toProj(s.planes[h.plane]!, h.x, h.y);
        jump = Math.hypot(after.x - before.x, after.y - before.y);
      }
    }
    expect(h.plane).toBe(1);
    // Lo que avanza en un cuadro (unos 7 px), no un salto.
    expect(jump).toBeLessThan(20);
  });

  it('del frente pasa al costado por la arista compartida, y del costado vuelve a la pared', () => {
    const s = quiet();
    const h = s.heroes.get('h')!;
    Object.assign(h, { plane: 1, x: 100, y: s.planes[1]!.h });
    onInput(s, 'h', 'right', true);
    const seen: number[] = [];
    run(s, 4, () => {
      if (seen[seen.length - 1] !== h.plane) seen.push(h.plane);
    });
    expect(seen.slice(0, 3)).toEqual([1, 2, 0]);
  });

  it('se para encima de la caja y con abajo entra en ella', () => {
    const s = quiet();
    const h = s.heroes.get('h')!;
    const wall = s.planes[0]!;
    const top = wall.ledges.find((l) => l.face === 1)!;
    // Cae desde arriba sobre la tapa del frente.
    Object.assign(h, { plane: 0, x: (top.x1 + top.x2) / 2, y: top.y1 - 100, vy: 0 });
    run(s, 1);
    expect(h.plane).toBe(0);
    expect(h.ground).toBe(true);
    expect(wall.ledges[h.ledge]!.face).toBe(1);
    onInput(s, 'h', 'down', true);
    run(s, 0.5);
    expect(h.plane).toBe(1);
    run(s, 1);
    expect(h.plane).toBe(1);
    expect(h.ground).toBe(true);
  });

  it('saltando desde el frente sale por arriba y cae parado sobre la caja', () => {
    // Una caja baja: el frente mide menos que el salto, así que sale por arriba.
    const s = quiet(buildPlanes(null, [{ name: 'Frente', corners: rect(0.42, 0.85, 0.57, 0.95) }]));
    const h = s.heroes.get('h')!;
    Object.assign(h, { plane: 1, x: s.planes[1]!.w / 2, y: s.planes[1]!.h });
    run(s, 0.1);
    onInput(s, 'h', 'b', true);
    run(s, 1.5);
    expect(h.plane).toBe(0);
    expect(h.ground).toBe(true);
    expect(s.planes[0]!.ledges[h.ledge]?.face).toBe(1);
  });
});

describe('TRAZO: combate y oleadas', () => {
  const foeNextTo = (s: TrazoState, kind: Foe['kind'] = 'sombra', gap = 50): Foe => {
    const h = s.heroes.get('h')!;
    s.queue = [kind];
    s.phase = 'wave';
    s.nextSpawnAt = 0;
    tick(s, DT);
    const f = [...s.foes.values()].at(-1)!;
    Object.assign(f, { plane: h.plane, x: h.x + gap, y: h.y, readyAt: 0, face: -1 });
    return f;
  };

  it('qué trae cada oleada', () => {
    expect(waveFoes(1)).toEqual(['sombra', 'sombra', 'sombra']);
    expect(waveFoes(3).filter((k) => k === 'bruto')).toHaveLength(1);
    expect(waveFoes(3).filter((k) => k === 'arquera').length).toBeGreaterThan(0);
    expect(waveFoes(9).filter((k) => k === 'bruto')).toHaveLength(2);
    expect(waveFoes(10)).toHaveLength(21);
  });

  it('la espada tumba a una sombra de un golpe y suma 100', () => {
    const s = quiet(buildPlanes(null, []));
    const f = foeNextTo(s);
    onInput(s, 'h', 'a', true);
    run(s, 0.3);
    expect(s.foes.has(f.id)).toBe(false);
    expect(standings(s)[0]).toMatchObject({ id: 'h', score: 100, kills: 1 });
  });

  it('el bruto aguanta 4 golpes de espada', () => {
    const s = quiet(buildPlanes(null, []));
    const f = foeNextTo(s, 'bruto', 60);
    f.restUntil = 1e9; // que no pegue mientras tanto
    for (let i = 0; i < 3; i++) {
      Object.assign(f, { x: s.heroes.get('h')!.x + 60, vx: 0, windupAt: -1 });
      onInput(s, 'h', 'a', true);
      run(s, 0.75);
      onInput(s, 'h', 'a', false);
    }
    expect(s.foes.has(f.id)).toBe(true);
    Object.assign(f, { x: s.heroes.get('h')!.x + 60, vx: 0 });
    onInput(s, 'h', 'a', true);
    run(s, 0.4);
    expect(s.foes.has(f.id)).toBe(false);
  });

  it('desde la oleada 7 los comunes aguantan 2 golpes; el bruto sigue con 4 (D-098)', () => {
    expect(['sombra', 'arquera', 'saltarina', 'voladora'].map((k) => foeHp(k as Foe['kind'], 6))).toEqual([1, 1, 1, 1]);
    expect(['sombra', 'arquera', 'saltarina', 'voladora'].map((k) => foeHp(k as Foe['kind'], 7))).toEqual([2, 2, 2, 2]);
    expect(foeHp('bruto', 9)).toBe(4);
  });

  it('en la oleada 7 una sombra necesita 2 espadazos', () => {
    const s = quiet(buildPlanes(null, []));
    s.wave = 7;
    const f = foeNextTo(s);
    expect(f).toMatchObject({ hp: 2, maxHp: 2 });
    f.restUntil = 1e9;
    onInput(s, 'h', 'a', true);
    run(s, 0.75);
    onInput(s, 'h', 'a', false);
    expect(s.foes.has(f.id)).toBe(true);
    expect(f.hp).toBe(1);
    Object.assign(f, { x: s.heroes.get('h')!.x + 50, vx: 0, windupAt: -1 });
    onInput(s, 'h', 'a', true);
    run(s, 0.4);
    expect(s.foes.has(f.id)).toBe(false);
  });

  it('una sombra que alcanza al héroe le quita una vida; vuelve a los 3 s y parpadea', () => {
    const s = quiet(buildPlanes(null, []));
    foeNextTo(s, 'sombra', 40);
    const h = s.heroes.get('h')!;
    run(s, 1);
    expect(h.alive).toBe(false);
    expect(h.lives).toBe(CONFIG.lives - 1);
    run(s, CONFIG.respawn);
    expect(h.alive).toBe(true);
    expect(h.invulnerableUntil).toBeGreaterThan(s.time);
  });

  it('sin vidas se pierde la partida', () => {
    const s = quiet(buildPlanes(null, []));
    s.heroes.get('h')!.lives = 1;
    foeNextTo(s, 'sombra', 40);
    run(s, 1.2);
    expect(s.phase).toBe('lost');
  });

  it('la flecha del arco tumba a una sombra lejana', () => {
    const s = quiet(buildPlanes(null, []));
    const h = s.heroes.get('h')!;
    h.weapon = 'arco';
    const f = foeNextTo(s, 'sombra', 500);
    f.restUntil = 1e9;
    f.readyAt = 0;
    f.stunUntil = 1e9;
    onInput(s, 'h', 'a', true);
    run(s, 1);
    expect(s.foes.has(f.id)).toBe(false);
  });

  it('recoge el arma del piso y deja la suya', () => {
    const s = quiet(buildPlanes(null, []));
    const h = s.heroes.get('h')!;
    s.drops.push({ id: 99, plane: 0, x: h.x + 10, y: h.y, vy: 0, weapon: 'pistola', born: -1 });
    run(s, 0.1);
    expect(h.weapon).toBe('pistola');
    expect(h.ammo).toBe(ammoOf('pistola'));
    // La espada de base no queda tirada: desaparece.
    expect(s.drops.length).toBe(0);
  });

  it('cambia un arma por otra: la vieja queda tirada y al rato desaparece', () => {
    const s = quiet(buildPlanes(null, []));
    const h = s.heroes.get('h')!;
    h.weapon = 'escopeta';
    h.ammo = 3;
    s.drops.push({ id: 99, plane: 0, x: h.x + 10, y: h.y, vy: 0, weapon: 'pistola', born: -1 });
    run(s, 0.1);
    expect(h.weapon).toBe('pistola');
    expect(s.drops[0]!.weapon).toBe('escopeta');
    s.drops[0]!.x += 400; // lejos, para que no la vuelva a recoger
    run(s, CONFIG.dropLife + 0.5);
    expect(s.drops.length).toBe(0);
  });

  // ─── Armas de fuego (2026-12-14) ───
  const armed = (weapon: (typeof WEAPONS)[number]) => {
    const s = quiet(buildPlanes(null, []));
    const h = s.heroes.get('h')!;
    h.weapon = weapon;
    h.ammo = ammoOf(weapon);
    return { s, h };
  };
  const still = (f: Foe) => Object.assign(f, { restUntil: 1e9, stunUntil: 1e9, readyAt: 0 });
  const collect = (s: TrazoState, seconds: number, each?: () => void) => {
    const out: TrazoEvent[] = [];
    run(s, seconds, () => {
      each?.();
      out.push(...s.events);
    });
    out.push(...s.events);
    return out;
  };

  it('solo quedan la espada y el arco de las de antes, y cada arma de fuego trae balas', () => {
    expect(WEAPONS).toEqual(['espada', 'arco', 'pistola', 'escopeta', 'subfusil', 'bazuca', 'granada']);
    expect(ammoOf('espada')).toBe(-1);
    expect(ammoOf('arco')).toBe(-1);
    for (const w of ['pistola', 'escopeta', 'subfusil', 'bazuca', 'granada'] as const) expect(ammoOf(w)).toBeGreaterThan(0);
    // Lo que sueltan las sombras sale de la lista con sus pesos.
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) seen.add(pickDrop(i / 100));
    expect([...seen].sort()).toEqual(DROP_POOL.map(([w]) => w).sort());
  });

  it('la pistola tumba a una sombra lejana y gasta una bala', () => {
    const { s, h } = armed('pistola');
    const f = still(foeNextTo(s, 'sombra', 600));
    onInput(s, 'h', 'a', true);
    run(s, 0.6);
    expect(s.foes.has(f.id)).toBe(false);
    expect(h.ammo).toBe(ammoOf('pistola') - 1);
  });

  it('la escopeta suelta un abanico de perdigones y patea hacia atrás', () => {
    const { s, h } = armed('escopeta');
    h.face = 1;
    onInput(s, 'h', 'a', true);
    expect(s.arrows).toHaveLength(5);
    const angles = s.arrows.map((a) => Math.atan2(a.vy, a.vx));
    expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(0.2);
    expect(h.vx).toBeLessThan(0);
  });

  it('al vaciarse vuelve a la espada', () => {
    const { s, h } = armed('bazuca');
    const events: TrazoEvent[] = [];
    for (let i = 0; i < ammoOf('bazuca'); i++) {
      onInput(s, 'h', 'a', true);
      events.push(...s.events);
      onInput(s, 'h', 'a', false);
      run(s, 1.3);
    }
    expect(h.weapon).toBe('espada');
    expect(h.ammo).toBe(-1);
    expect(events.some((e) => e.type === 'empty' && e.weapon === 'bazuca')).toBe(true);
  });

  it('el cohete de la bazuca explota y tumba a dos sombras juntas', () => {
    const { s } = armed('bazuca');
    const a = still(foeNextTo(s, 'sombra', 420));
    const b = still(foeNextTo(s, 'sombra', 470));
    onInput(s, 'h', 'a', true);
    const events = collect(s, 1.5);
    expect(events.some((e) => e.type === 'blast')).toBe(true);
    expect(s.foes.has(a.id)).toBe(false);
    expect(s.foes.has(b.id)).toBe(false);
  });

  it('fuego amigo: la granada que explota a los pies mata al que la tiró, y lejos no', () => {
    const { s, h } = armed('granada');
    s.arrows.push({ id: 500, kind: 'granada', weapon: 'granada', plane: 0, x: h.x + 10, y: h.y - 5, vx: 0, vy: 0, foe: false, owner: 'h', born: s.time, lastPlane: -1, lastPlaneUntil: 0 });
    const events = collect(s, 1.4);
    expect(events.some((e) => e.type === 'blast')).toBe(true);
    expect(events.some((e) => e.type === 'heroDown' && e.id === 'h')).toBe(true);
    expect(h.lives).toBe(CONFIG.lives - 1);
    // Una explosión lejos no le hace nada.
    const far = armed('granada');
    far.s.arrows.push({ id: 501, kind: 'granada', weapon: 'granada', plane: 0, x: far.h.x + 400, y: far.h.y - 5, vx: 0, vy: 0, foe: false, owner: 'h', born: far.s.time, lastPlane: -1, lastPlaneUntil: 0 });
    collect(far.s, 1.4);
    expect(far.h.alive).toBe(true);
  });

  it('la granada rebota en el piso y explota sola al cumplir su tiempo', () => {
    const { s } = armed('granada');
    onInput(s, 'h', 'a', true);
    expect(s.arrows[0]!.kind).toBe('granada');
    expect(s.arrows[0]!.vy).toBeLessThan(0);
    let bounced = false;
    const events = collect(s, 1.4, () => {
      const g = s.arrows[0];
      if (g && g.vy < 0 && g.y >= s.planes[0]!.h - 1) bounced = true;
    });
    expect(bounced).toBe(true);
    expect(events.filter((e) => e.type === 'blast')).toHaveLength(1);
    expect(s.arrows).toHaveLength(0);
  });

  it('el subfusil dispara mientras se mantiene A y las balas no salen todas iguales', () => {
    const { s, h } = armed('subfusil');
    onInput(s, 'h', 'a', true);
    const angles: number[] = [];
    const known = new Set<number>();
    run(s, 0.8, () => {
      for (const a of s.arrows) {
        if (known.has(a.id)) continue;
        known.add(a.id);
        angles.push(Math.atan2(a.vy, Math.abs(a.vx)));
      }
    });
    expect(angles.length).toBeGreaterThan(6);
    expect(new Set(angles.map((x) => x.toFixed(3))).size).toBeGreaterThan(5);
    expect(h.ammo).toBeLessThan(ammoOf('subfusil') - 6);
  });

  it('arriba apunta, pero el brazo llega tarde y se pasa (raro de manejar a propósito)', () => {
    const { s, h } = armed('pistola');
    h.aimPhase = 0;
    onInput(s, 'h', 'up', true);
    run(s, 0.05);
    // Recién apretado todavía no llegó.
    expect(h.aimBase).toBeGreaterThan(AIM.up * 0.5);
    let peak = 0;
    run(s, 0.6, () => {
      peak = Math.min(peak, h.aimBase);
    });
    // Se pasa de largo y vuelve.
    expect(peak).toBeLessThan(AIM.up - 0.05);
    run(s, 1.5);
    expect(h.aimBase).toBeCloseTo(AIM.up, 1);
    // Arriba ya no salta.
    expect(h.ground).toBe(true);
    // Soltando vuelve al frente.
    onInput(s, 'h', 'up', false);
    run(s, 2);
    expect(Math.abs(h.aimBase)).toBeLessThan(0.05);
  });

  it('con arma de fuego, abajo apunta y abajo + saltar baja de la plataforma', () => {
    const { s, h } = armed('pistola');
    const plane = s.planes[0]!;
    const li = plane.ledges.findIndex((l) => !l.solid);
    const l = plane.ledges[li]!;
    Object.assign(h, { x: (l.x1 + l.x2) / 2, y: l.y1, ground: true, ledge: li, vy: 0 });
    onInput(s, 'h', 'down', true);
    run(s, 0.3);
    expect(h.ledge).toBe(li);
    onInput(s, 'h', 'b', true);
    run(s, 0.4);
    expect(h.y).toBeGreaterThan(l.y1 + 20);
  });

  it('las torres paran las balas y el cohete explota contra ellas', () => {
    const planes = buildPlanes(null, [], 'torres');
    const wall = planes[0]!;
    const tower = wall.blocks[0]!;
    for (const weapon of ['pistola', 'bazuca'] as const) {
      const s = quiet(planes);
      const h = s.heroes.get('h')!;
      h.weapon = weapon;
      h.ammo = ammoOf(weapon);
      Object.assign(h, { x: tower.x1 - 120, y: wall.h, face: 1, aimPhase: 0 });
      onInput(s, 'h', 'a', true);
      const events = collect(s, 0.5);
      expect(s.arrows.filter((a) => a.x > tower.x2)).toHaveLength(0);
      if (weapon === 'bazuca') expect(events.some((e) => e.type === 'blast')).toBe(true);
    }
  });

  it('el brazo se balancea solo y el retroceso lo levanta', () => {
    const { s, h } = armed('pistola');
    const a0 = aimOf(s, h);
    run(s, 0.4);
    expect(aimOf(s, h)).not.toBeCloseTo(a0, 3);
    const before = aimOf(s, h);
    onInput(s, 'h', 'a', true);
    expect(aimOf(s, h)).toBeLessThan(before - 0.08);
    // Con la espada no se apunta.
    h.weapon = 'espada';
    expect(aimOf(s, h)).toBe(0);
  });

  it('presentación → oleada 1; al acabar con todos, respiro y oleada 2', () => {
    const s = createState(buildPlanes(null, []), [{ id: 'h', name: 'Ana' }], 3);
    run(s, CONFIG.introSeconds + 0.1);
    expect(s.phase).toBe('wave');
    expect(s.wave).toBe(1);
    // Tumbar a todas a medida que salen (el héroe es invencible para la prueba).
    const h = s.heroes.get('h')!;
    run(s, 4, () => {
      h.invulnerableUntil = Infinity;
      for (const f of s.foes.values()) f.hp = 0;
      for (const f of [...s.foes.values()]) if (f.hp <= 0) s.foes.delete(f.id);
    });
    expect(s.phase).toBe('rest');
    run(s, 4.1);
    expect(s.wave).toBe(2);
  });

  it('es determinista: misma semilla y mismas intenciones, mismo resultado', () => {
    const play = () => {
      const s = createState(box(), [{ id: 'h', name: 'Ana' }, { id: 'k', name: 'Leo' }], 11);
      let t = 0;
      run(s, 20, () => {
        t++;
        if (t % 50 === 0) onInput(s, 'h', 'a', true);
        if (t % 50 === 5) onInput(s, 'h', 'a', false);
        if (t === 10) onInput(s, 'k', 'right', true);
        if (t % 90 === 0) onInput(s, 'k', 'b', true);
        if (t % 90 === 20) onInput(s, 'k', 'b', false);
      });
      return JSON.stringify({
        heroes: [...s.heroes.values()].map((h) => [h.plane, h.x.toFixed(3), h.y.toFixed(3), h.lives, h.score]),
        foes: [...s.foes.values()].map((f) => [f.kind, f.plane, f.x.toFixed(3)]),
        wave: s.wave,
      });
    };
    expect(play()).toBe(play());
  });
});

describe('TRAZO: caja apoyada en el piso (más abajo que la pared)', () => {
  it('de la pared entra al frente, pasa al costado y vuelve a la pared por el otro lado', () => {
    const planes = buildPlanes(rect(0, 0, 1, 0.86), [
      { name: 'Frente', corners: rect(0.4, 0.56, 0.55, 0.97) },
      { name: 'Costado', corners: [{ x: 0.55, y: 0.56 }, { x: 0.63, y: 0.5 }, { x: 0.63, y: 0.9 }, { x: 0.55, y: 0.97 }] },
    ]);
    const s = quiet(planes);
    const h = s.heroes.get('h')!;
    onInput(s, 'h', 'right', true);
    const seen: number[] = [];
    run(s, 8, () => {
      if (seen[seen.length - 1] !== h.plane) seen.push(h.plane);
    });
    expect(seen.slice(0, 4)).toEqual([0, 1, 2, 0]);
    expect(h.ground).toBe(true);
  });
});

describe('TRAZO: movilidad como Stick Fight', () => {
  /** Héroe solo en la pared sin cajas, parado en el piso. */
  function alone(): { s: TrazoState; h: ReturnType<TrazoState['heroes']['get']> & object } {
    const s = quiet(buildPlanes(null, []));
    run(s, 0.3);
    return { s, h: s.heroes.get('h')! };
  }

  it('sale casi a toda velocidad de una vez', () => {
    const { s, h } = alone();
    onInput(s, 'h', 'right', true);
    run(s, 0.15);
    expect(h.vx).toBeGreaterThanOrEqual(CONFIG.walk * 0.95);
  });

  it('al soltar resbala un poco y en el aire sigue volando', () => {
    const { s, h } = alone();
    onInput(s, 'h', 'right', true);
    run(s, 0.5);
    onInput(s, 'h', 'right', false);
    run(s, 1 / 60);
    expect(h.vx).toBeGreaterThan(300);
    run(s, 0.4);
    expect(h.vx).toBe(0);
    // En el aire: suelta y casi no frena.
    onInput(s, 'h', 'right', true);
    run(s, 0.5);
    onInput(s, 'h', 'b', true);
    run(s, 1 / 60);
    onInput(s, 'h', 'right', false);
    run(s, 0.3);
    expect(h.ground).toBe(false);
    expect(h.vx).toBeGreaterThan(CONFIG.walk * 0.7);
  });

  it('pegado a la pared resbala despacio y salta de ella hacia el otro lado (trepa saltando)', () => {
    const { s, h } = alone();
    h.x = 40;
    onInput(s, 'h', 'left', true);
    onInput(s, 'h', 'b', true);
    run(s, 0.5);
    expect(h.x).toBe(0);
    expect(h.wall).toBe(-1);
    expect(h.vy).toBeLessThanOrEqual(CONFIG.wallSlide);
    const y0 = h.y;
    onInput(s, 'h', 'b', false);
    onInput(s, 'h', 'b', true);
    expect(h.vy).toBe(-CONFIG.wallJump);
    expect(h.vx).toBeGreaterThan(0);
    expect(h.face).toBe(1);
    run(s, 0.15);
    expect(h.y).toBeLessThan(y0);
  });

  it('cada golpe lanza hacia adelante y en el aire sostiene dos veces por salto', () => {
    const { s, h } = alone();
    onInput(s, 'h', 'a', true);
    expect(h.vx).toBe(CONFIG.lunge);
    onInput(s, 'h', 'a', false);
    h.x = s.planes[0]!.w * 0.5; // sin repisas al alcance encima
    onInput(s, 'h', 'b', true);
    run(s, 0.4);
    const hops: number[] = [];
    for (let i = 0; i < 3; i++) {
      run(s, 0.35);
      h.vy = 200; // cayendo
      onInput(s, 'h', 'a', false);
      onInput(s, 'h', 'a', true);
      hops.push(h.vy);
    }
    expect(hops[0]).toBe(-CONFIG.airHop);
    expect(hops[1]).toBe(-CONFIG.airHop);
    expect(hops[2]).toBe(200);
  });
});

describe('TRAZO: mapa "Torres" (muros para trepar)', () => {
  const towers = () => {
    const s = quiet(buildPlanes(null, [], 'torres'));
    run(s, 0.3);
    return { s, h: s.heroes.get('h')!, wall: s.planes[0]! };
  };
  /** Mantiene apretada una tecla un instante (soltar y apretar). */
  const tap = (s: TrazoState, input: 'b' | 'a') => {
    onInput(s, 'h', input, false);
    onInput(s, 'h', input, true);
  };

  it('tiene dos torres y todo lo que se pisa queda al alcance de un salto desde algo más bajo', () => {
    const { wall } = towers();
    expect(wall.blocks).toHaveLength(2);
    const heights = [0, ...wall.ledges.map((l) => wall.h - l.y1)].sort((a, b) => a - b);
    for (let i = 1; i < heights.length; i++) expect(heights[i]! - heights[i - 1]!).toBeLessThanOrEqual(200);
    // Mapa de siempre: también alcanzable (antes las repisas quedaban a 300 y 500 sobre el piso).
    const old = buildPlanes(null, [])[0]!;
    const oldH = [0, ...old.ledges.map((l) => old.h - l.y1)].sort((a, b) => a - b);
    for (let i = 1; i < oldH.length; i++) expect(oldH[i]! - oldH[i - 1]!).toBeLessThanOrEqual(200);
  });

  it('una torre no se atraviesa caminando', () => {
    const { s, h, wall } = towers();
    const t = wall.blocks[0]!;
    h.x = t.x1 - 80;
    onInput(s, 'h', 'right', true);
    run(s, 1.5);
    expect(h.x).toBeCloseTo(t.x1 - BODY_HALF, 3);
    expect(h.ground).toBe(true);
  });

  it('se trepa una torre saltando de la pared hacia afuera y volviendo, y arriba no se cae con abajo', () => {
    const { s, h, wall } = towers();
    const t = wall.blocks[0]!;
    h.x = t.x1 - 60;
    onInput(s, 'h', 'right', true);
    tap(s, 'b');
    let wallJumps = 0;
    run(s, 6, () => {
      if (h.ground && h.y <= t.top + 0.5) return;
      // Ya por encima del techo: suelta la derecha y frena con la izquierda, para caer arriba.
      if (h.y < t.top - 10 && h.x > t.x1 + 30 && h.held.has('right')) {
        onInput(s, 'h', 'right', false);
        onInput(s, 'h', 'left', true);
      }
      if (h.held.has('left') && h.vx <= 0) onInput(s, 'h', 'left', false);
      if (h.wall === 1 && h.vy > -100) {
        tap(s, 'b');
        wallJumps++;
      }
    });
    expect(wallJumps).toBeGreaterThanOrEqual(1);
    expect(h.ground).toBe(true);
    expect(h.y).toBeCloseTo(t.top, 3);
    onInput(s, 'h', 'down', true);
    run(s, 0.5);
    expect(h.y).toBeCloseTo(t.top, 3);
  });

  it('las sombras también trepan la torre para alcanzar al héroe', () => {
    const { s, h, wall } = towers();
    const t = wall.blocks[0]!;
    Object.assign(h, { x: (t.x1 + t.x2) / 2, y: t.top, ground: true, ledge: wall.ledges.findIndex((l) => l.solid) });
    s.queue = ['sombra'];
    s.phase = 'wave';
    s.nextSpawnAt = 0;
    tick(s, DT);
    const f = [...s.foes.values()].at(-1)!;
    Object.assign(f, { plane: 0, x: t.x1 - 120, y: wall.h, readyAt: 0, nextJumpAt: 0 });
    h.invulnerableUntil = 1e9;
    let best = Infinity;
    run(s, 10, () => {
      best = Math.min(best, f.y);
    });
    expect(best).toBeLessThanOrEqual(t.top + 1);
  });
});

describe('TRAZO: aparecer en el mapa "Torres"', () => {
  it('con 4 héroes, ninguno aparece dentro de una torre (los que caen en una, arriba)', () => {
    const s = createState(buildPlanes(null, [], 'torres'), ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id })), 3);
    s.phase = 'rest';
    s.phaseAt = 1e9;
    run(s, 0.5);
    const wall = s.planes[0]!;
    for (const h of s.heroes.values()) {
      expect(h.ground).toBe(true);
      const inside = wall.blocks.some((k) => h.x > k.x1 - BODY_HALF + 0.5 && h.x < k.x2 + BODY_HALF - 0.5 && h.y > k.top + 1);
      expect(inside).toBe(false);
    }
    expect([...s.heroes.values()].filter((h) => wall.blocks.some((k) => Math.abs(h.y - k.top) < 0.5))).toHaveLength(2);
  });
});

describe('TRAZO: biomas, sombras nuevas y obstáculos', () => {
  /** Héroe solo en la pared vacía, en plena oleada pero sin enemigos en camino. */
  const field = (wave: number): TrazoState => {
    const s = createState(buildPlanes(null, []), [{ id: 'h', name: 'Ana' }], 5);
    s.phase = 'wave';
    s.wave = wave;
    s.queue = [];
    s.nextSpawnAt = Infinity;
    // Un enemigo lejos para que la oleada no termine.
    s.queue = ['sombra'];
    return s;
  };
  const spawn = (s: TrazoState, kind: Foe['kind']): Foe => {
    s.queue = [kind];
    s.nextSpawnAt = 0;
    tick(s, DT);
    s.nextSpawnAt = Infinity;
    const f = [...s.foes.values()].at(-1)!;
    f.readyAt = 0;
    return f;
  };
  const obstacle = (s: TrazoState, kind: Obstacle['kind'], x: number): Obstacle => {
    const plane = s.planes[0]!;
    const spec = OBSTACLE[kind];
    const o: Obstacle = { id: 999, kind, plane: 0, x, y: 0, vx: 0, vy: 0, r: spec.r, born: s.time, activeAt: s.time + spec.warn, endAt: Infinity };
    if (kind === 'escombro') o.y = -spec.r;
    if (kind === 'tronco') {
      o.y = plane.h - spec.r;
      o.vx = OBSTACLE.tronco.speed;
    }
    if (kind === 'llama') {
      o.y = plane.h;
      o.endAt = o.activeAt + OBSTACLE.llama.burn;
    }
    s.obstacles.push(o);
    return o;
  };

  it('el bioma cambia por tramo de oleadas y cada uno trae su obstáculo', () => {
    expect([1, 3, 4, 6, 7, 10].map(biomeOf)).toEqual(['ciudad', 'ciudad', 'bosque', 'bosque', 'fundicion', 'fundicion']);
    expect(OBSTACLE_OF).toEqual({ ciudad: 'escombro', bosque: 'tronco', fundicion: 'llama' });
  });

  it('saltarinas desde la oleada 4 y voladoras desde la 7, sin cambiar cuántas sombras trae cada oleada', () => {
    const count = (n: number, k: Foe['kind']) => waveFoes(n).filter((x) => x === k).length;
    expect(count(3, 'saltarina')).toBe(0);
    expect(count(4, 'saltarina')).toBeGreaterThan(0);
    expect(count(6, 'voladora')).toBe(0);
    expect(count(7, 'voladora')).toBeGreaterThan(0);
    for (let n = 1; n <= 10; n++) expect(waveFoes(n)).toHaveLength(3 + 2 * (n - 1));
    // La primera de cada oleada es siempre una sombra común.
    for (let n = 1; n <= 10; n++) expect(waveFoes(n)[0]).toBe('sombra');
  });

  it('la saltarina se agacha, salta encima del héroe y le quita una vida', () => {
    const s = field(4);
    const h = s.heroes.get('h')!;
    const f = spawn(s, 'saltarina');
    Object.assign(f, { plane: 0, x: h.x + 260, y: h.y, ground: true });
    let leapt = false;
    run(s, 2, () => {
      if (f.leaping) leapt = true;
    });
    expect(leapt).toBe(true);
    expect(h.lives).toBe(CONFIG.lives - 1);
  });

  it('la voladora no cae: flota arriba del héroe y después se lanza en picada', () => {
    const s = field(7);
    const h = s.heroes.get('h')!;
    const f = spawn(s, 'voladora');
    expect(f.plane).toBe(0);
    expect(f.y).toBeLessThan(s.planes[0]!.h * 0.5);
    h.invulnerableUntil = 1.2; // que no le pegue enseguida
    run(s, 1);
    // Sigue en el aire, por encima del héroe.
    expect(f.y).toBeLessThan(h.y - 120);
    let dove = false;
    run(s, 4, () => {
      if (s.time < f.diveUntil) dove = true;
    });
    expect(dove).toBe(true);
    expect(h.lives).toBeLessThan(CONFIG.lives);
  });

  it('a la voladora se la baja con un disparo hacia arriba', () => {
    const s = field(7);
    const h = s.heroes.get('h')!;
    h.weapon = 'pistola';
    h.ammo = 14;
    const f = spawn(s, 'voladora');
    f.restUntil = 1e9; // que no baje
    Object.assign(f, { x: h.x + 300, y: h.y - 240 });
    h.face = 1;
    onInput(s, 'h', 'up', true);
    run(s, 0.6, () => Object.assign(f, { x: h.x + 300, y: h.y - 240, vx: 0, vy: 0 }));
    for (let i = 0; i < 8 && s.foes.has(f.id); i++) {
      onInput(s, 'h', 'a', true);
      run(s, 0.05, () => Object.assign(f, { x: h.x + 300, y: h.y - 240, vx: 0, vy: 0 }));
      onInput(s, 'h', 'a', false);
      run(s, 0.35, () => s.foes.has(f.id) && Object.assign(f, { x: h.x + 300, y: h.y - 240, vx: 0, vy: 0 }));
    }
    expect(s.foes.has(f.id)).toBe(false);
  });

  it('los obstáculos salen durante la oleada, cerca de un héroe, y avisan antes', () => {
    const s = createState(buildPlanes(null, []), [{ id: 'h', name: 'Ana' }], 9);
    run(s, CONFIG.introSeconds + 0.1);
    expect(s.obstacles).toHaveLength(0);
    const h = s.heroes.get('h')!;
    run(s, OBSTACLE.first, () => {
      h.invulnerableUntil = Infinity;
      for (const f of s.foes.values()) f.restUntil = Infinity;
    });
    expect(s.obstacles).toHaveLength(1);
    const o = s.obstacles[0]!;
    expect(o.kind).toBe('escombro');
    expect(Math.abs(o.x - h.x)).toBeLessThan(120);
    expect(o.activeAt - s.time).toBeGreaterThan(0.5);
  });

  it('el escombro que cae encima quita una vida; al lado no, y debajo de una repisa tampoco', () => {
    const s = field(1);
    const h = s.heroes.get('h')!;
    h.x = 520; // entre repisas, a cielo abierto
    obstacle(s, 'escombro', h.x + 4);
    run(s, OBSTACLE.escombro.warn + 1.2);
    expect(h.lives).toBe(CONFIG.lives - 1);
    const t = field(1);
    const k = t.heroes.get('h')!;
    obstacle(t, 'escombro', k.x + 120);
    const crash: TrazoEvent[] = [];
    run(t, OBSTACLE.escombro.warn + 1.2, () => crash.push(...t.events.filter((e) => e.type === 'crash')));
    expect(k.lives).toBe(CONFIG.lives);
    expect(crash).toHaveLength(1);
    expect(t.obstacles).toHaveLength(0);
    // La repisa de la izquierda (147–443, a 660) lo tapa.
    const u = field(1);
    const m = u.heroes.get('h')!;
    m.x = 300;
    obstacle(u, 'escombro', m.x);
    run(u, OBSTACLE.escombro.warn + 1.2);
    expect(m.lives).toBe(CONFIG.lives);
  });

  it('el tronco rueda por el piso: atropella al que está parado y no al que lo salta', () => {
    const s = field(4);
    const h = s.heroes.get('h')!;
    obstacle(s, 'tronco', 30);
    run(s, OBSTACLE.tronco.warn + (h.x - 30) / OBSTACLE.tronco.speed + 0.3);
    expect(h.lives).toBe(CONFIG.lives - 1);
    // Saltando justo antes de que llegue, pasa por debajo.
    const t = field(4);
    const k = t.heroes.get('h')!;
    const o = obstacle(t, 'tronco', 30);
    let jumped = false;
    run(t, OBSTACLE.tronco.warn + (k.x - 30) / OBSTACLE.tronco.speed + 0.6, () => {
      if (!jumped && t.time > o.activeAt && k.x - o.x < 150) {
        onInput(t, 'h', 'b', true);
        jumped = true;
      }
    });
    expect(k.lives).toBe(CONFIG.lives);
  });

  it('con torres, el tronco sale pegado a la torre del lado del héroe (no se estrella antes de llegar)', () => {
    const s = createState(buildPlanes(null, [], 'torres'), [{ id: 'h', name: 'Ana' }], 4);
    Object.assign(s, { phase: 'wave', wave: 5, queue: ['sombra'], nextSpawnAt: Infinity, nextObstacleAt: 0 });
    const wall = s.planes[0]!;
    const h = s.heroes.get('h')!;
    h.x = wall.w / 2;
    tick(s, DT);
    const o = s.obstacles[0]!;
    expect(o.kind).toBe('tronco');
    const [a, b] = [...wall.blocks].sort((p, q) => p.x1 - q.x1);
    expect(o.x).toBeGreaterThan(a!.x2);
    expect(o.x).toBeLessThan(b!.x1);
    run(s, 3);
    expect(h.lives).toBe(CONFIG.lives - 1);
  });

  it('el fuego quema solo cuando sale, no mientras avisa', () => {
    const s = field(7);
    const h = s.heroes.get('h')!;
    obstacle(s, 'llama', h.x);
    run(s, OBSTACLE.llama.warn - 0.15);
    expect(h.lives).toBe(CONFIG.lives);
    run(s, 0.4);
    expect(h.lives).toBe(CONFIG.lives - 1);
    run(s, OBSTACLE.llama.burn + 0.5);
    expect(s.obstacles).toHaveLength(0);
  });
});

describe('TRAZO: modo VS (todos contra todos, por rondas)', () => {
  const duel = (seed = 3): TrazoState => {
    const s = createState(buildPlanes(null, []), [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Beto' }], seed, 'vs');
    run(s, CONFIG.introSeconds + 0.05);
    return s;
  };
  /** Pone a b justo delante de a (a mira hacia b), sin la protección del comienzo. */
  const faceOff = (s: TrazoState, gap = 50) => {
    const a = s.heroes.get('a')!;
    const b = s.heroes.get('b')!;
    Object.assign(b, { x: a.x + gap, y: a.y, plane: 0, vx: 0, vy: 0 });
    a.face = 1;
    a.invulnerableUntil = 0;
    b.invulnerableUntil = 0;
    return { a, b };
  };

  it('con uno solo no hay VS; con dos empieza la ronda 1 sin sombras, lejos uno del otro', () => {
    expect(createState(buildPlanes(null, []), [{ id: 'a', name: 'Ana' }], 1, 'vs').mode).toBe('coop');
    const s = duel();
    expect(s.mode).toBe('vs');
    expect(s.phase).toBe('wave');
    expect(s.wave).toBe(1);
    const [a, b] = [...s.heroes.values()];
    expect(Math.abs(a!.x - b!.x)).toBeGreaterThan(s.planes[0]!.w * 0.6);
    run(s, 5);
    expect(s.foes.size).toBe(0);
  });

  it('la espada tumba al otro jugador, suma para quien pegó y la ronda la gana el último en pie', () => {
    const s = duel();
    const { a, b } = faceOff(s);
    onInput(s, 'a', 'a', true);
    const rounds: TrazoEvent[] = [];
    run(s, 0.3, () => rounds.push(...s.events.filter((e) => e.type === 'round')));
    expect(b.alive).toBe(false);
    expect(a.kills).toBe(1);
    expect(a.score).toBe(VS.killPoints);
    expect(s.phase).toBe('rest');
    expect(s.wins.get('a')).toBe(1);
    expect(rounds).toHaveLength(1);
  });

  it('al empezar la ronda nadie recibe golpes un instante', () => {
    const s = duel();
    const { b } = faceOff(s);
    b.invulnerableUntil = s.time + VS.safe;
    onInput(s, 'a', 'a', true);
    run(s, 0.3);
    expect(b.alive).toBe(true);
  });

  it('la bala de un jugador le pega al otro y nunca al que disparó', () => {
    const s = duel();
    const { a, b } = faceOff(s, 400);
    a.weapon = 'pistola';
    a.ammo = 14;
    for (let i = 0; i < 6 && b.alive; i++) {
      onInput(s, 'a', 'a', true);
      run(s, 0.05);
      onInput(s, 'a', 'a', false);
      run(s, 0.4, () => {
        if (b.alive) Object.assign(b, { x: a.x + 400, y: a.y, vx: 0 });
      });
    }
    expect(b.alive).toBe(false);
    expect(a.alive).toBe(true);
    expect(a.kills).toBe(1);
  });

  it('la ronda siguiente: todos vuelven con una vida y la espada, y cambia el lugar', () => {
    const s = duel();
    const { a, b } = faceOff(s);
    a.weapon = 'escopeta';
    onInput(s, 'a', 'a', true);
    run(s, 0.3);
    onInput(s, 'a', 'a', false);
    expect(s.phase).toBe('rest');
    run(s, VS.rest + 0.05);
    expect(s.phase).toBe('wave');
    expect(s.wave).toBe(2);
    expect(b.alive).toBe(true);
    expect(a.weapon).toBe('espada');
    expect(biomeFor('vs', 1)).toBe('ciudad');
    expect(biomeFor('vs', 2)).toBe('bosque');
    expect(biomeFor('vs', 4)).toBe('ciudad');
  });

  it('si caen los dos a la vez es empate; al llegar a 3 rondas se gana la partida', () => {
    const s = duel();
    const { a, b } = faceOff(s);
    // Una granada a los pies de los dos: fuego amigo para ambos.
    a.weapon = 'granada';
    a.ammo = 4;
    a.face = 1;
    s.arrows.push({ id: 99, kind: 'granada', weapon: 'granada', plane: 0, x: a.x + 25, y: a.y - 4, vx: 0, vy: 0, foe: false, owner: 'a', born: s.time - 1.2, lastPlane: -1, lastPlaneUntil: 0 });
    run(s, 0.1);
    expect(a.alive || b.alive).toBe(false);
    expect(s.roundWinner).toBe('');
    expect(s.wins.get('a')).toBe(0);
    // Tres rondas para Ana.
    for (let r = 0; r < 3; r++) {
      run(s, VS.rest + 0.05);
      const p = faceOff(s);
      onInput(s, 'a', 'a', true);
      run(s, 0.3);
      onInput(s, 'a', 'a', false);
      expect(p.b.alive).toBe(false);
    }
    expect(s.phase).toBe('won');
    expect(s.winner).toBe('a');
  });

  it('las armas caen del cielo y se pueden recoger', () => {
    const s = duel();
    run(s, VS.firstDrop + 0.1);
    expect(s.drops.length).toBe(1);
    expect(s.drops[0]!.y).toBeLessThan(100);
    run(s, 2);
    expect(s.drops[0]!.vy).toBe(0); // ya está en el piso o en una repisa
  });
});

describe('TRAZO: lo pintado se rompe (D-076)', () => {
  const wallOnly = () => buildPlanes(null, [], 'repisas');

  it('una explosión abre un hueco en la repisa pintada y avisa los pedazos', () => {
    const s = quiet(wallOnly());
    const wall = s.planes[0]!;
    const l = wall.ledges.find((k) => k.painted)!;
    const mid = (l.x1 + l.x2) / 2;
    const before = wall.ledges.length;
    s.events = [];
    breakLedges(s, 0, mid, l.y1, 30);
    expect(wall.ledges.length).toBe(before + 1);
    const pieces = wall.ledges.filter((k) => k.y1 === l.y1 && k.painted);
    expect(pieces.some((k) => k.x2 <= mid - 30 + 0.01)).toBe(true);
    expect(pieces.some((k) => k.x1 >= mid + 30 - 0.01)).toBe(true);
    expect(s.events.some((e) => e.type === 'break')).toBe(true);
  });

  it('si queda un pedazo muy corto, se cae entero; lejos de la explosión no pasa nada', () => {
    const s = quiet(wallOnly());
    const wall = s.planes[0]!;
    const l = wall.ledges.find((k) => k.painted)!;
    const before = wall.ledges.length;
    breakLedges(s, 0, l.x1 + 10, l.y1, (l.x2 - l.x1) / 2 + 20 - BREAK.minPiece / 2);
    breakLedges(s, 0, l.x1, l.y1 - 500, 30);
    expect(wall.ledges.length).toBeLessThanOrEqual(before);
    expect(wall.ledges.every((k) => k.x2 - k.x1 >= BREAK.minPiece || !k.painted)).toBe(true);
  });

  it('lo real del montaje no se rompe', () => {
    const planes = buildPlanes(null, [], 'repisas', [{ role: 'plataforma', points: rect(0.3, 0.5, 0.6, 0.53) }]);
    const s = quiet(planes);
    const real = s.planes[0]!.ledges.find((k) => !k.painted && !k.solid)!;
    const copy = { ...real };
    breakLedges(s, 0, (real.x1 + real.x2) / 2, real.y1, 60);
    expect(s.planes[0]!.ledges).toContainEqual(copy);
  });

  it('el que está parado encima cae por el hueco, y la oleada siguiente arma todo de nuevo', () => {
    const s = quiet(wallOnly());
    const wall = s.planes[0]!;
    const l = wall.ledges.find((k) => k.painted)!;
    const h = s.heroes.get('h')!;
    h.plane = 0;
    h.x = (l.x1 + l.x2) / 2;
    h.y = l.y1 - 1;
    h.vy = 0;
    run(s, 0.3);
    expect(h.y).toBeCloseTo(l.y1, 0);
    const before = wall.ledges.length;
    breakLedges(s, 0, h.x, l.y1, 40);
    run(s, 0.5);
    expect(h.y).toBeGreaterThan(l.y1 + 50);
    rebuildLedges(s);
    expect(s.planes[0]!.ledges.length).toBe(before);
  });
});

describe('TRAZO: el stickman aguanta 2 golpes (pedido del dueño, 2026-12-15)', () => {
  beforeEach(() => {
    CONFIG.heroHits = HERO_HITS;
  });
  const foeNextTo = (s: TrazoState, gap: number): Foe => {
    const h = s.heroes.get('h')!;
    s.queue = ['sombra'];
    s.phase = 'wave';
    s.nextSpawnAt = 0;
    tick(s, DT);
    const f = [...s.foes.values()].at(-1)!;
    Object.assign(f, { plane: h.plane, x: h.x + gap, y: h.y, readyAt: 0, face: -1 });
    return f;
  };

  it('son 2 golpes', () => {
    expect(HERO_HITS).toBe(2);
  });

  it('el primer golpe lo deja herido y empujado; el segundo le quita una vida', () => {
    const s = quiet(buildPlanes(null, []));
    const h = s.heroes.get('h')!;
    expect(h.hp).toBe(2);
    const f = foeNextTo(s, 40);
    let hurtAt = -1;
    for (let i = 0; i < 120 && hurtAt < 0; i++) {
      tick(s, DT);
      if (h.hp === 1) hurtAt = s.time;
    }
    expect(hurtAt).toBeGreaterThan(0);
    expect(h.alive).toBe(true);
    expect(h.lives).toBe(CONFIG.lives);
    expect(h.invulnerableUntil).toBeGreaterThan(s.time);
    // Sigue la sombra encima: al pasar el respiro, el segundo golpe lo tumba.
    f.x = h.x + 40;
    for (let i = 0; i < 360 && h.alive; i++) {
      if (s.foes.has(f.id)) f.x = h.x + 40 * Math.sign(f.x - h.x || 1);
      tick(s, DT);
    }
    expect(h.alive).toBe(false);
    expect(h.lives).toBe(CONFIG.lives - 1);
  });

  it('al volver trae los 2 golpes otra vez', () => {
    const s = quiet(buildPlanes(null, []));
    const h = s.heroes.get('h')!;
    h.hp = 1;
    foeNextTo(s, 40);
    run(s, 1);
    expect(h.alive).toBe(false);
    s.foes.clear();
    run(s, CONFIG.respawn + 0.1);
    expect(h.alive).toBe(true);
    expect(h.hp).toBe(2);
  });
});
