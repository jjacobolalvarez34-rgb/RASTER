import { mkdtempSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyVisualRequest, artScheduleAction, artText, cleanArt, countdownText, DEFAULT_VISUAL, isMoving, isVideo, MAX_ASSET_BYTES, MAX_VIDEO_BYTES, newArt, sniffImage } from '@raster/shared';
import { VisualControl } from '../visual/visual.ts';
import { byteRange, StudioStore } from './studio.ts';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const JPG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]);
const GIF = new TextEncoder().encode('GIF89a......');
const WEBP = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ');
const MP4 = Uint8Array.from([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]); // ....ftypisom
const WEBM = Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]);
/** Un archivo de `n` bytes que empieza como `head`. */
const sized = (head: Uint8Array, n: number) => {
  const b = new Uint8Array(n);
  b.set(head);
  return b;
};
const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

describe('Estudio (Etapa 8, D-049): imágenes', () => {
  it('reconoce la imagen por sus bytes, no por el nombre; SVG y HTML no entran', () => {
    expect(sniffImage(PNG)).toBe('image/png');
    expect(sniffImage(JPG)).toBe('image/jpeg');
    expect(sniffImage(GIF)).toBe('image/gif');
    expect(sniffImage(WEBP)).toBe('image/webp');
    expect(sniffImage(SVG)).toBeNull();
    expect(sniffImage(new TextEncoder().encode('<html>'))).toBeNull();
    expect(sniffImage(new Uint8Array())).toBeNull();
  });

  it('guarda, sirve y borra imágenes; rechaza lo que no es imagen o pesa demasiado', () => {
    const s = new StudioStore(null);
    expect(s.addAsset('logo.svg', SVG)).toMatch(/PNG, JPG, GIF o WebP/);
    expect(s.addAsset('vacio', new Uint8Array())).toMatch(/vacío/);
    expect(s.addAsset('grande', sized(PNG, MAX_ASSET_BYTES + 1))).toMatch(/3 MB/);
    const a = s.addAsset('  Logo del bar\u0007 ', PNG);
    if (typeof a === 'string') throw new Error(a);
    expect(a).toMatchObject({ name: 'Logo del bar', mime: 'image/png', bytes: PNG.length });
    expect(a.id).toMatch(/^[a-z0-9]{8}$/);
    expect(s.readAsset(a.id)?.mime).toBe('image/png');
    expect(s.readAsset('../../etc')).toBeNull();
    expect(s.deleteAsset(a.id)).toBe(true);
    expect(s.readAsset(a.id)).toBeNull();
  });

  it('en disco: el archivo lo nombra el servidor y todo sobrevive a reinicios', () => {
    const dir = mkdtempSync(join('.tmp', 'estudio-'));
    const s = new StudioStore(dir);
    const a = s.addAsset('../../malo.html', PNG);
    if (typeof a === 'string') throw new Error(a);
    expect(readdirSync(join(dir, 'estudio')).sort()).toEqual(['estudio.json', `${a.id}.png`].sort());
    expect(s.saveArt(newArt('arte01', a.id, 'Viernes'))).toBe(true);
    const again = new StudioStore(dir);
    expect(again.get().assets.map((x) => x.id)).toEqual([a.id]);
    expect(again.get().arts.map((x) => x.name)).toEqual(['Viernes']);
    expect(again.readAsset(a.id)?.data.length).toBe(PNG.length);
  });
});

