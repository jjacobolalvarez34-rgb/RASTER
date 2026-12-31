// APAGÓN: la luz de cada etapa. La misma ciudad cambia de piel a medida que avanza, y el invierno y la crisis se mezclan encima.
type C3 = [number, number, number];
const hex = (h: string): C3 => [0, 2, 4].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as C3;
export interface Skin {
  /** concreto A y B, metal, acento, luz principal, alerta, luz fría, bruma baja, bruma alta, cielo, rebote de la calle */
  m: C3[];
  /** ventanas prendidas, fuerza del neón, nieve, exposición | color de letreros, brillo, óxido, niebla */
  p: number[];
  /** pasto, tierra, cultivo, piedra, agua, sol en el cielo, tinte de lo pintado, y tres sueltos: color de lo pintado, luces de carros, brillo de la nieve */
  g: C3[];
  /** color del sol directo y cuánto pesa frente al cielo */
  sun: C3; sunK: number; dir: C3;
}
const BARRIO: Skin = {
  m: [hex('8b8272'), hex('b3a891'), hex('5b5348'), hex('8a4a2c'), [1, 0.70, 0.36], [1, 0.16, 0.08], [0.9, 0.93, 0.9], [0.165, 0.135, 0.108], [0.060, 0.082, 0.118], [0.40, 0.44, 0.52], [0.34, 0.22, 0.12]],
  p: [0.66, 0.3, 0, 0.98, 0.75, 0.45, 0.55, 0.62],
  g: [hex('47602f'), hex('54452f'), hex('75803a'), hex('8a8374'), [0.022, 0.070, 0.088], [1.5, 0.80, 0.40], [0.90, 0.88, 0.85], [1.0, 0.2, 0.62]],
  sun: [1.42, 1.08, 0.76], sunK: 0.5, dir: [0.80, 0.42, 0.34],
};
const INDUSTRIA: Skin = {
  m: [hex('5e564d'), hex('7d7061'), hex('4a3a30'), hex('7d3a20'), [1, 0.60, 0.24], [1, 0.2, 0.05], [1, 0.82, 0.52], [0.110, 0.080, 0.058], [0.034, 0.038, 0.046], [0.46, 0.44, 0.42], [0.62, 0.34, 0.15]],
  p: [0.70, 0.24, 0, 1.06, 0.5, 0.55, 1, 0.55],
  g: [hex('3f502e'), hex('4a3f32'), hex('6a6a35'), hex('6c665c'), [0.018, 0.040, 0.048], [0.95, 0.46, 0.18], [0.84, 0.80, 0.75], [0.82, 0.12, 0.66]],
  sun: [1.28, 0.88, 0.56], sunK: 0.44, dir: [0.7, 0.42, 0.58],
};
const CONCRETO: Skin = {
  m: [hex('5a5955'), hex('848076'), hex('393d40'), hex('544840'), [1, 0.74, 0.46], [1, 0.16, 0.08], [0.86, 0.92, 1], [0.070, 0.077, 0.084], [0.020, 0.025, 0.031], [0.66, 0.74, 0.84], [0.50, 0.38, 0.27]],
  p: [0.58, 0.3, 0, 1.0, 0.4, 0.5, 0.45, 0.95],
  g: [hex('3e4536'), hex('453c33'), hex('545236'), hex('5c5a55'), [0.018, 0.026, 0.032], [0.13, 0.15, 0.17], [0.60, 0.60, 0.60], [0.46, 0.2, 0.8]],
  sun: [0.82, 0.90, 1], sunK: 0.25, dir: [0.42, 0.78, 0.46],
};
const NEON: Skin = {
  m: [hex('4d4844'), hex('77736d'), hex('3a4043'), hex('8a452a'), [1, 0.8, 0.54], [1, 0.12, 0.05], [0.62, 0.95, 1], [0.058, 0.036, 0.062], [0.008, 0.012, 0.024], [0.40, 0.48, 0.64], [1.0, 0.42, 0.18]],
  p: [0.80, 1, 0, 1.04, 0.94, 0.86, 0.8, 0.85],
  g: [hex('2b332c'), hex('33291f'), hex('3c3d28'), hex('46423d'), [0.012, 0.016, 0.024], [0.42, 0.10, 0.07], [0.62, 0.60, 0.62], [0.55, 0.34, 0.8]],
  sun: [0.60, 0.66, 0.85], sunK: 0.2, dir: [0.42, 0.78, 0.46],
};
export const SKINS: readonly Skin[] = [BARRIO, BARRIO, INDUSTRIA, CONCRETO, NEON];
export interface Look { m: Float32Array; p: Float32Array; g: Float32Array; sun: C3; sunK: number; dir: C3 }
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Mezcla la piel de la etapa con el invierno. `era` puede ir a medias mientras la ciudad cambia. */
export function lookAtEra(era: number, cold: number): Look {
  const i = Math.max(1, Math.min(4, Math.floor(era))), f = era - i, a = SKINS[i] ?? BARRIO, b = SKINS[Math.min(4, i + 1)] ?? NEON;
  const m = new Float32Array(33), p = new Float32Array(8), g = new Float32Array(24);
  for (let k = 0; k < 11; k++) for (let j = 0; j < 3; j++) m[k * 3 + j] = mix(a.m[k]![j]!, b.m[k]![j]!, f);
  for (let k = 0; k < 8; k++) p[k] = mix(a.p[k]!, b.p[k]!, f);
  for (let k = 0; k < 8; k++) for (let j = 0; j < 3; j++) g[k * 3 + j] = mix(a.g[k]![j]!, b.g[k]![j]!, f);
  const sun = [0, 1, 2].map((j) => mix(a.sun[j]!, b.sun[j]!, f)) as C3, dir = [0, 1, 2].map((j) => mix(a.dir[j]!, b.dir[j]!, f)) as C3;
  let sunK = mix(a.sunK, b.sunK, f);
  if (cold > 0) {
    const c = cold * 0.8, tone = (k: number, v: C3, how: number): void => { const l = (m[k * 3]! + m[k * 3 + 1]! + m[k * 3 + 2]!) / 3; for (let j = 0; j < 3; j++) m[k * 3 + j] = mix(m[k * 3 + j]!, l * v[j]!, c * how); };
    tone(7, [0.86, 1.02, 1.16], 0.75); tone(8, [0.82, 1.02, 1.22], 0.8); tone(9, [0.84, 1.0, 1.2], 0.9);
    p[2] = cold; p[3] = p[3]! * (1 - 0.12 * cold); p[7] = p[7]! * (1 + 0.05 * cold);
    for (let j = 0; j < 3; j++) { sun[j] = mix(sun[j]!, [0.95, 1, 1.12][j]!, c * 0.7); g[15 + j] = g[15 + j]! * (1 - 0.6 * c); }
    sunK *= 1 - 0.1 * c;
  }
  return { m, p, g, sun, sunK, dir };
}
/** Pone la hora del día encima de la piel: el sol cruza el cielo y las sombras barren la calle. `at`: 0 amanece, 0,25 mediodía, 0,5 anochece. `how`: cuánto pesa. */
export function daylight(k: Look, at: number, how: number): void {
  const a = at * Math.PI * 2, up = Math.sin(a), day = Math.max(0, Math.min(1, up * 1.6 + 0.25)), low = 1 - Math.max(0, Math.min(1, up * 1.5)), w = how * day;
  const s: C3 = [1.9, 1.62 - low * 0.55, 1.3 - low * 0.85]; for (let j = 0; j < 3; j++) { k.sun[j] = mix(k.sun[j]!, s[j]!, w); k.m[21 + j] = mix(k.m[21 + j]!, [0.17, 0.16, 0.15][j]!, w * 0.8); k.m[24 + j] = mix(k.m[24 + j]!, [0.10, 0.16, 0.24][j]!, w * 0.8); k.m[27 + j] = mix(k.m[27 + j]!, [0.78, 0.86, 0.98][j]!, w); }
  k.sunK = mix(k.sunK, 0.62, w); k.dir = [mix(k.dir[0], Math.cos(a) * 0.9, w), mix(k.dir[1], 0.3 + 0.6 * Math.max(0, up), w), mix(k.dir[2], 0.5, w)];
}
