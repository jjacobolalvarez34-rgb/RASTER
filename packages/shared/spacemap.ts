// Mapa del espacio (Etapa 3d, D-033): un formato neutro que dice qué hay en el lugar, igual para
// todos los juegos. Superficies (pared, caras, mesa) con su orientación, los bordes donde se tocan,
// los objetos con su clase (cuadro, repisa, mesa…) y la escala en centímetros.
//
// No se guarda aparte: se arma desde el montaje (D-029), que sigue siendo lo que se guarda. Así lo
// que ya estaba trazado sirve tal cual, y lo nuevo (clase, orientación, medidas) son campos
// opcionales del montaje. Diseño: docs/diseno/ESCANEO-Y-GENERACION.md.
//
// Coordenadas: las de siempre, de la ventana de la pantalla (0–1). Las medidas en cm salen de
// enderezar cada superficie con su homografía y el ancho y alto reales que dio el operador.

import { applyHomography, homography, rectQuad, type Point, type Quad } from './geometry/homography.ts';
import { cutPolygon, shapePolygon } from './layers.ts';
import { boxModel, project } from './projector3d.ts';
import type { CalibrationLayout, CalibrationObject, LayerContent, LayerShape, NormQuad } from './protocol.ts';

/** Qué es un objeto real (vocabulario cerrado y pequeño, D-033). Aparte de su papel en el juego. */
export type ObjectClass = 'cuadro' | 'repisa' | 'mesa' | 'pantalla' | 'puerta' | 'ventana' | 'globo' | 'planta' | 'mueble' | 'otro';
export const OBJECT_CLASSES: readonly ObjectClass[] = ['cuadro', 'repisa', 'mesa', 'pantalla', 'puerta', 'ventana', 'globo', 'planta', 'mueble', 'otro'];
export const OBJECT_CLASS_NAME: Record<ObjectClass, string> = {
  cuadro: 'Cuadro',
  repisa: 'Repisa',
  mesa: 'Mesa',
  pantalla: 'Pantalla',
  puerta: 'Puerta',
  ventana: 'Ventana',
  globo: 'Globo',
  planta: 'Planta',
  mueble: 'Mueble',
  otro: 'Otro',
};

export type Orientation = 'vertical' | 'horizontal';

/** Medidas reales de la pared, que da el operador (o salen de una hoja A4 pegada en la pared). */
export interface SpaceScale {
  anchoCm: number;
  altoCm: number;
  fuente: 'medida' | 'a4';
}

export interface SpaceSurface {
  /** 'pared' es la pared principal; las caras extra son 'cara-1', 'cara-2'… en su orden. */
  id: string;
  nombre: string;
  orientacion: Orientation;
  esquinas: NormQuad;
  /** Forma de la capa dentro de sus esquinas (D-053). La pared es siempre 'rect'. */
  forma: LayerShape;
  /** El borde real en la ventana (0–1): la forma ya deformada. Para un rectángulo, sus esquinas. */
  borde: Point[];
  /** Qué muestra (D-053): 'auto' es lo de siempre. */
  contenido: LayerContent;
  /** Si muestra un arte del Estudio, su id. */
  arte?: string;
}

/** Dos superficies que se tocan, y el tramo donde se tocan (por ahí pasa el mundo plegado, D-038). */
export interface SpaceEdge {
  entre: [string, string];
  segmento: [Point, Point];
}

export interface SpaceObject {
  id: string;
  nombre: string;
  clase: ObjectClass;
  /** Papel en el juego (plataforma, muro…), el de siempre (D-023). */
  rol: CalibrationObject['role'];
  forma: CalibrationObject['shape'];
  /** Superficie donde está (la de arriba si hay varias); null si cae fuera de todas. */
  superficie: string | null;
  poligono: Point[];
}

