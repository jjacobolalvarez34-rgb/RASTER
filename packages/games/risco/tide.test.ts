import { describe, expect, it } from 'vitest';
import { newRun, tickRun, TIDE } from './game.ts';
import { BETA_ROOMS } from './levels.ts';
import { DT, NO_INPUT, TILE } from './physics.ts';

const ticks = (s: number) => Math.ceil(s / DT);

describe('RISCO Subida con marea', () => {
  it('sin la opción no hay marea ni vidas (la subida de siempre)', () => {
    const run = newRun(BETA_ROOMS);
    expect(run.tide).toBeUndefined();
    expect(run.lives).toBeUndefined();
    for (let i = 0; i < ticks(TIDE.delay + TIDE.climb); i++) tickRun(BETA_ROOMS, run, NO_INPUT);
    expect(run.out).toBeUndefined();
  });

  it('la marea espera bajo el piso y después sube', () => {
    const run = newRun(BETA_ROOMS, 0, { tide: true });
    const start = run.tide!;
    expect(start).toBe((BETA_ROOMS[0]!.room.h + 1) * TILE);
    expect(run.lives).toBe(TIDE.lives);
    for (let i = 0; i < ticks(TIDE.delay * 0.5); i++) tickRun(BETA_ROOMS, run, NO_INPUT);
    expect(run.tide).toBe(start);
    const ev: string[] = [];
    for (let i = 0; i < ticks(TIDE.delay * 0.5 + 1); i++) ev.push(...tickRun(BETA_ROOMS, run, NO_INPUT));
    expect(ev).toContain('tide');
    expect(run.tide!).toBeLessThan(start);
  });

  it('quedarse quieto: la marea alcanza, cuesta una vida y vuelve a bajar', () => {
    const run = newRun(BETA_ROOMS, 0, { tide: true });
    const ev: string[] = [];
    for (let i = 0; i < ticks(TIDE.delay + TIDE.climb) && !ev.includes('lifeLost'); i++) ev.push(...tickRun(BETA_ROOMS, run, NO_INPUT));
    expect(ev).toContain('die');
    expect(run.lives).toBe(TIDE.lives - 1);
    expect(run.deaths).toBe(1);
    // Tras reaparecer, la marea vuelve bajo el piso.
    for (let i = 0; i < ticks(1); i++) tickRun(BETA_ROOMS, run, NO_INPUT);
    expect(run.tide).toBe((BETA_ROOMS[0]!.room.h + 1) * TILE);
  });

  it('sin vidas se acaba la subida', () => {
    const run = newRun(BETA_ROOMS, 0, { tide: true });
    const ev: string[] = [];
    for (let i = 0; i < ticks((TIDE.delay + TIDE.climb + 1) * TIDE.lives) && !run.out; i++) ev.push(...tickRun(BETA_ROOMS, run, NO_INPUT));
    expect(run.out).toBe(true);
    expect(run.lives).toBe(0);
    expect(ev.filter((e) => e === 'gameOver')).toHaveLength(1);
    // Ya fuera, el tiempo no corre.
    const t = run.time;
    tickRun(BETA_ROOMS, run, NO_INPUT);
    expect(run.time).toBe(t);
  });
});
