import { describe, expect, it } from 'vitest';
import { decodePack, encodePack, packFileName, PACK_MAX_BYTES, utf8Encode, type Pack } from './pack.ts';
import { utf8Decode } from './gltf.ts';

const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const pack: Pack = {
  kind: 'arte',
  name: 'Logo del bar · Ñandú',
  author: 'Ana',
  created: '2026-12-14T10:00:00.000Z',
  data: { name: 'Logo', texto: '¡HOY 2×1!', effect: 'pulso' },
  files: [png, Uint8Array.from([9, 9])],
};

describe('archivo .raster', () => {
  it('ida y vuelta: manifiesto, datos y archivos', () => {
    const back = decodePack(encodePack(pack));
    expect(typeof back).toBe('object');
    const p = back as Pack;
    expect(p.kind).toBe('arte');
    expect(p.name).toBe('Logo del bar · Ñandú');
    expect(p.author).toBe('Ana');
    expect(p.created).toBe(pack.created);
    expect(p.data).toEqual(pack.data);
    expect(p.files.map((f) => [...f])).toEqual([[...png], [9, 9]]);
  });

  it('UTF-8 propio igual al del sistema (acentos, eñes, emojis de nombres ajenos)', () => {
    // El paquete compartido no trae TextEncoder: se compara con bytes conocidos.
    expect([...utf8Encode('Ñ')]).toEqual([0xc3, 0x91]);
    expect([...utf8Encode('日')]).toEqual([0xe6, 0x97, 0xa5]);
    expect([...utf8Encode('😀')]).toEqual([0xf0, 0x9f, 0x98, 0x80]);
    for (const s of ['hola', 'Ñandú ¡ya!', '日本', 'a😀b']) expect(utf8Decode(utf8Encode(s))).toBe(s);
  });

  it('rechaza lo que no es de RASTER, lo cortado y lo de una versión nueva', () => {
    expect(decodePack(new Uint8Array([1, 2, 3]))).toMatch(/no es de RASTER/);
    expect(decodePack(png)).toMatch(/no es de RASTER/);
    const ok = encodePack(pack);
    expect(decodePack(ok.slice(0, ok.length - 1))).toMatch(/incompleto/);
    const extra = new Uint8Array(ok.length + 1);
    extra.set(ok);
    expect(decodePack(extra)).toMatch(/no es de RASTER/);
    const newer = ok.slice();
    newer[8] = 9;
    expect(decodePack(newer)).toMatch(/versión más nueva/);
  });

  it('rechaza un manifiesto que no cuadra (tipo desconocido, largos falsos, JSON roto)', () => {
    const forge = (manifest: string, tail: number[] = []) => {
      const m = utf8Encode(manifest);
      const b = new Uint8Array(13 + m.length + tail.length);
      b.set([0x52, 0x41, 0x53, 0x54, 0x45, 0x52, 0x50, 0x4b, 1, m.length & 255, (m.length >> 8) & 255, 0, 0]);
      b.set(m, 13);
      b.set(tail, 13 + m.length);
      return b;
    };
    expect(decodePack(forge('{"formato":"raster","tipo":"virus","archivos":[]}'))).toMatch(/no es de RASTER/);
    expect(decodePack(forge('{"formato":"raster","tipo":"arte","archivos":[-1]}'))).toMatch(/no es de RASTER/);
    expect(decodePack(forge('{"formato":"raster","tipo":"arte","archivos":[1.5]}'))).toMatch(/no es de RASTER/);
    expect(decodePack(forge('{"formato":"raster","tipo":"arte","archivos":[0,0,0,0,0]}'))).toMatch(/no es de RASTER/);
    expect(decodePack(forge('{roto'))).toMatch(/no es de RASTER/);
    const p = decodePack(forge('{"formato":"raster","tipo":"lugar","nombre":"  Bar\\u0000X  ","archivos":[2]}', [7, 7]));
    expect(p).toMatchObject({ kind: 'lugar', name: 'Bar X', author: '', created: '' });
  });

  it('no pasa de 45 MB', () => {
    const big = new Uint8Array(PACK_MAX_BYTES + 1);
    big.set(encodePack(pack));
    expect(decodePack(big)).toMatch(/45 MB/);
  });

  it('nombre de archivo seguro para Windows', () => {
    expect(packFileName('Logo: "bar"/2026?')).toBe('Logo bar2026.raster');
    expect(packFileName('   ')).toBe('raster.raster');
  });
});
