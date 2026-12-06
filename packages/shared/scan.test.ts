import { describe, expect, it } from 'vitest';
import { applyHomography, homography, type Quad } from './geometry/homography.ts';
import { findMarkers, rectify, SCAN_MARKER_SIZE, SCAN_MARKERS, windowInPhoto } from './scan.ts';

/**
 * Foto sintética: una pared clara con algo de ruido, y la imagen del proyector (16:9) cayendo en
 * `win` (esquinas en pixeles de la foto, en perspectiva). El proyector muestra las 4 marcas verdes
 * y un cuadrado rojo en el medio (para revisar el enderezado).
 */
function photo(W: number, H: number, win: Quad, opts: { light?: number; extra?: { x: number; y: number; r: number } } = {}) {
  const px = new Uint8ClampedArray(W * H * 4);
  const toWin = homography(win, [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ])!;
  const light = opts.light ?? 0.5;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const half = SCAN_MARKER_SIZE / 2;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      // Pared: un blanco cálido con la luz del lugar y ruido de la cámara.
      let r = 200 * light, g = 185 * light, b = 160 * light;
      const p = applyHomography(toWin, { x: x + 0.5, y: y + 0.5 });
      if (p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1) {
        const inMarker = SCAN_MARKERS.some((m) => Math.abs(p.x - m.x) <= half * (9 / 16) && Math.abs(p.y - m.y) <= half);
        const inRed = Math.abs(p.x - 0.5) < 0.05 && Math.abs(p.y - 0.5) < 0.05;
        if (inMarker) [r, g, b] = [r * 0.6 + 10, Math.min(255, g * 0.6 + 200), b * 0.6 + 60];
        else if (inRed) [r, g, b] = [Math.min(255, r * 0.6 + 200), g * 0.6 + 20, b * 0.6 + 40];
      }
      if (opts.extra && Math.hypot(x - opts.extra.x, y - opts.extra.y) < opts.extra.r) [r, g, b] = [60, 140, 70]; // una planta
      px[i] = r + rnd() * 8;
      px[i + 1] = g + rnd() * 8;
      px[i + 2] = b + rnd() * 8;
      px[i + 3] = 255;
    }
  return px;
}

const W = 640, H = 480;
const WIN: Quad = [
  { x: 90, y: 70 },
  { x: 560, y: 110 },
  { x: 540, y: 380 },
  { x: 110, y: 420 },
];

describe('Escaneo (Etapa 9): encontrar las marcas', () => {
  it('encuentra las 4 marcas en una foto en perspectiva, en orden', () => {
    const f = findMarkers(photo(W, H, WIN), W, H);
    if (typeof f === 'string') throw new Error(f);
    const truth = homography(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
      WIN,
    )!;
    f.points.forEach((p, k) => {
      const t = applyHomography(truth, SCAN_MARKERS[k]!);
      expect(Math.hypot(p.x - t.x, p.y - t.y)).toBeLessThan(2.5);
    });
    // La ventana entera cae (casi) donde estaba.
    windowInPhoto(f).forEach((p, k) => expect(Math.hypot(p.x - WIN[k]!.x, p.y - WIN[k]!.y)).toBeLessThan(4));
  });

  it('con mucha o poca luz del lugar, igual las encuentra', () => {
    for (const light of [0.15, 0.9]) expect(typeof findMarkers(photo(W, H, WIN, { light }), W, H)).not.toBe('string');
  });

  it('una planta verde (más chica que una marca, lejos) no confunde', () => {
    const f = findMarkers(photo(W, H, WIN, { extra: { x: 600, y: 450, r: 6 } }), W, H);
    expect(typeof f).not.toBe('string');
  });

  it('si faltan marcas o no hay ninguna, dice qué hacer', () => {
    const cut: Quad = [
      { x: 300, y: 70 },
      { x: 900, y: 110 },
      { x: 880, y: 380 },
      { x: 320, y: 420 },
    ];
    expect(findMarkers(photo(W, H, cut), W, H)).toMatch(/de las 4 marcas/);
    const blank = new Uint8ClampedArray(W * H * 4).fill(120);
    expect(findMarkers(blank, W, H)).toMatch(/No veo las marcas/);
  });
});

describe('Escaneo: la foto enderezada', () => {
  it('queda como la ve el proyector: el cuadrado rojo al medio y las marcas en sus esquinas', () => {
    const px = photo(W, H, WIN);
    const f = findMarkers(px, W, H);
    if (typeof f === 'string') throw new Error(f);
    const OW = 160, OH = 90;
    const out = rectify(px, W, H, f.toPhoto, OW, OH);
    const at = (x: number, y: number): [number, number, number] => {
      const i = (Math.round(y * OH) * OW + Math.round(x * OW)) * 4;
      return [out[i]!, out[i + 1]!, out[i + 2]!];
    };
    const [r, g] = at(0.5, 0.5);
    expect(r).toBeGreaterThan(g + 100); // rojo al centro
    for (const m of SCAN_MARKERS) {
      const [mr, mg, mb] = at(m.x, m.y);
      expect(mg).toBeGreaterThan(Math.max(mr, mb) + 60); // verde en cada marca
    }
    const [wr, wg] = at(0.3, 0.3);
    expect(Math.abs(wr - wg)).toBeLessThan(40); // pared (sin verde ni rojo)
  });
});
