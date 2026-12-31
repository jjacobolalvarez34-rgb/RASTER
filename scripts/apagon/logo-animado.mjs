// El logo animado de APAGÓN, para cerrar reels y videos (4,8 s).
//   node scripts/apagon/logo-animado.mjs            los tres: vertical, horizontal y sin fondo
//   node scripts/apagon/logo-animado.mjs vertical   uno solo
//   node scripts/apagon/logo-animado.mjs hoja       una hoja con momentos, para revisar
// Una fachada prendida, se va la luz, queda una ventana, y al alejarse es la de la O: su luz descubre el nombre.
// Deja todo en dist/apagon-logo/. Necesita Chrome y ffmpeg.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { markSvg } from '../../apps/screen/invitados/apagon/mark.ts';

const OUT = 'dist/apagon-logo', FPS = 60, LEN = 4.8, only = process.argv[2] ?? '';
/** `wide`: qué parte del ancho ocupa el nombre. `from`: el de sin fondo arranca cuando vuelve la ventana. */
const KINDS = {
  vertical: { w: 1080, h: 1920, wide: 0.8, text: 44, from: 0, clear: false, file: 'apagon-logo-vertical.mp4' },
  horizontal: { w: 1920, h: 1080, wide: 0.6, text: 46, from: 0, clear: false, file: 'apagon-logo-horizontal.mp4' },
  'sin-fondo': { w: 1920, h: 1080, wide: 0.6, text: 46, from: 1.86, clear: true, file: 'apagon-logo-sin-fondo.mov' },
};
mkdirSync(OUT, { recursive: true });

