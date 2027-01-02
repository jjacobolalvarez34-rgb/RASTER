// DAKART: las tierras del Rally 2027 (D-210). Diez lugares de Arabia que existen, de mar a mar: la costa de Yanbu, Hisma,
// Al-Ula, los volcanes de Jáibar, las dunas del Nafud, el acantilado de Tuwaiq, el Rub al-Jali, Bir Hima, las montañas de
// Asir y la Tihama. La forma sigue la geología de cada uno, acomodada a 8 × 8 km; no son alturas medidas. En el juego +z
// es el norte y +x el oeste, así que el mar Rojo queda en +x.
//
// Todas suben y bajan seguido a propósito: fue lo que les faltó a las de 2026.

import { base, paint, rim, steps, veil, wood } from './land-kit.ts';
import { dunes, ridge, SIDE, swell, type Hill, type Land, type Raw } from './lands.ts';
import { fbm, lerp, noise, rng, smooth } from './util.ts';

/** Lomas que no hay cómo rodear: donde va la ruta, siempre hay una. De `-k` a `k` metros. */
const roll = (x: number, z: number, size: number, seed: number, k: number): number => (swell(x / size, z / size, seed) + 0.45 * swell(x / size / 0.43, z / size / 0.43, seed + 1)) * k;
/** Un cerro de arenisca: pared derecha, hombros redondos y el techo casi plano. `q` es 0 en el centro y 1 al pie. */
const butte = (q: number): number => 0.16 * smooth(1.25, 0.9, q) + 0.66 * smooth(0.96, 0.74, q) + 0.18 * smooth(0.72, 0.2, q);
/** Sitios al azar que no se montan unos sobre otros. */
function scatter(seed: number, count: number, room: number, one: (r: () => number) => Hill, ok: (h: Hill) => boolean = () => true): Hill[] {
  const r = rng(seed), out: Hill[] = [];
  for (let i = 0; i < 900 && out.length < count; i++) { const h = one(r); if (ok(h) && out.every((o) => Math.hypot(o.x - h.x, o.z - h.z) > (o.r + h.r) * room)) out.push(h); }
  return out;
}

