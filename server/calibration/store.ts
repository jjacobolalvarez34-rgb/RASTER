// Calibración del lugar (Etapas 3a y 3b, D-029): dónde cae la imagen y qué hay en la pared.
// Se guarda por lugar en .raster/lugares/<lugar>.json (sobrevive a reinicios).
//
// Cada lugar tiene uno o más **montajes** con nombre (la pared del fondo, la tarima del viernes…).
// Un montaje guarda: la pared (4 esquinas), las caras extra, lo tapado (máscaras) y los objetos
// reales trazados (repisas, cuadros…). El estado que se manda siempre es el del montaje activo,
// así los juegos y el panel no necesitan saber de montajes.
//
// El patrón de prueba y el modo calibrar no se guardan: son de la sesión.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  isValidMesh,
  isValidQuad,
  LAYER_CONTENTS,
  LAYER_SHAPES,
  MAX_CUTS,
  MAX_OUTLINE_POINTS,
  isValidScale,
  MAX_HULL_POINTS,
  MAX_SOLIDS,
  OBJECT_CLASSES,
  OBJECT_ROLES,
  spaceMapFromLayout,
  type CalibrationCut,
  type CalibrationFace,
  type CalibrationLayout,
  type CalibrationObject,
  type CalibrationSolid,
  type CalibrationState,
  type LayerContent,
  type LayerSel,
  type LayerShape,
  type MontajeAction,
  type NormPoint,
  type NormQuad,
  type ObjectClass,
  type ObjectRole,
  type SpaceMap,
  type SpaceScale,
} from '@raster/shared';

/** Nombre de archivo seguro para el lugar: minúsculas, números y guiones. */
export function venueSlug(name: string): string {
  // Sin \p{M}: el Node de Android viene sin datos de Unicode (ver names.ts). Allí normalize()
  // puede no separar las tildes, así que las más comunes se quitan también a mano.
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[áàäâã]/gi, 'a')
    .replace(/[éèëê]/gi, 'e')
    .replace(/[íìïî]/gi, 'i')
    .replace(/[óòöôõ]/gi, 'o')
    .replace(/[úùüû]/gi, 'u')
    .replace(/ñ/gi, 'n')
    .replace(/ç/gi, 'c')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'principal';
}

/** Un punto con números válidos, cerca de la ventana (se permite salir un poco: proyector que desborda). */
function okPoint(p: unknown): boolean {
  const { x, y } = (p ?? {}) as { x: unknown; y: unknown };
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) && x >= -0.5 && x <= 1.5 && y >= -0.5 && y <= 1.5;
}

/** ¿Son 4 esquinas con números válidos, dentro de un margen razonable y sin cruzarse? */
export function isValidCorners(value: unknown): value is NormQuad {
  if (!Array.isArray(value) || value.length !== 4 || !value.every(okPoint)) return false;
  return isValidQuad(value as NormQuad);
}

export const MAX_MASKS = 16;
export const MAX_MASK_POINTS = 32;

/** ¿Son máscaras válidas? Hasta 16 polígonos de 3 a 32 puntos, cerca de la ventana. */
export function isValidMasks(value: unknown): value is NormPoint[][] {
  if (!Array.isArray(value) || value.length > MAX_MASKS) return false;
  return value.every((poly) => Array.isArray(poly) && poly.length >= 3 && poly.length <= MAX_MASK_POINTS && poly.every(okPoint));
}

export const MAX_FACES = 6;

/** Contorno de una forma libre: de 3 a 32 puntos dentro de su caja (con un margen). */
function isValidOutline(value: unknown): value is NormPoint[] {
  return Array.isArray(value) && value.length >= 3 && value.length <= MAX_OUTLINE_POINTS && value.every(okPoint);
}

