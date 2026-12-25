// El mapa de un nivel de PULSO hecho con el editor (formato versión 2, D-106): qué se acepta y sus cuentas.
// PULSO vuelve a revisar cada pieza al abrirlo (`cleanLevel`); aquí se cuida la forma y el tamaño.

import type { Difficulty } from './pulso.ts';

type Value = string | number | number[];
export interface Piece {
  k: string;
  t: number;
  y: number;
  [field: string]: Value;
}
/** Una imagen propia del nivel, dentro del mismo archivo (nunca una dirección de internet). */
export interface MapImage {
  id: string;
  n: string;
  w: number;
  h: number;
  d: string;
}
export interface LevelMap {
  v: 2;
  titulo: string;
  artista: string;
  autor: string;
  bpm: number;
  inicio: number;
  vel: number;
  fin: number;
  pasado: 0 | 1;
  imgs?: MapImage[];
  objs: Piece[];
}

export const MAX_PIECES = 4000;
export const MIN_PIECES = 10;
/** Lo que recibe la base por mapa, con un margen. */
export const MAX_MAP_BYTES = 440_000;
// Los mismos topes que `IMG_MAX` en PULSO.
const IMG = { n: 10, side: 640, one: 80_000, all: 260_000 };

const num = (v: unknown, def: number, min: number, max: number) => {
  const n = Number(v);
  return v === undefined || v === null || !Number.isFinite(n) ? def : Math.min(max, Math.max(min, n));
};
// eslint-disable-next-line no-control-regex -- quitar caracteres de control es justo lo que se busca
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max) : '');

function piece(raw: unknown): Piece | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.k !== 'string' || !/^[a-z]{2,12}$/.test(r.k)) return null;
  if (typeof r.t !== 'number' || !(r.t >= -64 && r.t <= MAX_PIECES)) return null;
  const out: Piece = { k: r.k, t: r.t, y: Math.round(num(r.y, 0, -20_000, 20_000)) };
  for (const [f, v] of Object.entries(r).slice(0, 30)) {
    if (f in out || !/^[a-zA-Z0-9]{1,12}$/.test(f)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) out[f] = v;
    else if (typeof v === 'string') out[f] = text(v, f === 'txt' ? 160 : 60);
    else if (f === 'g' && Array.isArray(v)) out[f] = v.filter((n): n is number => Number.isInteger(n) && n > 0 && n < 1000).slice(0, 10);
  }
  return out;
}

/** Las imágenes que trae el mapa, revisadas igual que en PULSO (`cleanImgs`). */
export function cleanImgs(raw: unknown): MapImage[] {
  const out: MapImage[] = [];
  let all = 0;
  for (const q of (Array.isArray(raw) ? raw.slice(0, IMG.n) : []) as (Record<string, unknown> | null)[]) {
    if (!q || typeof q.id !== 'string' || !/^[a-z0-9]{1,12}$/.test(q.id) || typeof q.d !== 'string') continue;
    const id = q.id;
    const w = Math.round(Number(q.w));
    const h = Math.round(Number(q.h));
    if (out.some((o) => o.id === id) || q.d.length > IMG.one || all + q.d.length > IMG.all) continue;
    if (!(w > 0 && h > 0 && w <= IMG.side && h <= IMG.side)) continue;
    if (!/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(q.d)) continue;
    all += q.d.length;
    out.push({ id, n: text(q.n, 40), w, h, d: q.d });
  }
  return out;
}

/** Cuánto ocupa el mapa en la base, que al guardarlo pone un espacio después de cada coma y cada dos puntos. */
export function mapBytes(m: LevelMap): number {
  const s = JSON.stringify(m);
  return new TextEncoder().encode(s).length + (s.match(/[:,]/g)?.length ?? 0);
}

/** El mapa con forma, o null si no lo es. */
export function cleanMap(raw: unknown): LevelMap | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.objs) || typeof r.bpm !== 'number' || !(r.bpm >= 40 && r.bpm <= 300)) return null;
  const objs = r.objs.slice(0, MAX_PIECES).map(piece).filter((o): o is Piece => !!o);
  const imgs = cleanImgs(r.imgs);
  return {
    v: 2,
    titulo: text(r.titulo, 60),
    artista: text(r.artista, 60),
    autor: text(r.autor, 40),
    bpm: r.bpm,
    inicio: num(r.inicio, 0, 0, 20),
    vel: num(r.vel, 1, 0.6, 1.6),
    fin: num(r.fin, 0, 0, 4000),
    pasado: r.pasado ? 1 : 0,
    ...(imgs.length ? { imgs } : {}),
    objs,
  };
}

/** Luces y escenas hechas a mano para una canción cuyo piso es la letra (formato versión 3, D-114). */
export interface LevelLook {
  bpm: number;
  lluvias: [number, number, string][];
  objs: Piece[];
}
const LOOK_MAX = 2000;

export function cleanLook(raw: unknown): LevelLook | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.objs) || typeof r.bpm !== 'number' || !(r.bpm >= 40 && r.bpm <= 300)) return null;
  const objs = r.objs.slice(0, LOOK_MAX).map(piece).filter((o): o is Piece => !!o);
  const lluvias = (Array.isArray(r.lluvias) ? r.lluvias : [])
    .slice(0, 60)
    .filter((w): w is [number, number, string] => Array.isArray(w) && typeof w[0] === 'number' && typeof w[1] === 'number' && w[1] > w[0] && ['meteor', 'robot', 'mix'].includes(w[2] as string))
    .map((w): [number, number, string] => [w[0], w[1], w[2]]);
  return objs.length ? { bpm: r.bpm, lluvias, objs } : null;
}

