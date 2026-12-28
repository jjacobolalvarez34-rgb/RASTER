import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadGuests, parseGuest } from './catalog.ts';

const ok = {
  name: 'Pulso',
  author: 'Un amigo',
  players: 1,
  buttons: [
    { action: 'a', code: 'Space', key: ' ', label: 'Saltar' },
    { action: 'right', code: 'KeyX', key: 'x', label: 'Impulso' },
  ],
};

describe('juegos invitados', () => {
  it('lee un raster.json válido con valores por defecto', () => {
    expect(parseGuest('pulso', ok)).toEqual({ id: 'pulso', entry: 'index.html', ...ok });
  });

  it('explica qué está mal', () => {
    expect(parseGuest('Pulso!', ok)).toMatch(/minúsculas/);
    expect(parseGuest('pulso', { ...ok, name: '' })).toMatch(/name/);
    expect(parseGuest('pulso', { ...ok, entry: '../../server/index.html' })).toMatch(/entry/);
    expect(parseGuest('pulso', { ...ok, buttons: [] })).toMatch(/buttons/);
    expect(parseGuest('pulso', { ...ok, buttons: [{ action: 'volar', code: 'Space', key: ' ' }] })).toMatch(/action/);
    expect(parseGuest('pulso', { ...ok, buttons: [ok.buttons[0], ok.buttons[0]] })).toMatch(/repetida/);
  });

  it('controles: una línea para el menú de pausa, recortada y opcional', () => {
    expect(parseGuest('pulso', { ...ok, controls: '  Mando: A salta  ' })).toMatchObject({ controls: 'Mando: A salta' });
    expect(parseGuest('pulso', { ...ok, controls: 'x'.repeat(300) })).toMatchObject({ controls: 'x'.repeat(200) });
    expect(parseGuest('pulso', { ...ok, controls: 7 })).not.toHaveProperty('controls');
  });

  it('controles táctiles propios: solo si dice true', () => {
    expect(parseGuest('pulso', { ...ok, touch: true })).toMatchObject({ touch: true });
    expect(parseGuest('pulso', { ...ok, touch: 'sí' })).not.toHaveProperty('touch');
  });

  it('mando completo: mapa de teclas por botón o eventos de mando', () => {
    expect(parseGuest('pulso', { ...ok, pad: { a: 'Space', rt: 'Space', lb: 'KeyR', start: 'KeyP' } })).toMatchObject({ pad: { a: 'Space', rt: 'Space', lb: 'KeyR', start: 'KeyP' } });
    expect(parseGuest('pulso', { ...ok, padEvents: true })).toMatchObject({ padEvents: true });
    expect(parseGuest('pulso', { ...ok, pad: { select: 'Escape' } })).toMatch(/no existe/);
    expect(parseGuest('pulso', { ...ok, pad: { a: 'tecla rara' } })).toMatch(/código de tecla/);
  });

  it('carga la carpeta, avisa los rotos y los que no tienen su .html', () => {
    const dir = mkdtempSync(join('.tmp', 'invitados-'));
    const put = (id: string, json: string, html = true) => {
      mkdirSync(join(dir, id));
      writeFileSync(join(dir, id, 'raster.json'), json);
      if (html) writeFileSync(join(dir, id, 'index.html'), '<!doctype html>');
    };
    put('pulso', JSON.stringify(ok));
    put('roto', '{ esto no es json');
    put('sin-html', JSON.stringify(ok), false);
    const warnings: string[] = [];
    const games = loadGuests(dir, (m) => warnings.push(m));
    expect(games.map((g) => g.id)).toEqual(['pulso']);
    expect(warnings).toHaveLength(2);
  });

  it('un juego "soloPruebas" (la demo Salto) no sale en el catálogo, salvo en las pruebas', () => {
    const dir = mkdtempSync(join('.tmp', 'invitados-'));
    for (const [id, extra] of [['pulso', {}], ['demo-salto', { soloPruebas: true }]] as const) {
      mkdirSync(join(dir, id));
      writeFileSync(join(dir, id, 'raster.json'), JSON.stringify({ ...ok, ...extra }));
      writeFileSync(join(dir, id, 'index.html'), '<!doctype html>');
    }
    expect(loadGuests(dir, () => {}).map((g) => g.id)).toEqual(['pulso']);
    expect(loadGuests(dir, () => {}, [], { tests: true }).map((g) => g.id).sort()).toEqual(['demo-salto', 'pulso']);
    rmSync(dir, { recursive: true, force: true });
  });
});
