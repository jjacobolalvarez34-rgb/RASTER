/* global apagon */
// APAGÓN: las tomas del tráiler que explica el juego. Corre dentro de la página; quien graba es trailer.mjs (TOMAS=explica-tomas.js).
// Casi todo se ve con la interfaz puesta: es una partida de verdad, adelantada por la máquina.
window.TOMAS = async () => {
  const { eng, rules, grown, play } = apagon, { SIDE, LOTS } = rules, MID = (SIDE - 1) / 2, LX = (l) => ((l % SIDE) - MID) * 34, LZ = (l) => (Math.floor(l / SIDE) - MID) * 34;
  const mix = (a, b, t) => a + (b - a) * t, clamp = (t) => Math.max(0, Math.min(1, t)), ease = (t) => { const x = clamp(t); return x * x * (3 - 2 * x); };
  const BASE = { x: 0, y: 6, z: 0, dist: 150, yaw: 0.7, pitch: 0.4, fov: 0.5 };
  const view = (a, b, t) => { const v = {}; for (const k of Object.keys(BASE)) v[k] = mix(a[k] ?? BASE[k], b[k] ?? a[k] ?? BASE[k], t); v.ap = 0.0016 * v.dist; return v; };
  const cache = new Map(), world = (seed, months) => { const k = `${seed}/${months}`; if (!cache.has(k)) { const w = grown(seed, months); w.pending = null; cache.set(k, w); } return cache.get(k); };
  const near = (l, x = 0, z = 0) => Math.hypot(LX(l) - x, LZ(l) - z), at = (l, v) => ({ x: LX(l), z: LZ(l), ...v });
  let city = null, casa = 0, all = [], paso = 0;
  const bare = () => { document.getElementById('ui').hidden = true; document.getElementById('home').hidden = true; };
  const lots = () => city.buildings.map((b) => b.lot), of = (...ids) => city.buildings.filter((b) => ids.some((i) => rules.kind(b.kind).family === i || b.kind === i)).map((b) => b.lot);
  const prende = (v = 1, far = 1) => { for (let l = 0; l < LOTS; l++) eng.set({ lot: l, grow: 1, lit: v }); eng.set({ far }); };
  /** La ciudad sola, sin interfaz, con todo terminado. */
  const show = (w, o = {}) => {
    city = w.cities[0]; for (const b of city.buildings) { b.work = 0; b.hurt = 0; b.next = null; }
    eng.sync(w, city); eng.era = eng.eraTo = o.era ?? city.era; eng.cold = eng.coldTo = 0; eng.mood = eng.moodTo = o.mood ?? 0.85; eng.dim = eng.dimTo = 1; eng.hover = eng.select = -1; eng.ghost = null; eng.overlay(null); prende(o.lit ?? 1, o.far ?? 1);
  };
  /** Una partida con su interfaz. `open` deja abierto lo que se quiere mostrar. */
  const page = (w0, open) => {
    const w = structuredClone(w0); w.pending = null; play(w); const u = apagon.ui, s = apagon.ses; city = w.cities[0]; city.needsDoctrine = null; w.doneEvents = { ...w.doneEvents, 'tip:mover': 1, 'tip:casa': 1, 'tip:energia': 1, 'tip:consejo': 1, 'tip:comercio': 1, 'tip:etapa': 1 };
    document.getElementById('home').hidden = true; document.getElementById('ui').hidden = false; s.paused = false; s.speed = 1; u.refresh(); open?.(u, s, w); eng.era = eng.eraTo = city.era; eng.cold = eng.coldTo = 0; eng.mood = eng.moodTo = 0.85; eng.dim = eng.dimTo = 1; prende(); paso = 0;
  };
  /** El reloj de la partida, a mano: lo que dura la toma, sin sucesos por sorpresa. */
  const corre = (speed) => { const s = apagon.ses; s.held.clear(); s.speed = speed; s.advance(1 / 30); s.world.pending = null; s.me.needsDoctrine = null; eng.cold = eng.coldTo = 0; };
  const pon = (id, lot) => { apagon.ses.do({ t: 'build', id, lot }); const b = city.buildings.at(-1); b.work = 1; apagon.ui.after(); return lot; };
  const L = [], toma = (a, b, set, frame, o = {}) => L.push({ a, b, set, frame, ...o });

  // 0. La ciudad de noche, entera. 1. Se apaga por sectores.
  toma(0, 5, () => show(world(6, 120), { era: 4, mood: 0.95 }), (t, u) => view({ dist: 250, yaw: 0.55, pitch: 0.24, y: 22 }, { dist: 360, yaw: 0.85, pitch: 0.34, y: 22 }, u));
  toma(5, 10, () => { show(world(6, 120), { era: 4, mood: 0.3 }); all = lots(); casa = of('homes').sort((a, b) => near(a, 40, 60) - near(b, 40, 60))[0]; },
    (t, u) => { all.forEach((l) => { const w = 0.5 + near(l, 200, 200) * 0.0062; eng.set({ lot: l, lit: l === casa || t < w ? 1 : t < w + 0.1 ? 0.25 : 0 }); }); eng.set({ far: 1 - ease((t - 0.6) / 2.2) }); return view({ dist: 360, yaw: 0.85, pitch: 0.34, y: 22 }, at(casa, { dist: 240, yaw: 1.05, pitch: 0.3, y: 20 }), ease(u)); });
  // 2. El título va sobre la única ventana prendida.
  toma(10, 13.5, () => { show(world(6, 120), { era: 4, mood: 0.3, lit: 0, far: 0 }); }, (t, u) => { for (let l = 0; l < LOTS; l++) eng.set({ lot: l, lit: l === casa ? 1 : 0 }); eng.set({ far: 0 }); return view(at(casa, { dist: 240, yaw: 1.05, pitch: 0.3, y: 20 }), at(casa, { dist: 205, yaw: 1.12, pitch: 0.28, y: 18 }), u); });
  // 3. Una casa, y llega gente.
  toma(13.5, 20, () => page(world(7, 14), (u, s, w) => { Object.assign(w.cities[0], { money: 900, hired: 3 }); w.cities[0].stock.material = 400; u.openFam('homes'); u.choose('caserio'); casa = rules.bestLot(w.cities[0], 'caserio'); }),
    (t, u) => {
      const put = t > 2.2; if (!put) { eng.ghost = { kind: 'caserio', lot: casa, ok: true, seed: 7 }; eng.hover = casa; eng.hoverBad = false; } else if (!paso) { paso = 1; eng.ghost = null; eng.hover = -1; apagon.ui.stop(); pon('caserio', casa); }
      if (put) eng.set({ lot: casa, grow: Math.max(0.02, ease((t - 2.2) / 1.5)), lit: ease((t - 3.4) / 0.5) }); return view(at(casa, { dist: 150, yaw: 0.72, pitch: 0.55 }), at(casa, { dist: 122, yaw: 0.84, pitch: 0.48 }), u);
    }, { ui: true });
  // 4. Lo que pide la gente: cuatro obras seguidas.
  toma(20, 27.5, () => page(world(7, 16), (u, s, w) => { Object.assign(w.cities[0], { money: 3000, hired: 3 }); w.cities[0].stock.material = 900; u.refresh(); all = []; }),
    (t, u) => {
      const ids = ['pozo', 'huerta', 'molino', 'taller'], n = Math.floor((t - 0.6) / 1.5); if (n >= 0 && n < ids.length && n === paso) { paso++; const l = rules.bestLot(city, ids[n]); apagon.ui.openFam(rules.kind(ids[n]).family, true); if (l >= 0) all.push([pon(ids[n], l), t]); }
      for (const [l, s] of all) eng.set({ lot: l, grow: Math.max(0.02, ease((t - s) / 1)), lit: ease((t - s - 0.9) / 0.4) }); return view({ dist: 250, yaw: 0.6, pitch: 0.58 }, { dist: 215, yaw: 0.9, pitch: 0.52 }, u);
    }, { ui: true });
  // 5. Un edificio por dentro: qué necesita y qué da.
  toma(27.5, 34, () => page(world(7, 46), (u) => { casa = of('goods')[0] ?? of('energy')[0]; u.sel = casa; eng.select = casa; u.refresh(); }), (t, u) => { corre(0.5); eng.select = casa; return view(at(casa, { dist: 150, yaw: 0.5, pitch: 0.44 }), at(casa, { dist: 125, yaw: 0.72, pitch: 0.4 }), u); }, { ui: true });
  // 6. La cascada.
  toma(34, 41, () => page(world(7, 92), (u, s, w) => { const p = city.buildings.filter((b) => rules.kind(b.kind).gives?.energy); p.slice(0, 3).forEach((b) => { b.hurt = 6; }); w.news.length = 0; rules.step(w); w.pending = null; rules.tell(w, 'grave', `Cascada: cayeron ${Math.min(3, p.length)} plantas`, 'La red iba al 98 % de su carga, y las demás no aguantaron.'); casa = p[0]?.lot ?? 0; eng.sync(w, city); u.refresh(); }),
    (t, u) => { apagon.ses.paused = true; eng.mood = eng.moodTo = mix(0.8, 0.06, ease(t / 2)); for (const l of lots()) { const w = 0.7 + near(l, LX(casa), LZ(casa)) * 0.011; eng.set({ lot: l, lit: t < w ? 1 : t < w + 0.1 ? 0.25 : 0 }); } eng.set({ far: 1 - ease((t - 2) / 1.5) }); return view(at(casa, { dist: 190, yaw: 0.5, pitch: 0.42, y: 16 }), at(casa, { dist: 330, yaw: 0.72, pitch: 0.44, y: 16 }), ease(u)); }, { ui: true });
  // 7. El mercado.
  toma(41, 47.5, () => page(world(7, 60), (u) => u.openDesk('economy')), (t, u) => { corre(7); return view({ dist: 230, yaw: 0.4, pitch: 0.42 }, { dist: 215, yaw: 0.52, pitch: 0.42 }, u); }, { ui: true });
  // 8. Las cuatro ciudades en el mismo mapa.
  toma(47.5, 54, () => { page(world(7, 72)); bare(); eng.cam.free = true; }, (t, u) => { const s = eng.spots, x = s.reduce((a, q) => a + q.x, 0) / s.length, z = s.reduce((a, q) => a + q.z, 0) / s.length; return view({ dist: 260, yaw: 0.785, pitch: 0.5, y: 8 }, { dist: 2300, yaw: 0.785, pitch: 0.72, x, z, y: 8 }, ease(u * 1.15)); });
  // 9. Una carta, y se contesta.
  toma(54, 61, () => page(world(7, 72), (u, s, w) => { w.pending = { event: 'cartaComercio', data: {}, until: 0 }; u.refresh(); }),
    (t, u) => { const b = document.querySelector('#ui .choice[data-v="0"]'); if (b && t > 3.6) b.style.cssText = 'outline:3px solid #ffbd75;outline-offset:3px'; if (t > 5 && !paso && b) { paso = 1; b.click(); } apagon.ses.held.add('toma'); return view({ dist: 220, yaw: 0.6, pitch: 0.44 }, { dist: 210, yaw: 0.68, pitch: 0.44 }, u); }, { ui: true });
  // 10 a 13. Las cuatro etapas.
  [[24, 1, 190], [46, 2, 230], [72, 3, 270], [120, 4, 330]].forEach(([m, era, dist], i) => {
    toma(61 + i * 2.2, 63.2 + i * 2.2, () => { show(world(7, m), { era, mood: 0.9 }); all = lots().sort((a, b) => near(a) - near(b)); }, (t, u) => { all.forEach((l, k) => eng.set({ lot: l, grow: Math.max(0.02, ease((t + 0.5 - k * 0.9 / all.length) / 0.7)) })); return view({ dist, yaw: 0.55 + i * 0.12, pitch: 0.4, y: 10 }, { dist: dist * 0.94, yaw: 0.7 + i * 0.12, pitch: 0.36, y: 10 }, u); });
  });
  // 14. Cómo va la carrera entre las cuatro.
  toma(69.8, 76.5, () => page(world(7, 112), (u, s, w) => { w.mode = 'infinito'; u.openDesk('region'); }), (t, u) => { corre(5); return view({ dist: 300, yaw: 0.5, pitch: 0.42, y: 12 }, { dist: 280, yaw: 0.62, pitch: 0.42, y: 12 }, u); }, { ui: true });
  // 15. Con amigos: dos ciudades vecinas, prendidas.
  toma(76.5, 82, () => { page(world(7, 120)); bare(); eng.cam.free = true; }, (t, u) => { const q = eng.spots.find((s) => s.id) ?? { x: 800, z: 0 }; return view({ x: 0, z: 0, dist: 420, yaw: 0.785, pitch: 0.4, y: 12 }, { x: q.x, z: q.z, dist: 560, yaw: 0.95, pitch: 0.44, y: 12 }, ease(u)); });
  // 16. El nombre.
  toma(82, 90, () => { bare(); apagon.menu.scene(); eng.era = eng.eraTo = 4; eng.mood = eng.moodTo = 0.85; for (let l = 0; l < LOTS; l++) eng.set({ lot: l, grow: 1, lit: 1 }); eng.set({ far: 1, win: 1 }); }, (t) => { const a = 1 - Math.exp(-t * 0.5); return { x: -24 + 7 * a, y: 15.5, z: 0, dist: 208 + 14 * a, yaw: -0.09 + 0.12 * a, pitch: 0.07, fov: 0.62, ap: 0.2 }; });

  Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
  eng.most = 4e6; eng.stats.scaleStill = 1; eng.reduced = false; eng.resize(innerWidth, innerHeight, 1);
  const canvas = document.getElementById('city');
  window.TOMA = {
    list: L.map((q, i) => ({ i, a: q.a, b: q.b, ui: !!q.ui })),
    start(i) { const q = L[i]; if (!q.ui) bare(); q.set(); eng.stats.scaleStill = 1; eng.resize(innerWidth, innerHeight, 1); for (let k = 0; k < 60 && eng.lots.some((l) => l.dirty); k++) eng.film(1, 0, () => { eng.cam.jump(q.frame(0, 0, 1)); }); return null; },
    async frame(i, t, n, still = false) {
      const q = L[i], d = q.b - q.a, dt = 1 / 30, open = still ? 0 : 0.5 * dt;
      eng.film(n, dt, (k) => { eng.cam.jump(q.frame(t + k * open, (t + k * open) / d, d)); });
      const blob = await new Promise((r) => { canvas.toBlob(r, 'image/jpeg', 0.95); }), f = new FileReader();
      return new Promise((r) => { f.onload = () => { r(f.result); }; f.readAsDataURL(blob); });
    },
  };
  return window.TOMA.list;
};
