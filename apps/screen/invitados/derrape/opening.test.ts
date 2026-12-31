import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { MAPS } from '../../../../packages/games/derrape/maps.ts';
import { newRace } from '../../../../packages/games/derrape/race.ts';
import { gridHeight } from '../../../../packages/games/derrape/track.ts';
import { buildTrek, TREKS } from '../../../../packages/games/derrape/trek.ts';
import { photosOf } from './loading.ts';
import { lines, script, shoot, teamAt } from './opening.ts';

describe('la presentación de la etapa', () => {
  // Una por tierra: armarlas todas en una sola prueba se pasaba del minuto en un PC cargado.
  it.each(TREKS.map((t) => [t.id, t] as const))('en %s va en orden, con todas las cámaras sobre el suelo', (_, t) => {
    const r = newRace({ map: t.id, car: 'colibri', level: 'normal', seed: 4, rivals: 7, track: buildTrek(t.id) }), cuts = script(r);
    expect([...new Set(cuts.map((c) => c.scene))]).toEqual(['logo', 'tierra', 'cabina', 'equipos', 'mapa']);
    for (const c of cuts) for (let k = 0; k <= 1; k += 0.125) {
      const v = shoot(r, c, k * c.seconds);
      expect([...v.eye, ...v.look].every(Number.isFinite), `${t.id} ${c.scene} ${c.shot}`).toBe(true);
      expect(v.eye[1] - gridHeight(r.track, v.eye[0], v.eye[2]), `${t.id} ${c.scene} ${c.shot} a ${k}`).toBeGreaterThan(0.4);
    }
    expect(cuts.filter((c) => c.scene === 'equipos')).toHaveLength(8);
    // Se conversa: habla uno, contesta la otra, y la escena espera a que terminen.
    for (const s of ['tierra', 'cabina'] as const) {
      const say = lines(r)[s];
      expect([[0, 1], [0, 1, 0]]).toContainEqual(say.map((l) => l.who));
      expect(cuts.filter((c) => c.scene === s).reduce((n, c) => n + c.seconds, 0)).toBeGreaterThan(say.reduce((n, l) => n + l.clips!.reduce((q, c) => q + c[2], 0), 0));
    }
  }, 60000);
  it('una pista cerrada no se presenta', () => expect(script(newRace({ map: MAPS[0]!.id, car: 'colibri', level: 'normal', seed: 4 }))).toEqual([]));
  it('en las carpas, salen todos, quien juega de último, y nadie se repite', () => {
    for (const n of [1, 2, 3, 8, 20]) {
      const r = { racers: Array(n) } as Parameters<typeof teamAt>[0], who = Array.from({ length: n }, (_, i) => teamAt(r, i));
      expect(who.at(-1)).toBe(0);
      expect(new Set(who).size).toBe(who.length);
      expect(who.every((w) => w < n)).toBe(true);
    }
  });
  it('todas las fotos de la carga existen', () => {
    vi.stubGlobal('location', { href: 'http://x/' });
    for (const m of [...MAPS, ...TREKS]) for (const u of photosOf(m.id)) expect(existsSync(new URL(`../../public/invitados/derrape${new URL(u).pathname}`, import.meta.url)), u).toBe(true);
    vi.unstubAllGlobals();
  });
});
