import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os';

// Adaptadores virtuales que no sirven para que un celular se conecte.
const VIRTUAL = /vethernet|virtualbox|vmware|hyper-v|wsl|docker|loopback|vpn|tailscale|zerotier|hamachi/i;

function score(name: string, address: string): number {
  let s = 0;
  if (address.startsWith('192.168.')) s += 30;
  else if (address.startsWith('10.')) s += 20;
  else if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) s += 10;
  else return -1; // no es una red privada
  if (/wi-?fi|wlan|wireless|inal/i.test(name)) s += 5;
  if (VIRTUAL.test(name)) s -= 100;
  return s;
}

/**
 * En Android 11 o más nuevo, el sistema no deja leer las interfaces de red desde Node
 * (os.networkInterfaces() lanza error). Ahí la app de Android pasa la IP en RASTER_HOST.
 */
function safeInterfaces(): NodeJS.Dict<NetworkInterfaceInfo[]> {
  try {
    return networkInterfaces();
  } catch {
    return {};
  }
}

/** Qué VPN es, por el nombre del adaptador o por su rango de direcciones. */
function vpnKind(name: string, address: string): string | null {
  if (/tailscale/i.test(name)) return 'Tailscale';
  if (/zerotier/i.test(name)) return 'ZeroTier';
  if (/radmin/i.test(name)) return 'Radmin VPN';
  if (/hamachi/i.test(name)) return 'Hamachi';
  if (/wireguard|wg\d/i.test(name)) return 'WireGuard';
  // Por el rango, aunque el adaptador tenga otro nombre.
  const [a, b] = address.split('.').map(Number) as [number, number];
  if (a === 100 && b >= 64 && b <= 127) return 'Tailscale'; // 100.64.0.0/10
  if (a === 26) return 'Radmin VPN';
  if (a === 25) return 'Hamachi';
  if (/vpn/i.test(name)) return 'VPN';
  return null;
}

/**
 * Direcciones de este computador en una VPN (Tailscale, ZeroTier, Radmin, Hamachi, WireGuard), para
 * jugar con un amigo de otra casa: su pantalla entra a la misma sala por esa dirección (D-074).
 */
export function getVpnAddresses(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]> = safeInterfaces()): { address: string; kind: string }[] {
  const found: { address: string; kind: string }[] = [];
  for (const [name, infos] of Object.entries(interfaces)) {
    for (const info of infos ?? []) {
      if (info.family !== 'IPv4' || info.internal) continue;
      const kind = vpnKind(name, info.address);
      if (kind) found.push({ address: info.address, kind });
    }
  }
  return found;
}

/**
 * Direcciones IPv4 de este computador en la red local, la más probable primero.
 * La pantalla usa la primera para armar el QR. Se puede forzar con RASTER_HOST.
 */
export function getLanAddresses(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]> = safeInterfaces()): string[] {
  const forced = process.env.RASTER_HOST?.trim();
  const found: { address: string; s: number }[] = [];
  for (const [name, infos] of Object.entries(interfaces)) {
    for (const info of infos ?? []) {
      if (info.family !== 'IPv4' || info.internal) continue;
      const s = score(name, info.address);
      if (s >= 0) found.push({ address: info.address, s });
    }
  }
  const list = found.sort((a, b) => b.s - a.s).map((f) => f.address);
  return forced ? [forced, ...list.filter((a) => a !== forced)] : list;
}

/** ¿La conexión viene de este mismo equipo? (socket.io da "::1", "127.0.0.1" o "::ffff:127.0.0.1") */
export function isLoopback(address: string | undefined): boolean {
  return /^(127\.\d+\.\d+\.\d+|::1|::ffff:127\.\d+\.\d+\.\d+)$/.test(address ?? '');
}

/**
 * ¿La conexión viene de una red privada? Mismo equipo, redes de casa o de bar (10/8, 172.16/12,
 * 192.168/16), el rango de Tailscale y de los operadores (100.64/10) e IPv6 local (fe80::/10,
 * fc00::/7). El puerto corto 80 (D-082) solo atiende a estas: si el equipo queda con una IP
 * pública, nadie de internet entra por ahí.
 */
export function isPrivateAddress(address: string | undefined): boolean {
  const a = (address ?? '').toLowerCase().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '');
  const v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(a);
  if (v4) {
    const [x, y] = [Number(v4[1]), Number(v4[2])];
    return x === 127 || x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) || (x === 100 && y >= 64 && y <= 127);
  }
  return a === '::1' || /^fe[89ab][0-9a-f]:/.test(a) || /^f[cd][0-9a-f]{2}:/.test(a);
}

/**
 * ¿Es la pantalla de este equipo? La conexión viene del mismo equipo y la página también es local
 * (`localhost`, `127.x`, `[::1]`, cualquier puerto). Una página web cualquiera abierta en un
 * navegador de este computador conecta desde 127.0.0.1, pero el navegador manda su propio
 * `Origin`, así que no pasa. Sin `Origin` (un programa, no un navegador) basta el mismo equipo:
 * quien corre programas aquí ya puede leer la carpeta de datos.
 */
export function isLocalScreen(address: string | undefined, origin: string | undefined): boolean {
  if (!isLoopback(address)) return false;
  if (origin === undefined) return true;
  try {
    const u = new URL(origin);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    return u.hostname === 'localhost' || u.hostname === '[::1]' || /^127\.\d+\.\d+\.\d+$/.test(u.hostname);
  } catch {
    return false;
  }
}
