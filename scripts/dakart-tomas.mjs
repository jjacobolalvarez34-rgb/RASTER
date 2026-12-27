// Graba tomas de DAKART cuadro por cuadro (salen fluidas en cualquier PC), jugadas por el piloto, con cámaras que el juego no tiene.
// Uso: node scripts/dakart-tomas.mjs CARPETA [toma,toma|todas] [foto]   · foto: tres imágenes por toma en vez del video (EN=0.4,0.5,0.6 dice en qué parte); con las de ensayo, siempre a 60 cuadros
//   Antes: el juego en http://localhost:5199 (npx vite en apps/screen). W=1920 H=1080 FPS=60 CALIDAD=alta cambian la medida. Sin sonido.
/* global __derrape, cuadro, acabo */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const [dir, cuales = 'todas', foto] = process.argv.slice(2), { W = 1920, H = 1080, FPS = 60, CALIDAD = 'alta' } = process.env, RAIZ = path.resolve(import.meta.dirname, '..').replace(/\\/g, '/');
/** ensayo: primero se corre sin grabar, para saber por dónde pasa el carro (k.paso: a los tantos segundos, tantos metros a un lado) · mapa · en: metros de la ruta · v: con qué velocidad arranca · filas: [metros detrás, a qué lado] de cada rival · cam: la cámara (t en segundos, u de 0 a 1). */
const DESDE_ARRIBA = (t, u, k) => ({ cam: 'dron', eye: k.junto(-6, 30 - 5 * u, 0), look: k.junto(1, 0, 0), fov: 0.8 });
const TOMAS = {
  'piso-pueblo': { mapa: 'rally1', hito: [3, -150], v: 24, seg: 7, ensayo: true, filas: [[11, 2], [22, -2], [34, 1], [46, -1]], cam: (t, u, k) => ({ cam: 'via', eye: k.paso(3.4, 2.3, 0.4), look: k.sigue(0.7, 0.55), fov: 0.95 }) },
  'piso-duna': { mapa: 'duna', en: 1500, v: 34, seg: 7, ensayo: true, filas: [[12, 2], [24, -2], [37, 1], [50, -1]], cam: (t, u, k) => ({ cam: 'via', eye: k.paso(3.2, -2, 0.3), look: k.paso(2.3, 0, 0.9), fov: 1.05 }) },
  // Desde arriba, la arena de la duna deja ver el suelo repetido: por eso estas van en pistas.
  'arriba-canon': { mapa: 'canon', en: 600, v: 32, seg: 6, filas: [[-13, 3], [-25, -3], [13, -3], [25, 3]], cam: DESDE_ARRIBA },
  'arriba-selva': { mapa: 'selva', en: 600, v: 32, seg: 6, filas: [[-13, 3], [-25, -3], [13, -3], [25, 3]], cam: DESDE_ARRIBA },
  'arriba-volcan': { mapa: 'volcan', en: 600, v: 32, seg: 6, filas: [[-13, 3], [-25, -3], [13, -3], [25, 3]], cam: DESDE_ARRIBA },
  'arriba-costa': { mapa: 'costa', en: 600, v: 32, seg: 6, filas: [[-13, 3], [-25, -3], [13, -3], [25, 3]], cam: DESDE_ARRIBA },
  'arriba-nieve': { mapa: 'rally2', en: 2600, v: 30, seg: 8, filas: [[-13, 4], [-26, -4], [12, -5], [25, 3]], cam: (t, u, k) => ({ cam: 'dron', eye: k.junto(-34 + 10 * u, 30, 14 - 28 * u), look: k.junto(4, 0, 0), fov: 0.8 }) },
  'helicoptero': { mapa: 'rally3', en: 900, v: 36, seg: 10, filas: [[-15, 4], [13, -5], [27, 3], [40, -2]], cam: (t, u, k) => { const a = 2.6 - 2.4 * u; return { cam: 'dron', eye: k.junto(-Math.cos(a) * -24, 9 - 3 * u, Math.sin(a) * 24), look: k.junto(0, 0.8, 0), fov: 0.72 }; } },
  'lado': { mapa: 'travesia', en: 1100, v: 36, seg: 7, filas: [[4, -5], [-9, -8], [20, 3]], cam: (t, u, k) => ({ cam: 'lado', eye: k.junto(3 - 5 * u, 0.9, innerWidth < innerHeight ? 11 : 7), look: k.junto(0.6 - 1.2 * u, 0.75, 0), fov: 0.85 }) },
  'de-frente': { mapa: 'nevado', en: 1800, v: 32, seg: 8, filas: [[10, 3.4], [19, -3.4], [31, 2]], cam: (t, u, k) => ({ cam: 'dron', eye: k.junto(15 - 6 * u, 1.5, 2.5 - 4 * u), look: k.junto(-3, 0.9, 0), fov: 0.8 }) },
  'ciudad': { mapa: 'ciudad', en: 500, v: 34, seg: 7, ensayo: true, filas: [[12, 2.6], [25, -2.6], [40, 1]], cam: (t, u, k) => ({ cam: 'via', eye: k.paso(3.1, 2.4, 0.45), look: k.sigue(0.8, 0.5), fov: 0.95 }) },
  'transmision': { mapa: 'travesia', en: 700, v: 30, seg: 14, antes: 2, filas: [[12, 3], [26, -3], [42, 2]], tele: true },
  // salto: el número de la rampa; se arranca 85 metros antes y la cámara espera donde cae el carro.
  'salto-costa': { mapa: 'costa', salto: 0, v: 27, seg: 5, filas: [[10, 2.5], [21, -2.5], [33, 1]], cam: (t, u, k) => ({ cam: 'via', eye: k.lugar(k.rampa + 15, 3.4, 0.5), look: k.sigue(0.6, 0.35), fov: 1 }) },
  'salto-volcan': { mapa: 'volcan', salto: 0, v: 27, seg: 5, filas: [[10, 2.5], [21, -2.5], [33, 1]], cam: (t, u, k) => ({ cam: 'via', eye: k.lugar(k.rampa + 9, -6.5, 0.6), look: k.sigue(0.5, 0.35), fov: 1.05 }) },
  'salida': { mapa: 'canon', seg: 8, parrilla: true, filas: [], cam: (t, u, k) => ({ cam: 'via', eye: k.lugar(k.s0 + 13, 0.3, 0.5 + 0.25 * t), look: k.lugar(k.s0 - 9, 0, 0.9), fov: 0.75 }) },
  'persigue': { mapa: 'canon', en: 1250, v: 34, seg: 7, filas: [[-10, 3], [-21, -3], [-34, 2], [11, 2]], cam: (t, u, k) => ({ cam: 'dron', eye: k.junto(-7.5 + 2 * u, 1.5 + 0.8 * u, 2.6 - 5 * u), look: k.junto(8, 0.7, 0), fov: 0.95 }) },
  'rueda': { mapa: 'selva', en: 900, v: 30, seg: 6, filas: [[-9, 3], [-20, -3], [10, 3]], cam: (t, u, k) => ({ cam: 'dron', eye: k.junto(-3.6, 0.55, 2.1), look: k.junto(6, 0.55, 0.5), fov: 1 }) },
  'de-frente-ciudad': { mapa: 'ciudad', en: 1100, v: 34, seg: 7, filas: [[8, 3], [16, -3], [27, 2], [38, -2]], cam: (t, u, k) => ({ cam: 'dron', eye: k.junto(11 - 3 * u, 1.1, -2 + 4 * u), look: k.junto(-4, 0.9, 0), fov: 0.85 }) },
  // De la salida a la meta como la muestra la transmisión: unos veinte minutos grabando. No entra en "todas".
  'carrera': { mapa: 'canon', seg: 200, entera: true, filas: [], tele: true },
};
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
  for (const n of cuales === 'todas' ? Object.keys(TOMAS).filter((n) => !TOMAS[n].entera) : cuales.split(',')) {
    const T = TOMAS[n], t0 = Date.now(), p = await (await b.newContext({ viewport: { width: +W, height: +H } })).newPage(); p.on('pageerror', (e) => console.log(n, 'ERROR', e.message));
    await p.goto('http://localhost:5199/invitados/derrape/index.html', { waitUntil: 'commit', timeout: 60000 }); await p.waitForFunction(() => !!window.__derrape, null, { timeout: 60000 });
    if (!T.tele) await p.addStyleTag({ content: 'body>*:not(#view){display:none!important}' });
    const info = await p.evaluate(async ([T, cam, q, RAIZ]) => {
      const g = __derrape, M = `/@fs/${RAIZ}/packages/games/derrape/`, [C, K, R] = await Promise.all(['career.ts', 'track.ts', 'race.ts'].map((f) => import(M + f))), putCar = R.putCar ?? (await import(M + 'physics.ts')).putCar;
      g.settings.opening = false; g.setPreset(q); g.manual(true); g.pilot(0.9); const rally = /^rally(\d+)$/.exec(T.mapa);
      if (rally) { const c = C.newCareer('colibri'); c.stage = +rally[1] - 1; g.career = c; }
      const sale = async () => {
        await g.start(rally ? 'rally' : 'libre', T.mapa, { seed: 4, again: true }); const r = g.race, t = r.track; r.tale = null; if (T.entera) return { r, t, s0: 0 }; if (T.parrilla) return { r, t, s0: Math.max(...r.racers.map((q) => q.car.s)) }; const s0 = T.salto !== undefined ? t.jumps[T.salto].at - 85 : T.hito ? t.marks[T.hito[0] - 1] + T.hito[1] : T.en;
        if (r.trek) r.trek.next = t.marks.filter((m) => m < s0).length; g.jump(s0, 0, T.v);
        T.filas.forEach(([atras, d], i) => { const q = r.racers[i + 1]; if (q) putCar(q.car, t, s0 - atras, d, T.v); }); return { r, t, s0 };
      };
      const via = [];
      if (T.ensayo) { g.setPreset('minima'); const { r } = await sale(), c = r.racers[0].car; for (let i = 0; i < 20 + T.seg * 60; i++) { g.step(1 / 60); if (i >= 20) via.push([c.x, c.y, c.z]); } g.setPreset(q); }
      const { r, t, s0 } = await sale(), yo = r.racers[0], me = yo.car, en = (s) => via[Math.max(1, Math.min(via.length - 2, Math.round(s * 60)))];
      const k = { s0, rampa: t.jumps?.[T.salto ?? 0]?.at ?? 0, lugar: (s, d, y) => { const a = K.place(t, s, d); return [a.x, a.y + y, a.z]; }, carro: (y) => [me.x, me.y + y, me.z],
        paso: (s, l, y) => { const c = en(s), a = en(s - 0.05), z = en(s + 0.05), m = Math.hypot(z[0] - a[0], z[2] - a[2]) || 1, fx = (z[0] - a[0]) / m, fz = (z[2] - a[2]) / m, x = c[0] + fz * l, w = c[2] - fx * l; return [x, Math.max(c[1] - 0.45, R.groundAt?.(t, x, w) ?? -1e9) + y, w]; } };
      // La cámara gira detrás del carro, pero más despacio, como la de una persona.
      let ojo = null; k.sigue = (y, lento) => { const q = k.carro(y), z = 1 - Math.exp(-(1 / 60) / (lento * 0.12)); ojo = ojo ? ojo.map((v, i) => v + (q[i] - v) * z) : q; return ojo; };
      // Junto al carro, pero con el rumbo suavizado: si no, la cámara tiembla con cada bache.
      let hx = Math.sin(K.place(t, s0, 0).h), hz = Math.cos(K.place(t, s0, 0).h), y0 = me.y;
      k.junto = (f, y, l) => { return [me.x + hx * f + hz * l, y0 + y, me.z + hz * f - hx * l]; };
      const f = cam && (0, eval)('(' + cam + ')'); if (T.tele) g.openTv('grande'); let i = 0;
      window.cuadro = (dt, seg, saca) => { const v = Math.hypot(me.vx, me.vz); if (v > 3) { const z = 1 - Math.exp(-dt * 3.5); hx += (me.vx / v - hx) * z; hz += (me.vz / v - hz) * z; const m = Math.hypot(hx, hz); hx /= m; hz /= m; } y0 += (me.y - y0) * (1 - Math.exp(-dt * 6));
        const s = i++ * dt; if (f) g.stage.tv = { who: 0, ...f(s, s / seg, k) }; g.step(dt); return saca ? document.querySelector('#view').toDataURL('image/jpeg', 0.94) : ''; };
      window.acabo = () => T.entera && ((yo.finish > 0 && r.time > yo.finish + 3) || !!yo.out);
      for (let j = 0; j < (T.entera || T.parrilla ? 0 : 20 + (T.antes ?? 0) * 60); j++) { cuadro(1 / 60, T.seg); } i = 0; ojo = null;
      return { rivales: r.racers.length - 1, largo: Math.round(t.length ?? 0), s0: Math.round(s0) };
    }, [{ ...T, cam: undefined }, T.cam && T.cam.toString(), CALIDAD, RAIZ]);
    const N = Math.round(T.seg * FPS), salida = path.join(dir, `dakart-${n}.mp4`), fotos = foto ? (process.env.EN ?? '0.12,0.5,0.88').split(',').map((u) => Math.round(N * u)) : null;
    const f = fotos ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', salida], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < N; i++) {
      const si = !fotos || fotos.includes(i), x = await p.evaluate(([dt, s, si]) => cuadro(dt, s, si), [1 / FPS, T.seg, si && !T.tele]); if (!si) continue;
      const buf = T.tele ? await p.screenshot({ type: 'jpeg', quality: 92 }) : Buffer.from(x.split(',')[1], 'base64');
      if (T.entera && i % 60 === 0) { if (await p.evaluate(() => acabo())) break; if (i % 600 === 0) console.log(n, i / FPS + ' s'); }
      if (fotos) fs.writeFileSync(path.join(dir, `foto-${n}-${fotos.indexOf(i)}.jpg`), buf); else if (!f.stdin.write(buf)) await new Promise((r) => f.stdin.once('drain', r));
    }
    if (f) { f.stdin.end(); await new Promise((r) => f.on('close', r)); }
    console.log(n, JSON.stringify(info), Math.round((Date.now() - t0) / 1000) + ' s'); await p.context().close();
  }
  await b.close();
})().catch((e) => { console.log(e.message); process.exit(1); });
