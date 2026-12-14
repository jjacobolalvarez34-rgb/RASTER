// Simulador de paredes (D-034): mapas del espacio de prueba, reales e inventados. Cada generador
// se prueba contra todos: siempre debe salir un nivel que se pueda pasar.
// Coordenadas de la ventana (0–1), como las guarda el trazado.

import type { ObjectClass, ObjectRole, Point, SpaceMap, SpaceObject } from '@raster/shared';

const WHOLE = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
] as SpaceMap['superficies'][number]['esquinas'];

const rect = (x0: number, y0: number, x1: number, y1: number): Point[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];
const line = (x0: number, y: number, x1: number): Point[] => [
  { x: x0, y },
  { x: x1, y },
];

let n = 0;
const obj = (clase: ObjectClass, rol: ObjectRole, poligono: Point[]): SpaceObject => ({
  id: `o${++n}`,
  nombre: clase,
  clase,
  rol,
  forma: poligono.length === 4 ? 'rect' : 'libre',
  superficie: 'pared',
  poligono,
});

function wall(objetos: SpaceObject[], esquinas = WHOLE): SpaceMap {
  return {
    version: 1,
    escala: { anchoCm: 300, altoCm: 170, fuente: 'medida' },
    superficies: [{ id: 'pared', nombre: 'Pared', orientacion: 'vertical', esquinas, forma: 'rect', borde: [...esquinas], contenido: 'auto' }],
    bordes: [],
    objetos,
    recortes: [],
    origen: { metodo: 'trazado', corregidoPorHumano: true },
  };
}

export const PAREDES: Record<string, SpaceMap> = {
  vacia: wall([]),
  repisas: wall([obj('repisa', 'plataforma', line(0.1, 0.7, 0.3)), obj('repisa', 'plataforma', line(0.45, 0.5, 0.65)), obj('repisa', 'plataforma', line(0.7, 0.3, 0.9))]),
  bar: wall([
    obj('pantalla', 'decorativo', rect(0.6, 0.25, 0.85, 0.5)),
    obj('cuadro', 'decorativo', rect(0.15, 0.2, 0.3, 0.4)),
    obj('repisa', 'plataforma', rect(0.35, 0.6, 0.55, 0.63)),
    obj('mueble', 'muro', rect(0.4, 0.8, 0.6, 1)),
  ]),
  llena: wall([
    obj('cuadro', 'decorativo', rect(0.05, 0.1, 0.15, 0.25)),
    obj('cuadro', 'decorativo', rect(0.2, 0.1, 0.3, 0.25)),
    obj('repisa', 'plataforma', line(0.05, 0.45, 0.25)),
    obj('repisa', 'plataforma', line(0.35, 0.35, 0.5)),
    obj('repisa', 'plataforma', line(0.6, 0.55, 0.8)),
    obj('pantalla', 'peligro', rect(0.55, 0.1, 0.75, 0.3)),
    obj('mueble', 'muro', rect(0.85, 0.6, 0.95, 1)),
    obj('planta', 'decorativo', rect(0.3, 0.7, 0.38, 1)),
    obj('globo', 'rebote', rect(0.45, 0.75, 0.5, 0.82)),
  ]),
  // Pared vista de lado: el proyector no está de frente (la pared es un trapecio en la ventana).
  esquina: wall(
    [obj('repisa', 'plataforma', line(0.3, 0.55, 0.5)), obj('cuadro', 'decorativo', rect(0.55, 0.2, 0.7, 0.4))],
    [
      { x: 0.1, y: 0.05 },
      { x: 0.95, y: 0.15 },
      { x: 0.9, y: 0.9 },
      { x: 0.05, y: 0.95 },
    ] as SpaceMap['superficies'][number]['esquinas'],
  ),
  chica: wall([obj('cuadro', 'decorativo', rect(0.5, 0.5, 0.51, 0.51))]),
  // Un peligro enorme en el medio: hay que rodearlo.
  peligrosa: wall([obj('pantalla', 'peligro', rect(0.3, 0.2, 0.7, 0.75)), obj('repisa', 'plataforma', line(0.05, 0.5, 0.2))]),
};
