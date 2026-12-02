import { describe, expect, it } from 'vitest';
import { createState, onInput, speedAt, standings, tick, type EstelaState } from './logic.ts';

const DT = 1 / 60;

/** Ronda ya en juego, con cada línea donde la ponemos y sin huecos (salvo que se pidan). */
function setup(placements: Record<string, { x: number; y: number; angle: number }>): EstelaState {
  const s = createState(Object.keys(placements), 7);
  s.phase = 'playing';
  s.time = 0;
  s.events = [];
  for (const [id, p] of Object.entries(placements)) {
    Object.assign(s.lines.get(id)!, p, { nextGapAt: 1e9, gapUntil: 0 });
  }
  return s;
}

function runUntil(s: EstelaState, done: (s: EstelaState) => boolean, maxSeconds = 20): void {
  for (let i = 0; i < maxSeconds * 60 && !done(s); i++) tick(s, DT);
}

describe('inicio', () => {
  it('empieza con cuenta regresiva de 3 s y luego arranca', () => {
    const s = createState(['a', 'b'], 1);
    expect(s.phase).toBe('countdown');
    runUntil(s, (x) => x.phase === 'playing', 5);
    expect(s.phase).toBe('playing');
  });

  it('las líneas salen cerca de los bordes, apuntando hacia el centro', () => {
    const s = createState(['a', 'b', 'c', 'd'], 3);
    for (const l of s.lines.values()) {
      const toCenter = Math.atan2(450 - l.y, 800 - l.x);
      const diff = Math.abs(Math.atan2(Math.sin(l.angle - toCenter), Math.cos(l.angle - toCenter)));
      expect(diff).toBeLessThan(0.31);
      expect(Math.hypot(l.x - 800, l.y - 450)).toBeGreaterThan(300);
    }
  });
});

describe('choques', () => {
  it('con el borde', () => {
    const s = setup({ a: { x: 1550, y: 450, angle: 0 }, b: { x: 300, y: 300, angle: -Math.PI / 2 + 0.01 } });
    runUntil(s, (x) => !x.lines.get('a')!.alive);
    expect(s.lines.get('a')!.alive).toBe(false);
    expect(s.lines.get('a')!.x).toBeGreaterThan(1590);
  });

  it('con la estela propia al dar la vuelta completa, pero no al girar', () => {
    const s = setup({ a: { x: 800, y: 450, angle: 0 }, b: { x: 100, y: 100, angle: Math.PI / 4 } });
    onInput(s, 'a', 'right', true);
    runUntil(s, (x) => x.time > 1); // media vuelta: no choca consigo misma
    expect(s.lines.get('a')!.alive).toBe(true);
    runUntil(s, (x) => !x.lines.get('a')!.alive, 4);
    expect(s.lines.get('a')!.alive).toBe(false);
  });

  it('con la estela ajena: el que choca pierde y el otro suma', () => {
    // b baja cruzando y=450 antes de que a llegue a x=800.
    const s = setup({ a: { x: 400, y: 450, angle: 0 }, b: { x: 800, y: 200, angle: Math.PI / 2 } });
    runUntil(s, (x) => x.phase === 'roundOver');
    expect(s.lines.get('a')!.alive).toBe(false);
    expect(s.roundWinner).toBe('b');
    expect(s.scores.get('b')).toBe(2); // 1 por el choque de a + 1 por ser la última
    expect(s.scores.get('a')).toBe(0);
  });

  it('por un hueco de la estela se pasa sin chocar', () => {
    const s = setup({ a: { x: 400, y: 450, angle: 0 }, b: { x: 800, y: 200, angle: Math.PI / 2 } });
    s.lines.get('b')!.nextGapAt = 1.36; // el hueco de b cae justo donde cruza a
    runUntil(s, (x) => x.lines.get('a')!.x > 820, 4);
    expect(s.lines.get('a')!.alive).toBe(true);
  });

  it('cabeza contra cabeza: chocan las dos y ninguna suma', () => {
    const s = setup({ a: { x: 700, y: 450, angle: 0 }, b: { x: 900, y: 450, angle: Math.PI } });
    runUntil(s, (x) => x.phase === 'roundOver', 3);
    expect(s.lines.get('a')!.alive).toBe(false);
    expect(s.lines.get('b')!.alive).toBe(false);
    expect(s.roundWinner).toBeNull();
    expect(standings(s).map((r) => r.score)).toEqual([0, 0]);
    expect(standings(s).map((r) => r.wins)).toEqual([0, 0]);
  });
});

