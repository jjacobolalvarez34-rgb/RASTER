// DAKART: las tierras del rally (D-153, D-158). Catorce mundos de ocho kilómetros: tres parten de las tierras de la
// Travesía y once tienen su propia forma. Cada una se arma con dos ideas: por dónde se puede pasar y qué se ve desde ahí.

import { dunes, LANDS, LOW, ridge, SIDE, swell, type Hill, type Land, type Raw } from './lands.ts';
import type { PropKind } from './maps.ts';
import { fbm, lerp, noise, rng, smooth } from './util.ts';

const HALF = SIDE / 2;
/** Recorre el terreno a ocho metros por punto. `at` devuelve altura, tierra suelta, costra y monte. */
function paint(at: (x: number, z: number) => readonly [number, number, number, number]): Raw {
  const h = new Float32Array(LOW * LOW), k = new Float32Array(LOW * LOW * 3);
  for (let gz = 0, c = 0; gz < LOW; gz++) for (let gx = 0; gx < LOW; gx++, c++) {
    const [y, a, b, d] = at(gx * 8 - HALF, gz * 8 - HALF);
    h[c] = y; k[c * 3] = a; k[c * 3 + 1] = b; k[c * 3 + 2] = d;
  }
  return { h, k };
}
/** Cuánto se está en el borde del mapa, que se cierra con montaña. */
const rim = (x: number, z: number, from = 0.44): number => smooth(from, 0.5, Math.max(Math.abs(x), Math.abs(z)) / SIDE);
/** Capas duras que aguantan y blandas que ceden: deja escalones de `size` metros. */
const steps = (q: number, size: number, k: number): number => { const f = q / size - Math.floor(q / size); return lerp(q, (Math.floor(q / size) + smooth(0.3, 0.8, f)) * size, k); };
const veil = (x: number, z: number, size: number, seed: number, a: number, b: number, n = 3): number => smooth(a, b, fbm(x / size, z / size, seed, n));

