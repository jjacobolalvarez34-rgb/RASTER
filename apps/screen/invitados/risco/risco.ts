// RISCO (beta), un jugador. Corre como juego invitado de RASTER (D-016): escucha el teclado, los
// botones del celular (que RASTER convierte en teclas del teclado numérico) y el mando (eventos
// "raster-pad"). Abierto solo, en el navegador, también lee el mando directo.
//
// La física y las reglas están en packages/games/risco/ (probadas); esto dibuja y junta la entrada.
// Fluidez: la física va a 60 pasos fijos y el dibujo interpola entre el paso anterior y el actual,
// a la frecuencia de la pantalla; todo se dibuja en la pantalla grande con escala entera, así el
// personaje se mueve en pasos de un píxel de pantalla, no de un píxel del juego.

import './risco.css';
import { animOf, BODY_H, cellAt, DT, NO_INPUT, TILE, type Anim, type Body, type Input } from '../../../../packages/games/risco/physics.ts';
import { CRYSTAL_BACK, fragmentKey, newRun, tickRun, totalFragments, type RoomData, type RunEvent, type RunState } from '../../../../packages/games/risco/game.ts';
import { BETA_ROOMS, COLS, ROWS } from '../../../../packages/games/risco/levels.ts';
import { generate, type GenResult } from '../../../../packages/games/risco/generate.ts';
import type { SpaceMap } from '@raster/shared';
import { Pads, type PadButton } from '../../input/pads.ts';
import { Ambient, buildAmbient, type RoomAmbient, type Who } from './ambiente.ts';
import { riscoSounds, Sfx } from '../../audio/sfx.ts';

const BASE = '../../risco/';
const VW = COLS * TILE;
const VH = ROWS * TILE;
/** Salas de la partida: las arma el generador desde la pared (D-034) o son las de respaldo. */
let ROOMS: readonly RoomData[] = BETA_ROOMS;

// Colores de la marca (docs/marca/tokens.css) y mezclas con negro.
const C = {
  white: '#F2F2F2',
  red: '#FF2D55',
  amber: '#FFB020',
  magenta: '#FF3DCB',
  green: '#00FF85',
  blueText: '#5C8BFF',
  edge: '#193B8C',
  edgeDim: '#0F2457',
  water: 'rgba(46, 107, 255, 0.30)',
  waterDeep: 'rgba(4, 9, 20, 0.35)',
  surface: '#5C8BFF',
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view');
const ctx = canvas.getContext('2d')!;

// ---- Carga ----
const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });

interface AnimMeta {
  row: number;
  count: number;
  fps: number;
}
interface SheetMeta {
  frame: { w: number; h: number };
  anchor: { x: number; y: number };
  anims: Record<string, AnimMeta>;
}
interface LayerMeta {
  depth: number;
  margin: number;
}
interface FondoMeta {
  layers: Record<'lejos' | 'medio' | 'cerca', LayerMeta>;
}

const [meta, fondo] = await Promise.all([
  fetch(`${BASE}personaje.json`).then((r) => r.json() as Promise<SheetMeta>),
  fetch(`${BASE}fondo/fondo.json`).then((r) => r.json() as Promise<FondoMeta>),
]);
const [sheet, imgFar, imgMid, imgNear, imgBlocks, imgFog] = await Promise.all([
  loadImage(`${BASE}personaje-blanco.png`),
  loadImage(`${BASE}fondo/lejos.png`),
  loadImage(`${BASE}fondo/medio.png`),
  loadImage(`${BASE}fondo/cerca.png`),
  loadImage(`${BASE}fondo/bloques.png`),
  loadImage(`${BASE}fondo/niebla.png`),
]);
const LAYERS = [
  { img: imgFar, ...fondo.layers.lejos },
  { img: imgMid, ...fondo.layers.medio },
  { img: imgNear, ...fondo.layers.cerca },
];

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
const sheetOff = visorOff(sheet);

