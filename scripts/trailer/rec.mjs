// Grabación de una escena del tráiler con Playwright (1280×720 por defecto: este PC no da más cuadros a 1080p).
import { chromium } from '@playwright/test';
import { renameSync, readdirSync, rmSync, mkdirSync } from 'node:fs';
const W = Number(process.env.TW ?? 1280), H = Number(process.env.TH ?? 720);
export const S = 'http://localhost:3001';
export async function rec(browser, name, fn) {
  const dir = `.tmp/trailer/raw/_${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } } });
  const page = await ctx.newPage();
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
export const launch = () => chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
