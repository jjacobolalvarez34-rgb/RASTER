import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';
import { dirname, join } from 'node:path';

/** Sin letras ni números que se confundan al leerlos en la pared (O y 0, I y 1, L). */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function newOperatorKey(): string {
  return Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
}

/**
 * La clave del panel del operador: se crea la primera vez en `<datos>/operator-key` y se puede
 * cambiar desde el panel (por si salió en una foto de la pared). Si viene fija por
 * `RASTER_OPERATOR_KEY`, no se cambia.
 */
export class OperatorKey {
  private key: string;
  private readonly file: string;

  constructor(
    dataDir: string,
    private readonly fixed?: string,
  ) {
    this.file = join(dataDir, 'operator-key');
    if (fixed) this.key = fixed.toUpperCase();
    else if (existsSync(this.file)) this.key = readFileSync(this.file, 'utf8').trim();
    else this.key = this.save(newOperatorKey());
  }

  get value(): string {
    return this.key;
  }

  matches(candidate: unknown): boolean {
    return typeof candidate === 'string' && candidate.toUpperCase().trim() === this.key;
  }

  /** Clave nueva, guardada; null si es fija. */
  rotate(): string | null {
    if (this.fixed) return null;
    let next = newOperatorKey();
    while (next === this.key) next = newOperatorKey();
    this.key = this.save(next);
    return this.key;
  }

  private save(key: string): string {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, key);
    return key;
  }
}
