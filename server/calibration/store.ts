// Calibración del lugar (Etapa 3a): las 4 esquinas donde cae la imagen.
// Una por lugar, guardada en .raster/lugares/<lugar>.json (sobrevive a reinicios).
// El patrón de prueba y el modo calibrar no se guardan: son de la sesión.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isValidQuad, type CalibrationState, type NormQuad } from '@raster/shared';

/** Nombre de archivo seguro para el lugar: minúsculas, números y guiones. */
export function venueSlug(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'principal';
}

/** ¿Son 4 esquinas con números válidos, dentro de un margen razonable y sin cruzarse? */
export function isValidCorners(value: unknown): value is NormQuad {
  if (!Array.isArray(value) || value.length !== 4) return false;
  for (const p of value) {
    if (!p || typeof p !== 'object') return false;
    const { x, y } = p as { x: unknown; y: unknown };
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    // Se permite salir un poco de la ventana (proyector que desborda la pared), no más.
    if (x < -0.5 || x > 1.5 || y < -0.5 || y > 1.5) return false;
  }
  return isValidQuad(value as NormQuad);
}

export class CalibrationStore {
  private state: CalibrationState;

  /** `dir`: carpeta de lugares (null = solo en memoria, para pruebas). */
  constructor(
    private dir: string | null,
    venue = 'principal',
  ) {
    this.state = { venue, corners: null, pattern: false, editing: false, effects: true };
    this.load();
  }

  private file(): string | null {
    return this.dir ? join(this.dir, `${venueSlug(this.state.venue)}.json`) : null;
  }

  private load(): void {
    const file = this.file();
    if (!file || !existsSync(file)) return;
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8')) as { corners?: unknown; effects?: unknown };
      if (isValidCorners(saved.corners)) this.state.corners = saved.corners;
      if (typeof saved.effects === 'boolean') this.state.effects = saved.effects;
    } catch {
      /* archivo dañado: sin calibrar */
    }
  }

  private save(): void {
    const file = this.file();
    if (!file) return;
    mkdirSync(this.dir!, { recursive: true });
    writeFileSync(
      file,
      JSON.stringify(
        { venue: this.state.venue, corners: this.state.corners, effects: this.state.effects, savedAt: new Date().toISOString() },
        null,
        2,
      ),
    );
  }

  get(): CalibrationState {
    return structuredClone(this.state);
  }

  /** Mueve las esquinas. Devuelve false (y no cambia nada) si no son válidas. */
  setCorners(corners: unknown): boolean {
    if (!isValidCorners(corners)) return false;
    this.state.corners = corners.map(({ x, y }) => ({ x: round(x), y: round(y) })) as NormQuad;
    this.save();
    return true;
  }

  reset(): void {
    this.state.corners = null;
    this.save();
  }

  setEffects(on: boolean): void {
    this.state.effects = on;
    this.save();
  }

  setPattern(on: boolean): void {
    this.state.pattern = on;
  }

  setEditing(on: boolean): void {
    this.state.editing = on;
    // Al calibrar se ve el patrón (es lo que se alinea con la pared); al terminar, se apaga.
    this.state.pattern = on;
  }
}

const round = (n: number) => Math.round(n * 1e5) / 1e5;
