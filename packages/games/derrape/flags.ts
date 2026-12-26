// DAKART: los países que se pueden representar. Cada bandera se dibuja en una rejilla de 24 x 16, como un tablero
// de luces: así sirve para la carpa del equipo, para su asta y para el menú. Son versiones simplificadas.

export const FLAG_W = 24, FLAG_H = 16;
/** Un color por cuadrito, de izquierda a derecha y de arriba abajo. */
export type Cells = string[];
type Brush = (put: (x: number, y: number, c: string) => void) => void;
export interface Country { id: string; name: string; cells: Cells }

const make = (id: string, name: string, base: (x: number, y: number) => string, ...on: Brush[]): Country => {
  const cells = Array.from({ length: FLAG_W * FLAG_H }, (_, i) => base(i % FLAG_W, Math.floor(i / FLAG_W)));
  for (const b of on) b((x, y, c) => { if (x >= 0 && y >= 0 && x < FLAG_W && y < FLAG_H) cells[y * FLAG_W + x] = c; });
  return { id, name, cells };
};
/** Franjas acostadas o paradas, cada una con su ancho. */
const bands = (along: number, list: [string, number][], pick: (x: number, y: number) => number) => (x: number, y: number): string => {
  const sum = list.reduce((a, [, w]) => a + w, 0), v = ((pick(x, y) + 0.5) / along) * sum;
  let at = 0;
  for (const [c, w] of list) { at += w; if (v < at) return c; }
  return list.at(-1)![0];
};
const rows = (...list: [string, number][]) => bands(FLAG_H, list, (_, y) => y);
const cols = (...list: [string, number][]) => bands(FLAG_W, list, (x) => x);
const all = (c: string) => (): string => c;
const box = (x0: number, y0: number, w: number, h: number, c: string): Brush => (put) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, c); };
const disc = (cx: number, cy: number, r: number, c: string): Brush => (put) => { for (let y = 0; y < FLAG_H; y++) for (let x = 0; x < FLAG_W; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) put(x, y, c); };
const dots = (c: string, ...at: [number, number][]): Brush => (put) => { for (const [x, y] of at) put(x, y, c); };
/** Dibujo a mano: cada letra es un color y el punto deja lo de abajo. */
const art = (x0: number, y0: number, key: Record<string, string>, ...lines: string[]): Brush => (put) => lines.forEach((l, y) => [...l].forEach((k, x) => { if (key[k]) put(x0 + x, y0 + y, key[k]); }));

const W = '#ffffff', Y = '#fcd116', R = '#ce1126', K = '#111111';