/** El mar Rojo: playa de coral, la sabja blanca detrás, médanos bajos y, al este, los granitos del Radua. */
function roughRedSea(seed: number): Raw {
  return paint((x, z) => {
    const shore = 2700 + fbm(z / 950, 1.5, seed, 2) * 360 + fbm(z / 210, 4.5, seed + 1, 2) * 60, off = shore - x, sea = smooth(6, -150, off), beach = smooth(260, 90, off);
    const pan = smooth(320, 480, off) * smooth(1500, 1150, off + swell(x / 700, z / 700, seed + 2) * 420) * smooth(-0.3, 0, swell(x / 900, z / 620, seed + 12)), sand = smooth(620, 1300, off) * smooth(3000, 2200, off + swell(x / 800, z / 800, seed + 3) * 300);
    const wx = x + swell(x / 560, z / 560, seed + 4) * 170, wz = z + swell(x / 560 + 5, z / 560, seed + 5) * 170, high = smooth(2500, 5200, off), wadi = smooth(0.05, 0.3, Math.abs(swell(wx / 1350, wz / 1350, seed + 6)));
    const granite = high * wadi * (ridge(wx / 820, wz / 820, seed + 7) * 215 + ridge(x / 240, z / 240, seed + 8) * 40 + 34);
    const y = 4 + smooth(300, 5200, off) * 62 + sand * dunes(x, z, seed + 9) * 0.9 + (1 - pan) * smooth(500, 1400, off) * roll(x, z, 380, seed + 10, 13) + granite + fbm(x / 170, z / 170, seed + 11, 2) * 4 * (1 - pan);
    const loose = Math.max(beach, sand * (1 - high * 0.6) * veil(x, z, 520, seed + 13, -0.25, 0.05));
    return [lerp(lerp(lerp(y, 3.6, beach * 0.85), 4.4, pan * 0.92), -20, sea) + rim(x, z, 0.462) * (1 - sea) * 130 * smooth(300, 900, off), loose * (1 - pan), pan, (1 - loose) * (1 - pan) * smooth(0.3, 0.12, wadi) * 0.8];
  });
}
/** Hisma: un mar de arena roja del que salen cerros de arenisca, parados como barcos. */
const SHIPS = (seed: number): Hill[] => scatter(seed * 61 + 7, 46, 0.86, (r) => ({ x: (r() - 0.5) * 7400, z: (r() - 0.5) * 7400, r: 130 + r() ** 1.6 * 330, h: 95 + r() * 150 }));
function roughHisma(seed: number): Raw {
  const ships = SHIPS(seed);
  return paint((x, z) => {
    let up = 0, stone = 0;
    for (const o of ships) {
      const a = Math.atan2(z - o.z, x - o.x), q = Math.hypot(x - o.x, z - o.z) / (o.r * (1 + 0.2 * noise(Math.cos(a) * 1.7 + o.x, Math.sin(a) * 1.7, seed + 1))) + noise(x / 46, z / 46, seed + 2) * 0.07;
      if (q > 1.35) continue;
      // La arena se recuesta contra el pie, y el techo queda partido por grietas.
      up = Math.max(up, butte(q) * o.h * (0.84 + 0.16 * ridge(x / 92, z / 92, seed + 3)) - smooth(0.9, 0.98, ridge(x / 120, z / 300, seed + 4)) * smooth(0.9, 0.6, q) * 22);
      stone = Math.max(stone, smooth(1.04, 0.95, q));
    }
    const y = 70 + fbm(x / 1700, z / 1700, seed + 5, 2) * 46 + roll(x, z, 420, seed + 6, 17) + (1 - stone) * dunes(x, z, seed + 7) * 0.42 + up, grass = veil(x, z, 620, seed + 8, 0.16, 0.34) * (1 - stone);
    return [y + rim(x, z) * (120 + ridge(x / 520, z / 520, seed + 9) * 130), (1 - stone) * (1 - grass), 0, grass * 0.85];
  });
}
/** Al-Ula: un macizo de arenisca partido por pasillos anchos, con palmeras en el valle y agujas sueltas. */
function roughUla(seed: number): Raw {
  return paint((x, z) => {
    const wx = x + swell(x / 430, z / 430, seed + 1) * 150, wz = z + swell(x / 430 + 7, z / 430, seed + 2) * 150;
    // El valle grande va de sur a norte; los pasillos siguen las grietas de la roca y se cruzan en ángulo.
    const valley = Math.abs(x + fbm(z / 1300, 2.5, seed + 3, 2) * 900 + 200) / 620, u = swell((wx + wz * 0.35) / 760, wz / 2100, seed + 4), v = swell(wx / 2300, (wz - wx * 0.3) / 820, seed + 5);
    const hall = Math.min(Math.abs(u), Math.abs(v) * 1.15), wall = Math.min(smooth(0.11, 0.2, hall), smooth(0.8, 1.15, valley)), needle = smooth(0.6, 0.78, swell(x / 104, z / 104, seed + 6)) * (1 - wall) * smooth(0.9, 1.2, valley) * 48;
    const roof = 150 + fbm(x / 1100, z / 1100, seed + 7, 2) * 70 - ridge(x / 150, z / 420, seed + 8) * 34;
    let y = 44 + (z / SIDE) * 40 + (1 - wall) * (roll(x, z, 330, seed + 9, 13) + fbm(x / 130, z / 130, seed + 10, 2) * 4) + wall * roof + needle;
    y = lerp(y, steps(y, 31, 0.5), smooth(0.2, 0.5, wall));
    const floor = 1 - smooth(0.02, 0.14, wall), oasis = floor * smooth(1, 0.55, valley);
    return [y + rim(x, z) * 130, floor * (1 - oasis * 0.9) * veil(x, z, 380, seed + 11, -0.45, -0.1), 0, oasis * veil(x, z, 300, seed + 12, -0.2, 0.1)];
  });
}
/** Jáibar: una meseta de basalto con coladas negras y conos; dos de los volcanes son blancos. La tierra suelta es su ceniza clara. */
export const PALE: readonly Hill[] = [{ x: 500, z: 900, r: 1050, h: 330 }, { x: -1500, z: -500, r: 800, h: 230 }];
const DARKS = (seed: number): Hill[] => scatter(seed * 71 + 3, 24, 0.84, (r) => { const q = 190 + r() ** 1.8 * 380; return { x: (r() - 0.5) * 7300, z: (r() - 0.5) * 7300, r: q, h: q * (0.3 + r() * 0.14) }; }, (h) => PALE.every((p) => Math.hypot(p.x - h.x, p.z - h.z) > p.r + h.r * 0.8));
function roughJaibar(seed: number): Raw {
  const cones = DARKS(seed);
  return paint((x, z) => {
    const flow = swell(x / 760, z / 420, seed + 1) + 0.4 * swell(x / 210, z / 210, seed + 2), lava = smooth(0.02, 0.16, flow);
    let y = 90 + fbm(x / 1800, z / 1800, seed + 3, 2) * 70 + roll(x, z, 360, seed + 4, 15) + lava * (9 + ridge(x / 70, z / 70, seed + 5) * 6 + ridge(x / 230, z / 230, seed + 6) * 9), ash = (1 - lava) * veil(x, z, 700, seed + 7, 0.02, 0.24) * 0.8;
    for (const c of cones) {
      const q = Math.hypot(x - c.x, z - c.z) / (c.r * (1 + 0.1 * noise(x / 240, z / 240, seed + 8)));
      if (q > 1) continue;
      const side = (1 - q) ** 1.15;
      y += (q < 0.24 ? lerp(0.62, 0.84, smooth(0, 0.24, q)) : side) * c.h; ash *= smooth(0.8, 1, q);
    }
    // Los blancos: anchos, con surcos de agua que bajan parejos desde el borde del cráter.
    for (const c of PALE) {
      const a = Math.atan2(z - c.z, x - c.x), q = Math.hypot(x - c.x, z - c.z) / c.r;
      if (q > 1.25) continue;
      const rill = ridge(Math.cos(a) * 9, Math.sin(a) * 9, seed + 9), up = q < 0.26 ? lerp(0.46, 0.74, smooth(0.05, 0.26, q)) : 0.74 * ((1 - Math.min(1, q)) / 0.74) ** 1.25;
      y += up * c.h * (1 - rill * 0.13 * smooth(0.26, 0.45, q)); ash = Math.max(ash, smooth(1.2, 0.92, q + noise(x / 90, z / 90, seed + 10) * 0.12));
    }
    return [y + rim(x, z) * (110 + ridge(x / 560, z / 560, seed + 11) * 120), ash, 0, 0];
  });
}
/** El Nafud: dunas rojas de sesenta metros, en media luna, con hoyos hondos al pie. En el centro, el oasis de Yubba y sus cerros. */
export const OASIS = { x: 300, z: 350, r: 950 };
function roughNafud(seed: number): Raw {
  const rocks: Hill[] = [{ x: 1500, z: 700, r: 560, h: 230 }, { x: 1250, z: -250, r: 330, h: 150 }, { x: -2900, z: -2500, r: 480, h: 200 }];
  return paint((x, z) => {
    const q = Math.hypot(x - OASIS.x, z - OASIS.z) / (OASIS.r * (1 + 0.25 * noise(x / 500, z / 500, seed + 1))), flat = smooth(1.15, 0.7, q);
    const wx = x + swell(x / 900, z / 900, seed + 2) * 260, run = (wx * 0.8 + z * 0.6) / 620 + fbm(x / 1300, z / 1300, seed + 3, 2) * 1.3, p = run - Math.floor(run), tall = 0.5 + 0.5 * smooth(-0.5, 0.5, swell(x / 980, z / 980, seed + 4));
    const face = p < 0.7 ? smooth(0, 0.7, p) : 1 - smooth(0.7, 1, p), hole = smooth(0.45, 0.8, swell(x / 430, z / 430, seed + 5)) * 26;
    let y = 60 + fbm(x / 2100, z / 2100, seed + 6, 2) * 50 + (1 - flat) * (face * 56 * tall - hole + dunes(x, z, seed + 7) * 0.34), stone = 0;
    for (const o of rocks) { const k = Math.hypot(x - o.x, z - o.z) / o.r + noise(x / 70, z / 70, seed + 8) * 0.14; if (k < 1.2) { y += smooth(1.1, 0.25, k) * o.h * (0.75 + 0.25 * ridge(x / 130, z / 130, seed + 9)); stone = Math.max(stone, smooth(1.06, 0.94, k)); } }
    return [lerp(y, 52, flat * (1 - stone) * 0.9) + rim(x, z) * 110, (1 - stone) * (1 - flat * 0.9), 0, flat * (1 - stone)];
  });
}
/** Tuwaiq: una meseta que sube despacio hacia el oeste y se corta de golpe. Abajo, la llanura con acacias. */
const brinkAt = (z: number, seed: number): number => 350 + fbm(z / 1500, 0.5, seed + 1, 2) * 520 + swell(z / 310, 3.5, seed + 2) * 190;
function roughTuwaiq(seed: number): Raw {
  return paint((x, z) => {
    const off = x - brinkAt(z, seed) - swell(x / 260, z / 260, seed + 3) * 90;
    // Los boquetes por donde se puede bajar: ahí el filo se vuelve una ladera larga.
    const pass = smooth(0.1, 0.42, swell(z / 760, 7.5, seed + 4)), wide = lerp(110, 900, pass), fall = smooth(-wide * 0.35, wide * 0.65, off), up = 1 - fall;
    const wadi = smooth(0.03, 0.24, Math.abs(swell((x + swell(x / 500, z / 500, seed + 5) * 190) / 1250, z / 1250, seed + 6)));
    let y = 24 + up * (205 + smooth(-4200, 300, x) * 70) - up * (1 - wadi) * 74 * smooth(-3900, -3000, x) + roll(x, z, 390, seed + 7, 12) * (0.6 + up * 0.5) + fbm(x / 160, z / 160, seed + 8, 2) * 4;
    y = lerp(y, steps(y, 24, 0.75), (1 - pass) * smooth(0.02, 0.2, fall) * smooth(0.99, 0.9, fall));
    // Torres que se desprendieron del filo.
    const tower = smooth(0.66, 0.82, swell(x / 150, z / 150, seed + 9)) * smooth(0, 120, off) * smooth(620, 300, off) * (1 - pass) * 96, low = fall * (1 - smooth(0.2, 0.6, tower / 96));
    const sand = low * veil(x, z, 560, seed + 10, 0, 0.2), grass = Math.max(low * (1 - sand) * veil(x, z, 400, seed + 11, 0, 0.24), up * (1 - wadi) * 0.9);
    return [y + tower + rim(x, z) * 120, sand, low * (1 - sand) * (1 - grass) * veil(x, z, 640, seed + 12, 0.22, 0.34), grass];
  });
}
/** El Rub al-Jali: cadenas de dunas de cien metros y, entre una y otra, pasillos planos de sal y yeso. */
function roughEmpty(seed: number): Raw {
  return paint((x, z) => {
    const wx = x + swell(x / 1500, z / 1500, seed + 1) * 420 + swell(x / 420, z / 420, seed + 2) * 90, run = wx / 1180 + z / 5200, p = Math.abs(run - Math.floor(run) - 0.5) * 2;
    // La cadena no es pareja: tiene picos en estrella y cuellos bajos por donde se cruza.
    const star = smooth(-0.55, 0.5, swell(x / 640, z / 640, seed + 3)), chain = smooth(0.36, 0.98, p), arm = ridge(x / 300, z / 300, seed + 4);
    const sand = smooth(0.3, 0.44, p), pan = smooth(0.3, 0.16, p) * veil(x, z, 900, seed + 5, -0.3, 0), dune = chain * (34 + 74 * star) * (0.8 + 0.28 * arm);
    const y = 18 + dune + sand * dunes(x, z, seed + 6) * 0.5 + (1 - sand) * (1 - pan) * roll(x, z, 300, seed + 7, 7) + fbm(x / 2200, z / 2200, seed + 8, 2) * 16 * (1 - pan * 0.6);
    return [y + rim(x, z) * 120, Math.max(sand, (1 - pan) * 0.7), pan * (1 - sand), 0];
  });
}
/** Bir Hima: cerros de granito y arenisca comidos por el viento, con cauces de grava entre ellos. Las rocas están llenas de dibujos. */
function roughHima(seed: number): Raw {
  return paint((x, z) => {
    const wx = x + swell(x / 620, z / 620, seed + 1) * 210, wz = z + swell(x / 620 + 4, z / 620, seed + 2) * 210, wadi = smooth(0.04, 0.28, Math.abs(swell(wx / 1200, wz / 1200, seed + 3)));
    const dome = smooth(0.06, 0.62, swell(wx / 560, wz / 560, seed + 4)), slab = ridge(x / 190, z / 260, seed + 5), up = dome * wadi;
    let y = 120 + fbm(x / 1700, z / 1700, seed + 6, 2) * 70 + up * (150 + slab * 46) + roll(x, z, 350, seed + 7, 17) + fbm(x / 120, z / 120, seed + 8, 2) * 4;
    y = lerp(y, steps(y, 27, 0.55), up);
    const floor = 1 - smooth(0.05, 0.3, up), sand = floor * veil(x, z, 430, seed + 9, -0.05, 0.2);
    return [y + rim(x, z) * 150, sand, 0, floor * (1 - sand) * veil(x, z, 360, seed + 10, 0.24, 0.5) * 0.7];
  });
}
/** Asir: montañas verdes de tres mil metros, con las laderas cortadas en terrazas y la niebla metida en los valles. */
function roughAsir(seed: number): Raw {
  return paint((x, z) => {
    const wx = x + swell(x / 760, z / 760, seed + 1) * 240, wz = z + swell(x / 760 + 5, z / 760, seed + 2) * 240, cut = smooth(0.03, 0.36, Math.abs(swell(wx / 1400 + 11, wz / 1400, seed + 3)));
    const hill = smooth(0.08, 0.95, ridge(wx / 1250, wz / 1250, seed + 4)) * cut, spur = ridge(wx / 400, wz / 400, seed + 5), farm = veil(x, z, 620, seed + 6, -0.12, 0.12) * (1 - smooth(0.62, 0.85, hill));
    let y = 110 - (x / SIDE) * 90 + hill * 250 + spur * 46 * (0.15 + hill) + roll(x, z, 340, seed + 7, 13) + fbm(x / 150, z / 150, seed + 8, 2) * 6;
    // Las terrazas: muros de piedra cada cuatro metros, hechos a mano.
    y = lerp(y, steps(y, 4.4, 0.85), farm * smooth(0.04, 0.16, hill) * 0.8);
    const bare = smooth(0.6, 0.9, hill) * veil(x, z, 260, seed + 9, 0, 0.24), mud = veil(x, z, 320, seed + 10, 0.14, 0.34) * (1 - smooth(0.2, 0.5, hill));
    return [y + rim(x, z) * 160, mud, 0, (1 - mud * 0.85) * (1 - bare)];
  });
}
/** La Tihama: el último escalón de la montaña, cauces secos, palmeras y médanos, hasta el mar Rojo otra vez. */
function roughTihama(seed: number): Raw {
  return paint((x, z) => {
    const shore = 2850 + fbm(z / 900, 1.5, seed, 2) * 340, off = shore - x, sea = smooth(6, -140, off), beach = smooth(340, 120, off), high = smooth(2700, 5400, off + swell(x / 900, z / 900, seed + 1) * 500);
    const wx = x + swell(x / 520, z / 520, seed + 2) * 160, wz = z + swell(x / 520 + 3, z / 520, seed + 3) * 160, wadi = smooth(0.04, 0.26, Math.abs(swell(wx / 1900, wz / 1000, seed + 4)));
    const hills = high * wadi * (ridge(wx / 760, wz / 760, seed + 5) * 250 + ridge(x / 230, z / 230, seed + 6) * 40 + 30), sand = smooth(420, 800, off) * smooth(2700, 1900, off + swell(x / 700, z / 700, seed + 7) * 420);
    const y = 4.5 + smooth(300, 5600, off) * 80 + hills + smooth(500, 1200, off) * roll(x, z, 360, seed + 8, 14) + sand * dunes(x, z, seed + 9) * 0.85 + fbm(x / 190, z / 190, seed + 10, 2) * 4 * smooth(200, 700, off), loose = Math.max(beach, sand * veil(x, z, 480, seed + 11, -0.3, 0));
    return [lerp(lerp(y, 3.4, beach * 0.85), -20, sea) + rim(x, z, 0.462) * (1 - sea) * 120 * smooth(300, 900, off), loose, 0, (1 - loose) * lerp(0.9, 0.3, high) * veil(x, z, 520, seed + 12, -0.35, 0)];
  });
}

