import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../vite.web.config.ts';

/**
 * La versión web corre el servidor dentro de la página. Lo que abre conexiones de red (`ws`) ahí no existe y deja
 * /jugar/ en negro, así que cada archivo del servidor que lo use necesita su sustituto en `web/shims/`. Ya pasó (Paso 317).
 */
const SERVER = join(import.meta.dirname, '../../../server');
const files = readdirSync(SERVER, { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/'))
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !f.includes('node_modules'));
const alias = (config as { resolve: { alias: { find: RegExp; replacement: string }[] } }).resolve.alias;

describe('versión web: el servidor cabe en el navegador', () => {
  const users = files.filter((f) => /^import (?!type)[^;]* from 'ws'/m.test(readFileSync(join(SERVER, f), 'utf8')));

  it('encuentra las salas de los dos juegos', () => { expect(users.sort()).toEqual(expect.arrayContaining(['apagon/rooms.ts', 'derrape/rooms.ts'])); });

  it.each(users)('%s tiene sustituto, con lo mismo que el servidor le pide', async (file) => {
    const hit = alias.find((a) => a.find.test(`./${file}`));
    expect(hit, 'falta en apps/screen/vite.web.config.ts').toBeDefined();
    const shim = Object.values(await import(/* @vite-ignore */ hit!.replacement) as Record<string, new () => object>)[0]!;
    const proto = Object.getOwnPropertyNames(shim.prototype);
    expect(proto).toEqual(expect.arrayContaining(['attach', 'answer', 'close']));
  });
});
