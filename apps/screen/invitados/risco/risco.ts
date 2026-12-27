// RISCO (beta), un jugador. Corre como juego invitado de RASTER (D-016): escucha el teclado, los
// botones del celular (que RASTER convierte en teclas del teclado numérico) y el mando (eventos
// "raster-pad"). Abierto solo, en el navegador, también lee el mando directo.
//
// La física y las reglas están en packages/games/risco/ (probadas); esto dibuja y junta la entrada.
// Fluidez: la física va a 60 pasos fijos y el dibujo interpola entre el paso anterior y el actual,
// a la frecuencia de la pantalla; todo se dibuja en la pantalla grande con escala entera, así el
// personaje se mueve en pasos de un píxel de pantalla, no de un píxel del juego.

import './risco.css';
import { animOf, BODY_H, cellAt, DT, isSolid, NO_INPUT, TILE, type Anim, type Body, type Input } from '../../../../packages/games/risco/physics.ts';
import { CRYSTAL_BACK, fragmentKey, type RoomData } from '../../../../packages/games/risco/game.ts';
import { COLS, ROWS } from '../../../../packages/games/risco/levels.ts';
import { buildTower, CHUNKS, CRUMBLE, heightOf, newTowerRun, tickTower, TIDE, TOWER_ROWS, ZONES, type Tower, type TowerEvent, type TowerRun } from '../../../../packages/games/risco/tower.ts';
import {
  BIOME_NAME,
  buildWorld,
  FIRE_ON,
  FIRE_PERIOD,
  fireOn,
  newWorldRun,
  tickWorld,
  worldDepth,
  worldFragmentKey,
  worldFragments,
  WORLD_H,
  WORLD_W,
  type Biome,
  type World,
  type WorldEvent,
  type WorldRun,
} from '../../../../packages/games/risco/world.ts';
import type { SpaceMap } from '@raster/shared';
import { Pads, type PadButton } from '../../input/pads.ts';
import { Ambient, buildAmbient, type RoomAmbient, type Who } from './ambiente.ts';
import { riscoSounds, Sfx } from '../../audio/sfx.ts';
import { DECOR_THEMES, placeDecor, type DecorTheme, type Piece } from '../../../../packages/games/risco/decor.ts';
import type { Cell } from '../../../../packages/games/risco/game.ts';
import { drawDecor, paintDecor } from './fichas.ts';
import { LIGHT_COLOR, paintRock, type RockLight } from './piedra.ts';
import { buildVolume, ledges, type Ledge, type Volume } from './volumen.ts';
import { Shake, SHAKE } from '../../../../packages/brand/shake.ts';

const BASE = '../../risco/';
const VW = COLS * TILE;
const VH = ROWS * TILE;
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
type LayerImg = CanvasImageSource & { width: number; height: number };
type Layer = LayerMeta & { img: LayerImg };
const LAYER_NAMES = ['lejos', 'medio', 'cerca'] as const;
/** Los fondos de un bioma: se piden al entrar por primera vez (el de Noche, al abrir). */
const layerCache = new Map<Biome, Layer[]>();
const layerWait = new Map<Biome, Promise<void>>();
function loadLayers(biome: Biome): Promise<void> {
  let w = layerWait.get(biome);
  if (!w) {
    w = Promise.all(LAYER_NAMES.map((n) => loadImage(`${BASE}fondo/${biome}-${n}.png`))).then((imgs) => {
      layerCache.set(biome, imgs.map((img, i) => ({ img, ...fondo.layers[LAYER_NAMES[i]!] })));
    });
    layerWait.set(biome, w);
  }
  return w;
}
const [sheet, imgFog] = await Promise.all([loadImage(`${BASE}personaje-blanco.png`), loadImage(`${BASE}fondo/niebla.png`), loadLayers('noche')]);
// Los otros tres llegan después, sin demorar la portada; si uno falla, ese bioma usa el de Noche.
for (const b of ['selva', 'brasa', 'neon'] as const) loadLayers(b).catch(() => undefined);
const layersFor = (biome: Biome): readonly Layer[] => layerCache.get(biome) ?? layerCache.get('noche')!;

// ---- Biomas del mundo abierto (D-066): cada uno mezcla un color de la marca con negro ----
// Las reglas no cambian: peligro rojo, fragmento ámbar, cristal magenta, visor verde.
interface Palette {
  edge: string;
  edgeDim: string;
  /** Velo de niebla y polvo del aire. */
  veil: [number, number, number];
  mote: string;
  /** Corrientes: las rayitas que suben. */
  draft: string;
  /** Luz del aire (haces, faroles lejanos) y hierro o raíz de lo que cuelga: claro y oscuro. */
  light: [number, number, number];
  hang: [string, string];
}
const PALETTE: Record<Biome, Palette> = {
  noche: { edge: C.edge, edgeDim: C.edgeDim, veil: [16, 37, 89], mote: 'rgba(92, 139, 255, 0.35)', draft: 'rgba(242, 242, 242, 0.55)', light: [92, 139, 255], hang: ['#193B8C', '#0F2457'] },
  selva: { edge: '#00B35D', edgeDim: '#00733C', veil: [0, 44, 26], mote: 'rgba(0, 191, 100, 0.4)', draft: 'rgba(0, 255, 133, 0.55)', light: [89, 217, 102], hang: ['#00733C', '#00401F'] },
  brasa: { edge: '#BF8418', edgeDim: '#73500E', veil: [56, 20, 12], mote: 'rgba(255, 132, 45, 0.5)', draft: 'rgba(255, 176, 32, 0.55)', light: [255, 124, 53], hang: ['#59380F', '#33200A'] },
  neon: { edge: '#858585', edgeDim: '#555555', veil: [36, 14, 48], mote: 'rgba(92, 139, 255, 0.4)', draft: 'rgba(92, 139, 255, 0.7)', light: [174, 100, 229], hang: ['#4A4F66', '#262833'] },
};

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
  biome: Biome;
  pal: Palette;
  /** Corrientes (columnas de celdas '!'), superficie de la lava y chorros de fuego ('f'). */
  drafts: { x: number; y0: number; y1: number }[];
  lava: { x: number; y: number }[];
  jets: { cx: number; y0: number; y1: number }[];
  /** Vista 2.5D: el costado (bloques enteros), la tapa (su borde de arriba o de abajo) y el filo de atrás. */
  depth?: { side: HTMLCanvasElement; cap: HTMLCanvasElement; rim: HTMLCanvasElement; dirKey: string };
  data: RoomData;
  /** Las capas hacia el fondo, lo que sostiene las repisas y la luz del aire (D-123). */
  vol: Volume;
  /** Fichas del bioma (D-041): estilo de los bordes y piezas que decoran. */
  theme: DecorTheme;
  decor: Piece[];
}
/** Vista 2.5D: costado y tapa de los bloques (el color del bioma mezclado con negro: 22 % y 35 %). */
const SIDE_COLORS: Record<Biome, [string, string]> = {
  noche: ['#0A1838', '#163173'],
  selva: ['#00381D', '#00592F'],
  brasa: ['#382707', '#593E0B'],
  neon: ['#1B1F2B', '#2F3548'],
};
/** Lo que alumbra la roca de la sala: faroles, braseros, letreros, hongos, lava y chorros de fuego. */
function rockLights(room: RoomData['room'], decor: readonly Piece[]): RockLight[] {
  const out: RockLight[] = [];
  for (const p of decor) {
    const x = p.cx * TILE + 8, y = p.cy * TILE;
    if (p.kind === 'farol') out.push({ x, y: y - 22, r: 92, color: LIGHT_COLOR.blanco, k: 0.75 });
    else if (p.kind === 'fogata') out.push({ x, y: y - 10, r: 96, color: LIGHT_COLOR.ambar, k: 0.5 });
    else if (p.kind === 'letrero') out.push({ x: x + 8, y: y + TILE + 12, r: 80, color: LIGHT_COLOR.azul, k: 0.7 });
    else if (p.kind === 'hongoLuz') out.push({ x, y: y - 4, r: 34, color: LIGHT_COLOR.verde, k: 0.5 });
  }
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const ch = cellAt(room, x, y);
      if (ch === '=' && cellAt(room, x, y - 1) !== '=' && x % 2 === 0) out.push({ x: x * TILE + 8, y: y * TILE, r: 60, color: LIGHT_COLOR.rojo, k: 0.42 });
      else if (ch === 'f' && cellAt(room, x, y + 1) !== 'f') out.push({ x: x * TILE + 8, y: y * TILE + 6, r: 54, color: LIGHT_COLOR.rojo, k: 0.5 });
    }
  return out;
}
/** Lo que un tramo de la torre necesita saber del resto para que no se noten las juntas. */
interface TallCtx {
  /** Fila de la torre en la que empieza el tramo. */
  top: number;
  solid(x: number, y: number): boolean;
  /** Luces de toda la torre (px desde arriba) y sus repisas. */
  lamps: readonly RockLight[];
  ledges: readonly Ledge[];
  /** Bioma del tramo de arriba, si es otro: entra deshilachado en el borde de este. */
  above?: Biome;
}

/** Roca y volumen de unas filas de la torre, con filas de sobra a los dos lados para que la luz y la textura sigan. */
function paintTall(tall: TallCtx, rows: number, biome: Biome, seed: number): { face: HTMLCanvasElement; vol: Volume } {
  // Empieza en una fila múltiplo de 8, para que la textura (128 px) no se corte.
  const pad = 16 + (tall.top % 8), row0 = tall.top - pad, all = rows + pad + 8;
  const big = document.createElement('canvas');
  big.width = VW;
  big.height = all * TILE;
  const at = (x: number, y: number) => tall.solid(x, y + row0);
  const lamps = tall.lamps.map((l) => ({ ...l, y: l.y - row0 * TILE })).filter((l) => l.y > -l.r && l.y < big.height + l.r);
  paintRock(big.getContext('2d')!, COLS, all, TILE, at, biome, seed, lamps);
  const face = document.createElement('canvas');
  face.width = VW;
  face.height = rows * TILE;
  face.getContext('2d')!.drawImage(big, 0, -pad * TILE);
  return { face, vol: buildVolume(big, COLS, all, TILE, at, biome, seed, lamps, { row0, pad, rows, total: TOWER_ROWS, ledges: tall.ledges }) };
}

