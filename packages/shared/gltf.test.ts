import { describe, expect, it } from 'vitest';
import { base64ToBytes, featureEdges, MAX_TRIANGLES, modelToBox, parseGltf, projectEdges, utf8Decode } from './gltf.ts';
import { cameraAt } from './projector3d.ts';

/** Un cubo de 1 m (como lo exporta Blender: 24 vértices, 4 por cara, y 12 triángulos). */
function cubeData(): { pos: number[]; idx: number[] } {
  const faces = [
    [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  ];
  const pos: number[] = [], idx: number[] = [];
  faces.forEach((f, i) => {
    for (const v of f) pos.push(v[0]! - 0.5, v[1]!, v[2]! - 0.5);
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  return { pos, idx };
}

function cubeJson(byteLength: number, nVerts: number, nIdx: number, extra: Record<string, unknown> = {}) {
  return {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, ...extra }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: nVerts * 12 },
      { buffer: 0, byteOffset: nVerts * 12, byteLength: nIdx * 2 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: nVerts, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: nIdx, type: 'SCALAR' },
    ],
  };
}

function binOf(pos: number[], idx: number[]): Uint8Array {
  const len = pos.length * 4 + idx.length * 2;
  const out = new Uint8Array(Math.ceil(len / 4) * 4);
  const dv = new DataView(out.buffer);
  pos.forEach((v, i) => dv.setFloat32(i * 4, v, true));
  idx.forEach((v, i) => dv.setUint16(pos.length * 4 + i * 2, v, true));
  return out;
}

/** Arma un .glb con la cabecera, el JSON y el binario, como lo escribe un exportador. */
function makeGlb(json: unknown, bin: Uint8Array): ArrayBuffer {
  // JSON en ASCII: los acentos van como \u00e1, que también es JSON válido.
  let text = JSON.stringify(json).replace(/[\u0080-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  while (text.length % 4) text += ' ';
  const j = Uint8Array.from(text, (c) => c.charCodeAt(0));
  const total = 12 + 8 + j.length + 8 + bin.length;
  const buf = new ArrayBuffer(total);
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  dv.setUint32(0, 0x46546c67, true);
  dv.setUint32(4, 2, true);
  dv.setUint32(8, total, true);
  dv.setUint32(12, j.length, true);
  dv.setUint32(16, 0x4e4f534a, true);
  u8.set(j, 20);
  dv.setUint32(20 + j.length, bin.length, true);
  dv.setUint32(24 + j.length, 0x004e4942, true);
  u8.set(bin, 28 + j.length);
  return buf;
}

function toBase64(b: Uint8Array): string {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let s = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i]! << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += A[(n >> 18) & 63]! + A[(n >> 12) & 63]! + (i + 1 < b.length ? A[(n >> 6) & 63]! : '=') + (i + 2 < b.length ? A[n & 63]! : '=');
  }
  return s;
}

