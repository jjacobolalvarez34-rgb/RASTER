// Trae los avisos a las aplicaciones (D-181). Sin internet, sin configuración o si la base no contesta, no pasa nada:
// RASTER abre igual. Un aviso nunca puede ser la razón por la que no se pueda jugar sin conexión.

import { NOTICE_COLUMNS, parseNotices, type Notice } from '@raster/shared';

const EVERY = 15 * 60_000, SEEN_KEY = 'raster.avisos', SEEN_MAX = 60;

export interface Cloud { url: string; key: string }

/** Dónde está la nube: lo que se puso al compilar o, en la web, lo que publica la página (el mismo archivo que leen PULSO y DAKART). */
export async function findCloud(own: Cloud, web: boolean, http: typeof fetch = fetch): Promise<Cloud | null> {
  if (own.url && own.key) return own;
  if (!web) return null;
  try {
    const res = await http('../pulso/nube.json', { signal: AbortSignal.timeout(8000) });
    const c = (res.ok ? await res.json() : null) as Partial<Cloud> | null;
    return typeof c?.url === 'string' && /^https:\/\/[\w.-]+$/.test(c.url) && typeof c.key === 'string' && c.key ? { url: c.url, key: c.key } : null;
  } catch {
    return null;
  }
}

/** null: no se supo. Es distinto de "no hay ninguno". */
export async function fetchNotices(url: string, key: string, http: typeof fetch = fetch): Promise<Notice[] | null> {
  const base = url.trim().replace(/\/+$/, '');
  if (!base || !key) return null;
  try {
    const res = await http(`${base}/rest/v1/app_notices?select=${NOTICE_COLUMNS}&status=eq.activo&order=created_at.desc&limit=30`, { headers: { apikey: key }, signal: AbortSignal.timeout(8000) });
    return res.ok ? parseNotices(await res.json()) : null;
  } catch {
    return null;
  }
}

/** Mira al abrir, cada 15 minutos y al volver el internet. Devuelve cómo mirar ya mismo. */
export function watchNotices(own: Cloud, web: boolean, got: (list: Notice[]) => void): () => Promise<boolean> {
  let cloud: Cloud | null = null;
  const look = async (): Promise<boolean> => {
    cloud ??= await findCloud(own, web);
    const list = cloud && (await fetchNotices(cloud.url, cloud.key));
    if (list) got(list);
    return !!list;
  };
  if (!web && !(own.url && own.key)) return look;
  void look();
  setInterval(() => void look(), EVERY);
  addEventListener('online', () => void look());
  return look;
}

const seen = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
export const wasSeen = (id: string): boolean => seen().includes(id);
export function markSeen(id: string): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen().filter((x) => x !== id), id].slice(-SEEN_MAX)));
  } catch {
    /* sin espacio: vuelve a salir la próxima vez */
  }
}
