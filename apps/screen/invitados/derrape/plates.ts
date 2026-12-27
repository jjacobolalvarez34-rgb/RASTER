// DAKART: la placa de cada carro, adelante y atrás, con el nombre de quien maneja y su bandera (D-165). Busca sola dónde
// apoyarse: lanza rayos contra la carrocería a la altura que pide cada carro, así sirve para cualquiera del garaje.

import { rideHeight } from '../../../../packages/games/derrape/physics.ts';
import { carById } from '../../../../packages/games/derrape/cars.ts';
import { flag, write } from './camp.ts';
import { STRIDE, type MeshData, type V3 } from './gl.ts';
import { hex, Shape, type Mat3 } from './mesh.ts';

/** Alto desde el piso de la placa de adelante y de la de atrás, y su ancho. */
const SPOTS: Record<string, [front: number, rear: number, wide?: number]> = {
  colibri: [0.45, 0.45], grillo: [0.37, 0.55, 0.42], mula: [0.67, 0.74, 0.6], tapir: [0.58, 0.57], lince: [0.5, 0.7], avispa: [0.4, 0.44], sapo: [0.5, 0.52, 0.46], buitre: [0.56, 0.44], toro: [0.7, 0.72, 0.72],
  cometa: [0.5, 0.56], mamut: [0.9, 1.03, 0.66], condor: [0.6, 0.7, 0.58], zorro: [0.32, 0.47], iguana: [0.63, 0.62, 0.44], armadillo: [0.45, 0.5, 0.54],
};
const CREAM: Mat3 = { color: hex('#f3ead9'), rough: 0.45 }, INK: Mat3 = { color: hex('#1a1210'), rough: 0.6 }, CLAY: Mat3 = { color: hex('#e4572e'), rough: 0.5 };

/** Hasta dónde sale la carrocería en ese rectángulo, mirando por la nariz (dir 1) o por la cola (dir -1). */
export function reachOf(body: MeshData, y: number, w: number, h: number, dir: 1 | -1): number {
  const f = new Float32Array(body.verts), n = STRIDE / 4, at = (i: number, k: number): number => f[body.index[i]! * n + k]!;
  let out = -Infinity;
  for (let i = 0; i < body.count; i += 3) {
    const ax = at(i, 0), ay = at(i, 1), bx = at(i + 1, 0), by = at(i + 1, 1), cx = at(i + 2, 0), cy = at(i + 2, 1);
    if (Math.max(ay, by, cy) < y - h / 2 || Math.min(ay, by, cy) > y + h / 2 || Math.max(ax, bx, cx) < -w / 2 || Math.min(ax, bx, cx) > w / 2) continue;
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(d) < 1e-9) continue;
    for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) for (const v of [-0.5, 0, 0.5]) {
      const px = u * w, py = y + v * h, a = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, b = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d;
      if (a >= -0.001 && b >= -0.001 && a + b <= 1.002) out = Math.max(out, dir * (a * at(i, 2) + b * at(i + 1, 2) + (1 - a - b) * at(i + 2, 2)));
    }
  }
  return out;
}
export function platesModel(id: string, body: MeshData, name: string, land: string): MeshData {
  const spec = carById(id), s = new Shape(), drop = -rideHeight(spec), [front, rear, w = 0.58] = SPOTS[spec.id] ?? [0.45, 0.5], h = w * 0.27;
  for (const [y, dir] of [[front + drop, 1], [rear + drop, -1]] as const) {
    const z = reachOf(body, y, w, h, dir);
    s.with({ r: [0, dir > 0 ? 0 : Math.PI, 0], t: [0, y, dir * ((Number.isFinite(z) ? z : spec.size[2] / 2) + 0.012)] }, () => {
      const q = h * 0.62, strip = q * 1.5 + h * 0.2, room = w - strip - h * 0.34;
      s.use(INK).box(w, h, 0.016); s.use(CREAM).box(w - h * 0.12, h * 0.88, 0.004, 0, 0, 0.009); s.use(CLAY).box(strip, h * 0.88, 0.004, -(w - h * 0.12) / 2 + strip / 2, 0, 0.0105);
      const at = (u: number, v: number): V3 => [-(w - h * 0.12) / 2 + strip / 2 + (u - 0.5) * q * 1.5, (0.5 - v) * q, 0.0165];
      flag(s, land, at, 0.02);
      write(s, name, strip / 2 + h * 0.02, 0, 0.0165, room, h * 0.58, INK);
    });
  }
  return s.done(30);
}