// ---- Cada sala, dibujada una vez: bloques con textura, oscuros por dentro, bordes con luz ----
// Lo que se mueve (pasto, flores y raíces) se guarda aparte y se dibuja vivo en cada cuadro.
interface Blade {
  x: number;
  y: number;
  h: number;
  ph: number;
  flower: boolean;
}
interface Vine {
  x: number;
  y: number;
  len: number;
  ph: number;
}
interface RoomArt {
  canvas: HTMLCanvasElement;
  blades: Blade[];
  vines: Vine[];
  water: { x: number; y0: number; y1: number }[];
  /** Clima y vida de la sala: cuerdas con peso, agua con resortes, goteras, polillas, luz. */
  amb: RoomAmbient;
}
function prerender(data: RoomData, seed: number): RoomArt {
  const blades: Blade[] = [];
  const vines: Vine[] = [];
  const c = document.createElement('canvas');
  c.width = VW;
  c.height = VH;
  const g = c.getContext('2d')!;
  const room = data.room;
  const solid = (x: number, y: number) => cellAt(room, x, y) === '#' && y < ROWS;
  const pattern = g.createPattern(imgBlocks, 'repeat')!;
  pattern.setTransform(new DOMMatrix().translate((seed * 37) % 128, (seed * 53) % 128));
  // Profundidad: qué tan lejos del aire está cada bloque (los de adentro casi negros).
  const depth = (x: number, y: number) => {
    for (let d = 1; d <= 3; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (!solid(x + i, y + j) && cellAt(room, x + i, y + j) !== '#') return d;
    return 4;
  };
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (!solid(x, y)) continue;
      g.fillStyle = pattern;
      g.fillRect(x * TILE, y * TILE, TILE, TILE);
      const d = depth(x, y);
      g.fillStyle = `rgba(0, 0, 0, ${[0, 0.05, 0.5, 0.78, 0.9][d]})`;
      g.fillRect(x * TILE, y * TILE, TILE, TILE);
    }
  // Bordes: arriba con luz (y pasto), a los lados un filo, abajo raíces que cuelgan.
  let r = seed * 9973;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (!solid(x, y)) continue;
      const X = x * TILE, Y = y * TILE;
      if (!solid(x, y - 1) && y > 0) {
        g.fillStyle = C.edge;
        g.fillRect(X, Y, TILE, 1);
        g.fillStyle = C.edgeDim;
        g.fillRect(X, Y + 1, TILE, 1);
        // Pasto (nunca bajo el agua): matas más altas en algunos tramos, flores sueltas.
        const tall = rnd() < 0.35;
        if (cellAt(room, x, y - 1) !== '~')
          for (let i = 0; i < TILE; i++) {
            if (rnd() < (tall ? 0.75 : 0.5)) blades.push({ x: X + i, y: Y, h: 1 + Math.floor(rnd() * (tall ? 6 : 3)), ph: rnd() * 6.28, flower: tall && rnd() < 0.06 });
          }
      }
      if (!solid(x - 1, y) && x > 0) {
        g.fillStyle = C.edgeDim;
        g.fillRect(X, Y, 1, TILE);
      }
      if (!solid(x + 1, y) && x < COLS - 1) {
        g.fillStyle = 'rgba(15, 36, 87, 0.6)';
        g.fillRect(X + TILE - 1, Y, 1, TILE);
      }
      if (!solid(x, y + 1) && y < ROWS - 1) {
        g.fillStyle = 'rgba(0, 0, 0, 0.6)';
        g.fillRect(X, Y + TILE - 1, TILE, 1);
        if (rnd() < 0.4 && cellAt(room, x, y + 1) !== '~') vines.push({ x: X + Math.floor(rnd() * TILE), y: Y + TILE, len: 4 + Math.floor(rnd() * 26), ph: rnd() * 6.28 });
      }
    }
  // Pinchos.
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (cellAt(room, x, y) !== '^') continue;
      const X = x * TILE, Y = y * TILE;
      const hz = (dx: number, dy: number) => cellAt(room, x + dx, y + dy) === '^';
      if (!hz(0, -1) && !hz(0, 1)) {
        // Fila de pinchos (en el piso o en una repisa).
        g.fillStyle = 'rgba(255, 45, 85, 0.12)';
        g.fillRect(X, Y + 4, TILE, 12);
        g.fillStyle = C.red;
        for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) g.fillRect(X + i * 4 + (k >> 1), Y + 15 - k, Math.max(1, 4 - k), 1);
        g.fillRect(X, Y + 14, TILE, 2);
        continue;
      }
      // Zona de peligro (una pantalla, algo marcado como peligro): campo rojo con rayas y borde de
      // pinchos donde da al aire.
      g.fillStyle = 'rgba(255, 45, 85, 0.16)';
      g.fillRect(X, Y, TILE, TILE);
      g.fillStyle = 'rgba(255, 45, 85, 0.35)';
      for (let i = 0; i < TILE; i++) for (let k = 0; k < TILE; k++) if ((X + i + Y + k) % 6 === 0) g.fillRect(X + i, Y + k, 1, 1);
      g.fillStyle = C.red;
      if (!hz(0, -1)) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) g.fillRect(X + i * 4 + (k >> 1), Y + 3 - k, Math.max(1, 4 - k), 1);
      if (!hz(0, 1)) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) g.fillRect(X + i * 4 + (k >> 1), Y + 12 + k, Math.max(1, 4 - k), 1);
      if (!hz(-1, 0)) g.fillRect(X, Y, 1, TILE);
      if (!hz(1, 0)) g.fillRect(X + TILE - 1, Y, 1, TILE);
    }
  // Columnas de agua, para las burbujas.
  const water: RoomArt['water'] = [];
  for (let x = 0; x < COLS; x++) {
    let y0 = -1;
    for (let y = 0; y <= ROWS; y++) {
      const w = cellAt(room, x, y) === '~' && y < ROWS;
      if (w && y0 < 0) y0 = y;
      if (!w && y0 >= 0) {
        water.push({ x: x * TILE, y0: y0 * TILE, y1: y * TILE });
        y0 = -1;
      }
    }
  }
  return { canvas: c, blades, vines, water, amb: buildAmbient(data, seed, vines) };
}
let roomArt = ROOMS.map((r, i) => prerender(r, i + 1));

