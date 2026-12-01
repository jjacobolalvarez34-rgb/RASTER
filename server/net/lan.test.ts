import { afterEach, describe, expect, it } from 'vitest';
import type { NetworkInterfaceInfo } from 'node:os';
import { getLanAddresses } from './lan.ts';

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

  it('ignora direcciones públicas', () => {
    expect(getLanAddresses({ Ethernet: [v4('8.8.8.8')] })).toEqual([]);
  });

  it('se puede forzar con RASTER_HOST', () => {
    process.env.RASTER_HOST = '192.168.0.10';
    expect(getLanAddresses({ 'Wi-Fi': [v4('192.168.1.34')] })).toEqual(['192.168.0.10', '192.168.1.34']);
  });
});
