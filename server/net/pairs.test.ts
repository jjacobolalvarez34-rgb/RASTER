import { describe, expect, it } from 'vitest';
import { ScreenPairs } from './pairs.ts';

describe('Emparejar pantallas remotas (D-085)', () => {
  it('la pantalla local y las salas abiertas desde la red no piden permiso', () => {
    const p = new ScreenPairs();
    p.host('ABCD');
    expect(p.needsApproval('ABCD', true, undefined)).toBe(false);
    expect(p.needsApproval('WXYZ', false, undefined)).toBe(false);
    expect(p.needsApproval('ABCD', false, undefined)).toBe(true);
  });

  it('aceptada recibe una ficha que sirve solo para esa sala; rechazada, nada', () => {
    const p = new ScreenPairs();
    p.host('ABCD');
    p.host('EFGH');
    p.ask({ id: 's1', room: 'ABCD', from: '100.64.0.2' });
    p.ask({ id: 's2', room: 'ABCD', from: '192.168.1.50' });
    expect(p.list('ABCD').map((k) => k.id)).toEqual(['s1', 's2']);
    const token = p.answer('s1', true)!;
    expect(token).toMatch(/^[0-9a-f]{32}$/);
    expect(p.needsApproval('ABCD', false, token)).toBe(false);
    expect(p.needsApproval('EFGH', false, token)).toBe(true);
    expect(p.answer('s2', false)).toBeNull();
    expect(p.list()).toEqual([]);
    expect(p.answer('s2', true)).toBeNull(); // ya respondida
  });

  it('no junta pedidos sin fin y olvida a los que se van', () => {
    const p = new ScreenPairs();
    for (let i = 0; i < 8; i++) expect(p.ask({ id: `s${i}`, room: 'ABCD', from: 'x' })).toBe(true);
    expect(p.ask({ id: 's9', room: 'ABCD', from: 'x' })).toBe(false);
    expect(p.drop('s0')?.id).toBe('s0');
    expect(p.ask({ id: 's9', room: 'ABCD', from: 'x' })).toBe(true);
    expect(p.get(42)).toBeUndefined();
  });
});
