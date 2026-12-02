// Cada jugador se distingue por color Y forma (DISENO.md: hay daltónicos y los
// proyectores baratos cambian los colores). Las 8 combinaciones son únicas:
// 6 colores de mesa (ESTELA.md) y, desde el séptimo jugador, se repite color con otra forma.

export type TeamColor = 'red' | 'green' | 'blue' | 'white' | 'amber' | 'magenta';
export type Shape = 'circle' | 'square' | 'triangle' | 'diamond';

export interface Look {
  color: TeamColor;
  shape: Shape;
}

// Orden de los colores de mesa de ESTELA.md: los 4 primeros son los de la marca.
const COLORS: readonly TeamColor[] = ['red', 'green', 'blue', 'white', 'amber', 'magenta'];
const SHAPES: readonly Shape[] = ['circle', 'square', 'triangle', 'diamond'];

/** Look número `index` (0..7). Los 4 primeros son los 4 colores con 4 formas distintas. */
export function lookAt(index: number): Look {
  const color = COLORS[index % COLORS.length]!;
  const shape = SHAPES[(index + Math.floor(index / COLORS.length)) % SHAPES.length]!;
  return { color, shape };
}

/** Variable de `docs/marca/tokens.css` de cada color de equipo (DISENO.md). */
export const TEAM_COLOR_VAR: Record<TeamColor, string> = {
  red: '--raster-red',
  green: '--raster-green',
  blue: '--raster-blue-text', // versión clara del azul: se ve mejor proyectada
  white: '--raster-white',
  amber: '--raster-amber',
  magenta: '--raster-magenta',
};

/** Nombre del color en español, para textos y lectores de pantalla. */
export const TEAM_COLOR_NAME: Record<TeamColor, string> = {
  red: 'Rojo',
  green: 'Verde',
  blue: 'Azul',
  white: 'Blanco',
  amber: 'Ámbar',
  magenta: 'Magenta',
};

export const SHAPE_NAME: Record<Shape, string> = {
  circle: 'círculo',
  square: 'cuadrado',
  triangle: 'triángulo',
  diamond: 'rombo',
};
