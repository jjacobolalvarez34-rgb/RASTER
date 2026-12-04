// RASTER en línea (D-018): configuración de Supabase.
//
// Apagado hasta que existan la dirección del proyecto y su clave pública. Sin eso, RASTER
// funciona igual que siempre (sin internet, sin cuentas). Nunca se exige cuenta para jugar.
//
// Dónde se ponen (cuando el dueño cree el proyecto, ver supabase/LEEME.md):
//   - Servidor y apps:  variables RASTER_SUPABASE_URL y RASTER_SUPABASE_ANON_KEY.
//   - Pantalla y control (Vite): VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en un .env.
// La clave pública ("anon") puede ir en el cliente: la seguridad la ponen las reglas (RLS).
// La clave de servicio NUNCA va en el cliente ni en el repo.

export interface OnlineConfig {
  /** https://<proyecto>.supabase.co */
  url: string;
  /** Clave pública (anon / publishable). */
  anonKey: string;
}

/** Lee la configuración; null si falta algo o no tiene forma válida (modo sin internet). */
export function onlineConfig(env: Record<string, string | undefined>): OnlineConfig | null {
  const url = (env.RASTER_SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const anonKey = (env.RASTER_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  if (!url || !anonKey) return null;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(url) && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url)) return null;
  return { url, anonKey };
}

/** Lo que guarda la nube de una partida (tabla match_results). */
export interface OnlineMatchPlayer {
  name: string;
  color: string;
  points: number;
  roundWins: number;
  won: boolean;
}

/** Planes: 'gratis' es todo lo de siempre; 'pro' suma lo en línea (suscripción). */
export type OnlinePlan = 'gratis' | 'pro';
