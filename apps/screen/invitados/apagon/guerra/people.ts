// APAGÓN, guerra de prueba: las caras. Bloques y cortes a 45 grados, como el gabinete. Son personas inventadas.
export type Who = 'irene' | 'otto' | 'bruno' | 'ovidio' | 'luz' | 'candelaria' | 'milicia';
const p = (fill: string, ...d: string[]): string => `<path fill="${fill}" d="${d.join('')}"/>`;
const head = (skin: string, dark: string): string => `${p(dark, 'M20 32h8v8h-8z')}${p(skin, 'M15 14h18v15l-5 6h-8l-5-6z')}${p(dark, 'M29 14h4v15l-5 6h-3l4-6z')}`;
const eyes = (c = '#14171a', y = 21): string => p(c, `M18 ${y}h3v2h-3z`, `M27 ${y}h3v2h-3z`);
const mouth = (c: string, d = 'M21 29h6v1.500h-6z'): string => p(c, d);
const FACE: Record<Who, string> = {
  // Pelo gris muy corto, cicatriz en la ceja, hombreras rectas.
  irene: `${p('#4a4f45', 'M3 48V38l4-3h34l4 3v10z')}${p('#34382f', 'M3 38l4-3h7v6H3z', 'M34 35h7l4 3v3H34z')}${p('#ffbd75', 'M6 37h5v1.500H6z', 'M37 37h5v1.500h-5z')}${p('#34382f', 'M20 38h8l-4 8z')}${head('#c08a66', '#966646')}${p('#a9a397', 'M14 15v-5l4-4h12l4 4v5h-3v-3H17v3z')}${p('#5a4a40', 'M17 18h5v1.500h-5z', 'M26 18h5v1.500h-5z')}${p('#ecc3a4', 'M28 15.500h1.500v6H28z')}${eyes()}${mouth('#7d4634', 'M20 29.500h8V31h-8z')}`,
  // Delantal de fundición con medallas soldadas; barba en cuña.
  otto: `${p('#5a2a1c', 'M2 48V37l6-3h32l6 3v11z')}${p('#2b2422', 'M13 36h22v12H13z')}${p('#c9a24a', 'M15 40h3v3h-3z', 'M19.500 40h3v3h-3z', 'M15 44.500h3v3h-3z')}${head('#d8a283', '#a87456')}${p('#7d3a20', 'M14 24h4l2 3h8l2-3h4v7l-7 9h-6l-7-9z')}${p('#5a2a1c', 'M28 27l2-3h4v7l-7 9h-1z')}${p('#5a2a1c', 'M13 16V9l5-5h13l4 5v7h-3v-4H16v4z')}${p('#5a2a1c', 'M17 18h5v2h-5z', 'M26 18h5v2h-5z')}${eyes('#14171a', 21.5)}${mouth('#ece7dc', 'M21 30h6v1.200h-6z')}`,
  // Ancho, casco de minería.
  bruno: `${p('#6a5a3a', 'M1 48V37l6-3h34l6 3v11z')}${p('#d99a3c', 'M8 38h6v10H8z', 'M34 38h6v10h-6z')}${p('#75492f', 'M19 32h10v8H19z')}${p('#9a6a48', 'M12 14h24v15l-6 7H18l-6-7z')}${p('#75492f', 'M31 14h5v15l-6 7h-4l5-7z')}${p('#1b1614', 'M12 26h5v2h14v-2h5v4l-6 6H18l-6-6z')}${eyes()}${mouth('#c98d68', 'M20 29.500h8V31h-8z')}${p('#ece7dc', 'M11 14V9l6-6h14l6 6v5z')}${p('#b9b2a4', 'M31 3l6 6v5h-5V9z')}${p('#d8d2c4', 'M9 13h30v3H9z')}${p('#ffbd75', 'M20 5h8v6h-8z')}${p('#fff3dc', 'M22 6.500h4v3h-4z')}`,
  // Flaco, radio en la espalda, siempre mojado.
  ovidio: `${p('#2f3a40', 'M34 10h9v30h-9z')}${p('#848076', 'M40 0h1.500v12H40z')}${p('#8fc3d6', 'M36 14h5v2h-5z')}${p('#3f5560', 'M9 48v-9l7-4h16l7 4v9z')}${p('#8fc3d6', 'M13 39h1.500v5H13z', 'M31 41h1.500v5H31z')}${p('#9a7458', 'M21 32h6v8h-6z')}${p('#c99a78', 'M17 13h14v17l-4 6h-6l-4-6z')}${p('#9a7458', 'M28 13h3v17l-4 6h-2l3-6z')}${p('#1c1a1c', 'M15 14V8l4-4h12l2 4v3l-3 5-2-3-3 4-2-4-3 3-2-3-2 3v3h-1z')}${p('#14171a', 'M19 21h3v2h-3z', 'M26 21h3v2h-3z')}${mouth('#7d4a35', 'M22 30h5v1.300h-5z')}`,
  // Muy joven, chaqueta prestada.
  luz: `${p('#5d6b45', 'M4 48V39l8-5h24l8 5v9z')}${p('#48543a', 'M12 34h5l4 9-7 5h-3z', 'M31 34h5l1 14h-3l-7-5z')}${p('#ece7dc', 'M20 37h8l-4 6z')}${head('#8a5a3c', '#694129')}${p('#1b1210', 'M12 19V9l5-5h14l5 5v10l-3 3v-9h-5l-9 1-4 4v5z')}${p('#1b1210', 'M9 14h5v12l-3 4-3-4z')}${p('#ffbd75', 'M9 24h5v2H9z')}${p('#0f0c0a', 'M18 20.500h3.500v3H18z', 'M26.500 20.500H30v3h-3.500z')}${p('#ece7dc', 'M21 28.500h6l-1.500 2h-3z')}`,
  // Trenza larga, gafas de soldar en la frente.
  candelaria: `${p('#4a2f1c', 'M33 14h5v20l-2 12h-4l1-12z')}${p('#ffbd75', 'M32 40h5v2h-5z')}${p('#8a5a2c', 'M6 48v-8l8-5h20l8 5v8z')}${p('#6a4420', 'M14 35h6v13h-6z', 'M28 35h6v13h-6z')}${head('#b07850', '#865636')}${p('#4a2f1c', 'M13 18V9l5-5h12l5 5v9h-3l-2-4H17l-1 4z')}${p('#2b2f32', 'M12 9h24v6H12z')}${p('#8fc3d6', 'M15 10h7v4h-7z', 'M26 10h7v4h-7z')}${p('#d8eef6', 'M16 11h2v1.500h-2z', 'M27 11h2v1.500h-2z')}${eyes()}${mouth('#7d3f2c', 'M21 29l6-1v2l-6 1z')}`,
  milicia: `${p('#5d6b45', 'M4 48V39l8-5h24l8 5v9z')}${head('#c08a66', '#966646')}${p('#48543a', 'M12 15V9l5-5h14l5 5v6z')}${p('#5d6b45', 'M10 14h28v2.500H10z')}${eyes()}${mouth('#7d4634')}`,
};
export const face = (s: Who): string => `<svg class="face" viewBox="0 0 48 48" aria-hidden="true"><path fill="#393d40" d="M6 0h42v42l-6 6H0V6z"/>${FACE[s]}</svg>`;
export const NAME: Record<Who, string> = { irene: 'Irene Salcedo', otto: 'Otto Brandel', bruno: 'Bruno Lasso', ovidio: 'Ovidio Rentería', luz: 'Luz Arrieta', candelaria: 'Candelaria Mena', milicia: 'Vecinos' };
export const ROLE: Record<Who, string> = { irene: 'Defensa', otto: 'Ferralia', bruno: 'Línea. Aguanta más', ovidio: 'Línea. Los trancones le pesan la mitad', luz: 'Milicia. Siempre con ánimo', candelaria: 'Zapa. Rompe, cava y arregla', milicia: 'Milicia' };