/** Pone `over` sobre el borde de arriba de `c`, cada vez con menos puntos hacia abajo (tramado). */
function fray(c: HTMLCanvasElement, over: HTMLCanvasElement): void {
  const h = over.height, m = document.createElement('canvas');
  m.width = c.width;
  m.height = h;
  const g = m.getContext('2d')!, bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < h; y++) for (let x = 0; x < c.width; x++) if ((bayer[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 < 1 - y / h) g.fillRect(x, y, 1, 1);
  const o = c.getContext('2d')!;
  o.globalCompositeOperation = 'destination-out';
  o.drawImage(m, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.drawImage(over, 0, 0);
  o.globalCompositeOperation = 'source-over';
  o.drawImage(m, 0, 0);
}

function prerender(data: RoomData, seed: number, biome: Biome = 'noche', avoid: readonly Cell[] = [], tall?: TallCtx): RoomArt {
  const pal = PALETTE[biome];
  const theme = DECOR_THEMES[biome];
  const blades: Blade[] = [];
  const vines: Vine[] = [];
  const c = document.createElement('canvas');
  c.width = VW;
  c.height = VH;
  const g = c.getContext('2d')!;
  const room = data.room;
  const solid = (x: number, y: number) => cellAt(room, x, y) === '#' && y < ROWS;
  // Fichas del bioma: dónde van se decide antes, porque las luces tiñen la roca.
  const decor = placeDecor(data, biome, seed, avoid);
  let vol: Volume;
  if (tall) {
    const own = paintTall(tall, ROWS, biome, seed);
    vol = own.vol;
    if (tall.above) {
      const next = paintTall(tall, 4, tall.above, seed);
      fray(own.face, next.face);
      vol.slabs.forEach((s, i) => fray(s.img, next.vol.slabs[i]!.img));
    }
    g.drawImage(own.face, 0, 0);
  } else {
    const lamps = rockLights(room, decor);
    paintRock(g, COLS, ROWS, TILE, solid, biome, seed, lamps);
    vol = buildVolume(c, COLS, ROWS, TILE, solid, biome, seed, lamps);
  }
  // Lo que nace en los bordes: pasto arriba y raíces abajo.
  let r = seed * 9973;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (!solid(x, y)) continue;
      const X = x * TILE, Y = y * TILE;
      if (!solid(x, y - 1) && y > 0) {
        // Pasto (solo con aire o enredadera encima): matas más altas en algunos tramos, flores sueltas.
        const tall = rnd() < 0.35;
        const above = cellAt(room, x, y - 1);
        if (above === '.' || above === 'H')
          for (let i = 0; i < TILE; i++) {
            if (rnd() < (tall ? 0.75 : 0.5) * Math.min(1, theme.grass) || (theme.grass > 1 && rnd() < theme.grass - 1)) blades.push({ x: X + i, y: Y, h: 1 + Math.floor(rnd() * (tall ? 6 : 3)), ph: rnd() * 6.28, flower: tall && rnd() < 0.06 });
          }
      }
      if (!solid(x, y + 1) && y < ROWS - 1) {
        if (rnd() < 0.4 * theme.roots && cellAt(room, x, y + 1) === '.') vines.push({ x: X + Math.floor(rnd() * TILE), y: Y + TILE, len: 4 + Math.floor(rnd() * 26), ph: rnd() * 6.28 });
      }
    }
  // El estilo de los bordes y lo quieto de cada ficha.
  paintDecor(g, data, decor, theme.edge, pal);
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
        for (let i = 0; i < 4; i++) {
          const h = 7 + ((x * 5 + i * 3) % 4);
          for (let k = 0; k < h; k++) {
            const w = Math.max(1, Math.round(4 * (1 - k / h))), px = X + i * 4 + ((4 - w) >> 1);
            g.fillStyle = k < 2 ? '#80162B' : C.red;
            g.fillRect(px, Y + 15 - k, w, 1);
            if (k >= 2 && w > 1) {
              // La cara que mira a la luz, más clara; la otra, en sombra.
              g.fillStyle = '#FF8096';
              g.fillRect(px, Y + 15 - k, 1, 1);
              g.fillStyle = '#B31F3B';
              g.fillRect(px + w - 1, Y + 15 - k, 1, 1);
            }
          }
          g.fillStyle = '#F9BDC6';
          g.fillRect(X + i * 4 + 1, Y + 16 - h, 1, 1);
        }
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
  // Lo del mundo abierto: hongos y resortes, enredaderas, lava, la puerta, corrientes y boquillas.
  const drafts: RoomArt['drafts'] = [];
  const lava: RoomArt['lava'] = [];
  const jets: RoomArt['jets'] = [];
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const ch = cellAt(room, x, y);
      const X = x * TILE, Y = y * TILE;
      if (ch === 'b') {
        if (biome === 'neon') {
          // Resorte: base oscura, espiral gris y tapa blanca.
          g.fillStyle = '#262626';
          g.fillRect(X + 1, Y + 12, 14, 4);
          g.fillStyle = '#858585';
          for (let k = 0; k < 3; k++) g.fillRect(X + 3 + (k % 2), Y + 5 + k * 2, 10, 1);
          g.fillStyle = C.white;
          g.fillRect(X + 1, Y + 2, 14, 2);
          g.fillStyle = C.blueText;
          g.fillRect(X + 2, Y + 1, 12, 1);
        } else {
          // Hongo: tallo con sombra, sombrero en cúpula con pintas y láminas debajo.
          g.fillStyle = '#858585';
          g.fillRect(X + 6, Y + 8, 4, 8);
          g.fillStyle = '#5A5A5A';
          g.fillRect(X + 8, Y + 8, 2, 8);
          g.fillRect(X + 5, Y + 15, 6, 1);
          const rows = [6, 10, 12, 14, 16, 16];
          rows.forEach((w, k) => {
            g.fillStyle = k < 2 ? C.white : k < 5 ? pal.edge : pal.edgeDim;
            g.globalAlpha = k < 2 ? 0.8 : 1;
            g.fillRect(X + 8 - w / 2, Y + 2 + k, w, 1);
            g.globalAlpha = 1;
            if (k < 1) return;
            g.fillStyle = pal.edge;
            g.fillRect(X + 9, Y + 2 + k, w / 2 - 1, 1);
            g.fillStyle = pal.edgeDim;
            g.fillRect(X + 8 + w / 2 - 2, Y + 2 + k, 2, 1);
          });
          g.fillStyle = 'rgba(0, 0, 0, 0.55)';
          for (let i = 2; i < 14; i += 2) g.fillRect(X + i, Y + 8, 1, 1);
          g.fillStyle = C.white;
          g.fillRect(X + 3, Y + 5, 2, 1);
          g.fillRect(X + 9, Y + 4, 2, 1);
          g.fillRect(X + 7, Y + 6, 1, 1);
        }
      } else if (ch === 'H') {
        // Enredadera: dos tallos trenzados y hojas de distinto tamaño a los dos lados.
        const wave = (yy: number, k: number) => Math.round(Math.sin((yy * 0.09 + x * 0.7 + seed) * 1.3 + k) * 2.2);
        for (let j = 0; j < TILE; j++) {
          const yy = Y + j;
          g.fillStyle = '#00401F';
          g.fillRect(X + 7 + wave(yy, 2.4), yy, 2, 1);
          g.fillStyle = '#00733C';
          g.fillRect(X + 7 + wave(yy, 0), yy, 2, 1);
          g.fillStyle = '#00A656';
          g.fillRect(X + 7 + wave(yy, 0), yy, 1, 1);
        }
        for (let k = 0; k < 4; k++) {
          const s = k % 2 ? 1 : -1, yy = Y + 1 + k * 4, big = (x * 7 + y * 5 + k * 3) % 4;
          const ax = X + 8 + wave(yy, 0) + s * 2, len = 2 + (big > 1 ? 2 : big);
          for (let i = 0; i < len; i++) {
            const tall = i === 0 || i === len - 1 ? 1 : 2;
            g.fillStyle = i < len / 2 ? '#00733C' : '#00B35D';
            g.fillRect(s > 0 ? ax + i : ax - 1 - i, yy + (i >> 1), 1, tall);
          }
          if (big === 3) {
            g.fillStyle = C.green;
            g.fillRect(s > 0 ? ax + len - 2 : ax - len + 1, yy + ((len - 2) >> 1), 1, 1);
          }
        }
      } else if (ch === '=') {
        // Lava: roja y viva arriba, más oscura y con costra hacia el fondo.
        let deep = 0;
        while (cellAt(room, x, y - deep - 1) === '=') deep++;
        const steps = ['#FF2D55', '#D92648', '#B31F3B', '#80162B', '#591020'];
        for (let j = 0; j < TILE; j++)
          for (let i = 0; i < TILE; i++) {
            const px = X + i, py = Y + j, down = deep * TILE + j;
            const swirl = Math.sin(px * 0.13 + Math.sin(py * 0.31 + px * 0.05) * 1.8) + Math.sin(py * 0.42 - px * 0.07);
            const lv = down / 9 + swirl * 0.45 + ((px + py) % 2) * 0.35;
            g.fillStyle = swirl > 1.45 && down > 3 ? '#330911' : steps[Math.max(0, Math.min(4, Math.floor(lv)))]!;
            g.fillRect(px, py, 1, 1);
          }
        if (cellAt(room, x, y - 1) !== '=') lava.push({ x: X, y: Y });
      } else if (ch === 'G') {
        // Puerta de los sellos: barrotes claros sobre fondo oscuro.
        g.fillStyle = 'rgba(4, 9, 20, 0.85)';
        g.fillRect(X, Y, TILE, TILE);
        g.fillStyle = '#5A5A5A';
        g.fillRect(X + 3, Y, 2, TILE);
        g.fillRect(X + 11, Y, 2, TILE);
        g.fillStyle = C.white;
        g.fillRect(X + 3, Y, 1, TILE);
        g.fillRect(X + 11, Y, 1, TILE);
        if (y % 4 === 0) {
          g.fillStyle = '#858585';
          g.fillRect(X, Y + 7, TILE, 2);
        }
      } else if (ch === 'f' && cellAt(room, x, y + 1) !== 'f') {
        // Boquilla del chorro (abajo de la columna): metal oscuro con filo rojo.
        let y0 = y;
        while (cellAt(room, x, y0 - 1) === 'f') y0--;
        jets.push({ cx: x, y0: y0 * TILE, y1: (y + 1) * TILE });
        g.fillStyle = '#262626';
        g.fillRect(X + 3, Y + 11, 10, 5);
        if (!solid(x, y + 1)) {
          // Sin piso debajo: la sostiene su caño de gas, que se pierde hacia abajo.
          for (let k = 0; k < 56; k++) {
            g.globalAlpha = 1 - k / 56;
            g.fillStyle = k % 14 < 3 ? '#4A4A4A' : '#1C1C1C';
            g.fillRect(X + (k % 14 < 3 ? 5 : 6), Y + 16 + k, k % 14 < 3 ? 6 : 4, 1);
          }
          g.globalAlpha = 1;
        }
        g.fillStyle = C.red;
        g.fillRect(X + 3, Y + 11, 10, 1);
      }
      if (ch === '!' && (y === 0 || cellAt(room, x, y - 1) !== '!')) {
        let y1 = y;
        while (y1 + 1 < ROWS && cellAt(room, x, y1 + 1) === '!') y1++;
        drafts.push({ x: X, y0: Y, y1: (y1 + 1) * TILE });
      }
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
  return { canvas: c, blades, vines, water, amb: buildAmbient(data, seed, vines, pal.light, pal.hang), biome, pal, drafts, lava, jets, data, theme, decor, vol };
}

/** Siluetas para la vista 2.5D. La tapa es el borde que mira hacia donde va el fondo (arriba si se ve desde abajo… al revés). */
function depthMasks(art: RoomArt): NonNullable<RoomArt['depth']> {
  const up = depthDir.y <= 0, right = depthDir.x >= 0;
  const dirKey = `${up}${right}`;
  if (art.depth?.dirKey === dirKey) return art.depth;
  const room = art.data.room;
  const [sideC, capC] = SIDE_COLORS[art.biome];
  const solidAt = (x: number, y: number) => y >= 0 && y < ROWS && isSolid(cellAt(room, x, y));
  const mk = (color: string, kind: 'side' | 'cap' | 'rim') => {
    const c = document.createElement('canvas');
    c.width = VW;
    c.height = VH;
    const g = c.getContext('2d')!;
    g.fillStyle = color;
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        if (!solidAt(x, y)) continue;
        const X = x * TILE, Y = y * TILE;
        const capOpen = !solidAt(x, up ? y - 1 : y + 1);
        const sideOpen = !solidAt(right ? x + 1 : x - 1, y);
        if (kind === 'side') g.fillRect(X, Y, TILE, TILE);
        else if (kind === 'cap') {
          if (capOpen) g.fillRect(X, up ? Y : Y + TILE - 1, TILE, 1);
        } else {
          if (capOpen) g.fillRect(X, up ? Y : Y + TILE - 1, TILE, 1);
          if (sideOpen) g.fillRect(right ? X + TILE - 1 : X, Y, 1, TILE);
        }
      }
    return c;
  };
  art.depth = { side: mk(sideC, 'side'), cap: mk(capC, 'cap'), rim: mk(art.pal.edge, 'rim'), dirKey };
  return art.depth;
}

