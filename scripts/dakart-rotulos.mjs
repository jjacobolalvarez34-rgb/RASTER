// Dibuja los rótulos de los videos de DAKART (fondo transparente) con las letras y los colores del juego.
// Uso: node scripts/dakart-rotulos.mjs lista.json CARPETA
//   lista: [{ "sale": "ula.png", "ancho": 1920, "alto": 1080, "html": "...", "css": "...", "fondo": "#1a1210" }] · {{LOGO}} en el html pone el logo de DAKART
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const [lista, dir] = process.argv.slice(2), raiz = path.resolve(import.meta.dirname, '..'), b64 = (f) => fs.readFileSync(path.join(raiz, f)).toString('base64');
const letra = (n, w, f) => `@font-face{font-family:'${n}';font-weight:${w};src:url(data:font/woff2;base64,${b64(`docs/marca/fuentes/${f}-normal.woff2`)})}`;
const BASE = letra('Unbounded', 700, 'unbounded-latin-700') + letra('IBM Plex Mono', 500, 'ibm-plex-mono-latin-500') + letra('IBM Plex Mono', 700, 'ibm-plex-mono-latin-700')
  + `*{box-sizing:border-box;margin:0}body{--arena:#f3ead9;--arcilla:#e4572e;--sol:#f5a623;--noche:#1a1210;color:var(--arena);font:500 3vh/1.3 'IBM Plex Mono';width:100vw;height:100vh;position:relative;overflow:hidden}`;
const logo = fs.readFileSync(path.join(raiz, 'docs/marca/dakart/dakart-sobre-oscuro.svg'), 'utf8').replace(/<\?xml[^>]*>/, '');
const b = await chromium.launch(), p = await b.newPage(); fs.mkdirSync(dir, { recursive: true });
for (const r of JSON.parse(fs.readFileSync(lista, 'utf8'))) {
  await p.setViewportSize({ width: r.ancho, height: r.alto });
  await p.setContent(`<style>${BASE}body{background:${r.fondo ?? 'transparent'}}${r.css ?? ''}</style>${r.html.replaceAll('{{LOGO}}', logo)}`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(dir, r.sale), omitBackground: !r.fondo });
}
await b.close();
