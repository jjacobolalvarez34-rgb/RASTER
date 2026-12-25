// RISCO (docs/juegos/RISCO.md), fase R1: el movimiento. Puro y determinista: sin DOM, sin red,
// sin reloj. Paso fijo de 1/60 s; el que llama entrega lo que está apretado en cada paso y esto
// decide todo (el servidor manda: el celular o el mando solo envían intenciones).
//
// Mundo en píxeles de 640×360 (la resolución base, D-040), bloques de 16×16. El cuerpo es una caja
// de BODY_W × BODY_H; (x, y) es el centro de los pies. Se mueve píxel a píxel con resto decimal,
// así nunca atraviesa un bloque aunque vaya rápido.

export const TILE = 16;
export const DT = 1 / 60;
export const BODY_W = 12;
export const BODY_H = 14;

export const CONFIG = {
  /** Correr: velocidad máxima, aceleración y frenado (px/s, px/s²). En el aire se controla menos. */
  run: 180,
  runAccel: 2000,
  runReduce: 800,
  airMult: 0.65,
  gravity: 1800,
  maxFall: 320,
  /** Mantener abajo en el aire cae más rápido. */
  fastFall: 480,
  /** Salto: sale a esta velocidad y la sostiene mientras se mantiene el botón (salto variable). */
  jump: 210,
  jumpHold: 0.2,
  /** Empuje extra hacia donde se corre al saltar. */
  jumpBoost: 40,
  /** Cerca de la cima, con el botón apretado, la gravedad baja a la mitad (más control arriba). */
  apexBand: 80,
  doubleJump: 190,
  /** Ayudas invisibles: saltar un poco después de dejar el borde, y el salto apretado justo antes de caer cuenta. */
  coyote: 0.1,
  buffer: 0.08,
  /** Esquinas: al pegar con el techo o con el borde de un bloque, se corre hasta esta cantidad de px para pasar. */
  corner: 4,
  dash: 480,
  dashTime: 0.15,
  dashEnd: 320,
  /** Tras un dash, un momento sin poder hacer otro (evita dobles por rebote del botón). */
  dashCooldown: 0.2,
  /** Pared: deslizar (sin agarrarse) cae a esta velocidad como máximo. */
  wallSlide: 120,
  wallJumpX: 260,
  wallJumpForce: 0.16,
  /** Agarre: cansancio. Quieto gasta poco, trepar gasta más, saltar desde la pared gasta de una. */
  stamina: 110,
  climbStillCost: 10,
  climbUpCost: 45,
  climbJumpCost: 27.5,
  climbUp: 90,
  climbDown: 160,
  /** Agua: casi sin gravedad, se nada en cualquier dirección. */
  swim: 120,
  swimAccel: 700,
  swimGravity: 120,
  /** Saltar desde la superficie del agua. */
  swimJump: 230,
  /** Tiempo muerto antes de reaparecer. */
  respawn: 0.5,
  /** Hongo o resorte: al pisarlo despide hacia arriba (unos 5 bloques) y devuelve el doble salto y el dash. */
  spring: 540,
  /** Enredadera: se trepa sin cansarse, más lento que correr. */
  vineUp: 85,
  vineDown: 140,
  vineSide: 60,
  /** Corriente de aire (o de calor): empuja hacia arriba hasta esta velocidad. */
  updraft: 240,
  updraftAccel: 2600,
} as const;

/** Lo que está apretado en este paso. */
export interface Input {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  dash: boolean;
  grab: boolean;
}
export const NO_INPUT: Input = { left: false, right: false, up: false, down: false, jump: false, dash: false, grab: false };

/**
 * Mapa: una fila por texto. `#` bloque, `~` agua, `^` pinchos, `P` aparición, `.` aire.
 * Del mundo abierto (world.ts): `=` lava (mata), `b` hongo o resorte (se pisa y despide),
 * `H` enredadera (se trepa), `!` corriente que sube, `G` puerta de los sellos (sólida mientras está).
 * De la Subida (tower.ts): `c` bloque que se cae al rato de pisarlo.
 */
