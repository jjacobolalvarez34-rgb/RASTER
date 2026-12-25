// El logo de DAKART: tres trazos (tres dunas) que forman un zorro del desierto, y las letras.
// El nombre va en dos colores para que se lea el juego de palabras: DA y KART.
// Todo está dibujado aquí, sin fuentes ni imágenes. docs/marca/dakart/ tiene las copias para usar fuera del juego.
const MARK = [
  'M226 34C250 80 260 128 254 172C300 176 342 200 376 242C328 225 276 221 230 228C208 172 204 98 226 34ZM266 197C286 198 301 205 306 217C289 219 273 212 266 197Z',
  'M194 60C182 118 188 186 212 249C254 245 296 250 334 265C304 281 272 285 242 279C208 344 126 368 32 338C106 324 158 294 182 246C166 174 168 110 194 60Z',
  'M153 103C140 146 141 192 156 239C134 273 100 296 50 308C86 272 106 234 114 192C120 156 132 126 153 103Z',
];
const GLYPH: Record<string, string> = {
  D: 'M0 0H58C96 0 118 20 118 50C118 80 96 100 58 100H0ZM35 29V71H55C74 71 83 64 83 50C83 36 74 29 55 29Z',
  A: 'M0 100L46 0H84L132 100H95C95 74 86 50 66 32C66 60 58 82 39 100Z',
  K: 'M0 0H35V35C50 29 63 17 70 0H112C106 23 91 39 71 48C94 58 110 76 118 100H79C73 84 58 71 35 66V100H0Z',
  R: 'M0 0H64C97 0 114 12 114 35C114 50 105 61 89 66C103 73 113 85 118 100H79C73 85 58 75 35 72V100H0ZM35 28V48H61C73 48 79 45 79 38C79 31 73 28 61 28Z',
  T: 'M0 0H124C120 17 108 28 90 29H78V100H43V29H0Z',
};
const WORD: [string, number][] = [['D', 0], ['A', 112], ['K', 260], ['A', 381], ['R', 523], ['T', 643]];
/** Colores del zorro, de adelante hacia atrás: claro, arcilla y sol. */
export const FOX = ['#f3ead9', '#e4572e', '#f5a623'];
/** El logo entero en SVG. Con `one`, a una sola tinta. */
export function dakartLogo(part: 'todo' | 'marca' | 'letras' = 'todo', one = '', ink = FOX[0]!): string {
  const mark = MARK.map((d, i) => `<path fill-rule="evenodd" fill="${one || (i ? FOX[i] : ink)}" d="${d}"/>`).join('');
  const word = WORD.map(([k, x], i) => `<path fill-rule="evenodd" fill="${one || (i < 2 ? ink : FOX[1])}" transform="translate(${x} 0)" d="${GLYPH[k]}"/>`).join('');
  const box = part === 'marca' ? '24 26 360 346' : part === 'letras' ? '-18 -2 790 104' : '24 26 1144 346';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" role="img" aria-label="DAKART">${part === 'letras' ? '' : mark}${part === 'marca' ? '' : `<g transform="${part === 'letras' ? 'skewX(-9)' : 'translate(412 160) skewX(-9) scale(.96)'}">${word}</g>`}</svg>`;
}
