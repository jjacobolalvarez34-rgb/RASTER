import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { factsFor, GAMES, pageAt, PUBLIC, robots, shareImage, sitemap } from './games.ts';

const at = (p: string): string => fileURLToPath(new URL(p, import.meta.url));
const SITE = 'https://ejemplo.test';

describe('páginas de DAKART y APAGÓN', () => {
  it.each(GAMES.map((g) => [g.name, g] as const))('%s: textos que caben en Google, imágenes que existen', (_n, g) => {
    expect(g.title.length).toBeLessThanOrEqual(65);
    expect(g.description.length).toBeGreaterThan(110);
    expect(g.description.length).toBeLessThanOrEqual(165);
    const html = pageAt(`/${g.id}/index.html`)!;
    expect(html.match(/<h1/g)).toHaveLength(1);
    for (const [, file] of html.matchAll(/src="(\/juegos\/[^"]+)"/g)) expect(existsSync(at(`./public${file!}`)), file).toBe(true);
    expect(existsSync(at(`./public/${shareImage(`/${g.id}/`)}`))).toBe(true);
    expect(existsSync(at(`./${g.id}/index.html`))).toBe(true);
    expect(factsFor(`/${g.id}/`, SITE)).toMatchObject({ name: g.name, url: `${SITE}/${g.id}/` });
  });

  it('nada ata a DAKART con el rally de verdad', () => {
    for (const g of GAMES) expect(pageAt(`/${g.id}/`)).not.toMatch(/\bdakar\b/i);
  });

  it('las demás páginas quedan como están', () => {
    for (const p of ['/', '/index.html', '/pulso/index.html', '/juegos/']) expect(pageAt(p)).toBeNull();
  });

  it('el mapa lleva las páginas públicas y ninguna de adentro', () => {
    for (const p of PUBLIC) expect(sitemap(SITE)).toContain(`<loc>${SITE}${p}</loc>`);
    expect(PUBLIC.join()).not.toMatch(/revisar|avisos|mio|mi-espacio/);
    expect(robots(SITE)).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    expect(robots('')).not.toContain('Sitemap');
  });

  it('el archivo con el que Google verifica la web sigue ahí, sin cambios', () => {
    expect(readFileSync(at('./public/googled9e2fa9c1738cda7.html'), 'utf8')).toBe('google-site-verification: googled9e2fa9c1738cda7.html');
  });
});
