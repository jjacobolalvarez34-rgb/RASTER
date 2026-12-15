// Grabación de una escena del tráiler. Por defecto con la captura de Chrome (Page.startScreencast):
// cada cuadro que dibuja la pantalla, a 1920×1080 en JPEG de alta calidad y con su hora exacta; después
// ffmpeg lo arma a 60 cuadros por segundo (.tmp/trailer/raw/<escena>.mp4). Con REC=playwright usa el
// video de Playwright (1280×720, liviano pero borroso). Con SHOTS=<carpeta> saca fotos en cada marca.
const SHOTS = process.env.SHOTS;
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { renameSync, readdirSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
const W = Number(process.env.TW ?? 1280), H = Number(process.env.TH ?? 720);
export const S = 'http://localhost:3001';
export async function rec(browser, name, fn) {
  if (SHOTS) return shots(browser, name, fn);
  if (process.env.REC !== 'playwright') return screencast(browser, name, fn);
  const dir = `.tmp/trailer/raw/_${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } } });
  const page = await ctx.newPage();
  hideHost(page);
  const t0 = Date.now();
  const marks = [];
  const mark = (label) => marks.push([label, (Date.now() - t0) / 1000]);
  try { await fn(page, mark); } catch (e) { console.log(name, 'ERROR', e.message.split('\n')[0]); }
  await ctx.close();
  const f = readdirSync(dir).find((x) => x.endsWith('.webm'));
  renameSync(`${dir}/${f}`, `.tmp/trailer/raw/${name}.webm`);
  rmSync(dir, { recursive: true, force: true });
  console.log(name, JSON.stringify(marks));
}
async function screencast(browser, name, fn) {
  const dir = `.tmp/trailer/raw/_${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  hideHost(page);
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => {
    const file = `f${String(frames.length).padStart(5, '0')}.jpg`;
    writeFileSync(`${dir}/${file}`, Buffer.from(f.data, 'base64'));
    frames.push([file, f.metadata.timestamp]);
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined);
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  const t0 = Date.now();
  const marks = [];
  const mark = (label) => marks.push([label, (Date.now() - t0) / 1000]);
  try { await fn(page, mark); } catch (e) { console.log(name, 'ERROR', e.message.split('\n')[0]); }
  const tEnd = Date.now() / 1000;
  await cdp.send('Page.stopScreencast').catch(() => undefined);
  await ctx.close();
  if (!frames.length) return console.log(name, 'sin cuadros');
  // Cada cuadro dura hasta el siguiente; el primero cubre desde que empezó la escena (así las marcas calzan).
  const start = t0 / 1000;
  const lines = [];
  frames.forEach(([file, ts], i) => {
    const from = i === 0 ? start : ts;
    const to = i + 1 < frames.length ? frames[i + 1][1] : tEnd;
    lines.push(`file '${file}'`, `duration ${Math.max(0.001, to - from).toFixed(4)}`);
  });
  lines.push(`file '${frames.at(-1)[0]}'`);
  writeFileSync(`${dir}/lista.txt`, lines.join('\n'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/lista.txt`, '-vf', 'fps=60,format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '12', `.tmp/trailer/raw/${name}.mp4`]);
  const span = tEnd - start;
  rmSync(dir, { recursive: true, force: true });
  console.log(name, JSON.stringify(marks), `${frames.length} cuadros en ${span.toFixed(1)} s (${(frames.length / span).toFixed(1)} por segundo)`);
}
async function shots(browser, name, fn) {
  mkdirSync(SHOTS, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  hideHost(page);
  const pending = [];
  // Un poco después de la marca, para no agarrar una transición a medias.
  const later = (ms) => new Promise((r) => setTimeout(r, ms));
  const mark = (label) =>
    pending.push(later(1200).then(() => page.screenshot({ path: `${SHOTS}/${name}-${label}.png` })).catch(() => undefined));
  try { await fn(page, mark); } catch (e) { console.log(name, 'ERROR', e.message.split('\n')[0]); }
  await Promise.all(pending);
  await ctx.close();
  console.log(name, pending.length, 'fotos');
}
/** Fotos y video se publican: la dirección que se ve en la sala es una genérica, no la IP de la casa. */
function hideHost(page) {
  const goto = page.goto.bind(page);
  page.goto = (url, opts) => {
    const u = new URL(url);
    if (u.port === '3001' && !u.pathname.startsWith('/c/')) u.searchParams.set('host', process.env.SHOT_HOST ?? '192.168.0.20');
    return goto(u.toString(), opts);
  };
}
export const launch = () => chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
