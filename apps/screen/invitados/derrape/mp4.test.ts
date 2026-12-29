import { describe, expect, it } from 'vitest';
import { mp4, type Piece } from './mp4.ts';

/** Un pedazo que se reconoce: su número, repetido, y de un largo distinto. */
const piece = (n: number, tag: number, key = false): Piece => ({ data: new Uint8Array(5 + (n % 7)).fill((n * 3 + tag) & 255), key });
interface Found { name: string; at: number; end: number }
function boxes(d: DataView, from: number, to: number): Found[] {
  const out: Found[] = [];
  for (let at = from; at < to;) { const size = d.getUint32(at); out.push({ name: String.fromCharCode(...[4, 5, 6, 7].map((k) => d.getUint8(at + k))), at: at + 8, end: at + size }); at += size; }
  return out;
}
const into = (d: DataView, b: Found, ...path: string[]): Found => path.reduce((q, name) => boxes(d, q.at, q.end).find((x) => x.name === name)!, b);
/** Lee la pista como lo haría un reproductor: por las tablas, nunca por el orden en que se escribió. */
function read(d: DataView, trak: Found): Uint8Array[] {
  const st = into(d, trak, 'mdia', 'minf', 'stbl'), sz = into(d, st, 'stsz').at, sc = into(d, st, 'stsc').at, co = into(d, st, 'stco').at, out: Uint8Array[] = [];
  const runs = Array.from({ length: d.getUint32(sc + 4) }, (_, n) => [d.getUint32(sc + 8 + n * 12), d.getUint32(sc + 12 + n * 12)] as const);
  for (let c = 0, n = 0; c < d.getUint32(co + 4); c++) {
    let at = d.getUint32(co + 8 + c * 4);
    const count = runs.filter((r) => r[0] <= c + 1).at(-1)![1];
    for (let k = 0; k < count; k++, n++) { const size = d.getUint32(sz + 12 + n * 4); out.push(new Uint8Array(d.buffer, at, size)); at += size; }
  }
  return out;
}

describe('El archivo del video', () => {
  it('cada cuadro y cada paquete de sonido quedan donde dice el índice, y el índice va primero', async () => {
    const pics = Array.from({ length: 77 }, (_, n) => piece(n, 1, n % 30 === 0)), snd = Array.from({ length: 121 }, (_, n) => piece(n, 100));
    const blob = mp4({ kind: 'avc1', width: 1080, height: 1920, fps: 30, setup: new Uint8Array([1, 2, 3]), pieces: pics }, { kind: 'mp4a', rate: 48000, span: 1024, setup: new Uint8Array([17, 144]), pieces: snd });
    const d = new DataView(await blob.arrayBuffer()), top = boxes(d, 0, d.byteLength);
    expect(top.map((b) => b.name)).toEqual(['ftyp', 'moov', 'mdat']);
    const traks = boxes(d, top[1]!.at, top[1]!.end).filter((b) => b.name === 'trak');
    expect(read(d, traks[0]!)).toEqual(pics.map((p) => p.data));
    expect(read(d, traks[1]!)).toEqual(snd.map((p) => p.data));
    const ss = into(d, traks[0]!, 'mdia', 'minf', 'stbl', 'stss').at;
    expect([0, 1, 2].map((n) => d.getUint32(ss + 8 + n * 4))).toEqual([1, 31, 61]);
  });
  it('sin sonido queda una sola pista', async () => {
    const d = new DataView(await mp4({ kind: 'vp09', width: 1920, height: 1080, fps: 30, setup: new Uint8Array(), pieces: [piece(0, 1, true), piece(1, 1)] }, null).arrayBuffer());
    const moov = boxes(d, 0, d.byteLength)[1]!;
    expect(boxes(d, moov.at, moov.end).map((b) => b.name)).toEqual(['mvhd', 'trak']);
  });
});
