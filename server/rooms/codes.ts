import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@raster/shared';

/** Código corto de sala, fácil de leer en la pared y de escribir en el celular. */
export function generateRoomCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

/** Normaliza lo que escribe la gente: mayúsculas, sin espacios. */
export function normalizeRoomCode(raw: unknown): string {
  return typeof raw === 'string' ? raw.toUpperCase().replace(/\s+/g, '') : '';
}
