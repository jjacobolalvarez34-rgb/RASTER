import { describe, expect, it } from 'vitest';
import type { CalibrationLayout, CalibrationObject, NormQuad } from './protocol.ts';
import { applyHomography, homography, rectQuad } from './geometry/homography.ts';
import { ellipsePoints, faceOrientation, isValidScale, objectClass, objectSizeCm, scaleFromPaper, sharedEdges, spaceMapFromLayout, toWallCm, type SpaceSurface } from './spacemap.ts';

const rect = (x1: number, y1: number, x2: number, y2: number): NormQuad => [
  { x: x1, y: y1 },
  { x: x2, y: y1 },
  { x: x2, y: y2 },
  { x: x1, y: y2 },
];
const obj = (id: string, name: string, pts: NormQuad, extra: Partial<CalibrationObject> = {}): CalibrationObject => ({ id, name, role: 'plataforma', shape: 'rect', points: pts, ...extra });

// La prueba de cierre de la 3d: una pared con una repisa, un cuadro, un globo y una mesa delante.
// La pared ocupa la parte de arriba de la imagen; la mesa, la de abajo, y comparten el borde.
const WALL = rect(0.1, 0.1, 0.9, 0.6);
const TABLE: NormQuad = [{ x: 0.2, y: 0.6 }, { x: 0.8, y: 0.6 }, { x: 0.9, y: 0.95 }, { x: 0.1, y: 0.95 }];
const layout: CalibrationLayout = {
  corners: WALL,
  faces: [{ name: 'Mesa', corners: TABLE }],
  masks: [],
  objects: [
    obj('r1', 'Repisa de botellas', rect(0.5, 0.3, 0.7, 0.32)),
    obj('c1', 'Cuadro', rect(0.15, 0.15, 0.3, 0.35), { role: 'decorativo' }),
    obj('g1', 'Bomba roja', rect(0.75, 0.15, 0.85, 0.3), { role: 'rebote', clase: 'globo' }),
    obj('v1', 'Vaso', rect(0.45, 0.7, 0.5, 0.75), { role: 'muro' }),
  ],
  mesh: null,
  escala: { anchoCm: 400, altoCm: 250, fuente: 'medida' },
};

describe('mapa del espacio (3d, D-033)', () => {
  it('arma superficies con su orientación: la pared vertical, la mesa horizontal', () => {
    const map = spaceMapFromLayout(layout);
    expect(map.version).toBe(1);
    expect(map.superficies.map((s) => [s.id, s.nombre, s.orientacion])).toEqual([
      ['pared', 'Pared', 'vertical'],
      ['cara-1', 'Mesa', 'horizontal'],
    ]);
  });

  it('encuentra el borde que comparten la pared y la mesa', () => {
    const map = spaceMapFromLayout({ ...layout, faces: [{ name: 'Mesa', corners: [WALL[3], WALL[2], { x: 0.95, y: 0.95 }, { x: 0.05, y: 0.95 }] }] });
    expect(map.bordes).toHaveLength(1);
    expect(map.bordes[0]!.entre).toEqual(['pared', 'cara-1']);
    expect(map.bordes[0]!.segmento).toEqual([WALL[2], WALL[3]]);
  });

  it('cada objeto lleva su clase (la guardada o la de su nombre) y la superficie donde está', () => {
    const map = spaceMapFromLayout(layout);
    expect(map.objetos.map((o) => [o.id, o.clase, o.superficie, o.rol])).toEqual([
      ['r1', 'repisa', 'pared', 'plataforma'],
      ['c1', 'cuadro', 'pared', 'decorativo'],
      ['g1', 'globo', 'pared', 'rebote'],
      ['v1', 'otro', 'cara-1', 'muro'],
    ]);
  });

  it('las medidas en cm se parecen a las reales', () => {
    const map = spaceMapFromLayout(layout);
    // La pared mide 400 × 250 cm y ocupa 0,8 × 0,5 de la imagen: la repisa (0,2 × 0,02) mide 100 × 10 cm.
    const size = objectSizeCm(map, map.objetos[0]!)!;
    expect(size.ancho).toBeCloseTo(100, 5);
    expect(size.alto).toBeCloseTo(10, 5);
    const origin = toWallCm(map, WALL[0])!;
    expect(origin.x).toBeCloseTo(0, 5);
    expect(origin.y).toBeCloseTo(0, 5);
    const far = toWallCm(map, WALL[2])!;
    expect(far.x).toBeCloseTo(400, 5);
    expect(far.y).toBeCloseTo(250, 5);
  });

  it('sin medidas no inventa centímetros', () => {
    const map = spaceMapFromLayout({ ...layout, escala: null });
    expect(objectSizeCm(map, map.objetos[0]!)).toBeNull();
  });

  it('un montaje viejo (sin clase, orientación ni medidas) se convierte igual', () => {
    const old: CalibrationLayout = { corners: null, faces: [], masks: [], objects: [obj('a', 'Tele del fondo', rect(0.4, 0.4, 0.6, 0.6))] };
    const map = spaceMapFromLayout(old);
    expect(map.escala).toBeNull();
    expect(map.superficies[0]!.esquinas).toEqual(rect(0, 0, 1, 1));
    expect(map.objetos[0]).toMatchObject({ clase: 'pantalla', superficie: 'pared' });
  });

  it('adivina la clase por el nombre, con o sin tildes', () => {
    expect(objectClass({ name: 'Estante' })).toBe('repisa');
    expect(objectClass({ name: 'TV' })).toBe('pantalla');
    expect(objectClass({ name: 'Sofá' })).toBe('mueble');
    expect(objectClass({ name: 'La barra' })).toBe('mesa');
    expect(objectClass({ name: 'Póster de la banda' })).toBe('cuadro');
    expect(objectClass({ name: 'Cosa rara' })).toBe('otro');
    expect(objectClass({ name: 'Cosa rara', clase: 'planta' })).toBe('planta');
  });

  it('orientación de las caras: la guardada manda; si no, por el nombre', () => {
    expect(faceOrientation({ name: 'Tapa de la caja' })).toBe('horizontal');
    expect(faceOrientation({ name: 'Frente' })).toBe('vertical');
    expect(faceOrientation({ name: 'Frente', orientacion: 'horizontal' })).toBe('horizontal');
  });

  it('cada capa lleva su forma, su borde real y lo que muestra; los recortes van aparte (D-053)', () => {
    const map = spaceMapFromLayout({
      ...layout,
      faces: [
        { name: 'Mesa', corners: TABLE },
        { name: 'Globo', corners: rect(0.78, 0.2, 0.98, 0.4), forma: 'circulo', contenido: 'arte', arte: 'logo' },
      ],
      masks: [rect(0, 0, 0.05, 0.05)],
      cuts: [{ forma: 'triangulo', corners: rect(0.2, 0.2, 0.3, 0.3) }],
    });
    expect(map.superficies.map((s) => [s.id, s.forma, s.contenido, s.borde.length])).toEqual([
      ['pared', 'rect', 'auto', 4],
      ['cara-1', 'rect', 'auto', 4],
      ['cara-2', 'circulo', 'arte', 32],
    ]);
    expect(map.superficies[2]!.arte).toBe('logo');
    expect(map.recortes.map((r) => r.length)).toEqual([4, 3]);
    // La bomba roja (esquina de la caja del círculo, fuera del círculo) queda en la pared.
    expect(map.objetos.find((o) => o.id === 'g1')!.superficie).toBe('pared');
  });

  it('superficies que no se tocan no tienen borde', () => {
    const a: SpaceSurface = { id: 'a', nombre: 'A', orientacion: 'vertical', esquinas: rect(0, 0, 0.3, 0.3), forma: 'rect', borde: rect(0, 0, 0.3, 0.3), contenido: 'auto' };
    const b: SpaceSurface = { id: 'b', nombre: 'B', orientacion: 'vertical', esquinas: rect(0.5, 0.5, 0.8, 0.8), forma: 'rect', borde: rect(0.5, 0.5, 0.8, 0.8), contenido: 'auto' };
    expect(sharedEdges([a, b])).toEqual([]);
  });

  it('valida las medidas: entre 10 cm y 50 m, con su fuente', () => {
    expect(isValidScale({ anchoCm: 400, altoCm: 250, fuente: 'medida' })).toBe(true);
    expect(isValidScale({ anchoCm: 400, altoCm: 250, fuente: 'a4' })).toBe(true);
    expect(isValidScale({ anchoCm: 5, altoCm: 250, fuente: 'medida' })).toBe(false);
    expect(isValidScale({ anchoCm: 400, altoCm: 250 })).toBe(false);
    expect(isValidScale(null)).toBe(false);
  });
});

