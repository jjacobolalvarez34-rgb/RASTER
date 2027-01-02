// Graba la transmisión de DAKART con su sonido de verdad (motores, golpes, helicóptero y el narrador), cuadro por cuadro.
// Uso: node scripts/dakart-vivo.mjs CARPETA NOMBRE '{"mapa":"travesia","hasta":40}'
//   Antes: el juego en http://localhost:5199 (npx vite en apps/screen). W H FPS CALIDAD cambian la medida. FPS tiene que dividir a 60.
//   mapa · semilla: otra carrera · azar: otro director y otras frases · desde y hasta: segundos de carrera que se graban (la salida es el 0; en la Travesía la previa empieza antes)
//   mudos: sin los presentadores, para ponerles otras frases después
//   planos: [[segundo, cámara, carro, cuánto dura]] para dirigir a mano (sin lo último, dura hasta el siguiente) · manda: solo salen esos planos, sin que un choque se lleve la cámara · fija: una sola cámara · carro: a quién sigue · limpia: sin los letreros · seco: no graba, solo cuenta qué cámaras y qué frases salen
// Sale NOMBRE.mp4 y NOMBRE.json (cada corte, cada frase y cada cambio en la tabla, con su segundo en el video).
/* global __derrape, paso, cinta, cinta0 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const [dir, nombre, que] = process.argv.slice(2), T = { semilla: 4, azar: 1, desde: -99, hasta: 30, planos: [], ...JSON.parse(que) };
const { W = 1920, H = 1080, FPS = 60, CALIDAD = 'alta' } = process.env, SALTO = 60 / FPS, t0 = Date.now();
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
const p = await (await b.newContext({ viewport: { width: +W, height: +H } })).newPage();
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.addInitScript(([azar, largo]) => {
  // El mismo azar siempre: así se puede ensayar una transmisión y grabar esa misma.
  let a = azar * 7919; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // El audio del juego se calcula aparte: avanza un cuadro cada vez que avanza la carrera.
  const Off = window.OfflineAudioContext;
  window.AudioContext = function () { const c = new Off(2, 48000 * largo, 48000); Object.defineProperty(c, 'state', { get: () => 'running' }); window.cinta = c; return c; };
}, [T.azar, T.hasta + 40]);
await p.goto('http://localhost:5199/invitados/derrape/index.html', { waitUntil: 'commit', timeout: 60000 });
await p.waitForFunction(() => !!window.__derrape, null, { timeout: 60000 });
await p.addStyleTag({ content: T.limpia ? 'body>*:not(#view){display:none!important}' : '#tv [data-k=help],#intro{display:none!important}' });
const info = await p.evaluate(async (T) => {
  const g = __derrape; Object.assign(g.settings, { opening: false, radio: false, voice: !T.mudos });
  g.setPreset('minima'); g.manual(true); g.pilot(0.9); dispatchEvent(new PointerEvent('pointerdown', { button: 2 }));
  const rally = /^(rally|arabia)(\d+)$/.exec(T.mapa);
  if (rally) { const C = await import(`/@fs/${T.raiz}/packages/games/derrape/career.ts`); g.career = Object.assign(C.newCareer('colibri', rally[1] === 'arabia' ? 2027 : 2026), { stage: +rally[2] - 1 }); }
  await g.start(rally ? 'rally' : 'libre', T.mapa, { seed: T.semilla, again: true });
  const { byRank } = await import('/invitados/derrape/talk.ts');
  const N = await import('/invitados/derrape/narrator.ts'); for (let i = 0; i < 100 && !N.voiceTape(); i++) await new Promise((r) => setTimeout(r, 100));
  const r = g.race; r.tale = null; g.openTv('grande');
  // En el video la voz va delante: sale por su cuenta y lo demás un poco más bajo.
  const s = g.sound; s.vox.disconnect(); s.vox.gain.value = 1.9; s.vox.connect(cinta.destination); s.out.gain.value = 0.62;
  if (T.fija) { g.director.cam = T.fija; if (T.carro !== undefined) g.director.who = T.carro; g.director.cutTo(r, T.fija, T.carro ?? 0, 6); }
  const planos = [...T.planos], log = []; let n = 0, was = '', said = '', orden = ''; window.cinta0 = -1;
  const VALE = { choque: (e) => e.hard > 9, puesto: () => true, salto: () => true, vuelo: () => true, aterriza: (e) => (e.hard ?? 9) > 5, explota: () => true, poste: () => true, vuelca: () => true };
  g.listen((e) => { if (VALE[e.type]?.(e)) log.push([+(n / 60).toFixed(2), +r.time.toFixed(2), 'suceso', `${e.type} ${r.racers[e.who ?? 0]?.name ?? ''} ${Math.round(e.hard ?? 0) || ''}`]); });
  // Los letreros se mueven y se quitan con el reloj de la carrera, no con el de verdad: grabar es mucho más lento.
  const alarmas = new Map(); let num = 1e6, hora = 0;
  window.setTimeout = (f, ms = 0, ...a) => { alarmas.set(++num, [hora + ms, () => f(...a)]); return num; };
  const quita = window.clearTimeout.bind(window); window.clearTimeout = (id) => { if (!alarmas.delete(id)) quita(id); };
  const letreros = () => {
    hora += 1000 / 60;
    for (const [id, [cuando, f]] of [...alarmas]) if (hora >= cuando) { alarmas.delete(id); f(); }
    for (const x of document.getAnimations()) { if (x.playState === 'running') { x.pause(); x.mio ??= 0; } if (x.mio === undefined) continue; x.mio += 1000 / 60; const fin = x.effect.getComputedTiming().endTime; if (x.mio >= fin) x.finish(); else x.currentTime = x.mio; }
  };
  // Un paso de la carrera y el mismo pedazo de sonido.
  window.paso = async (foto) => {
    if (planos.length && r.time >= planos[0][0]) { const [a, cam, who, dura] = planos.shift(); if (T.manda) g.director.lead(r, cam, who ?? g.director.tv.who); else g.director.cutTo(r, cam, who ?? g.director.tv.who, dura ?? (planos.length ? planos[0][0] - a + 0.5 : 4)); }
    g.step(1 / 60); n++; letreros();
    // La foto va antes de esperar el sonido: después el dibujo ya se borró.
    if (foto) window.foto = document.querySelector('#view').toDataURL('image/jpeg', 0.94);
    const d = g.director?.tv, cut = d ? `${d.cam}·${r.racers[d.who].name}` : '';
    if (cut !== was) log.push([+(n / 60).toFixed(2), +r.time.toFixed(2), 'cámara', (was = cut)]);
    const tabla = byRank(r).map((i) => r.racers[i].name).join(','); if (tabla !== orden) log.push([+(n / 60).toFixed(2), +r.time.toFixed(2), 'tabla', (orden = tabla)]);
    const line = document.querySelector('#tv [data-k=text]')?.textContent ?? ''; if (line !== said && line) log.push([+(n / 60).toFixed(2), +r.time.toFixed(2), 'frase', line]); said = line;
    const paro = cinta.suspend(n / 60); if (n === 1) window.fin = cinta.startRendering(); else cinta.resume(); await paro;
    return r.time;
  };
  window.log = log;
  while (r.time < T.desde) await paso();
  window.cinta0 = n / 60;
  return { voz: !!N.voiceTape(), desde: r.time, camaras: Object.keys(g.director.constructor.list(r)).length, rivales: r.racers.map((a) => a.name) };
}, { ...T, raiz: path.resolve(import.meta.dirname, '..').replace(/\\/g, '/') });
console.log(nombre, JSON.stringify(info), Math.round((Date.now() - t0) / 1000) + ' s');
if (!T.seco) await p.evaluate((q) => __derrape.setPreset(q), CALIDAD);
const mudo = path.join(dir, `${nombre}-mudo.mp4`), wav = path.join(dir, `${nombre}.f32`);
const f = T.seco ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', mudo], { stdio: ['pipe', 'inherit', 'inherit'] });
let cuadros = 0;
for (;;) {
  const x = await p.evaluate(async ([k, foto]) => { let t; for (let i = 0; i < k; i++) t = await paso(foto && i === k - 1); return [t, foto ? window.foto : '']; }, [T.seco ? 60 : SALTO, !T.seco && T.limpia]);
  if (f) { const buf = T.limpia ? Buffer.from(x[1].split(',')[1], 'base64') : await p.screenshot({ type: 'jpeg', quality: 92 }); if (!f.stdin.write(buf)) await new Promise((r) => f.stdin.once('drain', r)); }
  cuadros++;
  if (x[0] >= T.hasta) break;
}
if (f) { f.stdin.end(); await new Promise((r) => f.on('close', r)); }
const log = await p.evaluate(() => window.log.map(([a, t, c, q]) => [+(a - cinta0).toFixed(2), t, c, q]));
fs.writeFileSync(path.join(dir, `${nombre}.json`), JSON.stringify(log, null, 0).replaceAll('],[', '],\n['));
// El sonido completo sale al terminar de calcularlo; se corta en el pedazo grabado.
const largo = T.seco ? 0 : cuadros / FPS, mono = await p.evaluate(async (largo) => {
  cinta.resume(); const buf = await window.fin, a = Math.round(cinta0 * 48000), n = Math.round((largo || 1) * 48000), out = new Float32Array(n * 2);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) out[i * 2 + c] = d[a + i] ?? 0; }
  const u = new Uint8Array(out.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
}, largo);
if (f) {
  fs.writeFileSync(wav, Buffer.from(mono, 'base64'));
  const m = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', mudo, '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', wav, '-c:v', 'copy', '-af', 'volume=-3dB,alimiter=limit=0.84:level=false', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', path.join(dir, `${nombre}.mp4`)], { stdio: 'inherit' });
  await new Promise((r) => m.on('close', r)); fs.rmSync(mudo); fs.rmSync(wav);
}
console.log(nombre, cuadros, 'cuadros', Math.round((Date.now() - t0) / 1000) + ' s');
await b.close();
