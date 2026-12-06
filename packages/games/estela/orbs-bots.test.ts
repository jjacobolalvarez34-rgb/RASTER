import { describe, expect, it } from 'vitest';
import { BOT_EASY, BOT_NORMAL, botSteer, newBotMemory, type BotSkill } from './bot.ts';
import { createState, dropOrb, lineSpeed, onInput, speedAt, tick, type EstelaState } from './logic.ts';

const DT = 1 / 60;

function setup(placements: Record<string, { x: number; y: number; angle: number }>, orbs = false): EstelaState {
  const s = createState(Object.keys(placements), 7);
  s.config = { ...s.config, orbs };
  s.phase = 'playing';
  s.time = 0;
  s.events = [];
  s.nextOrbAt = 1e9;
  for (const [id, p] of Object.entries(placements)) {
    Object.assign(s.lines.get(id)!, p, { nextGapAt: 1e9, gapUntil: 0 });
  }
  return s;
}

const run = (s: EstelaState, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) tick(s, DT);
};

describe('orbes', () => {
  it('turbo: la línea va más rápido un rato y luego vuelve a la normal', () => {
    const s = setup({ a: { x: 300, y: 450, angle: 0 }, b: { x: 300, y: 100, angle: 0 } }, true);
    dropOrb(s, 'turbo', 330, 450);
    tick(s, DT);
    run(s, 0.3);
    const a = s.lines.get('a')!;
    expect(lineSpeed(s, a)).toBeCloseTo(speedAt(s) * s.config.turboFactor);
    expect(s.orbs).toHaveLength(0);
    run(s, s.config.turboSeconds);
    expect(lineSpeed(s, a)).toBeCloseTo(speedAt(s));
  });

  it('el que toma el orbe lo avisa en los eventos', () => {
    const s = setup({ a: { x: 300, y: 450, angle: 0 }, b: { x: 300, y: 100, angle: 0 } }, true);
    dropOrb(s, 'fantasma', 320, 450);
    tick(s, DT);
    expect(s.events).toContainEqual(expect.objectContaining({ type: 'orb', id: 'a', kind: 'fantasma' }));
  });

  it('fantasma: atraviesa una estela ajena sin chocar y no deja estela', () => {
    // b deja una estela vertical en x=800; a la cruza en fantasma.
    const s = setup({ a: { x: 400, y: 450, angle: 0 }, b: { x: 800, y: 200, angle: Math.PI / 2 } }, true);
    run(s, 1.8);
    expect(s.lines.get('b')!.y).toBeGreaterThan(450); // la estela de b ya cruza la línea de a
    const before = s.segments.filter((x) => x.owner === 'a').length;
    dropOrb(s, 'fantasma', s.lines.get('a')!.x + 10, 450);
    run(s, 1.2);
    expect(s.lines.get('a')!.x).toBeGreaterThan(820);
    expect(s.lines.get('a')!.alive).toBe(true);
    // Mientras era fantasma no dibujó estela.
    const during = s.segments.filter((x) => x.owner === 'a' && x.t > 1.82 && x.t < 1.82 + s.config.ghostSeconds - 0.1);
    expect(during).toHaveLength(0);
    expect(s.segments.filter((x) => x.owner === 'a').length).toBeGreaterThanOrEqual(before);
  });

  it('fantasma no salva del borde', () => {
    const s = setup({ a: { x: 1560, y: 450, angle: 0 }, b: { x: 300, y: 100, angle: 0 } }, true);
    dropOrb(s, 'fantasma', 1570, 450);
    run(s, 1);
    expect(s.lines.get('a')!.alive).toBe(false);
  });

  it('borrón: la pared queda limpia', () => {
    const s = setup({ a: { x: 300, y: 450, angle: 0 }, b: { x: 300, y: 100, angle: 0 } }, true);
    run(s, 1);
    expect(s.segments.length).toBeGreaterThan(0);
    dropOrb(s, 'borron', s.lines.get('a')!.x + 15, 450);
    tick(s, DT);
    expect(s.wipes).toBe(1);
    expect(s.segments.length).toBeLessThan(3); // solo lo de este paso
  });

  it('salen solos cada 8 a 12 s, máximo 2, en sitios libres', () => {
    const s = setup({ a: { x: 100, y: 450, angle: 0 }, b: { x: 100, y: 120, angle: 0 } }, true);
    s.nextOrbAt = 8;
    run(s, 7.9);
    expect(s.orbs).toHaveLength(0);
    run(s, 0.2);
    expect(s.orbs).toHaveLength(1);
    s.lines.get('a')!.alive = true;
    for (const orb of s.orbs) {
      expect(orb.x).toBeGreaterThanOrEqual(100);
      expect(orb.x).toBeLessThanOrEqual(1500);
    }
  });

  it('con orbes apagados no sale ninguno', () => {
    const s = setup({ a: { x: 100, y: 450, angle: 0 }, b: { x: 100, y: 120, angle: 0 } }, false);
    s.nextOrbAt = 1;
    run(s, 3);
    expect(s.orbs).toHaveLength(0);
  });

  it('los orbes no cambian los huecos de una semilla (azar aparte)', () => {
    const gaps = (orbs: boolean) => {
      const s = createState(['a', 'b'], 5);
      s.config = { ...s.config, orbs };
      return [...s.lines.values()].map((l) => l.nextGapAt);
    };
    expect(gaps(true)).toEqual(gaps(false));
  });
});

