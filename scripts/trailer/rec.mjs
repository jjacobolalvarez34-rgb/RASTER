// Grabación de una escena del tráiler con Playwright (1280×720 por defecto: este PC no da más cuadros a 1080p).
// Con SHOTS=<carpeta> no graba video: saca una foto a 1920×1080 en cada marca (fotos para la web).
const SHOTS = process.env.SHOTS;
import { chromium } from '@playwright/test';
import { renameSync, readdirSync, rmSync, mkdirSync } from 'node:fs';
const W = Number(process.env.TW ?? 1280), H = Number(process.env.TH ?? 720);
export const S = 'http://localhost:3001';
export async function rec(browser, name, fn) {
  if (SHOTS) return shots(browser, name, fn);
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
