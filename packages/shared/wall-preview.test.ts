import { describe, expect, it } from 'vitest';
import { renderWallPreview, WALL_MASK, WALL_OUT, wallLookup } from './wall-preview.ts';

describe('Estudio: vista previa sobre la pared calibrada', () => {
  it('sin calibrar, el arte ocupa toda la ventana', () => {
    const lut = wallLookup(null, [], 16, 9, 160, 90);
    expect(lut[0]).toBe(5 * 160 + 5); // el centro del primer pixel cae en la celda (5, 5)
    expect([...lut].every((v) => v >= 0)).toBe(true);
    expect(lut[8 * 16 + 15]).toBe(85 * 160 + 155); // última celda: abajo a la derecha
  });

  it('calibrada: el arte cae dentro de las 4 esquinas, fuera no hay nada', () => {
    const corners = [
      { x: 0.25, y: 0.2 },
      { x: 0.75, y: 0.3 },
      { x: 0.75, y: 0.7 },
      { x: 0.25, y: 0.8 },
    ];
    const W = 40, H = 40;
    const lut = wallLookup(corners, [], W, H, 160, 90);
    expect(lut[0]).toBe(WALL_OUT);
    expect(lut[20 * W + 20]).toBeGreaterThanOrEqual(0);
    // En perspectiva, el centro del arte cae donde se cruzan las diagonales de la pared (x = 0,55).
    const c = lut[20 * W + 22]!;
    expect(Math.abs((c % 160) - 80)).toBeLessThan(12);
    expect(Math.abs(Math.floor(c / 160) - 45)).toBeLessThan(8);
    // Esquina de arriba a la izquierda de la pared: el comienzo del arte.
    const tl = lut[Math.ceil(0.2 * H + 1) * W + Math.ceil(0.25 * W + 1)]!;
    expect(tl % 160).toBeLessThan(20);
    expect(Math.floor(tl / 160)).toBeLessThan(15);
  });

  it('lo tapado queda en negro aunque esté dentro de la pared', () => {
    const mask = [
      { x: 0.4, y: 0.4 },
      { x: 0.6, y: 0.4 },
      { x: 0.6, y: 0.6 },
      { x: 0.4, y: 0.6 },
    ];
    const lut = wallLookup(null, [mask], 20, 20, 160, 90);
    expect(lut[10 * 20 + 10]).toBe(WALL_MASK);
    expect(lut[2 * 20 + 2]).toBeGreaterThanOrEqual(0);
  });

  it('la pared tiene la luz del lugar; donde el arte prende, se suma la del proyector', () => {
    const lut = Int32Array.from([0, 1, WALL_MASK, WALL_OUT]);
    const src = Uint8ClampedArray.from([255, 45, 85, 255, 0, 0, 0, 0]);
    const out = new Uint8ClampedArray(4 * 4);
    expect(renderWallPreview(out, lut, 4, src, 0.2)).toBe(1);
    expect(out[0]).toBeGreaterThan(200); // rojo prendido
    expect(out[4]).toBeGreaterThan(0); // arte apagado: solo la luz del lugar
    expect(out[4]).toBeLessThan(40);
    expect(out[8]).toBeLessThan(out[4]!); // tapado (raya) y fuera de la pared: más oscuro
    expect(out[12]).toBeLessThan(out[4]!);
  });
});