export interface Room {
  w: number;
  h: number;
  cells: string[];
  spawn: { x: number; y: number };
  /**
   * Bordes abiertos (mundo abierto): fuera de la sala sigue lo que hay en su borde, en vez de muro a
   * los lados y aire arriba y abajo. Con `down`, caer por abajo no mata: se pasa a la escena de abajo.
   */
  open?: { left?: boolean; right?: boolean; up?: boolean; down?: boolean };
}

/** Lo que se pisa y choca. */
export const isSolid = (ch: string): boolean => ch === '#' || ch === 'b' || ch === 'G' || ch === 'c';
/** Lo que mata al tocarlo (los chorros de fuego los decide world.ts: van y vienen). */
export const isHazard = (ch: string): boolean => ch === '^' || ch === '=';

export function parseRoom(rows: readonly string[]): Room {
  const w = Math.max(...rows.map((r) => r.length));
  const cells = rows.map((r) => r.padEnd(w, '.'));
  let spawn = { x: TILE * 2, y: TILE * 2 };
  cells.forEach((r, j) => {
    const i = r.indexOf('P');
    if (i >= 0) spawn = { x: i * TILE + TILE / 2, y: (j + 1) * TILE };
  });
  return { w, h: cells.length, cells: cells.map((r) => r.replace('P', '.')), spawn };
}

export function cellAt(room: Room, cx: number, cy: number): string {
  const o = room.open;
  if (cx < 0) return o?.left ? cellAt(room, 0, cy) : '#';
  if (cx >= room.w) return o?.right ? cellAt(room, room.w - 1, cy) : '#';
  if (cy < 0) return o?.up ? cellAt(room, cx, 0) : '.';
  if (cy >= room.h) return o?.down ? cellAt(room, cx, room.h - 1) : '.';
  return room.cells[cy]?.[cx] ?? '.';
}

/** Sucesos de este paso, para sonidos, partículas y vibración. */
export type RiscoEvent = 'jump' | 'doubleJump' | 'wallJump' | 'dash' | 'land' | 'die' | 'respawn' | 'splash' | 'tired' | 'bounce';

export interface Body {
  x: number;
  y: number;
  remX: number;
  remY: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  /** Tiempos que se cuentan hacia abajo. */
  coyote: number;
  jumpBuffer: number;
  dashBuffer: number;
  varJump: number;
  varJumpSpeed: number;
  airJump: boolean;
  dashes: number;
  dashTimer: number;
  dashCooldown: number;
  dashDir: { x: number; y: number };
  wallForce: number;
  wallForceDir: number;
  stamina: number;
  grabbing: boolean;
  /** Pegado a una pared cayendo (sin agarrarse). -1 izquierda, 1 derecha, 0 nada. */
  wallSlide: number;
  swimming: boolean;
  /** Trepando una enredadera. */
  climbing: boolean;
  dead: number;
  prev: Input;
  events: RiscoEvent[];
}

export function createBody(room: Room): Body {
  return {
    x: room.spawn.x,
    y: room.spawn.y,
    remX: 0,
    remY: 0,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: false,
    coyote: 0,
    jumpBuffer: 0,
    dashBuffer: 0,
    varJump: 0,
    varJumpSpeed: 0,
    airJump: true,
    dashes: 1,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: { x: 1, y: 0 },
    wallForce: 0,
    wallForceDir: 0,
    stamina: CONFIG.stamina,
    grabbing: false,
    wallSlide: 0,
    swimming: false,
    climbing: false,
    dead: 0,
    prev: NO_INPUT,
    events: [],
  };
}

// ---- Choques ----

