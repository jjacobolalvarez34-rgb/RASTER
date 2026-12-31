// APAGÓN: todo lo que se mueve. Carros, gente, grúas, obreros, pájaros, fuego y humo.
// Aquí solo se dice qué hay y dónde; el movimiento lo hace la tarjeta (ACTOR_VS y SPARK_VS), cada cuadro, encima de la ciudad quieta.
import { LOTS, SIDE, kind, lineOf, smokeAt, type City, type Front, type Roads } from './rules.ts';
import { CLOTH, Kit, type Built } from './kit.ts';
import { stage, type Situation } from './scenes.ts';

/** Cómo se mueve una caja viva. Los números son los de ACTOR_VS. */
export const MOVE = { blade: 0, alongX: 1, alongZ: 2, crane: 3, load: 4, cable: 5, walk: 6, wing: 7, work: 8, still: 9 } as const;
/** Chispas: 0 farola, 1 y 2 luz de carro, 3 dron, 4 fuego, 5 humo de fábrica, 6 vapor, 7 humo negro, 8 humo de cocina, 9 polvo, 10 soldadura, 11 brillo del río, 12 nube de humo. */
export interface Spot { built: Built | null; rot: number; lit: number; grow: number; growTo: number; smoke: boolean; work: boolean; crane: number; /** 0 sano, 1 humea, 2 arde. */ fire: number; /** Recién terminado. */ fresh: boolean }
export interface Scene { fronts: Front[]; /** Lo que está pasando en la calle. */ now: readonly Situation[]; calm: boolean; city: City; lots: Spot[]; era: number; traffic: number; pitch: number; roads: Roads; riverAt: (z: number) => number }

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as RGB;
const CARS = ['#d8d2c4', '#b8472f', '#3f6f8f', '#d5a33a', '#8f9a94', '#2c3034', '#e8e4da', '#5b7f5a'].map(rgb), OLD = ['#8f5a3a', '#c9bda5', '#4f6f7a', '#a9503a'].map(rgb), BUS = ['#d59b3a', '#c9472f', '#3f8f86'].map(rgb);
const SHIRT = [...CLOTH, '#ece7dc', '#e0a04a', '#5f9fb5'].map(rgb), SKIN = ['#8a5a3c', '#b57f56', '#d6a87c', '#5e3b28'].map(rgb), PANTS = ['#2f3640', '#4a4238', '#3b4a5a', '#6a5a48'].map(rgb);
const DARK: RGB = [0.006, 0.006, 0.007], SOFT: RGB = [0.022, 0.020, 0.019], YELLOW = rgb('#f2b632'), HELMET = rgb('#ffcf3a'), VEST = rgb('#ef7a2a'), STEEL = rgb('#8a8d8f'), GLASS = rgb('#1c262c'), RED = rgb('#d13a24'), WHITE = rgb('#f1ece1'), BIRD = rgb('#f4f1ea');
/** Un número de 0 a 1 que siempre sale igual para lo mismo. */
const h1 = (a: number, b = 0): number => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

