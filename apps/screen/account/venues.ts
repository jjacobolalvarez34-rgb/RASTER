// Lugar en la nube (modo en línea, D-060): con la cuenta Pro, la calibración del lugar (todos sus
// montajes) se guarda en Supabase y se trae en otro equipo. Habla directo con la API de la base,
// como la cuenta (D-027). Las reglas de la base deciden: cada quien ve solo sus lugares y solo
// Pro puede guardar. Sin internet o sin Pro, RASTER sigue igual con el lugar de este equipo.

import { AuthError, type Auth } from './auth.ts';

export interface CloudVenue {
  name: string;
  /** Cuándo se guardó (ISO). */
  updatedAt: string;
}

/** Lo mismo que acepta la base (y un lugar real pesa decenas de KB). */
export const VENUE_MAX_BYTES = 1_000_000;
export const VENUE_NAME_MAX = 60;

export class VenueCloud {
  constructor(private readonly auth: Auth) {}

  /** Los lugares guardados de esta cuenta, el más nuevo primero. */
  async list(): Promise<CloudVenue[]> {
    const rows = await this.auth.rest('/rest/v1/venues?select=name,updated_at&order=updated_at.desc');
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((r): r is { name: string; updated_at: string } => !!r && typeof r.name === 'string')
      .map((r) => ({ name: r.name, updatedAt: String(r.updated_at ?? '') }));
  }

  /** Guarda (o reemplaza) el lugar con ese nombre. */
  async save(name: string, data: unknown): Promise<void> {
    const clean = name.trim().slice(0, VENUE_NAME_MAX);
    if (!clean) throw new AuthError('El lugar necesita un nombre.');
    const userId = (await this.auth.fresh())?.userId;
    if (!userId) throw new AuthError('Entra a tu cuenta primero.');
    if (JSON.stringify(data).length > VENUE_MAX_BYTES) throw new AuthError('Este lugar es demasiado grande para la nube.');
    await this.auth.rest('/rest/v1/venues?on_conflict=owner,name', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: { owner: userId, name: clean, data, updated_at: new Date().toISOString() },
    });
  }

  /** Lo guardado con ese nombre, o null si ya no está. */
  async load(name: string): Promise<unknown> {
    const rows = await this.auth.rest(`/rest/v1/venues?select=data&name=eq.${encodeURIComponent(name)}&limit=1`);
    return Array.isArray(rows) && rows[0] && typeof rows[0] === 'object' ? ((rows[0] as { data?: unknown }).data ?? null) : null;
  }
}
