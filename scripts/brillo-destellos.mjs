// Presupuesto de brillo y revisión de destellos (Parte 2 del plan, calma visual; WCAG 2.3.1).
//
//   node scripts/brillo-destellos.mjs [--segundos 6] [--autoprueba] [--juegos]
//
// Con --juegos mide además una partida de Estela (solo bots) y una de TRAZO (sin jugadores), los
// momentos con choques y golpes, y la portada de PULSO si está bajado. Los bots no son jugadores:
// no se anota nada en la tabla de la noche.
//
// Necesita `pnpm dev` corriendo. Graba unos segundos de cada escena (sala de espera, Catálogo y
// cada escena de RASTER VISUAL) con la grabación de pantalla del navegador, en tamaño chico para no
// cargar el PC, y mide en cada cuadro:
//   - brillo promedio (luminancia relativa, 0 = negro, 1 = blanco) y el pico (percentil 99);
//   - destellos: en una cuadrícula de 3×3 (cada celda es más o menos el área que cuenta la regla),
//     un destello es una subida y una bajada de luminancia de 0,1 o más con la parte oscura bajo 0,8.
// Falla si una escena pasa de su presupuesto de brillo o tiene más de 3 destellos en un segundo.
// Deja RASTER VISUAL como estaba.

import { chromium } from '@playwright/test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(new URL('../apps/controller/package.json', import.meta.url));
const { io } = require('socket.io-client');

const SCREEN = 'http://localhost:5173';
const SERVER = 'http://localhost:3001';
const args = process.argv.slice(2);
const si = args.indexOf('--segundos');
const SECONDS = si >= 0 ? Number(args[si + 1]) : 6;

/** Presupuesto: brillo promedio máximo y pico máximo de cada tipo de escena. */
const BUDGET = {
  sala: { mean: 0.12, peak: 1 },
  catalogo: { mean: 0.15, peak: 1 },
  visual: { mean: 0.1, peak: 0.85 },
  // Los juegos pueden ser más vivos que el fondo, pero sin destellos.
  juego: { mean: 0.15, peak: 1 },
};
const MAX_FLASHES_PER_SECOND = 3;

const key = readFileSync('.raster/operator-key', 'utf8').trim();
const sock = io(SERVER, { transports: ['websocket'] });
let visual = null;
sock.on('visual:state', (v) => (visual = v));
await new Promise((r) => sock.on('connect', r));
await new Promise((r) => sock.emit('operator:hello', { key }, r));
await new Promise((r) => setTimeout(r, 500));
const before = visual ? { on: visual.on, scene: visual.scene, art: visual.art ?? null, rotate: visual.rotate } : null;
const setVisual = async (req) => {
  sock.emit('visual:set', req);
  await new Promise((r) => setTimeout(r, 800));
};

const browser = await chromium.launch();
// Página aparte para analizar los cuadros (decodifica los JPEG con el navegador).
const lab = await (await browser.newContext()).newPage();
await lab.setContent('<canvas id="c" width="96" height="54"></canvas>');

/** Graba la página unos segundos y devuelve los cuadros (JPEG en base64) con su hora. */
async function record(page, seconds) {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', async (f) => {
    frames.push({ t: f.metadata.timestamp, data: f.data });
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: 320, maxHeight: 180, everyNthFrame: 1 });
  await page.waitForTimeout(seconds * 1000);
  await cdp.send('Page.stopScreencast');
  await cdp.detach();
  return frames;
}

/** Brillo y destellos de una grabación. */
async function analyze(frames) {
  return lab.evaluate(async (frames) => {
    const c = document.getElementById('c');
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const lin = (v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const G = 3;
    const series = Array.from({ length: G * G }, () => []);
    const means = [];
    const peaks = [];
    for (const f of frames) {
      const bin = atob(f.data);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
      ctx.drawImage(bmp, 0, 0, c.width, c.height);
      const px = ctx.getImageData(0, 0, c.width, c.height).data;
      const L = [];
      const cell = new Array(G * G).fill(0);
      const count = new Array(G * G).fill(0);
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4;
          const l = 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]);
          L.push(l);
          const k = Math.min(G - 1, Math.floor((y / c.height) * G)) * G + Math.min(G - 1, Math.floor((x / c.width) * G));
          cell[k] += l;
          count[k]++;
        }
      means.push(L.reduce((a, b) => a + b, 0) / L.length);
      L.sort((a, b) => a - b);
      peaks.push(L[Math.floor(L.length * 0.99)]);
      cell.forEach((v, k) => series[k].push({ t: f.t, l: v / count[k] }));
    }
    // Destellos: cambios opuestos de 0,1 o más (parte oscura < 0,8). Dos cambios = un destello.
    let worst = 0;
    for (const s of series) {
      const changes = [];
      let ref = s[0];
      let dir = 0;
      for (const p of s.slice(1)) {
        const d = p.l - ref.l;
        if (Math.abs(d) >= 0.1 && Math.min(p.l, ref.l) < 0.8) {
          const nd = Math.sign(d);
          if (nd !== dir) changes.push(p.t);
          dir = nd;
          ref = p;
        } else if (Math.sign(d) === dir || dir === 0) {
          // Sigue en la misma dirección: el extremo se corre.
          if ((dir > 0 && p.l > ref.l) || (dir < 0 && p.l < ref.l)) ref = p;
        }
      }
      for (let i = 0; i < changes.length; i++) {
        let n = 0;
        while (i + n < changes.length && changes[i + n] - changes[i] < 1) n++;
        worst = Math.max(worst, n / 2);
      }
    }
    const dur = frames.length > 1 ? frames[frames.length - 1].t - frames[0].t : 0;
    return {
      fps: dur > 0 ? (frames.length - 1) / dur : 0,
      mean: means.reduce((a, b) => a + b, 0) / Math.max(1, means.length),
      peak: Math.max(...peaks),
      flashes: worst,
    };
  }, frames);
}