/** Los dibujos de las salas: cada uno se hace la primera vez que se pide, no todos al abrir. */
class Arts {
  private made: (RoomArt | undefined)[];
  constructor(readonly length: number, private make: (i: number) => RoomArt) {
    this.made = new Array<RoomArt | undefined>(length);
  }
  get(i: number): RoomArt {
    return (this.made[i] ??= this.make(i));
  }
  /** Se vuelve a dibujar la próxima vez que se pida. */
  forget(i: number): void {
    this.made[i] = undefined;
  }
  /** Adelanta una sala que falte; false si ya están todas. */
  warm(): boolean {
    const i = this.made.findIndex((a) => !a);
    if (i < 0 || i >= this.length) return false;
    this.get(i);
    return true;
  }
}

// ---- El nivel sale de la pared: el mapa del espacio lo da el servidor de RASTER ----
let spaceMap: SpaceMap | null = null;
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

// ---- La Subida (D-124): una torre continua. Se dibuja por tramos de una pantalla de alto (0 arriba) ----
let tower: Tower = buildTower(null, 1);
let chunks: RoomData[] = [];
let towerArt = new Arts(0, () => prerender(tower.data, 1));
const chunkBiome = (i: number): Biome => ZONES[Math.min(ZONES.length - 1, Math.floor((CHUNKS - 1 - i) / 2))]!.biome;
function newLevel(seed: number): void {
  tower = buildTower(spaceMap, seed);
  const { room, fragments, crystals, flag } = tower.data;
  const own = (i: number, list: readonly Cell[]) => list.filter((c) => Math.floor(c.cy / ROWS) === i).map((c) => ({ cx: c.cx, cy: c.cy - i * ROWS }));
  chunks = Array.from({ length: CHUNKS }, (_, i) => ({
    name: '',
    room: { w: COLS, h: ROWS, cells: room.cells.slice(i * ROWS, (i + 1) * ROWS), spawn: { x: 0, y: 0 }, open: { up: true, down: i < CHUNKS - 1 } },
    fragments: own(i, fragments),
    crystals: own(i, crystals),
    flag: flag ? (own(i, [flag])[0] ?? null) : null,
  }));
  const seedOf = (i: number) => seed * 13 + Math.floor((CHUNKS - 1 - i) / 2) + 1;
  const solid = (x: number, y: number) => y >= TOWER_ROWS || (y >= 0 && cellAt(room, x, y) === '#');
  let ctxAll: { lamps: RockLight[]; ledges: Ledge[] } | null = null;
  towerArt = new Arts(CHUNKS, (i) => {
    ctxAll ??= {
      lamps: chunks.flatMap((c, k) => rockLights(c.room, placeDecor(c, chunkBiome(k), seedOf(k))).map((l) => ({ ...l, y: l.y + k * VH }))),
      ledges: ledges(COLS, TOWER_ROWS, solid),
    };
    const art = prerender(chunks[i]!, seedOf(i), chunkBiome(i), [], { top: i * ROWS, solid, ...ctxAll, above: i > 0 && chunkBiome(i - 1) !== chunkBiome(i) ? chunkBiome(i - 1) : undefined });
    art.amb.drips = [];
    return art;
  });
  camY = prevCamY = TOWER_ROWS * TILE - VH;
  if (worldArt.length) updateTitle();
}
/** Marcas de la Subida en este equipo. `streak` son las cumbres seguidas: cada una apura la marea. */
const MARK_KEY = 'risco-torre';
let marks = { best: 0, time: 0, tops: 0, streak: 0 };
try {
  marks = { ...marks, ...(JSON.parse(localStorage.getItem(MARK_KEY) ?? '{}') as Partial<typeof marks>) };
} catch {
  /* sin almacenamiento */
}
function saveMarks(): void {
  try {
    localStorage.setItem(MARK_KEY, JSON.stringify(marks));
  } catch {
    /* sin almacenamiento */
  }
}
/** Borde de arriba de la vista, en px de la torre: sigue al personaje con un resorte suave. */
let camY = 0, prevCamY = 0;
function stepCamera(b: Body): void {
  prevCamY = camY;
  const at = b.dead > 0 ? run.safe.y : b.y;
  // Un poco más de aire arriba que abajo; cayendo rápido, mira hacia abajo.
  const want = Math.max(0, Math.min(TOWER_ROWS * TILE - VH, at - VH * (b.vy > 260 && b.dead <= 0 ? 0.45 : 0.58)));
  camY += (want - camY) * 0.09;
  if (Math.abs(want - camY) < 0.2) camY = want;
}

// ---- Mundo abierto (D-066): nueve escenas; "Tu pared" lleva lo trazado en la pared real ----
type Game = 'mundo' | 'subida';
const GAME_KEY = 'risco-juego';
let game: Game = 'mundo';
try {
  if (localStorage.getItem(GAME_KEY) === 'subida') game = 'subida';
} catch {
  /* sin almacenamiento */
}
let world: World = buildWorld(null);
let worldRooms: RoomData[] = world.scenes.map((s) => s.data);
let worldArt = new Arts(0, () => prerender(worldRooms[0]!, 1));
let wrun: WorldRun = newWorldRun(world);
/** Hacia dónde va el fondo en la vista 2.5D (de la caja del Objeto 3D si hay). */
let depthDir = worldDepth(null);
function newWorld(): void {
  world = buildWorld(spaceMap);
  worldRooms = world.scenes.map((s) => s.data);
  const scenes = world.scenes;
  worldArt = new Arts(scenes.length, (i) => prerender(scenes[i]!.data, 101 + i * 7, scenes[i]!.biome, scenes[i]!.seals));
  depthDir = worldDepth(spaceMap);
  wrun = newWorldRun(world);
}
// Lo de la partida que está en juego, sea la subida o el mundo.
const curRooms = (): readonly RoomData[] => (game === 'mundo' ? worldRooms : chunks);
const curArts = (): Arts => (game === 'mundo' ? worldArt : towerArt);
const curIndex = (): number => (game === 'mundo' ? wrun.scene : Math.max(0, Math.min(CHUNKS - 1, Math.floor((run.body.y - 8) / VH))));
/** De alto en la torre a alto en su tramo (en el mundo ya es lo mismo). */
const localY = (y: number): number => (game === 'mundo' ? y : y - curIndex() * VH);
const curTime = (): number => (game === 'mundo' ? wrun.time : run.time);
const curBody = (): Body => (game === 'mundo' ? wrun.body : run.body);
const curArt = (): RoomArt => curArts().get(curIndex());

/** Vista 2.5D: se prende y se apaga con V o Select; pasa de una a otra en 0,6 s. */
const DEPTH_KEY = 'risco-25d';
let depthOn = false;
try {
  depthOn = localStorage.getItem(DEPTH_KEY) === 'si';
} catch {
  /* sin almacenamiento */
}
let depthE = depthOn ? 1 : 0;
function toggleDepth(): void {
  depthOn = !depthOn;
  try {
    localStorage.setItem(DEPTH_KEY, depthOn ? 'si' : 'no');
  } catch {
    /* sin almacenamiento */
  }
  updateTitle();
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
      ctx.fillStyle = k === b.h - 1 && b.h > 3 ? art.pal.edge : art.pal.edgeDim;
      ctx.fillRect(b.x + off, b.y - 1 - k + dy, 1, 1);
    }
    if (b.flower) {
      const off = Math.round(lean * Math.min(1.6, b.h / 2.5));
      ctx.fillStyle = art.biome === 'noche' ? C.blueText : art.pal.edge;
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
  if (paused) return pauseKey(e.code);
  if (e.code === 'KeyP' || e.code === 'Escape') return togglePause();
  if (e.code === 'KeyM') return sfx.setMuted(!sfx.muted);
  if (e.code === 'KeyV') return toggleDepth();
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
  if (paused) return pausePad('r', button, pressed);
  if (button === 'start') {
    if (pressed) togglePause();
    return;
  }
  if (button === 'select') {
    if (pressed) toggleDepth();
    return;
  }
  onPad('r', button, pressed);
});
if (window.parent === window)
  new Pads({
    onButton: (pad: number, button: PadButton, pressed: boolean) => {
      if (paused) pausePad(pad, button, pressed);
      else if (button === 'start') {
        if (pressed) togglePause();
      } else if (button === 'select') {
        if (pressed) toggleDepth();
      } else onPad(pad, button, pressed);
    },
  });

