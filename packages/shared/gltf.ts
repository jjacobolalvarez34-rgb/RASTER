// Lector mínimo de modelos glTF 2.0 (Blender y casi cualquier programa 3D los exportan), sin
// librerías: Etapa 8, "importar desde las herramientas de los diseñadores" para el Objeto 3D de la
// Etapa 7. Solo saca la forma (posiciones y triángulos, con las transformaciones de los nodos);
// materiales, texturas y animaciones no hacen falta para mapear. Acepta .glb (binario) y .gltf con
// los datos dentro (data: URI); un .gltf con un .bin aparte se rechaza con un aviso.

import type { Vec2, Vec3 } from './projector3d.ts';

export interface Mesh3D {
  /** x, y, z seguidos (unidades del archivo: en glTF, metros). */
  positions: Float32Array;
  /** Tres índices por triángulo. */
  indices: Uint32Array;
}

export type GltfResult = { ok: true; mesh: Mesh3D } | { ok: false; reason: string };

/** Más que esto no hace falta para alinear un objeto y pesa en un PC sin gráfica. */
export const MAX_TRIANGLES = 200_000;

type Json = Record<string, unknown>;
const COMPONENTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

// El paquete compartido no supone navegador ni Node: UTF-8 y base64 a mano.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64ToBytes(s: string): Uint8Array {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0, acc = 0, o = 0;
  for (const ch of clean) {
    acc = (acc << 6) | B64.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (acc >> bits) & 255;
    }
  }
  return out.subarray(0, o);
}

export function utf8Decode(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; ) {
    const c = b[i++]!;
    let cp = c;
    if (c >= 0xf0) cp = ((c & 7) << 18) | ((b[i++]! & 63) << 12) | ((b[i++]! & 63) << 6) | (b[i++]! & 63);
    else if (c >= 0xe0) cp = ((c & 15) << 12) | ((b[i++]! & 63) << 6) | (b[i++]! & 63);
    else if (c >= 0xc0) cp = ((c & 31) << 6) | (b[i++]! & 63);
    s += String.fromCodePoint(cp);
  }
  return s;
}

function decodeDataUri(uri: string): Uint8Array | null {
  const m = /^data:[^;,]*(;base64)?,(.*)$/s.exec(uri);
  if (!m || !m[1]) return null; // los buffers de glTF siempre van en base64
  return base64ToBytes(m[2]!);
}

/** Separa un .glb en su JSON y su bloque binario. */
function splitGlb(buf: ArrayBuffer): { json: Json; bin: Uint8Array | null } | string {
  const dv = new DataView(buf);
  if (buf.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67) return 'No es un archivo .glb';
  if (dv.getUint32(4, true) !== 2) return 'Solo glTF 2.0';
  let off = 12, json: Json | null = null, bin: Uint8Array | null = null;
  while (off + 8 <= buf.byteLength) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    const chunk = new Uint8Array(buf, off + 8, Math.min(len, buf.byteLength - off - 8));
    if (type === 0x4e4f534a) json = JSON.parse(utf8Decode(chunk)) as Json;
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  return json ? { json, bin } : 'El .glb no trae su descripción';
}

type Mat4 = number[];
const IDENTITY: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/** Matrices de glTF: por columnas. */
function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!;
  return o;
}
function nodeMatrix(n: Json): Mat4 {
  if (Array.isArray(n.matrix) && n.matrix.length === 16) return (n.matrix as number[]).map(Number);
  const [tx, ty, tz] = (Array.isArray(n.translation) ? n.translation : [0, 0, 0]) as number[];
  const [qx, qy, qz, qw] = (Array.isArray(n.rotation) ? n.rotation : [0, 0, 0, 1]) as number[];
  const [sx, sy, sz] = (Array.isArray(n.scale) ? n.scale : [1, 1, 1]) as number[];
  const x = qx!, y = qy!, z = qz!, w = qw!;
  return [
    (1 - 2 * (y * y + z * z)) * sx!, 2 * (x * y + z * w) * sx!, 2 * (x * z - y * w) * sx!, 0,
    2 * (x * y - z * w) * sy!, (1 - 2 * (x * x + z * z)) * sy!, 2 * (y * z + x * w) * sy!, 0,
    2 * (x * z + y * w) * sz!, 2 * (y * z - x * w) * sz!, (1 - 2 * (x * x + y * y)) * sz!, 0,
    tx!, ty!, tz!, 1,
  ];
}

/**
 * Lee un modelo glTF 2.0: `.glb` (ArrayBuffer) o `.gltf` (texto JSON o ArrayBuffer con el JSON).
 * Junta todas las mallas de la escena con sus transformaciones.
 */