// ---------- el sonido: el corte, la chispa y la última frase de la entrada del juego ----------
const SND = 'apps/screen/invitados/apagon', ORDER = ['over', 'click', 'open', 'close', 'build', 'no', 'news', 'bad', 'coin', 'era', 'dark', 'power'], fx = (n, at, v) => `[1:a]atrim=${ORDER.indexOf(n) * 4}:${ORDER.indexOf(n) * 4 + 3.9},asetpts=PTS-STARTPTS,volume=${v},adelay=${at}:all=1`;
const ffmpeg = (args, o = {}) => { const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'], ...o }); if (r.status) throw new Error('ffmpeg falló'); };
const wav = `${OUT}/sonido.wav`;
// Lo que crece antes del corte (3,95 a 5,1 de la pieza), su eco, y la frase del final desde que vuelve la ventana.
ffmpeg(['-i', `${SND}/musica/entrada.ogg`, '-i', `${SND}/musica/efectos.ogg`, '-filter_complex',
  `[0:a]atrim=3.95:6.0,asetpts=PTS-STARTPTS,afade=t=in:d=0.06,afade=t=out:st=1.15:d=0.7[a];[0:a]atrim=7.6:10.4,asetpts=PTS-STARTPTS,volume=1.25,adelay=1880:all=1[b];${fx('dark', 1100, 0.9)}[c];${fx('power', 1840, 0.8)}[d];[a][b][c][d]amix=inputs=4:normalize=0:duration=longest,loudnorm=I=-15:TP=-1.5:LRA=11,apad,atrim=0:${LEN},afade=t=out:st=${LEN - 0.35}:d=0.35`, '-ar', '48000', '-ac', '2', wav]);

// ---------- el dibujo ----------
const font = readFileSync(`${SND}/archivo.woff2`).toString('base64');
const mark = [...markSvg().matchAll(/<path d="([^"]+)" fill="#ece7dc"/g)].map((m) => m[1]);
const browser = await chromium.launch({ channel: 'chrome' }), page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e.message); process.exit(1); });
await page.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900;font-stretch:62% 125%}</style><canvas></canvas>`);
await page.evaluate(() => document.fonts.load('600 40px A'));
await page.evaluate((mark) => {
  const cv = document.querySelector('canvas'), INK = '#ece7dc', NIGHT = '#14171a', WARM = '#ffbd75';
  const clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, soft = (x) => { const t = clamp(x); return t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2; };
  const luck = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7 + 9.1) * 43758.5453; return x - Math.floor(x); };
  const letters = new Path2D(mark.join(' ')), WX = 31, WY = 6.4, PX = 4.4, PY = 6.6;
  const grain = document.createElement('canvas'); grain.width = grain.height = 256; { const g = grain.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 11; } g.putImageData(d, 0, 0); }
  const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
  /** Una ventana de la fachada, con lo que haya adentro. `on`: de 0 a 1. */
  const pane = (c, x, y, on, seed) => {
    c.fillStyle = '#0d1012'; c.fillRect(x - 1.13, y - 2.13, 2.26, 4.26); c.fillStyle = '#20262a'; c.fillRect(x - 1, y - 2, 2, 4);
    if (on > 0.01) {
      const g = c.createLinearGradient(0, y - 2, 0, y + 2), hot = seed === 0 ? 1 : 0.86 + luck(seed, 1) * 0.14; c.globalAlpha = on * hot;
      g.addColorStop(0, luck(seed, 2) < 0.3 && seed ? '#ffe2ba' : '#ffcb8c'); g.addColorStop(1, WARM); c.fillStyle = g; c.fillRect(x - 1, y - 2, 2, 4);
      if (seed) {
        const k = luck(seed, 3); c.fillStyle = 'rgba(58,34,16,.78)'; c.beginPath();
        if (k < 0.16) { c.arc(x + 0.35, y + 0.55, 0.24, 0, 7); c.rect(x - 0.02, y + 0.86, 0.74, 1.14); } // alguien
        else if (k < 0.27) { c.rect(x - 0.75, y + 1.55, 0.5, 0.45); c.ellipse(x - 0.5, y + 1.2, 0.42, 0.5, 0, 0, 7); } // una mata
        else if (k < 0.36) { c.rect(x - 0.03, y - 2, 0.06, 0.8); c.moveTo(x - 0.4, y - 0.8); c.lineTo(x - 0.16, y - 1.25); c.lineTo(x + 0.16, y - 1.25); c.lineTo(x + 0.4, y - 0.8); } // una lámpara
        c.fill();
        if (k > 0.62) { c.fillStyle = 'rgba(96,60,30,.5)'; const n = Math.floor(2 + luck(seed, 4) * 7); for (let i = 0; i < n; i++) c.fillRect(x - 1, y - 2 + i * 0.3, 2, 0.21); } // persiana
        else if (k > 0.44) { c.fillStyle = 'rgba(140,84,40,.42)'; c.fillRect(x - 1, y - 2, 0.5, 4); c.fillRect(x + 0.5, y - 2, 0.5, 4); } // cortina
      }
      c.globalAlpha = 1;
    }
    c.fillStyle = NIGHT; c.fillRect(x - 0.07, y - 2, 0.14, 4); c.fillRect(x - 1, y - 0.07, 2, 0.14);
  };
  const glow = (c, x, y, r, a, hex = '#ffa552') => { if (a <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); for (const [k, v] of [[0, 1], [0.12, 0.72], [0.3, 0.36], [0.55, 0.12], [0.8, 0.025], [1, 0]]) g.addColorStop(k, rgba(hex, a * v)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  window.draw = (t, o) => {
    if (cv.width !== o.w || cv.height !== o.h) { cv.width = o.w; cv.height = o.h; }
    const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, o.w, o.h);
    // La única que queda: aguanta de última, se va un instante y vuelve.
    const w = t < 1.6 ? 1 : t < 1.65 ? 0.35 : t < 1.7 ? 0.9 : t < 1.9 ? 0 : t < 1.94 ? 0.7 : t < 2.0 ? 0.1 : t < 2.04 ? 0.8 : t < 2.09 ? 0.4 : 1;
    // Se acerca despacio mientras hay luz y se aleja cuando la ventana vuelve.
    const end = (o.w * o.wide) / 41, near = Math.min(o.w, o.h) / 13.5, s0 = near * (1 + 0.42 * ease(t / 2.05)), k = soft((t - 2.02) / 1.12), s = Math.exp(mix(Math.log(s0), Math.log(end), k)) * (1 + 0.018 * clamp((t - 3.1) / 1.7)), kk = (1 / s - 1 / s0) / (1 / end - 1 / s0), cx = mix(WX, 20.5, clamp(kk)), cy = mix(WY, 6.3, clamp(kk));
    if (!o.clear) { c.fillStyle = NIGHT; c.fillRect(0, 0, o.w, o.h); }
    c.setTransform(s, 0, 0, s, o.w / 2 - cx * s, o.h / 2 - cy * s);
    const wall = o.clear ? 0 : 1 - ease((t - 2.1) / 0.75), L = cx - o.w / 2 / s, T = cy - o.h / 2 / s, R = cx + o.w / 2 / s, B = cy + o.h / 2 / s;
    if (wall > 0) {
      const i0 = Math.floor((L - WX) / PX) - 1, i1 = Math.ceil((R - WX) / PX) + 1, j0 = Math.floor((T - WY) / PY) - 1, j1 = Math.ceil((B - WY) / PY) + 1, far = Math.hypot((i1 - i0) / 2, (j1 - j0) / 2), lit = [];
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const me = !i && !j, seed = me ? 0 : (i + 40) * 97 + (j + 40), off = 1.1 + 0.42 * (1 - Math.hypot(i, j) / far) + luck(seed, 7) * 0.09, dark = !me && luck(seed, 6) < 0.12;
        const on = me ? w : dark ? 0 : t < off ? 1 : t < off + 0.03 ? 0.25 : t < off + 0.06 ? 0.7 : 0; lit.push([WX + i * PX, WY + j * PY, on, seed]);
      }
      c.globalAlpha = wall;
      // El muro: tableros de concreto, con su junta y su mancha.
      for (const [x, y, , seed] of lit) { c.fillStyle = ['#262b2e', '#292e31', '#24292c'][Math.floor(luck(seed, 11) * 3)]; c.fillRect(x - PX / 2, y - PY / 2, PX, PY); }
      c.fillStyle = '#1a1e21'; for (const [x, y] of lit) { c.fillRect(x - PX / 2 - 0.035, y - PY / 2, 0.07, PY); c.fillRect(x - PX / 2, y - PY / 2 - 0.035, PX, 0.07); for (const a of [-1, 1]) for (const b of [-1, 1]) { c.beginPath(); c.arc(x + a * (PX / 2 - 0.3), y + b * (PY / 2 - 0.3), 0.055, 0, 7); c.fill(); } }
      c.globalCompositeOperation = 'lighter'; for (const [x, y, on, seed] of lit) glow(c, x, y, seed ? 4.2 : 4.6, on * wall * 0.3); c.globalCompositeOperation = 'source-over';
      for (const [x, y, on, seed] of lit) if (seed) pane(c, x, y, on, seed);
      for (const [x, y, on] of lit) { c.fillStyle = on > 0.5 ? '#6b5a45' : '#33393c'; c.fillRect(x - 1.25, y + 2.13, 2.5, 0.16); }
      c.globalAlpha = 1;
      const v = c.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(R - L, B - T) / 2); v.addColorStop(0.35, 'rgba(10,12,14,0)'); v.addColorStop(1, `rgba(10,12,14,${0.62 * wall})`); c.fillStyle = v; c.fillRect(L, T, R - L, B - T);
    }
    // La luz sale de la ventana y descubre las letras.
    const reach = 46 * (1 - (1 - clamp((t - 2.12) / 1.3)) ** 1.35), rise = ease((t - 2.05) / 0.5);
    if (!o.clear) { c.globalCompositeOperation = 'lighter'; glow(c, WX, WY, mix(5, 17, ease((t - 2.1) / 1)), w * mix(0.3, 0.2, rise)); c.globalCompositeOperation = 'source-over'; } else glow(c, WX, WY, mix(4, 9, rise), w * 0.26);
    const lamp = (hex) => { const g = c.createRadialGradient(WX, WY, 0, WX, WY, Math.max(0.01, reach)), a = Math.max(0, 1 - 9 / Math.max(9, reach)); g.addColorStop(0, hex); g.addColorStop(Math.min(0.999, a), hex); g.addColorStop(Math.min(0.9995, a + (1 - a) * 0.45), rgba(WARM, 0.8)); g.addColorStop(1, rgba(WARM, 0)); return g; };
    // Antes de la luz son un bulto en la noche.
    if (!o.clear && reach < 46) { c.globalAlpha = rise; c.fillStyle = '#2b3135'; c.fill(letters); c.globalAlpha = 1; }
    if (reach > 0) { c.fillStyle = reach > 44 ? INK : lamp(INK); c.fill(letters); c.save(); c.clip(letters); glow(c, WX, WY, 8.5, w * 0.42, WARM); c.restore(); }
    // La ventana de siempre, la misma del logo quieto.
    if (reach < 3 && !o.clear) pane(c, WX, WY, w, 0); else { if (w > 0) { c.globalAlpha = w; c.fillStyle = WARM; c.fillRect(30, 4.4, 2, 4); c.globalAlpha = 1; } c.fillStyle = NIGHT; if (!o.clear || w > 0.3) { c.fillRect(30.93, 4.4, 0.14, 4); c.fillRect(30, 6.33, 2, 0.14); } }
    // La frase, letra por letra, desde la ventana hacia los lados.
    c.setTransform(1, 0, 0, 1, 0, 0); const text = 'Siempre hay una ventana prendida.'; c.font = `600 ${o.text}px A`; c.textBaseline = 'alphabetic'; const full = c.measureText(text).width, y = o.h / 2 + (10.4 - cy) * s + o.text * 2.35; let x = o.w / 2 - full / 2;
    const at = o.w / 2 + (WX - cx) * s; for (const [i, q] of [...text].entries()) { const adv = c.measureText(text.slice(0, i + 1)).width - c.measureText(text.slice(0, i)).width, a = clamp((t - 2.95 - Math.abs(x - at) / (o.w * 1.35) - luck(i, 5) * 0.08) / 0.22); if (a > 0) { c.globalAlpha = a; c.fillStyle = a < 1 ? WARM : '#b9b4a9'; c.fillText(q, x, y); } x += adv; } c.globalAlpha = 1;
    if (!o.clear) { const n = Math.floor(t * 24); c.save(); c.translate(-Math.floor(luck(n, 1) * 256), -Math.floor(luck(n, 2) * 256)); c.fillStyle = c.createPattern(grain, 'repeat'); c.globalCompositeOperation = 'overlay'; c.fillRect(0, 0, o.w + 256, o.h + 256); c.restore(); }
  };
  window.shot = async (t, o) => { window.draw(t, o); const b = await new Promise((r) => cv.toBlob(r, o.clear ? 'image/png' : 'image/jpeg', 0.97)), u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
}, mark);
const shot = async (t, o) => Buffer.from(await page.evaluate(([t, o]) => window.shot(t, o), [t, o]), 'base64');

if (only === 'hoja') {
  for (const [name, times] of [['vertical', [0.3, 1.25, 1.5, 2.25, 2.5, 2.7, 2.95, 4.6]], ['horizontal', [0.3, 1.35, 1.5, 2.3, 2.55, 2.75, 3.1, 4.6]], ['sin-fondo', [2.3, 4.6]]]) for (const [i, t] of times.entries()) writeFileSync(`${OUT}/hoja-${name}-${i}.${KINDS[name].clear ? 'png' : 'jpg'}`, await shot(t, KINDS[name]));
} else for (const [name, o] of Object.entries(KINDS)) {
  if (only && only !== name) continue;
  const code = o.clear ? ['-c:v', 'prores_ks', '-profile:v', '4444', '-q:v', '11', '-r', '30', '-pix_fmt', 'yuva444p10le', '-c:a', 'pcm_s16le'] : ['-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'];
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', o.clear ? 'png' : 'mjpeg', '-i', '-', '-ss', String(o.from), '-i', wav, ...code, '-shortest', `${OUT}/${o.file}`], { stdio: ['pipe', 'inherit', 'inherit'] }), n = Math.round((LEN - o.from) * FPS), t0 = Date.now();
  for (let f = 0; f < n; f++) if (!ff.stdin.write(await shot(o.from + f / FPS, o))) await new Promise((r) => ff.stdin.once('drain', r));
  ff.stdin.end(); await new Promise((r, no) => ff.on('close', (c) => (c ? no(new Error(`ffmpeg ${c}`)) : r()))); console.log(name, n, 'cuadros,', ((Date.now() - t0) / 1000).toFixed(0), 's');
  if (o.clear) writeFileSync(`${OUT}/apagon-logo-quieto.png`, await shot(LEN, o));
}
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 2500))]); process.exit(0);
