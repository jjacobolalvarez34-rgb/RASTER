// Cartelas del tráiler (node scripts/trailer/cards.mjs): PNG 1920×1080 en .tmp/trailer/cards/.
// Marca de docs/marca/tokens.css: negro, Unbounded e IBM Plex Mono, rojo, verde y azul. Las fuentes
// salen de la pantalla compilada (pnpm build) y van dentro de la página, así no se pide nada a la red.
import { chromium } from '@playwright/test';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';

const ASSETS = 'dist/raster/public/screen/assets/';
const font = (re) => {
  const f = readdirSync(ASSETS).find((x) => re.test(x));
  if (!f) throw new Error(`Falta la fuente ${re} (corre pnpm build)`);
  return `data:font/woff2;base64,${readFileSync(ASSETS + f).toString('base64')}`;
};
const UNB = font(/^unbounded-latin-900-normal-.*\.woff2$/);
const MONO = font(/^ibm-plex-mono-latin-400-normal-.*\.woff2$/);

export const CARDS = [
  { id: 'juegos', kicker: 'RASTER', title: 'Juegos en la pared', line: 'El celular es el control. Sin descargar nada.' },
  { id: 'slater', kicker: 'Juego', title: 'SLATER.IO', line: '1 a 6 jugadores. Tu estela es tu muro.' },
  { id: 'stick', kicker: 'Juego', title: 'STICKBRAWL', line: '1 a 4 jugadores. Pelea de stickmans contra sombras.' },
  { id: 'tanks', kicker: 'Juego', title: 'TANKS TANKS', line: '1 a 4 jugadores. Disparos en arco que rompen el terreno.' },
  { id: 'risco', kicker: 'Juego', title: 'RISCO', line: 'Plataformas de precisión. Cuatro biomas, un mundo abierto.' },
  { id: 'tarjeta', kicker: 'Tu tarjeta', title: 'Entra con tu cara', line: 'Avatar, marco y entrada: la pared te anuncia.' },
  { id: 'arte', kicker: 'Estudio', title: 'Tu arte en la pared', line: 'Plantillas para tu bar. Se mueven con la música.' },
  { id: 'fin', kicker: 'Mamut Herd', title: 'RASTER', line: 'Todo es pantalla. Escanea y juega.' },
];

const html = (c) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: U; src: url(${UNB}); font-weight: 900; }
@font-face { font-family: M; src: url(${MONO}); }
html, body { margin: 0; width: 1920px; height: 1080px; background: #000000; overflow: hidden; }
body {
  display: grid; place-content: center; justify-items: center; gap: 28px;
  background-image: radial-gradient(circle, rgba(242,242,242,0.07) 1.6px, transparent 2px);
  background-size: 12px 12px;
  color: #F2F2F2; text-align: center;
}
.k { font: 400 30px M; letter-spacing: 0.32em; text-transform: uppercase; color: #5C8BFF; }
.t { font: 900 ${c.title.length > 14 ? 120 : 150}px/1 U; letter-spacing: -0.01em; text-shadow: -4px 0 #FF2D55, 4px 0 #2E6BFF; }
.l { font: 400 34px M; color: #9A9A9A; }
.bars { display: flex; gap: 14px; margin-top: 10px; }
.bars i { width: 90px; height: 8px; display: block; }
</style></head><body>
<div class="k">${c.kicker}</div><div class="t">${c.title}</div><div class="l">${c.line}</div>
<div class="bars"><i style="background:#FF2D55"></i><i style="background:#00FF85"></i><i style="background:#2E6BFF"></i></div>
</body></html>`;

mkdirSync('.tmp/trailer/cards', { recursive: true });
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
for (const c of CARDS) {
  await p.setContent(html(c));
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `.tmp/trailer/cards/${c.id}.png` });
}
await b.close();
console.log(CARDS.length, 'cartelas');
