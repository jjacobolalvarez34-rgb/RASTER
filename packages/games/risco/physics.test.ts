import { describe, expect, it } from 'vitest';
import { BODY_H, CONFIG, createBody, NO_INPUT, parseRoom, step, TILE, type Body, type Input, type RiscoEvent, type Room } from './physics.ts';

const air = (n: number, w = 24) => Array.from({ length: n }, () => '.'.repeat(w));
/** Piso plano con el personaje en el medio. */
const FLAT = parseRoom([...air(12), '...........P............', '#'.repeat(24)]);

type Keys = Partial<Input>;
/** Corre n pasos con las mismas teclas; devuelve todos los sucesos. */
function run(room: Room, b: Body, n: number, keys: Keys = {}, each?: (b: Body) => void): RiscoEvent[] {
  const ev: RiscoEvent[] = [];
  for (let i = 0; i < n; i++) {
    step(room, b, { ...NO_INPUT, ...keys });
    ev.push(...b.events);
    each?.(b);
  }
  return ev;
}
const settle = (room: Room) => {
  const b = createBody(room);
  run(room, b, 5);
  return b;
};

describe('RISCO: correr y saltar', () => {
  it('se para en el piso y no se hunde', () => {
    const b = settle(FLAT);
    const y = b.y;
    run(FLAT, b, 30);
    expect(b.onGround).toBe(true);
    expect(b.y).toBe(y);
  });

  it('llega a la velocidad máxima rápido y frena al soltar', () => {
    const b = settle(FLAT);
    run(FLAT, b, 10, { right: true });
    expect(b.vx).toBe(CONFIG.run);
    run(FLAT, b, 15);
    expect(b.vx).toBe(0);
  });

  it('salto variable: mantener sube unos 3 bloques, tocar sube bastante menos', () => {
    const height = (frames: number) => {
      const b = settle(FLAT);
      const y0 = b.y;
      let top = y0;
      run(FLAT, b, frames, { jump: true }, (s) => (top = Math.min(top, s.y)));
      run(FLAT, b, 60 - frames, {}, (s) => (top = Math.min(top, s.y)));
      return y0 - top;
    };
    const full = height(40);
    const tap = height(1);
    expect(full).toBeGreaterThan(2.5 * TILE);
    expect(full).toBeLessThan(4.5 * TILE);
    expect(tap).toBeLessThan(full * 0.6);
  });

  it('doble salto: una vez en el aire, y se recupera al tocar el piso', () => {
    const b = settle(FLAT);
    run(FLAT, b, 12, { jump: true });
    run(FLAT, b, 2);
    expect(run(FLAT, b, 1, { jump: true })).toContain('doubleJump');
    run(FLAT, b, 5);
    const again = run(FLAT, b, 1, { jump: true });
    expect(again).not.toContain('doubleJump');
    expect(again).not.toContain('jump');
    run(FLAT, b, 90);
    expect(b.onGround).toBe(true);
    expect(b.airJump).toBe(true);
  });
});

describe('RISCO: ayudas invisibles', () => {
  // Piso que se corta: el personaje corre hacia el borde.
  const LEDGE = parseRoom([...air(12), '....P...................', '##########..............', ...air(4)]);

  /** Corre a la derecha hasta dejar el piso; devuelve el cuerpo ya en el aire. */
  const offLedge = () => {
    const b = settle(LEDGE);
    for (let i = 0; i < 200 && b.onGround; i++) run(LEDGE, b, 1, { right: true });
    return b;
  };

  it('salto tardío (coyote): saltar unos cuadros después de dejar el borde cuenta como salto normal', () => {
    const b = offLedge();
    run(LEDGE, b, 3, { right: true });
    expect(run(LEDGE, b, 1, { right: true, jump: true })).toContain('jump');
  });

  it('pasado ese tiempo ya no: es el doble salto', () => {
    const b = offLedge();
    run(LEDGE, b, 12, { right: true });
    const ev = run(LEDGE, b, 1, { right: true, jump: true });
    expect(ev).not.toContain('jump');
    expect(ev).toContain('doubleJump');
  });

  it('salto adelantado (buffer): apretar justo antes de caer salta al tocar el piso', () => {
    const fall = () => {
      const b = createBody(FLAT);
      b.y -= 4 * TILE;
      b.airJump = false; // sin doble salto, para que solo cuente el adelantado
      return b;
    };
    // Cuántos pasos tarda en caer.
    const probe = fall();
    let n = 0;
    while (!probe.onGround && n < 200) { step(FLAT, probe, NO_INPUT); n++; }
    const b = fall();
    run(FLAT, b, n - 3);
    const ev = run(FLAT, b, 6, { jump: true });
    expect(ev).toContain('jump');
    expect(b.vy).toBeLessThan(0);
  });

  it('esquina del techo: si apenas roza un bloque al subir, se corre y pasa', () => {
    const k = 11;
    const rows = [...air(12), '...........P............', '#'.repeat(24)];
    // Bloque arriba a la derecha, 2 bloques sobre la cabeza.
    rows[9] = '.'.repeat(k + 1) + '#' + '.'.repeat(24 - k - 2);
    const room = parseRoom(rows);
    const b = settle(room);
    b.x += 4; // la caja asoma 2 px bajo el bloque
    let top = b.y;
    run(room, b, 40, { jump: true }, (s) => (top = Math.min(top, s.y)));
    expect(top - BODY_H).toBeLessThan(10 * TILE);
  });
});

