// DAKART: el mapa armado para dibujar. El terreno va en baldosas con tres niveles de detalle, la vía
// en tramos de 64 m y cada adorno se repite con una sola malla (cerca y lejos).

import type { PropKind } from '../../../../packages/games/derrape/maps.ts';
import { CELL, gridHeight, heightAt, STEP, SHOULDER, type Prop, type Track } from '../../../../packages/games/derrape/track.ts';
import { clamp, noise } from '../../../../packages/games/derrape/util.ts';
import { PLOT } from '../../../../packages/games/derrape/world.ts';
import { sees, STRIDE, upload, type GL, type Mesh, type MeshData, type Program, type V3 } from './gl.ts';
import { WorldGround } from './ground.ts';
import { LAYER, Shape } from './mesh.ts';
import type { Mood } from './moods.ts';
import { formOf, propModel } from './prop-models.ts';

const TILE = 32;
interface Tile { vao: WebGLVertexArrayObject; x: number; y: number; z: number; r: number }
interface Piece { mesh: Mesh; x: number; y: number; z: number; r: number }
interface Bucket { from: number; count: number; x: number; y: number; z: number; r: number }
/** Índices desde los que un adorno se considera pesado. */
const HEAVY = 2700;
const HOMES = new Set<string>(['casa', 'iglesia']);
interface Group { near: Mesh; far: Mesh; vaoNear: WebGLVertexArrayObject; vaoFar: WebGLVertexArrayObject; buffer: WebGLBuffer; buckets: Bucket[]; tall: number; windows: boolean; /** Casas e iglesias: también tienen su propio dibujo. */ home: boolean; /** Solo en lo que pesa mucho: sus datos y un buffer para escoger la versión de cada uno, no de todo el tramo. */ pick?: { data: Float32Array; buffer: WebGLBuffer; out: Float32Array } }

/** Escribe un vértice en el formato común. */
class Pack {
  readonly buf: ArrayBuffer;
  private readonly f: Float32Array;
  private readonly b: Int8Array;
  private readonly u: Uint8Array;
  n = 0;
  constructor(count: number) {
    this.buf = new ArrayBuffer(count * STRIDE);
    this.f = new Float32Array(this.buf);
    this.b = new Int8Array(this.buf);
    this.u = new Uint8Array(this.buf);
  }
  put(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: V3, ao: number, rough: number, metal: number, glow: number, layer: number): number {
    const i = this.n++, o = i * STRIDE;
    this.f[i * 6] = x; this.f[i * 6 + 1] = y; this.f[i * 6 + 2] = z;
    this.b[o + 12] = nx * 127; this.b[o + 13] = ny * 127; this.b[o + 14] = nz * 127;
    for (let k = 0; k < 3; k++) this.u[o + 16 + k] = Math.sqrt(clamp(c[k]!, 0, 1)) * 255;
    this.u[o + 19] = ao * 255; this.u[o + 20] = rough * 255; this.u[o + 21] = metal * 255; this.u[o + 22] = glow * 255; this.u[o + 23] = layer;
    return i;
  }
}

export class Scenery {
  readonly tiles: Tile[] = [];
  readonly road: Piece[] = [];
  readonly rails: Piece[] = [];
  readonly groups: Group[] = [];
  private readonly queue: { g: Group; b: Bucket; d: number }[] = [];
  get city(): boolean { return this.groups.some((g) => g.windows); }
  get homes(): boolean { return this.groups.some((g) => g.home); }
  private readonly spot = new Map<Prop, { buffer: WebGLBuffer; byte: number; data: Float32Array }>();
  private gone = new Set<Prop>();
  water: Mesh | null = null;
  /** Terreno del mundo abierto; en las pistas no hay. */
  ground: WorldGround | null = null;
  private readonly lods: { id: WebGLBuffer; count: number }[] = [];
  private readonly trash: (() => void)[] = [];

