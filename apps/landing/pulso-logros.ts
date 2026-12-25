// Lo que la página repite del perfil de PULSO: los logros, los dibujos y la cuenta de niveles. El juego es el que
// manda (src/js/22-perfil.js y 22b-cuenta.js, en ballmusic); la prueba revisa que esto diga lo mismo que él.

export const SEALS: readonly (readonly [id: string, name: string, how: string])[] = [
  ['luz', 'Primera luz', 'Termina una partida'],
  ['diez', 'Entrando en calor', 'Juega 10 partidas'],
  ['cien', 'De todos los días', 'Juega 100 partidas'],
  ['mil', 'Mil palabras', 'Enciende 1.000 palabras'],
  ['diezmil', 'Cancionero', 'Enciende 10.000 palabras'],
  ['notaS', 'Impecable', 'Saca una S'],
  ['cincoS', 'Mano firme', 'Saca S en cinco niveles'],
  ['limpia', 'Sin un rasguño', 'Termina en Difícil sin chocar'],
  ['extremo', 'Una sola vida', 'Termina en Extremo'],
  ['jefe', 'Cazajefes', 'Vence a un jefe'],
  ['jefes', 'Nadie da miedo', 'Vence a 10 jefes'],
  ['lejos', 'Sin final', 'Llega a 1.000 metros en Infinito'],
  ['autor', 'Autor', 'Termina un nivel hecho por ti'],
  ['cinco', 'Nivel 5', 'Sube tu perfil a nivel 5'],
  ['quince', 'Nivel 15', 'Sube tu perfil a nivel 15'],
];

export const AVATARS: readonly string[] = [
  '<circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="8" fill="currentColor"/>',
  '<path d="M32 8l7 16 17 2-13 12 4 17-15-9-15 9 4-17L8 26l17-2z"/>',
  '<path d="M32 54C4 34 14 12 32 24c18-12 28 10 0 30z"/>',
  '<path d="M6 32c5-22 10-22 15 0s10 22 15 0 10-22 15 0q3 12 7 0"/>',
  '<path d="M36 6L14 36h15l-3 22 24-32H34z"/>',
  '<path d="M32 32c0-5 8-5 8 2s-14 9-16-2 12-18 22-8 4 28-12 28-24-14-20-28"/>',
];

/** Solo dibujos de la lista de arriba: nada de lo que llega de la nube entra como HTML. */
export const avatarSvg = (i: number): string =>
  `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${AVATARS[Math.abs(Math.trunc(i) || 0) % AVATARS.length]}</svg>`;

export const levelNeed = (n: number): number => Math.round(6000 * Math.pow(Math.max(0, n - 1), 1.6));

/** Con los puntos de toda la vida: nivel, qué parte lleva del siguiente (0 a 1) y cuánto le falta. */
export function playerLevel(score: number): { n: number; k: number; left: number } {
  const s = Math.max(0, score || 0);
  let n = 1 + Math.floor(Math.pow(s / 6000, 1 / 1.6));
  while (s >= levelNeed(n + 1)) n++;
  while (n > 1 && s < levelNeed(n)) n--;
  const a = levelNeed(n);
  const b = levelNeed(n + 1);
  return { n, k: Math.min(1, Math.max(0, (s - a) / (b - a))), left: Math.max(0, b - s) };
}