/** ¿La caja del cuerpo, con los pies en (x, y), toca algún bloque? */
export function solidAt(room: Room, x: number, y: number): boolean {
  const x0 = Math.floor((x - BODY_W / 2) / TILE), x1 = Math.floor((x + BODY_W / 2 - 1) / TILE);
  const y0 = Math.floor((y - BODY_H) / TILE), y1 = Math.floor((y - 1) / TILE);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (isSolid(cellAt(room, cx, cy))) return true;
  return false;
}

function touches(room: Room, b: Body, ch: string, shrink = 2): boolean {
  const x0 = Math.floor((b.x - BODY_W / 2 + shrink) / TILE), x1 = Math.floor((b.x + BODY_W / 2 - 1 - shrink) / TILE);
  const y0 = Math.floor((b.y - BODY_H + shrink) / TILE), y1 = Math.floor((b.y - 1 - shrink) / TILE);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) if (cellAt(room, cx, cy) === ch) return true;
  return false;
}

/** Lo que hay en el centro del cuerpo. */
const centerCell = (room: Room, b: Body) => cellAt(room, Math.floor(b.x / TILE), Math.floor((b.y - BODY_H / 2) / TILE));

/** El centro del cuerpo está en el agua. */
function inWater(room: Room, b: Body): boolean {
  return centerCell(room, b) === '~';
}

/** Parado sobre un hongo (alguno de los dos pies). */
function onSpring(room: Room, b: Body): boolean {
  const cy = Math.floor(b.y / TILE);
  return cellAt(room, Math.floor((b.x - BODY_W / 2) / TILE), cy) === 'b' || cellAt(room, Math.floor((b.x + BODY_W / 2 - 1) / TILE), cy) === 'b';
}

function moveX(room: Room, b: Body, amount: number): void {
  b.remX += amount;
  let n = Math.round(b.remX);
  if (!n) return;
  b.remX -= n;
  const s = Math.sign(n);
  while (n) {
    if (!solidAt(room, b.x + s, b.y)) {
      b.x += s;
      n -= s;
      continue;
    }
    // Ayuda: en un dash de lado que roza el borde de arriba de un bloque, se sube encima.
    if (b.dashTimer > 0 && b.dashDir.y === 0) {
      let fixed = false;
      for (let k = 1; k <= CONFIG.corner; k++) if (!solidAt(room, b.x + s, b.y - k)) { b.y -= k; b.x += s; n -= s; fixed = true; break; }
      if (fixed) continue;
    }
    b.vx = 0;
    b.remX = 0;
    return;
  }
}

function moveY(room: Room, b: Body, amount: number): void {
  b.remY += amount;
  let n = Math.round(b.remY);
  if (!n) return;
  b.remY -= n;
  const s = Math.sign(n);
  while (n) {
    if (!solidAt(room, b.x, b.y + s)) {
      b.y += s;
      n -= s;
      continue;
    }
    // Ayuda: subiendo, si el techo apenas roza una esquina, se corre de lado para pasar.
    if (s < 0) {
      let fixed = false;
      for (let k = 1; k <= CONFIG.corner && !fixed; k++)
        for (const d of [-1, 1]) if (!solidAt(room, b.x + d * k, b.y) && !solidAt(room, b.x + d * k, b.y - 1)) { b.x += d * k; fixed = true; break; }
      if (fixed) continue;
    }
    if (s > 0 && b.vy > 0) b.vy = 0;
    if (s < 0) { b.vy = 0; b.varJump = 0; }
    b.remY = 0;
    return;
  }
}

const approach = (v: number, target: number, step: number) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));

// ---- Paso ----