describe('glTF (Etapa 8: modelos de Blender para el Objeto 3D)', () => {
  it('lee un .glb: 24 vértices y 12 triángulos', () => {
    const { pos, idx } = cubeData();
    const bin = binOf(pos, idx);
    const r = parseGltf(makeGlb(cubeJson(bin.length, 24, 36), bin));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.mesh.positions.length).toBe(72);
    expect(r.mesh.indices.length).toBe(36);
  });

  it('lee un .gltf con los datos dentro (data: URI) y aplica la escala y el giro del nodo', () => {
    const { pos, idx } = cubeData();
    const bin = binOf(pos, idx);
    const json = cubeJson(bin.length, 24, 36, { scale: [2, 1, 0.5], translation: [10, 0, 0] });
    (json.buffers[0] as Record<string, unknown>).uri = 'data:application/octet-stream;base64,' + toBase64(bin);
    const r = parseGltf(JSON.stringify(json));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const box = modelToBox(r.mesh);
    expect(box.w).toBeCloseTo(200);
    expect(box.h).toBeCloseTo(100);
    expect(box.d).toBeCloseTo(50);
    // Un cuarto de vuelta en y cambia ancho por fondo.
    const turned = cubeJson(bin.length, 24, 36, { scale: [2, 1, 0.5], rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2] });
    (turned.buffers[0] as Record<string, unknown>).uri = (json.buffers[0] as Record<string, unknown>).uri;
    const t = parseGltf(JSON.stringify(turned));
    if (!t.ok) throw new Error(t.reason);
    const tb = modelToBox(t.mesh);
    expect(tb.w).toBeCloseTo(50);
    expect(tb.d).toBeCloseTo(200);
  });

  it('lleva el modelo a la caja: frente en z = 0, piso en y = 0, todo en cm', () => {
    const { pos, idx } = cubeData();
    const bin = binOf(pos, idx);
    const r = parseGltf(makeGlb(cubeJson(bin.length, 24, 36), bin));
    if (!r.ok) throw new Error(r.reason);
    const { w, h, d, vertices } = modelToBox(r.mesh);
    expect([w, h, d]).toEqual([100, 100, 100]);
    expect(Math.max(...vertices.map((v) => v.z))).toBeCloseTo(0);
    expect(Math.min(...vertices.map((v) => v.z))).toBeCloseTo(-100);
    expect(Math.min(...vertices.map((v) => v.y))).toBeCloseTo(0);
    expect(Math.min(...vertices.map((v) => v.x))).toBeCloseTo(0);
  });

  it('el alambre de un cubo son sus 12 aristas, no las diagonales de los triángulos', () => {
    const { pos, idx } = cubeData();
    const bin = binOf(pos, idx);
    const r = parseGltf(makeGlb(cubeJson(bin.length, 24, 36), bin));
    if (!r.ok) throw new Error(r.reason);
    const { vertices } = modelToBox(r.mesh);
    expect(featureEdges(vertices, r.mesh.indices)).toHaveLength(12);
  });

  it('proyecta el alambre con la matriz del proyector y quita lo que queda detrás', () => {
    const { pos, idx } = cubeData();
    const bin = binOf(pos, idx);
    const r = parseGltf(makeGlb(cubeJson(bin.length, 24, 36), bin));
    if (!r.ok) throw new Error(r.reason);
    const { vertices } = modelToBox(r.mesh);
    const edges = featureEdges(vertices, r.mesh.indices);
    const P = cameraAt({ x: 150, y: 170, z: 420 }, { x: 50, y: 50, z: -50 });
    const lines = projectEdges(P, vertices, edges);
    expect(lines).toHaveLength(12);
    for (const [a, b] of lines) for (const p of [a, b]) expect(p.x > -1 && p.x < 2 && p.y > -1 && p.y < 2).toBe(true);
    // El proyector mirando para otro lado: nada que dibujar.
    expect(projectEdges(cameraAt({ x: 50, y: 50, z: -500 }, { x: 50, y: 50, z: -1000 }), vertices, edges)).toHaveLength(0);
  });

  it('decodifica base64 y UTF-8 sin depender del navegador', () => {
    expect(Array.from(base64ToBytes('AAEC/w=='))).toEqual([0, 1, 2, 255]);
    expect(Array.from(base64ToBytes(toBase64(Uint8Array.from([7, 8, 9, 10, 11]))))).toEqual([7, 8, 9, 10, 11]);
    expect(utf8Decode(Uint8Array.from([0x43, 0x61, 0xc3, 0xb1, 0x61, 0x20, 0xe2, 0x82, 0xac]))).toBe('Caña €');
  });

  it('rechaza con un aviso claro lo que no sirve', () => {
    expect(parseGltf('esto no es json')).toMatchObject({ ok: false });
    expect(parseGltf(JSON.stringify({ asset: { version: '1.0' } }))).toMatchObject({ ok: false, reason: expect.stringContaining('2.0') });
    const { pos, idx } = cubeData();
    const bin = binOf(pos, idx);
    const apart = cubeJson(bin.length, 24, 36);
    (apart.buffers[0] as Record<string, unknown>).uri = 'cubo.bin';
    expect(parseGltf(JSON.stringify(apart))).toMatchObject({ ok: false, reason: expect.stringContaining('.glb') });
    // Un accesor que se sale del bloque binario no rompe nada.
    const bad = cubeJson(bin.length, 24, 36);
    bad.accessors[0]!.count = 99999;
    expect(parseGltf(makeGlb(bad, bin))).toMatchObject({ ok: false });
    // Sin triángulos.
    const empty = { asset: { version: '2.0' }, meshes: [] };
    expect(parseGltf(JSON.stringify(empty))).toMatchObject({ ok: false });
    expect(MAX_TRIANGLES).toBeGreaterThan(1000);
  });
});
