// Datos del lugar para el dueño del bar (idea de Valo Motion, PENDIENTES): cuántas partidas, de qué
// juegos, a qué horas y cuánta gente, noche por noche. Todo local, en un archivo de la carpeta de
// datos: nada sale del computador. De cada celular se guarda solo una huella corta (no el nombre ni
// el id), lo justo para contar personas distintas y cuántas vuelven otra noche.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { VenueSummary } from '@raster/shared';
import { nightId } from '../night/night.ts';

export interface NightStats {
  night: string;
  /** Partidas por juego (los propios al terminar; los invitados al abrirse). */
  matches: Record<string, number>;
  /** Partidas por hora del reloj (0–23). */
  hours: number[];
  /** Huellas de los celulares que entraron esa noche. */
  phones: string[];
}

export type StatsSummary = VenueSummary;

/** Cuántas noches se guardan (unos tres meses). */
export const KEEP_NIGHTS = 90;
const GAME_ID = /^[a-z0-9-]{1,32}$/;

/** Huella corta del id del celular: sirve para contar, no para saber quién es. */
export const phoneMark = (playerId: string) => createHash('sha256').update(`raster-lugar:${playerId}`).digest('hex').slice(0, 12);

export class VenueStats {
  private nights: NightStats[] = [];

  /** `dir`: carpeta de datos (null = solo en memoria, para pruebas). */
  constructor(
    private dir: string | null,
    private now: () => Date = () => new Date(),
  ) {
    const file = this.file();
    if (file && existsSync(file)) {
      try {
        const raw = JSON.parse(readFileSync(file, 'utf8')) as unknown;
        if (Array.isArray(raw)) this.nights = raw.filter(isNight).slice(-KEEP_NIGHTS);
      } catch {
        /* archivo dañado: se empieza de cero */
      }
    }
  }

  private file(): string | null {
    return this.dir ? join(this.dir, 'estadisticas.json') : null;
  }

  private save(): void {
    const file = this.file();
    if (!file) return;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(this.nights));
  }

  private current(): NightStats {
    const id = nightId(this.now());
    let n = this.nights.at(-1);
    if (n?.night !== id) {
      n = { night: id, matches: {}, hours: Array(24).fill(0), phones: [] };
      this.nights.push(n);
      if (this.nights.length > KEEP_NIGHTS) this.nights.splice(0, this.nights.length - KEEP_NIGHTS);
    }
    return n;
  }

  /** Entró un celular. Solo se guarda si es nuevo esa noche. */
  join(playerId: string): void {
    if (typeof playerId !== 'string' || !playerId) return;
    const n = this.current();
    const mark = phoneMark(playerId);
    if (n.phones.includes(mark)) return;
    n.phones.push(mark);
    this.save();
  }

  /** Terminó una partida (o se abrió un juego invitado). */
  match(game: string): void {
    if (!GAME_ID.test(game)) return;
    const n = this.current();
    n.matches[game] = (n.matches[game] ?? 0) + 1;
    n.hours[this.now().getHours()]!++;
    this.save();
  }

  /** Borrar todo (el dueño lo pide desde el panel). */
  clear(): void {
    this.nights = [];
    this.save();
  }

  /** Resumen de las últimas `days` noches (contando la de hoy). */
  summary(days = 7): StatsSummary {
    const today = nightId(this.now());
    const from = nightId(new Date(this.now().getTime() - (days - 1) * 86400_000));
    const inRange = this.nights.filter((n) => n.night >= from && n.night <= today);
    const seen = new Set<string>();
    const byGame = new Map<string, number>();
    const hours: number[] = Array(24).fill(0);
    let matches = 0;
    const nights = inRange.map((n) => {
      for (const p of n.phones) seen.add(p);
      const m = Object.values(n.matches).reduce((a, b) => a + b, 0);
      matches += m;
      for (const [g, c] of Object.entries(n.matches)) byGame.set(g, (byGame.get(g) ?? 0) + c);
      n.hours.forEach((c, h) => (hours[h]! += c));
      return { night: n.night, matches: m, players: n.phones.length };
    });
    // Vuelve: vino otra noche antes del período, o dos noches o más dentro de él.
    const counts = new Map<string, number>();
    for (const n of inRange) for (const p of n.phones) counts.set(p, (counts.get(p) ?? 0) + 1);
    const prior = new Set(this.nights.filter((n) => n.night < from).flatMap((n) => n.phones));
    const returning = [...counts].filter(([p, c]) => c > 1 || prior.has(p)).length;
    const peak = Math.max(...hours);
    return {
      nights: nights.filter((n) => n.matches || n.players),
      matches,
      players: seen.size,
      returning,
      byGame: [...byGame].map(([game, m]) => ({ game, matches: m })).sort((a, b) => b.matches - a.matches || a.game.localeCompare(b.game)),
      hours,
      peakHour: peak > 0 ? hours.indexOf(peak) : null,
    };
  }
}

function isNight(v: unknown): v is NightStats {
  if (!v || typeof v !== 'object') return false;
  const n = v as NightStats;
  return (
    typeof n.night === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(n.night) &&
    !!n.matches &&
    typeof n.matches === 'object' &&
    Array.isArray(n.hours) &&
    n.hours.length === 24 &&
    Array.isArray(n.phones)
  );
}
