// DAKART: arma mallas con código: cajas, tubos, torneados y formas estiradas. Al final alisa las
// normales solo donde el doblez es suave, para que lo redondo se vea redondo y las aristas queden vivas.

import { STRIDE, type MeshData, type V3 } from './gl.ts';

/** Capas de la textura (textures.ts). Algunas además cambian cómo se ilumina. */
export const LAYER = {
  liso: 0, grava: 1, barro: 2, arena: 3, roca: 4, nieve: 5, asfalto: 6, pasto: 7, corteza: 8, hoja: 9, oxido: 10, concreto: 11, hielo: 12,
  ventana: 13, pintura: 14, brillo: 15, vidrio: 16, lava: 17, caucho: 18, fachada: 19,
  /** Solo en las casas: pared encalada, vidrio con cuarto detrás y techo de teja. */
  cal: 20, cuarto: 21, teja: 22,
  /** Solo dentro de la cabina: cuero o plástico con grano, tela tejida y fibra de carbono. */
  cuero: 23, tela: 24, carbono: 25,
} as const;
export type Layer = keyof typeof LAYER;
export interface Mat3 { color: V3; rough?: number; metal?: number; glow?: number; layer?: Layer }

export const hex = (h: string): V3 => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as V3;

export class Shape {
  p: number[] = [];
  c: number[] = [];
  m: number[] = [];
  tri: number[] = [];
  /** Transformación que se aplica a lo que se agrega: escala, giro (y, x, z) y lugar. */
  private at: { s: V3; r: V3; t: V3 }[] = [];
  mat: Mat3 = { color: [0.5, 0.5, 0.5] };
  /** Sombra de contacto pintada en la malla (1 = sin sombra). */
  shade: (x: number, y: number, z: number) => number = () => 1;