// ---- El nivel sale de la pared: el mapa del espacio lo da el servidor de RASTER ----
let spaceMap: SpaceMap | null = null;
let level: GenResult = { rooms: BETA_ROOMS, seed: 1, source: 'respaldo', used: 0 };
async function loadSpace(): Promise<void> {
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 1500);
    const res = await fetch('../../espacio', { signal: ctl.signal });
    clearTimeout(timer);
    if (res.ok) spaceMap = (await res.json()) as SpaceMap;
  } catch {
    spaceMap = null; // abierto solo, o la versión web: salas de respaldo
  }
}
function newLevel(seed: number): void {
  level = generate(spaceMap, seed);
  ROOMS = level.rooms;
  roomArt = ROOMS.map((r, i) => prerender(r, seed * 13 + i + 1));
  TOTAL = totalFragments(ROOMS);
  $('level-note').textContent =
    level.source === 'mapa'
      ? `Nivel hecho con tu pared (${level.used} ${level.used === 1 ? 'objeto' : 'objetos'}) · Abajo: otro nivel`
      : 'Nivel de respaldo · traza la pared desde el panel y la subida se arma con lo que hay';
}


/** Pasto y flores que se mecen con el viento y se apartan cuando pasa el personaje. */
function drawLife(art: RoomArt, t: number, dy: number, who: { x: number; y: number; vx: number } | null): void {
  const gust = ambient.gust * (1 + ambient.rain * 0.6);
  for (const b of art.blades) {
    let lean = Math.sin(t * 1.8 + b.x * 0.19 + b.ph) * 0.45 + gust * (0.5 + 0.5 * Math.sin(b.x * 0.013 + t * 0.2));
    if (who) {
      const d = b.x - who.x;
      if (Math.abs(d) < 10 && Math.abs(b.y - who.y) < 8) lean += Math.sign(d || 1) * ((10 - Math.abs(d)) / 10) * 3 + who.vx * 0.006;
    }
    for (let k = 0; k < b.h; k++) {
      const off = Math.round(lean * ((k + 1) / b.h) * Math.min(1.6, b.h / 2.5));
      ctx.fillStyle = k === b.h - 1 && b.h > 3 ? C.edge : C.edgeDim;
      ctx.fillRect(b.x + off, b.y - 1 - k + dy, 1, 1);
    }
    if (b.flower) {
      const off = Math.round(lean * Math.min(1.6, b.h / 2.5));
      ctx.fillStyle = C.blueText;
      ctx.fillRect(b.x + off - 1, b.y - b.h - 1 + dy, 3, 1);
      ctx.fillRect(b.x + off, b.y - b.h - 2 + dy, 1, 3);
      ctx.fillStyle = C.white;
      ctx.fillRect(b.x + off, b.y - b.h - 1 + dy, 1, 1);
    }
  }
  ambient.drawRopes(ctx, art.amb, dy);
}

/** Burbujas que suben en el agua. */
let bubbles: { x: number; y: number; top: number; v: number }[] = [];
function stepBubbles(art: RoomArt): void {
  if (art.water.length && Math.random() < 0.12) {
    const w = art.water[Math.floor(Math.random() * art.water.length)]!;
    bubbles.push({ x: w.x + 2 + Math.random() * 12, y: w.y1 - 2, top: w.y0 + 1, v: 12 + Math.random() * 14 });
  }
  bubbles = bubbles.filter((b) => {
    b.y -= b.v * DT;
    b.x += Math.sin(b.y * 0.2) * 0.15;
    return b.y > b.top;
  });
}

// ---- Entrada: teclado, celular (teclado numérico) y mando ----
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
  ShiftRight: 'grab',
};
/** Botones del celular: RASTER los manda como teclas del teclado numérico (raster.json). */
const PHONE: Record<string, keyof Input> = { Numpad4: 'left', Numpad6: 'right', Numpad8: 'up', Numpad2: 'down', Numpad0: 'jump' };
let lastPhoneTap = { code: '', at: 0 };
/** Pasos que quedan apretando el dash por dos toques seguidos en una flecha del celular. */
let phoneDash = 0;