const FLOOR = new Set(['platform', 'word', 'verse']);
const ACTION = new Set(['noise', 'blink', 'sweep', 'meteor', 'robot', 'pad', 'hop', 'zip']);
/** Largo de fábrica de cada piso y alto del bloque: el archivo no escribe lo que está en su valor de fábrica. */
const DEFAULT_LEN: Record<string, number> = { platform: 4, word: 2, verse: 16 };
const DEFAULT_BLOCK_H = 60;
const n = (v: Value | undefined, def: number) => (typeof v === 'number' ? v : def);

/** Cuánto vale una palabra cantada dentro de una escena, según su dificultad. La misma tabla que `SCENE_WEIGHT` en PULSO. */
const SCENE_WEIGHT: Record<string, number> = { paseo: 0.2, facil: 0.3, normal: 0.6, dificil: 0.9, extremo: 1.25 };
const DEFAULT_SCENE_LEN = 16;
/** Dos acciones más juntas que esto cuentan como una. */
const TOGETHER = 0.2;

/** Algo que el nivel pide hacer: en qué segundo y cuánto pesa (1 = un salto del mundo de siempre). */
export interface MapAction {
  t: number;
  w: number;
}

/** Lo que piden las escenas y los tramos que cubren. Donde nadie canta, un golpe cada 0,6 s. La misma cuenta que `sceneActs`. */
function sceneActions(m: LevelMap): { spans: [number, number][]; acts: MapAction[] } {
  const beat = 60 / m.bpm;
  const sung: number[] = [];
  for (const o of m.objs) {
    if (o.k === 'word') sung.push(o.t * beat);
    else if (o.k === 'verse') {
      const words = Math.max(1, String(o.txt ?? '').split(/\s+/).filter(Boolean).length);
      for (let i = 0; i < words; i++) sung.push((o.t + (n(o.len, DEFAULT_LEN.verse!) * i) / words) * beat);
    }
  }
  sung.sort((a, b) => a - b);
  const spans: [number, number][] = [];
  const acts: MapAction[] = [];
  let from = -99;
  for (const o of m.objs.filter((q) => q.k === 'scene').sort((a, b) => a.t - b.t)) {
    const a = Math.max(from, o.t * beat);
    const b = (o.t + n(o.len, DEFAULT_SCENE_LEN)) * beat;
    if (b <= a) continue;
    from = b;
    spans.push([a, b]);
    const w = SCENE_WEIGHT[String(o.dif)] ?? SCENE_WEIGHT.normal!;
    const hits = sung.filter((t) => t >= a && t < b);
    if (!hits.length) for (let t = a + 0.6; t < b; t += 0.6) hits.push(t);
    let last = -9;
    for (const t of hits)
      if (t - last > TOGETHER) {
        acts.push({ t, w });
        last = t;
      }
  }
  return { spans, acts };
}

/** Todo lo que el nivel pide hacer, en orden. La misma cuenta que `levelPace` en PULSO. */
export function mapActions(m: LevelMap): MapAction[] {
  const beat = 60 / m.bpm;
  const world: number[] = [];
  let end: number | null = null;
  for (const o of [...m.objs].sort((a, b) => a.t - b.t)) {
    if (ACTION.has(o.k) || (o.k === 'block' && n(o.h, DEFAULT_BLOCK_H) < 200)) world.push(o.t * beat);
    else if (FLOOR.has(o.k)) {
      if (end !== null && !o.join && (o.t - end) * beat > 0.15) world.push(end * beat);
      end = Math.max(end ?? -99, o.t + n(o.len, DEFAULT_LEN[o.k]!));
    }
  }
  const { spans, acts } = sceneActions(m);
  let last = -9;
  // Lo que queda debajo de una escena no se juega: no cuenta.
  for (const t of world.filter((q) => !spans.some(([a, b]) => q >= a && q < b)).sort((a, b) => a - b))
    if (t - last > TOGETHER) {
      acts.push({ t, w: 1 });
      last = t;
    }
  return acts.sort((a, b) => a.t - b.t);
}

/** Acciones por segundo y la dificultad que les toca (los mismos cortes que `paceLevel` en PULSO). */
export function mapPace(m: LevelMap): { pace: number; difficulty: Difficulty } {
  const a = mapActions(m);
  const pace = a.length > 1 ? a.reduce((sum, q) => sum + q.w, 0) / Math.max(10, a.at(-1)!.t - a[0]!.t) : 0;
  const felt = pace * m.vel; // el mismo ritmo cuesta más si el nivel corre más rápido
  return { pace, difficulty: felt < 0.55 ? 'facil' : felt < 1 ? 'normal' : felt < 1.6 ? 'dificil' : 'extremo' };
}

/** Cuánto dura: hasta el final escrito o la última pieza. */
export function mapDuration(m: LevelMap): number {
  const last = m.objs.reduce((q, o) => Math.max(q, o.t + n(o.len, 0)), 0);
  return Math.round(m.inicio + ((m.fin || last) * 60) / m.bpm);
}

/** Portada: cuánto pide el nivel en cada tramo, de principio a fin. */
export function mapBars(m: LevelMap, count: number): number[] {
  const end = Math.max(1, mapDuration(m));
  const bins = new Array<number>(count).fill(0);
  for (const { t, w } of mapActions(m)) bins[Math.max(0, Math.min(count - 1, Math.floor((t / end) * count)))]! += w;
  const max = Math.max(...bins, 1);
  return bins.map((v) => 14 + (v / max) * 86);
}
