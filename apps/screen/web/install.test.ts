import { beforeAll, describe, expect, it, vi } from 'vitest';

let mod: typeof import('./install.ts');
beforeAll(async () => {
  vi.stubGlobal('addEventListener', () => {});
  mod = await import('./install.ts');
});
describe('instalar la versión web', () => {
  it('reconoce el aparato, también el iPad que dice ser un Mac', () => {
    expect(mod.phoneOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe('iphone');
    expect(mod.phoneOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('iphone');
    expect(mod.phoneOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe('otro');
    expect(mod.phoneOf('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5)).toBe('android');
  });
  it('los pasos a mano son los de cada celular', () => {
    expect(mod.stepsOf('iphone').join(' ')).toMatch(/Safari.*Agregar a inicio/);
    expect(mod.stepsOf('android').join(' ')).toMatch(/Chrome.*Instalar app/);
  });
});