export function parseGltf(data: ArrayBuffer | string): GltfResult {
  let json: Json, bin: Uint8Array | null = null;
  try {
    if (typeof data !== 'string' && new DataView(data).byteLength >= 4 && new DataView(data).getUint32(0, true) === 0x46546c67) {
      const g = splitGlb(data);
      if (typeof g === 'string') return { ok: false, reason: g };
      ({ json, bin } = g);
    } else json = JSON.parse(typeof data === 'string' ? data : utf8Decode(new Uint8Array(data))) as Json;
  } catch {
    return { ok: false, reason: 'No se pudo leer el archivo: ¿es un .glb o .gltf?' };
  }
  const asset = json.asset as Json | undefined;
  if (!asset || !String(asset.version ?? '').startsWith('2')) return { ok: false, reason: 'Solo glTF 2.0 (en Blender: Exportar → glTF 2.0)' };
  const buffers = ((json.buffers as Json[] | undefined) ?? []).map((b, i) => {
    if (typeof b.uri === 'string') return decodeDataUri(b.uri);
    return i === 0 ? bin : null;
  });
  if (buffers.some((b) => !b)) return { ok: false, reason: 'El modelo usa un archivo .bin aparte: expórtalo como .glb (un solo archivo)' };
  const views = (json.bufferViews as Json[] | undefined) ?? [];
  const accessors = (json.accessors as Json[] | undefined) ?? [];

  const read = (ai: number): { data: number[]; n: number; size: number } | null => {
    const a = accessors[ai];
    if (!a || typeof a.bufferView !== 'number') return null;
    const v = views[a.bufferView];
    const buf = v ? buffers[Number(v.buffer ?? 0)] : null;
    if (!v || !buf) return null;
    const size = COMPONENTS[String(a.type)] ?? 1, n = Number(a.count) || 0;
    const ct = Number(a.componentType);
    const bytes = ct === 5126 || ct === 5125 ? 4 : ct === 5123 || ct === 5122 ? 2 : 1;
    const stride = Number(v.byteStride) || size * bytes;
    const base = buf.byteOffset + Number(v.byteOffset ?? 0) + Number(a.byteOffset ?? 0);
    if (base - buf.byteOffset + stride * (n - 1) + size * bytes > buf.byteLength) return null;
    const dv = new DataView(buf.buffer);
    const out = new Array<number>(n * size);
    for (let i = 0; i < n; i++)
      for (let c = 0; c < size; c++) {
        const p = base + i * stride + c * bytes;
        out[i * size + c] =
          ct === 5126 ? dv.getFloat32(p, true) : ct === 5125 ? dv.getUint32(p, true) : ct === 5123 ? dv.getUint16(p, true) : ct === 5122 ? dv.getInt16(p, true) : ct === 5121 ? dv.getUint8(p) : dv.getInt8(p);
      }
    return { data: out, n, size };
  };

  const meshes = (json.meshes as Json[] | undefined) ?? [];
  const nodes = (json.nodes as Json[] | undefined) ?? [];
  const pos: number[] = [], idx: number[] = [];
  let tooBig = false;
  const addMesh = (mi: number, M: Mat4) => {
    for (const prim of ((meshes[mi]?.primitives as Json[] | undefined) ?? [])) {
      const mode = prim.mode === undefined ? 4 : Number(prim.mode);
      if (mode !== 4) continue; // solo triángulos (líneas y puntos no tienen superficie)
      const attrs = prim.attributes as Json | undefined;
      const p = attrs && typeof attrs.POSITION === 'number' ? read(attrs.POSITION) : null;
      if (!p || p.size !== 3) continue;
      const first = pos.length / 3;
      for (let i = 0; i < p.n; i++) {
        const x = p.data[i * 3]!, y = p.data[i * 3 + 1]!, z = p.data[i * 3 + 2]!;
        pos.push(M[0]! * x + M[4]! * y + M[8]! * z + M[12]!, M[1]! * x + M[5]! * y + M[9]! * z + M[13]!, M[2]! * x + M[6]! * y + M[10]! * z + M[14]!);
      }
      const ix = typeof prim.indices === 'number' ? read(prim.indices) : null;
      const list = ix ? ix.data : Array.from({ length: p.n }, (_, i) => i);
      if ((idx.length + list.length) / 3 > MAX_TRIANGLES) {
        tooBig = true;
        return;
      }
      for (let i = 0; i + 2 < list.length; i += 3) idx.push(first + list[i]!, first + list[i + 1]!, first + list[i + 2]!);
    }
  };
  const walk = (ni: number, parent: Mat4, depth: number) => {
    const n = nodes[ni];
    if (!n || depth > 64 || tooBig) return;
    const M = mul(parent, nodeMatrix(n));
    if (typeof n.mesh === 'number') addMesh(n.mesh, M);
    for (const c of ((n.children as number[] | undefined) ?? [])) walk(c, M, depth + 1);
  };
  const scenes = (json.scenes as Json[] | undefined) ?? [];
  const scene = scenes[Number(json.scene ?? 0)];
  if (scene && Array.isArray(scene.nodes)) for (const ni of scene.nodes as number[]) walk(ni, IDENTITY, 0);
  else meshes.forEach((_, mi) => addMesh(mi, IDENTITY));
  if (tooBig) return { ok: false, reason: `El modelo tiene demasiados triángulos (más de ${MAX_TRIANGLES / 1000} mil): simplifícalo antes (en Blender: Decimar)` };
  if (!idx.length) return { ok: false, reason: 'El modelo no tiene superficies (triángulos)' };
  if (pos.some((v) => !Number.isFinite(v))) return { ok: false, reason: 'El modelo tiene números inválidos' };
  return { ok: true, mesh: { positions: Float32Array.from(pos), indices: Uint32Array.from(idx) } };
}