/** Forma (y contorno, si es libre) de una capa o un recorte (D-053). */
function isValidShape(forma: unknown, contorno: unknown, optional: boolean): boolean {
  if (forma === undefined) return optional && contorno === undefined;
  if (!LAYER_SHAPES.includes(forma as LayerShape)) return false;
  if (forma === 'libre') return isValidOutline(contorno);
  return contorno === undefined;
}

/** ¿Son caras válidas? Hasta 6, cada una con nombre corto y 4 esquinas válidas (y forma y contenido, D-053). */
export function isValidFaces(value: unknown): value is CalibrationFace[] {
  if (!Array.isArray(value) || value.length > MAX_FACES) return false;
  return value.every((f) => {
    const { name, corners, orientacion, forma, contorno, contenido, arte } = (f ?? {}) as Record<string, unknown>;
    if (orientacion !== undefined && orientacion !== 'vertical' && orientacion !== 'horizontal') return false;
    if (!isValidShape(forma, contorno, true)) return false;
    if (contenido !== undefined && !LAYER_CONTENTS.includes(contenido as LayerContent)) return false;
    if (arte !== undefined && (contenido !== 'arte' || typeof arte !== 'string' || !SAFE_ID.test(arte))) return false;
    return typeof name === 'string' && name.trim().length > 0 && name.length <= 24 && isValidCorners(corners);
  });
}

/** ¿Son recortes válidos? Hasta 16, con forma de la biblioteca y 4 esquinas válidas. */
export function isValidCuts(value: unknown): value is CalibrationCut[] {
  if (!Array.isArray(value) || value.length > MAX_CUTS) return false;
  return value.every((c) => {
    const { forma, corners, contorno } = (c ?? {}) as Record<string, unknown>;
    return isValidShape(forma, contorno, false) && isValidCorners(corners);
  });
}

/** ¿Son objetos 3D válidos? Hasta 3, con nombre corto, medidas de 1 a 2000 cm y una matriz 3×4 de números. */
export function isValidSolids(value: unknown): value is CalibrationSolid[] {
  if (!Array.isArray(value) || value.length > MAX_SOLIDS) return false;
  const names = new Set<string>();
  return value.every((o) => {
    const { name, w, h, d, P } = (o ?? {}) as Record<string, unknown>;
    if (typeof name !== 'string' || !name.trim() || name.length > 24 || names.has(name)) return false;
    names.add(name);
    const cm = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 1 && n <= 2000;
    if (!cm(w) || !cm(h) || !cm(d)) return false;
    // Forma propia (D-087): envolvente de hasta 64 puntos dentro de la caja, y hasta 6 normales.
    const { hull, normales } = o as Record<string, unknown>;
    const nums = (v: unknown, max: number, lo: number, hi: number) =>
      Array.isArray(v) && v.length >= 3 && v.length <= max && v.length % 3 === 0 && v.every((k) => typeof k === 'number' && Number.isFinite(k) && k >= lo && k <= hi);
    if (hull !== undefined && !nums(hull, 3 * MAX_HULL_POINTS, -2001, 2001)) return false;
    if (normales !== undefined && !nums(normales, 18, -1.001, 1.001)) return false;
    return Array.isArray(P) && P.length === 12 && P.every((k) => typeof k === 'number' && Number.isFinite(k)) && P.some((k) => k !== 0);
  });
}

export const MAX_OBJECTS = 24;
export const MAX_MONTAJES = 12;
const SAFE_ID = /^[\w-]{1,24}$/;

/** ¿Son objetos válidos? Hasta 24, con id, nombre, papel y de 3 a 32 puntos (4 si es rectángulo). */
export function isValidObjects(value: unknown): value is CalibrationObject[] {
  if (!Array.isArray(value) || value.length > MAX_OBJECTS) return false;
  const ids = new Set<string>();
  return value.every((o) => {
    const { id, name, role, shape, points, clase } = (o ?? {}) as Record<string, unknown>;
    if (clase !== undefined && !OBJECT_CLASSES.includes(clase as ObjectClass)) return false;
    if (typeof id !== 'string' || !SAFE_ID.test(id) || ids.has(id)) return false;
    ids.add(id);
    if (typeof name !== 'string' || !name.trim() || name.length > 24) return false;
    if (!OBJECT_ROLES.includes(role as ObjectRole)) return false;
    if (shape !== 'rect' && shape !== 'libre') return false;
    if (!Array.isArray(points) || points.length < 3 || points.length > MAX_MASK_POINTS || !points.every(okPoint)) return false;
    return shape === 'libre' || points.length === 4;
  });
}