const results = [];
async function measure(name, kind, page) {
  const frames = await record(page, SECONDS);
  const r = await analyze(frames);
  const b = BUDGET[kind];
  const fails = [];
  if (r.mean > b.mean) fails.push(`brillo promedio ${r.mean.toFixed(3)} > ${b.mean}`);
  if (r.peak > b.peak) fails.push(`pico ${r.peak.toFixed(3)} > ${b.peak}`);
  if (r.flashes > MAX_FLASHES_PER_SECOND) fails.push(`${r.flashes} destellos en un segundo`);
  results.push({ name, ...r, fails });
  console.log(
    `${fails.length ? 'FALLA' : 'bien '}  ${name.padEnd(22)} brillo ${r.mean.toFixed(3)}  pico ${r.peak.toFixed(3)}  destellos/s ${r.flashes}  (${r.fps.toFixed(0)} cuadros/s)` +
      (fails.length ? '  ← ' + fails.join('; ') : ''),
  );
}

try {
  if (args.includes('--autoprueba')) {
    // El detector tiene que ver una página que parpadea 5 veces por segundo (y una quieta, no).
    const t = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
    await t.setContent('<body style="margin:0;background:#000"><script>let on=0;setInterval(()=>{on^=1;document.body.style.background=on?"#fff":"#000"},100)</script></body>');
    await measure('autoprueba: parpadeo 5/s', 'visual', t);
    await t.close();
    const q = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
    await q.setContent('<body style="margin:0;background:#111"></body>');
    await measure('autoprueba: quieta', 'visual', q);
    process.exitCode = results[0].flashes > MAX_FLASHES_PER_SECOND && results[1].flashes === 0 ? 0 : 1;
    console.log(process.exitCode ? 'El detector NO funciona.' : 'El detector funciona.');
    results.length = 0;
  }
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  if (before) await setVisual({ on: false });
  await page.goto(`${SCREEN}/?modo=fiesta`);
  await page.waitForTimeout(5000);
  await measure('sala de espera', 'sala', page);
  if (before) {
    for (const scene of ['latido', 'ecualizador', 'marea']) {
      await setVisual({ on: true, scene });
      await page.waitForTimeout(1500);
      await measure(`visuales: ${scene}`, 'visual', page);
    }
    await setVisual({ on: false });
  }
  await ctx.close();
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page2 = await ctx2.newPage();
  await page2.goto(`${SCREEN}/?modo=consola`);
  await page2.waitForTimeout(5000);
  await measure('catálogo', 'catalogo', page2);
  await ctx2.close();
  if (args.includes('--juegos')) {
    const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const g = await ctx3.newPage();
    await g.goto(`${SCREEN}/?modo=fiesta&silencio`);
    await g.waitForFunction(() => window.__raster?.ready, null, { timeout: 30000 });
    const start = (game, opts) => g.evaluate(([game, opts]) => window.__rasterSocket()?.emit('screen:start', game, opts), [game, opts]);
    const lobby = () => g.evaluate(() => window.__rasterSocket()?.emit('screen:lobby'));
    // Estela con 4 bots: la cuenta, la carrera y los choques.
    await start('estela', { bots: 4 });
    await g.waitForTimeout(3000);
    await measure('juego: Estela (bots)', 'juego', g);
    await lobby();
    await g.waitForTimeout(1500);
    // TRAZO sin jugadores: las sombras y los golpes.
    await start('trazo', { empty: true });
    await g.waitForTimeout(3000);
    await measure('juego: TRAZO', 'juego', g);
    await lobby();
    await g.waitForTimeout(1500);
    await ctx3.close();
    // PULSO (si está bajado): su portada, en el catálogo.
    const ctx4 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const c = await ctx4.newPage();
    await c.goto(`${SCREEN}/?modo=consola&silencio`);
    await c.waitForTimeout(4000);
    const pulso = c.locator('[data-testid="console-games"] li', { hasText: 'PULSO' });
    if (await pulso.count()) {
      await pulso.first().click();
      await c.waitForTimeout(4000);
      await measure('juego: PULSO (portada)', 'juego', c);
    } else console.log('PULSO no está bajado: no se mide.');
    await ctx4.close();
  }
} finally {
  if (before) await setVisual(before.art ? { on: before.on, art: before.art, rotate: before.rotate } : { on: before.on, scene: before.scene, rotate: before.rotate });
  await browser.close();
  sock.close();
}

const bad = results.filter((r) => r.fails.length);
console.log(bad.length ? `\n${bad.length} escena(s) se salen del presupuesto.` : '\nTodas las escenas dentro del presupuesto y sin destellos peligrosos.');
process.exit(bad.length || process.exitCode ? 1 : 0);
