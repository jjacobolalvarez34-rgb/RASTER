import { describe, expect, it } from 'vitest';
import { champion, createBracket, nextMatch, reportWinner, roundName, roundsFor, shuffle } from './bracket.ts';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `m${i + 1}`);

/** Juega todo el cuadro haciendo ganar siempre al lado a. */
function playOut(n: number) {
  const b = createBracket(ids(n));
  let guard = 0;
  for (let m = nextMatch(b); m && guard < 100; m = nextMatch(b), guard++) reportWinner(b, m.id, m.a!);
  return b;
}

describe('cuadro de llaves', () => {
  it('con 4 mesas: semifinales y final, sin pases directos', () => {
    const b = createBracket(ids(4));
    expect(b.rounds.map((r) => r.length)).toEqual([2, 1]);
    expect(b.rounds[0]!.every((m) => m.a && m.b && !m.winner)).toBe(true);
  });

  it('con 5 mesas: 3 pasan directo y nunca hay dos pases en la misma llave', () => {
    const b = createBracket(ids(5));
    expect(b.rounds.map((r) => r.length)).toEqual([4, 2, 1]);
    const first = b.rounds[0]!;
    expect(first.filter((m) => m.a && m.b)).toHaveLength(1);
    expect(first.every((m) => m.a)).toBe(true); // ninguna llave queda vacía
    expect(first.filter((m) => m.winner)).toHaveLength(3); // pases directos
  });

  it.each([2, 3, 4, 5, 6, 7, 8, 12])('con %i mesas se juega entero y hay un campeón', (n) => {
    const b = playOut(n);
    expect(champion(b)).toBe('m1');
    // Cada mesa juega o pasa: nadie aparece dos veces en la misma ronda.
    for (const round of b.rounds) {
      const seen = round.flatMap((m) => [m.a, m.b]).filter(Boolean);
      expect(new Set(seen).size).toBe(seen.length);
    }
  });

  it('la próxima llave es de la ronda más temprana', () => {
    const b = createBracket(ids(4));
    expect(nextMatch(b)?.id).toBe('r0m0');
    reportWinner(b, 'r0m0', 'm1');
    expect(nextMatch(b)?.id).toBe('r0m1');
    reportWinner(b, 'r0m1', 'm4');
    expect(nextMatch(b)).toMatchObject({ id: 'r1m0', a: 'm1', b: 'm4' });
  });

  it('no acepta un ganador que no juega esa llave, ni anotar dos veces', () => {
    const b = createBracket(ids(4));
    expect(reportWinner(b, 'r0m0', 'm2')).toBe(false);
    expect(reportWinner(b, 'r0m0', 'm1')).toBe(true);
    expect(reportWinner(b, 'r0m0', 'm3')).toBe(false);
    expect(reportWinner(b, 'nada', 'm1')).toBe(false);
  });

  it('nombres de ronda y largo de cada llave', () => {
    const b = createBracket(ids(8));
    expect(b.rounds.map((_, r) => roundName(r, b.rounds.length))).toEqual(['Cuartos de final', 'Semifinal', 'Final']);
    expect(roundsFor(b.rounds[0]![0]!, b)).toBe(3);
    expect(roundsFor(b.rounds[2]![0]!, b)).toBe(5);
  });

  it('el sorteo no pierde ni repite a nadie y es repetible con la misma semilla', () => {
    let s = 1;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const a = shuffle(ids(6), rand);
    s = 1;
    expect(shuffle(ids(6), rand)).toEqual(a);
    expect([...a].sort()).toEqual(ids(6).sort());
  });

  it('no se arma con menos de 2', () => {
    expect(() => createBracket(['m1'])).toThrow();
  });
});