interface Montaje extends CalibrationLayout {
  id: string;
  name: string;
}

/** Un lugar entero como se guarda (archivo local o nube): sus montajes y cuál está activo. */
export interface VenueData {
  effects: boolean;
  active: string;
  montajes: Montaje[];
}

const emptyMontaje = (id: string, name: string): Montaje => ({ id, name, corners: null, faces: [], masks: [], objects: [], mesh: null, escala: null, solids: [], cuts: [] });
const cleanName = (name: unknown, fallback: string) => (typeof name === 'string' && name.trim() ? name.trim().slice(0, 32) : fallback);
const round = (n: number) => Math.round(n * 1e5) / 1e5;
const roundPts = <T extends NormPoint[]>(pts: T): T => pts.map(({ x, y }) => ({ x: round(x), y: round(y) })) as T;
/** Copias limpias: los campos del mapa del espacio (clase, orientación) solo si vienen. */
const copyObject = (o: CalibrationObject): CalibrationObject => ({
  id: o.id,
  name: o.name.trim(),
  role: o.role,
  shape: o.shape,
  points: roundPts(o.points),
  ...(o.clase ? { clase: o.clase } : {}),
});
const copySolid = (o: CalibrationSolid): CalibrationSolid => ({
  name: o.name.trim(),
  w: o.w,
  h: o.h,
  d: o.d,
  P: [...o.P],
  ...(o.hull ? { hull: o.hull.map((k) => Math.round(k * 10) / 10) } : {}),
  ...(o.normales ? { normales: o.normales.map((k) => Math.round(k * 1000) / 1000) } : {}),
});
const copyScale = (e: SpaceScale): SpaceScale => ({ anchoCm: e.anchoCm, altoCm: e.altoCm, fuente: e.fuente });
const copyFace = (f: CalibrationFace): CalibrationFace => ({
  name: f.name.trim(),
  corners: roundPts(f.corners),
  ...(f.orientacion ? { orientacion: f.orientacion } : {}),
  ...(f.forma && f.forma !== 'rect' ? { forma: f.forma } : {}),
  ...(f.forma === 'libre' && f.contorno ? { contorno: roundPts(f.contorno) } : {}),
  ...(f.contenido && f.contenido !== 'auto' ? { contenido: f.contenido } : {}),
  ...(f.contenido === 'arte' && f.arte ? { arte: f.arte } : {}),
});
const copyCut = (c: CalibrationCut): CalibrationCut => ({
  forma: c.forma,
  corners: roundPts(c.corners),
  ...(c.forma === 'libre' && c.contorno ? { contorno: roundPts(c.contorno) } : {}),
});

/**
 * Lee un montaje entero (lo que manda el editor o el celular) y lo deja limpio, o null si algo no
 * es válido. Lo que no viene (malla, medidas, objetos 3D, recortes) queda `undefined`: "como estaba".
 */
