// Insignias que da el servidor al terminar una partida (paso 4 de docs/PERFIL.md, D-099).
//
// - Cada celular guarda una llave al azar (32 hexadecimales). Aquí se anota solo su huella SHA-256,
//   en <datos de RASTER>/insignias.json, con las insignias ganadas en este RASTER.
// - Las da el servidor, nunca el celular: salen de lo que el servidor vio en la partida. Por eso solo
//   hay insignias de los juegos propios (SLATER.IO, STICKBRAWL, TANKS TANKS). RISCO y PULSO corren en
//   la pantalla como juegos invitados y el servidor no ve cómo terminan.
// - Sin cuenta, las insignias valen en este computador. Con cuenta (paso 5) viajarán en la nube.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { BADGES, cleanBadges, isBadgeKey } from '@raster/shared';

/** Como mucho tantos celulares anotados (los más viejos salen primero). */
export const MAX_KEYS = 5000;
const SAVE_DELAY_MS = 1000;

/** Huella de la llave (lo único que se guarda). Sin llave válida, null. */
export function badgeHash(key: unknown): string | null {
  return isBadgeKey(key) ? createHash('sha256').update(key).digest('hex') : null;
}

export class BadgeLedger {
  private data = new Map<string, string[]>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;

  /** `file`: dónde se guarda (null: solo en memoria, para las pruebas). */
  constructor(private readonly file: string | null) {
    if (!file || !existsSync(file)) return;
    try {
      const raw = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
      for (const [hash, list] of Object.entries(raw ?? {})) {
        const badges = cleanBadges(list);
        if (/^[a-f0-9]{64}$/.test(hash) && badges.length) this.data.set(hash, badges);
      }
    } catch {
      // Un archivo roto no tumba el servidor: se empieza de cero.
    }
  }

  owned(hash: string | null | undefined): string[] {
    return hash ? [...(this.data.get(hash) ?? [])] : [];
  }

  /** Anota una insignia. Devuelve true si es nueva para ese celular. */
  award(hash: string | null | undefined, badge: string): boolean {
    if (!hash || !BADGES.some((b) => b.id === badge)) return false;
    const list = this.data.get(hash) ?? [];
    if (list.includes(badge)) return false;
    // Al final del Map queda el más reciente; si sobran, sale el primero.
    this.data.delete(hash);
    this.data.set(hash, [...list, badge]);
    while (this.data.size > MAX_KEYS) this.data.delete(this.data.keys().next().value!);
    this.dirty = true;
    this.scheduleSave();
    return true;
  }

  private scheduleSave(): void {
    if (!this.file || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.save();
    }, SAVE_DELAY_MS);
  }

  /** Se escribe aparte y se cambia de una vez: un corte de luz no deja el archivo a medias. */
  async save(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (!this.file || !this.dirty) return;
    this.dirty = false;
    const tmp = `${this.file}.tmp`;
    await mkdir(dirname(this.file), { recursive: true });
    await writeFile(tmp, JSON.stringify(Object.fromEntries(this.data)));
    await rename(tmp, this.file);
  }
}

/** A quién le toca qué insignia (ids de jugador de la sala). */
export interface Award {
  playerId: string;
  badge: string;
}

/**
 * SLATER.IO: "Último en pie" a quien ganó al menos una ronda en una partida de 4 jugadores o más.
 * `lines`: cada estela con las personas que la manejan (en pareja, dos; los bots, ninguna).
 * `who`: quién es cada jugador (la huella de su llave). Varias pestañas del mismo celular comparten
 * llave y cuentan como una sola persona; sin llave, cuenta el jugador.
 */
export function estelaAwards(lines: { humans: string[]; wins: number }[], who: (playerId: string) => string | null | undefined = () => null): Award[] {
  const people = lines.filter((l) => l.humans.length > 0);
  const seen = new Set<string>();
  let distinct = 0;
  for (const l of people) {
    const ids = l.humans.map((id) => who(id) ?? `jugador:${id}`);
    if (ids.some((x) => !seen.has(x))) distinct++;
    for (const x of ids) seen.add(x);
  }
  if (distinct < 4) return [];
  return people.filter((l) => l.wins > 0).flatMap((l) => l.humans.map((playerId) => ({ playerId, badge: 'ultimo-en-pie' })));
}

/** STICKBRAWL: "Oleada 10" a todos los que terminaron las 10 oleadas en cooperativo. */
export function trazoAwards(mode: 'coop' | 'vs', won: boolean, heroes: string[]): Award[] {
  return mode === 'coop' && won ? heroes.map((playerId) => ({ playerId, badge: 'oleada-10' })) : [];
}

/** TANKS TANKS: "Juntos contra la máquina" a las personas, si ganaron por equipos contra los bots. */
export function orugaAwards(teams: boolean, humansWon: boolean, humans: string[]): Award[] {
  return teams && humansWon ? humans.map((playerId) => ({ playerId, badge: 'juntos' })) : [];
}
