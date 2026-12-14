// Capturas de todas las vistas de RASTER en varios tamaños (Parte 2 del plan, calma visual).
//
//   node scripts/capturas.mjs [carpeta] [--tamaños 1366x768,1280x720] [--jpg]
//
// Necesita `pnpm dev` corriendo. Saca la pantalla (Inicio, Catálogo, sala de espera, visuales y
// un arte del Estudio), el control y el panel del celular. Además revisa que nada se corte: avisa
// si la página tiene scroll o si algo importante se sale de la ventana.
//
// Para las visuales y el arte cambia el estado de RASTER VISUAL un momento y al final lo deja
// exactamente como estaba.

import { chromium } from '@playwright/test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(new URL('../apps/controller/package.json', import.meta.url));
const { io } = require('socket.io-client');

const SCREEN = 'http://localhost:5173';
const CONTROLLER = 'http://localhost:5174';
const SERVER = 'http://localhost:3001';
const TODOS = ['1366x768', '1280x720', '1920x1080', '1024x768', '960x540', '2560x1440', '3840x2160', '2560x1080'];

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--') && !/^\d+x\d+/.test(a)) ?? '.tmp/capturas';
const ti = args.indexOf('--tamaños');
const sizes = (ti >= 0 ? args[ti + 1] : TODOS.join(',')).split(',').map((s) => {
  const [w, h] = s.split('x').map(Number);
  return { w, h, name: s };
});
const ext = args.includes('--jpg') ? 'jpg' : 'png';
mkdirSync(out, { recursive: true });

const key = readFileSync('.raster/operator-key', 'utf8').trim();
const sock = io(SERVER, { transports: ['websocket'] });
let visual = null;
let studio = null;
sock.on('visual:state', (v) => (visual = v));
sock.on('studio:state', (s) => (studio = s));
await new Promise((r) => sock.on('connect', r));
await new Promise((r) => sock.emit('operator:hello', { key }, r));
await new Promise((r) => setTimeout(r, 500));
const before = visual ? { on: visual.on, scene: visual.scene, art: visual.art ?? null, rotate: visual.rotate } : null;
const setVisual = async (req) => {
  sock.emit('visual:set', req);
  await new Promise((r) => setTimeout(r, 600));
};

const browser = await chromium.launch();
const problems = [];
const shot = async (page, name, size) => {
  const file = join(out, `${name}-${size}.${ext}`);
  await page.screenshot({ path: file, ...(ext === 'jpg' ? { type: 'jpeg', quality: 72 } : {}) });
  // ¿Algo se corta? Scroll de la página o elementos visibles que se salen de la ventana.
  const cut = await page.evaluate(() => {
    const W = innerWidth, H = innerHeight;
    const out = [];
    const d = document.documentElement;
    if (d.scrollWidth > W + 1) out.push(`scroll de lado (${d.scrollWidth} > ${W})`);
    if (d.scrollHeight > H + 1) out.push(`scroll hacia abajo (${d.scrollHeight} > ${H})`);
    for (const el of document.querySelectorAll('h1, h2, p, b, span, button, img, svg, canvas, [data-testid]')) {
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || st.display === 'none' || el.closest('[hidden]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      // Lo que cubre toda la ventana (fondos) no cuenta.
      if (r.width >= W - 2 && r.height >= H - 2) continue;
      if (r.right > W + 2 || r.bottom > H + 2 || r.left < -2 || r.top < -2) {
        const id = el.dataset.testid || el.id || el.className?.baseVal || el.className || el.tagName;
        out.push(`${el.tagName.toLowerCase()} ${String(id).slice(0, 40)} se sale (${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)})`);
      }
    }
    return out.slice(0, 8);
  });
  if (cut.length) problems.push(`${name} ${size}: ${cut.join('; ')}`);
};

async function screenPage(size, url) {
  const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h } });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForTimeout(4500); // intro y primera escena
  return { ctx, page };
}

try {
  for (const size of sizes) {
    // Inicio (contexto nuevo: sin modo recordado).
    let { ctx, page } = await screenPage(size, SCREEN);
    await shot(page, 'pantalla-inicio', size.name);
    await ctx.close();
    ({ ctx, page } = await screenPage(size, `${SCREEN}/?modo=consola`));
    await shot(page, 'pantalla-catalogo', size.name);
    await ctx.close();
    if (before) await setVisual({ on: false });
    ({ ctx, page } = await screenPage(size, `${SCREEN}/?modo=fiesta`));
    await shot(page, 'pantalla-sala', size.name);
    if (before) {
      await setVisual({ on: true, scene: before.scene });
      await page.waitForTimeout(2500);
      await shot(page, 'pantalla-visuales', size.name);
      const art = studio?.arts?.[0];
      if (art) {
        await setVisual({ on: true, art: art.id });
        await page.waitForTimeout(2500);
        await shot(page, 'pantalla-estudio', size.name);
      }
      await setVisual({ on: false });
    }
    await ctx.close();
  }
  // El control y el panel, en un celular (de pie y acostado).
  for (const vp of [
    { width: 390, height: 844, name: '390x844' },
    { width: 844, height: 390, name: '844x390' },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.goto(CONTROLLER);
    await page.waitForTimeout(3500);
    await shot(page, 'control-entrar', vp.name);
    await page.goto(`${CONTROLLER}/operador/?key=${key}`);
    await page.waitForTimeout(4500);
    const file = join(out, `panel-${vp.name}.${ext}`);
    await page.screenshot({ path: file, fullPage: true, ...(ext === 'jpg' ? { type: 'jpeg', quality: 72 } : {}) });
    await ctx.close();
  }
} finally {
  if (before) await setVisual(before.art ? { on: before.on, art: before.art, rotate: before.rotate } : { on: before.on, scene: before.scene, rotate: before.rotate });
  console.log('visuales como estaban:', JSON.stringify({ on: visual?.on, scene: visual?.scene, art: visual?.art ?? null }), '(antes', JSON.stringify(before) + ')');
  await browser.close();
  sock.close();
}

console.log(`Capturas en ${out}`);
if (problems.length) {
  console.log(`\nSe corta algo (${problems.length}):`);
  for (const p of problems) console.log(' - ' + p);
} else console.log('Nada se corta.');