export function cleanLayout(layout: unknown): CalibrationLayout | null {
  const l = (layout ?? {}) as Record<string, unknown>;
  const cornersOk = l.corners === null || isValidCorners(l.corners);
  // La malla es opcional: si no viene, queda como estaba (clientes viejos no la mandan).
  const meshOk = l.mesh === undefined || l.mesh === null || isValidMesh(l.mesh);
  // Las medidas también son opcionales (clientes viejos no las mandan).
  const scaleOk = l.escala === undefined || l.escala === null || isValidScale(l.escala);
  // Los objetos 3D también (Etapa 7), y los recortes con forma (D-053).
  const solidsOk = l.solids === undefined || isValidSolids(l.solids);
  const cutsOk = l.cuts === undefined || isValidCuts(l.cuts);
  if (!cornersOk || !meshOk || !scaleOk || !solidsOk || !cutsOk || !isValidFaces(l.faces) || !isValidMasks(l.masks) || !isValidObjects(l.objects)) return null;
  return {
    corners: l.corners ? roundPts(l.corners as NormQuad) : null,
    faces: l.faces.map(copyFace),
    masks: l.masks.map((p) => roundPts(p)),
    objects: l.objects.map(copyObject),
    mesh: l.mesh === undefined ? undefined : l.mesh ? roundPts(l.mesh as NormPoint[]) : null,
    escala: l.escala === undefined ? undefined : l.escala ? copyScale(l.escala as SpaceScale) : null,
    solids: l.solids === undefined ? undefined : (l.solids as CalibrationSolid[]).map(copySolid),
    cuts: l.cuts === undefined ? undefined : (l.cuts as CalibrationCut[]).map(copyCut),
  };
}

export class CalibrationStore {
  private montajes: Montaje[] = [emptyMontaje('m1', 'Montaje 1')];
  private active = 'm1';
  private readonly venue: string;
  private effects = true;
  private pattern = false;
  private scan = false;
  private editing = false;
  /** Mapping desde el celular (D-053): guías en la pared y la capa elegida. No se guardan. */
  private mapping = false;
  private mapSel: LayerSel | null = null;
  /** Forma de la ventana de la pantalla (ancho / alto). */
  private aspecto = 16 / 9;

  /** `dir`: carpeta de lugares (null = solo en memoria, para pruebas). */
  constructor(
    private dir: string | null,
    venue = 'principal',
  ) {
    this.venue = venue;
    this.load();
  }

  private file(): string | null {
    return this.dir ? join(this.dir, `${venueSlug(this.venue)}.json`) : null;
  }

  private get cur(): Montaje {
    return this.montajes.find((m) => m.id === this.active) ?? this.montajes[0]!;
  }

  /** Lee un montaje guardado; lo que no sea válido queda vacío (no se pierde el resto). */
  private static readMontaje(raw: Record<string, unknown>, id: string, name: string): Montaje {
    const m = emptyMontaje(id, name);
    if (isValidCorners(raw.corners)) m.corners = raw.corners;
    if (isValidFaces(raw.faces)) m.faces = raw.faces;
    if (isValidMasks(raw.masks)) m.masks = raw.masks;
    if (isValidObjects(raw.objects)) m.objects = raw.objects;
    if (isValidMesh(raw.mesh)) m.mesh = raw.mesh;
    if (isValidScale(raw.escala)) m.escala = raw.escala;
    if (isValidSolids(raw.solids)) m.solids = raw.solids;
    if (isValidCuts(raw.cuts)) m.cuts = raw.cuts;
    return m;
  }

  private load(): void {
    const file = this.file();
    if (!file || !existsSync(file)) return;
    try {
      this.apply(JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>);
    } catch {
      /* archivo dañado: sin calibrar */
    }
  }

  /** Toma un lugar guardado (archivo o nube), validando cada parte como al leer el archivo. */
  private apply(saved: Record<string, unknown>): void {
    if (typeof saved.effects === 'boolean') this.effects = saved.effects;
    if (Array.isArray(saved.montajes) && saved.montajes.length) {
      const list: Montaje[] = [];
      for (const raw of saved.montajes.slice(0, MAX_MONTAJES) as Record<string, unknown>[]) {
        const r = raw ?? {};
        const id = typeof r.id === 'string' && SAFE_ID.test(r.id) && !list.some((m) => m.id === r.id) ? r.id : `m${list.length + 1}`;
        list.push(CalibrationStore.readMontaje(r, id, cleanName(r.name, `Montaje ${list.length + 1}`)));
      }
      this.montajes = list;
      this.active = list.some((m) => m.id === saved.active) ? String(saved.active) : list[0]!.id;
    } else {
      // Formato viejo (antes de los montajes): todo pasa al "Montaje 1".
      this.montajes = [CalibrationStore.readMontaje(saved, 'm1', 'Montaje 1')];
      this.active = 'm1';
    }
  }

