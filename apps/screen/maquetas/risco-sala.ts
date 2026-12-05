// Sala de prueba de RISCO (fase R1, docs/juegos/RISCO.md): solo el movimiento, con teclado o mando,
// sin servidor. La física es la del juego (packages/games/risco/physics.ts); esto solo la dibuja.
// Cierre de R1: que el dueño diga que se siente bien.
//
// Se abre con `pnpm dev` en http://localhost:5173/maquetas/risco-sala.html

import { animOf, cellAt, createBody, DT, NO_INPUT, parseRoom, step, TILE, type Anim, type Body, type Input } from '../../../packages/games/risco/physics.ts';
import { Pads, type PadButton } from '../input/pads.ts';

// ---- La sala: 40 × 23 bloques. Se pinta con rectángulos para no contar puntos a mano. ----
const COLS = 40;
const ROWS = 23;
const grid: string[][] = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => (x === 0 || x === COLS - 1 || y === 0 || y >= 21 ? '#' : '.')));
const fill = (x0: number, y0: number, x1: number, y1: number, ch: string) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid[y]![x] = ch;
};
fill(1, 20, 38, 20, '#'); // piso
fill(8, 20, 11, 20, '^'); // pozo de pinchos
fill(14, 18, 16, 19, '#'); // escalón
fill(4, 15, 8, 15, '#'); // repisas para el doble salto
fill(10, 11, 14, 11, '#');
fill(3, 6, 7, 6, '#');
fill(14, 4, 18, 4, '#'); // repisa alta: dash hacia arriba
fill(22, 9, 23, 19, '#'); // muro para trepar
fill(22, 8, 28, 8, '#'); // y su repisa
fill(29, 14, 29, 19, '#'); // cuadro de agua
fill(30, 14, 38, 19, '~');
fill(31, 4, 36, 4, '#'); // techo con esquina para la ayuda de esquinas
grid[19]![3] = 'P';
const room = parseRoom(grid.map((r) => r.join('')));

// ---- Colores: estilo Noche de las maquetas (mezclas de la marca con negro). ----
const C = {
  sky: '#040914',
  far: '#0A1838',
  edge: '#193B8C',
  block: '#060F24',
  water: 'rgba(46, 107, 255, 0.35)',
  surface: '#5C8BFF',
  danger: '#FF2D55',
  white: '#F2F2F2',
  gray: '#5A5A5A',
  green: '#00FF85',
};

const canvas = document.getElementById('view') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
ctx.imageSmoothingEnabled = false;

function fit(): void {
  const stage = canvas.parentElement!;
  const s = Math.max(1, Math.floor(Math.min(stage.clientWidth / canvas.width, stage.clientHeight / canvas.height)));
  canvas.style.width = `${canvas.width * s}px`;
  canvas.style.height = `${canvas.height * s}px`;
}
addEventListener('resize', fit);
fit();

// Fondo fijo: cielo, capa lejana y bloques.
const bg = document.createElement('canvas');
bg.width = canvas.width;
bg.height = canvas.height;
{
  const g = bg.getContext('2d')!;
  g.fillStyle = C.sky;
  g.fillRect(0, 0, bg.width, bg.height);
  g.fillStyle = C.far;
  for (let x = 0; x < bg.width; x += 4) {
    const h = 90 + Math.round(Math.sin(x / 61) * 30 + Math.sin(x / 17) * 8);
    g.fillRect(x, bg.height - 48 - h, 4, h);
  }
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const ch = cellAt(room, x, y);
      if (ch === '#') {
        g.fillStyle = C.edge;
        g.fillRect(x * TILE, y * TILE, TILE, TILE);
        g.fillStyle = C.block;
        // Borde solo donde el bloque da al aire: los bloques juntos se ven como una sola masa.
        const open = (dx: number, dy: number) => cellAt(room, x + dx, y + dy) !== '#';
        g.fillRect(x * TILE + (open(-1, 0) ? 1 : 0), y * TILE + (open(0, -1) ? 1 : 0), TILE - (open(-1, 0) ? 1 : 0) - (open(1, 0) ? 1 : 0), TILE - (open(0, -1) ? 1 : 0) - (open(0, 1) ? 1 : 0));
      } else if (ch === '^') {
        g.fillStyle = C.danger;
        for (let i = 0; i < 4; i++) for (let r = 0; r < 6; r++) g.fillRect(x * TILE + i * 4 + (r >> 1), y * TILE + 15 - r, Math.max(1, 4 - r), 1);
        g.fillRect(x * TILE, y * TILE + 14, TILE, 2);
      }
    }
}

// ---- Personaje: hoja de sprites hecha con scripts/risco-personaje.cjs ----
interface SheetMeta {
  frame: { w: number; h: number };
  cols: number;
  anchor: { x: number; y: number };
  anims: Record<Anim, { row: number; count: number; fps: number }>;
}
/** Dónde queda el cuerpo dentro del cuadro, si no es el ancla general (la pared lo dibuja pegado a la derecha). */
const ANCHOR_X: Partial<Record<Anim, number>> = { pared: 24, nadar: 21 };

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = src;
  });

/** Copia de la hoja con el visor apagado (verde → gris): sin dash. */
function visorOff(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) if (d.data[i] === 0x00 && d.data[i + 1] === 0xff && d.data[i + 2] === 0x85) d.data.set([0x5a, 0x5a, 0x5a], i);
  g.putImageData(d, 0, 0);
  return c;
}

const SKINS = ['blanco', 'azul'] as const;
let skin = 0;
const meta: SheetMeta = await (await fetch('/risco/personaje.json')).json();
const sheets = await Promise.all(SKINS.map((s) => loadImage(`/risco/personaje-${s}.png`)));
const sheetsOff = sheets.map(visorOff);

