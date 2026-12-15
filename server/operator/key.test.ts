import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { newOperatorKey, OperatorKey } from './key.ts';

const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join('.tmp', 'clave-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('Clave del panel del operador', () => {
  it('6 caracteres sin los que se confunden en la pared', () => {
    for (let i = 0; i < 200; i++) expect(newOperatorKey()).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  });

  it('se crea la primera vez, se guarda y se lee al volver a abrir', () => {
    const dir = tmp();
    const a = new OperatorKey(dir);
    expect(readFileSync(join(dir, 'operator-key'), 'utf8')).toBe(a.value);
    expect(new OperatorKey(dir).value).toBe(a.value);
  });

  it('cambiarla deja de aceptar la vieja y la nueva queda guardada', () => {
    const dir = tmp();
    writeFileSync(join(dir, 'operator-key'), 'ABC234');
    const k = new OperatorKey(dir);
    expect(k.matches('abc234 ')).toBe(true);
    const next = k.rotate();
    expect(next).not.toBe('ABC234');
    expect(k.matches('ABC234')).toBe(false);
    expect(k.matches(next)).toBe(true);
    expect(new OperatorKey(dir).value).toBe(next);
    expect(k.matches(123)).toBe(false);
  });

  it('una clave fija (RASTER_OPERATOR_KEY) no se cambia', () => {
    const k = new OperatorKey(tmp(), 'fija22');
    expect(k.value).toBe('FIJA22');
    expect(k.rotate()).toBeNull();
    expect(k.value).toBe('FIJA22');
  });
});