describe('RISCO: dash', () => {
  it('avanza unos 4 bloques de golpe hacia donde se apunta', () => {
    const b = settle(FLAT);
    const x0 = b.x;
    expect(run(FLAT, b, 1, { right: true, dash: true })).toContain('dash');
    run(FLAT, b, 9, { right: true });
    expect(b.x - x0).toBeGreaterThan(3.5 * TILE);
  });

  it('uno solo en el aire; se recupera al tocar el piso', () => {
    const b = settle(FLAT);
    run(FLAT, b, 1, { jump: true });
    run(FLAT, b, 6, { jump: true });
    expect(run(FLAT, b, 1, { dash: true, up: true })).toContain('dash');
    expect(b.dashes).toBe(0);
    run(FLAT, b, 20);
    expect(run(FLAT, b, 1, { dash: true })).not.toContain('dash');
    run(FLAT, b, 120);
    expect(b.onGround).toBe(true);
    expect(b.dashes).toBe(1);
  });

  it('en diagonal no pasa del largo de un dash recto', () => {
    const b = settle(FLAT);
    b.y -= 6 * TILE;
    const x0 = b.x, y0 = b.y;
    run(FLAT, b, 1, { right: true, up: true, dash: true });
    run(FLAT, b, 8, { right: true, up: true });
    const d = Math.hypot(b.x - x0, b.y - y0);
    expect(d).toBeLessThan(CONFIG.dash * CONFIG.dashTime + 12);
  });
});

describe('RISCO: paredes', () => {
  const WALL = parseRoom([...Array.from({ length: 12 }, () => '.'.repeat(18) + '######'), '.................P######', '#'.repeat(24)]);
  const hanging = () => {
    const b = settle(WALL);
    run(WALL, b, 10, { right: true }); // pegado a la pared
    b.y -= 5 * TILE;
    b.onGround = false;
    return b;
  };

  it('agarrarse frena la caída y gasta energía', () => {
    const b = hanging();
    run(WALL, b, 2, { grab: true });
    const y = b.y;
    run(WALL, b, 60, { grab: true });
    expect(b.grabbing).toBe(true);
    expect(b.y).toBe(y);
    expect(b.stamina).toBeLessThan(CONFIG.stamina);
  });

  it('cansado se suelta; al tocar el piso recupera la energía', () => {
    const b = hanging();
    const ev = run(WALL, b, 60 * 12, { grab: true });
    expect(ev).toContain('tired');
    run(WALL, b, 120);
    expect(b.onGround).toBe(true);
    expect(b.stamina).toBe(CONFIG.stamina);
  });

  it('trepar sube y gasta más que quedarse quieto', () => {
    const still = hanging();
    run(WALL, still, 30, { grab: true });
    const up = hanging();
    const y = up.y;
    run(WALL, up, 30, { grab: true, up: true });
    expect(up.y).toBeLessThan(y - TILE);
    expect(up.stamina).toBeLessThan(still.stamina);
  });

  it('salto de pared: empuja hacia afuera', () => {
    const b = hanging();
    run(WALL, b, 3, { grab: true });
    const ev = run(WALL, b, 1, { grab: true, jump: true });
    expect(ev).toContain('wallJump');
    expect(b.vx).toBeLessThan(0);
    expect(b.vy).toBeLessThan(0);
  });

  it('deslizar: empujando contra la pared cae más lento', () => {
    const b = hanging();
    run(WALL, b, 40, { right: true });
    expect(b.wallSlide).toBe(1);
    expect(b.vy).toBeLessThanOrEqual(CONFIG.wallSlide);
  });
});

describe('RISCO: peligros y agua', () => {
  it('los pinchos matan y reaparece en el inicio', () => {
    const room = parseRoom([...air(12), '...P....^^^^............', '#'.repeat(24)]);
    const b = settle(room);
    let ev: RiscoEvent[] = [];
    for (let i = 0; i < 60 && !ev.includes('die'); i++) ev = run(room, b, 1, { right: true });
    expect(ev).toContain('die');
    const after = run(room, b, Math.ceil(CONFIG.respawn * 60) + 2);
    expect(after).toContain('respawn');
    expect(b.x).toBe(room.spawn.x);
  });

  it('caer fuera del mapa también mata', () => {
    const room = parseRoom([...air(6), '...P....................', '#####...................', ...air(2)]);
    const b = settle(room);
    expect(run(room, b, 120, { right: true })).toContain('die');
  });

  it('en el agua casi no cae, nada hacia arriba y sale saltando por la superficie', () => {
    const room = parseRoom([...air(6), '...........P............', ...Array.from({ length: 6 }, () => '#' + '~'.repeat(22) + '#'), '#'.repeat(24)]);
    const b = createBody(room);
    const ev = run(room, b, 60);
    expect(ev).toContain('splash');
    expect(b.swimming).toBe(true);
    expect(Math.abs(b.vy)).toBeLessThan(CONFIG.swim);
    const y = b.y;
    run(room, b, 30, { up: true });
    expect(b.y).toBeLessThan(y);
    run(room, b, 90, { up: true });
    expect(run(room, b, 1, { jump: true })).toContain('jump');
  });
});

