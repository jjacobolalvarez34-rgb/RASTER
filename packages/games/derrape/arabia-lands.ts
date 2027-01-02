// DAKART: las tierras del Rally 2027 (D-210, D-211). Diez lugares de Arabia que existen, de mar a mar: la costa de Yanbu,
// Hisma, Al-Ula, los volcanes de Jáibar, las dunas del Nafud, el acantilado de Tuwaiq, el Rub al-Jali, Bir Hima, las montañas
// de Asir y la Tihama. Las montañas, los valles, los cráteres y la costa salen de alturas medidas (scripts/relieve), con cada
// lugar acomodado a 8 × 8 km. Encima, el juego pone lo que la medida no alcanza a ver: lomas, médanos, filos y pisos. En el
// juego +z es el norte y +x el oeste, así que el mar Rojo queda en +x.

import { base, rim, steps, veil, wood } from './land-kit.ts';
import { dunes, LOW, ridge, SIDE, spread, swell, tilt, unpack, type Hill, type Land, type Raw } from './lands.ts';
import { ASIR } from './relief/asir.ts';
import { HIMA } from './relief/hima.ts';
import { HISMA } from './relief/hisma.ts';
import { JAIBAR } from './relief/jaibar.ts';
import { MARROJO } from './relief/marrojo.ts';
import { NAFUD } from './relief/nafud.ts';
import { TIHAMA } from './relief/tihama.ts';
import { TUWAIQ } from './relief/tuwaiq.ts';
import { ULA } from './relief/ula.ts';
import { VACIO } from './relief/vacio.ts';
import { clamp, fbm, lerp, noise, smooth } from './util.ts';

/** Lomas que no hay cómo rodear: donde va la ruta, siempre hay una. De `-k` a `k` metros. */
const roll = (x: number, z: number, size: number, seed: number, k: number): number => (swell(x / size, z / size, seed) + 0.45 * swell(x / size / 0.43, z / size / 0.43, seed + 1)) * k;
/** Filos de piedra para lo empinado: lo que una medida cada treinta metros no alcanza a ver. */
const crag = (x: number, z: number, seed: number, k: number): number => ridge(x / 210, z / 210, seed) * 20 * k + ridge(x / 82, z / 82, seed + 1) * 8 * k;

/** Recorre un relieve medido a ocho metros por punto. `s` es lo empinado (metros por metro) y `up`, cuánto sobresale de lo que lo rodea. */
function over(r: { n: number; unit: number; data: string }, at: (x: number, z: number, y: number, s: number, up: number) => readonly [number, number, number, number]): Raw {
  const g = spread(unpack(r), r.n), h = new Float32Array(LOW * LOW), k = new Float32Array(LOW * LOW * 3), mid = new Float32Array(LOW * LOW), wide = new Float32Array(LOW * LOW), R = 44;
  // El promedio de lo que hay a 350 metros, primero a lo largo y después a lo ancho.
  for (const [from, to, a, b] of [[g, mid, 1, LOW], [mid, wide, LOW, 1]] as const) for (let j = 0; j < LOW; j++) {
    let sum = 0;
    for (let d = -R; d <= R; d++) sum += from[j * b + clamp(d, 0, LOW - 1) * a]!;
    for (let i = 0; i < LOW; i++) { to[j * b + i * a] = sum / (2 * R + 1); sum += from[j * b + Math.min(LOW - 1, i + R + 1) * a]! - from[j * b + Math.max(0, i - R) * a]!; }
  }
  for (let gz = 0, c = 0; gz < LOW; gz++) for (let gx = 0; gx < LOW; gx++, c++) {
    const y = g[c]!, s = tilt(g, clamp(gz, 4, LOW - 5) * LOW + clamp(gx, 4, LOW - 5), 4), [v, a, b, d] = at(gx * 8 - SIDE / 2, gz * 8 - SIDE / 2, y, s, y - wide[c]!);
    h[c] = v; k[c * 3] = a; k[c * 3 + 1] = b; k[c * 3 + 2] = d;
  }
  return { h, k };
}

