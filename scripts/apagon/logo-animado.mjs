// El logo animado de APAGÓN, para cerrar reels y videos (12,6 s): las grúas del juego arman el nombre en cámara
// rápida, se va la luz, vuelve la ventana de la O y detrás de ella la ciudad; al final queda el nombre solo, de goma, sobre negro (goma.mjs). Es la entrada del juego, más corta y con otra cámara.
//   node --experimental-strip-types scripts/apagon/logo-animado.mjs [vertical|horizontal]        lo graba en dist/apagon-logo/
//   ... hoja [vertical|horizontal]   unos momentos en .tmp/ap/, para revisar
// Necesita Chrome, ffmpeg y el juego compilado servido en PAGINA (python -m http.server 4190 -d dist/juegos/apagon).
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { BEATS, rubber } from './goma.mjs';
import { LETTERS, WORD } from '../../apps/screen/invitados/apagon/mark.ts';

const OUT = 'dist/apagon-logo', FPS = 30, LEN = 12.6, CUT = 8.3, args = process.argv.slice(2), sheet = args.includes('hoja'), PASSES = sheet ? 6 : 12;
/** La cámara: `a` donde empieza, pegada a la obra; `b` donde termina, con el nombre completo. */
const KINDS = {
  vertical: { w: 1080, h: 1920, wide: 0.84, clear: 150, a: { x: -66, y: 32, z: 0, dist: 74, yaw: -0.5, pitch: 0.03, fov: 1.05 }, b: { x: -17, y: 20, z: 0, dist: 214, yaw: 0.02, pitch: 0.04, fov: 1.12 } },
  horizontal: { w: 1920, h: 1080, wide: 0.66, clear: 40, a: { x: -58, y: 30, z: 0, dist: 104, yaw: -0.62, pitch: 0.02, fov: 0.66 }, b: { x: -17, y: 14, z: 0, dist: 226, yaw: 0.02, pitch: 0.06, fov: 0.62 } },
};
mkdirSync(OUT, { recursive: true });