it('RISCO: es determinista (mismas teclas, mismo resultado)', () => {
  const play = () => {
    const b = createBody(FLAT);
    const script: Keys[] = [{ right: true }, { right: true, jump: true }, { jump: true }, { left: true, dash: true }, {}, { up: true, jump: true }];
    for (let i = 0; i < 240; i++) step(FLAT, b, { ...NO_INPUT, ...script[Math.floor(i / 40)] });
    return JSON.stringify([b.x, b.y, b.vx, b.vy, b.dashes, b.stamina]);
  };
  expect(play()).toBe(play());
});

describe('RISCO: lo del mundo abierto', () => {
  it('lava: tocarla mata, como los pinchos', () => {
    const room = parseRoom([...air(10), '.....P..................', '.........=====..........', '#'.repeat(24)]);
    const b = settle(room);
    const ev = run(room, b, 60, { right: true });
    expect(ev).toContain('die');
  });

  it('hongo: pisarlo despide más alto que un salto, y devuelve el doble salto y el dash', () => {
    const room = parseRoom([...air(14), '..........P.............', '..........b.............', '#'.repeat(24)]);
    const b = createBody(room);
    b.dashes = 0;
    b.airJump = false;
    const y0 = b.y;
    let top = b.y;
    const ev = run(room, b, 30, {}, (s) => (top = Math.min(top, s.y)));
    expect(ev).toContain('bounce');
    expect(y0 - top).toBeGreaterThan(4 * TILE);
    expect(b.dashes).toBe(1);
    expect(b.airJump).toBe(true);
  });

  it('enredadera: se trepa sin cansarse, no pasa de su punta y se suelta saltando', () => {
    const vine = '..........H.............';
    const room = parseRoom(['#'.repeat(24), 'P' + '.'.repeat(23), ...air(3), ...Array.from({ length: 10 }, () => vine), '#'.repeat(24)]);
    const b = createBody(room);
    b.x = 10 * TILE + 8;
    b.y = 15 * TILE;
    run(room, b, 5);
    run(room, b, 4, { up: true });
    expect(b.climbing).toBe(true);
    run(room, b, 240, { up: true });
    expect(b.stamina).toBe(CONFIG.stamina);
    // La punta está en la fila 5: el centro del cuerpo no sube más.
    expect(b.y - BODY_H / 2).toBeGreaterThan(5 * TILE - 2);
    expect(b.vy).toBe(0);
    const ev = run(room, b, 2, { up: true, jump: true });
    expect(ev).toContain('jump');
    expect(b.climbing).toBe(false);
    expect(b.vy).toBeLessThan(0);
  });

  it('caminar por una enredadera sin apretar arriba no la agarra', () => {
    const room = parseRoom([...air(10), '..P.......HH............', '#'.repeat(24)]);
    const b = settle(room);
    run(room, b, 40, { right: true }, (s) => expect(s.climbing).toBe(false));
  });

  it('corriente: sube al personaje aunque no salte', () => {
    const col = '..........!.............';
    const room = parseRoom(['P.......................', ...air(4), ...Array.from({ length: 10 }, () => col), '#'.repeat(24)]);
    const b = createBody(room);
    b.x = 10 * TILE + 8;
    b.y = 15 * TILE;
    const y = b.y;
    run(room, b, 30);
    expect(b.y).toBeLessThan(y - 3 * TILE);
  });

  it('bordes abiertos: sale por el lado y cae por abajo sin morir', () => {
    const rows = [...air(10), '......................P.', '#'.repeat(24)];
    const closed = parseRoom(rows);
    const open = { ...parseRoom(rows.map((r, i) => (i === rows.length - 1 ? '#'.repeat(20) + '....' : r))), open: { right: true, down: true } };
    const a = settle(closed);
    run(closed, a, 30, { right: true });
    expect(a.x).toBeLessThan(24 * TILE);
    const b = settle(open);
    const ev = run(open, b, 60, { right: true });
    expect(b.x).toBeGreaterThan(24 * TILE);
    expect(ev).not.toContain('die');
  });

  it('la puerta de los sellos es sólida mientras está', () => {
    const room = parseRoom([...air(10), '..P......G..............', '#'.repeat(24)]);
    const b = settle(room);
    run(room, b, 60, { right: true });
    expect(b.x).toBeLessThan(9 * TILE);
  });
});
