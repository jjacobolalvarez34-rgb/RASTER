import { describe, expect, it } from 'vitest';
import { decodePack, encodePack, MAX_ARTS, newArt, type Pack } from '@raster/shared';
import { CalibrationStore } from '../calibration/store.ts';
import { artPack, openPack, venuePack } from './pack.ts';
import { StudioStore } from './studio.ts';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const SVG = new TextEncoder().encode('<svg><script>alert(1)</script></svg>');
const stores = () => ({ studio: new StudioStore(null), calibration: new CalibrationStore(null) });

function withArt(s: StudioStore): string {
  const asset = s.addAsset('logo.png', PNG);
  if (typeof asset === 'string') throw new Error(asset);
  const art = { ...newArt('arte1', asset.id, 'Logo del bar', '2X1'), effect: 'glitch' as const, desde: '22:00', hasta: '23:00' };
  expect(s.saveArt(art)).toBe(true);
  return art.id;
}

describe('archivos .raster en el servidor (D-063)', () => {
  it('un arte va y vuelve entre dos RASTER con su imagen; el horario no viaja', () => {
    const a = stores();
    const id = withArt(a.studio);
    const file = artPack(a.studio, id, 'Bar Uno');
    expect(file?.name).toBe('Logo del bar');
    const p = decodePack(file!.bytes) as Pack;
    expect(p).toMatchObject({ kind: 'arte', name: 'Logo del bar', author: 'Bar Uno' });
    expect(p.data).not.toHaveProperty('desde');

    const b = stores();
    const r = openPack(file!.bytes, b);
    expect(r).toMatchObject({ ok: true, kind: 'arte', name: 'Logo del bar', author: 'Bar Uno', changed: 'studio' });
    const st = b.studio.get();
    expect(st.assets).toHaveLength(1);
    expect(st.arts[0]).toMatchObject({ name: 'Logo del bar', texto: '2X1', effect: 'glitch', asset: st.assets[0]!.id, desde: null, hasta: null });
    expect([...b.studio.readAsset(st.assets[0]!.id)!.data]).toEqual([...PNG]);
  });

  it('un cartel (sin imagen) también', () => {
    const a = stores();
    expect(a.studio.saveArt(newArt('cartel1', null, 'Cartel', 'HOY KARAOKE'))).toBe(true);
    const b = stores();
    expect(openPack(artPack(a.studio, 'cartel1')!.bytes, b)).toMatchObject({ ok: true, kind: 'arte' });
    expect(b.studio.get().arts[0]).toMatchObject({ asset: null, texto: 'HOY KARAOKE' });
  });

  it('lo de adentro se revisa: un SVG con código no entra y no deja restos', () => {
    const bad = encodePack({ kind: 'arte', name: 'x', author: '', created: '', data: { ...newArt('zzzz', null, 'x', 'hola') }, files: [SVG] });
    const b = stores();
    expect(openPack(bad, b)).toMatchObject({ ok: false });
    expect(b.studio.get()).toEqual({ assets: [], arts: [] });
    // Un arte con datos inválidos tampoco, y su imagen se borra.
    const broken = encodePack({ kind: 'arte', name: 'x', author: '', created: '', data: { effect: 'virus' }, files: [PNG] });
    expect(openPack(broken, b)).toMatchObject({ ok: false, error: 'El archivo no trae un arte que sirva.' });
    expect(b.studio.get()).toEqual({ assets: [], arts: [] });
  });

  it('con el Estudio lleno avisa', () => {
    const a = stores();
    const file = artPack(a.studio, withArt(a.studio))!.bytes;
    const b = stores();
    for (let i = 0; i < MAX_ARTS; i++) b.studio.saveArt(newArt(`c${String(i).padStart(3, '0')}`, null, 'c', 'c'));
    expect(openPack(file, b)).toMatchObject({ ok: false, error: expect.stringMatching(/Ya hay/) });
  });

  it('un lugar pide confirmar y después reemplaza la calibración', () => {
    const a = stores();
    a.calibration.montaje({ action: 'new', name: 'Fachada' });
    const file = venuePack(a.calibration, 'Ana');
    const b = stores();
    expect(openPack(file.bytes, b)).toMatchObject({ ok: false, confirm: true });
    expect(b.calibration.exportVenue().data.montajes).toHaveLength(1);
    expect(openPack(file.bytes, b, true)).toMatchObject({ ok: true, kind: 'lugar', changed: 'calibration' });
    expect(b.calibration.exportVenue().data.montajes.map((m) => m.name)).toEqual(['Montaje 1', 'Fachada']);
  });

  it('lo que no es de RASTER se rechaza con un motivo claro', () => {
    expect(openPack(PNG, stores())).toMatchObject({ ok: false, error: expect.stringMatching(/no es de RASTER/) });
  });
});
