// El final del logo animado: el nombre plano sobre negro, hecho de goma. Cada letra es un resorte: se agacha, salta,
// cae y tiembla; la O salta de última y empuja a las vecinas. Los tiempos los usa también el sonido.
const JUMP = [0.32, 0.39, 0.46, 0.53, 0.74, 0.6], AIR = [0.46, 0.46, 0.46, 0.46, 0.74, 0.46];
/** Segundos desde que se va la ciudad: cuándo salta y cuándo cae cada letra, de izquierda a derecha. */
export const BEATS = { jump: JUMP, land: JUMP.map((t, i) => t + AIR[i]) };

/** Corre dentro de la página. `at` pasa de la fachada a la imagen; `target`, del nombre plano a la imagen. Devuelve dibujar(ctx, t, at). */
export function rubber({ faces, beats, w, h, target }) {
  const CELL = 4.8, TOP = 8 * CELL, HZ = 480, END = 5, INK = '#ece7dc', WARM = '#ffbd75', cx = (i) => -102 + i * 34;
  const area = (f) => f.reduce((s, [x, y], i) => { const [u, v] = f[(i + 1) % f.length]; return s + x * v - u * y; }, 0);
  // Todas las caras giran para el mismo lado y sus bordes van en tramos cortos, para que se doblen.
  const fine = (f) => { const g = area(f) < 0 ? [...f].reverse() : f; return g.flatMap(([x, y], i) => { const [u, v] = g[(i + 1) % g.length]; return [0, 1, 2, 3].map((k) => [x + ((u - x) * k) / 4, y + ((v - y) * k) / 4]); }); };
  const parts = faces.map((l) => l.map(fine)), box = (x0, y0, x1, y1) => { const out = []; for (let k = 0; k < 8; k++) { const a = y0 + ((y1 - y0) * k) / 8, b = y0 + ((y1 - y0) * (k + 1)) / 8 + 0.02; out.push(fine([[x0, a], [x1, a], [x1, b], [x0, b]])); } return out; };
  const O = cx(4), pane = box(O - 4.82, 2 * CELL - 0.02, O + 4.82, 6 * CELL + 0.02), bars = [...box(O - 0.34, 2 * CELL, O + 0.34, 6 * CELL), fine([[O - 4.82, 4 * CELL - 0.34], [O + 4.82, 4 * CELL - 0.34], [O + 4.82, 4 * CELL + 0.34], [O - 4.82, 4 * CELL + 0.34]])];
  // La simulación, una vez: estirón, ladeo, altura y la tilde, que va suelta.
  const N = END * HZ, S = Array.from({ length: 6 }, () => ({ s: new Float32Array(N), l: new Float32Array(N), y: new Float32Array(N), a: new Float32Array(N) })), push = [-20, -55, -80, -150, 0, 165];
  S.forEach((out, i) => {
    const j = beats.jump[i], d = beats.land[i], big = i === 4; let s = 1, vs = 0, l = 0, vl = 0, a = 0, va = 0, up = false, down = false, hit = false;
    for (let n = 0; n < N; n++) {
      const t = n / HZ, dt = 1 / HZ, air = t >= j && t < d, crouch = t >= j - 0.24 && t < j, q = (t - j) / (d - j);
      if (t >= j && !up) { up = true; vs += big ? 9.5 : 7; vl += (i - 2.5) * 9; } if (t >= d && !down) { down = true; vs = big ? -13 : -10; va = big ? 120 : 0; vl += [-34, 30, -26, 34, 0, -30][i]; } if (t >= beats.land[4] && !hit) { hit = true; vl += push[i]; vs += big ? 0 : 2.2; }
      const want = crouch ? (big ? 0.6 : 0.68) : air ? 1 + 0.16 * Math.abs(1 - 2 * q) : 1, f = crouch ? 24 : 21, z = crouch ? 0.75 : air ? 0.3 : 0.135;
      vs += (f * f * (want - s) - 2 * z * f * vs) * dt; s = Math.max(0.5, s + vs * dt); vl += (-17 * 17 * l - 2 * 0.12 * 17 * vl) * dt; l += vl * dt; va += -520 * dt * (a > 0 || va > 0 ? 1 : 0); a += va * dt; if (a < 0) { a = 0; va = va < -30 ? -va * 0.42 : 0; }
      out.s[n] = s; out.l[n] = l; out.y[n] = air ? 4 * q * (1 - q) * (big ? 46 : 21) : 0; out.a[n] = a;
    }
  });
  const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * t * (t * (6 * t - 15) + 10); };
  const lay = document.createElement('canvas'); lay.width = w; lay.height = h; const c = lay.getContext('2d'), sum = document.createElement('canvas'); sum.width = w; sum.height = h; const acc = sum.getContext('2d');
  const once = (t, at) => {
    const n = Math.max(0, Math.min(N - 1, Math.round(t * HZ))), g = ease((t - 0.1) / 1.1); c.clearRect(0, 0, w, h);
    const trace = (i, list) => {
      const q = S[i], s = q.s[n], wide = 1 + (1 / s - 1) * 0.27, belly = (1 / s - 1) * 0.14; c.beginPath();
      for (const f of list) { f.forEach(([x, y], k) => { const r = Math.min(1, y / TOP), X = cx(i) + (x - cx(i)) * (wide + belly * Math.sin(Math.PI * r)) + q.l[n] * r * r, Y = y * s + q.y[n] + (y > TOP + 1 ? q.a[n] : 0), p = at(X, Y), e = target(X, Y), u = p[0] + (e[0] - p[0]) * g, v = p[1] + (e[1] - p[1]) * g; if (k) c.lineTo(u, v); else c.moveTo(u, v); }); c.closePath(); }
    };
    c.fillStyle = INK; for (const i of [0, 1, 2, 3, 5, 4]) { trace(i, parts[i]); c.fill(); }
    trace(4, pane); c.fillStyle = WARM; c.fill(); trace(4, bars); c.fillStyle = '#000'; c.fill();
  };
  return (ctx, t, at, blur = 6) => {
    if (t < 0.05) { once(t, at); ctx.drawImage(lay, 0, 0); return; }
    acc.globalAlpha = 1; acc.fillStyle = '#000'; acc.fillRect(0, 0, w, h); for (let k = 0; k < blur; k++) { once(t + (k / blur) * (0.5 / 30), at); c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; acc.globalAlpha = 1 / (k + 1); acc.drawImage(lay, 0, 0); }
    ctx.globalCompositeOperation = 'lighten'; ctx.drawImage(sum, 0, 0); ctx.globalCompositeOperation = 'source-over';
  };
}