describe('óvalos y hoja A4 en el trazado (3d)', () => {
  it('el óvalo queda dentro de su caja y la toca en los cuatro lados', () => {
    const pts = ellipsePoints({ x1: 0.2, y1: 0.1, x2: 0.4, y2: 0.5 }, 24);
    expect(pts).toHaveLength(24);
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    expect(Math.min(...xs)).toBeCloseTo(0.2, 5);
    expect(Math.max(...xs)).toBeCloseTo(0.4, 5);
    expect(Math.min(...ys)).toBeCloseTo(0.1, 5);
    expect(Math.max(...ys)).toBeCloseTo(0.5, 5);
  });

  // Pared de 400 × 225 cm que llena una ventana de 16:9: 1 unidad de x = 400 cm, 1 de y = 225 cm.
  const WALL_FULL = rect(0, 0, 1, 1);
  it('hoja A4 parada: mide la pared', () => {
    const paper = rect(0.5, 0.5, 0.5 + 21 / 400, 0.5 + 29.7 / 225);
    expect(scaleFromPaper(WALL_FULL, paper, 16 / 9)).toEqual({ anchoCm: 400, altoCm: 225, fuente: 'a4' });
  });

  it('hoja A4 acostada: también', () => {
    const paper = rect(0.3, 0.3, 0.3 + 29.7 / 400, 0.3 + 21 / 225);
    expect(scaleFromPaper(WALL_FULL, paper, 16 / 9)).toEqual({ anchoCm: 400, altoCm: 225, fuente: 'a4' });
  });

  it('con la pared en perspectiva, se acerca a la medida real (±10 %)', () => {
    // Pared inclinada: se arma la hoja en coordenadas de la pared y se lleva a la imagen.
    const wall: NormQuad = [{ x: 0.1, y: 0.05 }, { x: 0.92, y: 0.12 }, { x: 0.88, y: 0.95 }, { x: 0.06, y: 0.9 }];
    const toImage = homography(rectQuad(400, 225), wall)!;
    const paper = rect(150, 80, 171, 109.7).map((p) => applyHomography(toImage, p));
    const s = scaleFromPaper(wall, paper, 16 / 9)!;
    expect(Math.abs(s.anchoCm - 400) / 400).toBeLessThan(0.1);
    expect(Math.abs(s.altoCm - 225) / 225).toBeLessThan(0.1);
  });

  it('una hoja que no es de 4 puntos o es un punto no da medidas', () => {
    expect(scaleFromPaper(WALL_FULL, rect(0.5, 0.5, 0.6, 0.6).slice(0, 3), 16 / 9)).toBeNull();
    expect(scaleFromPaper(WALL_FULL, rect(0.5, 0.5, 0.5, 0.5), 16 / 9)).toBeNull();
  });
});
