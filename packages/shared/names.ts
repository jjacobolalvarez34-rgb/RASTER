import { MAX_NAME_LENGTH } from './config.ts';

/**
 * Caracteres de control (Cc) y de formato invisibles (Cf): espacios de ancho cero, marcas de
 * dirección, etiquetas, etc. Con rangos explícitos y NO con \p{Cc}\p{Cf}: el Node de la app de
 * Android (nodejs-mobile) viene sin los datos de Unicode y \p{...} ni siquiera compila allí.
 */
const INVISIBLE =
  // eslint-disable-next-line no-control-regex -- justamente se buscan los caracteres de control
  /[\u0000-\u001f\u007f-\u009f\u00ad\u0600-\u0605\u061c\u06dd\u070f\u0890-\u0891\u08e2\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff\ufff9-\ufffb\u{110bd}\u{110cd}\u{13430}-\u{1343f}\u{1bca0}-\u{1bca3}\u{1d173}-\u{1d17a}\u{e0001}\u{e0020}-\u{e007f}]/gu;

/** Limpia un nombre de jugador: sin caracteres de control, espacios simples, largo máximo. */
export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw
    .normalize('NFC')
    .replace(INVISIBLE, '')
    .replace(/\s+/g, ' ')
    .trim();
  return [...clean].slice(0, MAX_NAME_LENGTH).join('').trim();
}

const FIRST = ['Tigre', 'Láser', 'Cometa', 'Pixel', 'Rayo', 'Búho', 'Puma', 'Turbo', 'Neón', 'Zorro', 'Lobo', 'Halcón'];
const SECOND = ['Rojo', 'Loco', 'Veloz', 'Feroz', 'Total', 'Salvaje', 'Fino', 'Neón', 'Brillante', 'Max'];

/** Nombre al azar para entrar rápido ("usar uno al azar", DISENO.md). */
export function randomName(random: () => number = Math.random): string {
  for (;;) {
    const a = FIRST[Math.floor(random() * FIRST.length)]!;
    const b = SECOND[Math.floor(random() * SECOND.length)]!;
    const name = `${a} ${b}`;
    if (a !== b && name.length <= MAX_NAME_LENGTH) return name;
  }
}
