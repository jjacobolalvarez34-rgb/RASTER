import { MAX_NAME_LENGTH } from './config.ts';

/** Limpia un nombre de jugador: sin caracteres de control, espacios simples, largo máximo. */
export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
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