addEventListener('keydown', (e) => {
  if (KEYMAP[e.code] || PHONE[e.code]) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyP') return togglePause();
  if (e.code === 'KeyM') return sfx.setMuted(!sfx.muted);
  keys.add(e.code);
  const dir = PHONE[e.code];
  if (dir && dir !== 'jump') {
    const now = performance.now();
    if (lastPhoneTap.code === e.code && now - lastPhoneTap.at < 280) phoneDash = 3;
    lastPhoneTap = { code: e.code, at: now };
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const padHeld = new Set<string>();
const PADMAP: Partial<Record<string, keyof Input>> = { left: 'left', right: 'right', up: 'up', down: 'down', a: 'jump', x: 'dash', b: 'dash', y: 'dash', rb: 'grab', rt: 'grab', lb: 'grab', lt: 'grab' };
const onPad = (pad: number | string, button: string, pressed: boolean) => {
  const id = `${pad}:${button}`;
  if (pressed) padHeld.add(id);
  else padHeld.delete(id);
};
addEventListener('raster-pad', (e) => {
  const { button, pressed } = (e as CustomEvent<{ button: string; pressed: boolean }>).detail;
  if (button === 'start') {
    if (pressed) togglePause();
    return;
  }
  onPad('r', button, pressed);
});
if (window.parent === window)
  new Pads({
    onButton: (pad: number, button: PadButton, pressed: boolean) => {
      if (button === 'start') {
        if (pressed) togglePause();
      } else onPad(pad, button, pressed);
    },
  });

// ---- Pausa y sonido ----
// Dentro de RASTER, la pausa es el menú de RASTER (seguir, volver a empezar, sonido, catálogo):
// se lo pide con un mensaje y RASTER avisa con `raster-pause`. Abierto solo, tiene la suya.
const inRaster = window.parent !== window;
let paused = false;
const sfx = new Sfx();
function setPaused(p: boolean): void {
  paused = p;
  keys.clear();
  padHeld.clear();
  $('paused').hidden = !p || inRaster;
  if (p) sfx.setAmbience(0);
}
function togglePause(): void {
  if (mode !== 'play') return;
  if (inRaster) window.parent.postMessage({ raster: 'pausa' }, '*');
  else setPaused(!paused);
}
addEventListener('raster-pause', (e) => setPaused((e as CustomEvent<{ paused: boolean }>).detail.paused));
addEventListener('raster-sound', (e) => {
  const muted = (e as CustomEvent<{ muted: boolean }>).detail.muted;
  if (muted !== sfx.muted) sfx.setMuted(muted);
});

function readInput(): Input {
  const inp: Input = { ...NO_INPUT };
  let phoneSide = false;
  for (const code of keys) {
    if (KEYMAP[code]) inp[KEYMAP[code]] = true;
    const p = PHONE[code];
    if (p) {
      inp[p] = true;
      if (p === 'left' || p === 'right') phoneSide = true;
    }
  }
  for (const id of padHeld) {
    const k = PADMAP[id.split(':')[1]!];
    if (k) inp[k] = true;
  }
  // Ayudas del celular (no tiene botones de dash ni de agarre): dos toques = dash; contra la pared = agarre.
  if (phoneDash > 0) {
    inp.dash = true;
    phoneDash--;
  }
  if (phoneSide) inp.grab = true;
  return inp;
}

// ---- Estado ----
type Mode = 'title' | 'play' | 'end';
let mode: Mode = 'title';
let run: RunState = newRun(ROOMS);
let prevPos = { x: run.body.x, y: run.body.y };
let lastInput: Input = NO_INPUT;
let anim: Anim | string = 'quieto';
let animT = 0;
let modeT = 0;
/** Paso de una sala a la otra: de 0 a 1, con la sala anterior. */
let shift: { from: number; t: number } | null = null;
let shake = 0;
let flash = 0;
let lastFlash = -Infinity;
let deathAt = { x: 0, y: 0 };
const ambient = new Ambient();
// Modo liviano de RASTER: lo avisa la pantalla (`raster-lite`); suelto, se lee lo elegido en este equipo.
try {
  ambient.lite = localStorage.getItem('raster-liviano') === 'si';
} catch {
  /* sin almacenamiento */
}
addEventListener('raster-lite', (e) => void (ambient.lite = (e as CustomEvent<{ on: boolean }>).detail.on));
/** Estirarse y aplastarse con peso: un resorte (0 = forma normal, + estirado, - aplastado). */
let squash = 0;
let squashV = 0;
let airVy = 0;
let wasSwimming = false;
let shedT = 0;
let dustT = 0;
let TOTAL = totalFragments(ROOMS);
// Después de declarar todo lo que usa newLevel (si no, el arranque choca con variables sin crear).
await loadSpace();
newLevel(1 + Math.floor(Math.random() * 9999));
run = newRun(ROOMS);

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  color: string;
  g: number;
}
let parts: Particle[] = [];
let trail: { x: number; y: number; flip: boolean; t: number }[] = [];
const motes = Array.from({ length: 46 }, (_, i) => ({ x: (i * 97) % VW, y: (i * 53) % VH, s: 0.4 + ((i * 31) % 10) / 10 }));

function burst(x: number, y: number, n: number, colors: string[], speed: number, g = 300): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const v = speed * (0.4 + Math.random() * 0.8);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.2, t: 0, life: 0.35 + Math.random() * 0.4, color: colors[i % colors.length]!, g });
  }
}
function puff(x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) parts.push({ x, y, vx: (i / Math.max(1, n - 1) - 0.5) * 80, vy: -10 - (i % 3) * 8, t: 0, life: 0.3, color: C.white, g: 0 });
}

function start(): void {
  run = newRun(ROOMS);
  run.body.prev = readInput(); // el salto que empieza la partida no salta
  prevPos = { x: run.body.x, y: run.body.y };
  parts = [];
  trail = [];
  mode = 'play';
  modeT = 0;
  $('title').hidden = true;
  $('end').hidden = true;
  $('hud').hidden = false;
  showRoomName();
}