// ---------- el sonido: la entrada del juego, recortada a este tiempo, y un cierre propio ----------
const SND = 'apps/screen/invitados/apagon/musica', ORDER = ['over', 'click', 'open', 'close', 'build', 'no', 'news', 'bad', 'coin', 'era', 'dark', 'power'], wav = `${OUT}/sonido.wav`;
{
  const hits = [...[0.1, 0.42, 0.74, 1.06, 1.36].map((t) => ['build', t, 0.28]), ...[1.67, 1.77, 1.86, 1.95, 2.04, 2.13].map((t, i) => ['build', t, 0.42 + i * 0.05]), ['dark', 2.8, 0.95], ['power', 3.9, 0.85], ['dark', CUT - 0.12, 0.5]];
  const fx = hits.map(([n, t, v], i) => `[1:a]atrim=${ORDER.indexOf(n) * 4}:${ORDER.indexOf(n) * 4 + 3.9},asetpts=PTS-STARTPTS,volume=${v},adelay=${Math.round(t * 1000)}:all=1[h${i}]`).join(';');
  const end = '.tmp/apagon-cierre.ogg'; if (spawnSync('python', ['scripts/apagon/efectos.py', 'cierre', end, ...BEATS.land.map((t) => String((t + CUT - 3.93).toFixed(3)))], { stdio: 'inherit' }).status) throw new Error('no salió la música del final');
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', `${SND}/entrada.ogg`, '-i', `${SND}/efectos.ogg`, '-i', end, '-filter_complex', `[0:a]atrim=2.3:6.4,asetpts=PTS-STARTPTS,afade=t=in:d=0.08,afade=t=out:st=2.85:d=0.9[a];[2:a]asetpts=PTS-STARTPTS,volume=0.8,adelay=3930:all=1[b];${fx};[a][b]${hits.map((_, i) => `[h${i}]`).join('')}amix=inputs=${hits.length + 2}:normalize=0:duration=longest,loudnorm=I=-15:TP=-1.5:LRA=11,apad,atrim=0:${LEN},afade=t=out:st=${LEN - 0.3}:d=0.3`, '-ar', '48000', '-ac', '2', wav], { stdio: 'inherit' });
  if (r.status) throw new Error(`ffmpeg falló con el sonido (${r.status})`);
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [name, o] of Object.entries(KINDS)) {
  if (args.some((q) => q in KINDS) && !args.includes(name)) continue;
  const page = await browser.newPage({ viewport: { width: o.w, height: o.h } }); page.on('pageerror', (e) => { console.error(e.message); });
  await page.goto(process.env.PAGINA ?? 'http://localhost:4190/'); await page.waitForFunction(() => window.apagon?.menu.film && window.apagon.eng.ready(), null, { timeout: 60000 });
  await page.addScriptTag({ content: `window.rubber = ${rubber.toString()}` });
  await page.evaluate(({ o, FPS, CUT, beats, glyphs }) => {
    const { eng, menu } = window.apagon, film = menu.film, city = document.getElementById('city'), cv = document.createElement('canvas'); cv.width = o.w; cv.height = o.h;
    // Con la página «escondida» el juego deja de dibujar por su cuenta.
    Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.getElementById('home').hidden = true;
    eng.most = 4e6; eng.crisp(true); eng.resize(o.w, o.h, 1); film.snd = { sfx: () => undefined };
    const clamp = (x) => Math.max(0, Math.min(1, x)), mix = (a, b, t) => a + (b - a) * t, soft = (x) => { const t = clamp(x); return t * t * t * (t * (6 * t - 15) + 10); };
    // En vertical la cámara se para lejos: se corre la niebla para que no tape el nombre.
    const skin = eng.skin.bind(eng); eng.skin = (p) => skin(p).f('fz', o.clear);
    // La cara de cada letra, para que la luz de la ventana se riegue por ella: cuadros, esquinas cortadas y la tilde.
    const CELL = 4.8, byLetter = glyphs.map(() => []); glyphs.forEach((g, i) => { const faces = byLetter[i];
      const cx = -102 + i * 34, on = (r, q) => g[r]?.[q] === '1', X = (q) => cx + (q - 3) * CELL, Y = (r) => (8 - r) * CELL;
      for (let r = 0; r < 8; r++) for (let q = 0; q < 6; q++) {
        const [x0, x1, y1, y0] = [X(q) - 0.02, X(q + 1) + 0.02, Y(r) + 0.02, Y(r + 1) - 0.02]; if (on(r, q)) { faces.push([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); continue; }
        if ((r === 0 || r === 7) && (q === 0 || q === 5) && on(r, q ? 4 : 1) && on(r ? 6 : 1, q)) faces.push(q ? [[x0, y0], [x0, y1], r ? [x1, y1] : [x1, y0]] : [[x1, y0], [x1, y1], r ? [x0, y1] : [x0, y0]]);
      }
      if (i === 4) faces.push([[cx - 3, 41.8], [cx + 3, 41.8], [cx + 9.25, 49.7], [cx + 3.25, 49.7]]);
    });
    const faces = byLetter.flat(), scale = (o.wide * o.w) / 198.8, target = (x, y) => [o.w / 2 + (x + 17) * scale, o.h / 2 - (y - 21.5) * scale], goma = window.rubber({ faces: byLetter, beats, w: o.w, h: o.h, target });
    const wash = (c, t) => {
      const go = clamp((t - 4.3) / 1.25), a = clamp((t - 4.3) / 0.35); if (!a) return; const m = eng.cam.shot(o.w, o.h).VP, at = (x, y) => { const z = 6.6, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * o.w, (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * o.h]; };
      const [wx, wy] = at(34, 19.2), far = Math.abs(at(-120, 19.2)[0] - wx) * 1.12 * (1 - (1 - go) ** 1.6);
      for (const [flip, k] of [[1, 1], [-1, 0.16]]) {
        c.beginPath(); for (const f of faces) f.forEach(([x, y], i) => { const [u, v] = at(x, y * flip); if (i) c.lineTo(u, v); else c.moveTo(u, v); });
        const g = c.createRadialGradient(wx, wy, 0, wx, wy, Math.max(1, far)), edge = 0.72 + 0.27 * go; g.addColorStop(0, `rgba(255,200,132,${a * k})`); g.addColorStop(0.25, `rgba(244,228,204,${a * k})`); g.addColorStop(edge, `rgba(236,231,220,${a * k})`); g.addColorStop(1, 'rgba(255,189,117,0)');
        c.save(); c.fillStyle = g; c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.9; c.fill(); c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.42; c.fill(); c.restore();
      }
    };
    // La obra va a paso y medio, el apagón al doble, y desde que vuelve la ventana corre normal.
    const when = (t) => (t < 2.8 ? mix(0.7, 5.05, t / 2.8) : t < 3.95 ? mix(5.05, 7.35, (t - 2.8) / 1.15) : 7.35 + (t - 3.95) * 1);
    const view = (t) => { const k = soft(t / 3.05), v = {}; for (const q of Object.keys(o.a)) v[q] = q === 'dist' ? Math.exp(mix(Math.log(o.a.dist), Math.log(o.b.dist), k)) : mix(o.a[q], o.b[q], k); v.dist *= 1 - 0.08 * clamp((t - 3.05) / 5.9); v.ap = v.dist * 0.0009; return v; };
    // Con el nombre ya prendido, la ciudad vuelve de a poco, de la ventana hacia afuera.
    const back = (t) => { const e = (x) => { const q = clamp(x); return q * q * (3 - 2 * q); }; for (const q of film.order) eng.set({ lot: q.l, lit: 0.75 * e((t - 5.7 - (q.at - 5.15) * 1.7) / 0.8) * (1 - e((t - CUT + 0.12 + (q.at - 5.15) * 0.12) / 0.14)) }); eng.set({ far: 0.7 * e((t - 6.4) / 1.8) * (1 - e((t - CUT + 0.1) / 0.2)) }); };
    const c = cv.getContext('2d'); let was = when(0);
    window.shot = async (t, n) => {
      if (t < CUT + 0.4) {
      const now = when(t), dt = Math.max(1e-4, now - was); was = now; film.t = now; film.frame(0); if (t > 5.5) back(t); eng.film(n, dt, (k) => { eng.cam.jump(view(t + (k * 0.5) / FPS)); });
      c.globalAlpha = 1; c.drawImage(city, 0, 0, o.w, o.h); wash(c, t); }
      if (t > CUT - 0.05) {
        const m = eng.cam.shot(o.w, o.h).VP, at = (x, y) => { const w = m[3] * x + m[7] * y + m[11] * 6.6 + m[15]; return [((m[0] * x + m[4] * y + m[8] * 6.6 + m[12]) / w * 0.5 + 0.5) * o.w, (0.5 - (m[1] * x + m[5] * y + m[9] * 6.6 + m[13]) / w * 0.5) * o.h]; };
        c.fillStyle = '#000'; c.globalAlpha = clamp((t - CUT) / 0.24); c.fillRect(0, 0, o.w, o.h); c.globalAlpha = clamp((t - CUT + 0.05) / 0.24); goma(c, t - CUT, at); c.globalAlpha = 1;
      }
      const b = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.97)), u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
    };
  }, { o, FPS, CUT, beats: BEATS, glyphs: WORD.map((l) => LETTERS[l]) });
  const shot = async (t, n = PASSES) => Buffer.from(await page.evaluate(([t, n]) => window.shot(t, n), [t, n]), 'base64'), t0 = Date.now();
  if (sheet) { for (const [i, t] of (args.includes('goma') ? [8.2, 8.34, 8.42, 8.5, 8.6, 8.72, 8.85, 8.98, 9.1, 9.2, 9.35, 9.5, 9.65, 9.8, 9.86, 9.95, 10.05, 10.2, 10.5, 12.5] : [1.4, 3.2, 4.5, 5.6, 7.4, 8.2, 9.4, 12.5]).entries()) { for (let q = i && args.includes('goma') ? 0 : 4; q > 0; q--) await shot(Math.max(0, t - q * 0.12), 1); writeFileSync(`.tmp/ap/gruas-${name}-${i}.jpg`, await shot(t)); } console.log(name, Date.now() - t0, 'ms'); await page.close(); continue; }
  const file = `${OUT}/apagon-logo-${name}.mp4`, ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', wav, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < Math.round(LEN * FPS); f++) if (!ff.stdin.write(await shot(f / FPS))) await new Promise((r) => { ff.stdin.once('drain', r); });
  ff.stdin.end(); await new Promise((r, no) => { ff.on('close', (q) => { if (q) no(new Error(`ffmpeg ${q}`)); else r(); }); }); console.log(name, ((Date.now() - t0) / 1000).toFixed(0), 's'); await page.close();
}
await Promise.race([browser.close(), new Promise((r) => { setTimeout(r, 2500); })]); process.exit(0);
