import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveStatic } from './static.ts';

const root = mkdtempSync(join('.tmp', 'public-'));
for (const [file, body] of <[string, string][]>[
  ['screen/index.html', 'pantalla'],
  ['screen/assets/main-abc.js', 'js'],
  ['screen/invitados/demo/index.html', 'demo'],
  ['c/index.html', 'control'],
  ['c/operador/index.html', 'panel'],
]) {
  mkdirSync(join(root, file, '..'), { recursive: true });
  writeFileSync(join(root, file), body);
}
const mounts = [
  { prefix: '/', dir: join(root, 'screen') },
  { prefix: '/c/', dir: join(root, 'c') },
];
const rel = (f: string | null) => (f ? f.slice(root.length + 1).replace(/\\/g, '/') : null);

describe('archivos públicos (un solo puerto)', () => {
  it('la pantalla en /, el control en /c/ y el panel en /c/operador/', () => {
    expect(rel(resolveStatic(mounts, '/'))).toBe('screen/index.html');
    expect(rel(resolveStatic(mounts, '/assets/main-abc.js'))).toBe('screen/assets/main-abc.js');
    expect(rel(resolveStatic(mounts, '/c/?sala=K7Q2'))).toBe('c/index.html');
    expect(rel(resolveStatic(mounts, '/c/operador/?key=ABC'))).toBe('c/operador/index.html');
    expect(rel(resolveStatic(mounts, '/invitados/demo/'))).toBe('screen/invitados/demo/index.html');
  });

  it('no deja salir de la carpeta ni inventa archivos', () => {
    expect(resolveStatic(mounts, '/../../package.json')).toBeNull();
    expect(resolveStatic(mounts, '/c/../../.raster/operator-key')).toBeNull();
    expect(resolveStatic(mounts, '/%2e%2e/%2e%2e/package.json')).toBeNull();
    expect(resolveStatic(mounts, '/no-existe.js')).toBeNull();
  });
});
