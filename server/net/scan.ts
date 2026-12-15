import { controllerBase, SERVER_PORT } from '@raster/shared';

/** Un RASTER encontrado en la red: a qué control entrar y con qué salas abiertas. */
export interface FoundRaster {
  host: string;
  rooms: string[];
  /** Dirección del control para cada sala (con `?sala=`). */
  joins: { room: string; url: string }[];
}

/** Lo que contesta `/red` de un RASTER (D-086). */
interface RedReply {
  raster?: unknown;
  lanAddresses?: unknown;
  controllerPort?: unknown;
  controllerPath?: unknown;
  rooms?: unknown;
}

/** Redes de casa o de bar (10/8, 172.16/12, 192.168/16): no la VPN ni el mismo equipo. */
const HOME_NET = /^(10\.\d+|172\.(1[6-9]|2\d|3[01])|192\.168)\.\d+\.\d+$/;

/**
 * Direcciones a probar: el resto de cada red /24 de casa o de bar donde está este equipo (a lo
 * sumo dos redes, para no tardar). Sin este equipo, que no se busca a sí mismo.
 */
export function hostsToScan(own: string[], maxNets = 2): string[] {
  const nets = [...new Set(own.filter((a) => HOME_NET.test(a)).map((a) => a.split('.').slice(0, 3).join('.')))].slice(0, maxNets);
  const out: string[] = [];
  for (const net of nets) for (let i = 1; i < 255; i++) if (!own.includes(`${net}.${i}`)) out.push(`${net}.${i}`);
  return out;
}

/** Lee la respuesta de `/red`; null si no es de RASTER o viene rara. */
export function parseRed(host: string, body: unknown): FoundRaster | null {
  const r = body as RedReply | null;
  if (!r || typeof r !== 'object' || r.raster !== true) return null;
  const port = Number(r.controllerPort);
  const path = typeof r.controllerPath === 'string' && /^\/[a-z/]{0,8}$/.test(r.controllerPath) ? r.controllerPath : null;
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !path || !Array.isArray(r.rooms)) return null;
  const rooms = r.rooms.filter((c): c is string => typeof c === 'string' && /^[A-Z0-9]{4}$/.test(c)).slice(0, 8);
  return { host, rooms, joins: rooms.map((room) => ({ room, url: `${controllerBase(host, port, path)}?sala=${room}` })) };
}

type Fetch = (url: string, init: { signal: AbortSignal }) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

/** Busca otros RASTER en la red de este equipo preguntando `/red` en el puerto de siempre. */
export async function scanRasters(own: string[], fetchFn: Fetch = fetch as unknown as Fetch, opts: { port?: number; timeoutMs?: number; concurrency?: number } = {}): Promise<FoundRaster[]> {
  const { port = SERVER_PORT, timeoutMs = 900, concurrency = 64 } = opts;
  const hosts = hostsToScan(own);
  const found: FoundRaster[] = [];
  let next = 0;
  const worker = async () => {
    while (next < hosts.length) {
      const host = hosts[next++]!;
      try {
        const res = await fetchFn(`http://${host}:${port}/red`, { signal: AbortSignal.timeout(timeoutMs) });
        const body = res.ok ? ((await res.json()) as RedReply) : null;
        const hit = parseRed(host, body);
        // Un router puede reflejar a este mismo equipo en otra IP: se reconoce porque dice ser él.
        const self = Array.isArray(body?.lanAddresses) && body.lanAddresses.some((a) => own.includes(a as string));
        if (hit && !self) found.push(hit);
      } catch {
        /* nadie, o no es RASTER */
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, hosts.length) }, worker));
  return found.sort((a, b) => a.host.localeCompare(b.host, 'en', { numeric: true }));
}