function showRoomName(): void {
  const el = $('room-name');
  el.hidden = false;
  el.textContent = `${run.index + 1} · ${ROOMS[run.index]!.name}`;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
}

const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function onEvents(ev: RunEvent[], b: Body): void {
  sfx.playAll(riscoSounds(ev));
  for (const e of ev) {
    if (e === 'land') {
      puff(b.x, b.y, airVy > 380 ? 7 : 5);
      squashV -= Math.max(1.2, Math.min(4.8, airVy / 90));
    } else if (e === 'jump' || e === 'doubleJump') {
      puff(b.x, b.y, 5);
      squashV += e === 'jump' ? 3.6 : 3;
    } else if (e === 'wallJump') {
      puff(b.x - b.facing * 6, b.y - 6, 4);
      squashV += 2.6;
    } else if (e === 'splash') {
      burst(b.x, b.y - 4, 10, [C.surface, C.white], 90, 500);
      ambient.disturb(roomArt[run.index]!.amb, b.x, b.y, 2.2);
    } else if (e === 'dash') {
      shake = Math.max(shake, 0.06);
      squashV -= 2.4;
    }
    else if (e === 'fragment') burst(b.x, b.y - 8, 14, [C.amber, C.white], 120, 0);
    else if (e === 'crystal') burst(b.x, b.y - 8, 16, [C.magenta, C.white], 150, 0);
    else if (e === 'die') {
      deathAt = { x: b.x, y: b.y - BODY_H / 2 };
      burst(deathAt.x, deathAt.y, 28, [C.white, C.white, C.blueText, C.edge], 170, 120);
      shake = 0.2;
      // Seguridad (WCAG 2.3.1): un destello suave y como mucho uno por segundo.
      if (performance.now() - lastFlash > 1000) {
        flash = 0.12;
        lastFlash = performance.now();
      }
      trail = [];
    } else if (e === 'room') {
      shift = { from: run.index - 1, t: 0 };
      ambient.enter(roomArt[run.index]!.amb);
      parts = [];
      bubbles = [];
      trail = [];
      showRoomName();
    } else if (e === 'finish') {
      mode = 'end';
      modeT = 0;
      burst(b.x, b.y - 10, 40, [C.amber, C.white, C.green], 200, 60);
      $('end-time').textContent = fmtTime(run.time);
      $('end-deaths').textContent = String(run.deaths);
      $('end-frag').textContent = `${run.got.size} de ${TOTAL}`;
      setTimeout(() => {
        $('end').hidden = false;
      }, 900);
    }
  }
}

let ambienceT = 0;
let prevJump = false;
let prevDown = false;
function tick(): void {
  if (paused) return;
  const inp = readInput();
  const jumpEdge = inp.jump && !prevJump;
  prevJump = inp.jump;
  modeT += DT;
  const downEdge = inp.down && !prevDown;
  prevDown = inp.down;
  const alive = mode === 'play' && !shift && run.body.dead <= 0;
  ambient.step(roomArt[run.index]!.amb, ROOMS[run.index]!, alive ? (run.body as Who) : null);
  if (++ambienceT % 30 === 0) sfx.setAmbience(mode === 'play' ? ambient.rain : ambient.rain * 0.5);
  if (mode === 'title') {
    if (jumpEdge) start();
    else if (downEdge && level.source === 'mapa') {
      newLevel(level.seed + 1);
      run = newRun(ROOMS);
    }
    return;
  }
  if (mode === 'end') {
    if (jumpEdge && modeT > 1.2) start();
    stepParticles();
    return;
  }
  if (shift) {
    shift.t += DT / 0.5;
    if (shift.t >= 1) shift = null;
    lastInput = inp;
    return;
  }
  const before = run.index;
  const wasDead = run.body.dead > 0;
  if (!run.body.onGround) airVy = run.body.vy;
  prevPos = { x: run.body.x, y: run.body.y };
  const ev = tickRun(ROOMS, run, inp);
  const b = run.body;
  if (run.index !== before || (wasDead && b.dead <= 0)) prevPos = { x: b.x, y: b.y }; // sin interpolar saltos de lugar
  onEvents(ev, b);
  lastInput = inp;
  if (b.dashTimer > 0) trail.push({ x: b.x, y: b.y, flip: b.facing < 0, t: 0.25 });
  trail = trail.filter((p) => (p.t -= DT) > 0);
  stepParticles();
  stepBubbles(roomArt[run.index]!);
  stepBodyLife(b);
  const next = pickAnim(b, inp);
  if (next !== anim) {
    anim = next;
    animT = 0;
  } else animT += DT;
}

