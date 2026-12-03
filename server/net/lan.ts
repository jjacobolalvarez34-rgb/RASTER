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