/**
 * Un volumen medido con el asistente "Objeto 3D" (Etapa 7): una caja de ancho × alto × fondo cm.
 * `esquinas` son sus 8 esquinas en la ventana (0–1), en el orden de BOX_CORNERS (las 4 del frente y
 * después las 4 de atrás). Con ellas un juego sabe dónde está la caja y hacia dónde va su fondo.
 */
export interface SpaceSolid {
  nombre: string;
  ancho: number;
  alto: number;
  fondo: number;
  esquinas: Point[];
}

export interface SpaceMap {
  version: 1;
  escala: SpaceScale | null;
  superficies: SpaceSurface[];
  bordes: SpaceEdge[];
  objetos: SpaceObject[];
  /** Cajas del Objeto 3D (opcional: los mapas de antes no lo traen). */
  solidos?: SpaceSolid[];
  /** Zonas que no reciben luz: máscaras y recortes con forma (D-053), en la ventana (0–1). */
  recortes: Point[][];
  origen: { metodo: 'trazado' | 'escaneo'; corregidoPorHumano: boolean };
}

// ---- Adivinar la clase por el nombre (lo que ya está trazado no la tiene) ----

// Las tildes también se quitan a mano: el Node de Android viene sin datos de Unicode y ahí
// normalize() puede no separarlas (ver names.ts).
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[áàäâã]/g, 'a')
    .replace(/[éèëê]/g, 'e')
    .replace(/[íìïî]/g, 'i')
    .replace(/[óòöôõ]/g, 'o')
    .replace(/[úùüû]/g, 'u')
    .replace(/ñ/g, 'n');

const CLASS_WORDS: [ObjectClass, RegExp][] = [
  ['repisa', /repis|estante|anaquel|balda|botell/],
  ['cuadro', /cuadr|poster|afiche|foto|marco|lamina|espejo/],
  ['pantalla', /pantall|\btv\b|tele|televis|monitor/],
  ['mesa', /mesa|barra|mostrador|escritorio/],
  ['puerta', /puert/],
  ['ventana', /ventan/],
  ['globo', /globo|bomba/],
  ['planta', /plant|matera|maceta|arbol|flor/],
  ['mueble', /mueble|sofa|silla|banca|banco|caja|bafle|parlante|cajon|armario/],
];

/** Clase de un objeto: la guardada, o la que sugiere su nombre ("Repisa de botellas" → repisa). */
export function objectClass(o: Pick<CalibrationObject, 'name' | 'clase'>): ObjectClass {
  if (o.clase && OBJECT_CLASSES.includes(o.clase)) return o.clase;
  const name = fold(o.name);
  for (const [clase, re] of CLASS_WORDS) if (re.test(name)) return clase;
  return 'otro';
}

/** Orientación de una cara: la guardada, o por su nombre (la tapa de una caja o una mesa es horizontal). */
export function faceOrientation(f: { name: string; orientacion?: Orientation }): Orientation {
  if (f.orientacion === 'vertical' || f.orientacion === 'horizontal') return f.orientacion;
  return /mesa|tapa|arriba|encima|piso|suelo|techo|superior/.test(fold(f.name)) ? 'horizontal' : 'vertical';
}

// ---- Geometría ----

/** Punto dentro de un polígono (regla del rayo). */
export function insidePolygon(p: Point, poly: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Centro del polígono (promedio de los puntos: alcanza para decidir en qué superficie está). */
export function centroid(pts: readonly Point[]): Point {
  const s = pts.reduce((a, p) => ({ x: a.x + p.x, y: a.y + p.y }), { x: 0, y: 0 });
  return { x: s.x / pts.length, y: s.y / pts.length };
}

/** Dos esquinas cuentan como la misma si están a menos de esto (las caras se pegan al editarlas, D-021). */
export const EDGE_SNAP = 0.012;
const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) <= EDGE_SNAP;