describe('Estudio: videos y GIF animados', () => {
  it('reconoce MP4 y WebM por sus bytes; GIF y video se mueven, PNG no', () => {
    expect(sniffImage(MP4)).toBe('video/mp4');
    expect(sniffImage(WEBM)).toBe('video/webm');
    expect(isVideo('video/webm')).toBe(true);
    expect(isVideo('image/gif')).toBe(false);
    expect(isMoving('image/gif')).toBe(true);
    expect(isMoving('video/mp4')).toBe(true);
    expect(isMoving('image/png')).toBe(false);
  });

  it('un video puede pesar hasta 40 MB; una imagen sigue en 3 MB', () => {
    const s = new StudioStore(null);
    const v = s.addAsset('loop', sized(MP4, MAX_ASSET_BYTES + 1));
    if (typeof v === 'string') throw new Error(v);
    expect(v).toMatchObject({ mime: 'video/mp4' });
    expect(s.addAsset('largo', sized(WEBM, MAX_VIDEO_BYTES + 1))).toMatch(/40 MB/);
    expect(s.addAsset('afiche', sized(GIF, MAX_ASSET_BYTES + 1))).toMatch(/3 MB/);
    // Un arte puede usar un video igual que una imagen.
    expect(s.saveArt(newArt('arte1', v.id))).toBe(true);
  });

  it('acepta animaciones Lottie (JSON) mirando su contenido; un JSON cualquiera no', () => {
    const s = new StudioStore(null);
    const lottie = new TextEncoder().encode(JSON.stringify({ v: '5.7.0', w: 400, h: 200, fr: 30, ip: 0, op: 60, layers: [] }));
    const a = s.addAsset('logo animado', lottie);
    if (typeof a === 'string') throw new Error(a);
    expect(a).toMatchObject({ mime: 'application/json' });
    expect(isMoving(a.mime)).toBe(true);
    expect(s.readAsset(a.id)?.mime).toBe('application/json');
    expect(s.addAsset('datos', new TextEncoder().encode('{"usuario":"x"}'))).toMatch(/Lottie/);
    expect(s.addAsset('grande', sized(new TextEncoder().encode('{"w":1,'), MAX_ASSET_BYTES + 1))).toMatch(/3 MB/);
  });

  it('sirve el video por partes (Range), como lo pide el navegador', () => {
    expect(byteRange(undefined, 100)).toBeNull();
    expect(byteRange('bytes=0-', 100)).toEqual({ start: 0, end: 99 });
    expect(byteRange('bytes=10-19', 100)).toEqual({ start: 10, end: 19 });
    expect(byteRange('bytes=-30', 100)).toEqual({ start: 70, end: 99 });
    expect(byteRange('bytes=50-500', 100)).toEqual({ start: 50, end: 99 });
    expect(byteRange('bytes=200-', 100)).toBe('fuera');
    expect(byteRange('bytes=0-1,5-6', 100)).toBeNull(); // varias partes: va el archivo entero
    expect(byteRange('cosas', 100)).toBeNull();
  });
});

describe('Estudio: artes', () => {
  it('valida el arte: efecto, color, fondo, tamaño e intensidad', () => {
    const ok = newArt('arte01', 'imagen1');
    expect(cleanArt(ok)).toEqual(ok);
    expect(cleanArt({ ...ok, effect: 'fuego' })).toBeNull();
    expect(cleanArt({ ...ok, color: '#ff0000' })).toBeNull();
    expect(cleanArt({ ...ok, fondo: 'video' })).toBeNull();
    expect(cleanArt({ ...ok, size: 5 })).toBeNull();
    expect(cleanArt({ ...ok, intensity: 101 })).toBeNull();
    expect(cleanArt({ ...ok, id: '../x' })).toBeNull();
    expect(cleanArt({ ...ok, name: '' })?.name).toBe('Mi arte');
    expect(cleanArt({ ...ok, size: 40.4 })?.size).toBe(40);
  });

  it('un arte necesita su imagen; borrar la imagen borra sus artes', () => {
    const s = new StudioStore(null);
    expect(s.saveArt(newArt('arte01', 'noexiste'))).toBe(false);
    const a = s.addAsset('Logo', JPG);
    if (typeof a === 'string') throw new Error(a);
    expect(s.saveArt(newArt('arte01', a.id))).toBe(true);
    expect(s.saveArt({ ...newArt('arte01', a.id), effect: 'glitch' })).toBe(true); // cambia, no duplica
    expect(s.get().arts).toHaveLength(1);
    expect(s.get().arts[0]!.effect).toBe('glitch');
    expect(s.deleteAsset(a.id)).toBe(true);
    expect(s.get().arts).toEqual([]);
  });

  it('las visuales muestran un arte en vez de la escena; elegir escena lo saca', () => {
    const on = applyVisualRequest(DEFAULT_VISUAL, { on: true, art: 'arte01' })!;
    expect(on.art).toBe('arte01');
    expect(applyVisualRequest(on, { scene: 'marea' })!.art).toBeNull();
    expect(applyVisualRequest(on, { art: 'Arte 1' })).toBeNull();
    expect(applyVisualRequest(on, { art: null })!.art).toBeNull();
  });
});

describe('Estudio: carteles sin imagen', () => {
  it('un arte puede ser solo texto; sin imagen ni texto no sirve', () => {
    const s = new StudioStore(null);
    expect(s.saveArt(newArt('cartel1', null, 'Cartel', '2x1 hasta las 12'))).toBe(true);
    expect(s.saveArt(newArt('cartel2', null, 'Vacío', '   '))).toBe(false);
    expect(cleanArt({ ...newArt('cartel3', null), texto: 'x'.repeat(80) })!.texto).toHaveLength(48);
    expect(cleanArt({ ...newArt('cartel4', null), texto: 'hola\nmundo' })!.texto).toBe('hola mundo');
  });
});

