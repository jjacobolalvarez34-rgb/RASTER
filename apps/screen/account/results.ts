// Resultados en la nube (modo online, D-061): con la cuenta Pro, cada partida que termina en esta
// pantalla se anota en Supabase (lugar, juego, jugadores con sus puntos). Si no hay internet se
// guarda aquí y se sube después; la tabla de la noche local sigue igual, con o sin cuenta.

import type { MatchRecord } from '@raster/shared';
import type { Auth } from './auth.ts';

const QUEUE_KEY = 'raster.resultados';
/** Partidas que se guardan esperando internet, como mucho (las más viejas se dejan). */
export const QUEUE_MAX = 300;
/** Las que se suben de una vez. */
const BATCH = 50;

interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

interface Row {
  venue: string;
  game: string;
  played_at: string;
  players: MatchRecord['players'];
}

export interface Best {
  name: string;
  game: string;
  points: number;
  venue: string;
  at: string;
}

export class ResultsCloud {
  private sending = false;

  constructor(
    private readonly auth: Auth,
    private readonly store: Storage = localStorage,
  ) {}

  private read(): Row[] {
    try {
      const v = JSON.parse(this.store.getItem(QUEUE_KEY) ?? '[]') as unknown;
      return Array.isArray(v) ? (v as Row[]) : [];
    } catch {
      return [];
    }
  }

  private write(rows: Row[]): void {
    this.store.setItem(QUEUE_KEY, JSON.stringify(rows.slice(-QUEUE_MAX)));
  }

  /** Partidas esperando internet. */
  get pending(): number {
    return this.read().length;
  }

  /** Una partida terminó: si la cuenta es Pro, se anota y se intenta subir. */
  async record(r: MatchRecord, venue: string): Promise<void> {
    if (!this.auth.session || !r.players.length) return;
    if ((await this.auth.profile()).plan !== 'pro') return;
    const players = r.players.slice(0, 16).map((p) => ({ name: String(p.name).slice(0, 24), points: Math.round(p.points) || 0, roundWins: Math.round(p.roundWins) || 0, won: !!p.won }));
    this.write([...this.read(), { venue: venue.trim().slice(0, 60) || 'principal', game: r.game, played_at: r.at, players }]);
    await this.flush();
  }

  /** Sube lo que esté esperando. Sin internet no pasa nada: se intenta en la próxima. Devuelve cuántas subió. */
  async flush(): Promise<number> {
    if (this.sending || !this.auth.session) return 0;
    this.sending = true;
    let sent = 0;
    try {
      for (;;) {
        const rows = this.read();
        if (!rows.length) break;
        const batch = rows.slice(0, BATCH);
        await this.auth.rest('/rest/v1/match_results', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: batch });
        this.write(this.read().slice(batch.length));
        sent += batch.length;
      }
    } catch {
      /* sin internet o la base dijo que no: quedan en la cola */
    } finally {
      this.sending = false;
    }
    return sent;
  }

  /** Los mejores puntajes de la cuenta (uno por persona y juego), de las últimas partidas. */
  async best(limit = 5): Promise<Best[]> {
    const rows = (await this.auth.rest('/rest/v1/match_results?select=venue,game,played_at,players&order=played_at.desc&limit=500')) as Row[];
    const top = new Map<string, Best>();
    for (const r of Array.isArray(rows) ? rows : [])
      for (const p of Array.isArray(r.players) ? r.players : []) {
        const key = `${r.game}:${String(p.name).trim().toLocaleLowerCase('es')}`;
        const cur = top.get(key);
        if (!cur || p.points > cur.points) top.set(key, { name: p.name, game: r.game, points: p.points, venue: r.venue, at: r.played_at });
      }
    return [...top.values()].sort((a, b) => b.points - a.points).slice(0, limit);
  }
}