  /** El lugar entero (lo que se guarda en el archivo), para subirlo a la nube (modo en línea). */
  exportVenue(): { venue: string; data: VenueData } {
    return { venue: this.venue, data: structuredClone({ effects: this.effects, active: this.active, montajes: this.montajes }) };
  }

  /**
   * Reemplaza el lugar por uno bajado de la nube. Se valida igual que el archivo; si no trae ningún
   * montaje que sirva, no se toca nada. Lo de antes se pisa: el panel pide confirmarlo.
   */
  importVenue(data: unknown): boolean {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
    const d = data as Record<string, unknown>;
    if (!Array.isArray(d.montajes) || !d.montajes.length || d.montajes.some((m) => !m || typeof m !== 'object')) return false;
    this.apply(d);
    this.save();
    return true;
  }

  private save(): void {
    const file = this.file();
    if (!file) return;
    mkdirSync(this.dir!, { recursive: true });
    const data = { venue: this.venue, effects: this.effects, active: this.active, montajes: this.montajes, savedAt: new Date().toISOString() };
    writeFileSync(file, JSON.stringify(data, null, 2));
  }

  get(): CalibrationState {
    const m = this.cur;
    return structuredClone({
      venue: this.venue,
      corners: m.corners,
      pattern: this.pattern,
      scan: this.scan,
      editing: this.editing,
      effects: this.effects,
      masks: m.masks,
      faces: m.faces,
      objects: m.objects,
      mesh: m.mesh ?? null,
      escala: m.escala ?? null,
      solids: m.solids ?? [],
      cuts: m.cuts ?? [],
      aspecto: this.aspecto,
      mapping: this.mapping,
      mapSel: this.mapSel,
      montaje: m.id,
      montajes: this.montajes.map(({ id, name }) => ({ id, name })),
    });
  }

  /** Mueve las esquinas. Devuelve false (y no cambia nada) si no son válidas. */
  setCorners(corners: unknown): boolean {
    if (!isValidCorners(corners)) return false;
    this.cur.corners = roundPts(corners);
    this.save();
    return true;
  }

  /** Vuelve a cero la pared (y su malla) y quita las caras (las máscaras y los objetos se borran aparte). */
  reset(): void {
    this.cur.corners = null;
    this.cur.mesh = null;
    this.cur.faces = [];
    this.cur.solids = [];
    this.save();
  }

  /** Reemplaza las máscaras. Devuelve false (y no cambia nada) si no son válidas. */
  setMasks(masks: unknown): boolean {
    if (!isValidMasks(masks)) return false;
    this.cur.masks = masks.map((p) => roundPts(p));
    this.save();
    return true;
  }

  /** Reemplaza las caras extra. Devuelve false (y no cambia nada) si no son válidas. */
  setFaces(faces: unknown): boolean {
    if (!isValidFaces(faces)) return false;
    this.cur.faces = faces.map(copyFace);
    this.save();
    return true;
  }

  /** Reemplaza los objetos trazados. Devuelve false (y no cambia nada) si no son válidos. */
  setObjects(objects: unknown): boolean {
    if (!isValidObjects(objects)) return false;
    this.cur.objects = objects.map(copyObject);
    this.save();
    return true;
  }

