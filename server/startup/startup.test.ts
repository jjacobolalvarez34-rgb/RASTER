import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { applyStartupRequest, DEFAULT_STARTUP, StartupStore } from './startup.ts';

const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join('.tmp', 'arranque-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('Arranque en el computador (D-081)', () => {
  it('de fábrica no abre solo ni entra al Modo Fiesta', () => {
    expect(new StartupStore(null).view()).toEqual({ atLogin: false, fiesta: false });
  });

  it('solo acepta booleanos conocidos', () => {
    expect(applyStartupRequest(DEFAULT_STARTUP, { atLogin: true })).toEqual({ atLogin: true, fiesta: false });
    expect(applyStartupRequest(DEFAULT_STARTUP, { fiesta: 'si' })).toBeNull();
    expect(applyStartupRequest(DEFAULT_STARTUP, { otra: true })).toBeNull();
    expect(applyStartupRequest(DEFAULT_STARTUP, null)).toBeNull();
  });

  it('se guarda y se lee al volver a abrir; un archivo dañado vuelve a fábrica', () => {
    const dir = tmp();
    const a = new StartupStore(dir);
    expect(a.set({ atLogin: true, fiesta: true })).toEqual({ atLogin: true, fiesta: true });
    expect(new StartupStore(dir).view()).toEqual({ atLogin: true, fiesta: true });
    writeFileSync(join(dir, 'arranque.json'), '{roto');
    expect(new StartupStore(dir).view()).toEqual(DEFAULT_STARTUP);
  });
});