/**
 * Lleva el modelo al sistema de la caja del Objeto 3D (cm; x a la derecha, y arriba, el frente
 * en z = 0 y el fondo hacia z negativo), así las 8 marcas son las esquinas de su caja envolvente.
 * `cmPerUnit`: 100 si el archivo está en metros (lo normal en glTF).
 */
export function modelToBox(mesh: Mesh3D, cmPerUnit = 100): { w: number; h: number; d: number; vertices: Vec3[] } {
  const p = mesh.positions;
  let x0 = Infinity, y0 = Infinity, z1 = -Infinity, x1 = -Infinity, y1 = -Infinity, z0 = Infinity;
  for (let i = 0; i < p.length; i += 3) {
    x0 = Math.min(x0, p[i]!);
    x1 = Math.max(x1, p[i]!);
    y0 = Math.min(y0, p[i + 1]!);
    y1 = Math.max(y1, p[i + 1]!);
    z0 = Math.min(z0, p[i + 2]!);
    z1 = Math.max(z1, p[i + 2]!);
  }
  const vertices: Vec3[] = [];
  for (let i = 0; i < p.length; i += 3) vertices.push({ x: (p[i]! - x0) * cmPerUnit, y: (p[i + 1]! - y0) * cmPerUnit, z: (p[i + 2]! - z1) * cmPerUnit });
  const r = (v: number) => Math.round(v * cmPerUnit * 10) / 10;
  return { w: r(x1 - x0), h: r(y1 - y0), d: r(z1 - z0), vertices };
}

/**
 * Aristas que dibujan la forma (bordes y quiebres de más de `angle` grados), no todas las de la
 * malla: así el alambre se lee y no pesa. Une los vértices repetidos (las mallas los duplican en
 * cada costura). Como mucho `max` aristas.
 */
export function featureEdges(vertices: readonly Vec3[], indices: Uint32Array, angle = 35, max = 4000): [number, number][] {
  // Unir vértices en el mismo lugar.
  const key = (v: Vec3) => `${Math.round(v.x * 100)},${Math.round(v.y * 100)},${Math.round(v.z * 100)}`;
  const canon = new Map<string, number>();
  const id = vertices.map((v, i) => {
    const k = key(v);
    const c = canon.get(k);
    if (c !== undefined) return c;
    canon.set(k, i);
    return i;
  });
  const normal = (a: Vec3, b: Vec3, c: Vec3): Vec3 => {
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    const n = { x: uy * vz - uz * vy, y: uz * vx - ux * vz, z: ux * vy - uy * vx };
    const l = Math.hypot(n.x, n.y, n.z) || 1;
    return { x: n.x / l, y: n.y / l, z: n.z / l };
  };
  const edges = new Map<string, { a: number; b: number; normals: Vec3[] }>();
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const tri = [id[indices[t]!]!, id[indices[t + 1]!]!, id[indices[t + 2]!]!];
    if (tri[0] === tri[1] || tri[1] === tri[2] || tri[0] === tri[2]) continue;
    const n = normal(vertices[tri[0]!]!, vertices[tri[1]!]!, vertices[tri[2]!]!);
    for (let e = 0; e < 3; e++) {
      const a = Math.min(tri[e]!, tri[(e + 1) % 3]!), b = Math.max(tri[e]!, tri[(e + 1) % 3]!);
      const k = `${a}-${b}`;
      const got = edges.get(k);
      if (got) got.normals.push(n);
      else edges.set(k, { a, b, normals: [n] });
    }
  }
  const cos = Math.cos((angle * Math.PI) / 180);
  const out: [number, number][] = [];
  for (const e of edges.values()) {
    const [n1, n2] = e.normals;
    const sharp = e.normals.length !== 2 || n1!.x * n2!.x + n1!.y * n2!.y + n1!.z * n2!.z < cos;
    if (sharp) out.push([e.a, e.b]);
    if (out.length >= max) break;
  }
  return out;
}

/** Proyecta las aristas con la matriz del proyector, para dibujarlas (0–1). Las que caen detrás, fuera. */
export function projectEdges(P: readonly number[], vertices: readonly Vec3[], edges: readonly [number, number][]): [Vec2, Vec2][] {
  const pr = (v: Vec3): Vec2 | null => {
    const w = P[8]! * v.x + P[9]! * v.y + P[10]! * v.z + P[11]!;
    if (w <= 1e-9) return null;
    return { x: (P[0]! * v.x + P[1]! * v.y + P[2]! * v.z + P[3]!) / w, y: (P[4]! * v.x + P[5]! * v.y + P[6]! * v.z + P[7]!) / w };
  };
  const out: [Vec2, Vec2][] = [];
  for (const [a, b] of edges) {
    const p = pr(vertices[a]!), q = pr(vertices[b]!);
    if (p && q) out.push([p, q]);
  }
  return out;
}
