import { describe, expect, it } from 'vitest';
import type { CalibrationState } from '@raster/shared';
import { parseRemote, PingMeter, remoteCalibration } from './remote.ts';
import { browserLink, joinSearch } from '../modes/vpn-panel.ts';

describe('pantalla remota por VPN (D-074)', () => {
  it('lee el servidor del amigo y la sala; sin puerto usa el de siempre', () => {
    expect(parseRemote('?servidor=100.101.5.9&sala=abcd', 3001)).toEqual({ serverUrl: 'http://100.101.5.9:3001', room: 'ABCD', remote: true, host: '100.101.5.9' });
    expect(parseRemote('?servidor=http://100.101.5.9:4000/&sala=AB-CD', 3001).serverUrl).toBe('http://100.101.5.9:4000');
    // Algo que no es una dirección no se usa.
    expect(parseRemote('?servidor=javascript:alert(1)', 3001).serverUrl).toBeNull();
    expect(parseRemote('?servidor=a b c', 3001).remote).toBe(false);
  });

  it('sin servidor no es remota, salvo con remota=1', () => {
    expect(parseRemote('?modo=consola', 3001)).toMatchObject({ serverUrl: null, room: null, remote: false });
    expect(parseRemote('?sala=WXYZ&remota=1', 3001)).toMatchObject({ serverUrl: null, room: 'WXYZ', remote: true });
  });

  it('no toma las esquinas ni los recortes de la pared del anfitrión, pero sí sus caras y objetos', () => {
    const state = {
      corners: [{ x: 0.1, y: 0.1 }],
      masks: [[{ x: 0, y: 0 }]],
      cuts: [{}],
      mesh: [{ x: 0, y: 0 }],
      editing: true,
      pattern: true,
      faces: [{ name: 'caja' }],
      objects: [{ id: 'repisa' }],
    } as unknown as CalibrationState;
    const r = remoteCalibration(state);
    expect(r.corners).toBeNull();
    expect(r.masks).toEqual([]);
    expect(r.cuts).toEqual([]);
    expect(r.mesh).toBeNull();
    expect(r.editing).toBe(false);
    expect(r.pattern).toBe(false);
    expect(r.faces).toBe(state.faces);
    expect(r.objects).toBe(state.objects);
  });

  it('la latencia es la mediana (un pico suelto no la mueve) y dice cómo se va a sentir', () => {
    const m = new PingMeter();
    expect(m.ms).toBeNull();
    for (const ms of [40, 42, 400, 41, 39]) m.add(ms);
    expect(m.ms).toBe(41);
    expect(m.quality).toBe('buena');
    for (let i = 0; i < 7; i++) m.add(120);
    expect(m.quality).toBe('regular');
    for (let i = 0; i < 7; i++) m.add(220);
    expect(m.quality).toBe('mala');
  });

  it('el formulario arma la dirección de la pantalla remota y rechaza lo incompleto', () => {
    expect(joinSearch(' 100.101.5.9 ', 'ab cd')).toBe('?modo=consola&servidor=100.101.5.9&sala=ABCD');
    expect(joinSearch('100.101.5.9:3001', 'ABCD')).toBe('?modo=consola&servidor=100.101.5.9%3A3001&sala=ABCD');
    expect(joinSearch('', 'ABCD')).toBeNull();
    expect(joinSearch('100.101.5.9', 'AB')).toBeNull();
    expect(browserLink('100.101.5.9', { roomCode: 'ABCD', vpn: [], serverPort: 3001, pagePort: '3001' })).toBe('http://100.101.5.9:3001/?sala=ABCD&remota=1');
  });
});