// ---- Entrada: teclado y mandos se juntan en un solo "apretado". ----
const keys = new Set<string>();
const KEYMAP: Record<string, keyof Input> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyZ: 'jump',
  Space: 'jump',
  KeyX: 'dash',
  KeyC: 'grab',
  ShiftLeft: 'grab',
};
const padHeld = new Map<string, boolean>();
const PADMAP: Partial<Record<PadButton, keyof Input>> = { left: 'left', right: 'right', up: 'up', down: 'down', a: 'jump', x: 'dash', b: 'dash', rb: 'grab', rt: 'grab', lb: 'grab', lt: 'grab' };
new Pads({
  onButton(pad, button, pressed) {
    const k = PADMAP[button];
    if (k) padHeld.set(`${pad}:${button}`, pressed);
  },
});
addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') reset();
  else if (e.code === 'KeyT') skin = (skin + 1) % SKINS.length;
  else if (KEYMAP[e.code]) e.preventDefault();
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

function readInput(): Input {
  const inp: Input = { ...NO_INPUT };
  for (const code of keys) if (KEYMAP[code]) inp[KEYMAP[code]] = true;
  for (const [id, on] of padHeld) {
    const k = PADMAP[id.split(':')[1] as PadButton];
    if (on && k) inp[k] = true;
  }
  return inp;
}

// ---- Juego ----
let body: Body = createBody(room);
let anim: Anim = 'quieto';
let animT = 0;
let lastInput: Input = NO_INPUT;
/** Estelas del dash: posiciones recientes que se desvanecen. */
let trail: { x: number; y: number; flip: boolean; t: number }[] = [];
/** Polvo al aterrizar o saltar. */
let dust: { x: number; y: number; vx: number; vy: number; t: number }[] = [];

function reset(): void {
  body = createBody(room);
  trail = [];
  dust = [];
}

function puff(x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) dust.push({ x, y, vx: (i / (n - 1) - 0.5) * 80, vy: -10 - (i % 3) * 8, t: 0.3 });
}

function tick(): void {
  const inp = readInput();
  lastInput = inp;
  step(room, body, inp);
  for (const e of body.events) {
    if (e === 'land' || e === 'jump' || e === 'doubleJump') puff(body.x, body.y, 5);
    if (e === 'wallJump') puff(body.x + body.facing * -6, body.y - 6, 4);
  }
  if (body.dashTimer > 0) trail.push({ x: body.x, y: body.y, flip: body.facing < 0, t: 0.25 });
  trail = trail.filter((p) => (p.t -= DT) > 0);
  dust = dust.filter((p) => {
    p.x += p.vx * DT;
    p.y += p.vy * DT;
    return (p.t -= DT) > 0;
  });
  const next = animOf(body, inp).anim;
  if (next !== anim) {
    anim = next;
    animT = 0;
  } else animT += DT;
}

/** Cuadro de la animación actual. */
function frameOf(): number {
  const a = meta.anims[anim];
  if (anim === 'salto') return animOf(body, lastInput).frame ?? 2;
  if (anim === 'pared') return body.stamina < 30 ? 2 : body.vy !== 0 ? 1 : 0;
  if (anim === 'estirarse') return Math.min(a.count - 1, Math.floor(animT * a.fps));
  if (anim === 'quieto') {
    // Respira en los primeros 4 cuadros; parpadea de vez en cuando.
    const blink = Math.floor(animT * 10) % 37 === 0 && animT > 1;
    return blink ? 4 : Math.floor(animT * a.fps) % 4;
  }
  return Math.floor(animT * a.fps) % a.count;
}

function drawSprite(sheet: CanvasImageSource, a: Anim, f: number, x: number, y: number, flip: boolean): void {
  const { w, h } = meta.frame;
  const row = meta.anims[a].row;
  const ax = ANCHOR_X[a] ?? meta.anchor.x;
  const dx = Math.round(flip ? x - (w - 1 - ax) : x - ax);
  const dy = Math.round(y - h);
  ctx.save();
  if (flip) {
    ctx.translate(dx + w, dy);
    ctx.scale(-1, 1);
  } else ctx.translate(dx, dy);
  ctx.drawImage(sheet, f * w, row * h, w, h, 0, 0, w, h);
  ctx.restore();
}

function draw(): void {
  ctx.drawImage(bg, 0, 0);
  const sheet = (body.dashes > 0 ? sheets[skin] : sheetsOff[skin])!;
  for (const p of trail) {
    ctx.globalAlpha = p.t * 2;
    drawSprite(sheetsOff[skin]!, 'dash', 1, p.x, p.y, p.flip);
  }
  ctx.globalAlpha = 1;
  if (body.dead <= 0) {
    // Cansado: parpadea para avisar que se va a soltar.
    const tired = body.grabbing && body.stamina < 30 && Math.floor(performance.now() / 90) % 2 === 0;
    if (!tired) drawSprite(sheet, anim, frameOf(), body.x, body.y, body.facing < 0);
  }
  ctx.fillStyle = C.white;
  for (const p of dust) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  // El agua va encima del personaje: se ve sumergido.
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++)
      if (cellAt(room, x, y) === '~') {
        ctx.fillStyle = C.water;
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        if (cellAt(room, x, y - 1) !== '~') {
          ctx.fillStyle = C.surface;
          const wave = Math.round(Math.sin(performance.now() / 300 + x) * 1);
          ctx.fillRect(x * TILE, y * TILE + wave, TILE, 1);
        }
      }
}

// Paso fijo de 1/60 s, aunque la pantalla vaya a otro ritmo.
let acc = 0;
let last = performance.now();
function frame(now: number): void {
  acc = Math.min(acc + (now - last) / 1000, DT * 5);
  last = now;
  while (acc >= DT) {
    tick();
    acc -= DT;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
