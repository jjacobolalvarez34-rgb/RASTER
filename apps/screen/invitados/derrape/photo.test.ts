import { expect, it } from 'vitest';
import { fileName, Photo } from './photo.ts';

const still = { turn: 0, lift: 0, zoom: 0, lens: 0, aim: 0 };
it('por más que se baje la cámara, no se entierra', () => {
  const p = new Photo([10, 5, 20], 0, (x) => 5 + Math.abs(x - 10) * 0.4);
  for (let i = 0; i < 400; i++) {
    p.move({ ...still, turn: 1, lift: -1, aim: -1, zoom: i < 200 ? -1 : 1 }, 1 / 30);
    const { eye } = p.tv();
    expect(eye[1]).toBeGreaterThanOrEqual(5 + Math.abs(eye[0] - 10) * 0.4 + 0.29);
  }
});
it('acercar y alejar tienen tope, y sin tocar nada se queda quieta', () => {
  const p = new Photo([0, 0, 0], 1, () => -100), far = (): number => { const { eye, look } = p.tv(); return Math.hypot(eye[0] - look[0], eye[1] - look[1], eye[2] - look[2]); };
  for (let i = 0; i < 300; i++) p.move({ ...still, zoom: 1, lens: 1 }, 1 / 30);
  expect(far()).toBeCloseTo(2.6); expect(p.tv().fov).toBeCloseTo(0.25);
  for (let i = 0; i < 600; i++) p.move({ ...still, zoom: -1, lens: -1 }, 1 / 30);
  expect(far()).toBeCloseTo(45); expect(p.tv().fov).toBeCloseTo(1.5);
  const a = JSON.stringify(p.tv());
  p.step(1, [null]);
  expect(JSON.stringify(p.tv())).toBe(a);
});
it('el archivo se llama con la fecha y la hora', () => { expect(fileName(new Date(2026, 11, 27, 8, 5, 9))).toBe('dakart-2026-12-27-080509.png'); });
