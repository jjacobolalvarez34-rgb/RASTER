// APAGÓN: las caras del gabinete. Bloques y cortes a 45 grados, como los edificios. Son personas inventadas.
import type { Seat } from './rules.ts';
const p = (fill: string, ...d: string[]): string => `<path fill="${fill}" d="${d.join('')}"/>`;
/** Cuello, cara y sombra de un lado: la luz siempre llega por la izquierda. */
const head = (skin: string, dark: string): string => `${p(dark, 'M20 32h8v8h-8z')}${p(skin, 'M15 14h18v15l-5 6h-8l-5-6z')}${p(dark, 'M29 14h4v15l-5 6h-3l4-6z')}`;
const eyes = (c = '#14171a', y = 21): string => p(c, `M18 ${y}h3v2h-3z`, `M27 ${y}h3v2h-3z`);
const FACE: Record<Seat, string> = {
  hacienda: `${p('#2b1d18', 'M20 2h8l3 3v4H17V5z')}${p('#7d3a20', 'M7 48V42l7-5h20l7 5v6z')}${p('#ece7dc', 'M19 37h10l-5 7z')}${head('#d9a57e', '#b27d5a')}${p('#2b1d18', 'M13 11l4-4h14l4 4v10h-3v-6H16v6h-3z')}${eyes()}<path fill="none" stroke="#ffbd75" stroke-width="1.5" d="M16 19h7v6h-7zM25 19h7v6h-7zM23 21h2"/>${p('#8a4a35', 'M21 29h6v1.500h-6z')}`,
  obras: `${p('#5a5955', 'M6 48v-7l8-4h20l8 4v7z')}${p('#ffbd75', 'M14 37h4v11h-4z', 'M30 37h4v11h-4z')}${head('#9a6a48', '#75492f')}${p('#1b1614', 'M15 25h4v3h10v-3h4v5l-5 6h-8l-5-6z')}${p('#75492f', 'M21 29h6v1.500h-6z')}${eyes()}${p('#ffbd75', 'M14 13V9l5-5h10l5 5v4z')}${p('#d08f45', 'M29 4l5 5v4h-4V9z')}${p('#ece7dc', 'M11 13h26v3H11z')}`,
  barrios: `${p('#1f1512', 'M15 3h18l6 6v16l-4 5H13l-4-5V9z')}${p('#8fc3d6', 'M7 48v-6l7-5h20l7 5v6z')}${p('#5f93a8', 'M33 37l8 5v6h-6z')}${head('#6f4a34', '#543524')}${p('#1f1512', 'M15 10h18v5l-3-2H18l-3 2z')}${eyes('#0f0c0a')}${p('#ece7dc', 'M20 28h8l-2 2.500h-4z')}${p('#ffbd75', 'M12 27h3v5h-3z', 'M33 27h3v5h-3z')}`,
  relaciones: `${p('#22262a', 'M6 48v-7l8-4h20l8 4v7z')}${p('#ece7dc', 'M18 37h12l-6 9z')}${p('#7d3a20', 'M23 39h2.500l1.500 9h-5.500z')}${head('#e0b896', '#bd9270')}${p('#a9a397', 'M14 9l5-4h13l3 4v8h-3v-4H19l-4 3v4h-1z')}${eyes()}${p('#848076', 'M17 18.500h5V20h-5z', 'M26 18.500h5V20h-5z', 'M18 27.500h12l-2 3h-3l-1-1-1 1h-3z')}`,
};
export const face = (s: Seat): string => `<svg class="face" viewBox="0 0 48 48" aria-hidden="true"><path fill="#393d40" d="M6 0h42v42l-6 6H0V6z"/>${FACE[s]}</svg>`;