export function step(room: Room, b: Body, inp: Input, dt = DT): void {
  b.events = [];
  const pressed = (k: keyof Input) => inp[k] && !b.prev[k];
  if (b.dead > 0) {
    b.dead -= dt;
    if (b.dead <= 0) respawn(room, b);
    b.prev = inp;
    return;
  }

  const mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  const my = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  if (pressed('jump')) b.jumpBuffer = CONFIG.buffer;
  if (pressed('dash')) b.dashBuffer = CONFIG.buffer;

  // Piso, agua y paredes al empezar el paso.
  const wasGround = b.onGround;
  b.onGround = b.vy >= 0 && solidAt(room, b.x, b.y + 1);
  const wasSwimming = b.swimming;
  b.swimming = inWater(room, b);
  if (b.swimming && !wasSwimming) b.events.push('splash');
  if (b.onGround || b.swimming) {
    b.coyote = CONFIG.coyote;
    b.airJump = true;
    if (b.dashTimer <= 0) b.dashes = 1;
    b.stamina = CONFIG.stamina;
    if (b.onGround && !wasGround) b.events.push('land');
  }
  // Hongo o resorte: pisarlo despide hacia arriba (sin el salto variable) y devuelve todo.
  if (b.onGround && b.dashTimer <= 0 && onSpring(room, b)) {
    b.vy = -CONFIG.spring;
    b.onGround = false;
    b.coyote = 0;
    b.varJump = 0;
    b.airJump = true;
    b.dashes = 1;
    b.events.push('bounce');
  }
  // Enredadera: se agarra con arriba o con agarrar, y se suelta saltando o al salir de ella.
  const onVine = centerCell(room, b) === 'H';
  if (!onVine) b.climbing = false;
  // (Subiendo rápido, recién saltado, no se vuelve a agarrar: si no, el salto se cortaría al instante.)
  else if (!b.climbing && b.dashTimer <= 0 && b.vy >= -40 && (my < 0 || inp.grab) && !b.swimming) b.climbing = true;
  const wallL = solidAt(room, b.x - 2, b.y), wallR = solidAt(room, b.x + 2, b.y);
  b.wallSlide = 0;

  // Dash: 8 direcciones; sin dirección, hacia donde mira.
  if (b.dashBuffer > 0 && b.dashes > 0 && b.dashCooldown <= 0 && b.dashTimer <= 0) {
    const dx = mx || (my ? 0 : b.facing), dy = my, len = Math.hypot(dx, dy) || 1;
    b.dashDir = { x: dx / len, y: dy / len };
    b.dashes--;
    b.dashTimer = CONFIG.dashTime;
    b.dashCooldown = CONFIG.dashCooldown;
    b.dashBuffer = 0;
    b.varJump = 0;
    b.grabbing = false;
    b.climbing = false;
    if (dx) b.facing = dx > 0 ? 1 : -1;
    b.events.push('dash');
  }

  if (b.dashTimer > 0) {
    b.dashTimer -= dt;
    b.vx = b.dashDir.x * CONFIG.dash;
    b.vy = b.dashDir.y * CONFIG.dash;
    if (b.dashTimer <= 0) {
      b.vx = b.dashDir.x * CONFIG.dashEnd;
      b.vy = b.dashDir.y < 0 ? b.dashDir.y * CONFIG.dashEnd * 0.6 : b.dashDir.y * CONFIG.dashEnd;
    }
  } else if (b.swimming) {
    swimStep(room, b, mx, my, dt);
  } else if (b.climbing) {
    vineStep(room, b, mx, my);
  } else {
    // Agarre: con el botón apretado y una pared al lado, si queda energía.
    const wallDir = wallR && (b.facing > 0 || !wallL) ? 1 : wallL ? -1 : 0;
    const canGrab = inp.grab && wallDir !== 0 && b.stamina > 0 && b.vy >= -CONFIG.jump * 0.5;
    if (canGrab && !b.grabbing) b.facing = wallDir as 1 | -1;
    b.grabbing = canGrab;
    if (b.grabbing) {
      b.vx = 0;
      b.varJump = 0;
      if (my < 0) { b.vy = -CONFIG.climbUp; b.stamina -= CONFIG.climbUpCost * dt; }
      else if (my > 0) b.vy = CONFIG.climbDown;
      else { b.vy = 0; b.stamina -= CONFIG.climbStillCost * dt; }
      // Trepando hasta arriba de la pared: si ya no hay pared a la altura de la cabeza, un saltito al borde.
      const head = cellAt(room, Math.floor((b.x + wallDir * (BODY_W / 2 + 1)) / TILE), Math.floor((b.y - BODY_H + 2) / TILE));
      if (my < 0 && !isSolid(head)) {
        b.grabbing = false;
        b.vy = -CONFIG.jump * 0.75;
        b.wallForce = 0.12;
        b.wallForceDir = wallDir;
      }
      if (b.stamina <= 0) { b.stamina = 0; b.grabbing = false; b.events.push('tired'); }
    } else {
      // Correr.
      const mult = b.onGround ? 1 : CONFIG.airMult;
      if (b.wallForce > 0) {
        b.wallForce -= dt;
        b.vx = approach(b.vx, b.wallForceDir * CONFIG.run, CONFIG.runAccel * mult * dt);
      } else if (Math.abs(b.vx) > CONFIG.run && Math.sign(b.vx) === mx) {
        b.vx = approach(b.vx, CONFIG.run * mx, CONFIG.runReduce * mult * dt);
      } else {
        b.vx = approach(b.vx, CONFIG.run * mx, CONFIG.runAccel * mult * dt);
      }
      if (mx) b.facing = mx > 0 ? 1 : -1;

      // Gravedad: más suave cerca de la cima si se mantiene el salto; deslizar por la pared limita la caída.
      let maxFall: number = my > 0 ? CONFIG.fastFall : CONFIG.maxFall;
      if (!b.onGround && b.vy > 0 && mx !== 0 && ((mx > 0 && wallR) || (mx < 0 && wallL))) {
        maxFall = CONFIG.wallSlide;
        b.wallSlide = mx;
      }
      const g = Math.abs(b.vy) < CONFIG.apexBand && inp.jump ? CONFIG.gravity / 2 : CONFIG.gravity;
      if (!b.onGround) b.vy = approach(b.vy, maxFall, g * dt);
      if (b.varJump > 0) {
        if (inp.jump) b.vy = Math.min(b.vy, b.varJumpSpeed);
        else b.varJump = 0;
        b.varJump -= dt;
      }
    }

    // Saltos: del piso (o justo después de dejarlo), de la pared, y el doble en el aire.
    if (b.jumpBuffer > 0) {
      if (b.coyote > 0 && !b.grabbing) {
        jump(b, -CONFIG.jump, mx);
        b.events.push('jump');
      } else if (b.grabbing || wallL || wallR) {
        const away = b.grabbing ? -b.facing : wallR ? -1 : 1;
        if (b.grabbing && mx === -away) {
          // Salto trepando: hacia arriba pegado a la pared (gasta energía).
          jump(b, -CONFIG.jump, 0);
          b.stamina -= CONFIG.climbJumpCost;
        } else {
          jump(b, -CONFIG.jump, 0);
          b.vx = away * CONFIG.wallJumpX;
          b.wallForce = CONFIG.wallJumpForce;
          b.wallForceDir = away;
          b.facing = away as 1 | -1;
        }
        b.grabbing = false;
        b.events.push('wallJump');
      } else if (b.airJump) {
        jump(b, -CONFIG.doubleJump, mx);
        b.airJump = false;
        b.events.push('doubleJump');
      }
    }
  }

  // Corriente de aire: empuja hacia arriba y, como el agua, devuelve el doble salto y el dash.
  if (b.dashTimer <= 0 && !b.climbing && centerCell(room, b) === '!') {
    b.vy = approach(b.vy, -CONFIG.updraft, CONFIG.updraftAccel * dt);
    b.varJump = 0;
    b.airJump = true;
    b.dashes = Math.max(b.dashes, 1);
    b.grabbing = false;
  }

  moveX(room, b, b.vx * dt);
  moveY(room, b, b.vy * dt);

  b.coyote -= dt;
  b.jumpBuffer -= dt;
  b.dashBuffer -= dt;
  b.dashCooldown -= dt;
  if (touches(room, b, '^') || touches(room, b, '=') || (!room.open?.down && b.y - BODY_H > room.h * TILE)) die(b);
  b.prev = inp;
}

