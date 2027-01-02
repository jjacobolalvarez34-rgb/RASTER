// APAGÓN: el retrato de cada edificio para sus fichas. Son los mismos cubos del juego, dibujados una vez en una imagen pequeña.
// Corre en otro hilo: dibujarlos todos toma un par de segundos y en el hilo del juego se sentía como un tirón.
import { KINDS, kind } from './rules.ts';
import { MAKES } from './builds.ts';
import { Kit, type Cube } from './kit.ts';
const lin = (v: number): number => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2));
function tone(q: Cube, k: number): string {
  let c: [number, number, number];
  if (q.k === 3) c = q.g < 0.25 ? [1, 0.7, 0.36] : q.g < 0.75 ? [1, 0.16, 0.08] : [0.7, 0.9, 1];
  else if (q.k === 4) c = [0.95, 0.42, 0.12];
  else if (q.r >= 9.5) c = [q.r - 10, q.g, q.b];
  else if (q.r < 0.5) { const t = q.g; c = [0.22 + 0.22 * t, 0.2 + 0.2 * t, 0.165 + 0.175 * t]; } else if (q.r < 1.5) { const t = 0.35 + 1.3 * q.g; c = [0.08 * t, 0.078 * t, 0.075 * t]; } else if (q.r < 2.5) c = [0.3, 0.07, 0.024];
  else c = [1, 0.7, 0.36];
  const g = q.k === 3 || q.k === 4 ? 1 : k; return `rgb(${lin(c[0] * g * 1.55)},${lin(c[1] * g * 1.45)},${lin(c[2] * g * 1.3)})`;
}
export function draw(id: string): OffscreenCanvas {
  const k = new Kit(7 + id.length * 13, 0.7, kind(id).era); MAKES[id]?.(k);
  const S = 176, c = new OffscreenCanvas(S, S), x = c.getContext('2d')!;
  const cubes = k.out.cubes, top = Math.max(10, k.out.top), A = 0.866, B = 0.5, fit = Math.min(S / 46, (S - 10) / (top * 0.92 + 25)), X = (px: number, pz: number): number => S / 2 + (px - pz) * A * fit, Y = (px: number, py: number, pz: number): number => S - 10 - 12.6 * fit + ((px + pz) * B - py * 0.92) * fit;
  // De atrás hacia adelante y de abajo hacia arriba.
  const flat = (q: Cube): number => (q.y + q.h < 0.7 && q.w * q.d > 60 ? -1e4 + q.y * 100 : 0);
  cubes.sort((a, b) => flat(a) - flat(b) || (a.x + a.w / 2 + a.z + a.d / 2) * 0.55 + (a.y + a.h) * 0.6 - ((b.x + b.w / 2 + b.z + b.d / 2) * 0.55 + (b.y + b.h) * 0.6));
  for (const q of cubes) {
    const x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, z0 = q.z - q.d / 2, z1 = q.z + q.d / 2, y0 = q.y, y1 = q.y + q.h;
    const poly = (f: string, ...p: [number, number, number][]): void => { x.fillStyle = f; x.strokeStyle = f; x.lineWidth = 0.4; x.beginPath(); for (const [a, b, d] of p) x.lineTo(X(a, d), Y(a, b, d)); x.closePath(); x.fill(); x.stroke(); };
    poly(tone(q, 0.42), [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); poly(tone(q, 0.8), [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]); poly(tone(q, 1.12), [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]);
    if (q.k === 1 || q.k === 6) { // ventanas
      const nx = Math.max(1, Math.round(q.w / 2)), nz = Math.max(1, Math.round(q.d / 2)), ny = Math.max(1, Math.round(q.h / 2.6));
      for (let j = 0; j < ny; j++) for (let i = 0; i < Math.max(nx, nz); i++) {
        const on = (i * 7 + j * 13 + Math.round(q.s * 50)) % 3 > 0, f = on ? '#ffbd75' : '#15181a', yy = y0 + ((j + 0.3) * q.h) / ny, yh = (q.h / ny) * 0.45; x.fillStyle = f;
        if (i < nz && fit > 0.8) { const a = z0 + ((i + 0.25) * q.d) / nz, w = (q.d / nz) * 0.5; x.beginPath(); for (const [p, r] of [[a, yy], [a + w, yy], [a + w, yy + yh], [a, yy + yh]] as const) x.lineTo(X(x1, p), Y(x1, r, p)); x.fill(); }
        if (i < nx && fit > 0.8) { const a = x0 + ((i + 0.25) * q.w) / nx, w = (q.w / nx) * 0.5; x.beginPath(); for (const [p, r] of [[a, yy], [a + w, yy], [a + w, yy + yh], [a, yy + yh]] as const) x.lineTo(X(p, z1), Y(p, r, z1)); x.fill(); }
      }
    }
  }
  return c;
}
// Espera a que se lo pidan: durante la entrada le quitaba la tarjeta gráfica a la película.
onmessage = () => { onmessage = null; for (const k of KINDS) void draw(k.id).convertToBlob().then((blob) => { postMessage([k.id, blob]); }); };