// ---- Pausa y sonido ----
// RISCO tiene su propia pausa, suelto o dentro de RASTER (D-172). Dentro, además, «Configuración RASTER»
// pide el menú de RASTER; mientras ese menú está abierto (`held`) todo queda quieto, y al cerrarlo se vuelve
// a donde se estaba: a esta pausa o a la partida.
const inRaster = window.parent !== window;
let paused = false;
let held = false;
let restAt = 0;
const sfx = new Sfx();
function letGo(): void {
  keys.clear();
  padHeld.clear();
  if (paused || held) sfx.setAmbience(0);
}
function setPaused(p: boolean): void {
  paused = p;
  restAt = 0;
  letGo();
  $('paused').hidden = !p;
  if (p) paintRest();
}
const askRaster = (): void => window.parent.postMessage({ raster: 'pausa', menu: true }, '*');
function togglePause(): void {
  if (mode === 'play') setPaused(!paused);
  else if (inRaster) askRaster(); // en la portada y al final no hay partida que detener
}
interface RestItem {
  name: () => string;
  run: () => void;
}
const REST: RestItem[] = [
  { name: () => 'Seguir', run: () => setPaused(false) },
  { name: () => 'Volver a empezar', run: () => (setPaused(false), start()) },
  { name: () => `Sonido: ${sfx.muted ? 'apagado' : 'prendido'}`, run: () => sfx.setMuted(!sfx.muted) },
  { name: () => `Vista 2.5D: ${depthOn ? 'prendida' : 'apagada'}`, run: () => toggleDepth() },
  ...(inRaster ? [{ name: () => 'Configuración RASTER', run: askRaster }] : []),
  { name: () => 'Salir a la portada', run: () => (setPaused(false), toTitle()) },
];
function paintRest(): void {
  $('rest').replaceChildren(
    ...REST.map((item, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      b.setAttribute('role', 'menuitem');
      b.textContent = item.name();
      b.classList.toggle('is-on', i === restAt);
      b.onclick = () => pickRest(i);
      return b;
    }),
  );
}
function pickRest(i: number): void {
  restAt = i;
  REST[i]!.run();
  if (paused) paintRest();
}
function moveRest(d: number): void {
  restAt = (restAt + d + REST.length) % REST.length;
  paintRest();
}
function pauseKey(code: string): void {
  if (held) return;
  const go = KEYMAP[code] ?? PHONE[code];
  if (code === 'KeyP' || code === 'Escape') setPaused(false);
  else if (code === 'KeyM') pickRest(2);
  else if (go === 'up' || go === 'left') moveRest(-1);
  else if (go === 'down' || go === 'right') moveRest(1);
  else if (code === 'Enter' || go === 'jump') pickRest(restAt);
}
function pausePad(pad: number | string, button: string, pressed: boolean): void {
  if (!pressed) return onPad(pad, button, false);
  if (held) return;
  if (button === 'start' || button === 'b') setPaused(false);
  else if (button === 'up' || button === 'left') moveRest(-1);
  else if (button === 'down' || button === 'right') moveRest(1);
  else if (button === 'a') pickRest(restAt);
}
addEventListener('raster-pause', (e) => {
  held = (e as CustomEvent<{ paused: boolean }>).detail.paused;
  letGo();
});
addEventListener('raster-sound', (e) => {
  const muted = (e as CustomEvent<{ muted: boolean }>).detail.muted;
  if (muted !== sfx.muted) sfx.setMuted(muted);
  if (paused) paintRest();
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
let run: TowerRun = newTowerRun(tower);
let prevPos = { x: run.body.x, y: run.body.y };
let lastInput: Input = NO_INPUT;
let anim: Anim | string = 'quieto';
let animT = 0;
let modeT = 0;
/** Paso de una sala a la otra: de 0 a 1, con la sala anterior y hacia dónde se fue (dx, dy). */
let shift: { from: number; t: number; dx: number; dy: number; len: number } | null = null;
/** Sacudida de cámara (D-095), en píxeles del juego; sin giro para no romper el píxel. */
const cam = new Shake({ maxPx: 6, maxRot: 0, maxZoom: 0 });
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
// Después de declarar todo lo que usa newLevel (si no, el arranque choca con variables sin crear).
await loadSpace();
newLevel(1 + Math.floor(Math.random() * 9999));
run = newTowerRun(tower);
newWorld();
updateTitle();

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
  if (game === 'mundo') {
    if (wrun.gateOpen) newWorld(); // la puerta vuelve a cerrarse
    else wrun = newWorldRun(world);
  } else {
    // Después de una cumbre, otra torre y la marea más rápida; si no, la misma para volver a intentar.
    if (run.finished) newLevel(tower.seed + 1);
    run = newTowerRun(tower, 1 + Math.min(5, marks.streak) * 0.12);
    camY = prevCamY = TOWER_ROWS * TILE - VH;
  }
  const b = curBody();
  b.prev = readInput(); // el salto que empieza la partida no salta
  prevPos = { x: b.x, y: b.y };
  parts = [];
  trail = [];
  shift = null;
  mode = 'play';
  modeT = 0;
  $('title').hidden = true;
  $('end').hidden = true;
  $('hud').hidden = false;
  $('hud-seals').hidden = game !== 'mundo';
  $('map').hidden = game !== 'mundo';
  enterScene();
}

/** Deja la partida y vuelve a la portada, con todo listo para otra. */
function toTitle(): void {
  start();
  mode = 'title';
  $('title').hidden = false;
  for (const id of ['hud', 'hud-seals', 'map', 'room-name']) $(id).hidden = true;
  updateTitle();
}

/** Al entrar a una sala o escena: su clima, sin lluvia en la brasa, y su nombre. */
function enterScene(): void {
  const art = curArt();
  ambient.enter(art.amb);
  ambient.forceRain = art.biome === 'brasa' || game === 'subida' ? 0 : null;
  parts = [];
  bubbles = [];
  trail = [];
  showRoomName();
  drawMap();
}

function showRoomName(): void {
  const el = $('room-name');
  el.hidden = false;
  el.textContent = game === 'mundo' ? `${world.scenes[wrun.scene]!.name} · ${BIOME_NAME[world.scenes[wrun.scene]!.biome]}` : `${ZONES[run.zone]!.name} · ${BIOME_NAME[ZONES[run.zone]!.biome]}`;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
}

/** El mapa del mundo (3 × 3): dónde se está, por dónde se pasó y qué sellos hay. */
function drawMap(): void {
  if (game !== 'mundo') return;
  const el = $('map');
  if (!el.childElementCount)
    for (let i = 0; i < WORLD_W * WORLD_H; i++) el.appendChild(document.createElement('i'));
  const cells = [...el.children] as HTMLElement[];
  for (let wy = 0; wy < WORLD_H; wy++)
    for (let wx = 0; wx < WORLD_W; wx++) {
      const c = cells[wy * WORLD_W + wx]!;
      const i = world.scenes.findIndex((s) => s.wx === wx && s.wy === wy);
      const sc = world.scenes[i];
      c.className = [
        sc && wrun.visited.has(i) ? `is-seen is-${sc.biome}` : '',
        i === wrun.scene ? 'is-here' : '',
        sc?.seals.length ? (wrun.seals.has(sc.id) ? 'has-seal is-got' : 'has-seal') : '',
        sc?.data.flag ? 'has-flag' : '',
      ].join(' ');
    }
}

const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function onEvents(ev: readonly (TowerEvent | WorldEvent)[], b: Body): void {
  sfx.playAll(riscoSounds(ev as string[]));
  for (const e of ev) {
    if (e === 'land') {
      puff(b.x, b.y, airVy > 380 ? 7 : 5);
      squashV -= Math.max(1.2, Math.min(4.8, airVy / 90));
      landT = airVy > 160 ? 0.21 : 0;
    } else if (e === 'jump' || e === 'doubleJump') {
      puff(b.x, b.y, 5);
      squashV += e === 'jump' ? 3.6 : 3;
      flipT = e === 'jump' ? 0 : 0.3;
    } else if (e === 'wallJump') {
      puff(b.x - b.facing * 6, b.y - 6, 4);
      squashV += 2.6;
    } else if (e === 'bounce') {
      puff(b.x, b.y, 6);
      squashV += 4.2;
      bounceAt = { x: Math.floor(b.x / TILE), y: Math.floor(b.y / TILE), t: 0.18 };
    } else if (e === 'splash') {
      burst(b.x, b.y - 4, 10, [C.surface, C.white], 90, 500);
      ambient.disturb(curArt().amb, b.x, localY(b.y), 2.2);
    } else if (e === 'dash') {
      cam.add(SHAKE.tap * 0.6, b.vx > 0 ? -0.4 : 0.4, 0);
      squashV -= 2.4;
    }
    else if (e === 'fragment') burst(b.x, b.y - 8, 14, [C.amber, C.white], 120, 0);
    else if (e === 'crystal') burst(b.x, b.y - 8, 16, [C.magenta, C.white], 150, 0);
    else if (e === 'seal') {
      burst(b.x, b.y - 8, 24, [C.white, C.blueText, C.white], 150, 0);
      drawMap();
      say(wrun.seals.size >= world.sealsNeeded ? 'Los tres sellos: la puerta de la cumbre se abrió' : `Sello ${wrun.seals.size} de ${world.sealsNeeded}`);
    } else if (e === 'gate') {
      // Las celdas de la puerta cambiaron: se vuelve a dibujar esa escena.
      world.scenes.forEach((sc, i) => {
        if (sc.id === 'cumbre') worldArt.forget(i);
      });
    } else if (e === 'die') {
      deathAt = { x: b.x, y: b.y - BODY_H / 2 };
      burst(deathAt.x, deathAt.y, 28, [C.white, C.white, C.blueText, C.edge], 170, 120);
      cam.add(SHAKE.big);
      // Seguridad (WCAG 2.3.1): un destello suave y como mucho uno por segundo.
      if (performance.now() - lastFlash > 1000) {
        flash = 0.12;
        lastFlash = performance.now();
      }
      trail = [];
    } else if (e === 'scene') {
      // Reaparece en otra escena (su último piso seguro): corte directo, sin deslizar.
      shift = null;
      enterScene();
    } else if (e === 'room') {
      const m = wrun.moved!, sc = world.scenes[wrun.scene]!;
      shift = { from: world.scenes.findIndex((s) => s.wx === sc.wx - m.dx && s.wy === sc.wy - m.dy), t: 0, dx: m.dx, dy: m.dy, len: 0.38 };
      enterScene();
    } else if (e === 'tide') {
      say('Sube la marea');
    } else if (e === 'zone') {
      showRoomName();
      say(run.lives > livesBefore ? 'Refugio: una vida más' : 'Refugio');
      burst(b.x, b.y - 8, 20, [C.white, C.green], 130, 60);
      cam.add(SHAKE.tap);
    } else if (e === 'crumble') {
      puff(b.x, b.y + 2, 4);
    } else if (e === 'broken') {
      for (const [k, t] of run.crumble) {
        if (t !== -DT) continue;
        const [x, y] = k.split(',').map(Number) as [number, number];
        for (let i = 0; i < 9; i++) parts.push({ x: x * TILE + 2 + (i % 3) * 6, y: y * TILE + 3 + Math.floor(i / 3) * 5, vx: (Math.random() - 0.5) * 60, vy: -30 + Math.random() * 30, t: 0, life: 0.5 + Math.random() * 0.3, color: i % 2 ? curArt().pal.edge : C.white, g: 620 });
      }
    } else if (e === 'finish' || e === 'gameOver') {
      mode = 'end';
      modeT = 0;
      if (e === 'finish') burst(b.x, b.y - 10, 40, [C.amber, C.white, C.green], 200, 60);
      $('end-title').textContent = e === 'finish' ? 'CUMBRE' : 'SIN VIDAS';
      $('end-tower').hidden = game === 'mundo';
      if (game === 'subida') {
        const record = run.best > marks.best;
        marks.best = Math.max(marks.best, run.best);
        if (e === 'finish') {
          marks.time = marks.time ? Math.min(marks.time, run.time) : run.time;
          marks.tops++;
          marks.streak++;
        } else marks.streak = 0;
        saveMarks();
        $('end-height').textContent = `${run.best} m${record ? ' · récord' : ` · récord ${marks.best} m`}`;
        $('end-again').textContent = e === 'finish' ? 'para otra torre, con la marea más rápida' : 'para intentarlo otra vez';
      }
      const r = game === 'mundo' ? wrun : run;
      $('end-time').textContent = fmtTime(r.time);
      $('end-deaths').textContent = String(r.deaths);
      $('end-frag').textContent = `${r.got.size} de ${game === 'mundo' ? worldFragments(world) : tower.data.fragments.length}`;
      setTimeout(() => {
        $('end').hidden = false;
      }, 900);
    }
  }
}

/** Aviso corto arriba (sellos, puerta). */
let sayTimer = 0;
function say(text: string): void {
  const el = $('say');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(sayTimer);
  sayTimer = window.setTimeout(() => (el.hidden = true), 2600);
}
/** El hongo o resorte que se acaba de pisar se aplasta un momento. */
let bounceAt: { x: number; y: number; t: number } | null = null;

/** Portada: el juego elegido (mundo o subida) y lo que dice abajo. */
function updateTitle(): void {
  $('pick-mundo').classList.toggle('is-on', game === 'mundo');
  $('pick-subida').classList.toggle('is-on', game === 'subida');
  $('pick-mundo').setAttribute('aria-pressed', String(game === 'mundo'));
  $('pick-subida').setAttribute('aria-pressed', String(game === 'subida'));
  const box = depthDir.fromBox ? ' con la perspectiva de tu caja 3D' : '';
  $('level-note').textContent =
    game === 'mundo'
      ? `Nueve escenas, tres sellos y la cumbre. ${world.used ? `Tu pared trae ${world.used} ${world.used === 1 ? 'cosa' : 'cosas'} de la pared real. ` : ''}V o Select: vista 2.5D${box} (${depthOn ? 'prendida' : 'apagada'})`
      : `${tower.used ? `Empieza en tu pared (${tower.used} ${tower.used === 1 ? 'objeto' : 'objetos'}). ` : ''}Cuatro zonas, ${TOWER_ROWS - 10} metros y la marea detrás.${marks.best ? ` Récord: ${marks.best} m${marks.time ? `, cumbre en ${fmtTime(marks.time)}` : ''}.` : ''} Abajo: otra torre`;
}
function pickGame(g: Game): void {
  if (g === game) return;
  game = g;
  try {
    localStorage.setItem(GAME_KEY, g);
  } catch {
    /* sin almacenamiento */
  }
  prevPos = { x: curBody().x, y: curBody().y };
  enterScene();
  $('room-name').hidden = true;
  updateTitle();
}

let ambienceT = 0;
let livesBefore = 0;
/** Tramos de la torre que se ven con la cámara en `y` (uno o dos). */
function seenChunks(y: number): number[] {
  const a = Math.max(0, Math.floor(y / VH)), b = Math.min(CHUNKS - 1, Math.floor((y + VH - 1) / VH));
  return a === b ? [a] : [a, b];
}
let prevJump = false;
let prevDown = false;
let prevSide = 0;
function tick(): void {
  if (paused || held) return;
  const inp = readInput();
  const jumpEdge = inp.jump && !prevJump;
  prevJump = inp.jump;
  modeT += DT;
  const downEdge = inp.down && !prevDown;
  prevDown = inp.down;
  const side = inp.left ? -1 : inp.right ? 1 : 0;
  const sideEdge = side !== prevSide ? side : 0;
  prevSide = side;
  depthE += Math.sign((depthOn ? 1 : 0) - depthE) * Math.min(Math.abs((depthOn ? 1 : 0) - depthE), DT / 0.6);
  if (bounceAt && (bounceAt.t -= DT) <= 0) bounceAt = null;
  const body = curBody();
  const alive = mode === 'play' && !shift && body.dead <= 0;
  const at = curIndex(), who: Who | null = alive ? { x: body.x, y: localY(body.y), vx: body.vx, vy: body.vy } : null;
  ambient.step(curArt().amb, curRooms()[at]!, who);
  if (game === 'subida') for (const i of seenChunks(camY)) if (i !== at) ambient.stepLife(towerArt.get(i).amb, chunks[i]!, null);
  if (++ambienceT % 30 === 0) sfx.setAmbience(mode === 'play' ? ambient.rain : ambient.rain * 0.5);
  if (mode === 'title') {
    if (jumpEdge) start();
    else if (sideEdge) pickGame(sideEdge < 0 ? 'mundo' : 'subida');
    else if (downEdge && game === 'subida') {
      newLevel(tower.seed + 1);
      run = newTowerRun(tower);
      prevPos = { x: run.body.x, y: run.body.y };
    }
    return;
  }
  if (mode === 'end') {
    if (jumpEdge && modeT > 1.2) start();
    stepParticles();
    return;
  }
  if (shift) {
    shift.t += DT / shift.len;
    if (shift.t >= 1) shift = null;
    lastInput = inp;
    return;
  }
  const before = curIndex();
  const wasDead = body.dead > 0;
  if (!body.onGround) airVy = body.vy;
  prevPos = { x: body.x, y: body.y };
  livesBefore = run.lives;
  const ev = game === 'mundo' ? tickWorld(world, wrun, inp) : tickTower(run, inp);
  const b = curBody();
  if ((game === 'mundo' && curIndex() !== before) || (wasDead && b.dead <= 0)) prevPos = { x: b.x, y: b.y }; // sin interpolar saltos de lugar
  onEvents(ev, b);
  if (game === 'subida') stepCamera(b);
  lastInput = inp;
  if (b.dashTimer > 0) trail.push({ x: b.x, y: b.y, flip: b.facing < 0, t: 0.25 });
  trail = trail.filter((p) => (p.t -= DT) > 0);
  stepParticles();
  stepBubbles(curArt());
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
  const amb = curArt().amb;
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
  cam.step(DT);
  flash = Math.max(0, flash - DT);
}

/** Momentos que piden su propia animación: caer al piso, el segundo salto y cuánto lleva sin moverse. */
let landT = 0, flipT = 0, stillT = 0;
/** Animación a mostrar; si la hoja trae nado en direcciones, elige según hacia dónde va. */
function pickAnim(b: Body, inp: Input): string {
  const a = animOf(b, inp).anim;
  landT -= DT;
  flipT -= DT;
  stillT = a === 'quieto' ? stillT + DT : 0;
  if (a === 'salto' && flipT > 0) return 'giro';
  if (a === 'pared' && (b.climbing || b.grabbing) && Math.abs(b.vy) > 8) return 'trepar';
  if (a === 'quieto' && landT > 0) return 'aterrizar';
  // Va para un lado y empuja para el otro, o soltó a toda velocidad: frena.
  const push = inp.left ? -1 : inp.right ? 1 : 0;
  if (a === 'correr' && Math.abs(b.vx) > 45 && push !== Math.sign(b.vx)) return 'frenar';
  if (a === 'quieto' && stillT % 9 > 7.2) return 'acicalarse';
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
const ANCHOR_X: Record<string, number> = { pared: 24, trepar: 24, nadar: 21, giro: 17 };
const CENTERED = new Set(['nadarArriba', 'nadarDiagArriba', 'nadarDiagAbajo', 'nadarAbajo']);

/** El cuadro del personaje con la luz del lugar encima: se tiñe del color de lo que lo alumbra. */
const litC = document.createElement('canvas');
litC.width = litC.height = 32;
const litG = litC.getContext('2d')!;
let lightNow: [number, number, number] = [0, 0, 0];
function litFrame(img: CanvasImageSource, sx: number, sy: number, w: number, h: number): CanvasImageSource {
  const l = curArt().vol.lightAt(Math.round(curBody().x), Math.round(localY(curBody().y) - 10));
  lightNow = lightNow.map((v, i) => v + (l[i]! - v) * 0.12) as [number, number, number];
  const m = Math.max(...lightNow, 0.02);
  litG.globalCompositeOperation = 'copy';
  litG.drawImage(img, sx, sy, w, h, 0, 0, w, h);
  litG.globalCompositeOperation = 'source-atop';
  // En lo oscuro baja un poco (nunca tanto que se pierda) y cerca de una luz toma su color.
  const dim = Math.max(0, 0.24 - m * 0.6), tint = Math.min(0.34, m * 0.62);
  litG.fillStyle = `rgba(4, 9, 20, ${dim.toFixed(3)})`;
  litG.fillRect(0, 0, w, h);
  litG.fillStyle = `rgba(${lightNow.map((v) => Math.round((v / m) * 255)).join(', ')}, ${tint.toFixed(3)})`;
  litG.fillRect(0, 0, w, h);
  return litC;
}

function drawSprite(img: CanvasImageSource, name: string, f: number, x: number, y: number, flip: boolean, sq = 0, lit = false): void {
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
  if (lit) ctx.drawImage(litFrame(img, f * w, a.row * h, w, h), 0, 0);
  else ctx.drawImage(img, f * w, a.row * h, w, h, 0, 0, w, h);
  ctx.restore();
}

function frameOf(b: Body): number {
  const a = meta.anims[anim];
  if (!a) return 0;
  if (anim === 'salto') {
    const f = animOf(b, lastInput).frame ?? 2;
    return f === 3 && Math.floor(animT * 11) % 2 ? 5 : f; // al caer, las orejas y la cola tiemblan
  }
  if (anim === 'aterrizar') return Math.min(2, Math.floor(animT * a.fps));
  if (anim === 'pared') return b.stamina < 30 ? 2 : b.vy !== 0 ? 1 : 0;
  if (anim === 'estirarse') return Math.min(a.count - 1, Math.floor(animT * a.fps));
  if (anim === 'quieto') {
    // Respira y mueve la cola (0 a 5); de vez en cuando parpadea (6) o para una oreja (7).
    if (Math.floor(animT * 10) % 37 === 0 && animT > 1) return 6;
    if (Math.floor(animT * 4) % 23 === 9) return 7;
    return Math.floor(animT * a.fps) % 6;
  }
  return Math.floor(animT * a.fps) % a.count;
}

/** Fondo en paralaje. `roomF` es la altura (la sala, o la fila del mundo), `colF` la columna del mundo (-1 a 1). */
function drawLayers(roomF: number, px: number, py: number, layers: readonly Layer[] = layersFor('noche'), colF = 0): void {
  for (const L of layers) {
    const sy = L.img.height - VH - roomF * VH * L.depth + ((py - VH / 2) / VH) * L.margin * 0.5;
    const sx = L.margin + ((px - VW / 2) / (VW / 2)) * L.margin * 0.55 + colF * L.margin * 0.4;
    ctx.drawImage(L.img, -snap(sx), -snap(Math.max(0, Math.min(L.img.height - VH, sy))));
  }
}

/** La niebla de cada bioma: el mismo dibujo con el color de su aire. */
const fogCache = new Map<Biome, HTMLCanvasElement>();
function fogFor(biome: Biome): HTMLCanvasElement {
  let c = fogCache.get(biome);
  if (!c) {
    c = document.createElement('canvas');
    c.width = imgFog.width;
    c.height = imgFog.height;
    const g = c.getContext('2d')!;
    g.drawImage(imgFog, 0, 0);
    g.globalCompositeOperation = 'source-in';
    const [r, gr, b] = PALETTE[biome].light;
    g.fillStyle = biome === 'noche' ? C.edge : `rgb(${r * 0.42}, ${gr * 0.42}, ${b * 0.42})`;
    g.fillRect(0, 0, c.width, c.height);
    fogCache.set(biome, c);
  }
  return c;
}
function drawFog(biome: Biome, y: number, speed: number, alpha: number, now: number): void {
  const w = imgFog.width, img = fogFor(biome);
  const off = -((now * speed) % w);
  ctx.globalAlpha = alpha;
  for (let x = off - w; x < VW; x += w) if (x + w > 0) ctx.drawImage(img, x, y);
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

/** ¿Ya tomó ese fragmento? (la subida y el mundo los cuentan distinto) */
function gotFragment(index: number, c: { cx: number; cy: number }): boolean {
  return game === 'mundo' ? wrun.got.has(worldFragmentKey(world.scenes[index]!, c)) : run.got.has(fragmentKey(0, c));
}

function drawItems(index: number, data: RoomData, now: number, dy: number): void {
  /** En la torre están todos: solo los que se ven. */
  const off = (c: Cell) => game === 'subida' && (c.cy * TILE < camY - 32 || c.cy * TILE > camY + VH + 32);
  for (const c of data.fragments) {
    if (off(c) || gotFragment(index, c)) continue;
    const x = c.cx * TILE + 8, y = c.cy * TILE + 8 + Math.sin(now * 3 + c.cx) * 1.5 + dy;
    glow(x, y, 14, C.amber, 0.35);
    diamond(x, y, 4, C.amber, '#FFD27A');
    ctx.fillStyle = C.white;
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - 2, 1, 1);
  }
  data.crystals.forEach((c, i) => {
    if (off(c)) return;
    const x = c.cx * TILE + 8, y = c.cy * TILE + 8 + Math.sin(now * 2 + i) * 1 + dy;
    const t = game === 'subida' || index === curIndex() ? ((game === 'mundo' ? wrun.crystalT : run.crystalT)[i] ?? 0) : 0;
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

/** Sello: un anillo blanco con centro azul que flota (no se confunde con fragmentos ni cristales). */
function drawSeal(x: number, y: number, r: number, got: boolean): void {
  ctx.fillStyle = got ? C.blueText : '#262626';
  ctx.fillRect(Math.round(x) - r + 2, Math.round(y) - r + 2, (r - 2) * 2, (r - 2) * 2);
  ctx.strokeStyle = got ? C.white : '#858585';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(Math.round(x) + 0.5, Math.round(y) + 0.5, r, 0, Math.PI * 2);
  ctx.stroke();
}

/** Lo que se mueve del mundo abierto: corrientes, lava, chorros de fuego, sellos y la puerta. */
function drawWorldThings(art: RoomArt, index: number, now: number): void {
  const T = curTime();
  // Corrientes: rayitas que suben (y un velo apenas visible).
  for (const d of art.drafts) {
    ctx.fillStyle = 'rgba(242, 242, 242, 0.05)';
    ctx.fillRect(d.x, d.y0, TILE, d.y1 - d.y0);
    ctx.fillStyle = art.pal.draft;
    const h = d.y1 - d.y0;
    const n = Math.max(3, Math.round(h / 22));
    for (let i = 0; i < n; i++) {
      const y = d.y1 - ((now * (150 + (i % 3) * 30) + i * 53 + d.x * 3) % h);
      ctx.fillRect(d.x + 2 + ((i * 5 + d.x) % 12), Math.round(y), 1, 7);
    }
    // Chevrones que suben: se lee "empuja hacia arriba" aunque se mire de lejos.
    for (let k = 0; k < 2; k++) {
      const y = Math.round(d.y1 - ((now * 60 + k * h * 0.5 + d.x) % h));
      ctx.fillRect(d.x + 5, y + 2, 2, 1);
      ctx.fillRect(d.x + 7, y + 1, 2, 1);
      ctx.fillRect(d.x + 9, y + 2, 2, 1);
    }
  }
  // Lava: la superficie se mueve y suelta burbujas.
  for (const l of art.lava) {
    for (let i = 0; i < TILE; i++) {
      const wv = Math.round(Math.sin(now * 2.2 + (l.x + i) * 0.35) * 1.2);
      ctx.fillStyle = Math.sin((l.x + i) * 0.21 - now * 1.1) > 0.1 ? C.amber : '#FF6F42';
      ctx.fillRect(l.x + i, l.y + wv, 1, 1);
      ctx.fillStyle = C.red;
      ctx.fillRect(l.x + i, l.y + wv + 1, 1, 2);
    }
    // Una burbuja que se infla y revienta, y una chispa que sube.
    const ph = (now * 0.5 + l.x * 0.013) % 1, bx = l.x + ((l.x * 7) % 11) + 1;
    ctx.fillStyle = C.amber;
    if (ph < 0.35) {
      const r = ph < 0.2 ? 1 : 2;
      ctx.fillRect(bx, l.y - r, r + 1, r);
    } else if (ph < 0.75) ctx.fillRect(bx + Math.round(Math.sin(ph * 14) * 2), l.y - Math.round((ph - 0.35) * 70), 1, 1);
  }
  // Chorros de fuego: avisan (llamita que tiembla) antes de prenderse; prendidos, columna roja con puntas ámbar.
  for (const j of art.jets) {
    const on = fireOn(T, j.cx);
    const ph = (((T + (j.cx % 5) * 0.55) % FIRE_PERIOD) + FIRE_PERIOD) % FIRE_PERIOD;
    const X = j.cx * TILE;
    if (on) {
      const grow = Math.min(1, ph / 0.12) * Math.min(1, (FIRE_ON - ph) / 0.1 + 0.2);
      const top = j.y1 - (j.y1 - j.y0) * Math.min(1, grow);
      // Llama en tres capas (roja, naranja, ámbar) que se afina hacia la punta y se mece al subir.
      const y1 = j.y1 - 4, len = y1 - top;
      for (let y = Math.round(top); y < y1; y += 2) {
        const v = (y1 - y) / Math.max(1, len); // 0 en la boquilla, 1 en la punta
        const body = Math.min(1, 0.55 + v * 3) * (1 - v ** 5);
        const w = body * (6 + Math.sin(now * 21 + y * 0.32) * 1.1 + Math.sin(now * 13 + y * 0.13) * 0.9);
        const c = X + 8 + Math.sin(now * 9 + y * 0.09) * (0.4 + v * 1.4);
        ctx.fillStyle = C.red;
        ctx.fillRect(Math.round(c - w), y, Math.max(1, Math.round(w * 2)), 2);
        if (w > 2) {
          ctx.fillStyle = '#FF6F42';
          ctx.fillRect(Math.round(c - w * 0.6), y, Math.round(w * 1.2), 2);
          ctx.fillStyle = C.amber;
          ctx.fillRect(Math.round(c - w * 0.28), y, Math.max(1, Math.round(w * 0.56)), 2);
        }
      }
      // Chispas que se sueltan de la punta.
      ctx.fillStyle = C.amber;
      for (let k = 0; k < 4; k++) {
        const u = (now * 1.6 + k * 0.27) % 1;
        ctx.fillRect(Math.round(X + 8 + Math.sin(k * 2.4 + now * 5) * (3 + u * 4)), Math.round(top + 6 - u * 22), 1, 1);
      }
      glow(X + 8, (top + j.y1) / 2, 18, C.red, 0.25);
    } else {
      const warn = ph > FIRE_PERIOD - 0.45;
      ctx.fillStyle = warn ? C.amber : 'rgba(255, 176, 32, 0.6)';
      const h = warn ? 4 + Math.round(Math.random() * 3) : 2;
      ctx.fillRect(X + 7, j.y1 - 5 - h, 2, h);
    }
  }
  // Hongo o resorte recién pisado: se aplasta un instante.
  if (bounceAt && index === curIndex()) {
    ctx.fillStyle = art.pal.edge;
    ctx.fillRect(bounceAt.x * TILE, localY(bounceAt.y * TILE) + 3, TILE, 2);
  }
  if (game !== 'mundo') return;
  const sc = world.scenes[index]!;
  // Sellos que faltan.
  for (const c of sc.seals) {
    if (wrun.seals.has(sc.id)) continue;
    const x = c.cx * TILE + 8, y = c.cy * TILE + 8 + Math.sin(now * 2.4) * 1.5;
    glow(x, y, 22, C.blueText, 0.4);
    drawSeal(x, y, 5, true);
  }
  // La puerta: los tres lugares de los sellos, llenos según los que hay.
  if (!wrun.gateOpen && sc.data.room.cells.some((r) => r.includes('G'))) {
    let gx = 0, gy0 = 99, gy1 = 0;
    sc.data.room.cells.forEach((r, y) => {
      const x = r.indexOf('G');
      if (x >= 0) {
        gx = x;
        gy0 = Math.min(gy0, y);
        gy1 = Math.max(gy1, y);
      }
    });
    const cx = gx * TILE + 8, cy = ((gy0 + gy1 + 1) / 2) * TILE;
    for (let i = 0; i < world.sealsNeeded; i++) drawSeal(cx, cy + (i - 1) * 16, 5, i < wrun.seals.size);
  }
}

/** Lo hondo de la sala: cada capa se corre un poco según dónde está el personaje. */
function drawVolume(art: RoomArt, px: number, py: number): void {
  for (const s of art.vol.slabs) ctx.drawImage(s.img, -snap((px - VW / 2) * s.move), -snap((py - VH / 2) * s.move));
}

/** Vista 2.5D: el fondo de los bloques, corrido hacia donde va la profundidad (la de la caja 3D si hay). */
function drawDepth(art: RoomArt): void {
  if (depthE <= 0.01) return;
  const m = depthMasks(art);
  const e = depthE * depthE * (3 - 2 * depthE);
  const dx = depthDir.x * e, dy = depthDir.y * e;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  // Primero el costado (bloques enteros corridos), encima la tapa (el borde barrido) y al final el filo de atrás.
  for (let i = n; i >= 1; i--) ctx.drawImage(m.side, Math.round((dx * i) / n), Math.round((dy * i) / n));
  for (let i = n; i >= 1; i--) ctx.drawImage(m.cap, Math.round((dx * i) / n), Math.round((dy * i) / n));
  ctx.drawImage(m.rim, Math.round(dx), Math.round(dy));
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
      // Se oscurece hacia el fondo en escalones de medio bloque.
      let down = 1;
      while (down < 6 && cellAt(room, x, y - down) === '~') down++;
      ctx.fillStyle = C.waterDeep;
      for (let h = 0; h < 2; h++) {
        ctx.globalAlpha = Math.min(1, (down * 2 - 2 + h) * 0.14);
        ctx.fillRect(x * TILE, y * TILE + dy + h * 8, TILE, 8);
      }
      ctx.globalAlpha = 1;
    }
}

/**
 * La marea de la Subida, en px de la pantalla: agua que sube desde abajo; en Brasa es lava. La cresta son dos ondas,
 * lo hondo se oscurece por escalones y salen burbujas. Cuando viene cerca y todavía no se ve, su luz asoma por el borde.
 */
function drawTide(top: number, t: number, hot: boolean): void {
  const main = hot ? 'rgba(255, 45, 85, 0.5)' : 'rgba(46, 107, 255, 0.42)', crest = hot ? C.amber : C.surface;
  if (top >= VH) {
    const near = 1 - (top - VH) / (6 * TILE);
    if (near <= 0) return;
    ctx.fillStyle = hot ? C.red : C.blueText;
    for (let k = 0; k < 4; k++) {
      ctx.globalAlpha = near * (0.1 + 0.03 * Math.sin(t * 5 + k)) * (1 - k * 0.2);
      ctx.fillRect(0, VH - 4 - k * 5, VW, 4 + k * 5);
    }
    ctx.globalAlpha = 1;
    return;
  }
  const wave = (x: number) => Math.round(Math.sin(x * 0.045 + t * 2.4) * 2.2 + Math.sin(x * 0.11 - t * 3.1) * 1.1);
  const y0 = Math.round(top);
  for (let x = 0; x < VW; x += 4) {
    const w = wave(x);
    ctx.fillStyle = main;
    ctx.fillRect(x, y0 + w, 4, VH - y0 - w);
    ctx.fillStyle = crest;
    ctx.fillRect(x, y0 + w, 4, w < -1 ? 2 : 1);
    if (w < -2) {
      ctx.fillStyle = C.white;
      ctx.fillRect(x + 1, y0 + w - 1, 2, 1);
    }
  }
  ctx.fillStyle = 'rgba(4, 9, 20, 0.2)';
  for (let y = y0 + 22; y < VH; y += 26) ctx.fillRect(0, y, VW, VH - y);
  ctx.fillStyle = crest;
  for (let i = 0; i < 16; i++) {
    const deep = 20 + ((i * 47) % 90), y = y0 + deep - ((t * (14 + (i % 5) * 5) + i * 31) % deep);
    if (y < VH) ctx.fillRect(Math.round((i * 83) % VW + Math.sin(t * 2 + i) * 3), Math.round(y), i % 3 ? 1 : 2, i % 3 ? 1 : 2);
  }
}

/** Bloques que se caen: losa rajada. Pisada, tiembla y se le abren las rajas; caída, queda el contorno hasta que vuelve. */
function drawCrumble(top: number, t: number): void {
  const room = tower.data.room;
  for (let y = Math.max(0, Math.floor(top / TILE)); y <= Math.min(TOWER_ROWS - 1, Math.floor((top + VH) / TILE)); y++)
    for (let x = room.cells[y]!.indexOf('c'); x >= 0; x = room.cells[y]!.indexOf('c', x + 1)) {
      const left = run.crumble.get(`${x},${y}`), pal = PALETTE[chunkBiome(Math.floor(y / ROWS))], X = x * TILE, Y = y * TILE;
      if (left !== undefined && left <= 0) {
        ctx.globalAlpha = 0.15 + 0.45 * Math.max(0, -left / CRUMBLE.back);
        ctx.fillStyle = pal.edge;
        for (let i = 0; i < TILE; i += 4) {
          ctx.fillRect(X + i, Y, 2, 1);
          ctx.fillRect(X + i, Y + 9, 2, 1);
        }
        ctx.globalAlpha = 1;
        continue;
      }
      const k = left === undefined ? 0 : 1 - left / CRUMBLE.hold, sx = k ? Math.round(Math.sin(t * 60 + x) * (0.6 + k)) : 0, sy = Math.round(k * 2);
      // La tapa hacia el fondo, con la misma fuga que la roca.
      for (let d = 10; d >= 1; d--) {
        ctx.fillStyle = d % 4 === 0 ? pal.hang[1] : pal.edgeDim;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(X + sx + Math.round((VW / 2 - X - 8) * d * 0.0075), Y + sy - Math.round(d * 0.9), TILE, 1);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.hang[1];
      ctx.fillRect(X + sx, Y + sy, TILE, 10);
      ctx.fillStyle = pal.edgeDim;
      ctx.fillRect(X + sx, Y + sy + 1, TILE, 4);
      ctx.fillStyle = k > 0.5 ? C.white : pal.edge;
      ctx.fillRect(X + sx, Y + sy, TILE, 1);
      // Rajas: se leen antes de pisarla.
      ctx.fillStyle = '#000';
      const c = (x * 5 + y * 3) % 5;
      for (let i = 0; i < 9; i++) ctx.fillRect(X + sx + 4 + c + ((i * 3 + c) % 3), Y + sy + 1 + i, 1 + Math.round(k), 1);
      for (let i = 0; i < 4; i++) ctx.fillRect(X + sx + 5 + c - i, Y + sy + 5 + (i >> 1), 1, 1);
      ctx.fillStyle = pal.hang[1];
      ctx.fillRect(X + sx + 2, Y + sy + 10, 4, 1);
      ctx.fillRect(X + sx + 9, Y + sy + 10, 5, 2);
    }
}

/** La torre en chico, a la derecha: zonas, dónde se va, dónde viene la marea y el récord. */
function drawGauge(b: Body): void {
  const H = 150, x = VW - 13, y0 = 74, all = TOWER_ROWS * TILE, at = (y: number) => Math.round(y0 + (Math.max(0, Math.min(all, y)) / all) * H);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x - 2, y0 - 2, 7, H + 4);
  for (let i = 0; i < CHUNKS; i++) {
    ctx.fillStyle = PALETTE[chunkBiome(i)].edge;
    ctx.globalAlpha = i * VH + VH > b.y ? 0.95 : 0.4;
    ctx.fillRect(x, at(i * VH), 3, Math.max(1, at((i + 1) * VH) - at(i * VH) - (chunkBiome(i) !== chunkBiome(Math.min(CHUNKS - 1, i + 1)) ? 1 : 0)));
  }
  ctx.globalAlpha = 1;
  const ty = at(run.tide);
  ctx.fillStyle = C.surface;
  ctx.fillRect(x - 1, ty, 5, Math.max(1, y0 + H - ty));
  if (marks.best > 12) {
    ctx.fillStyle = C.amber;
    ctx.fillRect(x - 3, at((TOWER_ROWS - 3 - marks.best) * TILE), 9, 1);
  }
  const me = at(b.y);
  ctx.fillStyle = C.white;
  ctx.fillRect(x - 2, me - 1, 7, 3);
  ctx.fillRect(x - 4, me, 2, 1);
}

let acc = 0;
let last = performance.now();
let hudKey = '';
/** Una sala (o escena) completa en su lugar: bloques, vida, cosas, agua. Con `who`, también el personaje. */
function drawScene(index: number, t: number, ox: number, oy: number, who: { b: Body; px: number; py: number } | null): void {
  const art = curArts().get(index);
  const data = curRooms()[index]!;
  ctx.save();
  ctx.translate(Math.round(ox), Math.round(oy));
  drawVolume(art, who ? who.px : VW / 2, who ? who.py : VH / 2);
  drawDepth(art);
  ctx.drawImage(art.canvas, 0, 0);
  drawWorldThings(art, index, t);
  drawDecor(ctx, art.decor, art.theme.edge, art.amb.wet, t);
  const alive = who && mode === 'play' && who.b.dead <= 0 ? { x: who.px, y: who.py, vx: who.b.vx } : null;
  drawLife(art, t, 0, alive);
  drawItems(index, data, t, 0);
  if (who && mode !== 'title') {
    for (const p of trail) {
      ctx.globalAlpha = p.t * 2;
      drawSprite(sheetOff, 'dash', 1, p.x, p.y, p.flip);
    }
    ctx.globalAlpha = 1;
    drawCharacter(who.b, who.px, who.py);
  }
  drawWater(data, art, 0);
  if (who) {
    ctx.fillStyle = 'rgba(242, 242, 242, 0.55)';
    for (const bb of bubbles) ctx.fillRect(Math.round(bb.x), Math.round(bb.y), 1, 1);
    ambient.drawFront(ctx, art.amb, 0, alive ? { ...alive, vy: who.b.vy } : null);
  }
  ctx.restore();
}

/** La Subida: los tramos que se ven, uno sobre otro, y encima lo que vive en toda la torre. */
function drawTower(b: Body, px: number, py: number, top: number, t: number): void {
  const seen = seenChunks(top), sy = py - top, at = curIndex();
  const each = (fn: (art: RoomArt, i: number) => void) => {
    for (const i of seen) {
      ctx.save();
      ctx.translate(0, i * VH - top);
      fn(towerArt.get(i), i);
      ctx.restore();
    }
  };
  each((art) => drawVolume(art, px, sy));
  each((art) => {
    drawDepth(art);
    ctx.drawImage(art.canvas, 0, 0);
  });
  const who = mode === 'play' && b.dead <= 0 ? { x: px, y: py - at * VH, vx: b.vx, vy: b.vy } : null;
  each((art, i) => {
    drawWorldThings(art, i, t);
    drawDecor(ctx, art.decor, art.theme.edge, art.amb.wet, t);
    drawLife(art, t, 0, i === at ? who : null);
  });
  ctx.save();
  ctx.translate(0, -top);
  drawCrumble(top, t);
  drawItems(0, tower.data, t, 0);
  if (mode !== 'title') {
    for (const p of trail) {
      ctx.globalAlpha = p.t * 2;
      drawSprite(sheetOff, 'dash', 1, p.x, p.y, p.flip);
    }
    ctx.globalAlpha = 1;
    drawCharacter(b, px, py);
  }
  ctx.restore();
  each((art, i) => ambient.drawFront(ctx, art.amb, 0, i === at ? who : null));
  if (mode !== 'title') drawTide(run.tide - top, t, ZONES[run.zone]!.biome === 'brasa');
}

/** Fondo de la torre: al cambiar de zona, el de antes se va apagando debajo del nuevo. */
let sky = { from: 'noche' as Biome, to: 'noche' as Biome, at: 0 };
function frame(now: number): void {
  acc = Math.min(acc + (now - last) / 1000, DT * 5);
  last = now;
  while (acc >= DT) {
    tick();
    acc -= DT;
  }
  const alpha = acc / DT;
  const t = now / 1000;
  const b = curBody();
  const px = prevPos.x + (b.x - prevPos.x) * alpha;
  const py = prevPos.y + (b.y - prevPos.y) * alpha;
  const index = curIndex();
  const climb = game === 'subida';
  // Al píxel de pantalla, para que entre tramo y tramo no quede una raya.
  const top = climb ? snap(prevCamY + (camY - prevCamY) * alpha) : 0;
  const mid = Math.max(0, Math.min(CHUNKS - 1, Math.floor((top + VH / 2) / VH)));
  const art = climb ? towerArt.get(mid) : curArt();
  if (climb && art.biome !== sky.to) sky = { from: sky.to, to: art.biome, at: t };

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  const off = cam.offset(now / 1000);
  ctx.setTransform(scale, 0, 0, scale, ox + Math.round(off.x * scale), oy + Math.round(off.y * scale));

  // Paso de escena: la cámara se corre hacia donde se fue; la escena vieja sale y la nueva entra.
  const e = shift ? 1 - Math.pow(1 - shift.t, 3) : 1;
  let roomF: number, colF = 0;
  if (game === 'mundo') {
    const sc = world.scenes[index]!;
    const from = shift ? world.scenes[shift.from] : null;
    const row = (s: { wy: number }) => WORLD_H - 1 - s.wy;
    roomF = from ? row(from) + (row(sc) - row(from)) * e : row(sc);
    colF = (from ? from.wx + (sc.wx - from.wx) * e : sc.wx) - 1;
  } else roomF = ((TOWER_ROWS * TILE - VH - top) / VH) * 0.5; // los fondos son de cinco pantallas; la torre, de nueve
  const lx = shift ? VW / 2 : px, ly = shift ? VH / 2 : py - top;
  const fade = climb ? Math.min(1, (t - sky.at) / 1.2) : 1;
  if (fade < 1) {
    drawLayers(roomF, lx, ly, layersFor(sky.from), colF);
    ctx.globalAlpha = fade;
  }
  drawLayers(roomF, lx, ly, layersFor(art.biome), colF);
  ctx.globalAlpha = 1;
  const camX = shift || mode === 'title' ? 0 : px - VW / 2;
  // En la torre, lo de lejos es el de la primera pantalla de cada zona: no salta al pasar de tramo.
  const far = climb ? towerArt.get(Math.min(CHUNKS - 1, mid | 1)).amb : art.amb;
  ambient.drawFar(ctx, far, camX, 0);
  // Velo de niebla: empuja todo el fondo hacia atrás, para que lo que se pisa se lea primero.
  const [vr, vg, vb] = art.pal.veil;
  ctx.fillStyle = `rgba(${vr}, ${vg}, ${vb}, ${ambient.veil().toFixed(3)})`;
  ctx.fillRect(0, 0, VW, VH);
  drawFog(art.biome, VH * 0.35, 5, 0.5, t);
  ambient.drawBack(ctx, far, 0);
  // Polvo (o chispas, o esporas) en el aire, detrás de los bloques.
  ctx.fillStyle = art.pal.mote;
  for (const m of motes) {
    const x = (m.x + t * 6 * m.s) % VW, y = (m.y + t * 9 * m.s) % VH;
    ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
  }

  if (shift) {
    drawScene(shift.from, t, -shift.dx * e * VW, -shift.dy * e * VH, null);
    drawScene(index, t, shift.dx * (1 - e) * VW, shift.dy * (1 - e) * VH, null);
  } else if (climb) drawTower(b, px, py, top, t);
  else drawScene(index, t, 0, 0, { b, px, py });
  if (climb) ctx.translate(0, -top);
  for (const p of parts) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
  }
  ctx.globalAlpha = 1;
  if (climb) ctx.translate(0, top);
  drawFog(art.biome, VH - 70, 11, 0.55, t);
  if (!shift && !ambient.lite) {
    const n = art.vol.near, nx = 40 + snap((px - VW / 2) * 0.1);
    ctx.drawImage(n.img, nx, 0, VW, n.h, 0, 0, VW, n.h);
    ctx.drawImage(n.img, nx, VH - 16, VW, 16, 0, VH - 16, VW, 16);
  }
  ambient.drawMood(ctx);
  if (climb && mode !== 'title') drawGauge(b);
  if (flash > 0) {
    // Tope de 0,08 de luz: por debajo del cambio que cuenta como destello peligroso.
    ctx.fillStyle = `rgba(242, 242, 242, ${Math.min(0.08, flash * 0.7)})`;
    ctx.fillRect(0, 0, VW, VH);
  }

  if (mode !== 'title') {
    const r = game === 'mundo' ? wrun : run;
    const lives = game === 'subida' ? run.lives : undefined;
    const key = `${game}|${index}|${r.got.size}|${r.deaths}|${Math.floor(r.time)}|${game === 'mundo' ? wrun.seals.size : heightOf(b)}|${lives}`;
    if (key !== hudKey) {
      hudKey = key;
      $('hud-room').textContent = game === 'mundo' ? world.scenes[index]!.name : `${ZONES[run.zone]!.name} · ${heightOf(b)} m`;
      $('hud-frag-n').textContent = `${r.got.size} / ${game === 'mundo' ? worldFragments(world) : tower.data.fragments.length}`;
      $('hud-seals-n').textContent = `${game === 'mundo' ? wrun.seals.size : 0} / ${world.sealsNeeded}`;
      $('hud-deaths').textContent = lives !== undefined ? `Vidas ${lives} · Muertes ${r.deaths}` : `Muertes ${r.deaths}`;
      $('hud-time').textContent = fmtTime(r.time);
    }
  }
  requestAnimationFrame(frame);
}

function drawCharacter(b: Body, px: number, py: number): void {
  if (b.dead > 0) {
    // Muerte: si la hoja ya trae daño y morir, se usan; si no, alcanza con el estallido de píxeles.
    const since = 0.5 - b.dead;
    const flip = b.facing < 0;
    if (meta.anims.dano && since < 0.1) drawSprite(sheet, 'dano', since < 0.05 ? 0 : 2, deathAt.x, deathAt.y + BODY_H / 2, flip); // sin el cuadro del destello (calma)
    else if (meta.anims.morir && since < 0.45) drawSprite(sheet, 'morir', Math.min(5, Math.floor((since - 0.1) / 0.06)), deathAt.x, deathAt.y + BODY_H / 2, flip);
    return;
  }
  const img = b.dashes > 0 ? sheet : sheetOff;
  // Cansado: parpadea para avisar que se va a soltar.
  if (b.grabbing && b.stamina < 30 && Math.floor(performance.now() / 90) % 2 === 0) return;
  // Sombra y, en piso liso, su reflejo: queda apoyado en el lugar.
  if (b.onGround) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(snap(px - 9), snap(py), 18, 1);
    ctx.fillRect(snap(px - 6), snap(py + 1), 12, 1);
    const biome = curArt().biome;
    if (biome === 'noche' || biome === 'neon') {
      ctx.save();
      ctx.beginPath();
      ctx.rect(px - 20, Math.round(py) + 1, 40, 7);
      ctx.clip();
      ctx.globalAlpha = 0.2;
      ctx.translate(0, Math.round(py) * 2 + 1);
      ctx.scale(1, -1);
      drawSprite(img, anim, frameOf(b), px, Math.round(py), b.facing < 0);
      ctx.restore();
    }
  }
  drawSprite(img, anim, frameOf(b), px, py, b.facing < 0, Math.abs(squash) > 0.015 ? squash : 0, true);
}

requestAnimationFrame(frame);
// En la portada se van adelantando las salas, de a una: al jugar ya están hechas y no hay tirón.
setInterval(() => {
  if (mode === 'title') curArts().warm();
}, 160);
// Para las pruebas de punta a punta.
(window as unknown as { __risco: unknown }).__risco = {
  get mode() {
    return mode;
  },
  get run() {
    return game === 'mundo' ? wrun : run;
  },
  /** 'mundo' o 'subida'. */
  get game() {
    return game;
  },
  /** El mundo abierto (escenas, sellos) y la vista 2.5D (pruebas y capturas). */
  get world() {
    return world;
  },
  get depth() {
    return { on: depthOn, e: depthE, dir: depthDir };
  },
  toggleDepth,
  pickGame,
  get paused() {
    return paused || held;
  },
  /** Estirado del cuerpo (+ estirado, - aplastado), para las pruebas. */
  get squash() {
    return squash;
  },
  /** Clima (pruebas y capturas): `ambient.forceRain = 1` fija la lluvia. */
  ambient,
  /** Ir directo a una sala (pruebas y capturas). */
  goto(i: number | string) {
    if (mode !== 'play') start();
    if (game === 'mundo') {
      const n = typeof i === 'number' ? i : world.scenes.findIndex((s) => s.id === i);
      wrun.scene = n;
      wrun.body = Object.assign(wrun.body, { x: world.scenes[n]!.data.room.spawn.x, y: world.scenes[n]!.data.room.spawn.y, vx: 0, vy: 0 });
      wrun.visited.add(n);
      wrun.crystalT = world.scenes[n]!.data.crystals.map(() => 0);
    } else {
      // En la Subida, el número es la pantalla contando desde abajo.
      const row = TOWER_ROWS - Number(i) * ROWS, p = tower.path.find((q) => q.s.y < row)!;
      run = newTowerRun(tower);
      run.zone = Math.min(ZONES.length - 1, Math.floor(Number(i) / 2));
      run.safe = { x: ((p.s.x0 + p.s.x1 + 1) / 2) * TILE, y: p.s.y * TILE };
      Object.assign(run.body, run.safe);
      run.tide = run.body.y + TIDE.behind * TILE;
      camY = prevCamY = Math.max(0, Math.min(TOWER_ROWS * TILE - VH, run.body.y - VH * 0.58));
    }
    prevPos = { x: curBody().x, y: curBody().y };
    shift = null;
    enterScene();
  },
};