/** Garganta: una meseta partida por cañones que se encuentran. El fondo es ancho y va por donde el ruido cambia de signo. */
function roughGorge(seed: number): Raw {
  return paint((x, z) => {
    const wx = x + swell(x / 520, z / 520, seed + 1) * 190, wz = z + swell(x / 520 + 7, z / 520, seed + 2) * 190;
    const q = Math.abs(swell(wx / 1500, wz / 1500, seed + 3)), side = Math.abs(swell(wx / 640 + 3, wz / 640, seed + 4));
    // Los cañones chicos no llegan tan hondo como el grande.
    const wall = Math.min(smooth(0.13, 0.27, q), 0.42 + 0.58 * smooth(0.07, 0.17, side)), top = 172 + fbm(x / 1300, z / 1300, seed + 5, 2) * 60;
    const slope = (z / SIDE) * 46, needle = smooth(0.62, 0.8, swell(x / 118, z / 118, seed + 6)) * smooth(0.02, 0.12, q) * (1 - smooth(0.16, 0.22, q)) * 66;
    let y = 26 + slope + wall * top + (1 - wall) * fbm(x / 210, z / 210, seed + 7, 2) * 7 + needle;
    y = lerp(y, steps(y, 19, 0.8), smooth(0.04, 0.3, wall));
    const r = rim(x, z), floor = 1 - smooth(0.02, 0.16, wall);
    return [y + r * 130, floor * veil(x, z, 420, seed + 8, -0.25, 0.1), 0, smooth(0.9, 1, wall) * 0.35 * veil(x, z, 300, seed + 9, 0, 0.3)];
  });
}
/** El Espejo: un salar plano hasta donde alcanza la vista, con islas de piedra y volcanes alrededor. */
const ISLES = (seed: number): Hill[] => {
  const r = rng(seed * 91 + 3), out: Hill[] = [];
  for (let i = 0; i < 160 && out.length < 21; i++) { const q = { x: (r() - 0.5) * 6300, z: (r() - 0.5) * 6300, r: 95 + r() * 170, h: 24 + r() * 58 }; if (out.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > o.r + q.r + 260)) out.push(q); }
  return out;
};
function roughMirror(seed: number): Raw {
  const isles = ISLES(seed);
  return paint((x, z) => {
    let up = 0, stone = 0;
    for (const o of isles) { const q = Math.hypot(x - o.x, z - o.z) / o.r + noise(x / 60, z / 60, seed + 1) * 0.14; if (q > 1.3) continue; up = Math.max(up, smooth(1, 0.3, q) * o.h * (0.8 + 0.2 * ridge(x / 70, z / 70, seed + 2))); stone = Math.max(stone, smooth(1.12, 0.94, q)); }
    const far = Math.max(Math.abs(x), Math.abs(z)) + fbm(x / 700, z / 700, seed + 3, 3) * 420, land = smooth(3280, 3620, far);
    const y = 6 + up + land * (24 + 150 * smooth(3400, 4100, far) * (0.4 + ridge(x / 900, z / 900, seed + 4)) + fbm(x / 240, z / 240, seed + 5, 2) * 8);
    const bare = Math.max(stone, land);
    return [y, land * (1 - smooth(3650, 3900, far)), 1 - bare, 0];
  });
}
/** Verde hondo: lomas empinadas con quebradas entre ellas, todo cubierto. */
function roughGreen(seed: number): Raw {
  return paint((x, z) => {
    const wx = x + swell(x / 700, z / 700, seed + 1) * 230, wz = z + swell(x / 700 + 5, z / 700, seed + 2) * 230;
    // Los ríos cortan las lomas: por ahí es por donde se pasa.
    const river = smooth(0.03, 0.34, Math.abs(swell(wx / 1250 + 11, wz / 1250, seed + 9)));
    const hill = smooth(0.1, 0.95, ridge(wx / 1150, wz / 1150, seed + 3)) * river, spur = ridge(wx / 380, wz / 380, seed + 4);
    const y = 34 + hill * 215 + spur * 40 * (0.12 + hill) + fbm(x / 160, z / 160, seed + 5, 2) * 7 + (z / SIDE) * 80 + rim(x, z) * 150;
    const mud = veil(x, z, 330, seed + 6, 0.1, 0.34) * (1 - smooth(0.2, 0.5, hill));
    return [y, mud, 0, 1 - mud * 0.8];
  });
}
/** La Puna: un alto parejo con lagunas de colores, conos lejanos y fumarolas. */
const PONDS = (seed: number): Hill[] => { const r = rng(seed * 57 + 1), out: Hill[] = []; for (let i = 0; i < 200 && out.length < 12; i++) { const q = { x: (r() - 0.5) * 6200, z: (r() - 0.5) * 6200, r: 150 + r() * 210, h: 0 }; if (out.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > o.r + q.r + 420)) out.push(q); } return out; };
function roughHigh(seed: number): Raw {
  const ponds = PONDS(seed), cones: [number, number, number, number][] = [[-2500, 1500, 1050, 330], [2350, -900, 900, 270], [900, 3100, 980, 300], [-1100, -2700, 760, 210]];
  return paint((x, z) => {
    let y = 120 + fbm(x / 1500, z / 1500, seed, 3) * 58 + fbm(x / 330, z / 330, seed + 1, 2) * 11, snow = 0, wet = 0;
    for (const [cx, cz, r, h] of cones) { const q = Math.hypot(x - cx, z - cz) / r; if (q < 1.25) { const up = smooth(1.2, 0.05, q) ** 1.5; y += up * h * (0.86 + 0.14 * ridge(x / 150, z / 150, seed + 2)); snow = Math.max(snow, smooth(0.42, 0.62, up + noise(x / 90, z / 90, seed + 3) * 0.08)); } }
    for (const p of ponds) { const a = Math.atan2(z - p.z, x - p.x), q = Math.hypot(x - p.x, z - p.z) / (p.r * (1 + 0.22 * noise(Math.cos(a) * 1.6 + p.x, Math.sin(a) * 1.6, seed + 4))); if (q > 1.8) continue; const base = 116 + fbm(p.x / 1500, p.z / 1500, seed, 3) * 58; y = lerp(base, y, smooth(0.92, 1.8, q)); wet = Math.max(wet, smooth(1.05, 0.95, q)); }
    const r = rim(x, z);
    return [y + r * (120 + ridge(x / 600, z / 600, seed + 5) * 150), veil(x, z, 520, seed + 6, 0.05, 0.3) * (1 - wet) * (1 - snow), wet, (1 - wet) * (1 - snow) * veil(x, z, 700, seed + 7, -0.1, 0.2)];
  });
}
/** Ceniza: un volcán con coladas que bajan como dedos, ríos de lava que se parten y se vuelven a juntar, y conos de escoria lisos en la arena negra. */
export const CONE = { x: -300, z: 700, r: 2700, h: 640 };
const CINDERS = (seed: number): Hill[] => { const r = rng(seed * 71 + 3), out: Hill[] = []; for (let i = 0; i < 400 && out.length < 17; i++) { const q = { x: (r() - 0.5) * 7300, z: (r() - 0.5) * 7300, r: 270 + r() ** 2 * 420, h: 0 }; if (Math.hypot(q.x - CONE.x, q.z - CONE.z) > 1750 + q.r && out.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > (o.r + q.r) * 0.86)) out.push({ ...q, h: q.r * (0.36 + r() * 0.12) }); } return out; };
/** De perfil: ladera pareja, labio redondo y un cráter hundido. `q` va de 0 en el centro a 1 al pie. */
const cinder = (q: number, mouth: number): number => { const side = (1 - q) ** 1.16 * smooth(1, 0.86, q) + 0.5 * (1 - q) * (1 - smooth(1, 0.86, q)); return q < mouth * 1.5 ? Math.min(side, lerp((1 - mouth) * 0.66, 1 - mouth * 1.12, smooth(0.1, 1.05, q / mouth))) : side; };
function roughAsh(seed: number): Raw {
  const cones = CINDERS(seed);
  return paint((x, z) => {
    const dx = x - CONE.x, dz = z - CONE.z, far = Math.hypot(dx, dz), q = far / CONE.r, a = Math.atan2(dz, dx), ca = Math.cos(a), sa = Math.sin(a);
    const cone = q < 1 ? (1 - q) ** 2.1 * CONE.h : 0, pit = smooth(210, 60, far) * 120;
    // Las coladas salen del cono y se van abriendo: lomos ásperos con un borde alto.
    const flow = swell(ca * 3.4 + q * 0.35, sa * 3.4 + q * 0.35, seed + 1) + noise(x / 190, z / 190, seed + 2) * 0.14, lava = smooth(0.08, 0.2, flow + swell(x / 540, z / 540, seed + 14) * 0.34 * smooth(0.15, 0.6, q)) * smooth(1.45, 1.1, q) * smooth(0.05, 0.16, q);
    // Los ríos: líneas que bajan del cono haciendo curvas. Donde `split` crece, uno se vuelve dos.
    const wob = swell(x / 330, z / 330, seed + 10) * 0.2 * smooth(0.1, 0.4, q), line = Math.abs(swell(ca * 4.3 + wob, sa * 4.3 + wob * 1.3 + 9, seed + 11));
    const split = 0.085 * smooth(-0.1, 0.45, swell(x / 620, z / 620, seed + 12)) * smooth(0.2, 0.36, q), off = (Math.abs(line - split) * far) / 6.2;
    const river = q > 1.3 ? 0 : smooth(20, 5, off) * smooth(0.02, 0.05, q) * smooth(1.25, 1.05, q) * smooth(0.2, 0.7, lava + smooth(0.2, 0.1, q)) * veil(x, z, 640, seed + 9, -0.16, 0);
    let y = 34 + cone - pit + lava * (10 + ridge(x / 74, z / 74, seed + 3) * 7 + ridge(x / 260, z / 260, seed + 4) * 11) - river * 3.4 + (1 - lava) * (dunes(x, z, seed + 6) * 0.3 * smooth(0.55, 0.8, q) + fbm(x / 300, z / 300, seed + 7, 2) * 9);
    let ash = 1 - lava, hot = river;
    for (const c of cones) { const w = Math.hypot(x - c.x, z - c.z) / (c.r * (1 + 0.1 * noise(x / 260, z / 260, seed + 13))); if (w < 1) { const side = Math.cos(Math.atan2(z - c.z, x - c.x) - c.x), t = cinder(w, 0.17 + (c.r % 7) * 0.012); y += (w < 0.45 ? lerp(t, Math.min(t, 0.5), smooth(0.5, 0.95, side) * smooth(0.45, 0.3, w)) : t) * c.h; ash = Math.max(ash, smooth(1, 0.94, w)); hot *= smooth(0.93, 1, w); } }
    const r = rim(x, z);
    return [y + r * (150 + swell(x / 620, z / 620, seed + 8) * 150), ash, hot, 0];
  });
}
/** Los Colores: cerros blandos, en pliegues largos, con las capas a la vista. */
function roughPaint(seed: number): Raw {
  return paint((x, z) => {
    const u = (x * 0.82 + z * 0.57) / 760 + fbm(x / 1500, z / 1500, seed, 2) * 1.5, fold = Math.abs(u - Math.floor(u) - 0.5) * 2;
    const gap = smooth(0.1, 0.3, Math.abs(swell(x / 1050, z / 1050, seed + 1))), crest = smooth(0.12, 0.92, fold) * gap;
    const gully = ridge((x + z * 0.3) / 96, (z - x * 0.3) / 230, seed + 2), y = 40 + crest * (118 + fbm(x / 900, z / 900, seed + 3, 2) * 52) - gully * 15 * crest + fbm(x / 260, z / 260, seed + 4, 2) * 8 + rim(x, z) * 140;
    const floor = 1 - smooth(0.03, 0.2, crest);
    return [y, floor * veil(x, z, 460, seed + 5, 0, 0.3), floor * veil(x, z, 520, seed + 6, 0.22, 0.4), 0];
  });
}
/** Viento blanco: un glaciar que baja en gradas, con grietas azules y dientes de piedra que asoman. */
function roughIce(seed: number): Raw {
  return paint((x, z) => {
    const tongue = smooth(0.42, 0.08, Math.abs(swell(x / 2100, z / 2100, seed + 1))), y0 = 90 + fbm(x / 1900, z / 1900, seed, 3) * 120;
    const teeth = smooth(0.42, 0.75, swell(x / 560, z / 560, seed + 2)) * (1 - tongue * 0.7) * (150 + ridge(x / 150, z / 150, seed + 3) * 70);
    const drift = 3.4 * Math.abs(Math.sin((x * 0.5 + z * 0.86) / 34 + noise(x / 130, z / 130, seed + 4) * 2.6)), crack = ridge(x / 170, z / 420, seed + 5);
    const ice = tongue * veil(x, z, 520, seed + 6, -0.12, 0.12) * smooth(0.25, 0.1, teeth / 200);
    const y = steps(y0, 46, 0.35 * tongue) + teeth + drift * (1 - ice) - ice * smooth(0.86, 0.98, crack) * 3.2 + rim(x, z) * (150 + ridge(x / 520, z / 520, seed + 7) * 130);
    return [y, 1 - ice, ice, 0];
  });
}
/** El bosque rojo: valles anchos, lomas redondas y lagos quietos. */
const LAKES = (seed: number): Hill[] => PONDS(seed).slice(0, 9).map((p) => ({ ...p, r: p.r * 1.25 }));
function roughWood(seed: number): Raw {
  const lakes = LAKES(seed);
  return paint((x, z) => {
    const hill = smooth(-0.3, 0.75, swell(x / 1250, z / 1250, seed + 1)), knob = smooth(0.15, 0.8, swell(x / 430, z / 430, seed + 2));
    let y = 30 + hill * 140 + knob * 34 + fbm(x / 180, z / 180, seed + 3, 2) * 5 + rim(x, z) * (170 + ridge(x / 700, z / 700, seed + 4) * 170), wet = 0;
    for (const p of lakes) { const q = Math.hypot(x - p.x, z - p.z) / (p.r * (1 + 0.2 * noise(x / 240, z / 240, seed + 5))); if (q > 1.9) continue; y = lerp(24, y, smooth(0.9, 1.9, q)); wet = Math.max(wet, smooth(1.02, 0.95, q)); }
    const leaf = veil(x, z, 260, seed + 6, 0.05, 0.3);
    return [y, leaf * (1 - wet) * 0.9, wet, (1 - wet) * (1 - leaf)];
  });
}
/** Los fiordos: tierra verde y alta que se corta contra brazos de mar. */
function roughFjord(seed: number): Raw {
  return paint((x, z) => {
    const wx = x + swell(x / 900, z / 900, seed + 1) * 260, wz = z + swell(x / 900 + 4, z / 900, seed + 2) * 260;
    const q = swell(wx / 1700, wz / 1700, seed + 3) + (Math.abs(x) + Math.abs(z)) / SIDE * 0.05, sea = smooth(-0.2, -0.3, q), shelf = smooth(-0.18, 0.02, q), high = smooth(0.12, 0.62, q);
    let y = lerp(7 + shelf * 44 + high * 210 * (0.72 + 0.28 * ridge(x / 420, z / 420, seed + 4)) + fbm(x / 230, z / 230, seed + 5, 2) * 8 * shelf, -22, sea);
    y = lerp(y, steps(y, 26, 0.65), shelf * (1 - sea));
    return [y + rim(x, z, 0.46) * (1 - sea) * 90, smooth(9, 5, y) * (1 - smooth(-0.1, 0, q)), 0, smooth(6, 12, y) * smooth(250, 150, y)];
  });
}
/** La noche larga: pampa helada, lomas bajas y lagunas de vidrio bajo el cielo. */
function roughNight(seed: number): Raw {
  const lakes = PONDS(seed);
  return paint((x, z) => {
    let y = 60 + fbm(x / 1400, z / 1400, seed, 3) * 74 + smooth(0.25, 0.8, swell(x / 620, z / 620, seed + 1)) * 62 + 1.4 * Math.abs(Math.sin((x * 0.7 + z * 0.7) / 23 + noise(x / 90, z / 90, seed + 2) * 2.4)), wet = 0;
    for (const p of lakes) { const q = Math.hypot(x - p.x, z - p.z) / (p.r * 1.35 * (1 + 0.24 * noise(x / 210, z / 210, seed + 3))); if (q > 1.8) continue; const base = 54 + fbm(p.x / 1400, p.z / 1400, seed, 3) * 74; y = lerp(base, y, smooth(0.92, 1.8, q)); wet = Math.max(wet, smooth(1.03, 0.95, q)); }
    const grass = veil(x, z, 480, seed + 4, 0.08, 0.3) * (1 - wet);
    return [y + rim(x, z) * (150 + ridge(x / 540, z / 540, seed + 5) * 160), (1 - wet) * (1 - grass), wet, grass];
  });
}
/** Donde se acaba la tierra: lomas de pasto, médanos y una playa larga al oeste. */
function roughEnd(seed: number): Raw {
  return paint((x, z) => {
    const edge = 2750 + fbm(z / 900, 1.5, seed, 2) * 420, off = edge - x, beach = smooth(420, 160, off), sea = smooth(10, -130, off);
    const hills = smooth(300, 1500, off) * (smooth(-0.2, 0.8, swell(x / 980, z / 980, seed + 1)) * 128 + ridge(x / 520, z / 520, seed + 2) * 30), sand = smooth(1250, 720, off);
    const y = 5 + smooth(120, 900, off) * 22 + hills * (1 - sand * 0.7) + sand * (1 - beach) * dunes(x, z, seed + 3) * 0.75 + fbm(x / 240, z / 240, seed + 4, 2) * 5 * (1 - beach);
    return [lerp(lerp(y, 3.4, beach * 0.85), -20, sea) + smooth(0.45, 0.5, Math.max(-x, Math.abs(z)) / SIDE) * (1 - sea) * 130, Math.max(sand, beach), 0, 1 - Math.max(sand, beach)];
  });
}