/** Lo que el cuerpo deja en el mundo: polvo al correr y al resbalar, agua al salir del agua. */
function stepBodyLife(b: Body): void {
  squashV += (-420 * squash - 15 * squashV) * DT;
  squash = Math.max(-0.3, Math.min(0.3, squash + squashV * DT));
  if (b.dead > 0) return;
  const amb = roomArt[run.index]!.amb;
  if (wasSwimming && !b.swimming) {
    ambient.disturb(amb, b.x, b.y, -1.6);
    shedT = 1.4;
  }
  wasSwimming = b.swimming;
  if (shedT > 0) {
    shedT -= DT;
    if (Math.random() < 0.25 * shedT) ambient.shed(b.x, b.y);
  }
  dustT -= DT;
  if (dustT > 0) return;
  if (b.onGround && Math.abs(b.vx) > 90) {
    parts.push({ x: b.x - Math.sign(b.vx) * 4, y: b.y - 1, vx: -Math.sign(b.vx) * (10 + Math.random() * 20), vy: -8 - Math.random() * 14, t: 0, life: 0.3, color: C.edge, g: 40 });
    dustT = 0.09;
  } else if (b.wallSlide !== 0 && b.vy > 30) {
    parts.push({ x: b.x + b.wallSlide * 6, y: b.y - 10, vx: -b.wallSlide * 12, vy: -6, t: 0, life: 0.35, color: C.edge, g: 0 });
    dustT = 0.07;
  }
}

function stepParticles(): void {
  parts = parts.filter((p) => {
    p.vy += p.g * DT;
    p.x += p.vx * DT;
    p.y += p.vy * DT;
    return (p.t += DT) < p.life;
  });
  shake = Math.max(0, shake - DT);
  flash = Math.max(0, flash - DT);
}

/** Animación a mostrar; si la hoja trae nado en direcciones, elige según hacia dónde va. */
function pickAnim(b: Body, inp: Input): string {
  const a = animOf(b, inp).anim;
  if (a !== 'nadar' || !meta.anims.nadarArriba) return a;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < 40) return 'nadar';
  const oct = Math.round(Math.atan2(b.vy, Math.abs(b.vx)) / (Math.PI / 4));
  return ({ [-2]: 'nadarArriba', [-1]: 'nadarDiagArriba', 0: 'nadar', 1: 'nadarDiagAbajo', 2: 'nadarAbajo' } as Record<number, string>)[oct] ?? 'nadar';
}

// ---- Dibujo ----
let scale = 3;
let ox = 0;
let oy = 0;
function fit(): void {
  const dpr = window.devicePixelRatio || 1;
  const W = Math.round(innerWidth * dpr);
  const H = Math.round(innerHeight * dpr);
  canvas.width = W;
  canvas.height = H;
  // Escala entera; se permite cortar hasta medio bloque arriba y abajo (en 1080p queda ×3).
  let s = Math.floor(Math.min(W / VW, H / (VH - TILE)));
  if (s < 1) s = Math.min(W / VW, H / VH);
  scale = s;
  ox = Math.round((W - VW * s) / 2);
  oy = Math.round((H - VH * s) / 2);
}
addEventListener('resize', fit);
fit();

/** Al píxel de pantalla más cercano: se mueve suave sin que la imagen tome píxeles del cuadro vecino. */
const snap = (v: number) => Math.round(v * scale) / scale;
const ANCHOR_X: Record<string, number> = { pared: 24, nadar: 21 };
const CENTERED = new Set(['nadarArriba', 'nadarDiagArriba', 'nadarDiagAbajo', 'nadarAbajo']);

function drawSprite(img: CanvasImageSource, name: string, f: number, x: number, y: number, flip: boolean, sq = 0): void {
  const a = meta.anims[name] ?? meta.anims.quieto!;
  const { w, h } = meta.frame;
  const centered = CENTERED.has(name);
  const ax = centered ? 16 : (ANCHOR_X[name] ?? meta.anchor.x);
  const ay = centered ? 17 : h;
  const yy = centered ? y - BODY_H / 2 : y;
  const dx = snap(flip ? x - (w - 1 - ax) : x - ax);
  ctx.save();
  if (sq !== 0 && !centered) {
    // Se estira y se aplasta desde los pies, conservando el volumen.
    ctx.translate(x, y);
    ctx.scale(1 - sq * 0.6, 1 + sq);
    ctx.translate(-x, -y);
  }
  ctx.translate(dx + (flip ? w : 0), snap(yy - ay));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(img, f * w, a.row * h, w, h, 0, 0, w, h);
  ctx.restore();
}

function frameOf(b: Body): number {
  const a = meta.anims[anim];
  if (!a) return 0;
  if (anim === 'salto') return animOf(b, lastInput).frame ?? 2;
  if (anim === 'pared') return b.stamina < 30 ? 2 : b.vy !== 0 ? 1 : 0;
  if (anim === 'estirarse') return Math.min(a.count - 1, Math.floor(animT * a.fps));
  if (anim === 'quieto') {
    const blink = Math.floor(animT * 10) % 37 === 0 && animT > 1;
    return blink ? 4 : Math.floor(animT * a.fps) % 4;
  }
  return Math.floor(animT * a.fps) % a.count;
}

