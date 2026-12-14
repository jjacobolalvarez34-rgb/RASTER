import { describe, expect, it } from 'vitest';
import { SCAN_OUT_H, SCAN_OUT_W } from '@raster/shared';
import { cleanWebcamScan } from './webcam.ts';

describe('escaneo con webcam (Etapa 9): lo que manda la pantalla', () => {
  const size = SCAN_OUT_W * SCAN_OUT_H * 4;

  it('deja pasar la foto enderezada del tamaño justo (ArrayBuffer o Buffer de Node)', () => {
    expect(cleanWebcamScan({ ok: true, pixels: new ArrayBuffer(size) })).toMatchObject({ ok: true });
    const buf = Buffer.alloc(size + 16).subarray(8, 8 + size);
    buf[0] = 7;
    const r = cleanWebcamScan({ ok: true, pixels: buf });
    expect(r?.ok).toBe(true);
    if (r?.ok) {
      expect(r.pixels.byteLength).toBe(size);
      expect(new Uint8Array(r.pixels)[0]).toBe(7);
    }
  });

  it('rechaza tamaños distintos y cosas raras', () => {
    expect(cleanWebcamScan({ ok: true, pixels: new ArrayBuffer(size - 4) })).toBeNull();
    expect(cleanWebcamScan({ ok: true, pixels: 'hola' })).toBeNull();
    expect(cleanWebcamScan({ ok: true })).toBeNull();
    expect(cleanWebcamScan(null)).toBeNull();
    expect(cleanWebcamScan('ok')).toBeNull();
    expect(cleanWebcamScan({ ok: false, reason: 5 })).toBeNull();
  });

  it('corta el motivo a 200 letras', () => {
    const r = cleanWebcamScan({ ok: false, reason: 'x'.repeat(500) });
    expect(r).toEqual({ ok: false, reason: 'x'.repeat(200) });
    expect(cleanWebcamScan({ ok: false, reason: '' })).toEqual({ ok: false, reason: 'La webcam no funcionó' });
  });
});