describe('puntos', () => {
  it('las que chocan a la vez no suman por la otra; la que sigue viva suma por las dos', () => {
    const s = setup({
      a: { x: 700, y: 450, angle: 0 },
      b: { x: 900, y: 450, angle: Math.PI },
      c: { x: 200, y: 150, angle: 0 },
    });
    runUntil(s, (x) => x.phase === 'roundOver', 3);
    expect(s.scores.get('c')).toBe(3); // +2 por los dos choques, +1 por ser la última
    expect(s.scores.get('a')).toBe(0);
    expect(s.scores.get('b')).toBe(0);
  });

  it('con 3 mesas, cuando una choca las otras dos suman 1', () => {
    const s = setup({
      a: { x: 1550, y: 450, angle: 0 },
      b: { x: 200, y: 150, angle: 0 },
      c: { x: 200, y: 750, angle: 0 },
    });
    runUntil(s, (x) => !x.lines.get('a')!.alive);
    expect(s.scores.get('b')).toBe(1);
    expect(s.scores.get('c')).toBe(1);
    expect(s.phase).toBe('playing');
  });
});

describe('ritmo', () => {
  it('la velocidad sube cada 10 segundos', () => {
    const s = setup({ a: { x: 800, y: 450, angle: 0 }, b: { x: 100, y: 100, angle: 0 } });
    const v0 = speedAt(s);
    s.time = 10.01;
    expect(speedAt(s)).toBeCloseTo(v0 * 1.08);
  });

  it('deja huecos cada 2 a 4 segundos', () => {
    const s = createState(['a', 'b'], 11);
    s.phase = 'playing';
    const gapStarts: number[] = [];
    let was = false;
    // a cruza la pared en línea recta (~8,8 s hasta el borde); b no juega.
    Object.assign(s.lines.get('a')!, { x: 100, y: 450, angle: 0 });
    s.lines.get('b')!.alive = false;
    for (let i = 0; i < 60 * 8.5; i++) {
      tick(s, DT);
      const now = s.lines.get('a')!.inGap;
      if (now && !was) gapStarts.push(s.time);
      was = now;
      if (!s.lines.get('a')!.alive) break;
    }
    expect(gapStarts.length).toBeGreaterThanOrEqual(1);
    for (let i = 1; i < gapStarts.length; i++) {
      const d = gapStarts[i]! - gapStarts[i - 1]!;
      expect(d).toBeGreaterThan(2);
      expect(d).toBeLessThan(4.5);
    }
  });
});

describe('partida completa', () => {
  /** 4 mesas que giran "al azar" (patrón fijo) hasta que alguien gana. */
  function play(seed: number) {
    const ids = ['a', 'b', 'c', 'd'];
    const s = createState(ids, seed);
    let n = 0;
    while (s.phase !== 'matchOver' && n < 60 * 60 * 15) {
      if (n % 23 === 0) {
        ids.forEach((id, i) => {
          const k = (n / 23 + i * 7) % 5;
          onInput(s, id, 'left', k === 1);
          onInput(s, id, 'right', k === 3);
        });
      }
      tick(s, DT);
      n++;
    }
    return s;
  }

  it('termina con un ganador: 3 rondas ganadas, o el de más puntos tras 5', () => {
    const s = play(42);
    expect(s.phase).toBe('matchOver');
    const [first, second] = standings(s);
    expect(s.matchWinner).toBe(first!.id);
    if (first!.wins < 3) {
      expect(s.round).toBeGreaterThanOrEqual(5);
      expect(first!.wins > second!.wins || first!.score > second!.score).toBe(true);
    }
  });

  it('al mejor de 5: quien gana 3 rondas seguidas gana la partida en la ronda 3', () => {
    const s = createState(['a', 'b'], 3);
    let placed = 0;
    for (let i = 0; i < 60 * 60 && s.phase !== 'matchOver'; i++) {
      // Al empezar cada ronda: b sale directo contra el borde, a por el medio. a gana siempre.
      if (s.phase === 'playing' && placed !== s.round) {
        placed = s.round;
        Object.assign(s.lines.get('b')!, { x: 1590, y: 450, angle: 0 });
        Object.assign(s.lines.get('a')!, { x: 800, y: 200, angle: Math.PI / 2 });
      }
      tick(s, DT);
    }
    expect(s.phase).toBe('matchOver');
    expect(s.matchWinner).toBe('a');
    expect(s.round).toBe(3);
    expect(standings(s)[0]).toMatchObject({ id: 'a', wins: 3 });
  });

  it('es determinista: misma semilla, mismo resultado', () => {
    const a = play(99);
    const b = play(99);
    expect(standings(a)).toEqual(standings(b));
    expect(a.round).toBe(b.round);
  });
});