function drawLayers(roomF: number, px: number, py: number): void {
  for (const L of LAYERS) {
    const sy = L.img.height - VH - roomF * VH * L.depth + ((py - VH / 2) / VH) * L.margin * 0.5;
    const sx = L.margin + ((px - VW / 2) / (VW / 2)) * L.margin * 0.6;
    ctx.drawImage(L.img, -snap(sx), -snap(Math.max(0, Math.min(L.img.height - VH, sy))));
  }
}

function drawFog(y: number, speed: number, alpha: number, now: number): void {
  const w = imgFog.width;
  const off = -((now * speed) % w);
  ctx.globalAlpha = alpha;
  for (let x = off - w; x < VW; x += w) ctx.drawImage(imgFog, x, y);
  ctx.globalAlpha = 1;
}

function glow(x: number, y: number, r: number, color: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  ctx.globalAlpha = a;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function diamond(x: number, y: number, r: number, fill: string, light: string): void {
  for (let j = -r; j <= r; j++) {
    const w = r - Math.abs(j);
    ctx.fillStyle = j < 0 ? light : fill;
    ctx.fillRect(Math.round(x - w), Math.round(y + j), w * 2 + 1, 1);
  }
}

function drawItems(index: number, data: RoomData, now: number, dy: number): void {
  for (const c of data.fragments) {
    if (run.got.has(fragmentKey(index, c))) continue;
    const x = c.cx * TILE + 8, y = c.cy * TILE + 8 + Math.sin(now * 3 + c.cx) * 1.5 + dy;
    glow(x, y, 14, C.amber, 0.35);
    diamond(x, y, 4, C.amber, '#FFD27A');
    ctx.fillStyle = C.white;
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - 2, 1, 1);
  }
  data.crystals.forEach((c, i) => {
    const x = c.cx * TILE + 8, y = c.cy * TILE + 8 + Math.sin(now * 2 + i) * 1 + dy;
    const t = index === run.index ? (run.crystalT[i] ?? 0) : 0;
    if (t > 0) {
      // Usado: solo el contorno, que se va llenando hasta volver.
      ctx.globalAlpha = 0.35 + 0.4 * (1 - t / CRYSTAL_BACK);
      ctx.strokeStyle = C.magenta;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(x) - 3.5, Math.round(y) - 3.5, 7, 7);
      ctx.globalAlpha = 1;
      return;
    }
    glow(x, y, 20, C.magenta, 0.45);
    diamond(x, y, 6, C.magenta, '#FF9BE4');
    ctx.fillStyle = C.white;
    ctx.fillRect(Math.round(x) - 2, Math.round(y) - 3, 1, 2);
  });
  if (data.flag) {
    const x = data.flag.cx * TILE + 4, base = (data.flag.cy + 1) * TILE + dy;
    ctx.fillStyle = C.white;
    ctx.fillRect(x, base - 28, 2, 28);
    for (let i = 0; i < 14; i++) {
      const wave = Math.round(Math.sin(now * 5 - i * 0.5) * 1.5);
      ctx.fillStyle = i < 2 ? C.white : C.green;
      ctx.fillRect(x + 2 + i, base - 27 + wave, 1, 9);
    }
    glow(x + 8, base - 22, 26, C.green, 0.25);
  }
}

function drawWater(data: RoomData, art: RoomArt, dy: number): void {
  const room = data.room;
  ambient.drawPools(ctx, art.amb, dy, C.water, C.surface);
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (cellAt(room, x, y) !== '~') continue;
      if (cellAt(room, x, y - 1) !== '~') continue; // la superficie va con resortes (ambiente)
      ctx.fillStyle = C.water;
      ctx.fillRect(x * TILE, y * TILE + dy, TILE, TILE);
      ctx.fillStyle = C.waterDeep;
      ctx.fillRect(x * TILE, y * TILE + dy, TILE, TILE);
    }
}