/** El mar Rojo: playa de coral, la sabja blanca detrás, médanos bajos y, al nororiente, los granitos del Radua. */
const roughRedSea = (seed: number): Raw => over(MARROJO, (x, z, y, s) => {
  const sea = smooth(1.2, -2, y), beach = smooth(6, 3.2, y), hard = smooth(0.16, 0.4, s), flat = smooth(0.2, 0.08, s);
  const pan = smooth(6.6, 9, y) * smooth(20, 14, y) * flat * smooth(-0.3, 0, swell(x / 900, z / 620, seed + 12)), sand = smooth(12, 19, y) * smooth(85, 50, y + swell(x / 800, z / 800, seed + 3) * 30) * flat * (1 - pan);
  const v = y + sand * dunes(x, z, seed + 9) * 0.9 + (1 - pan) * (1 - hard) * smooth(9, 17, y) * roll(x, z, 380, seed + 10, 13) + hard * crag(x, z, seed + 7, 1.1) + fbm(x / 170, z / 170, seed + 11, 2) * 4 * (1 - pan) * (1 - beach);
  const loose = Math.max(beach, sand * veil(x, z, 520, seed + 13, -0.25, 0.05));
  return [lerp(y < 1.8 ? v : Math.max(1.8, v), y, sea) + rim(x, z, 0.462) * (1 - sea) * 90 * smooth(12, 40, y), loose * (1 - pan), pan, (1 - loose) * (1 - pan) * (1 - hard) * veil(x, z, 560, seed + 14, 0.05, 0.3) * 0.8];
});
/** Hisma: un mar de arena roja del que salen cerros de arenisca, parados como barcos. */
const roughHisma = (seed: number): Raw => over(HISMA, (x, z, y, s, up) => {
  const stone = Math.max(smooth(0.2, 0.36, s), smooth(22, 40, up)), flat = 1 - stone;
  let v = y + up * 0.35 * smooth(0, 30, up) + stone * (crag(x, z, seed + 3, 0.8) - smooth(0.9, 0.98, ridge(x / 120, z / 300, seed + 4)) * 16);
  v = lerp(v, steps(v, 30, 0.6), stone * 0.8) + flat * (roll(x, z, 420, seed + 6, 15) + dunes(x, z, seed + 7) * 0.42);
  const grass = veil(x, z, 620, seed + 8, 0.16, 0.34) * flat;
  return [v + rim(x, z) * (80 + ridge(x / 520, z / 520, seed + 9) * 100), flat * (1 - grass), 0, grass * 0.85];
});
/** Al-Ula: el valle entre dos mesetas de arenisca, con palmeras en el fondo, y al norte el llano de Hegra con sus peñascos sueltos. */
const roughUla = (seed: number): Raw => over(ULA, (x, z, y, s, up) => {
  const stone = smooth(0.2, 0.42, s), flat = 1 - stone, needle = smooth(0.62, 0.8, swell(x / 104, z / 104, seed + 6)) * flat * smooth(4, -6, up) * 34;
  let v = y + stone * crag(x, z, seed + 8, 1) + flat * (roll(x, z, 330, seed + 9, 20) + fbm(x / 130, z / 130, seed + 10, 2) * 4) + needle;
  v = lerp(v, steps(v, 31, 0.5), smooth(0.25, 0.6, stone));
  // El valle de verdad: lo bajo entre las dos mesetas, de Ikma al pueblo viejo.
  const oasis = flat * smooth(700, 380, Math.abs(x - 500 - (z + 2400) * 0.12)) * smooth(-700, -1300, z), floor = flat * smooth(0.5, 0.2, needle / 34);
  return [v + rim(x, z) * 90, floor * (1 - oasis * 0.9) * veil(x, z, 380, seed + 11, -0.45, -0.1), 0, oasis * veil(x, z, 300, seed + 12, -0.2, 0.1)];
});
/** Jáibar: una meseta de basalto con coladas negras y conos; dos de los volcanes son blancos. La tierra suelta es su ceniza clara. */
const PALE: readonly Hill[] = [{ x: 1290, z: 150, r: 760, h: 0 }, { x: -540, z: 120, r: 620, h: 0 }];
const roughJaibar = (seed: number): Raw => over(JAIBAR, (x, z, y, s, up) => {
  const flow = swell(x / 760, z / 420, seed + 1) + 0.4 * swell(x / 210, z / 210, seed + 2), hard = smooth(0.2, 0.45, s), lava = smooth(0.02, 0.16, flow) * (1 - hard);
  let pale = 0, rill = 0;
  for (const c of PALE) {
    const a = Math.atan2(z - c.z, x - c.x), q = Math.hypot(x - c.x, z - c.z) / c.r, in_ = smooth(1.15, 0.9, q + noise(x / 90, z / 90, seed + 10) * 0.12);
    pale = Math.max(pale, in_); rill += in_ * ridge(Math.cos(a) * 9, Math.sin(a) * 9, seed + 9) * smooth(0.5, 0.72, q) * 16;
  }
  const black = lava * (1 - pale), ash = Math.max(pale, (1 - lava) * (1 - hard) * veil(x, z, 700, seed + 7, 0.02, 0.24) * 0.8);
  // Los surcos que abre el agua en las laderas de ceniza, y los pliegues de la lava.
  const v = y + Math.max(0, up) * 0.2 + (1 - hard) * (1 - pale) * roll(x, z, 360, seed + 4, 14) + black * (9 + ridge(x / 70, z / 70, seed + 5) * 6 + ridge(x / 230, z / 230, seed + 6) * 9) - rill + hard * (1 - pale) * crag(x, z, seed + 12, 0.5);
  return [v + rim(x, z) * (70 + ridge(x / 560, z / 560, seed + 11) * 80), ash, 0, 0];
});
/** El Nafud: dunas rojas de sesenta metros y, al abrigo de la montaña de Um Sinmán, el hueco donde está Yubba. */
const roughNafud = (seed: number): Raw => over(NAFUD, (x, z, y, s, up) => {
  const near = smooth(1900, 1500, Math.hypot(x - 1000, (z + 700) * 0.8)), stone = Math.max(smooth(0.3, 0.5, s), smooth(84, 108, y)) * near;
  // El viento no llena el hueco que queda detrás de la montaña: por eso ahí hubo un lago.
  const flat = (1 - stone) * smooth(2100, 1300, Math.hypot((x + 500) * 0.8, z - 150)) * smooth(60, 40, y), hole = smooth(0.45, 0.8, swell(x / 430, z / 430, seed + 5)) * 20;
  const wx = x + swell(x / 900, z / 900, seed + 2) * 260, run = (wx * 0.8 + z * 0.6) / 620 + fbm(x / 1300, z / 1300, seed + 3, 2) * 1.3, p = run - Math.floor(run), face = p < 0.7 ? smooth(0, 0.7, p) : 1 - smooth(0.7, 1, p);
  const v = y + up * 0.5 * (1 - stone) + (1 - flat) * (1 - stone) * (face * 30 - hole + dunes(x, z, seed + 7) * 0.34) + flat * roll(x, z, 420, seed + 6, 4) + stone * crag(x, z, seed + 9, 1.1);
  // Huertas alrededor del pueblo y manchas sueltas; lo demás del hueco es tierra pareja.
  const green = flat * Math.max(smooth(820, 420, Math.hypot(x + 288, z) + noise(x / 130, z / 130, seed + 12) * 160), veil(x, z, 460, seed + 11, 0.12, 0.34) * 0.8);
  return [v + rim(x, z) * 80, (1 - stone) * (1 - flat * 0.9), 0, green];
});
/** Tuwaiq: una meseta que se corta de golpe hacia el oeste. Abajo, la llanura con acacias. */
const roughTuwaiq = (seed: number): Raw => over(TUWAIQ, (x, z, y, s, up) => {
  const high = smooth(137, 168, y), cliff = smooth(0.25, 0.5, s), flat = 1 - cliff;
  let v = y + up * 0.25 + flat * (roll(x, z, 390, seed + 7, 19) * (0.8 + high * 0.3) + fbm(x / 160, z / 160, seed + 8, 2) * 4) + cliff * crag(x, z, seed + 9, 0.7);
  v = lerp(v, steps(v, 24, 0.75), cliff);
  const low = (1 - high) * flat, sand = low * veil(x, z, 560, seed + 10, 0, 0.2), grass = Math.max(low * (1 - sand) * veil(x, z, 400, seed + 11, 0, 0.24), high * flat * smooth(2, -6, up) * 0.9);
  return [v + rim(x, z) * 80, sand, low * (1 - sand) * (1 - grass) * veil(x, z, 640, seed + 12, 0.22, 0.34), grass];
});
/** El Rub al-Jali: cadenas de dunas de verdad, una tras otra, y entre ellas pasillos planos de sal y yeso. */
const roughEmpty = (seed: number): Raw => over(VACIO, (x, z, y, s, up) => {
  const sand = smooth(-9, -3, up + swell(x / 500, z / 500, seed + 1) * 4), pan = smooth(-7, -13, up) * veil(x, z, 900, seed + 5, -0.3, 0), star = smooth(-0.55, 0.5, swell(x / 640, z / 640, seed + 3)), arm = ridge(x / 300, z / 300, seed + 4);
  const v = y + Math.max(0, up) * (0.3 + 0.9 * star) + sand * (arm * 13 * smooth(0, 14, up) + dunes(x, z, seed + 6) * 0.5) + (1 - sand) * (1 - pan) * roll(x, z, 300, seed + 7, 7) - s * 2;
  return [v + rim(x, z) * 70, Math.max(sand, (1 - pan) * 0.7), pan * (1 - sand), 0];
});
/** Bir Hima: cerros de arenisca y granito comidos por el viento, con cauces de grava entre ellos. Las rocas están llenas de dibujos. */
const roughHima = (seed: number): Raw => over(HIMA, (x, z, y, s, up) => {
  const stone = Math.max(smooth(0.18, 0.36, s), smooth(16, 32, up)), flat = 1 - stone;
  let v = y + up * 0.5 + stone * crag(x, z, seed + 5, 1.1) + flat * (roll(x, z, 350, seed + 7, 15) + fbm(x / 120, z / 120, seed + 8, 2) * 4);
  v = lerp(v, steps(v, 27, 0.55), stone);
  const sand = flat * veil(x, z, 430, seed + 9, -0.05, 0.2);
  return [v + rim(x, z) * 100, sand, 0, flat * (1 - sand) * veil(x, z, 360, seed + 10, 0.24, 0.5) * 0.7];
});
/** Asir: montañas verdes de tres mil metros que se cortan hacia el mar, con las laderas en terrazas y la niebla metida en los valles. */
const roughAsir = (seed: number): Raw => over(ASIR, (x, z, y, s, up) => {
  const steep = smooth(0.34, 0.62, s), farm = veil(x, z, 620, seed + 6, -0.12, 0.12) * (1 - steep) * smooth(0.06, 0.18, s);
  let v = y + 30 + (1 - steep) * roll(x, z, 340, seed + 7, 12) + steep * crag(x, z, seed + 5, 0.8) + fbm(x / 150, z / 150, seed + 8, 2) * 6;
  // Las terrazas: muros de piedra cada cuatro metros, hechos a mano.
  v = lerp(v, steps(v, 4.4, 0.85), farm * 0.8);
  const bare = steep * veil(x, z, 260, seed + 9, 0, 0.24), mud = veil(x, z, 320, seed + 10, 0.14, 0.34) * smooth(0.3, 0.16, s) * smooth(20, 0, up);
  return [v + rim(x, z) * 80, mud, 0, (1 - mud * 0.85) * (1 - bare)];
});
/** La Tihama: el último escalón de la montaña, cauces secos, conos viejos, palmeras y médanos, hasta el mar Rojo otra vez. */
const roughTihama = (seed: number): Raw => over(TIHAMA, (x, z, y, s) => {
  const sea = smooth(1.2, -2, y), beach = smooth(6.5, 3.2, y), hard = smooth(0.18, 0.42, s), high = smooth(70, 130, y), sand = smooth(11, 17, y) * smooth(60, 36, y + swell(x / 700, z / 700, seed + 7) * 22) * (1 - hard);
  const v = y + (1 - hard) * smooth(9, 17, y) * roll(x, z, 360, seed + 8, 14) + sand * dunes(x, z, seed + 9) * 0.85 + hard * crag(x, z, seed + 5, 1) + fbm(x / 190, z / 190, seed + 10, 2) * 4 * smooth(6, 12, y), loose = Math.max(beach, sand * veil(x, z, 480, seed + 11, -0.3, 0));
  return [lerp(y < 1.8 ? v : Math.max(1.8, v), y, sea) + rim(x, z, 0.462) * (1 - sea) * 80 * smooth(12, 40, y), loose, 0, (1 - loose) * lerp(0.9, 0.3, high) * veil(x, z, 520, seed + 12, -0.35, 0)];
});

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
    stops: [{ name: 'Salida', x: 3300, z: -1480 }, { name: 'La Sabja', x: 560, z: -2200 }, { name: 'Los Médanos', x: 1500, z: -300 }, { name: 'Yanbu del Palmar', x: -500, z: 400 }, { name: 'Uadi Radua', x: -1000, z: 2000 }, { name: 'Campo Radua', x: -2500, z: 2450 }],
  },
  {
    ...base, tied: true, id: 'arabia2', name: 'Hisma', place: 'El desierto rojo del norte: arena y cerros que parecen barcos.', seed: 222, look: 'canon', palette: 'hisma', soils: DRY, rough: roughHisma, low: true, drops: 30000, ease: () => 0.16,
    sow: herd(0.004, scrub(0.02, 0.15, 0.06)),
    stops: [{ name: 'Salida', x: -2700, z: -2700 }, { name: 'Bayda', x: -1300, z: -1500 }, { name: 'Las Columnas', x: 700, z: -1700 }, { name: 'Uadi Disa', x: 2300, z: -700 }, { name: 'El Arco', x: 600, z: 1300 }, { name: 'Campo Hisma', x: -1300, z: 2600 }],
  },
  {
    ...base, tied: true, id: 'arabia3', name: 'Al-Ula', place: 'Pasillos de roca, tumbas talladas y un valle de palmeras.', seed: 233, look: 'canon', palette: 'ula', soils: DRY, rough: roughUla, low: true, drops: 35000, town: { at: 4, long: 100 }, ease: () => 0.14,
    sow: oasis(0.5, scrub(0.05, 0.14, 0.14)),
    stops: [{ name: 'Salida', x: -2600, z: 1400 }, { name: 'La Roca del Elefante', x: -2011, z: 200 }, { name: 'Jebel Ikma', x: 1250, z: -1430 }, { name: 'Hegra', x: -100, z: 1100 }, { name: 'El pueblo viejo', x: 800, z: -1950 }, { name: 'Campo Hegra', x: 230, z: -3150 }],
  },
  {
    ...base, tied: true, id: 'arabia4', name: 'Jáibar', place: 'Un campo de lava negra con dos volcanes blancos en el medio.', seed: 244, look: 'volcan', palette: 'jaibar', soils: ['arena', 'sal', 'pasto', 'roca'], rough: roughJaibar, drops: 25000, ease: () => 0.16,
    sow: (dice, grow, steep, sand) => (sand > 0.5 ? (dice < 0.05 ? ['piedra', 0.4 + grow] : null) : dice < 0.26 ? ['piedra', 0.5 + grow * grow * 2.8] : dice < 0.3 && steep < 0.5 ? ['arbusto', 0.5 + grow * 0.5] : null),
    stops: [{ name: 'Salida', x: 3000, z: -2700 }, { name: 'La Colada', x: 2400, z: -900 }, { name: 'Jebel Bayda', x: 1290, z: 1150 }, { name: 'La Silla', x: 400, z: 250 }, { name: 'Jebel Abiad', x: -540, z: 1000 }, { name: 'Campo Abiad', x: -2700, z: 1800 }],
  },
  {
    ...base, tied: true, id: 'arabia5', name: 'El Nafud', place: 'Dunas rojas de sesenta metros y un oasis en la mitad.', seed: 255, look: 'duna', palette: 'nafud', soils: DRY, rough: roughNafud, drops: 6000, town: { at: 3, long: 90 }, ease: () => 0.19, grade: 0.34,
    sow: herd(0.004, oasis(0.42, (dice, grow, _steep, sand) => (sand > 0.5 ? (dice < 0.05 ? ['arbusto', 0.5 + grow * 0.5] : dice < 0.056 ? ['huesos', 0.8] : null) : dice < 0.12 ? ['piedra', 0.5 + grow * 1.8] : null))),
    stops: [{ name: 'Salida', x: 2900, z: 1700 }, { name: 'El Hoyo', x: 2700, z: 200 }, { name: 'La Media Luna', x: 1700, z: -2850 }, { name: 'Yubba', x: -288, z: 0 }, { name: 'Cresta Roja', x: -1700, z: -1500 }, { name: 'Campo Salma', x: -2500, z: 1700 }],
  },
  {
    ...base, tied: true, id: 'arabia6', name: 'El Filo del Mundo', place: 'La meseta de Tuwaiq se acaba de golpe. Hay que encontrar por dónde bajar.', seed: 266, look: 'canon', palette: 'tuwaiq', soils: DRY, rough: roughTuwaiq, drops: 30000, town: { at: 1, long: 90 }, ease: () => 0.15, grade: 0.34,
    sow: (dice, grow, steep, sand, salt, high) => (high > 0.5 && steep < 0.4 && dice < 0.1 ? ['dividivi', 1 + grow * 0.9] : scrub(0.03, 0.12, 0.2)(dice, grow, steep, sand, salt, high)),
    stops: [{ name: 'Salida', x: -3000, z: 2700 }, { name: 'Diría', x: -2500, z: 1300 }, { name: 'Uadi Hanifa', x: -1500, z: -200 }, { name: 'El Filo', x: -250, z: -200 }, { name: 'Las Acacias', x: 1700, z: 900 }, { name: 'Campo Tuwaiq', x: 2600, z: -2300 }],
  },
  {
    ...base, tied: true, id: 'arabia7', name: 'El Cuarto Vacío', place: 'El Rub al-Jali: la mayor extensión de arena del mundo. Aquí no vive nadie.', seed: 277, look: 'duna', palette: 'vacio', soils: DRY, rough: roughEmpty, drops: 4000, town: { at: 1, long: 60, empty: true }, ease: () => 0.18, grade: 0.34,
    sow: (dice, _grow, _steep, sand, salt) => (salt > 0.5 ? null : sand > 0.5 ? (dice < 0.008 ? ['huesos', 0.9] : dice < 0.02 ? ['arbusto', 0.5] : null) : dice < 0.03 ? ['piedra', 0.5] : null),
    stops: [{ name: 'Salida', x: 2700, z: 2900 }, { name: 'Al-Fau', x: 1900, z: 1500 }, { name: 'La Cadena', x: 300, z: 1500 }, { name: 'El Pozo', x: -900, z: 0 }, { name: 'La Estrella', x: 400, z: -1700 }, { name: 'El Refugio', x: -1900, z: -2700 }],
  },
  {
    ...base, tied: true, id: 'arabia8', name: 'Bir Hima', place: 'De noche, entre rocas dibujadas hace siete mil años.', seed: 288, look: 'canon', palette: 'hima', soils: DRY, rough: roughHima, low: true, drops: 40000, ease: () => 0.16,
    sow: scrub(0.07, 0.18, 0.2),
    stops: [{ name: 'Salida', x: -2600, z: 2500 }, { name: 'El Uadi', x: -2000, z: 900 }, { name: 'Los Siete Pozos', x: -1700, z: -900 }, { name: 'La Roca Escrita', x: 1700, z: -700 }, { name: 'Jebel Kaukab', x: 2300, z: 700 }, { name: 'Campo Nayrán', x: 1900, z: 2700 }],
  },
  {
    ...base, tied: true, id: 'arabia9', name: 'Las nubes de Asir', place: 'Montañas verdes de tres mil metros, terrazas y niebla.', seed: 299, look: 'selva', palette: 'asir', soils: ['barro', 'barro', 'pasto', 'roca'], rough: roughAsir, low: true, thick: 54, drops: 45000, town: { at: 3, long: 110, hang: 2.4 }, ease: () => 0.17,
    sow: wood(0.5, [['pino', 0.4, 0.7, 0.5], ['arbusto', 0.3, 0.7, 0.7], ['dividivi', 0.12, 0.9, 0.6], ['piedra', 0.18, 0.5, 1.5]]),
    stops: [{ name: 'Salida', x: -2800, z: 2300 }, { name: 'Abha', x: -2900, z: -700 }, { name: 'Jebel Sauda', x: -250, z: 384 }, { name: 'Ríyal Alma', x: 1700, z: 2300 }, { name: 'La Cuesta', x: 2600, z: 100 }, { name: 'Campo Asir', x: 3000, z: -2500 }],
  },
  {
    ...base, tied: true, id: 'arabia10', name: 'La Tihama', place: 'La última bajada, hasta el mar Rojo otra vez.', seed: 310, look: 'costa', palette: 'tihama', soils: DRY, rough: roughTihama, sea: true, town: { at: 4, long: 130 }, ease: () => 0.15,
    sow: herd(0.009, oasis(0.24, scrub(0.08, 0.2, 0.1))),
    stops: [{ name: 'Salida', x: -2700, z: 2700 }, { name: 'El Último Filo', x: -1700, z: 900 }, { name: 'Uadi Baish', x: -500, z: -300 }, { name: 'Los Camellos', x: -300, z: -2300 }, { name: 'Al-Birk', x: 1750, z: -900 }, { name: 'La orilla', x: 2860, z: 1000 }],
  },
];
