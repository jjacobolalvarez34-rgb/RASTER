// Banco de pruebas de la física de RISCO: cinco salas hechas a mano (correr, trepar, dash, agua y
// todo junto). Fueron la primera Subida; hoy la Subida es una torre (tower.ts) y estas quedan para
// comprobar que un cambio en la física no vuelva imposible lo que antes se podía. Se dibujan con rectángulos (como la sala de prueba) para no contar
// puntos a mano. 40 × 23 bloques de 16 px = 640 × 368.
//
// Que cada sala se puede pasar lo prueba solver.ts (levels.test.ts).

import { buildRoom, type RoomData } from './game.ts';

export const COLS = 40;
export const ROWS = 23;

type Draw = (fill: (x0: number, y0: number, x1: number, y1: number, ch: string) => void, put: (x: number, y: number, ch: string) => void) => void;

/** Sala con paredes a los lados, techo con hueco de salida (de exitX0 a exitX1) y piso en la fila 20. */
function room(name: string, exit: [number, number] | null, draw: Draw): RoomData {
  const g: string[][] = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => (x === 0 || x === COLS - 1 || y === 0 || y >= 20 ? '#' : '.')));
  if (exit) for (let x = exit[0]; x <= exit[1]; x++) g[0]![x] = '.';
  const fill = (x0: number, y0: number, x1: number, y1: number, ch: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y]![x] = ch;
  };
  // Los objetos van en otra capa: debajo queda lo que haya (aire o agua).
  const items: string[][] = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => '.'));
  draw(fill, (x, y, ch) => {
    if (ch === 'P') g[y]![x] = ch;
    else items[y]![x] = ch;
  });
  return buildRoom(name, g.map((r) => r.join('')), items.map((r) => r.join('')));
}

export const BETA_ROOMS: readonly RoomData[] = [
  // 1. Correr y saltar: un pozo de pinchos y repisas en zigzag hasta el techo.
  room('La entrada', [17, 21], (fill, put) => {
    fill(9, 20, 12, 20, '^');
    fill(15, 18, 17, 19, '#');
    fill(20, 15, 25, 15, '#');
    fill(29, 12, 34, 12, '#');
    fill(35, 9, 38, 9, '#');
    fill(26, 6, 31, 6, '#');
    fill(16, 3, 22, 3, '#');
    put(3, 19, 'P');
    put(10, 17, 'o');
    put(37, 7, 'o');
    put(2, 13, 'o');
    fill(1, 14, 3, 14, '#');
  }),
  // 2. Doble salto y paredes: una repisa alta, un muro para trepar y pinchos abajo.
  room('El muro', [33, 37], (fill, put) => {
    fill(14, 20, 38, 20, '^');
    fill(5, 15, 8, 15, '#');
    fill(12, 5, 13, 19, '#');
    fill(17, 8, 20, 8, '#');
    fill(25, 10, 27, 10, '#');
    fill(31, 3, 32, 19, '#');
    put(3, 19, 'P');
    put(6, 13, 'o');
    put(22, 4, 'o');
    put(35, 12, 'o');
    fill(34, 13, 38, 13, '#');
  }),
  // 3. El dash: huecos que no se pasan saltando, y cristales que lo devuelven en el aire.
  room('Los cristales', [28, 32], (fill, put) => {
    fill(6, 20, 38, 20, '^');
    fill(1, 17, 5, 19, '#');
    fill(13, 16, 15, 16, '#');
    put(20, 13, '*');
    fill(25, 14, 27, 14, '#');
    fill(32, 10, 35, 10, '#');
    put(34, 6, '*');
    fill(24, 4, 26, 4, '#');
    put(3, 16, 'P');
    put(19, 10, 'o');
    put(37, 8, 'o');
  }),
  // 4. El agua: se nada por debajo de una losa, con pinchos en el fondo, y se sube por un pozo.
  room('La cisterna', [33, 36], (fill, put) => {
    fill(1, 12, 7, 19, '#');
    fill(8, 12, 29, 19, '~');
    fill(12, 19, 25, 19, '^');
    fill(12, 8, 29, 11, '#');
    fill(8, 1, 24, 7, '#'); // techo bajo: no se puede pasar por encima, hay que bucear
    fill(30, 8, 38, 19, '#');
    fill(26, 3, 29, 11, '~');
    fill(25, 3, 25, 7, '#');
    fill(30, 3, 38, 4, '#');
    fill(30, 5, 38, 7, '#');
    put(3, 11, 'P');
    put(18, 17, 'o');
    put(27, 2, 'o');
  }),
  // 5. La cumbre: trepar, dash largo, cristal y la bandera arriba.
  room('La cumbre', null, (fill, put) => {
    fill(11, 20, 38, 20, '^');
    fill(11, 6, 12, 19, '#');
    fill(20, 8, 23, 8, '#');
    put(27, 6, '*');
    fill(31, 5, 35, 5, '#');
    put(33, 4, 'F');
    put(3, 19, 'P');
    put(16, 3, 'o');
    put(28, 12, 'o');
  }),
];