let acc = 0;
let last = performance.now();
let hudKey = '';
function frame(now: number): void {
  acc = Math.min(acc + (now - last) / 1000, DT * 5);
  last = now;
  while (acc >= DT) {
    tick();
    acc -= DT;
  }
  const alpha = acc / DT;
  const t = now / 1000;
  const b = run.body;
  const px = prevPos.x + (b.x - prevPos.x) * alpha;
  const py = prevPos.y + (b.y - prevPos.y) * alpha;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const sk = shake > 0 ? shake * 14 : 0;
  ctx.setTransform(scale, 0, 0, scale, ox + (Math.random() - 0.5) * sk * scale, oy + (Math.random() - 0.5) * sk * scale);

  // Paso de sala: la cámara sube; la sala de abajo baja y la nueva entra desde arriba.
  const e = shift ? 1 - Math.pow(1 - shift.t, 3) : 1;
  const roomF = shift ? shift.from + e : run.index;
  drawLayers(roomF, shift ? VW / 2 : px, shift ? VH / 2 : py);
  const amb = roomArt[run.index]!.amb;
  const camX = shift || mode === 'title' ? 0 : px - VW / 2;
  ambient.drawFar(ctx, amb, camX, 0);
  // Velo de niebla: empuja todo el fondo hacia atrás, para que lo que se pisa se lea primero.
  ctx.fillStyle = `rgba(16, 37, 89, ${ambient.veil().toFixed(3)})`;
  ctx.fillRect(0, 0, VW, VH);
  drawFog(VH * 0.35, 5, 0.5, t);
  ambient.drawBack(ctx, amb, 0);
  // Polvo en el aire, detrás de los bloques.
  ctx.fillStyle = 'rgba(92, 139, 255, 0.35)';
  for (const m of motes) {
    const x = (m.x + t * 6 * m.s) % VW, y = (m.y + t * 9 * m.s) % VH;
    ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
  }

  if (shift) {
    const dyOld = e * VH, dyNew = (e - 1) * VH;
    ctx.drawImage(roomArt[shift.from]!.canvas, 0, dyOld);
    drawLife(roomArt[shift.from]!, t, dyOld, null);
    drawWater(ROOMS[shift.from]!, roomArt[shift.from]!, dyOld);
    ctx.drawImage(roomArt[run.index]!.canvas, 0, dyNew);
    drawLife(roomArt[run.index]!, t, dyNew, null);
    drawItems(run.index, ROOMS[run.index]!, t, dyNew);
    drawWater(ROOMS[run.index]!, roomArt[run.index]!, dyNew);
  } else {
    const data = ROOMS[run.index]!;
    ctx.drawImage(roomArt[run.index]!.canvas, 0, 0);
    drawLife(roomArt[run.index]!, t, 0, mode === 'play' && b.dead <= 0 ? { x: px, y: py, vx: b.vx } : null);
    drawItems(run.index, data, t, 0);
    if (mode !== 'title') {
      for (const p of trail) {
        ctx.globalAlpha = p.t * 2;
        drawSprite(sheetOff, 'dash', 1, p.x, p.y, p.flip);
      }
      ctx.globalAlpha = 1;
      drawCharacter(b, px, py);
    }
    drawWater(data, roomArt[run.index]!, 0);
    ctx.fillStyle = 'rgba(242, 242, 242, 0.55)';
    for (const bb of bubbles) ctx.fillRect(Math.round(bb.x), Math.round(bb.y), 1, 1);
    ambient.drawFront(ctx, amb, 0, mode === 'play' && b.dead <= 0 ? { x: px, y: py, vx: b.vx, vy: b.vy } : null);
  }
  for (const p of parts) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  }
  ctx.globalAlpha = 1;
  drawFog(VH - 70, 11, 0.55, t);
  ambient.drawMood(ctx);
  if (flash > 0) {
    // Tope de 0,08 de luz: por debajo del cambio que cuenta como destello peligroso.
    ctx.fillStyle = `rgba(242, 242, 242, ${Math.min(0.08, flash * 0.7)})`;
    ctx.fillRect(0, 0, VW, VH);
  }

  if (mode !== 'title') {
    const key = `${run.index}|${run.got.size}|${run.deaths}|${Math.floor(run.time)}`;
    if (key !== hudKey) {
      hudKey = key;
      $('hud-room').textContent = `Sala ${run.index + 1} de ${ROOMS.length}`;
      $('hud-frag-n').textContent = `${run.got.size} / ${TOTAL}`;
      $('hud-deaths').textContent = `Muertes ${run.deaths}`;
      $('hud-time').textContent = fmtTime(run.time);
    }
  }
  requestAnimationFrame(frame);
}

function drawCharacter(b: Body, px: number, py: number): void {
  if (b.dead > 0) {
    // Muerte: si la hoja ya trae daño y morir, se usan; si no, alcanza con el estallido de píxeles.
    const since = 0.5 - b.dead;
    const flip = b.facing < 0;
    if (meta.anims.dano && since < 0.1) drawSprite(sheet, 'dano', since < 0.05 ? 0 : 1, deathAt.x, deathAt.y + BODY_H / 2, flip);
    else if (meta.anims.morir && since < 0.45) drawSprite(sheet, 'morir', Math.min(5, Math.floor((since - 0.1) / 0.06)), deathAt.x, deathAt.y + BODY_H / 2, flip);
    return;
  }
  const img = b.dashes > 0 ? sheet : sheetOff;
  // Cansado: parpadea para avisar que se va a soltar.
  if (b.grabbing && b.stamina < 30 && Math.floor(performance.now() / 90) % 2 === 0) return;
  drawSprite(img, anim, frameOf(b), px, py, b.facing < 0, Math.abs(squash) > 0.015 ? squash : 0);
}

requestAnimationFrame(frame);
// Para las pruebas de punta a punta.
(window as unknown as { __risco: unknown }).__risco = {
  get mode() {
    return mode;
  },
  get run() {
    return run;
  },
  get paused() {
    return paused;
  },
  /** Estirado del cuerpo (+ estirado, - aplastado), para las pruebas. */
  get squash() {
    return squash;
  },
  /** Clima (pruebas y capturas): `ambient.forceRain = 1` fija la lluvia. */
  ambient,
  /** Ir directo a una sala (pruebas y capturas). */
  goto(i: number) {
    if (mode !== 'play') start();
    run = newRun(ROOMS, i);
    prevPos = { x: run.body.x, y: run.body.y };
    showRoomName();
  },
};
