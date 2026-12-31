// Graba un pedazo de DAKART en campo abierto, con su sonido de verdad: la largada desde la cabina y el carro buscando su propio camino, lejos de las rutas de los demás.
// Uso: node scripts/dakart-rumbo.mjs CARPETA NOMBRE ['{"mapa":"rally3","semilla":4}'] [fotos]
//   Antes: el juego en http://localhost:5199 (en apps/screen: npx vite --configLoader runner --port 5199 --strictPort). W H FPS CALIDAD cambian la medida; con H mayor que W sale vertical y se acomoda solo. FPS tiene que dividir a 60.
//   fija: todo desde una sola vista del juego (cabina, cerca, lejos, capo).
//   sonido en vez de fotos: solo el .wav, sin dibujar.
//   fotos: en vez del video, dos imágenes por plano y por dónde pasó. Sale NOMBRE.mp4, NOMBRE.wav (solo el sonido) y NOMBRE.json (en qué segundo cae cada número de la cuenta).
/* global __derrape, cinta, paso */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const [dir, nombre, que = '{}', fotos] = process.argv.slice(2), T = { mapa: 'rally3', carro: 'colibri', semilla: 4, azar: 1, vuelta: 5, ...JSON.parse(que) };
const { W = 1920, H = 1080, FPS = 60, CALIDAD = 'alta' } = process.env, SALTO = 60 / FPS, t0 = Date.now(), RAIZ = path.resolve(import.meta.dirname, '..').replace(/\\/g, '/');
/** Los planos, por segundo de carrera. `letras`: con el tablero del juego. `ve`: mirando desde el carro. Los demás ponen la cámara con lo que se sabe del ensayo. */
const PLANOS = [
  { a: -9, ve: 'cabina', letras: true },
  { a: 2.4, cam: (t, k, u) => ({ eye: k.junto(12 + 4 * u, 2.4 - 1.3 * u, -4.5 + 3 * u), look: k.junto(-6, 1, 0), fov: 0.88 }) },
  { a: 5.6, ve: 'cerca', letras: true },
  { a: 10.5, cam: (t, k, u) => ({ eye: k.junto(-13 - 9 * u, 4.5 + 3 * u, 9 - 5 * u), look: k.junto(20, 1.5, 0), fov: 0.85 }) },
  { a: 15.5, ve: 'cabina', letras: true },
  { a: 20.5, cam: (t, k) => ({ eye: k.por(22.6, -4.5, 0.45), look: k.sigue(0.7), fov: 0.8 }) },
  { a: 24.5, cam: (t, k, u) => ({ eye: k.junto(4 - 7 * u, 1.1, 8.5), look: k.junto(1 - u, 0.8, 0), fov: 0.85 }) },
  { a: 29, ve: 'lejos', letras: true },
  { a: 34.5, cam: (t, k, u) => ({ eye: k.junto(15 - 5 * u, 1.6, 4 - 7 * u), look: k.junto(-3, 0.8, 0), fov: 0.8 }) },
  { a: 39, cam: (t, k) => ({ eye: k.por(41.3, 6, 0.6), look: k.sigue(0.6), fov: 0.75 }) },
  { a: 43, cam: (t, k, u) => ({ eye: k.junto(-16 - 40 * u * u, 3 + 13 * u * u, -8 - 14 * u), look: k.junto(14, 2, 0), fov: 0.85 }) },
];
const FIN = T.fin ?? 50;
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
const p = await (await b.newContext({ viewport: { width: +W, height: +H } })).newPage();
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.addInitScript(([azar, largo]) => {
  window.siembra = () => { let a = azar * 7919; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  window.siembra();
  // El audio del juego se calcula aparte: avanza un cuadro cada vez que avanza la carrera.
  const Off = window.OfflineAudioContext;
  window.AudioContext = function () { const c = new Off(2, 48000 * largo, 48000); Object.defineProperty(c, 'state', { get: () => 'running' }); window.cinta = c; return c; };
}, [T.azar, FIN + 20]);
await p.goto('http://localhost:5199/invitados/derrape/index.html', { waitUntil: 'commit', timeout: 60000 });
await p.waitForFunction(() => !!window.__derrape, null, { timeout: 60000 });
await p.addStyleTag({ content: '#intro,#hud-help,#load{display:none!important} body.limpia>*:not(#view){display:none!important}' });
// En vertical el tablero ancho tapa el carro: se queda lo que se lee de una mirada, lejos de los bordes.
if (+H > +W) await p.addStyleTag({ content: '#hud-chart,#hud-plan,#hud-chips,#hud-dash .bar,#hud-top,#hud-radio{display:none!important} #hud-place{left:7vw;top:8vh;font-size:6vh} #hud-time{right:7vw;top:9.2vh} #hud-compass{top:17vh;width:86vw;max-width:none} #hud-cap{white-space:nowrap;font-size:1.8vh} body:not(.fuera) #hud-dash{display:none} #hud-dash{right:19vw;width:62vw;bottom:auto;top:25vh} #hud-speed{justify-content:center} #count{font-size:22vh} #count.go{font-size:15vh}' });
// El ensayo se guarda: mientras no cambien la etapa ni la forma de manejar, sirve para la siguiente grabación.
const memoria = path.join(dir, `${nombre}-ensayo.json`), clave = JSON.stringify([T.mapa, T.carro, T.semilla, T.azar, T.vuelta, T.tope, T.salta, T.calma, FIN]), antes = fs.existsSync(memoria) ? JSON.parse(fs.readFileSync(memoria, 'utf8')) : null, visto = antes?.clave === clave ? antes : null;
const info = await p.evaluate(async ([T, planos, FIN, RAIZ, CALIDAD, guardado]) => {
  const g = __derrape, M = `/@fs/${RAIZ}/packages/games/derrape/`, [C, Wd, U] = await Promise.all(['career.ts', 'world.ts', 'util.ts'].map((f) => import(M + f)));
  const lista = planos.map((q) => ({ ...q, cam: q.cam && (0, eval)(`(${q.cam})`) })), clamp = (v, a, z) => Math.max(a, Math.min(z, v));
  Object.assign(g.settings, { opening: false, radio: false, voice: false }); g.setPreset('minima'); g.manual(true);
  const sale = async () => {
    window.siembra(); g.career = Object.assign(C.newCareer(T.carro), { stage: +/^rally(\d+)$/.exec(T.mapa)[1] - 1 });
    await g.start('rally', T.mapa, { seed: T.semilla, again: true }); const r = g.race; r.tale = null; r.time = -3.35; return r;
  };
  let r = await sale(); const w = r.track.world, me0 = r.racers[0].car, rutas = [r.track, ...(r.track.ways ?? [])];
  // La ruta propia: la más barata hasta el hito, donde pesan la cuesta, el agua, las piedras, un azar suave y, sobre todo, pasar por donde pasan los demás.
  const D = 20, N = Math.floor(8000 / D), lado = N * D / 2, id = (x, z) => [clamp(Math.round((x + lado) / D), 1, N - 2), clamp(Math.round((z + lado) / D), 1, N - 2)], X = (i) => i * D - lado;
  const alto = new Float32Array(N * N), pesa = new Float32Array(N * N).fill(1); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) alto[j * N + i] = Wd.worldY(w, X(i), X(j));
  const dado = U.rng(T.vuelta), G = Array.from({ length: 1681 }, () => dado()), nube = (x, z) => { const a = (x + lado) / 210, b2 = (z + lado) / 210, i = Math.floor(a), j = Math.floor(b2), s = (q) => q * q * (3 - 2 * q), u = s(a - i), v = s(b2 - j), q = (m, n) => G[(((j + n) % 41) * 41 + ((i + m) % 41))]; return (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { pesa[j * N + i] += 5 * nube(X(i), X(j)) ** 2; if (alto[j * N + i] < w.waterY + 1) pesa[j * N + i] = 1e6; }
  for (const t of rutas) for (let n = 0; n < t.n; n += 8) { const [i, j] = id(t.x[n], t.z[n]); for (let b2 = -5; b2 <= 5; b2++) for (let a = -5; a <= 5; a++) { const q = (j + b2) * N + i + a; if (q >= 0 && q < N * N) pesa[q] += 0.35 * Math.exp(-(a * a + b2 * b2) / 9); } }
  for (const q of w.plots.flat()) { const [i, j] = id(q.x, q.z); pesa[j * N + i] += 1.5; }
  const h0 = Math.atan2(r.track.x[8] - r.track.x[0], r.track.z[8] - r.track.z[0]), de = [me0.x + Math.sin(h0) * 90, me0.z + Math.cos(h0) * 90], [i0, j0] = id(...de), hito = w.hitos[0], [i1, j1] = id(hito.x, hito.z);
  const costo = new Float32Array(N * N).fill(Infinity), viene = new Int32Array(N * N).fill(-1), cola = [[0, j0 * N + i0]]; costo[j0 * N + i0] = 0;
  const mete = (e) => { cola.push(e); let k = cola.length - 1; while (k) { const q = (k - 1) >> 1; if (cola[q][0] <= cola[k][0]) break; [cola[q], cola[k]] = [cola[k], cola[q]]; k = q; } }, saca = () => { const e = cola[0], z = cola.pop(); if (cola.length) { cola[0] = z; let k = 0; for (;;) { let q = 2 * k + 1; if (q >= cola.length) break; if (q + 1 < cola.length && cola[q + 1][0] < cola[q][0]) q++; if (cola[k][0] <= cola[q][0]) break; [cola[q], cola[k]] = [cola[k], cola[q]]; k = q; } } return e; };
  while (cola.length) { const [c, q] = saca(); if (c > costo[q]) continue; if (q === j1 * N + i1) break; const i = q % N, j = (q - i) / N; for (let b2 = -1; b2 <= 1; b2++) for (let a = -1; a <= 1; a++) { if ((!a && !b2) || i + a < 1 || j + b2 < 1 || i + a > N - 2 || j + b2 > N - 2) continue; const m = q + b2 * N + a, L = D * Math.hypot(a, b2), cuesta = Math.abs(alto[m] - alto[q]) / L, z = c + L * (pesa[m] + 60 * Math.max(0, cuesta - 0.16) ** 1.3 + (cuesta > 0.5 ? 60 : 0)); if (z < costo[m]) { costo[m] = z; viene[m] = q; mete([z, m]); } } }
  let puntos = []; for (let q = j1 * N + i1; q >= 0; q = viene[q]) puntos.push([X(q % N), X(Math.floor(q / N))]); puntos.reverse(); puntos = [[me0.x, me0.z], [me0.x + Math.sin(h0) * 45, me0.z + Math.cos(h0) * 45], ...puntos];
  // En pasos iguales y sin esquinas.
  const fina = []; for (let n = 1; n < puntos.length; n++) { const [a, c] = puntos[n - 1], [e, f] = puntos[n], L = Math.hypot(e - a, f - c), k = Math.max(1, Math.round(L / 4)); for (let m = 0; m < k; m++) fina.push([a + ((e - a) * m) / k, c + ((f - c) * m) / k]); }
  for (let v = 0; v < 60; v++) for (let n = 1; n < fina.length - 1; n++) for (const e of [0, 1]) fina[n][e] += ((fina[n - 1][e] + fina[n + 1][e]) / 2 - fina[n][e]) * 0.7;
  const F = fina.length, vel = fina.map((q, n) => { const a = fina[Math.max(0, n - 3)], z = fina[Math.min(F - 1, n + 3)], h1 = Math.atan2(q[0] - a[0], q[1] - a[1]), h2 = Math.atan2(z[0] - q[0], z[1] - q[1]), giro = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))) / 12, y = (m) => { const o = fina[clamp(m, 0, F - 1)]; return Wd.worldY(w, o[0], o[1]); }, lomo = Math.max(1e-5, (2 * y(n) - y(n - 4) - y(n + 4)) / 256); return Math.min(T.tope ?? 37, Math.sqrt(8 / Math.max(1e-4, giro)), Math.sqrt((T.salta ?? 15) / lomo)); });
  for (let n = F - 2; n >= 0; n--) vel[n] = Math.min(vel[n], Math.sqrt(vel[n + 1] ** 2 + 2 * 3.2 * 4));
  let va = 0; const calma = Math.round((T.calma ?? 1.9) * 60), maneja = (r) => {
    const c = r.racers[0].car, v = Math.max(3, Math.hypot(c.vx, c.vz)); for (let m = va, d = Infinity; m < Math.min(F, va + 40); m++) { const q = Math.hypot(fina[m][0] - c.x, fina[m][1] - c.z); if (q < d) { d = q; va = m; } }
    const [ex, ez] = eje(c), em = Math.hypot(ex, ez) || 1, fx = ex / em, fz = ez / em, q = fina[Math.min(F - 1, va + Math.round((7 + v * 0.5) / 4))], dx = q[0] - c.x, dz = q[1] - c.z, dist = Math.hypot(dx, dz) || 1, ang = Math.atan2(dx * fz - dz * fx, dx * fx + dz * fz);
    let quiere = Infinity; for (let m = 0; m < 5; m++) quiere = Math.min(quiere, vel[Math.min(F - 1, va + Math.round((v * (0.1 + m * 0.13)) / 4))]);
    return { ...lee(), steer: clamp((Math.atan((2 * c.spec.base * Math.sin(ang)) / dist) / giroMax(c, v)) * 1.7 - c.wy * 0.05, -1, 1), gas: r.time < 0 ? (r.time > -1.1 ? 0.75 : r.time > -2.4 && r.time < -2.1 ? 0.6 : 0) : v < quiere ? 1 : v < quiere + 1 ? 0.35 : 0, brake: r.time > 0 && v > quiere + 2 ? clamp((v - quiere) / 7, 0.2, 1) : 0, hand: false, nitro: false };
  };
  const Ph = await import(M + 'physics.ts'), giroMax = (c, v) => Ph.steerMax(c.spec, v), ejes = new Float64Array(9), eje = (c) => { Ph.axes(c, ejes); return [ejes[6], ejes[8]]; }, lee = () => ({ ...r.racers[0].input });
  g.pilot(maneja);
  // El ensayo: la misma carrera, sin grabar, para saber por dónde va a pasar.
  const via = guardado?.via ?? [], cuento = guardado?.cuento ?? [], ensayo = guardado ? 0 : Math.round((FIN + 3.35) * 60), { draw } = g.renderer; let cerca = guardado?.cerca ?? 0;
  g.renderer.draw = () => undefined;
  if (ensayo) for (let i = 0; i < calma; i++) { r.time = -3.35; g.step(1 / 60); }
  for (let n = 0; n < ensayo; n++) { g.step(1 / 60); const c = r.racers[0].car; via.push([c.x, c.y, c.z]); if (n % 60) continue; const lejos = Math.min(...rutas.map((t) => { let d = 1e9; for (let m = 0; m < t.n; m += 6) d = Math.min(d, Math.hypot(t.x[m] - c.x, t.z[m] - c.z)); return d; })); if (n % 120 === 0) cuento.push([+r.time.toFixed(1), Math.round(Math.hypot(c.vx, c.vz) * 3.6), Math.round(lejos), Math.round(r.racers[0].health), +c.y.toFixed(0), Math.round(Math.min(...r.racers.slice(1).map((a) => Math.hypot(a.car.x - c.x, a.car.z - c.z))))]); cerca = Math.max(cerca, lejos); }
  g.renderer.draw = draw; window.ensayo = { via, cuento, cerca };
  va = 0; g.pilot(null); dispatchEvent(new PointerEvent('pointerdown', { button: 2 })); r = await sale(); for (let i = 0; i < 100 && !g.sound; i++) await new Promise((ok) => setTimeout(ok, 50)); g.pilot(maneja);
  const mio = r.racers[0].car, en = (s) => via[clamp(Math.round((s + 3.35) * 60), 1, via.length - 2)];
  let hx = Math.sin(h0), hz = Math.cos(h0), y0 = mio.y, ojo = null, plano = null, n = 0, espera = calma; const cuenta = [];
  const piso = (q, y) => [q[0], Math.max(q[1], Wd.worldY(w, q[0], q[2]) + y), q[2]];
  const k = { sigue: (y) => { const q = [mio.x, mio.y + y, mio.z], z = 1 - Math.exp(-1 / 60 / 0.07); ojo = ojo ? ojo.map((v, i) => v + (q[i] - v) * z) : q; return ojo; },
    por: (s, l, y) => { const a = en(s - 0.05), c = en(s), z = en(s + 0.05), m = Math.hypot(z[0] - a[0], z[2] - a[2]) || 1, x = c[0] + ((z[2] - a[2]) / m) * l, q = c[2] - ((z[0] - a[0]) / m) * l; return [x, Wd.worldY(w, x, q) + y, q]; },
    junto: (f, y, l) => piso([mio.x + hx * f + hz * l, y0 + y, mio.z + hz * f - hx * l], 0.7) };
  g.listen((e) => { if (e.type === 'cuenta') cuenta.push([e.n, +(n / 60).toFixed(3)]); });
  const alarmas = new Map(); let num = 1e6, hora = 0; const quita = window.clearTimeout.bind(window);
  const relojes = () => { window.setTimeout = (f, ms = 0, ...a) => { alarmas.set(++num, [hora + ms, () => f(...a)]); return num; }; window.clearTimeout = (q) => { if (!alarmas.delete(q)) quita(q); }; };
  g.setPreset(CALIDAD); g.stage.seated = true; relojes();
  window.paso = async (foto, sonido, dibuja = true) => {
    g.renderer.draw = dibuja ? draw : () => undefined;
    // Antes de la cuenta hay un respiro: el reloj espera mientras quien maneja mira a los lados.
    if (espera > 0) { espera--; r.time = -3.35; }
    const t = r.time, s = n / 60, q = T.fija ? (window.unica ??= { a: -9, ve: T.fija, letras: true }) : lista.findLast((z) => t >= z.a), u = clamp((t - q.a) / ((lista[lista.indexOf(q) + 1]?.a ?? FIN) - q.a), 0, 1);
    const v = Math.hypot(mio.vx, mio.vz); if (v > 3) { const z = 1 - Math.exp(-3 / 60); hx += (mio.vx / v - hx) * z; hz += (mio.vz / v - hz) * z; const m = Math.hypot(hx, hz); hx /= m; hz /= m; } y0 += (mio.y - y0) * (1 - Math.exp(-5 / 60));
    if (q !== plano) { plano = q; ojo = null; document.body.classList.toggle('limpia', !q.letras); document.body.classList.toggle('fuera', q.ve !== 'cabina'); if (q.ve) { g.stage.tv = null; g.stage.view = q.ve; g.sound.ear = null; g.stage.reset?.(); } }
    if (q.cam) {
      const c = q.cam(t, k, u), e = [mio.x, y0 + 1, mio.z];
      // En vertical cabe menos a los lados: se mira más al carro, y lo que estaba muy cerca se aleja.
      if (innerHeight > innerWidth) { c.look = c.look.map((v, i) => v + (e[i] - v) * 0.7); if (Math.hypot(...c.eye.map((v, i) => v - e[i])) < 11) c.eye = piso(c.eye.map((v, i) => e[i] + (v - e[i]) * 1.3), 0.7); }
      const d = [c.look[0] - c.eye[0], c.look[2] - c.eye[2]], m = Math.hypot(...d) || 1; g.stage.tv = { who: 0, cam: 'dron', ...c }; g.sound.ear = { x: c.eye[0], y: c.eye[1], z: c.eye[2], fx: d[0] / m, fz: d[1] / m };
    }
    // La cabeza: a la izquierda, a la derecha y al frente antes de salir; después, una mirada corta a cada lado.
    g.stage.aim = t < 0 ? (s < 0.7 ? 0 : s < 2.1 ? 1.25 : s < 3.6 ? -1.15 : 0) : q.ve === 'cabina' && t > 16.6 ? (t < 17.6 ? 0.7 : t > 18.4 && t < 19.4 ? -0.7 : 0) : 0;
    g.step(1 / 60); n++; hora += 1000 / 60; for (const [z, [cuando, f]] of [...alarmas]) if (hora >= cuando) { alarmas.delete(z); f(); }
    for (const x of document.getAnimations()) { if (x.playState === 'running') { x.pause(); x.mio ??= 0; } if (x.mio === undefined) continue; x.mio += 1000 / 60; const fin = x.effect.getComputedTiming().endTime; if (x.mio >= fin) x.finish(); else x.currentTime = x.mio; }
    const img = foto && !q.letras ? document.querySelector('#view').toDataURL('image/jpeg', 0.94).split(',')[1] : '';
    if (sonido) { const paro = cinta.suspend(n / 60); if (n === 1) window.fin = cinta.startRendering(); else cinta.resume(); await paro; }
    window.desvio = Math.max(window.desvio ?? 0, Math.hypot(mio.x - en(r.time)[0], mio.z - en(r.time)[2]));
    return [r.time, img, lista.indexOf(q)];
  };
  window.cuenta = cuenta;
  return { metros: fina.length * 4, 'lo más lejos de otra ruta': Math.round(cerca), 'segundo, km/h, metros a la ruta más cercana, salud, altura, metros al rival más cercano': cuento.join(' | ') };
}, [T, PLANOS.map((q) => ({ ...q, cam: q.cam && q.cam.toString() })), FIN, RAIZ, CALIDAD, visto]);
fs.writeFileSync(memoria, JSON.stringify({ clave, ...(await p.evaluate(() => window.ensayo)) }));
console.log(JSON.stringify(info, null, 1), Math.round((Date.now() - t0) / 1000) + ' s');
if (fotos === 'fotos') {
  const donde = PLANOS.flatMap((q, i) => { const z = PLANOS[i + 1]?.a ?? FIN; return i ? [q.a + (z - q.a) * 0.3, q.a + (z - q.a) * 0.75] : [-3.34, -2.9, -2.2, -1, 0.1, 1.6]; }); let i = 0; await p.evaluate(() => { window.ya = 0; });
  while (i < donde.length) { const x = await p.evaluate(async (hasta) => { let x; do x = await paso(false, false, false); while (x[0] < hasta - 0.12 || (hasta < -3 && ++window.ya < 90)); for (let i = 0; i < 6; i++) x = await paso(true, false); return x; }, donde[i]); fs.writeFileSync(path.join(dir, `${nombre}-${String(i++).padStart(2, '0')}.jpg`), x[1] ? Buffer.from(x[1], 'base64') : await p.screenshot({ type: 'jpeg', quality: 90 })); }
} else {
  const mudo = path.join(dir, `${nombre}-mudo.mp4`), crudo = path.join(dir, `${nombre}.f32`), wav = path.join(dir, `${nombre}.wav`);
  const f = fotos ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', mudo], { stdio: ['pipe', 'inherit', 'inherit'] });
  let cuadros = 0;
  for (;;) {
    if (!f) { const x = await p.evaluate(async () => { let x; for (let i = 0; i < 60; i++) x = await paso(false, true, false); return x; }); cuadros += +FPS; if (x[0] >= FIN) break; continue; }
    let x; for (let i = 0; i < SALTO; i++) x = await p.evaluate((f) => paso(f, true), i === SALTO - 1);
    if (!f.stdin.write(x[1] ? Buffer.from(x[1], 'base64') : await p.screenshot({ type: 'jpeg', quality: 93 }))) await new Promise((r) => f.stdin.once('drain', r));
    if (++cuadros % 600 === 0) console.log(cuadros / FPS + ' s de video', Math.round((Date.now() - t0) / 1000) + ' s'); if (x[0] >= FIN) break;
  }
  if (f) { f.stdin.end(); await new Promise((r) => f.on('close', r)); }
  const b64 = await p.evaluate(async (n) => { cinta.resume(); const buf = await window.fin, out = new Float32Array(n * 2); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) out[i * 2 + c] = d[i] ?? 0; } const u = new Uint8Array(out.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, Math.round((cuadros / FPS) * 48000));
  fs.writeFileSync(crudo, Buffer.from(b64, 'base64')); fs.writeFileSync(path.join(dir, `${nombre}.json`), JSON.stringify(await p.evaluate(() => window.cuenta)));
  const corre = (...a) => new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' }).on('close', r));
  await corre('-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', crudo, '-af', 'alimiter=limit=0.9:level=false', wav); if (f) await corre('-i', mudo, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', path.join(dir, `${nombre}.mp4`)); if (f) fs.rmSync(mudo); fs.rmSync(crudo);
}
console.log(nombre, 'se apartó del ensayo', (await p.evaluate(() => window.desvio)).toFixed(2), 'm ·', Math.round((Date.now() - t0) / 1000) + ' s'); await Promise.race([b.close(), new Promise((r) => setTimeout(r, 2500))]); process.exit(0);