export const COUNTRIES: readonly Country[] = [
  make('colombia', 'Colombia', rows([Y, 2], ['#003893', 1], [R, 1])),
  make('alemania', 'Alemania', rows([K, 1], ['#dd0000', 1], ['#ffce00', 1])),
  make('argentina', 'Argentina', rows(['#74acdf', 1], [W, 1], ['#74acdf', 1]), disc(12, 8, 2.1, '#f6b40e')),
  make('bolivia', 'Bolivia', rows(['#d52b1e', 1], ['#f9e300', 1], ['#007934', 1])),
  make('brasil', 'Brasil', (x, y) => (Math.abs(x - 11.5) / 10.5 + Math.abs(y - 7.5) / 6.6 <= 1 ? '#fedf00' : '#009b3a'), disc(12, 8, 3.6, '#002776'), dots(W, [9, 7], [10, 7], [11, 7], [12, 8], [13, 8], [14, 9])),
  make('chile', 'Chile', rows([W, 1], ['#d52b1e', 1]), box(0, 0, 8, 8, '#0039a6'), art(1, 1, { s: W }, '..s..', '..s..', 'sssss', '.sss.', '.s.s.')),
  make('costarica', 'Costa Rica', rows(['#002b7f', 1], [W, 1], [R, 2], [W, 1], ['#002b7f', 1])),
  make('ecuador', 'Ecuador', rows(['#ffdd00', 2], ['#034ea2', 1], ['#ed1c24', 1]), art(9, 4, { n: '#5a3a1c', c: '#7fc4e8', v: '#3f8f3a', o: '#e0a83a' }, 'nn..nn', '.nnnn.', '.occo.', '.occo.', '.ovvo.', '..oo..')),
  make('espana', 'España', rows(['#aa151b', 1], ['#f1bf00', 2], ['#aa151b', 1]), art(5, 5, { r: '#aa151b', o: '#c8861a', w: '#e8e4d8' }, '.oo.', 'rrww', 'rrww', 'wwrr', '.rr.')),
  make('eeuu', 'Estados Unidos', (_, y) => (Math.floor((y * 13) / FLAG_H) % 2 ? W : '#b22234'), box(0, 0, 11, 9, '#3c3b6e'), (put) => { for (let y = 1; y < 8; y += 2) for (let x = y % 4 === 1 ? 1 : 2; x < 10; x += 2) put(x, y, W); }),
  make('francia', 'Francia', cols(['#0055a4', 1], [W, 1], ['#ef4135', 1])),
  make('italia', 'Italia', cols(['#009246', 1], [W, 1], ['#ce2b37', 1])),
  make('japon', 'Japón', all(W), disc(12, 8, 4.7, '#bc002d')),
  make('mexico', 'México', cols(['#006847', 1], [W, 1], [R, 1]), art(9, 5, { n: '#6b4423', v: '#4d8c3f', o: '#c49a3a' }, '..nn..', '.nnnn.', 'o.nn.o', 'vo..ov', '.vvvv.')),
  make('panama', 'Panamá', (x, y) => (x < 12 === y < 8 ? W : x < 12 ? '#005293' : '#d21034'), art(3, 1, { s: '#005293' }, '..s..', '..s..', 'sssss', '.sss.', '.s.s.'), art(15, 9, { s: '#d21034' }, '..s..', '..s..', 'sssss', '.sss.', '.s.s.')),
  make('paraguay', 'Paraguay', rows(['#d52b1e', 1], [W, 1], ['#0038a8', 1]), disc(12, 8, 2.3, '#2f8f3f'), disc(12, 8, 1.3, Y)),
  make('peru', 'Perú', cols(['#d91023', 1], [W, 1], ['#d91023', 1])),
  make('portugal', 'Portugal', cols(['#046a38', 2], ['#da291c', 3]), disc(9.6, 8, 3.2, '#ffe900'), art(8, 6, { r: '#da291c', w: W }, 'rrr', 'rwr', 'rwr', '.r.')),
  make('reinounido', 'Reino Unido', (x, y) => {
    const a = Math.abs((x + 0.5) / FLAG_W - (y + 0.5) / FLAG_H), b = Math.abs((x + 0.5) / FLAG_W + (y + 0.5) / FLAG_H - 1), d = Math.min(a, b), h = Math.abs(x + 0.5 - 12), v = Math.abs(y + 0.5 - 8);
    return h < 1.6 || v < 1.6 ? '#c8102e' : h < 3 || v < 3 ? W : d < 0.045 ? '#c8102e' : d < 0.13 ? W : '#012169';
  }),
  make('uruguay', 'Uruguay', (_, y) => (Math.floor((y * 9) / FLAG_H) % 2 ? '#0038a8' : W), box(0, 0, 9, 9, W), disc(4.5, 4.5, 2.6, '#fcd116')),
  make('venezuela', 'Venezuela', rows(['#ffcc00', 1], ['#00247d', 1], ['#cf142b', 1]), dots(W, [7, 9], [8, 8], [9, 7], [11, 6], [12, 6], [14, 7], [15, 8], [16, 9])),
];
export const HOME = 'colombia';
export const countryById = (id: string | undefined): Country => COUNTRIES.find((c) => c.id === id) ?? COUNTRIES[0]!;

/** Cuadros seguidos del mismo color, para dibujar menos: x, y, largo y color. */
export function runs(cells: Cells): [number, number, number, string][] {
  const out: [number, number, number, string][] = [];
  for (let y = 0; y < FLAG_H; y++) for (let x = 0; x < FLAG_W;) {
    const c = cells[y * FLAG_W + x]!;
    let n = 1;
    while (x + n < FLAG_W && cells[y * FLAG_W + x + n] === c) n++;
    out.push([x, y, n, c]);
    x += n;
  }
  return out;
}
/** La bandera en SVG, para el menú. */
export const flagSvg = (c: Country): string => `<svg class="flag" viewBox="0 0 ${FLAG_W} ${FLAG_H}" shape-rendering="crispEdges" role="img" aria-label="Bandera: ${c.name}">${runs(c.cells).map(([x, y, n, q]) => `<path fill="${q}" d="M${x} ${y}h${n}v1h-${n}z"/>`).join('')}</svg>`;