  constructor(private readonly gl: GL, readonly track: Track, readonly mood: Mood, sun: V3) {
    if (track.world) {
      const g = (this.ground = new WorldGround(gl, track.world, sun));
      this.trash.push(() => g.free());
    } else { this.buildLods(); this.buildLand(); this.buildRoad(); }
    this.buildProps();
    if (track.map.water) {
      const s = new Shape();
      s.use({ color: [0, 0, 0] });
      if (track.world) s.face([-14000, 0, -14000], [-14000, 0, 14000], [14000, 0, 14000], [14000, 0, -14000]);
      else for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) s.face([i * 60, 0, j * 60], [i * 60, 0, j * 60 + 60], [i * 60 + 60, 0, j * 60 + 60], [i * 60 + 60, 0, j * 60]);
      this.water = this.keep(upload(gl, s.done()));
    }
  }
  private keep(m: Mesh): Mesh {
    this.trash.push(() => { this.gl.deleteVertexArray(m.vao); this.gl.deleteBuffer(m.buffer); });
    return m;
  }
  free(): void {
    for (const f of this.trash) f();
  }

  /** Índices de una baldosa a 1, 2 o 4 celdas por paso, con faldón para tapar rendijas. */
  private buildLods(): void {
    const { gl } = this, W = TILE + 1;
    for (const step of [1, 2, 4]) {
      const out: number[] = [];
      for (let z = 0; z < TILE; z += step) for (let x = 0; x < TILE; x += step) {
        const a = z * W + x, b = a + step, c = a + step * W, d = c + step;
        out.push(a, c, b, b, c, d);
      }
      const skirt = W * W, edge = (k: number, i: number): [number, number] => {
        const v = k === 0 ? i : k === 1 ? TILE * W + i : k === 2 ? i * W : i * W + TILE;
        return [v, skirt + k * W + i];
      };
      for (let k = 0; k < 4; k++) for (let i = 0; i < TILE; i += step) { const [a, sa] = edge(k, i), [b, sb] = edge(k, i + step); out.push(a, sa, b, b, sa, sb); }
      const id = gl.createBuffer();
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, id);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(out), gl.STATIC_DRAW);
      this.lods.push({ id, count: out.length });
      this.trash.push(() => gl.deleteBuffer(id));
    }
  }

  private buildLand(): void {
    const { gl, track: t, mood } = this, g = t.grid, W = TILE + 1, base = mood.land.color, alt = mood.land.alt ?? base, layer = LAYER[mood.land.layer];
    const H = (x: number, z: number): number => g.height[clamp(z, 0, g.d - 1) * g.w + clamp(x, 0, g.w - 1)]!;
    for (let tz = 0; tz * TILE < g.d - 1; tz++) for (let tx = 0; tx * TILE < g.w - 1; tx++) {
      let near = 1e9, lo = 1e9, hi = -1e9;
      for (let z = 0; z <= TILE; z += 4) for (let x = 0; x <= TILE; x += 4) {
        const gx = Math.min(g.w - 1, tx * TILE + x), gz = Math.min(g.d - 1, tz * TILE + z);
        near = Math.min(near, g.dist[gz * g.w + gx]!);
      }
      if (near > 205) continue;
      const p = new Pack(W * W + 4 * W), c: V3 = [0, 0, 0];
      const put = (x: number, z: number, down: number): void => {
        const gx = tx * TILE + x, gz = tz * TILE + z, y = H(gx, gz);
        const dx = (H(gx + 1, gz) - H(gx - 1, gz)) / (2 * CELL), dz = (H(gx, gz + 1) - H(gx, gz - 1)) / (2 * CELL), l = Math.hypot(dx, 1, dz);
        const k = clamp(0.5 + noise(gx * 0.13, gz * 0.13, t.map.seed) * 0.9, 0, 1);
        for (let q = 0; q < 3; q++) c[q] = base[q]! + (alt[q]! - base[q]!) * k;
        // Hondonadas más oscuras: sombra de contacto barata.
        const around = (H(gx + 2, gz) + H(gx - 2, gz) + H(gx, gz + 2) + H(gx, gz - 2)) / 4 - y;
        p.put(g.x0 + gx * CELL, y - down, g.z0 + gz * CELL, -dx / l, 1 / l, -dz / l, c, clamp(1 - around * 0.09, 0.4, 1), 0.86, 0, 0, layer);
        lo = Math.min(lo, y); hi = Math.max(hi, y);
      };
      for (let z = 0; z <= TILE; z++) for (let x = 0; x <= TILE; x++) put(x, z, 0);
      for (let i = 0; i <= TILE; i++) put(i, 0, 7);
      for (let i = 0; i <= TILE; i++) put(i, TILE, 7);
      for (let i = 0; i <= TILE; i++) put(0, i, 7);
      for (let i = 0; i <= TILE; i++) put(TILE, i, 7);
      const m = this.keep(upload(gl, { verts: p.buf, index: new Uint32Array(0), count: 0, radius: 0 })), half = (TILE * CELL) / 2;
      this.tiles.push({ vao: m.vao, x: g.x0 + tx * TILE * CELL + half, y: (lo + hi) / 2, z: g.z0 + tz * TILE * CELL + half, r: Math.hypot(half * 1.42, (hi - lo) / 2 + 4) });
    }
  }

  private buildRoad(): void {
    const { gl, track: t, mood } = this, h = t.map.half;
    const side = [h * 0.5, h, h + 1.4, h + 3, h + SHOULDER], across = [...side.map((v) => -v).reverse(), 0, ...side], n = across.length;
    const rows: { s: number; sink: number; skip: boolean }[] = [];
    for (let i = 0; i < t.n; i++) {
      const s = i * STEP, next = i + 1 < t.n, hole = t.hole[i]!, hn = next ? t.hole[i + 1]! : 0;
      if (!hole && i > 0 && t.hole[i - 1]) rows.push({ s, sink: 5, skip: true });
      if (!hole) rows.push({ s, sink: 0, skip: false });
      if (!hole && hn) rows.push({ s, sink: 5, skip: false });
      // Final de rampa: cara vertical justo donde la física suelta el carro.
      if (!hole && !hn && next && t.y[i + 1]! - t.y[i]! < -0.9) rows.push({ s: s + 0.98, sink: 0, skip: false }, { s: s + 1.02, sink: 0, skip: false });
    }
    const PER = 36;
    for (let from = 0; from < rows.length - 1; from += PER) {
      const part = rows.slice(from, from + PER + 1), p = new Pack(part.length * n), extra = new Float32Array(part.length * n * 2), index: number[] = [];
      let cx = 0, cy = 0, cz = 0;
      part.forEach((row, r) => {
        const f = clamp(row.s / STEP, 0, t.n - 1.001), i = Math.floor(f), u = f - i;
        const hd = t.h[i]! + (t.h[i + 1]! - t.h[i]!) * u, cos = Math.cos(hd), sin = Math.sin(hd), x0 = t.x[i]! + (t.x[i + 1]! - t.x[i]!) * u, z0 = t.z[i]! + (t.z[i + 1]! - t.z[i]!) * u;
        // En el borde de un vacío la altura se toma del lado firme.
        const safe = t.hole[i] || t.hole[i + 1] ? clamp(row.s + (t.hole[Math.max(0, i - 1)] ? 0.001 : -0.001), 0, t.length) : row.s;
        const at = (d: number): number => {
          const x = x0 + cos * d, z = z0 - sin * d, k = Math.round(safe / STEP);
          if (t.hole[i] || t.hole[i + 1]) {
            const off = Math.abs(d) - h, road = t.y[k]! + t.bank[k]! * d;
            return off <= 0 ? road : road + (Math.min(gridHeight(t, x, z), road) - road) * clamp(off / SHOULDER, 0, 1) * 0.4;
          }
          return heightAt(t, row.s, d, x, z);
        };
        const surface = t.surface[Math.min(t.n - 1, Math.round(row.s / STEP))]!, layer = surface === 'sal' ? LAYER.nieve : surface === 'metal' ? LAYER.oxido : surface === 'agua' || surface === 'pasto' ? LAYER.barro : LAYER[surface];
        const col = mood.road[surface] ?? mood.dust, rough = surface === 'hielo' ? 0.16 : surface === 'metal' ? 0.45 : surface === 'asfalto' ? 0.62 : 0.86, metal = surface === 'metal' ? 0.6 : 0;
        across.forEach((d, k) => {
          const y = at(d) - row.sink, e = 0.4, sl = clamp((at(d + e) - at(d - e)) / (2 * e), -1.5, 1.5);
          const j = clamp(Math.round(row.s / STEP), 1, t.n - 2), up = clamp((t.y[j + 1]! - t.y[j - 1]!) / (2 * STEP), -0.35, 0.35);
          const nx = -(up * sin + sl * cos), nz = -(up * cos - sl * sin), l = Math.hypot(nx, 1, nz);
          const x = x0 + cos * d, z = z0 - sin * d;
          extra[(r * n + k) * 2] = d / h; extra[(r * n + k) * 2 + 1] = row.s;
          p.put(x, y, z, nx / l, 1 / l, nz / l, row.sink ? mood.land.steep : col, row.sink ? 0.4 : 1, rough, metal, 0, row.sink ? LAYER[mood.land.steepLayer] : layer);
          cx += x; cy += y; cz += z;
        });
        const link = r > 0 && !(row.skip && row.sink === 5);
        if (link) for (let k = 0; k < n - 1; k++) { const a = (r - 1) * n + k, b = r * n + k; index.push(a, b, a + 1, a + 1, b, b + 1); }
      });
      const c = part.length * n;
      this.road.push({ mesh: this.keep(upload(gl, { verts: p.buf, index: new Uint32Array(index), count: index.length, radius: 0 }, extra)), x: cx / c, y: cy / c, z: cz / c, r: 50 });
    }
    if (t.map.limit < 13) this.buildRails();
  }

  /** Barrera continua al borde, donde el mapa está encerrado (ciudad y refinería). */
  private buildRails(): void {
    const { gl, track: t } = this, city = t.map.id === 'ciudad', L = t.map.limit + 0.15, PER = 24;
    const profile: [number, number][] = [[0, 0], [0.12, 0.35], [0.28, 0.95], [0.55, 0.95], [0.7, 0]];
    for (let from = 0; from < t.n - 1; from += PER) for (const side of [1, -1]) {
      const s = new Shape(), rings: V3[][] = [], glow: V3[][] = [];
      for (let i = from; i <= Math.min(t.n - 1, from + PER); i++) {
        const cos = Math.cos(t.h[i]!), sin = Math.sin(t.h[i]!), y = t.hole[i] ? t.base[i]! - 0.4 : gridHeight(t, t.x[i]! + cos * side * L, t.z[i]! - sin * side * L) - 0.15;
        const at = (o: number, up: number): V3 => [t.x[i]! + cos * side * (L + o), y + up, t.z[i]! - sin * side * (L + o)];
        rings.push(profile.map(([o, up]) => at(o, up)));
        glow.push([at(0.2, 0.8), at(0.2, 0.9)]);
      }
      s.use({ color: city ? [0.16, 0.16, 0.2] : [0.3, 0.28, 0.25], rough: 0.7, layer: 'concreto' }).loft(rings);
      s.use({ color: city ? (side > 0 ? [0.1, 0.65, 1] : [1, 0.08, 0.38]) : [1, 0.42, 0.06], glow: city ? 0.36 : 0.1, layer: 'brillo' }).loft(glow);
      const mid = rings[rings.length >> 1]![0]!;
      this.rails.push({ mesh: this.keep(upload(gl, s.done(30))), x: mid[0], y: mid[1], z: mid[2], r: 30 });
    }
  }

  /** Quita de su sitio lo que ya se partió (lo dibuja stage.ts mientras cae) y devuelve lo de carreras anteriores. */
  sync(broken: Set<Prop>): void {
    if (this.gone.size === broken.size && [...this.gone].every((p) => broken.has(p))) return;
    const { gl } = this, size = new Float32Array(1);
    for (const p of new Set([...this.gone, ...broken])) {
      const at = this.spot.get(p);
      if (!at) continue;
      size[0] = broken.has(p) ? 0 : p.size;
      gl.bindBuffer(gl.ARRAY_BUFFER, at.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, at.byte + 12, size);
      at.data[at.byte / 4 + 3] = size[0]!;
    }
    this.gone = new Set(broken);
  }
  private buildProps(): void {
    const { gl, track: t, mood } = this;
    // De algunas cosas hay varios modelos: cada una siempre escoge el mismo.
    const forms = new Map<string, { kind: PropKind; form: number; list: typeof t.props }>();
    for (const p of t.props) { const form = formOf(p), id = `${p.kind} ${form}`, l = forms.get(id); if (l) l.list.push(p); else forms.set(id, { kind: p.kind, form, list: [p] }); }
    for (const { kind, form, list } of forms.values()) {
      const data = new Float32Array(list.length * 8), buckets: Bucket[] = [], nearData = propModel(kind, false, mood, false, form), farData = propModel(kind, true, mood, false, form);
      list.forEach((p, i) => data.set([p.x, p.y, p.z, p.size, Math.cos(p.rot), Math.sin(p.rot), p.tint, (p.tint * 7.31) % 1], i * 8));
      // En una pista se agrupan por tramo; en el mundo abierto, por cuadro.
      const plot = (p: Prop): number => Math.floor(p.x / PLOT) * 1000 + Math.floor(p.z / PLOT), together = t.world ? (a: Prop, b: Prop): boolean => plot(a) === plot(b) : (a: Prop, b: Prop): boolean => b.s - a.s < 40;
      let from = 0;
      while (from < list.length) {
        let to = from;
        while (to < list.length && together(list[from]!, list[to]!)) to++;
        let x = 0, y = 0, z = 0, r = 0;
        const n = to - from;
        for (let i = from; i < to; i++) { x += list[i]!.x / n; y += list[i]!.y / n; z += list[i]!.z / n; }
        for (let i = from; i < to; i++) { const p = list[i]!; r = Math.max(r, Math.hypot(p.x - x, p.y - y, p.z - z) + nearData.radius * p.size); }
        buckets.push({ from, count: n, x, y, z, r });
        from = to;
      }
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const make = (d: MeshData): Mesh => {
        const m = this.keep(upload(gl, d));
        gl.bindVertexArray(m.vao);
        for (const a of [4, 5]) { gl.enableVertexAttribArray(a); gl.vertexAttribDivisor(a, 1); }
        gl.bindVertexArray(null);
        return m;
      };
      const near = make(nearData), far = make(farData), pick = kind !== 'edificio' && !HOMES.has(kind) && nearData.count > HEAVY ? { data, buffer: gl.createBuffer(), out: new Float32Array(data.length) } : undefined;
      if (pick) { gl.bindBuffer(gl.ARRAY_BUFFER, pick.buffer); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); this.trash.push(() => gl.deleteBuffer(pick.buffer)); }
      this.groups.push({ near, far, vaoNear: near.vao, vaoFar: far.vao, buffer, buckets, tall: nearData.radius, windows: kind === 'edificio', home: HOMES.has(kind), pick });
      this.trash.push(() => gl.deleteBuffer(buffer));
      list.forEach((p, i) => this.spot.set(p, { buffer, byte: i * 32, data }));
    }
  }

  drawLand(planes: Float32Array, eye: V3, far: number, coarse = 0): void {
    const { gl } = this;
    for (const c of this.tiles) {
      const d = Math.hypot(c.x - eye[0], c.z - eye[2]) - 90;
      if (d > far || !sees(planes, c.x, c.y, c.z, c.r)) continue;
      const lod = this.lods[Math.min(2, (d < 60 ? 0 : d < 200 ? 1 : 2) + coarse)]!;
      gl.bindVertexArray(c.vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lod.id);
      gl.drawElements(gl.TRIANGLES, lod.count, gl.UNSIGNED_SHORT, 0);
    }
  }
  drawPieces(list: Piece[], planes: Float32Array, eye: V3, far: number): void {
    const { gl } = this;
    for (const p of list) {
      if (Math.hypot(p.x - eye[0], p.z - eye[2]) - p.r > far || !sees(planes, p.x, p.y, p.z, p.r)) continue;
      gl.bindVertexArray(p.mesh.vao);
      gl.drawElements(gl.TRIANGLES, p.mesh.count, gl.UNSIGNED_INT, 0);
    }
  }
  /** Los edificios van aparte: su dibujo cuesta más, así que primero lo cercano y sin las caras de atrás. */
  drawBuildings(planes: Float32Array, eye: V3, far: number, swap: number): void {
    const { gl, queue } = this;
    queue.length = 0;
    for (const g of this.groups) if (g.windows) for (const b of g.buckets) {
      const d = Math.hypot(b.x - eye[0], b.z - eye[2]) - b.r;
      if (d <= far && sees(planes, b.x, b.y, b.z, b.r)) queue.push({ g, b, d });
    }
    queue.sort((a, b) => a.d - b.d);
    gl.enable(gl.CULL_FACE);
    for (const { g, b, d } of queue) this.drawBucket(g, b, d < swap * 0.6 ? g.near : g.far);
    gl.disable(gl.CULL_FACE);
  }
  /** Las casas, de cerca a lejos, para no calcular cuartos que otra casa tapa. */
  drawHomes(planes: Float32Array, eye: V3, far: number, swap: number, p: Program): void {
    const { queue } = this, reach = this.ground && swap > 0 ? Math.max(far, 1400) : far;
    if (this.ground) p.f('uReach', reach * 0.8, reach);
    queue.length = 0;
    for (const g of this.groups) if (g.home) for (const b of g.buckets) {
      const d = Math.hypot(b.x - eye[0], b.z - eye[2]) - b.r;
      if (d <= reach && sees(planes, b.x, b.y, b.z, b.r)) queue.push({ g, b, d });
    }
    queue.sort((a, b) => a.d - b.d);
    for (const { g, b, d } of queue) this.drawBucket(g, b, d < swap ? g.near : g.far);
  }
  private drawBucket(g: Group, b: Bucket, m: Mesh): void { this.drawMany(g.buffer, m, b.from, b.count); }
  private drawMany(buffer: WebGLBuffer, m: Mesh, from: number, count: number): void {
    const { gl } = this;
    if (!count) return;
    gl.bindVertexArray(m.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, from * 32);
    gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, from * 32 + 16);
    gl.drawElementsInstanced(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0, count);
  }
  drawProps(planes: Float32Array, eye: V3, far: number, swap: number, p: Program): void {
    for (const g of this.groups) {
      if (g.windows || g.home) continue;
      // Lo bajito se deja de dibujar antes. En campo abierto se ve de más lejos y se encoge en vez de desaparecer.
      const reach = this.ground ? Math.min(far * 1.3, 90 + g.tall * 75) : Math.min(far, 60 + g.tall * 42);
      if (this.ground) p.f('uReach', reach * 0.75, reach);
      // Árbol por árbol: los de cerca se juntan al principio de `out` y los demás, al final.
      const k = g.pick, edge = swap * 0.5;
      let low = 0, high = k ? k.out.length : 0;
      for (const b of g.buckets) {
        const d = Math.hypot(b.x - eye[0], b.z - eye[2]) - b.r;
        if (d > reach || !sees(planes, b.x, b.y, b.z, b.r)) continue;
        if (!k || d >= edge) { this.drawBucket(g, b, !k && d < swap ? g.near : g.far); continue; }
        for (let i = b.from * 8, end = i + b.count * 8; i < end; i += 8) {
          if (Math.hypot(k.data[i]! - eye[0], k.data[i + 2]! - eye[2]) < edge) { k.out.set(k.data.subarray(i, i + 8), low); low += 8; } else k.out.set(k.data.subarray(i, i + 8), (high -= 8));
        }
      }
      if (!k || (!low && high === k.out.length)) continue;
      const { gl } = this;
      gl.bindBuffer(gl.ARRAY_BUFFER, k.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, k.out, gl.DYNAMIC_DRAW);
      this.drawMany(k.buffer, g.near, 0, low / 8);
      this.drawMany(k.buffer, g.far, high / 8, (k.out.length - high) / 8);
    }
  }
}