/** Lados que comparten dos superficies: dos esquinas seguidas de una coinciden con dos esquinas seguidas de la otra. */
export function sharedEdges(surfaces: readonly SpaceSurface[]): SpaceEdge[] {
  const out: SpaceEdge[] = [];
  for (let i = 0; i < surfaces.length; i++)
    for (let j = i + 1; j < surfaces.length; j++) {
      const A = surfaces[i]!, B = surfaces[j]!;
      for (let a = 0; a < 4; a++) {
        const a0 = A.esquinas[a]!, a1 = A.esquinas[(a + 1) % 4]!;
        const hit = [0, 1, 2, 3].some((b) => {
          const b0 = B.esquinas[b]!, b1 = B.esquinas[(b + 1) % 4]!;
          return (near(a0, b0) && near(a1, b1)) || (near(a0, b1) && near(a1, b0));
        });
        if (hit) out.push({ entre: [A.id, B.id], segmento: [a0, a1] });
      }
    }
  return out;
}

// ---- Del montaje al mapa ----

/** El montaje, con lo que puede traer de más para el mapa (clase, orientación, escala: todo opcional). */
export type SpaceLayout = CalibrationLayout;

/** Toda la ventana, para cuando la pared todavía no se calibró. */
const WHOLE: NormQuad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

export function spaceMapFromLayout(layout: SpaceLayout): SpaceMap {
  const superficies: SpaceSurface[] = [
    {
      id: 'pared',
      nombre: 'Pared',
      orientacion: 'vertical',
      esquinas: layout.corners ?? WHOLE,
      forma: 'rect',
      borde: [...(layout.corners ?? WHOLE)],
      contenido: 'auto',
    },
    ...layout.faces.map((f, i): SpaceSurface => ({
      id: `cara-${i + 1}`,
      nombre: f.name,
      orientacion: faceOrientation(f),
      esquinas: f.corners,
      forma: f.forma ?? 'rect',
      borde: shapePolygon(f.corners, f.forma, f.contorno),
      contenido: f.contenido ?? 'auto',
      ...(f.arte ? { arte: f.arte } : {}),
    })),
  ];
  // Las caras se dibujan encima de la pared: un objeto va en la última superficie que lo contiene (por su borde real).
  const surfaceOf = (pts: readonly Point[]) => {
    const c = centroid(pts);
    for (let i = superficies.length - 1; i >= 0; i--) if (insidePolygon(c, superficies[i]!.borde)) return superficies[i]!.id;
    return null;
  };
  return {
    version: 1,
    escala: layout.escala ?? null,
    superficies,
    bordes: sharedEdges(superficies),
    objetos: layout.objects.map((o) => ({
      id: o.id,
      nombre: o.name,
      clase: objectClass(o),
      rol: o.role,
      forma: o.shape,
      superficie: surfaceOf(o.points),
      poligono: o.points,
    })),
    recortes: [...layout.masks, ...(layout.cuts ?? []).map(cutPolygon)],
    solidos: (layout.solids ?? []).flatMap((s): SpaceSolid[] => {
      const esquinas = boxModel(s.w, s.h, s.d).vertices.map((v) => project(s.P, v));
      if (esquinas.some((p) => !p)) return [];
      return [{ nombre: s.name, ancho: s.w, alto: s.h, fondo: s.d, esquinas: esquinas.map((p) => ({ x: p!.x, y: p!.y })) }];
    }),
    origen: { metodo: 'trazado', corregidoPorHumano: true },
  };
}

// ---- Medidas en centímetros ----

/**
 * Pasa un punto de la ventana a centímetros sobre la pared (0,0 = esquina de arriba a la izquierda).
 * null si no hay escala o la pared no se puede enderezar. Solo la pared tiene medidas por ahora:
 * las caras y la mesa las tendrán cuando el operador las mida.
 */
export function toWallCm(map: SpaceMap, p: Point): Point | null {
  const wall = map.superficies.find((s) => s.id === 'pared');
  if (!map.escala || !wall) return null;
  const m = homography(wall.esquinas as Quad, rectQuad(map.escala.anchoCm, map.escala.altoCm));
  return m ? applyHomography(m, p) : null;
}