type Sow = Land['sow'];
/** Un bosque: `trees` es qué parte de los puntos lleva árbol, y `mix` cuáles, de más a menos. */
const wood = (trees: number, mix: readonly [PropKind, number, number, number][]): Sow => (dice, grow, steep, _sand, salt) => {
  if (salt > 0.35 || steep > 0.85 || dice > trees) return null;
  let q = dice / trees;
  for (const [kind, part, size, more] of mix) { if (q < part) return [kind, size + grow * more]; q -= part; }
  return null;
};
const none = (): Hill[] => [];
const [SHORE, PEAKS, COAST] = LANDS as [Land, Land, Land];
/** Lo que comparten las tierras con forma propia. */
const base = { names: [] as readonly string[], zone: (): [number, number, number, number] => [-3100, -3100, 3100, 3100], hills: none, sea: false, ease: (): number => 0.13, grade: 0.38, drops: 60000 };
/** Las etapas del rally (D-153). Cada una es su propio mundo: no salen en el menú de la Travesía. */
export const RALLY_LANDS: readonly Land[] = [
  {
    ...SHORE, id: 'rally1', name: 'Noche de sal', place: 'Etapa 1. De noche, del mar al campamento de San Brandón arriba.', seed: 23, look: 'travesia', town: { at: 3, long: 150 },
    stops: [
      { name: 'Salida', x: -2100, z: -3150 },
      { name: 'La Salmuera', x: -300, z: -2350 },
      { name: 'Ojo Ciego', x: 1500, z: -1500 },
      { name: 'San Brandón', x: 100, z: -250 },
      { name: 'Piedra Faro', x: 1500, z: 900 },
      { name: 'Campo Uno', x: -300, z: 1900 },
    ],
  },
  {
    ...PEAKS, id: 'rally2', name: 'Nubes abajo', place: 'Etapa 2. Al amanecer, de los frailejones al hielo.', look: 'nevado',
    stops: [
      { name: 'Salida', x: 1973, z: 2087 },
      { name: 'Las Señoras', x: 1674, z: -547 },
      { name: 'Laguna Sorda', x: 2615, z: -1558 },
      { name: 'La Cornisa', x: 2503, z: -3180 },
      { name: 'Boca Fría', x: -613, z: -2081 },
      { name: 'Campo Dos', x: -1102, z: 140 },
    ],
  },
  {
    ...COAST, id: 'rally3', name: 'El Descolgadero', place: 'Etapa 3. Al atardecer, del desierto alto a la playa.', look: 'duna', town: { at: 2, long: 80, empty: true },
    stops: [
      { name: 'Salida', x: -1940, z: 1748 },
      { name: 'Los Rieles', x: -644, z: 373 },
      { name: 'Oficina Muda', x: -1983, z: -1964 },
      { name: 'Animita', x: -666, z: -1915 },
      { name: 'El Filo', x: 71, z: 961 },
      { name: 'Campo Tres', x: 2594, z: -795 },
    ],
  },
  {
    ...base, id: 'rally4', name: 'Garganta', place: 'Etapa 4. A mediodía, por el fondo de los cañones.', seed: 41, look: 'canon', palette: 'garganta', soils: ['arena', 'sal', 'pasto', 'grava'], rough: roughGorge, low: true, drops: 90000, ease: () => 0.1,
    sow: (dice, grow, steep, sand, _salt, high) => (high > 0.3 ? (dice < 0.2 ? ['arbusto', 0.7 + grow * 0.6] : null) : steep > 0.6 ? (dice < 0.1 ? ['piedra', 0.6 + grow * 2.2] : null) : dice < 0.1 ? ['cactus', 0.8 + grow * 0.8] : dice < 0.16 ? ['dividivi', 0.8 + grow * 0.6] : dice < (sand > 0.5 ? 0.26 : 0.42) ? ['piedra', 0.4 + grow * grow * 2.4] : dice < 0.5 ? ['arbusto', 0.7 + grow * 0.7] : null),
    stops: [
      { name: 'Salida', x: -1637, z: 1762 },
      { name: 'La Grieta', x: -157, z: 2981 },
      { name: 'Paso del Eco', x: 1276, z: 2719 },
      { name: 'Las Agujas', x: 2085, z: 1192 },
      { name: 'Pozo Hondo', x: 2191, z: -572 },
      { name: 'Campo Cuatro', x: 1564, z: -2014 },
    ],
  },
  {
    ...base, id: 'rally5', name: 'El Espejo', place: 'Etapa 5. Un salar con una lámina de agua: el cielo queda abajo.', seed: 52, look: 'sal', palette: 'espejo', soils: ['arena', 'sal', 'pasto', 'grava'], rough: roughMirror, hills: ISLES, drops: 20000,
    sow: (dice, grow, _steep, sand, salt) => (salt > 0.5 ? (dice < 0.012 ? ['montonsal', 0.5 + grow * 0.8] : null) : sand > 0.5 ? (dice < 0.1 ? ['piedra', 0.5 + grow] : null) : dice < 0.42 ? ['cactus', 0.9 + grow * 1.3] : dice < 0.58 ? ['piedra', 0.5 + grow * grow * 2.4] : null),
    stops: [
      { name: 'Salida', x: 2187, z: 144 },
      { name: 'Isla Sola', x: 60, z: 1597 },
      { name: 'El Reflejo', x: -2290, z: 485 },
      { name: 'Ojos de Sal', x: -1589, z: -1999 },
      { name: 'Las Tres Hermanas', x: 785, z: -3035 },
      { name: 'Campo Cinco', x: 2977, z: -1328 },
    ],
  },
  {
    ...base, id: 'rally6', name: 'Verde hondo', place: 'Etapa 6. La selva después del aguacero.', seed: 63, look: 'selva', palette: 'verde', soils: ['barro', 'barro', 'pasto', 'barro'], rough: roughGreen, low: true, thick: 74, drops: 120000, ease: () => 0.15,
    sow: wood(0.72, [['helecho', 0.3, 0.8, 1.1], ['palma', 0.18, 0.9, 0.5], ['roble', 0.44, 0.9, 0.9], ['tronco', 0.04, 0.8, 0.5], ['piedra', 0.04, 0.6, 1.4]]), stops: [
      { name: 'Salida', x: -1731, z: 285 },
      { name: 'Quebrada Honda', x: -709, z: 1784 },
      { name: 'La Ceiba', x: 851, z: 1863 },
      { name: 'Vado Verde', x: 2091, z: 440 },
      { name: 'Los Micos', x: 2672, z: -1293 },
      { name: 'Campo Seis', x: 2416, z: -2639 },
    ],
  },
  {
    ...base, id: 'rally7', town: { at: 3, long: 80 }, name: 'La Puna', place: 'Etapa 7. Lagunas de colores a cuatro mil metros, y una tormenta en camino.', seed: 74, look: 'travesia', palette: 'puna', soils: ['arena', 'sal', 'pasto', 'grava'], rough: roughHigh, drops: 70000,
    sow: (dice, grow, steep, _sand, salt, high) => (salt > 0.3 ? null : high > 0.5 ? (dice < 0.34 ? ['arbusto', 0.5 + grow * 0.5] : dice < 0.4 ? ['piedra', 0.4 + grow * 1.5] : null) : dice < 0.12 + steep * 0.2 ? ['piedra', 0.5 + grow * grow * 2.6] : null),
    stops: [
      { name: 'Salida', x: 1110, z: 1748 },
      { name: 'Laguna Roja', x: -880, z: 2864 },
      { name: 'Los Flamencos', x: -2704, z: 2690 },
      { name: 'Tola Vieja', x: -2768, z: -199 },
      { name: 'El Suspiro', x: -773, z: -694 },
      { name: 'Campo Siete', x: 1028, z: 156 },
    ],
  },
  {
    ...base, id: 'rally8', name: 'Ceniza', place: 'Etapa 8. Alrededor de un volcán que no está dormido.', seed: 85, look: 'volcan', palette: 'ceniza', soils: ['arena', 'roca', 'pasto', 'roca'], rough: roughAsh, drops: 40000,
    sow: (dice, grow, _steep, sand) => (sand > 0.5 ? (dice < 0.05 ? ['piedra', 0.4 + grow * 1.2] : dice < 0.056 ? ['tronco', 0.8 + grow * 0.4] : null) : dice < 0.3 ? ['piedra', 0.5 + grow * grow * 3] : dice < 0.33 ? ['colmillo', 0.6 + grow * 0.8] : null),
    stops: [
      { name: 'Salida', x: 1400, z: -2408 },
      { name: 'Boca Vieja', x: 2941, z: -1144 },
      { name: 'La Lengua', x: 2508, z: 1930 },
      { name: 'Tizón', x: -64, z: 3006 },
      { name: 'Cuello Negro', x: -2345, z: 2813 },
      { name: 'Campo Ocho', x: -2727, z: -146 },
    ],
  },
  {
    ...base, id: 'rally9', town: { at: 2, long: 90 }, name: 'Los Colores', place: 'Etapa 9. Cerros pintados a capas, con la luz de la mañana.', seed: 96, look: 'canon', palette: 'colores', soils: ['arena', 'sal', 'pasto', 'grava'], rough: roughPaint, low: true, drops: 110000, ease: () => 0.11,
    sow: (dice, grow, steep, _sand, salt) => (salt > 0.5 || steep > 0.55 ? null : dice < 0.13 ? ['cactus', 1 + grow] : dice < 0.2 ? ['arbusto', 0.6 + grow * 0.6] : dice < 0.25 ? ['piedra', 0.4 + grow] : null),
    stops: [
      { name: 'Salida', x: 2990, z: 1920 },
      { name: 'Siete Capas', x: 2811, z: -121 },
      { name: 'Barro Rojo', x: 2067, z: -1351 },
      { name: 'La Paleta', x: 729, z: -1641 },
      { name: 'El Velo', x: -851, z: -453 },
      { name: 'Campo Nueve', x: -1659, z: 641 },
    ],
  },
  {
    ...base, id: 'rally10', name: 'Viento blanco', place: 'Etapa 10. Un glaciar que cruje y una nevada que lo borra todo.', seed: 107, look: 'nevado', palette: 'glaciar', soils: ['nieve', 'hielo', 'pasto', 'roca'], rough: roughIce, drops: 30000,
    sow: (dice, grow, _steep, _sand, salt) => (salt > 0.4 ? (dice < 0.05 ? ['hielo', 0.6 + grow * 1.2] : null) : dice < 0.045 ? ['colmillo', 0.7 + grow * 1.1] : dice < 0.1 ? ['piedra', 0.5 + grow * grow * 2.4] : null),
    stops: [
      { name: 'Salida', x: 1262, z: -1494 },
      { name: 'Grieta Azul', x: -1586, z: -1232 },
      { name: 'El Crujido', x: -1602, z: 282 },
      { name: 'Diente Blanco', x: 832, z: 1741 },
      { name: 'Refugio Cero', x: 2574, z: -351 },
      { name: 'Campo Diez', x: 2232, z: -2552 },
    ],
  },
  {
    ...base, id: 'rally11', name: 'Bosque rojo', place: 'Etapa 11. Otoño entre lagos, con la llovizna de la tarde.', seed: 118, look: 'bosque', palette: 'otono', soils: ['barro', 'hielo', 'pasto', 'grava'], rough: roughWood, thick: 66, drops: 90000,
    sow: wood(0.62, [['roble', 0.58, 0.8, 0.8], ['pino', 0.14, 0.8, 0.6], ['arbusto', 0.16, 0.7, 0.6], ['tronco', 0.05, 0.8, 0.5], ['piedra', 0.07, 0.6, 1.2]]), stops: [
      { name: 'Salida', x: 879, z: 225 },
      { name: 'Lago Quieto', x: -1196, z: 888 },
      { name: 'Los Caídos', x: -2400, z: -1826 },
      { name: 'Puente Viejo', x: -258, z: -2960 },
      { name: 'Hoja Seca', x: 2730, z: -2975 },
      { name: 'Campo Once', x: 2350, z: -796 },
    ],
  },
  {
    ...base, id: 'rally12', town: { at: 3, long: 90 }, name: 'Los brazos del mar', place: 'Etapa 12. Acantilados, pasto mojado y niebla que sube del agua.', seed: 129, look: 'costa', palette: 'fiordo', soils: ['arena', 'sal', 'pasto', 'roca'], rough: roughFjord, sea: true, drops: 90000,
    sow: (dice, grow, steep, sand, _salt, high) => (sand > 0.5 ? (dice < 0.05 ? ['piedra', 0.6 + grow * 1.6] : null) : high > 0.5 ? (dice < 0.06 && steep < 0.5 ? ['pino', 0.6 + grow * 0.5] : dice < 0.2 ? ['arbusto', 0.6 + grow * 0.6] : dice < 0.26 ? ['piedra', 0.5 + grow * grow * 2] : null) : dice < 0.14 ? ['piedra', 0.6 + grow * 2] : null),
    stops: [
      { name: 'Salida', x: 1400, z: -2408 },
      { name: 'El Mirador', x: 1923, z: -942 },
      { name: 'La Angostura', x: 684, z: 451 },
      { name: 'Puerto Calma', x: -306, z: 1766 },
      { name: 'Viento Largo', x: -2580, z: -122 },
      { name: 'Campo Doce', x: -967, z: -3012 },
    ],
  },
  {
    ...base, id: 'rally13', town: { at: 1, long: 60, empty: true }, name: 'La trece', place: 'Etapa 13. La que no se corría hace veinte años. De noche.', seed: 131, look: 'nieve', palette: 'nevado', soils: ['nieve', 'hielo', 'pasto', 'roca'], rough: roughNight, drops: 30000,
    sow: (dice, grow, _steep, _sand, salt, high) => (salt > 0.3 ? null : high > 0.5 ? (dice < 0.16 ? ['arbusto', 0.6 + grow * 0.5] : null) : dice < 0.035 ? ['pinonevado', 0.7 + grow * 0.6] : dice < 0.09 ? ['piedra', 0.5 + grow * grow * 2.2] : null),
    stops: [
      { name: 'Salida', x: -2273, z: -1403 },
      { name: 'Estancia Sola', x: -1196, z: 888 },
      { name: 'El Cencerro', x: -3100, z: 1838 },
      { name: 'La curva de Elías', x: -2909, z: -475 },
      { name: 'Mojón Veinte', x: -157, z: -142 },
      { name: 'Campo Trece', x: 441, z: 1739 },
    ],
  },
  {
    ...base, id: 'rally14', town: { at: 4, long: 140 }, name: 'Donde se acaba la tierra', place: 'Etapa 14. Al amanecer, hasta el último pueblo y la última playa.', seed: 142, look: 'costa', palette: 'final', soils: ['arena', 'sal', 'pasto', 'grava'], rough: roughEnd, sea: true, drops: 90000,
    sow: (dice, grow, steep, sand, _salt, high) => (sand > 0.5 ? (dice < 0.05 ? ['arbusto', 0.5 + grow * 0.5] : dice < 0.062 ? ['huesos', 0.8] : null) : high > 0.5 && steep < 0.6 ? (dice < 0.05 ? ['dividivi', 0.8 + grow * 0.6] : dice < 0.24 ? ['arbusto', 0.6 + grow * 0.7] : dice < 0.28 ? ['piedra', 0.5 + grow * 1.4] : null) : null),
    stops: [
      { name: 'Salida', x: 1234, z: 3095 },
      { name: 'La Tranquera', x: -1118, z: 3025 },
      { name: 'El Ventarrón', x: -2840, z: 2243 },
      { name: 'Pasto Largo', x: -2304, z: -491 },
      { name: 'San Fin', x: 210, z: -20 },
      { name: 'La última playa', x: 2715, z: 468 },
    ],
  },
];
export const landById = (id: string): Land => [...LANDS, ...RALLY_LANDS].find((l) => l.id === id) ?? LANDS[0]!;
