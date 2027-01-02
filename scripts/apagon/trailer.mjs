// Graba las tomas del tráiler de APAGÓN cuadro por cuadro.
//   node scripts/apagon/trailer.mjs previa [ancho]        una hoja por toma, en .tmp/ap/tr/p-NN-{a,b,c}.jpg
//   node scripts/apagon/trailer.mjs grabar [desde] [hasta]  las tomas en .tmp/ap/tr/NN.mp4 (se salta las que ya estén)
// TOMAS=explica-tomas.js graba el tráiler que explica el juego. SALIDA, PAGINA y PASADAS cambian la carpeta, de dónde se graba y la calidad.
// Necesita el servidor de desarrollo de la pantalla en el puerto 5173 y ffmpeg.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [mode = 'previa', x1, x2] = process.argv.slice(2), OUT = process.env.SALIDA ?? '.tmp/ap/tr', full = mode === 'grabar', W = full ? 1920 : Number(x1 ?? 960), H = Math.round((W * 9) / 16), PASSES = Number(process.env.PASADAS ?? (full ? 14 : 8)), FPS = 30;
mkdirSync(`${OUT}/c`, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => { console.log('ERROR', String(e.stack ?? e).slice(0, 500)); });
await page.goto(process.env.PAGINA ?? 'http://localhost:5173/invitados/apagon/index.html?directo'); await page.waitForFunction(() => window.apagon?.eng.ready(), null, { timeout: 60000 });
await page.addScriptTag({ content: readFileSync(new URL(process.env.TOMAS ?? 'trailer-tomas.js', import.meta.url), 'utf8') });
await page.addStyleTag({ content: 'html, body { background: transparent !important; } .solo #city { visibility: hidden; } *, *::before, *::after { transition: none !important; animation: none !important; }' });
const list = await page.evaluate(() => window.TOMAS());
const shoot = async (i, t, still) => Buffer.from((await page.evaluate(([i, t, n, still]) => window.TOMA.frame(i, t, n, still), [i, t, PASSES, still])).split(',')[1], 'base64');
const face = async (file) => { await page.evaluate(() => { document.body.classList.add('solo'); }); await page.screenshot({ path: file, omitBackground: true }); await page.evaluate(() => { document.body.classList.remove('solo'); }); };
const ff = (args) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); };
const t0 = Date.now();
for (const q of list) {
  const id = String(q.i).padStart(2, '0'), from = Math.round(q.a * FPS), n = Math.round(q.b * FPS) - from;
  if (!full) {
    if (x2 && !x2.split(',').includes(String(q.i))) continue;
    const turn = await page.evaluate((i) => window.TOMA.start(i), q.i); if (turn) console.log('  giro', JSON.stringify(turn)); const shots = [0.08, 0.5, 0.95].map((u) => Math.round(u * n)); let k = 0;
    // La previa recorre la toma para que lo que se prende o se construye llegue a su punto.
    for (let f = 0; f < n; f++) if (f % 6 === 0 || shots.includes(f)) { const b = await shoot(q.i, f / FPS, false); if (shots.includes(f)) { const name = `${OUT}/p-${id}-${'abc'[k++]}`; writeFileSync(`${name}.jpg`, b); if (q.ui) { await face(`${name}.png`); ff(['-i', `${name}.jpg`, '-i', `${name}.png`, '-filter_complex', 'overlay', `${name}-ui.jpg`]); renameSync(`${name}-ui.jpg`, `${name}.jpg`); unlinkSync(`${name}.png`); } } }
    console.log(id, `${q.a.toFixed(2)} a ${q.b.toFixed(2)}`, `${((Date.now() - t0) / 1000).toFixed(0)} s`); continue;
  }
  if (q.i < Number(x1 ?? 0) || q.i > Number(x2 ?? 99) || existsSync(`${OUT}/${id}.mp4`)) continue;
  await page.evaluate((i) => { window.TOMA.start(i); }, q.i); const files = [];
  for (let f = 0; f < n; f++) {
    const c = `${OUT}/c/a${String(f).padStart(4, '0')}.jpg`; writeFileSync(c, await shoot(q.i, f / FPS, false)); files.push(c);
    if (q.ui && f % 2 === 0) { const u = `${OUT}/c/u${String(f / 2).padStart(4, '0')}.png`; await face(u); files.push(u); }
  }
  ff(['-framerate', String(FPS), '-i', `${OUT}/c/a%04d.jpg`, ...(q.ui ? ['-framerate', String(FPS / 2), '-i', `${OUT}/c/u%04d.png`, '-filter_complex', '[0][1]overlay=eof_action=repeat,format=yuv420p'] : []), '-frames:v', String(n), '-c:v', 'libx264', '-preset', 'fast', '-crf', '12', '-pix_fmt', 'yuv420p', '-color_range', 'tv', `${OUT}/${id}-x.mp4`]);
  renameSync(`${OUT}/${id}-x.mp4`, `${OUT}/${id}.mp4`); for (const f of files) unlinkSync(f);
  console.log(id, `${n} cuadros`, `${((Date.now() - t0) / 60000).toFixed(1)} min`);
}
await browser.close();