export function alive({ fronts, now, calm, city: c, lots, era, traffic, pitch: P, roads, riverAt }: Scene): { sparks: Float32Array; actors: Float32Array } {
  const v: number[] = [], m: number[] = [], mid = (SIDE - 1) / 2;
  const box = (x: number, y: number, z: number, rot: number, w: number, h: number, d: number, phase: number, q: RGB, speed: number, move: number, a = 0, b = 0, e = 0): void => { m.push(x, y, z, rot, w, h, d, phase, q[0], q[1], q[2], speed, move, a, b, e); };
  // Con «Menos movimiento» se quedan el fuego y las obras, que avisan de algo; lo demás se quita.
  const puff = (x: number, y: number, z: number, t: number, s: number, tone = 0, size = 0, u = 0.1): void => { v.push(x, y, z, t, s, tone, size, u); };
  const has = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < SIDE && y < SIDE && c.lots[y * SIDE + x]! > 0 && c.terrain[y * SIDE + x] !== 'river';
  const ids = new Map(c.buildings.map((b) => [b.lot, b] as const)), crowd = Math.min(1, 0.45 + c.people / 700);

  for (let l = 0; l < LOTS; l++) {
    const q = lots[l]!, b = ids.get(l); if (!q.built || !b) continue;
    const ox = ((l % SIDE) - mid) * P, oz = (Math.floor(l / SIDE) - mid) * P, co = Math.round(Math.cos(q.rot)), si = Math.round(Math.sin(q.rot)), X = (x: number, z: number): number => x * co - z * si + ox, Z = (x: number, z: number): number => x * si + z * co + oz;
    const done = q.growTo >= 1, fam = kind(b.kind).family;
    if (done) for (const s of q.built.sparks) {
      const smoky = s.t === 5 || s.t === 6 || s.t === 8; if (smoky ? calm || !q.smoke || q.fire > 0 : q.lit < 0.1 && s.t !== 4) continue;
      puff(X(s.x, s.z), s.y, Z(s.x, s.z), s.t, s.s, s.c, s.v, s.u > 1 ? 1 : s.u);
    }
    if (done) for (const s of q.built.movers) box(X(s.x, s.z), s.y, Z(s.x, s.z), q.rot, s.w, s.h, s.d, s.s, s.r >= 9.5 ? [s.r - 10, s.g, s.b] : [0.18, 0.18, 0.18], q.smoke ? 0.09 : 0, MOVE.blade);

    // Se quema: el fuego sale de los techos de verdad, no del centro del lote. Luego queda humeando.
    if (q.fire > 0) {
      const roofs = q.built.cubes.filter((k) => k.w * k.d > 5 && k.h > 1 && k.y + k.h > q.built!.top * 0.35).sort((p, r) => r.w * r.d - p.w * p.d).slice(0, 5), spots = roofs.length ? roofs : q.built.cubes.slice(0, 1);
      spots.forEach((k, i) => {
        const y = k.y + k.h - 0.6, big = Math.max(0.7, Math.min(1.7, Math.sqrt(k.w * k.d) / 7)), n = q.fire > 1 ? 9 : 0;
        for (let j = 0; j < n; j++) { const x = k.x + (h1(j, l + i) - 0.5) * k.w * 0.8, z = k.z + (h1(j + 40, l + i) - 0.5) * k.d * 0.8; puff(X(x, z), y, Z(x, z), 4, h1(j, i + 7), 0, big); }
        if (i < 3) for (let j = 0, o = q.fire > 1 ? 13 : 7; j < o; j++) puff(X(k.x, k.z), y + 1.5, Z(k.x, k.z), 7, h1(j, i), 0, big * (q.fire > 1 ? 1 : 0.6), j / o + i * 0.03);
      });
      // Los bomberos: el camión, las luces y dos de casco.
      if (q.fire > 1) {
        const x = ox + 13.9, z = oz + 3; box(x, 0.03, z, 0, 2.7, 0.05, 6.6, 0, DARK, 0, MOVE.still); box(x, 0.5, z - 0.7, 0, 2.2, 2, 4.6, 0, RED, 0, MOVE.still); box(x, 0.45, z + 2.5, 0, 2.2, 1.9, 1.6, 0, RED, 0, MOVE.still); box(x, 1.4, z + 2.62, 0, 2.24, 0.7, 1.4, 0, GLASS, 0, MOVE.still); box(x, 1.2, z - 0.7, 0, 2.26, 0.3, 4.62, 0, WHITE, 0, MOVE.still); box(x, 2.6, z - 0.9, 0, 0.7, 0.25, 4.6, 0, STEEL, 0, MOVE.still);
        puff(x - 0.6, 2.7, z + 2.4, 10, 0.2, 0, 1.6); puff(x + 0.6, 2.7, z + 2.4, 10, 0.7, 6, 1.6);
        for (let i = 0; i < 3; i++) person(ox + 12.6, oz - 3 + i * 3.4, h1(l, i), YELLOW, HELMET, 1.4);
      }
    }
    // En obra: la grúa gira y sube material, los obreros van y vienen, sale polvo y saltan chispas.
    if (q.work && q.crane > 0) {
      const H = q.crane, x = ox + 10.6, z = oz - 10.6, a = 2.356, ph = h1(b.seed % 9973), sp = 0.1 + h1(l, 3) * 0.05, reach = 12.5, deep = Math.max(3, H - 1.2 - Math.min(q.built.top, H) * Math.min(1, q.grow));
      const turn = (w: number, h: number, d: number, off: number, y: number, tone: RGB, move: number = MOVE.crane, e = 0): void => { box(x, 0, z, a, w, h, d, ph, tone, sp, move, off, y, e); };
      turn(27, 0.55, 0.55, 7.5, H, YELLOW); turn(27, 0.3, 0.3, 7.5, H + 1.7, YELLOW); for (let i = 0; i < 9; i++) turn(0.22, 1.5, 0.22, -5 + i * 3.1, H + 0.4, YELLOW);
      turn(2.6, 1.9, 1.7, -4.6, H - 1.1, STEEL); turn(1.6, 1.7, 1.6, 1.5, H - 1.8, WHITE); turn(1.3, 0.8, 1.64, 1.75, H - 1.2, GLASS); turn(0.4, 3.4, 0.4, 0, H + 0.5, YELLOW);
      turn(0.16, 1, 0.16, reach, H, DARK, MOVE.cable, deep); turn(3.4, 0.8, 1.1, reach, H, [WHITE, VEST, rgb('#a06a42')][b.seed % 3]!, MOVE.load, deep); turn(0.7, 0.7, 0.7, reach, H + 0.9, STEEL, MOVE.load, deep);
      for (let i = 0; i < 6; i++) person(ox + (h1(l, i + 9) - 0.5) * 20, oz + (i % 2 ? 1 : -1) * (12.9 + h1(i, l) * 0.6), h1(i, l + 5), VEST, HELMET, 3.2);
      for (let i = 0; i < 7; i++) puff(ox + (h1(i, l) - 0.5) * 24, 0.4, oz + (h1(l, i + 3) - 0.5) * 24, 9, h1(i, 2), 0, 1, i / 7);
      const up = Math.max(1.5, q.built.top * Math.min(1, q.grow)); for (let i = 0; i < 3; i++) puff(ox + (h1(i, l + 1) - 0.5) * 14, up * (0.55 + 0.45 * h1(l, i)), oz + (h1(l + 2, i) - 0.5) * 14, 10, h1(i, l + 8), 3, 1);
    }
    // Recién terminado: una nube de polvo que se abre.
    if (q.fresh) for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; puff(ox + Math.cos(a) * 13, 0.6, oz + Math.sin(a) * 13, 9, h1(i, l), 0, 1.7, i / 26); }
    // Gente por el andén de los lotes que están trabajando.
    if (!calm && done && b.kind !== 'puente' && !q.work && q.fire < 2 && (b.lit || fam === 'homes')) {
      const n = Math.round((fam === 'homes' ? 4 : fam === 'trade' || fam === 'services' || fam === 'money' ? 5 : fam === 'food' ? 2 : 3) * crowd);
      for (let i = 0; i < n; i++) stroll(ox, oz, h1(l, i + 20), i);
    }
  }

  function person(x: number, z: number, ph: number, shirt: RGB, hat: RGB, step: number): void {
    const s = 0.35 + ph * 0.3; box(x, 0.03, z, 0, 0.7, 0.05, 0.6, ph, SOFT, s, MOVE.work, step, 0); box(x, 0.05, z, 0, 0.5, 0.85, 0.42, ph, PANTS[0]!, s, MOVE.work, step, 0); box(x, 0.05, z, 0, 0.72, 0.8, 0.5, ph, shirt, s, MOVE.work, step, 0.85); box(x, 0.05, z, 0, 0.5, 0.5, 0.5, ph, hat, s, MOVE.work, step, 1.65);
  }
  function stroll(x: number, z: number, ph: number, i: number): void {
    const R = 12.7 + (i % 3) * 0.35, s = (i % 2 ? 1 : -1) * (1.5 + h1(ph * 91, i) * 1.1), k = Math.floor(ph * 997);
    box(x, 0.03, z, 0, 0.7, 0.05, 0.6, ph, SOFT, s, MOVE.walk, R, 0); box(x, 0.05, z, 0, 0.45, 0.85, 0.4, ph, PANTS[k % PANTS.length]!, s, MOVE.walk, R, 0); box(x, 0.05, z, 0, 0.66, 0.78, 0.46, ph, SHIRT[k % SHIRT.length]!, s, MOVE.walk, R, 0.85); box(x, 0.05, z, 0, 0.42, 0.44, 0.42, ph, SKIN[k % SKIN.length]!, s, MOVE.walk, R, 1.63);
  }

  // La frontera: los que llegan con antorchas, y lo que montan en la franja que se quedan. Avisa de algo, así que se ve siempre.
  for (const f of fronts) {
    const line = lineOf(c, f.edge), [ox, oz] = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[f.edge], mx = Math.abs(oz), mz = Math.abs(ox);
    for (const l of line) {
      const bx = ((l % SIDE) - mid) * P + ox * (P / 2 + 1), bz = (Math.floor(l / SIDE) - mid) * P + oz * (P / 2 + 1), from = Math.abs(((l % SIDE) - mid) * mx + (Math.floor(l / SIDE) - mid) * mz);
      const put = (along: number, out: number): [number, number] => [bx + mx * along + ox * out, bz + mz * along + oz * out];
      if (f.lost) {
        for (let i = 0; i < 5; i++) { const [x, z] = put(-13 + i * 6.6, 3); box(x, 0, z, 0, mx ? 5.6 : 0.3, 1.5, mx ? 0.3 : 5.6, 0, [0.16, 0.1, 0.055], 0, MOVE.still); box(x, 0, z, 0, 0.35, 2.1, 0.35, 0, [0.1, 0.065, 0.04], 0, MOVE.still); }
        const [x, z] = put((h1(l, 31) - 0.5) * 20, 6); box(x, 0, z, 0, 0.3, 8.5, 0.3, 0, STEEL, 0, MOVE.still); box(x + mx * 1.7, 6.3, z + mz * 1.7, 0, mx ? 3.2 : 0.16, 2, mx ? 0.16 : 3.2, 0, RED, 0, MOVE.still);
        const [a, b] = put((h1(l, 32) - 0.5) * 22, 7); box(a, 0, b, 0, 1.3, 1.7, 1.3, 0, [0.2, 0.06, 0.035], 0, MOVE.still); for (let j = 0; j < 4; j++) puff(a, 1.6, b, 4, h1(j, l), 0, 0.42); puff(a, 2.6, b, 7, h1(l, 5), 0, 0.4, 0.5);
        for (let i = 0; i < 2; i++) { const [u, v2] = put((h1(l, i + 33) - 0.5) * 26, 5 + i * 4); person(u, v2, h1(i, l + 6), SHIRT[(l + i) % SHIRT.length]!, SKIN[(l + i) % SKIN.length]!, 1.6); }
      }
      // La multitud: lejos mientras avisa, contra la cerca cuando ya golpea.
      if (f.dir && from < 6) for (let i = 0; i < 11; i++) {
        const [x, z] = put((h1(l, i + 41) - 0.5) * 33, f.dir * ((f.months > 0 ? 4 + f.months * 5 : 0.5) + h1(i, l + 42) * 9)), ph = h1(l + 3, i);
        person(x, z, ph, SHIRT[(l + i * 3) % SHIRT.length]!, SKIN[(l + i) % SKIN.length]!, f.months > 0 ? 0.8 : 1.5);
        if (i % 2 === 0) { box(x + 0.45, 1.4, z, 0, 0.14, 1.5, 0.14, 0, [0.1, 0.06, 0.03], 0, MOVE.still); for (let j = 0; j < 2; j++) puff(x + 0.45, 2.8, z, 4, h1(j, i + l), 0, 0.36); }
        if (i === 5) { for (let j = 0; j < 7; j++) puff(x + (h1(j, l) - 0.5) * 1.6, 0.2, z + 1.8, 4, h1(j, l + 50), 0, 0.95); for (let j = 0; j < 6; j++) puff(x, 2, z + 1.8, 7, h1(l, 51 + j), 0, 1, j / 6); }
      }
    }
  }

  // Lo que está pasando en la calle avisa de algo: también se ve siempre.
  // El humo se queda quieto encima de donde más hay: una nubecita donde ya molesta, dos y más oscuras donde enferma. Nunca tantas que tapen la ciudad.
  for (let l = 0; l < LOTS; l++) {
    const s = smokeAt(c, l); if (s < 1.1 || !ids.has(l) || (s < 2 && h1(l, 65) > 0.5)) continue;
    for (let i = 0; i < (s > 3.4 ? 2 : 1); i++) puff((l % SIDE - mid + (h1(l, i + 60) - 0.5) * 0.7) * P, 9 + era * 4 + h1(l, i + 61) * 9, (Math.floor(l / SIDE) - mid + (h1(i + 62, l) - 0.5) * 0.7) * P, 12, h1(l, i + 63), Math.min(1, (s - 0.6) / 3.4), 3 + 0.9 * Math.min(4, s) + 1.4 * h1(i, l + 64));
  }
  for (const s of now) stage({ box, puff, person, river: riverAt }, s);
  const shut = new Set(now.flatMap((s) => s.shut));

  // Por encima de cada puente se cruza en las dos direcciones.
  if (!calm) for (const b of c.buildings) if (b.kind === 'puente' && b.work <= 0) { const x = ((b.lot % SIDE) - mid - 0.5) * P, z = (Math.floor(b.lot / SIDE) - mid) * P; for (let i = 0; i < 4; i++) { const g = i % 2 ? 1 : -1, ph = (i >> 1) * 0.5 + 0.1 * h1(b.lot, i), tone = (era < 2.5 ? OLD : CARS)[(b.lot + i) % 4]!, put = (w: number, h: number, d: number, q: RGB, ahead: number, y: number): void => { box(x, 5.35, z + g * 1.75, 0, w, h, d, ph, q, 5, MOVE.alongX, g * P, ahead, y); }; put(4, 0.8, 1.8, tone, 0, 0.35); put(2, 0.65, 1.6, GLASS, -0.2, 1.1); for (const w of [-1.2, 1.2]) put(0.7, 0.6, 1.95, DARK, w, 0.05); } }
  if (calm) return { sparks: new Float32Array(v), actors: new Float32Array(m) };
  // Carros: van por los tramos de calle seguidos, cada uno por su derecha.
  const r = new Kit(77, 1, 1).r, much = Math.min(1, 0.25 + traffic * 0.6) * (era < 2 ? 0.45 : 1), night = era > 2.5;
  for (const dir of [1, 2]) for (let j = 0; j < SIDE - 1; j++) for (let i = 0; i < SIDE; i++) {
    const road = (a: number): boolean => !(dir === 1 && shut.has(j * SIDE + a)) && (dir === 1 ? has(a, j) || has(a, j + 1) || roads.h[(j + 1) * SIDE + a]! > 0 : has(j, a) || has(j + 1, a) || roads.v[a * SIDE + j + 1]! > 0);
    if (!road(i)) continue; let e = i; while (e + 1 < SIDE && road(e + 1)) e++;
    const len = (e - i + 1) * P, start = (i - mid - 0.5) * P, line = (j - mid + 0.5) * P;
    // En cada carril todos van a lo mismo y repartidos: así no se encima ninguno.
    const pace = [(era < 2 ? 3.6 : 5.5) + r() * 3.5, (era < 2 ? 3.6 : 5.5) + r() * 3.5], first = [r(), r()], n = Math.round((e - i + 1) * 1.15 * much + 0.3);
    for (let k = 0; k < n; k++) {
      const g = k % 2 ? 1 : -1, lane = (k % 2) as 0 | 1, many = lane ? n >> 1 : (n + 1) >> 1, off = line + g * (dir === 1 ? 1.75 : -1.75), x = dir === 1 ? start : off, z = dir === 1 ? off : start, ph = (first[lane]! + ((k >> 1) + r() * 0.4) / many) % 1, sp = pace[lane]!, t = r(), mv = dir === 1 ? MOVE.alongX : MOVE.alongZ;
      const bus = era >= 2 && t < 0.14, truck = !bus && t < (era < 3 ? 0.4 : 0.26), L = bus ? 8 : truck ? 5.2 : 4, tone = bus ? BUS[k % 3]! : (era < 2 ? OLD : CARS)[Math.floor(t * 977) % (era < 2 ? OLD : CARS).length]!;
      const put = (w: number, h: number, d: number, q: RGB, ahead: number, y: number): void => { box(x, 0, z, 0, w, h, d, ph, q, sp, mv, g * len, ahead, y); };
      put(L + 0.5, 0.05, 2.3, SOFT, 0, 0.03);
      if (bus) { put(L, 2.3, 2.1, tone, 0, 0.45); put(L + 0.04, 0.75, 2.14, GLASS, 0, 1.5); put(L - 0.6, 0.12, 1.7, WHITE, 0, 2.75); }
      else if (truck) { put(1.5, 1.75, 1.9, tone, L / 2 - 0.75, 0.4); put(1.1, 0.6, 1.94, GLASS, L / 2 - 0.6, 1.35); put(L - 1.7, 0.5, 1.9, STEEL, -0.85, 0.45); if (t * 50 % 1 < 0.7) put(L - 2, 1.2, 1.7, era < 2 ? rgb('#7d6a3f') : WHITE, -0.85, 0.95); }
      else { put(L, 0.72, 1.85, tone, 0, 0.35); put(L * 0.52, 0.62, 1.6, GLASS, -0.2, 1.05); put(L * 0.44, 0.1, 1.5, tone, -0.2, 1.66); }
      for (const w of [-1, 1]) put(0.7, 0.62, 2, DARK, w * L * 0.3, 0.05);
      if (night) { v.push(x, g * len, z, dir, ph, 3, sp, 0.9 + L * 0.01, x, g * len, z, dir, ph, 0, sp, 0.7 + L * 0.01); }
    }
    i = e;
  }
  // Drones, solo en Neón; antes, bandadas.
  if (era > 3.5) for (let i = 0; i < 26; i++) v.push((r() - 0.5) * 260, 38 + r() * 70, (r() - 0.5) * 260, 3, r(), [1, 1, 2, 0, 4][Math.floor(r() * 5)]!, 0.05 + r() * 0.1, 0.5);
  if (era < 3.5) for (let f = 0; f < 4; f++) {
    const x = (h1(f, 1) - 0.5) * 260, z = (h1(f, 2) - 0.5) * 260, y = 24 + h1(f, 3) * 12, R = 26 + h1(f, 4) * 30;
    for (let i = 0; i < 7; i++) { const ph = h1(f, 5) + i * 0.012, rr = R + (i % 2 ? 1 : -1) * i * 0.8; for (const s of [-1, 1]) box(x, y + h1(i, f) * 2, z, 0, 0.24, 0.05, 0.8, ph, BIRD, 0.026 * (f % 2 ? 1 : -1), MOVE.wing, rr, s, h1(i, 9)); }
  }
  // El río brilla y corre.
  for (let i = 0; i < 130; i++) { const z = (h1(i, 11) - 0.5) * SIDE * P * 1.15; puff(riverAt(z) + (h1(i, 12) - 0.5) * 13, 0.12, z, 11, h1(i, 13)); }
  return { sparks: new Float32Array(v), actors: new Float32Array(m) };
}