/** Ancho y alto en cm de un objeto de la pared (su caja enderezada). null sin escala. */
export function objectSizeCm(map: SpaceMap, o: SpaceObject): { ancho: number; alto: number } | null {
  const pts = o.poligono.map((p) => toWallCm(map, p));
  if (pts.some((p) => !p)) return null;
  const xs = pts.map((p) => p!.x), ys = pts.map((p) => p!.y);
  return { ancho: Math.max(...xs) - Math.min(...xs), alto: Math.max(...ys) - Math.min(...ys) };
}

/** ¿Son medidas razonables? Entre 10 cm y 50 m por lado. */
export function isValidScale(value: unknown): value is SpaceScale {
  const s = (value ?? {}) as Record<string, unknown>;
  const ok = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 10 && n <= 5000;
  return ok(s.anchoCm) && ok(s.altoCm) && (s.fuente === 'medida' || s.fuente === 'a4');
}

// ---- Óvalos y hoja A4 (trazado) ----

/** Óvalo dentro de una caja, como polígono de n puntos (así lo entienden todos los juegos como forma libre). */
export function ellipsePoints(box: { x1: number; y1: number; x2: number; y2: number }, n = 24): Point[] {
  const cx = (box.x1 + box.x2) / 2, cy = (box.y1 + box.y2) / 2, rx = Math.abs(box.x2 - box.x1) / 2, ry = Math.abs(box.y2 - box.y1) / 2;
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry };
  });
}

/** Hoja A4 (cm). */
export const A4 = { corto: 21, largo: 29.7 } as const;

/**
 * Medidas de la pared a partir de una hoja A4 pegada en ella y trazada como rectángulo.
 * Se endereza la pared; la hoja ocupa una fracción de su ancho y de su alto, y como la hoja mide
 * 21 × 29,7 cm, sale cuánto mide la pared. La hoja puede estar parada o acostada: se elige la
 * lectura cuya proporción se parece más a la de la pared en la imagen (`aspect` = ancho/alto de
 * la ventana en píxeles, para pasar de coordenadas 0–1 a proporciones reales).
 */
export function scaleFromPaper(wall: NormQuad, paper: readonly Point[], aspect: number): SpaceScale | null {
  if (paper.length !== 4) return null;
  const m = homography(wall as Quad, rectQuad(1, 1));
  if (!m) return null;
  const p = paper.map((q) => applyHomography(m, q));
  const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  // Lados de la hoja en fracciones de la pared: arriba y abajo (ancho), izquierda y derecha (alto).
  const w = (dist(p[0]!, p[1]!) + dist(p[3]!, p[2]!)) / 2;
  const h = (dist(p[0]!, p[3]!) + dist(p[1]!, p[2]!)) / 2;
  if (!(w > 0.005 && h > 0.005)) return null;
  // Proporción de la pared en la imagen (aproximada: la perspectiva de la pared es leve).
  const wallW = ((dist(wall[0], wall[1]) + dist(wall[3], wall[2])) / 2) * aspect;
  const wallH = (dist(wall[0], wall[3]) + dist(wall[1], wall[2])) / 2;
  const seen = wallW / wallH;
  const options = [
    { anchoCm: A4.corto / w, altoCm: A4.largo / h }, // parada
    { anchoCm: A4.largo / w, altoCm: A4.corto / h }, // acostada
  ];
  const best = options.reduce((a, b) => (Math.abs(Math.log(a.anchoCm / a.altoCm / seen)) <= Math.abs(Math.log(b.anchoCm / b.altoCm / seen)) ? a : b));
  const scale: SpaceScale = { anchoCm: Math.round(best.anchoCm), altoCm: Math.round(best.altoCm), fuente: 'a4' };
  return isValidScale(scale) ? scale : null;
}