  with(o: { s?: V3 | number; r?: V3; t?: V3 }, draw: () => void): this {
    this.at.push({ s: typeof o.s === 'number' ? [o.s, o.s, o.s] : (o.s ?? [1, 1, 1]), r: o.r ?? [0, 0, 0], t: o.t ?? [0, 0, 0] });
    draw();
    this.at.pop();
    return this;
  }
  use(m: Mat3): this {
    this.mat = m;
    return this;
  }
  v(x: number, y: number, z: number, m: Mat3 = this.mat): number {
    for (let i = this.at.length - 1; i >= 0; i--) {
      const { s, r, t } = this.at[i]!;
      x *= s[0]; y *= s[1]; z *= s[2];
      if (r[2]) { const c = Math.cos(r[2]), k = Math.sin(r[2]); [x, y] = [x * c - y * k, x * k + y * c]; }
      if (r[0]) { const c = Math.cos(r[0]), k = Math.sin(r[0]); [y, z] = [y * c - z * k, y * k + z * c]; }
      if (r[1]) { const c = Math.cos(r[1]), k = Math.sin(r[1]); [x, z] = [x * c + z * k, -x * k + z * c]; }
      x += t[0]; y += t[1]; z += t[2];
    }
    this.p.push(x, y, z);
    this.c.push(m.color[0], m.color[1], m.color[2], this.shade(x, y, z));
    this.m.push(m.rough ?? 0.8, m.metal ?? 0, m.glow ?? 0, LAYER[m.layer ?? 'liso']);
    return this.p.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number): void {
    this.tri.push(a, b, c, a, c, d);
  }
  face(...pts: V3[]): this {
    const i = pts.map((q) => this.v(...q));
    for (let k = 2; k < i.length; k++) this.tri.push(i[0]!, i[k - 1]!, i[k]!);
    return this;
  }
  /** Caja centrada; `top` encoge la cara de arriba (x, z). */
  box(w: number, h: number, l: number, x = 0, y = 0, z = 0, top: [number, number] = [1, 1]): this {
    const a = w / 2, b = h / 2, c = l / 2, [tx, tz] = top;
    const q = (sx: number, sy: number, sz: number): V3 => [x + sx * a * (sy > 0 ? tx : 1), y + sy * b, z + sz * c * (sy > 0 ? tz : 1)];
    this.face(q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1));
    this.face(q(1, -1, -1), q(-1, -1, -1), q(-1, 1, -1), q(1, 1, -1));
    this.face(q(1, -1, 1), q(1, -1, -1), q(1, 1, -1), q(1, 1, 1));
    this.face(q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, -1));
    this.face(q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1));
    this.face(q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1));
    return this;
  }
  /** Torneado alrededor de y: lista de [radio, alto]. */
  lathe(profile: [number, number][], sides = 12, wobble: (a: number, k: number) => number = () => 1): this {
    const rows = profile.map(([r, y], k) => Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2, f = r * wobble(i / sides, k);
      return this.v(Math.sin(a) * f, y, Math.cos(a) * f);
    }));
    for (let k = 1; k < rows.length; k++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.quad(rows[k - 1]![i]!, rows[k - 1]![j]!, rows[k]![j]!, rows[k]![i]!);
    }
    return this;
  }
  /** Tubo entre dos puntos. */
  tube(a: V3, b: V3, ra: number, rb = ra, sides = 6): this {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, w: V3 = [d[0] / l, d[1] / l, d[2] / l];
    const u0: V3 = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u: V3 = [u0[1] * w[2] - u0[2] * w[1], u0[2] * w[0] - u0[0] * w[2], u0[0] * w[1] - u0[1] * w[0]], ul = Math.hypot(...u);
    u[0] /= ul; u[1] /= ul; u[2] /= ul;
    const v: V3 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const ring = (c: V3, r: number): number[] => Array.from({ length: sides }, (_, i) => {
      const t = (i / sides) * Math.PI * 2, cs = Math.cos(t) * r, sn = Math.sin(t) * r;
      return this.v(c[0] + u[0] * cs + v[0] * sn, c[1] + u[1] * cs + v[1] * sn, c[2] + u[2] * cs + v[2] * sn);
    });
    const A = ring(a, ra), B = ring(b, rb);
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.quad(A[i]!, A[j]!, B[j]!, B[i]!); }
    const ca = this.v(...a), cb = this.v(...b);
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.tri.push(ca, A[j]!, A[i]!, cb, B[i]!, B[j]!); }
    return this;
  }
  /** Bola deformable (rocas, copas de árbol). */
  blob(r: number, rows = 6, sides = 9, warp: (x: number, y: number, z: number) => number = () => 1): this {
    const grid: number[][] = [];
    for (let k = 0; k <= rows; k++) {
      const p = (k / rows) * Math.PI, row: number[] = [];
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2, x = Math.sin(p) * Math.sin(a), y = -Math.cos(p), z = Math.sin(p) * Math.cos(a), f = r * warp(x, y, z);
        row.push(this.v(x * f, y * f, z * f));
      }
      grid.push(row);
    }
    for (let k = 1; k <= rows; k++) for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.quad(grid[k - 1]![i]!, grid[k - 1]![j]!, grid[k]![j]!, grid[k]![i]!);
    }
    return this;
  }
  /** Forma estirada: varios contornos (mismo número de puntos) unidos uno tras otro. */
  loft(rings: V3[][], close = false, mats?: (ring: number, k: number) => Mat3): this {
    const n = rings[0]!.length;
    for (let r = 1; r < rings.length; r++) for (let k = 0; k < (close ? n : n - 1); k++) {
      const j = (k + 1) % n, m = mats?.(r - 1, k) ?? this.mat, a = rings[r - 1]!, b = rings[r]!;
      const i = [this.v(...a[k]!, m), this.v(...b[k]!, m), this.v(...b[j]!, m), this.v(...a[j]!, m)];
      this.quad(i[0]!, i[1]!, i[2]!, i[3]!);
    }
    return this;
  }
  /** La misma pieza a los dos lados (x y -x). */
  both(draw: (side: 1 | -1) => void): this {
    draw(1);
    const from = this.tri.length;
    draw(-1);
    void from;
    return this;
  }

  /** Alisa y empaca. `crease`: grados desde los que un doblez es arista. */
  done(crease = 38): MeshData {
    const { p, tri } = this, n = tri.length;
    const fn = new Float32Array(n), key = new Map<string, number[]>();
    const ids: string[] = [];
    for (let i = 0; i < p.length; i += 3) ids.push(`${Math.round(p[i]! * 500)},${Math.round(p[i + 1]! * 500)},${Math.round(p[i + 2]! * 500)}`);
    for (let t = 0; t < n; t += 3) {
      const [a, b, c] = [tri[t]! * 3, tri[t + 1]! * 3, tri[t + 2]! * 3];
      const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
      fn[t] = uy * vz - uz * vy; fn[t + 1] = uz * vx - ux * vz; fn[t + 2] = ux * vy - uy * vx;
      for (let k = 0; k < 3; k++) {
        const id = ids[tri[t + k]!]!, list = key.get(id);
        if (list) list.push(t); else key.set(id, [t]);
      }
    }
    const cos = Math.cos((crease * Math.PI) / 180);
    const packed = new Map<string, number>(), out: number[] = [], index = new Uint32Array(n);
    let radius = 0;
    for (let t = 0; t < n; t += 3) {
      const l = Math.hypot(fn[t]!, fn[t + 1]!, fn[t + 2]!) || 1, ax = fn[t]! / l, ay = fn[t + 1]! / l, az = fn[t + 2]! / l;
      for (let k = 0; k < 3; k++) {
        const v = tri[t + k]!;
        let x = 0, y = 0, z = 0;
        for (const o of key.get(ids[v]!)!) {
          const ol = Math.hypot(fn[o]!, fn[o + 1]!, fn[o + 2]!) || 1;
          if ((fn[o]! * ax + fn[o + 1]! * ay + fn[o + 2]! * az) / ol < cos) continue;
          x += fn[o]!; y += fn[o + 1]!; z += fn[o + 2]!;
        }
        const nl = Math.hypot(x, y, z) || 1, nx = Math.round((x / nl) * 127), ny = Math.round((y / nl) * 127), nz = Math.round((z / nl) * 127);
        const id = `${v},${nx},${ny},${nz}`;
        let at = packed.get(id);
        if (at === undefined) { at = out.length / 4; packed.set(id, at); out.push(v, nx, ny, nz); radius = Math.max(radius, Math.hypot(p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!)); }
        index[t + k] = at;
      }
    }
    const count = out.length / 4, verts = new ArrayBuffer(count * STRIDE), f = new Float32Array(verts), b = new Int8Array(verts), u = new Uint8Array(verts);
    for (let i = 0; i < count; i++) {
      const v = out[i * 4]!;
      f[i * 6] = p[v * 3]!; f[i * 6 + 1] = p[v * 3 + 1]!; f[i * 6 + 2] = p[v * 3 + 2]!;
      b[i * 24 + 12] = out[i * 4 + 1]!; b[i * 24 + 13] = out[i * 4 + 2]!; b[i * 24 + 14] = out[i * 4 + 3]!;
      // El color viaja en raíz cuadrada para no perder tonos oscuros.
      for (let k = 0; k < 3; k++) u[i * 24 + 16 + k] = Math.round(Math.sqrt(Math.min(1, Math.max(0, this.c[v * 4 + k]!))) * 255);
      u[i * 24 + 19] = Math.round(Math.min(1, Math.max(0, this.c[v * 4 + 3]!)) * 255);
      u[i * 24 + 20] = Math.round(this.m[v * 4]! * 255); u[i * 24 + 21] = Math.round(this.m[v * 4 + 1]! * 255);
      u[i * 24 + 22] = Math.round(Math.min(1, this.m[v * 4 + 2]!) * 255); u[i * 24 + 23] = this.m[v * 4 + 3]!;
    }
    return { verts, index, count: n, radius };
  }
}
