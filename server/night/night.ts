// Tabla de la noche (Etapa 2): acumula los resultados de todas las partidas, por mesa.
// Se guarda en un archivo por noche, así sobrevive si el servidor se reinicia.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Look, NightRow } from '@raster/shared';

/** La noche cambia a las 6 a. m.: una partida a las 2 a. m. es de la noche anterior. */
export function nightId(date: Date): string {
  const d = new Date(date.getTime() - 6 * 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export interface MatchResult {
  name: string;
  look: Look;
  roundWins: number;
  points: number;
  won: boolean;
}

const keyOf = (name: string) => name.trim().toLocaleLowerCase('es');

export class NightBoard {
  private rows = new Map<string, NightRow>();
  private night = '';

  /** `dir`: carpeta donde guardar (null = solo en memoria, para pruebas). */
  constructor(
    private dir: string | null,
    private now: () => Date = () => new Date(),
  ) {
    this.load();
  }

  private file(): string | null {
    return this.dir ? join(this.dir, `noche-${this.night}.json`) : null;
  }

  /** Si cambió la noche, empieza una tabla nueva (la anterior queda guardada). */
  private load(): void {
    const night = nightId(this.now());
    if (night === this.night) return;
    this.night = night;
    this.rows = new Map();
    const file = this.file();
    if (file && existsSync(file)) {
      try {
        for (const row of JSON.parse(readFileSync(file, 'utf8')) as NightRow[]) this.rows.set(keyOf(row.name), row);
      } catch {
        /* archivo dañado: se empieza de cero */
      }
    }
  }

  private save(): void {
    const file = this.file();
    if (!file) return;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify([...this.rows.values()], null, 2));
  }

  record(results: MatchResult[]): void {
    this.load();
    for (const r of results) {
      const key = keyOf(r.name);
      const row = this.rows.get(key) ?? { name: r.name, look: r.look, matches: 0, matchWins: 0, roundWins: 0, points: 0 };
      row.name = r.name;
      row.look = r.look;
      row.matches++;
      if (r.won) row.matchWins++;
      row.roundWins += r.roundWins;
      row.points += r.points;
      this.rows.set(key, row);
    }
    this.save();
  }

  /** De mejor a peor: partidas ganadas, luego rondas ganadas, luego puntos. */
  table(limit = 10): NightRow[] {
    this.load();
    return [...this.rows.values()]
      .sort((a, b) => b.matchWins - a.matchWins || b.roundWins - a.roundWins || b.points - a.points)
      .slice(0, limit);
  }

  reset(): void {
    this.rows = new Map();
    this.save();
  }
}