/** Acacias, matas secas y piedra suelta: lo que crece donde casi no llueve. */
const scrub = (trees: number, bush: number, rocks: number): Land['sow'] => (dice, grow, steep, sand, salt) => {
  if (salt > 0.4) return dice < 0.008 ? ['huesos', 0.8] : null;
  if (steep > 0.6) return dice < 0.1 ? ['piedra', 0.6 + grow * grow * 2.4] : null;
  const k = sand > 0.5 ? 0.4 : 1;
  if (dice < trees * k) return ['dividivi', 0.9 + grow * 0.9];
  if (dice < (trees + bush) * k) return ['arbusto', 0.6 + grow * 0.6];
  return dice > 1 - rocks * k ? ['piedra', 0.4 + grow * grow * 2.2] : null;
};
/** Lo mismo, con palmeras donde la tierra es buena. */
const oasis = (palms: number, rest: Land['sow']): Land['sow'] => (dice, grow, steep, sand, salt, high) => (high > 0.5 && steep < 0.4 && dice < palms ? ['palma', 0.8 + grow * 0.6] : rest(dice, grow, steep, sand, salt, high));

/** Camellos sueltos donde el piso es parejo. */
const herd = (k: number, rest: Land['sow']): Land['sow'] => (dice, grow, steep, sand, salt, high) => (dice > 0.5 && dice < 0.5 + k && steep < 0.25 && salt < 0.4 ? ['camello', 0.92 + grow * 0.2] : rest(dice, grow, steep, sand, salt, high));