function jump(b: Body, speed: number, mx: number): void {
  b.vy = speed;
  b.varJump = CONFIG.jumpHold;
  b.varJumpSpeed = speed;
  b.vx += mx * CONFIG.jumpBoost;
  b.jumpBuffer = 0;
  b.coyote = 0;
  b.onGround = false;
}

function swimStep(room: Room, b: Body, mx: number, my: number, dt: number): void {
  b.grabbing = false;
  b.varJump = 0;
  const len = Math.hypot(mx, my) || 1;
  b.vx = approach(b.vx, (mx / len) * CONFIG.swim, CONFIG.swimAccel * dt);
  b.vy = my ? approach(b.vy, (my / len) * CONFIG.swim, CONFIG.swimAccel * dt) : approach(b.vy, CONFIG.swimGravity * 0.3, CONFIG.swimGravity * dt);
  if (mx) b.facing = mx > 0 ? 1 : -1;
  // En la superficie (la cabeza fuera del agua), saltar saca del agua.
  const headCell = cellAt(room, Math.floor(b.x / TILE), Math.floor((b.y - BODY_H) / TILE));
  if (b.jumpBuffer > 0 && headCell !== '~') {
    jump(b, -CONFIG.swimJump, 0);
    b.events.push('jump');
  }
}

function vineStep(room: Room, b: Body, mx: number, my: number): void {
  b.grabbing = false;
  b.varJump = 0;
  b.airJump = true;
  b.dashes = Math.max(b.dashes, 1);
  b.stamina = CONFIG.stamina;
  b.vx = mx * CONFIG.vineSide;
  b.vy = my < 0 ? -CONFIG.vineUp : my > 0 ? CONFIG.vineDown : 0;
  if (mx) b.facing = mx > 0 ? 1 : -1;
  // Arriba se acaba la enredadera: no se sigue subiendo (se salta desde ahí).
  if (my < 0 && cellAt(room, Math.floor(b.x / TILE), Math.floor((b.y - BODY_H / 2 - 2) / TILE)) !== 'H') b.vy = 0;
  if (b.jumpBuffer > 0) {
    jump(b, -CONFIG.jump, mx);
    b.climbing = false;
    b.events.push('jump');
  }
}

function die(b: Body): void {
  b.dead = CONFIG.respawn;
  b.events.push('die');
}

function respawn(room: Room, b: Body): void {
  const fresh = createBody(room);
  Object.assign(b, fresh, { facing: b.facing, events: ['respawn'] });
}

// ---- Qué animación mostrar ----

export type Anim = 'quieto' | 'estirarse' | 'correr' | 'dash' | 'salto' | 'pared' | 'nadar';

/** Animación y, para el salto, qué cuadro (0 anticipación, 1 subiendo, 2 cima, 3 cayendo, 4 aterrizando). */
export function animOf(b: Body, inp: Input): { anim: Anim; frame?: number } {
  if (b.dashTimer > 0) return { anim: 'dash' };
  if (b.swimming) return { anim: 'nadar' };
  if (b.climbing) return { anim: 'pared' };
  if (b.grabbing || b.wallSlide) return { anim: 'pared' };
  if (!b.onGround) return { anim: 'salto', frame: b.vy < -60 ? 1 : b.vy < 60 ? 2 : 3 };
  if (Math.abs(b.vx) > 20) return { anim: 'correr' };
  if (inp.up) return { anim: 'estirarse' };
  return { anim: 'quieto' };
}
