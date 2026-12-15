import { afterEach, describe, expect, it } from 'vitest';
import type { NetworkInterfaceInfo } from 'node:os';
import { getLanAddresses, getVpnAddresses, isLocalScreen, isLoopback, isPrivateAddress } from './lan.ts';

const v4 = (address: string, internal = false) =>
  ({ address, family: 'IPv4', internal, netmask: '255.255.255.0', mac: '', cidr: null }) as NetworkInterfaceInfo;

describe('dirección en la red local', () => {
  afterEach(() => {
    delete process.env.RASTER_HOST;
  });

  it('prefiere el wifi real y descarta adaptadores virtuales y la red interna', () => {
    const list = getLanAddresses({
      'vEthernet (WSL)': [v4('172.20.0.1')],
      Loopback: [v4('127.0.0.1', true)],
      Ethernet: [v4('10.0.0.5')],
      'Wi-Fi': [v4('192.168.1.34')],
    });
    expect(list).toEqual(['192.168.1.34', '10.0.0.5']);
  });

  it('encuentra la dirección de la VPN (por el nombre del adaptador o por el rango)', () => {
    const list = getVpnAddresses({
      'Wi-Fi': [v4('192.168.1.34')],
      Tailscale: [v4('100.101.5.9')],
      'ZeroTier One [8056c2e21c000001]': [v4('10.147.20.4')],
      'Ethernet 3': [v4('26.12.40.7')],
      Loopback: [v4('127.0.0.1', true)],
    });
    expect(list).toEqual([
      { address: '100.101.5.9', kind: 'Tailscale' },
      { address: '10.147.20.4', kind: 'ZeroTier' },
      { address: '26.12.40.7', kind: 'Radmin VPN' },
    ]);
    // El wifi de la casa no es VPN.
    expect(getVpnAddresses({ 'Wi-Fi': [v4('192.168.1.34')] })).toEqual([]);
  });

  it('ignora direcciones públicas', () => {
    expect(getLanAddresses({ Ethernet: [v4('8.8.8.8')] })).toEqual([]);
  });

  it('se puede forzar con RASTER_HOST', () => {
    process.env.RASTER_HOST = '192.168.0.10';
    expect(getLanAddresses({ 'Wi-Fi': [v4('192.168.1.34')] })).toEqual(['192.168.0.10', '192.168.1.34']);
  });
});

describe('isLoopback (la clave del panel solo para la pantalla del mismo equipo, D-080)', () => {
  it('acepta las formas en que socket.io da el mismo equipo', () => {
    for (const a of ['127.0.0.1', '::1', '::ffff:127.0.0.1', '127.0.1.1']) expect(isLoopback(a), a).toBe(true);
  });
  it('rechaza la red local, la VPN y lo raro', () => {
    for (const a of ['192.168.1.34', '::ffff:192.168.1.34', '10.0.0.5', '100.64.0.2', 'fe80::1', '', undefined, '127.0.0.1.evil', '::12'])
      expect(isLoopback(a), String(a)).toBe(false);
  });
});

describe('isLocalScreen (permisos de la pantalla: solo la del mismo equipo con página local)', () => {
  it('acepta la pantalla local: app de computador, Android, desarrollo y programas sin Origin', () => {
    for (const o of ['http://localhost:3001', 'http://localhost:5173', 'http://127.0.0.1:3001', 'http://[::1]:3001', 'http://localhost', undefined])
      expect(isLocalScreen('127.0.0.1', o), String(o)).toBe(true);
    expect(isLocalScreen('::ffff:127.0.0.1', 'http://localhost:3001')).toBe(true);
  });
  it('rechaza una página web del mismo equipo, una pantalla de la red y orígenes raros', () => {
    for (const o of ['https://ejemplo.com', 'http://192.168.1.34:3001', 'null', 'file://', 'http://localhost.evil.com', 'http://127.0.0.1.evil.com', ''])
      expect(isLocalScreen('127.0.0.1', o), o).toBe(false);
    expect(isLocalScreen('192.168.1.40', 'http://localhost:3001')).toBe(false);
    expect(isLocalScreen('192.168.1.40', undefined)).toBe(false);
  });
});

describe('isPrivateAddress (el puerto corto 80 solo para la red de la casa o del bar, D-082)', () => {
  it('acepta el mismo equipo, las redes privadas y Tailscale', () => {
    for (const a of ['127.0.0.1', '::1', '10.0.0.5', '172.16.0.1', '172.31.255.1', '192.168.1.40', '::ffff:192.168.1.40', '100.64.0.2', '100.127.1.1', 'fe80::1', 'fd12:3456::1'])
      expect(isPrivateAddress(a), a).toBe(true);
  });
  it('rechaza internet y lo raro', () => {
    for (const a of ['8.8.8.8', '::ffff:8.8.8.8', '172.32.0.1', '192.169.0.1', '100.128.0.1', '26.1.2.3', '2001:4860::8888', '', undefined, '192.168.1.40.evil'])
      expect(isPrivateAddress(a), String(a)).toBe(false);
  });
});