const DRY = ['arena', 'sal', 'pasto', 'grava'] as const;
/** Las etapas del Rally 2027, en orden. */
export const ARABIA: readonly Land[] = [
  {
    ...base, tied: true, id: 'arabia1', name: 'Mar Rojo', place: 'Yanbu. De la playa de coral a los granitos del monte Radua.', seed: 211, look: 'costa', palette: 'marrojo', soils: DRY, rough: roughRedSea, sea: true, town: { at: 3, long: 110 }, ease: () => 0.15,
    sow: herd(0.003, oasis(0.3, scrub(0.05, 0.16, 0.16))),
    stops: [{ name: 'Salida', x: 2150, z: -3000 }, { name: 'La Sabja', x: 1500, z: -1500 }, { name: 'Los Médanos', x: 200, z: -500 }, { name: 'Yanbu del Palmar', x: -700, z: 1000 }, { name: 'Uadi Radua', x: -1250, z: 2500 }, { name: 'Campo Radua', x: -2850, z: 2250 }],
  },
  {
    ...base, tied: true, id: 'arabia2', name: 'Hisma', place: 'El desierto rojo del norte: arena y cerros que parecen barcos.', seed: 222, look: 'canon', palette: 'hisma', soils: DRY, rough: roughHisma, low: true, drops: 60000, ease: () => 0.16,
    sow: herd(0.004, scrub(0.02, 0.15, 0.06)),
    stops: [{ name: 'Salida', x: -2600, z: -2700 }, { name: 'Bayda', x: -1100, z: -1500 }, { name: 'Las Columnas', x: 900, z: -2100 }, { name: 'Uadi Disa', x: 2400, z: -300 }, { name: 'El Arco', x: 500, z: 900 }, { name: 'Campo Hisma', x: -900, z: 2700 }],
  },
  {
    ...base, tied: true, id: 'arabia3', name: 'Al-Ula', place: 'Pasillos de roca, tumbas talladas y un valle de palmeras.', seed: 233, look: 'canon', palette: 'ula', soils: DRY, rough: roughUla, low: true, drops: 70000, town: { at: 4, long: 100 }, ease: () => 0.14,
    sow: oasis(0.5, scrub(0.05, 0.14, 0.14)),
    stops: [{ name: 'Salida', x: 2500, z: -2700 }, { name: 'La Roca del Elefante', x: 1000, z: -1900 }, { name: 'Jebel Ikma', x: 2200, z: -100 }, { name: 'Hegra', x: 1100, z: 1700 }, { name: 'El pueblo viejo', x: -300, z: 300 }, { name: 'Campo Hegra', x: -2200, z: 2100 }],
  },
  {
    ...base, tied: true, id: 'arabia4', name: 'Jáibar', place: 'Un campo de lava negra con dos volcanes blancos en el medio.', seed: 244, look: 'volcan', palette: 'jaibar', soils: ['arena', 'sal', 'pasto', 'roca'], rough: roughJaibar, drops: 50000, ease: () => 0.16,
    sow: (dice, grow, steep, sand) => (sand > 0.5 ? (dice < 0.05 ? ['piedra', 0.4 + grow] : null) : dice < 0.26 ? ['piedra', 0.5 + grow * grow * 2.8] : dice < 0.3 && steep < 0.5 ? ['arbusto', 0.5 + grow * 0.5] : null),
    stops: [{ name: 'Salida', x: 2700, z: -2500 }, { name: 'La Colada', x: 900, z: -2100 }, { name: 'Jebel Bayda', x: -700, z: -900 }, { name: 'La Silla', x: -900, z: 1200 }, { name: 'Jebel Abiad', x: 1500, z: 1900 }, { name: 'Campo Abiad', x: 2500, z: 300 }],
  },
  {
    ...base, tied: true, id: 'arabia5', name: 'El Nafud', place: 'Dunas rojas de sesenta metros y un oasis en la mitad.', seed: 255, look: 'duna', palette: 'nafud', soils: DRY, rough: roughNafud, drops: 12000, town: { at: 3, long: 90 }, ease: () => 0.19, grade: 0.34,
    sow: herd(0.004, oasis(0.42, (dice, grow, _steep, sand) => (sand > 0.5 ? (dice < 0.05 ? ['arbusto', 0.5 + grow * 0.5] : dice < 0.056 ? ['huesos', 0.8] : null) : dice < 0.12 ? ['piedra', 0.5 + grow * 1.8] : null))),
    stops: [{ name: 'Salida', x: -2700, z: -1700 }, { name: 'El Hoyo', x: -1500, z: -500 }, { name: 'La Media Luna', x: -400, z: -2000 }, { name: 'Yubba', x: 300, z: 350 }, { name: 'Cresta Roja', x: -1100, z: 2100 }, { name: 'Campo Salma', x: 1900, z: 2700 }],
  },
  {
    ...base, tied: true, id: 'arabia6', name: 'El Filo del Mundo', place: 'La meseta de Tuwaiq se acaba de golpe. Hay que encontrar por dónde bajar.', seed: 266, look: 'canon', palette: 'tuwaiq', soils: DRY, rough: roughTuwaiq, drops: 60000, town: { at: 1, long: 90 }, ease: () => 0.15, grade: 0.34,
    sow: (dice, grow, steep, sand, salt, high) => (high > 0.5 && steep < 0.4 && dice < 0.1 ? ['dividivi', 1 + grow * 0.9] : scrub(0.03, 0.12, 0.2)(dice, grow, steep, sand, salt, high)),
    stops: [{ name: 'Salida', x: -2800, z: -2600 }, { name: 'Diría', x: -1500, z: -1400 }, { name: 'Uadi Hanifa', x: -2100, z: 700 }, { name: 'El Filo', x: -200, z: 1500 }, { name: 'Las Acacias', x: 2100, z: 300 }, { name: 'Campo Tuwaiq', x: 2500, z: -2300 }],
  },
  {
    ...base, tied: true, id: 'arabia7', name: 'El Cuarto Vacío', place: 'El Rub al-Jali: la mayor extensión de arena del mundo. Aquí no vive nadie.', seed: 277, look: 'duna', palette: 'vacio', soils: DRY, rough: roughEmpty, drops: 8000, town: { at: 1, long: 60, empty: true }, ease: () => 0.18, grade: 0.34,
    sow: (dice, _grow, _steep, sand, salt) => (salt > 0.5 ? null : sand > 0.5 ? (dice < 0.008 ? ['huesos', 0.9] : dice < 0.02 ? ['arbusto', 0.5] : null) : dice < 0.03 ? ['piedra', 0.5] : null),
    stops: [{ name: 'Salida', x: 2700, z: 2500 }, { name: 'Al-Fau', x: 1900, z: 1000 }, { name: 'La Cadena', x: 300, z: 1700 }, { name: 'El Pozo', x: -900, z: 0 }, { name: 'La Estrella', x: 400, z: -1700 }, { name: 'El Refugio', x: -1900, z: -2700 }],
  },
  {
    ...base, tied: true, id: 'arabia8', name: 'Bir Hima', place: 'De noche, entre rocas dibujadas hace siete mil años.', seed: 288, look: 'canon', palette: 'hima', soils: DRY, rough: roughHima, low: true, drops: 80000, ease: () => 0.16,
    sow: scrub(0.07, 0.18, 0.2),
    stops: [{ name: 'Salida', x: -2600, z: 2300 }, { name: 'El Uadi', x: -1300, z: 900 }, { name: 'Los Siete Pozos', x: 300, z: 1700 }, { name: 'La Roca Escrita', x: 1700, z: 300 }, { name: 'Jebel Kaukab', x: 300, z: -1200 }, { name: 'Campo Nayrán', x: 2000, z: -2700 }],
  },
  {
    ...base, tied: true, id: 'arabia9', name: 'Las nubes de Asir', place: 'Montañas verdes de tres mil metros, terrazas y niebla.', seed: 299, look: 'selva', palette: 'asir', soils: ['barro', 'barro', 'pasto', 'roca'], rough: roughAsir, low: true, thick: 54, drops: 90000, town: { at: 3, long: 110, hang: 2.4 }, ease: () => 0.17,
    sow: wood(0.5, [['pino', 0.4, 0.7, 0.5], ['arbusto', 0.3, 0.7, 0.7], ['dividivi', 0.12, 0.9, 0.6], ['piedra', 0.18, 0.5, 1.5]]),
    stops: [{ name: 'Salida', x: -2500, z: 2300 }, { name: 'Abha', x: -1500, z: 900 }, { name: 'Jebel Sauda', x: 200, z: 1500 }, { name: 'Ríyal Alma', x: 1300, z: 100 }, { name: 'La Cuesta', x: 200, z: -1500 }, { name: 'Campo Asir', x: 2100, z: -2400 }],
  },
  {
    ...base, tied: true, id: 'arabia10', name: 'La Tihama', place: 'La última bajada, hasta el mar Rojo otra vez.', seed: 310, look: 'costa', palette: 'tihama', soils: DRY, rough: roughTihama, sea: true, town: { at: 4, long: 130 }, ease: () => 0.15,
    sow: herd(0.009, oasis(0.24, scrub(0.08, 0.2, 0.1))),
    stops: [{ name: 'Salida', x: -2700, z: 2500 }, { name: 'El Último Filo', x: -1900, z: 900 }, { name: 'Uadi Baish', x: -500, z: -300 }, { name: 'Los Camellos', x: 300, z: -1900 }, { name: 'Al-Birk', x: 1700, z: -900 }, { name: 'La orilla', x: 2640, z: 1750 }],
  },
];
