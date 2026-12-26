import { describe, expect, it } from 'vitest';
import { codeIn, project, toWatch } from './friends.ts';

describe('DAKART con amigos: invitar y ver nombres', () => {
  it('saca el código de un enlace o de lo que se escribió, y de nada más', () => {
    expect(codeIn('http://26.0.0.1:3001/invitados/derrape/?sala=VDPWF')).toBe('VDPWF');
    expect(codeIn('?x=1&sala=vdpwf')).toBe('VDPWF');
    expect(codeIn('http://26.0.0.1:3001/invitados/derrape/?ver=VDPWF')).toBe('VDPWF');
    expect([toWatch('?ver=VDPWF'), toWatch('?sala=VDPWF'), toWatch('VDPWF')]).toEqual([true, false, false]);
    expect(codeIn(' v d p w f')).toBe('');
    expect(codeIn('vd pwf')).toBe('VDPWF');
    for (const no of ['', 'VDP', '?sala=VDP', 'nos vemos a las ocho', 'https://ejemplo.com/VDPWF']) expect(codeIn(no)).toBe('');
  });
  it('un carro al frente cae en el centro; a la izquierda, a la izquierda; atrás, no sale', () => {
    // Mirando hacia +z, la izquierda es +x.
    const shot = { eye: [0, 2, 0], to: [0, 2, 10], up: [0, 1, 0], fov: 1 } as const;
    const see = (p: [number, number, number]) => project(shot as never, 16 / 9, p);
    expect(see([0, 2, 30])).toMatchObject({ x: 0.5, y: 0.5, far: 30 });
    expect(see([5, 2, 30])!.x).toBeLessThan(0.5);
    expect(see([0, 6, 30])!.y).toBeLessThan(0.5);
    expect(see([0, 2, -30])).toBeNull();
    // En el borde de arriba: la mitad del ángulo de la cámara.
    expect(see([0, 2 + Math.tan(0.5) * 20, 20])!.y).toBeCloseTo(0);
  });
});
