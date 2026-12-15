import { describe, expect, it } from 'vitest';
import { hostsToScan, parseRed, scanRasters } from './scan.ts';

describe('Buscar otros RASTER en la red (D-086)', () => {
  it('prueba el resto de la red /24 privada de este equipo, sin él mismo', () => {
    const hosts = hostsToScan(['192.168.1.34']);
    expect(hosts).toHaveLength(253);
    expect(hosts).toContain('192.168.1.1');
    expect(hosts).not.toContain('192.168.1.34');
    expect(hostsToScan(['8.8.8.8', '127.0.0.1', '26.1.2.3', '100.64.0.2', '172.32.0.1'])).toEqual([]);
    expect(hostsToScan(['10.0.0.2', '192.168.0.5', '172.16.3.4']).length).toBe(253 * 2);
  });

  it('solo acepta respuestas de RASTER bien formadas', () => {
    expect(parseRed('192.168.1.40', { raster: true, controllerPort: 80, controllerPath: '/c/', rooms: ['ABCD', 'mala', 3] })).toEqual({
      host: '192.168.1.40',
      rooms: ['ABCD'],
      joins: [{ room: 'ABCD', url: 'http://192.168.1.40/c/?sala=ABCD' }],
    });
    expect(parseRed('h', { raster: true, controllerPort: 3001, controllerPath: '/c/', rooms: [] })?.rooms).toEqual([]);
    expect(parseRed('h', { controllerPort: 3001, controllerPath: '/c/', rooms: [] })).toBeNull();
    expect(parseRed('h', { raster: true, controllerPort: 3001, controllerPath: 'javascript:alert(1)', rooms: [] })).toBeNull();
    expect(parseRed('h', { raster: true, controllerPort: 99999, controllerPath: '/c/', rooms: [] })).toBeNull();
    expect(parseRed('h', null)).toBeNull();
  });

  it('encuentra los que contestan y deja pasar a los que no', async () => {
    const fake = async (url: string) => {
      if (url === 'http://192.168.1.40:3001/red') return { ok: true, json: async () => ({ raster: true, controllerPort: 3001, controllerPath: '/c/', rooms: ['WXYZ'] }) };
      if (url === 'http://192.168.1.7:3001/red') return { ok: true, json: async () => ({ otra: 'cosa' }) };
      // Este mismo equipo, reflejado por el router en otra IP.
      if (url === 'http://192.168.1.41:3001/red') return { ok: true, json: async () => ({ raster: true, lanAddresses: ['192.168.1.34'], controllerPort: 3001, controllerPath: '/c/', rooms: ['ABCD'] }) };
      throw new Error('nadie');
    };
    const found = await scanRasters(['192.168.1.34'], fake);
    expect(found).toEqual([{ host: '192.168.1.40', rooms: ['WXYZ'], joins: [{ room: 'WXYZ', url: 'http://192.168.1.40:3001/c/?sala=WXYZ' }] }]);
  });
});