describe('Estudio: horario por arte', () => {
  const logo = { ...newArt('logo1', 'img1'), desde: '23:00', hasta: '01:00' };
  const promo = { ...newArt('promo1', null, 'Promo', '2x1'), desde: '20:00', hasta: null };

  it('valida las horas', () => {
    expect(cleanArt({ ...logo })!.desde).toBe('23:00');
    expect(cleanArt({ ...logo, desde: '' })!.desde).toBeNull();
    expect(cleanArt({ ...logo, hasta: '25:00' })).toBeNull();
    expect(cleanArt({ ...logo, desde: 'tarde' })).toBeNull();
  });

  it('al pasar por la hora sale el arte; a su hora de fin vuelven las escenas; lo demás no hace nada', () => {
    const arts = [logo, promo];
    expect(artScheduleAction(arts, 22 * 60 + 59, 23 * 60, null)).toEqual({ on: true, art: 'logo1' });
    expect(artScheduleAction(arts, 19 * 60 + 59, 20 * 60, 'logo1')).toEqual({ on: true, art: 'promo1' });
    // Cruza la medianoche hasta la 01:00.
    expect(artScheduleAction(arts, 59, 60, 'logo1')).toEqual({ art: null });
    // A la 01:00 no se saca un arte que no es el de ese horario.
    expect(artScheduleAction(arts, 59, 60, 'promo1')).toBeNull();
    expect(artScheduleAction(arts, 21 * 60, 21 * 60 + 1, null)).toBeNull();
  });

  it('el reloj de las visuales lo aplica', () => {
    const v = new VisualControl(null);
    const at = (h: number, m: number) => new Date(2026, 11, 6, h, m, 0);
    v.tick(at(22, 59), [logo]);
    expect(v.tick(at(23, 0), [logo])).toBe(true);
    expect(v.view()).toMatchObject({ on: true, art: 'logo1' });
    v.tick(at(0, 59), [logo]);
    v.tick(at(1, 0), [logo]);
    expect(v.view().art).toBeNull();
  });
});

describe('Estudio: cuenta regresiva', () => {
  const at = (h: number, m: number, s = 0) => new Date(2026, 11, 31, h, m, s);
  it('cuenta hasta la hora, cruza la medianoche y dice ¡YA! un rato al llegar', () => {
    expect(countdownText('00:00', at(23, 47, 26))).toBe('12:34');
    expect(countdownText('23:00', at(21, 0, 0))).toBe('2:00:00');
    expect(countdownText('00:00', at(0, 0, 0))).toBe('¡YA!');
    expect(countdownText('00:00', at(0, 9, 0))).toBe('¡YA!');
    expect(countdownText('00:00', at(0, 11, 0))).toBe('23:49:00');
  });

  it('va en su propio renglón, debajo del texto; un arte puede ser solo la cuenta', () => {
    expect(artText({ texto: 'Año nuevo', cuenta: '00:00' }, at(23, 59, 0))).toBe('Año nuevo\n01:00');
    expect(artText({ texto: 'Hola', cuenta: null }, at(23, 59, 0))).toBe('Hola');
    expect(cleanArt({ ...newArt('cuenta1', null, 'Cuenta'), cuenta: '00:00' })?.cuenta).toBe('00:00');
    expect(cleanArt({ ...newArt('cuenta2', null, 'Nada') })).toBeNull();
  });
});

describe('Estudio: plantillas', () => {
  it('cada plantilla arma un arte que el servidor acepta tal cual, con texto que cabe', async () => {
    const { ART_TEMPLATES, artFromTemplate, ART_TEXT_MAX } = await import('@raster/shared');
    expect(ART_TEMPLATES.length).toBeGreaterThanOrEqual(6);
    expect(new Set(ART_TEMPLATES.map((t) => t.id)).size).toBe(ART_TEMPLATES.length);
    ART_TEMPLATES.forEach((tpl, i) => {
      const art = artFromTemplate(`plant${i}a`, tpl);
      expect([...tpl.art.texto].length).toBeLessThanOrEqual(ART_TEXT_MAX);
      expect(cleanArt(art)).toEqual(art);
      expect(art.name).toBe(tpl.name);
      // Con imagen también sirve.
      expect(cleanArt(artFromTemplate(`plant${i}b`, tpl, 'logo01'))?.asset).toBe('logo01');
    });
  });
});
