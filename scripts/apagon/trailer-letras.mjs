// Los letreros del tráiler de APAGÓN: cada letra se prende como una ventana y se apaga como en un corte.
//   node scripts/apagon/trailer-letras.mjs [solo una hoja: hoja]
// SALIDA cambia la carpeta y LINEAS trae otros letreros en un archivo JSON: [[desde, hasta, texto]].
// FONDO cambia la sombra de abajo: con la interfaz puesta hace falta más oscura.
// Deja .tmp/ap/tr/l/NNNNN.png (fondo transparente, 30 por segundo, solo donde hay texto) y letras.json con los tiempos.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = process.env.SALIDA ?? '.tmp/ap/tr', FPS = 30, H = 300, sheet = process.argv[2] === 'hoja';
/** [desde, hasta, texto] en segundos de la música. */
const LINES = process.env.LINEAS ? JSON.parse(readFileSync(process.env.LINEAS, 'utf8')) : [
  [1.7, 5.15, 'Todo empieza con una ventana.'], [11.0, 14.5, 'Levanta un barrio.'], [27.0, 30.5, 'Préndele el carbón.'], [43.0, 46.5, 'Hazla crecer hasta que no quepa.'],
  [58.9, 61.2, 'Todo depende de todo.'], [68.7, 71.8, 'Que no se apague.'], [74.8, 77.2, 'Cuatro etapas. Cuarenta minutos.'], [82.8, 85.2, 'Tres ciudades que quieren lo mismo.'], [85.5, 87.9, 'Cinco formas de ganar.'],
  [99.4, 106.0, 'Siempre hay una ventana prendida.'],
];
mkdirSync(`${OUT}/l`, { recursive: true });
const font = readFileSync('apps/screen/invitados/apagon/archivo.woff2').toString('base64');
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage({ viewport: { width: 1920, height: H } });
await page.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900;font-stretch:62% 125%}
body{margin:0;background:transparent;width:1920px;height:${H}px;position:relative;overflow:hidden}
#s{position:absolute;inset:0;background:linear-gradient(to top,${process.env.FONDO ?? 'rgba(8,9,11,.72),rgba(8,9,11,.34) 45%,transparent'})}
p{position:absolute;left:104px;bottom:92px;margin:0;font:680 74px/1 A;font-stretch:106%;letter-spacing:-.012em;white-space:pre;color:#ece7dc}</style><div id=s></div><p></p>`);
await page.evaluate(() => document.fonts.load('680 74px A'));
await page.evaluate(() => {
  const rnd = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
  window.pose = (text, t, d, k) => {
    const p = document.querySelector('p'); if (p.dataset.t !== text) { p.dataset.t = text; p.innerHTML = [...text].map((c) => `<span>${c}</span>`).join(''); }
    document.getElementById('s').style.opacity = Math.max(0, Math.min(1, t / 0.5, (d - t) / 0.4));
    [...p.children].forEach((e, i) => {
      const on = i * 0.021 + rnd(i + k * 50) * 0.22, off = d - 0.42 + rnd(i * 3 + k * 90) * 0.34, a = t - on;
      const lit = a < 0 ? 0 : a < 0.05 ? 0.85 : a < 0.1 ? 0.2 : 1, dying = t > off ? (t < off + 0.05 ? 0.3 : 0) : 1, warm = Math.max(0, 1 - a / 0.9);
      e.style.opacity = lit * dying; e.style.color = `color-mix(in srgb, #ffbd75 ${(warm * 100).toFixed(0)}%, #ece7dc)`; e.style.textShadow = `0 0 ${(6 + 26 * warm).toFixed(0)}px rgba(255,170,84,${(0.12 + 0.6 * warm).toFixed(2)})`;
    });
  };
});
const files = [], times = []; let n = 0;
for (const [k, [a, b, text]] of LINES.entries()) {
  const from = Math.round(a * FPS), count = Math.round(b * FPS) - from;
  for (let f = 0; f < count; f++) {
    if (sheet && f !== 5 && f !== count >> 1 && f !== count - 8) continue;
    await page.evaluate(([x, t, d, k]) => { window.pose(x, t, d, k); }, [text, f / FPS, count / FPS, k]);
    const file = `${OUT}/l/${String(n++).padStart(5, '0')}.png`; await page.screenshot({ path: file, omitBackground: true }); files.push(file);
  }
  times.push({ from: from / FPS, count, text });
}
await browser.close(); writeFileSync(`${OUT}/letras.json`, JSON.stringify(times));
console.log(`${n} cuadros`);
