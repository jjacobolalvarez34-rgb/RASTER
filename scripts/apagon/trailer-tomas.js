/* global apagon */
// APAGÓN: las tomas del tráiler. Corre dentro de la página del juego; quien graba es trailer.mjs.
// Todo sale del motor de verdad: son ciudades jugadas por la máquina, no imágenes hechas aparte.
window.TOMAS = async () => {
  const { eng, rules, grown, play } = apagon, SIDE = 13, LOTS = 169, LX = (l) => ((l % SIDE) - 6) * 34, LZ = (l) => (Math.floor(l / SIDE) - 6) * 34;
  const mix = (a, b, t) => a + (b - a) * t, clamp = (t) => Math.max(0, Math.min(1, t)), ease = (t) => { const x = clamp(t); return x * x * (3 - 2 * x); };
  const view = (a, b, t) => { const v = {}; for (const k of ['x', 'y', 'z', 'dist', 'yaw', 'pitch', 'fov']) v[k] = mix(a[k] ?? { x: 0, y: 6, z: 0, dist: 150, yaw: 0.7, pitch: 0.4, fov: 0.5 }[k], b[k] ?? a[k] ?? { x: 0, y: 6, z: 0, dist: 150, yaw: 0.7, pitch: 0.4, fov: 0.5 }[k], t); v.ap = (a.ap ?? 0.0022) * v.dist; return v; };
  const cache = new Map(), world = (seed, months, every = 1) => { const k = `${seed}/${months}`; if (!cache.has(k)) { const w = grown(seed, months, 'aprendiz', every); w.pending = null; cache.set(k, w); } return cache.get(k); };
  const near = (l, x = 0, z = 0) => Math.hypot(LX(l) - x, LZ(l) - z), rnd = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  let city = null, turn = null;
  /** Qué tanto estorban los edificios frente a la cámara en una vista. `see` es el lote que tiene que verse. */
  const blocked = (v, see) => {
    const was = { ...eng.cam.now }; eng.cam.jump(v); let bad = 0; const hit = (p, l0) => { const x = Math.round(p[0] / 34 + 6), z = Math.round(p[2] / 34 + 6), l = z * SIDE + x; return x >= 0 && z >= 0 && x < SIDE && z < SIDE && l !== l0 && city.lots[l] && p[1] < eng.topOf(l) + 2 && Math.abs(p[0] - LX(l)) < 15 && Math.abs(p[2] - LZ(l)) < 15; };
    for (const a of [0.08, 0.3, 0.5, 0.7, 0.92]) for (const b of [0.2, 0.5, 0.8]) { const { eye, dir } = eng.cam.ray(a, b, 1920, 1080); for (let d = 0; d < 52; d += 3) if (hit(eye.map((e, i) => e + dir[i] * d), -1)) { bad += d < 4 ? 4 : 1 - d / 60; break; } }
    if (see >= 0) { const { eye } = eng.cam.shot(1920, 1080), to = [LX(see), 14, LZ(see)], n = Math.hypot(...to.map((q, i) => q - eye[i])); for (let d = 0; d < n - 18; d += 4) if (hit(eye.map((e, i) => e + ((to[i] - e) * d) / n), see)) { bad += 6; break; } }
    eng.cam.jump(was); return bad;
  };
  /** Qué parte de la imagen llenan los edificios. */
  const filled = (v) => {
    const was = { ...eng.cam.now }; eng.cam.jump(v); let n = 0;
    for (const a of [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) for (const b of [0.35, 0.5, 0.7, 0.9]) { const { eye, dir } = eng.cam.ray(a, b, 1920, 1080); for (let d = 20; d < 620; d += 9) { const p = eye.map((e, i) => e + dir[i] * d), x = Math.round(p[0] / 34 + 6), z = Math.round(p[2] / 34 + 6), l = z * SIDE + x; if (x >= 0 && z >= 0 && x < SIDE && z < SIDE && city.lots[l] && p[1] < eng.topOf(l)) { n++; break; } } }
    eng.cam.jump(was); return n / 28;
  };
  /** Busca el giro más parecido al pedido en el que la cámara no se mete en un edificio. */
  const free = (q) => {
    const d = q.b - q.a; let best = null; const poses = [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((u) => q.frame(u * d, u, d)); q.set(); const see = q.see ? casa : -1;
    for (const k of [1, 1.15, 1.35]) for (const up of [0, 0.08, 0.18, 0.3]) for (let i = 0; i < 24; i++) { const yaw = ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 12, c = poses.reduce((a, v) => a + blocked({ ...v, yaw: v.yaw + yaw, pitch: v.pitch + up, dist: v.dist * k, ap: v.ap * k }, see), 0) + Math.abs(yaw) * 0.25 + up * 5 + (k - 1) * 4 - (q.full ? 12 * filled({ ...poses[6], yaw: poses[6].yaw + yaw, pitch: poses[6].pitch + up, dist: poses[6].dist * k, ap: 0.2 }) : 0); if (!best || c < best.c) best = { c, yaw, up, k }; }
    return best;
  };
  /** Pone una ciudad completa, con todo prendido y terminado. */
  const show = (w, o = {}) => {
    city = w.cities[0]; for (const b of city.buildings) if (!o.works) { b.work = 0; b.hurt = 0; b.next = null; }
    eng.sync(w, city); eng.era = eng.eraTo = o.era ?? city.era; eng.cold = eng.coldTo = o.cold ?? 0; eng.mood = eng.moodTo = o.mood ?? 0.85; eng.dim = eng.dimTo = 1; eng.hover = eng.select = -1; eng.ghost = null; eng.overlay(null);
    for (let l = 0; l < LOTS; l++) eng.set({ lot: l, grow: 1, lit: o.lit ?? 1 }); eng.set({ far: o.far ?? 1 });
  };
  const lots = () => city.buildings.map((b) => b.lot), of = (...ids) => city.buildings.filter((b) => ids.some((i) => rules.kind(b.kind).family === i || b.kind === i)).map((b) => b.lot);
  const at = (l, v) => ({ x: LX(l), z: LZ(l), ...v });
  /** Los lotes suben por turnos, a golpe de compás. */
  const rise = (list, t, step, len = 1.1) => list.forEach((l, i) => { const g = ease((t - i * step) / len); eng.set({ lot: l, grow: g >= 1 ? 1 : Math.max(0.001, g), lit: clamp((t - i * step - len * 0.7) / 0.5) }); });
  const page = (w, open) => { play(w); const u = apagon.ui, s = apagon.ses; s.paused = true; s.speed = 1; w.cities[0].needsDoctrine = null; document.getElementById('home').hidden = true; document.getElementById('ui').hidden = false; w.doneEvents = { ...w.doneEvents, 'tip:mover': 1, 'tip:casa': 1, 'tip:energia': 1, 'tip:consejo': 1, 'tip:comercio': 1, 'tip:etapa': 1 }; s.paused = false; u.refresh(); open?.(u, s, w); };
  const bare = () => { document.getElementById('ui').hidden = true; document.getElementById('home').hidden = true; };
  const B = 2.6685;
  // [desde, hasta, preparar, cuadro(t segundos en la toma, u de 0 a 1, d duración), interfaz?]
  const L = [];
  const toma = (a, b, set, frame, o = {}) => L.push({ a, b, set, frame, ...o });

  // --- 1. Una ventana ---
  let casa = 0;
  toma(0, 5.33, () => { show(world(7, 9), { era: 4, lit: 0, far: 0.15 }); casa = of('homes')[0]; eng.set({ lot: casa, lit: 1 }); },
    (t, u) => { for (let l = 0; l < LOTS; l++) if (l !== casa) eng.set({ lot: l, lit: 0 }); return view(at(casa, { y: 5, dist: 120, yaw: 0.9, pitch: 0.2 }), at(casa, { y: 6, dist: 78, yaw: 0.72, pitch: 0.17 }), u); });
  toma(5.33, 10.65, () => { show(world(7, 9), { era: 4, lit: 0, far: 0.2 }); eng.set({ lot: casa, lit: 1 }); },
    (t, u) => { const e = lots().sort((a, b) => near(a, LX(casa), LZ(casa)) - near(b, LX(casa), LZ(casa))); e.forEach((l, i) => eng.set({ lot: l, lit: i ? ease((t - i * 0.24) / 0.5) : 1 })); eng.era = eng.eraTo = mix(4, 1, ease((t - 2.4) / 2.9)); return view(at(casa, { y: 8, dist: 170, yaw: 0.35, pitch: 0.3 }), at(casa, { y: 8, dist: 205, yaw: 0.5, pitch: 0.36 }), u); });
  // --- 2. Barrio ---
  let all = [];
  toma(10.65, 10.65 + B * 1.5, () => { show(world(7, 24)); all = lots().sort((a, b) => near(a) - near(b)); }, (t, u) => { rise(all, t + 0.35, 0.085); return view({ dist: 205, yaw: 0.55, pitch: 0.52, y: 4 }, { dist: 235, yaw: 0.85, pitch: 0.46, y: 4 }, u); });
  toma(10.65 + B * 1.5, 10.65 + B * 3, () => { show(world(7, 24)); casa = of('molino')[0] ?? all[0]; }, (t, u) => view(at(casa, { y: 9, dist: 62, yaw: 2.3, pitch: 0.13, fov: 0.62 }), at(casa, { y: 12, dist: 58, yaw: 2.75, pitch: 0.16, fov: 0.62 }), u));
  toma(10.65 + B * 3, 10.65 + B * 4.5, () => { const w = structuredClone(world(7, 20)); w.cities[0].money = 900; w.cities[0].stock.material = 400; w.cities[0].hired = 3; page(w, (u) => { u.openFam('homes'); u.choose('caserio'); }); casa = rules.bestLot(w.cities[0], 'caserio'); city = w.cities[0]; eng.era = eng.eraTo = 1; },
    (t, u) => { const put = t > 2.1; if (!put) { eng.ghost = { kind: 'caserio', lot: casa, ok: true, seed: 7 }; eng.hover = casa; eng.hoverBad = false; } else if (eng.ghost) { eng.ghost = null; eng.hover = -1; apagon.ui.placing = 'caserio'; apagon.ses.do({ t: 'build', id: 'caserio', lot: casa }); apagon.ui.placing = null; const b = city.buildings.at(-1); b.work = 1; apagon.ui.after(); } if (put) eng.set({ lot: casa, grow: Math.max(0.02, ease((t - 2.1) / 1.5)), lit: ease((t - 3.2) / 0.5) }); return view(at(casa, { y: 6, dist: 128, yaw: 0.72, pitch: 0.55 }), at(casa, { y: 6, dist: 112, yaw: 0.8, pitch: 0.5 }), u); }, { ui: true });
  toma(10.65 + B * 4.5, 26.67, () => { show(world(7, 27), { works: true, era: 1 }); }, (t, u) => { eng.era = eng.eraTo = 1 + ease((t - 2.4) / 1.6) * 0.9; return view({ dist: 90, yaw: -0.5, pitch: 0.2, x: -30, z: 30 }, { dist: 330, yaw: -0.15, pitch: 0.5, x: 0, z: 0 }, ease(u)); });
  // --- 3. Industria ---
  toma(26.67, 26.67 + B * 1.5, () => { show(world(7, 46)); casa = of('vapor')[0] ?? of('energy')[0]; }, (t, u) => view(at(casa, { y: 6, dist: 70, yaw: 0.35, pitch: 0.1, fov: 0.7 }), at(casa, { y: 22, dist: 78, yaw: 0.7, pitch: 0.06, fov: 0.7 }), u), { free: true });
  toma(26.67 + B * 1.5, 26.67 + B * 3, () => { show(world(7, 46)); all = lots().sort((a, b) => LX(a) + LZ(a) - LX(b) - LZ(b)); }, (t, u) => { rise(all, t + 0.6, 0.045, 0.8); return view({ dist: 215, yaw: -0.55, pitch: 0.36, y: 8 }, { dist: 190, yaw: -0.25, pitch: 0.3, y: 8 }, u); });
  toma(26.67 + B * 3, 26.67 + B * 4.5, () => { const w = structuredClone(world(7, 40)); page(w, (u) => u.openDesk('economy')); city = w.cities[0]; eng.era = eng.eraTo = 2; eng.cold = eng.coldTo = 0; for (let l = 0; l < LOTS; l++) eng.set({ lot: l, grow: 1 }); }, (t, u) => { apagon.ses.held.clear(); apagon.ses.speed = 9; apagon.ses.advance(1 / 30); apagon.ses.world.pending = null; apagon.ses.me.needsDoctrine = null; eng.eraTo = 2; eng.coldTo = 0; return view({ dist: 180, yaw: 1.2, pitch: 0.42 }, { dist: 170, yaw: 1.35, pitch: 0.4 }, u); }, { ui: true });
  toma(26.67 + B * 4.5, 42.68, () => { show(world(7, 47), { cold: 1 }); }, (t, u) => view({ dist: 120, yaw: 2.2, pitch: 0.24, x: 40, z: -30, y: 10 }, { dist: 175, yaw: 2.6, pitch: 0.32, x: 10, z: 0, y: 10 }, u));
  // --- 4. Concreto ---
  toma(42.68, 42.68 + B * 1.5, () => { show(world(7, 68)); all = lots().sort((a, b) => near(a, 0, -40) - near(b, 0, -40)); casa = all[0]; }, (t, u) => { rise(all, t + 0.5, 0.06, 1.3); return view({ dist: 150, yaw: 0.15, pitch: 0.12, y: 20, z: -20, fov: 0.7 }, { dist: 165, yaw: 0.4, pitch: 0.1, y: 32, z: -20, fov: 0.7 }, u); });
  toma(42.68 + B * 1.5, 42.68 + B * 3, () => { show(world(7, 68)); casa = of('losa', 'homes').sort((a, b) => near(a) - near(b))[0]; }, (t, u) => view(at(casa, { y: 14, dist: 95, yaw: -0.9, pitch: 0.1, fov: 0.75 }), at(casa, { y: 34, dist: 88, yaw: -0.55, pitch: 0.02, fov: 0.75 }), u), { free: true });
  toma(42.68 + B * 3, 42.68 + B * 4.5, () => { const w = structuredClone(world(7, 68)); page(w, (u) => { u.rival = 2; u.openDesk('region'); }); city = w.cities[0]; eng.era = eng.eraTo = 3; eng.cold = eng.coldTo = 0; for (let l = 0; l < LOTS; l++) eng.set({ lot: l, grow: 1 }); }, (t, u) => { if (t > 2 && apagon.ui.rival !== 1) { apagon.ui.rival = 1; apagon.ui.refresh(); } return view({ dist: 210, yaw: 0.3, pitch: 0.4 }, { dist: 200, yaw: 0.42, pitch: 0.38 }, u); }, { ui: true });
  toma(42.68 + B * 4.5, 58.67, () => { show(world(7, 68), { works: true, era: 3 }); }, (t, u) => { eng.era = eng.eraTo = 3 + ease((t - 1) / 2.6) * 0.8; return view({ dist: 300, yaw: 1.5, pitch: 1.0, y: 10 }, { dist: 240, yaw: 1.0, pitch: 0.34, y: 14 }, ease(u)); });
  // --- 5. Crisis ---
  const red = (o) => show(world(7, 92), { mood: 0.06, era: 3.4, ...o });
  toma(58.67, 60.0, () => red(), (t, u) => view({ dist: 230, yaw: 0.2, pitch: 0.22, y: 20 }, { dist: 215, yaw: 0.27, pitch: 0.2, y: 20 }, u));
  toma(60.0, 61.33, () => { red(); casa = of('energy').sort((a, b) => near(a) - near(b))[0]; const b = city.buildings.find((q) => q.lot === casa); b.hurt = 9; eng.sync(world(7, 92), city); eng.moodTo = eng.mood = 0.06; }, (t, u) => view(at(casa, { y: 22, dist: 82, yaw: 0.5, pitch: 0.16, fov: 0.66 }), at(casa, { y: 22, dist: 76, yaw: 0.56, pitch: 0.18, fov: 0.66 }), u), { see: true, free: true });
  toma(61.33, 64.0, () => { const w = structuredClone(world(7, 92)); page(w, () => undefined); city = w.cities[0]; const p = city.buildings.filter((b) => rules.kind(b.kind).gives?.energy); p.slice(0, 3).forEach((b) => { b.hurt = 6; }); rules.step(w); w.pending = null; w.news.length = 0; rules.tell(w, 'grave', `Cascada: cayeron ${Math.min(3, p.length)} plantas`, 'La red iba al 98 % de su carga, y las demás no aguantaron.', 0); rules.tell(w, 'mal', 'Los barrios salen a protestar', 'Lo primero que gritan: cuadras enteras a oscuras.', 0); apagon.ui.newsAt = 0; apagon.ui.after(); eng.era = eng.eraTo = 3.4; for (let l = 0; l < LOTS; l++) eng.set({ lot: l, grow: 1 }); }, (t, u) => { eng.mood = eng.moodTo = 0.06; all = lots(); all.forEach((l) => { const w = 0.5 + rnd(l) * 1.7; if (rnd(l + 50) < 0.6) eng.set({ lot: l, lit: t < w ? 1 : t < w + 0.12 ? 0.3 : 0 }); }); return view({ dist: 205, yaw: -0.4, pitch: 0.4, y: 10 }, { dist: 190, yaw: -0.33, pitch: 0.37, y: 10 }, u); }, { ui: true });
  toma(64.0, 66.65, () => { show(world(6, 120), { mood: 0.3, era: 4 }); all = lots(); }, (t, u) => { all.forEach((l) => { const w = 0.15 + near(l, 190, 190) * 0.0052 + rnd(l) * 0.12; eng.set({ lot: l, lit: t < w ? 1 : t < w + 0.1 ? 0.25 : 0 }); }); eng.set({ far: 1 - ease((t - 0.2) / 1.6) }); return view({ dist: 330, yaw: 0.9, pitch: 0.34, y: 24 }, { dist: 300, yaw: 0.96, pitch: 0.32, y: 24 }, u); });
  // --- 6. Apagón ---
  toma(66.65, 71.97, () => { show(world(6, 120), { mood: 0.6, era: 4, lit: 0, far: 0 }); casa = of('homes').sort((a, b) => near(a, 40, 60) - near(b, 40, 60))[0]; }, (t, u) => { for (let l = 0; l < LOTS; l++) if (l !== casa) eng.set({ lot: l, lit: 0 }); eng.set({ far: 0 }); eng.set({ lot: casa, lit: t < 1.9 ? 0 : t < 1.98 ? 0.7 : t < 2.15 ? 0 : 0.9 }); return view(at(casa, { y: 20, dist: 215, yaw: 0.98, pitch: 0.3 }), at(casa, { y: 22, dist: 150, yaw: 1.1, pitch: 0.24 }), ease(u)); }, { see: true, free: true });
  // --- 7. Neón ---
  const N = (i) => 71.97 + 2.669 * i, neon = (o, seed = 7) => show(world(seed, 120), { era: 4, mood: 0.95, ...o });
  toma(N(0), N(1), () => { neon({ lit: 0, far: 0 }, 6); all = lots(); }, (t, u) => { all.forEach((l) => eng.set({ lot: l, lit: ease((t - near(l) * 0.0042) / 0.22) })); eng.set({ far: ease((t - 0.9) / 0.6) }); return view({ dist: 190, yaw: 0.6, pitch: 0.5, y: 14 }, { dist: 370, yaw: 0.8, pitch: 0.4, y: 20 }, 1 - (1 - u) ** 2.2); });
  toma(N(1), N(2), () => { neon(); casa = of('money').sort((a, b) => near(a) - near(b))[0]; }, (t, u) => view(at(casa, { y: 12, dist: 74, yaw: -0.3, pitch: 0.07, fov: 0.8 }), at(casa, { y: 26, dist: 80, yaw: 0.15, pitch: 0.05, fov: 0.8 }), u), { free: true });
  toma(N(2), N(3), () => { neon(); casa = of('estadio')[0] ?? of('casino')[0] ?? of('money')[0]; }, (t, u) => view(at(casa, { y: 6, dist: 150, yaw: 2.4, pitch: 0.42, fov: 0.55 }), at(casa, { y: 8, dist: 128, yaw: 2.8, pitch: 0.36, fov: 0.55 }), u), { see: true, free: true });
  toma(N(3), N(4), () => { const w = structuredClone(world(7, 116)); w.mode = 'infinito'; page(w, () => undefined); city = w.cities[0]; eng.era = eng.eraTo = 4; for (let l = 0; l < LOTS; l++) eng.set({ lot: l, grow: 1 }); }, (t, u) => { apagon.ses.held.clear(); apagon.ses.speed = 8; apagon.ses.advance(1 / 30); apagon.ses.world.pending = null; apagon.ses.me.needsDoctrine = null; eng.eraTo = 4; eng.moodTo = 0.95; return view({ dist: 230, yaw: 0.7, pitch: 0.5 }, { dist: 200, yaw: 0.85, pitch: 0.46 }, u); }, { ui: true });
  toma(N(4), N(5), () => { neon({ cold: 1 }); }, (t, u) => view({ dist: 160, yaw: -1.2, pitch: 0.22, x: -40, z: 40, y: 22 }, { dist: 170, yaw: -0.85, pitch: 0.24, x: -10, z: 20, y: 24 }, u), { free: true });
  toma(N(5), N(6), () => { neon(); }, (t, u) => view({ dist: 340, yaw: 3.4, pitch: 1.25, y: 10 }, { dist: 280, yaw: 3.0, pitch: 1.1, y: 10 }, u));
  toma(N(6), 93.32, () => { show(world(30, 120, 4), { era: 4, mood: 0.95 }); const t = lots().sort((a, b) => near(a) - near(b)); casa = city.buildings.find((b) => b.kind === 'vela')?.lot ?? of('homes').sort((a, b) => near(a) - near(b))[0] ?? t[0]; }, (t, u) => view(at(casa, { y: 30, dist: 90, yaw: 0.2, pitch: 0.02, fov: 0.7 }), at(casa, { y: 46, dist: 260, yaw: 1.25, pitch: 0.34, fov: 0.6 }), ease(u)), { see: true, full: true, free: true });
  // --- 8. El nombre ---
  toma(93.32, 107.2, () => { bare(); apagon.menu.scene(); eng.era = eng.eraTo = 4; eng.mood = eng.moodTo = 0.85; for (let l = 0; l < LOTS; l++) eng.set({ lot: l, grow: 1, lit: 1 }); eng.set({ far: 1, win: 1 }); }, (t) => {
    const name = [81, 82, 83, 84, 85, 86]; name.forEach((l, i) => { const off = 4.1 + [0, 0.16, 0.3, 0.5, 1.0, 0.72][i]; eng.set({ lot: l, grow: 1, lit: t < off - 0.3 ? 1 : t < off ? (Math.sin(t * 53 + i * 9) > 0.1 ? 0.75 : 0.18) : 0 }); });
    for (let l = 0; l < LOTS; l++) if (!name.includes(l)) { const w = 2.9 + Math.hypot((l % SIDE) - 11, Math.floor(l / SIDE)) * 0.09; eng.set({ lot: l, lit: t < w ? 1 : t < w + 0.14 ? 0.3 : 0 }); }
    eng.set({ far: 1 - ease((t - 2.8) / 1.4), win: 1 }); const a = 1 - Math.exp(-t * 0.5); return { x: -24 + 7 * a, y: 15.5, z: 0, dist: 208 + 14 * a, yaw: -0.09 + 0.12 * a, pitch: 0.07, fov: 0.62, ap: 0.2 };
  });
  Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
  eng.most = 4e6; eng.stats.scaleStill = 1; eng.reduced = false; eng.resize(innerWidth, innerHeight, 1);
  const canvas = document.getElementById('city');
  window.TOMA = {
    list: L.map((q, i) => ({ i, a: q.a, b: q.b, ui: !!q.ui })),
    start(i) {
      const q = L[i]; turn = null; if (!q.ui) bare(); q.set(); eng.stats.scaleStill = 1; eng.resize(innerWidth, innerHeight, 1); if (!q.free) return null;
      for (let k = 0; k < 80 && eng.lots.some((l) => l.dirty); k++) eng.film(1, 0, () => { eng.cam.jump(q.frame(0, 0, 1)); });
      q.set(); turn = free(q); return turn;
    },
    async frame(i, t, n, still = false) {
      const q = L[i], d = q.b - q.a, dt = 1 / 30, open = still ? 0 : 0.5 * dt;
      eng.film(n, dt, (k) => { const v = q.frame(t + k * open, (t + k * open) / d, d); if (turn) { v.yaw += turn.yaw; v.pitch += turn.up; v.dist *= turn.k; v.ap *= turn.k; } eng.cam.jump(v); });
      const blob = await new Promise((r) => { canvas.toBlob(r, 'image/jpeg', 0.95); }), f = new FileReader();
      return new Promise((r) => { f.onload = () => { r(f.result); }; f.readAsDataURL(blob); });
    },
  };
  return window.TOMA.list;
};