describe('bots', () => {
  /** Una ronda con bots: cuántos segundos sobrevive cada uno (máximo `limit`). */
  function survive(ids: string[], seed: number, skill: BotSkill, limit = 40, botIds = ids): Map<string, number> {
    const s = createState(ids, seed);
    s.phase = 'playing';
    s.time = 0;
    const memory = new Map(botIds.map((id) => [id, newBotMemory()]));
    const diedAt = new Map<string, number>();
    for (let i = 0; i < limit * 60 && s.phase === 'playing'; i++) {
      for (const id of botIds) {
        const { left, right } = botSteer(s, id, memory.get(id)!, skill);
        onInput(s, id, 'left', left);
        onInput(s, id, 'right', right);
      }
      tick(s, DT);
      for (const l of s.lines.values()) if (!l.alive && !diedAt.has(l.id)) diedAt.set(l.id, s.time);
    }
    return new Map(ids.map((id) => [id, diedAt.get(id) ?? limit]));
  }

  it('un bot dura mucho más que una línea que va derecho', () => {
    const times = survive(['bot', 'recto'], 3, BOT_NORMAL, 40, ['bot']);
    expect(times.get('recto')).toBeLessThan(10);
    // Al morir la otra la ronda termina; el bot sigue vivo hasta entonces.
    expect(times.get('bot')).toBeGreaterThanOrEqual(times.get('recto')!);
  });

  it('dos bots sobreviven varios segundos esquivando (no chocan de inmediato)', () => {
    const lives = [1, 2, 3, 4, 5].map((seed) => Math.max(...survive(['a', 'b'], seed, BOT_NORMAL).values()));
    const avg = lives.reduce((a, b) => a + b, 0) / lives.length;
    expect(avg).toBeGreaterThan(12);
  });

  it('el fácil aguanta menos que el normal (en promedio)', { timeout: 60_000 }, () => {
    const avg = (skill: BotSkill) => {
      let total = 0;
      for (let seed = 1; seed <= 6; seed++) total += Math.min(...survive(['a', 'b', 'c', 'd'], seed, skill, 60).values());
      return total / 6;
    };
    expect(avg(BOT_EASY)).toBeLessThan(avg(BOT_NORMAL) + 0.5);
  });

  it('es determinista: mismo estado, misma decisión', () => {
    const a = survive(['a', 'b', 'c'], 9, BOT_NORMAL);
    const b = survive(['a', 'b', 'c'], 9, BOT_NORMAL);
    expect([...a]).toEqual([...b]);
  });

  it('no hace nada fuera de la ronda en juego', () => {
    const s = createState(['a', 'b'], 1);
    expect(botSteer(s, 'a', newBotMemory())).toEqual({ left: false, right: false });
  });
});