  /** Reemplaza todo el montaje activo de una vez. Si algo no es válido, no cambia nada. */
  setLayout(layout: unknown): boolean {
    const l = cleanLayout(layout);
    if (!l) return false;
    const m = this.cur;
    m.corners = l.corners;
    m.faces = l.faces;
    m.masks = l.masks;
    m.objects = l.objects;
    if (l.mesh !== undefined) m.mesh = l.mesh;
    if (l.escala !== undefined) m.escala = l.escala;
    if (l.solids !== undefined) m.solids = l.solids;
    if (l.cuts !== undefined) m.cuts = l.cuts;
    this.save();
    return true;
  }

  /** Mapping desde el celular: prender las guías (y cuál capa está elegida). */
  setMapping(on: boolean, sel: unknown): boolean {
    if (typeof on !== 'boolean') return false;
    const s = (sel ?? null) as LayerSel | null;
    const okSel = s === null || ((s.kind === 'pared' || s.kind === 'capa' || s.kind === 'recorte') && Number.isInteger(s.index) && s.index >= 0 && s.index < 64);
    if (!okSel) return false;
    this.mapping = on;
    this.mapSel = on && s ? { kind: s.kind, index: s.index } : null;
    return true;
  }

  /** La pantalla avisó la forma de su ventana. Devuelve true si cambió. */
  setViewport(size: unknown): boolean {
    const { w, h } = (size ?? {}) as { w: unknown; h: unknown };
    if (typeof w !== 'number' || typeof h !== 'number' || !(w > 0) || !(h > 0)) return false;
    const a = Math.min(4, Math.max(0.25, w / h));
    if (Math.abs(a - this.aspecto) < 0.005) return false;
    this.aspecto = Math.round(a * 1000) / 1000;
    return true;
  }

  /** Elegir, crear (vacío o copia del activo), renombrar o borrar un montaje. */
  montaje(req: unknown): boolean {
    const r = (req ?? {}) as MontajeAction;
    if (r.action === 'select') {
      if (!this.montajes.some((m) => m.id === r.id)) return false;
      this.active = r.id;
    } else if (r.action === 'new') {
      if (this.montajes.length >= MAX_MONTAJES) return false;
      let n = this.montajes.length + 1;
      while (this.montajes.some((m) => m.id === `m${n}`)) n++;
      const base = r.copy ? structuredClone(this.cur) : emptyMontaje('', '');
      const m: Montaje = { ...base, id: `m${n}`, name: cleanName(r.name, `Montaje ${n}`) };
      this.montajes.push(m);
      this.active = m.id;
    } else if (r.action === 'rename') {
      const m = this.montajes.find((x) => x.id === r.id);
      if (!m || typeof r.name !== 'string' || !r.name.trim()) return false;
      m.name = cleanName(r.name, m.name);
    } else if (r.action === 'delete') {
      if (this.montajes.length <= 1 || !this.montajes.some((m) => m.id === r.id)) return false;
      this.montajes = this.montajes.filter((m) => m.id !== r.id);
      if (this.active === r.id) this.active = this.montajes[0]!.id;
    } else return false;
    this.save();
    return true;
  }

  /** Medidas reales de la pared del montaje activo (null = sin medir). */
  setScale(escala: unknown): boolean {
    if (escala !== null && !isValidScale(escala)) return false;
    this.cur.escala = escala ? copyScale(escala) : null;
    this.save();
    return true;
  }

  /** Mapa del espacio del montaje activo (D-033): lo que leen los juegos y los generadores. */
  spaceMap(): SpaceMap {
    return structuredClone(spaceMapFromLayout(this.cur));
  }

  setEffects(on: boolean): void {
    this.effects = on;
    this.save();
  }

  setPattern(on: boolean): void {
    this.pattern = on;
  }

  /** Escaneo (Etapa 9): mostrar las marcas para la foto. */
  setScan(on: boolean): void {
    this.scan = on;
  }

  setEditing(on: boolean): void {
    this.editing = on;
    // Al calibrar se ve el patrón (es lo que se alinea con la pared); al terminar, se apaga.
    this.pattern = on;
  }
}
