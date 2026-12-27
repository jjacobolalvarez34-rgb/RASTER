// DAKART: el sonido de los motores, calculado desde cero. Cada cilindro suelta su golpe de escape en
// su orden de encendido, el gas viaja por los tubos (que devuelven eco y dan el timbre) y sale por la
// boca. Se calcula una vez por carro a varias revoluciones, con acelerador y sin él, en trozos que se
// repiten sin costura; sound.ts los mezcla según cómo va el motor.

import { clamp, rng } from '../../../../packages/games/derrape/util.ts';

interface Voice {
  /** Vueltas que suenan por cada vuelta que marca el tacómetro del juego. */
  rev: number;
  /** Momento de cada encendido dentro del ciclo (0 a 1), por qué tubo sale y cuánto tarda en llegar (ms). */
  fire: number[];
  bank: number[];
  head: number[];
  /** Largo de cada tubo de escape (ms de ida y vuelta) y cuánto resuena. */
  pipe: [number, number];
  ring: number;
  /** Cuerpo grave, filo, soplido, saturación y brillo final (Hz). */
  body: number;
  bite: number;
  hiss: number;
  drive: number;
  tone: number;
  /** Admisión, golpeteo de diésel e irregularidad. */
  intake: number;
  clatter: number;
  rough: number;
}
const even = (n: number): number[] => Array.from({ length: n }, (_, i) => i / n);
/** V8 de cigüeñal cruzado: encendidos parejos, pero cada lado recibe los suyos a destiempo. De ahí el borboteo. */
const V8 = { fire: even(8), bank: [0, 1, 1, 0, 1, 0, 0, 1], head: [0, 0.5, 0.2, 0.7, 0.4, 0.1, 0.8, 0.3] };
export const VOICES: Record<string, Voice> = {
  colibri: { rev: 1, fire: even(5), bank: [0, 0, 0, 0, 0], head: [0, 0.5, 1.1, 1.5, 0.8], pipe: [9.4, 9.4], ring: 0.62, body: 1, bite: 1.5, hiss: 0.5, drive: 1.9, tone: 6200, intake: 0.5, clatter: 0, rough: 0.07 },
  grillo: { rev: 1.12, fire: even(4), bank: [0, 0, 0, 0], head: [0, 1.1, 1.2, 0.2], pipe: [6.4, 6.4], ring: 0.6, body: 0.7, bite: 1.5, hiss: 0.45, drive: 1.8, tone: 6600, intake: 0.75, clatter: 0.05, rough: 0.09 },
  lince: { rev: 1.02, fire: even(4), bank: [0, 0, 0, 0], head: [0, 2.2, 0.4, 2.7], pipe: [8.8, 8.8], ring: 0.6, body: 1.15, bite: 1.5, hiss: 0.6, drive: 2, tone: 5800, intake: 0.5, clatter: 0, rough: 0.08 },
  tapir: { rev: 0.7, fire: even(6), bank: [0, 1, 0, 1, 0, 1], head: [0, 0.3, 0.5, 0.2, 0.6, 0.4], pipe: [12.4, 13], ring: 0.56, body: 1.2, bite: 0.9, hiss: 0.4, drive: 1.6, tone: 4300, intake: 0.4, clatter: 0.2, rough: 0.08 },
  mula: { rev: 0.78, ...V8, pipe: [13.5, 14.6], ring: 0.6, body: 1.3, bite: 0.8, hiss: 0.35, drive: 1.5, tone: 3900, intake: 0.35, clatter: 0, rough: 0.09 },
  avispa: { rev: 1.08, fire: even(4), bank: [0, 0, 0, 0], head: [0, 0.3, 0.35, 0.05], pipe: [7.2, 7.2], ring: 0.66, body: 0.85, bite: 1.9, hiss: 0.6, drive: 2.3, tone: 7000, intake: 0.7, clatter: 0, rough: 0.06 },
  sapo: { rev: 0.92, fire: even(4), bank: [0, 0, 0, 0], head: [0, 2.6, 0.3, 3], pipe: [6.1, 6.1], ring: 0.55, body: 1.1, bite: 1.2, hiss: 0.4, drive: 1.7, tone: 5000, intake: 0.4, clatter: 0.12, rough: 0.1 },
  buitre: { rev: 0.95, fire: even(6), bank: [0, 0, 0, 1, 1, 1], head: [0, 0.4, 0.8, 0.2, 0.6, 1], pipe: [8.2, 8.9], ring: 0.66, body: 1.1, bite: 1.5, hiss: 0.45, drive: 2.2, tone: 6200, intake: 0.8, clatter: 0, rough: 0.06 },
  toro: { rev: 0.42, fire: even(6), bank: [0, 0, 0, 0, 0, 0], head: [0, 0.4, 0.8, 1.1, 0.7, 0.3], pipe: [16.5, 16.5], ring: 0.5, body: 1.5, bite: 0.6, hiss: 0.5, drive: 1.5, tone: 3400, intake: 0.3, clatter: 0.75, rough: 0.05 },
  cometa: { rev: 1.62, fire: even(10), bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1], head: [0, 0.1, 0.2, 0.15, 0.3, 0.25, 0.2, 0.3, 0.1, 0.05], pipe: [4.6, 5], ring: 0.6, body: 0.8, bite: 2, hiss: 0.45, drive: 2.1, tone: 8800, intake: 0.8, clatter: 0, rough: 0.04 },
  mamut: { rev: 0.6, ...V8, pipe: [15.2, 16.4], ring: 0.58, body: 1.5, bite: 0.9, hiss: 0.4, drive: 1.7, tone: 3600, intake: 0.4, clatter: 0.1, rough: 0.1 },
  condor: { rev: 0.9, fire: even(6), bank: [0, 1, 0, 1, 0, 1], head: [0, 0.2, 0.4, 0.1, 0.5, 0.3], pipe: [7.4, 7.8], ring: 0.62, body: 1.1, bite: 1.5, hiss: 0.6, drive: 2, tone: 5600, intake: 0.55, clatter: 0, rough: 0.05 },
  zorro: { rev: 1.14, fire: even(4), bank: [0, 0, 0, 0], head: [0, 0.6, 0.7, 0.1], pipe: [6.8, 6.8], ring: 0.64, body: 0.9, bite: 1.8, hiss: 0.4, drive: 2.2, tone: 7200, intake: 0.9, clatter: 0, rough: 0.05 },
  iguana: { rev: 1.18, fire: even(3), bank: [0, 0, 0], head: [0, 0.7, 0.3], pipe: [5.6, 5.6], ring: 0.56, body: 0.95, bite: 1.3, hiss: 0.45, drive: 1.8, tone: 5600, intake: 0.6, clatter: 0.08, rough: 0.09 },
  armadillo: { rev: 0.84, fire: even(5), bank: [0, 0, 0, 0, 0], head: [0, 0.4, 0.9, 1.2, 0.6], pipe: [10.8, 10.8], ring: 0.58, body: 1.2, bite: 1.1, hiss: 0.5, drive: 1.7, tone: 4600, intake: 0.4, clatter: 0.35, rough: 0.07 },
};
/** Revoluciones (del tacómetro) a las que se calcula cada motor. */
export const POINTS = [1300, 1900, 2700, 3700, 4900, 6100, 7300];
export interface Loop { data: Float32Array<ArrayBuffer>; /** Revoluciones exactas del trozo. */ rpm: number }

/** La forma del golpe de escape grado a grado (16 por grado), sin y con acelerador. */
const PULSE = [[11, 46], [5, 34]].map(([rise, fall]) => Float32Array.from({ length: 4800 }, (_, i) => {
  const x = i / 16;
  return (1 - Math.exp(-x / rise!)) * Math.exp(-x / fall!) + (x < 210 ? 0.16 * Math.sin((Math.PI * x) / 210) : 0);
})) as [Float32Array, Float32Array];

/** Un trozo que se repite: ciclos completos del motor a esas revoluciones, con acelerador o sin él. */
export function engineLoop(id: string, point: number, load: boolean, rate: number): Loop {
  const v = VOICES[id] ?? VOICES.colibri!, r = rng(point * 7 + (load ? 1 : 2) + id.length * 131);
  const cycles = Math.max(6, Math.ceil((0.75 * point * v.rev) / 120)), n = Math.round((cycles * 120 * rate) / (point * v.rev)), cyc = n / cycles, deg = cyc / 720;
  const low = clamp((2600 - point) / 1300, 0, 1), rough = v.rough * (1 + low) * (load ? 1 : 1.7);
  const tubes = [new Float32Array(n), new Float32Array(n)], air = new Float32Array(n), knock = new Float32Array(n);
  const born = v.fire.map(() => 1 + (r() - 0.5) * 0.14);
  for (let c = 0; c < cycles; c++) for (let k = 0; k < v.fire.length; k++) {
    // Sin acelerador casi no hay explosión, pero de vez en cuando una se quema tarde en el escape.
    const late = !load && r() < 0.09;
    const amp = born[k]! * (1 + (r() - 0.5) * 2 * rough) * (load ? 1 : late ? 0.95 : 0.34);
    const t0 = (c + v.fire[k]!) * cyc + (r() - 0.5) * rough * 20 * deg + (v.head[k]! / 1000) * rate + (late ? r() * 40 * deg : 0);
    const tube = tubes[v.bank[k]!]!, start = Math.ceil(t0), span = Math.ceil(300 * deg);
    // La válvula abre: golpe seco de presión que se vacía, y luego el pistón empuja lo que queda.
    for (let i = 0; i < span; i++) {
      tube[(start + i) % n]! += amp * PULSE[load ? 1 : 0][Math.min(4799, ((start + i - t0) / deg) * 16) | 0]!;
    }
    const a0 = Math.ceil(((c + v.fire[k]! + 0.5) % cycles) * cyc), al = Math.ceil(200 * deg);
    for (let i = 0; i < al; i++) air[(a0 + i) % n]! += Math.sin((Math.PI * i) / al) ** 2;
    if (v.clatter) { const kl = Math.ceil(rate * 0.006), f = 1700 + r() * 1500; for (let i = 0; i < kl; i++) knock[(start + i) % n]! += Math.sin((i / rate) * 6.283 * f) * Math.exp((-i / kl) * 5) * (0.5 + r()) * (load ? 1 : 0.7); }
  }
  const hiss = new Float32Array(n);
  for (let i = 0; i < n; i++) hiss[i] = r() * 2 - 1;
  const mix = new Float32Array(n), pole = (f: number): number => 1 - Math.exp((-6.283 * f) / rate);
  // Los filtros dan dos vueltas al trozo: la primera los llena y la segunda es la que se guarda, así el final empata con el comienzo.
  for (let b = 0; b < (v.bank.includes(1) ? 2 : 1); b++) {
    const src = tubes[b]!, dp = Math.round((v.pipe[b]! / 1000) * rate), dh = Math.round(0.0019 * rate * (1 + b * 0.13));
    const pipe = new Float32Array(dp), head = new Float32Array(dh), kSoft = pole(load ? 2600 : 1700), kEnd = pole(load ? 3400 : 2000), kAir = pole(5200), kDc = pole(28), kEdge = pole(900);
    let ip = 0, ih = 0, lh = 0, lp = 0, la = 0, dc = 0, edge = 0;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
      la += (hiss[i]! - la) * kAir;
      const s = src[i]! * (1 + la * v.hiss * 1.6);
      lh += (head[ih]! - lh) * kSoft;
      const h = s - 0.42 * lh;
      head[ih] = h; ih = (ih + 1) % dh;
      lp += (pipe[ip]! - lp) * kEnd;
      const p = h - v.ring * lp;
      pipe[ip] = p; ip = (ip + 1) % dp;
      dc += (p - dc) * kDc;
      const w = p - dc;
      edge += (w - edge) * kEdge;
      if (pass) mix[i]! += w * v.body * 0.7 + (w - edge) * v.bite * (load ? 1 : 0.55);
    }
  }
  // Admisión: el motor traga aire por la caja del filtro, que resuena; más golpeteo y ruido de válvulas.
  const w0 = (6.283 * (300 + point * 0.035)) / rate, al = Math.sin(w0) / 5, a0 = 1 + al, b1 = (-2 * Math.cos(w0)) / a0, b2 = (1 - al) / a0, g = al / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, peak = 0;
  for (let i = 0; i < n; i++) peak += mix[i]! ** 2;
  const norm = 0.42 / Math.sqrt(peak / n || 1), tone = pole(load ? v.tone : v.tone * 0.6), out = new Float32Array(n);
  let t1 = 0, t2 = 0, sum = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const x = air[i]! * (1 + hiss[i]! * 0.5), y = g * (x - x2) - b1 * y1 - b2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    const raw = mix[i]! * norm + y * v.intake * (load ? 1.1 : 0.3) + knock[i]! * v.clatter * 0.32;
    const d = v.drive * (load ? 1 : 0.6), s = Math.tanh(raw * d + 0.18) - Math.tanh(0.18);
    t1 += (s - t1) * tone; t2 += (t1 - t2) * tone;
    if (pass) { out[i] = t2; sum += t2; }
  }
  const mean = sum / n;
  let rms = 0;
  for (let i = 0; i < n; i++) { out[i]! -= mean; rms += out[i]! ** 2; }
  const k = 0.2 / Math.sqrt(rms / n);
  for (let i = 0; i < n; i++) out[i] = clamp(out[i]! * k, -1, 1);
  return { data: out, rpm: (cycles * 120 * rate) / (n * v.rev) };
}

/** Piedritas contra el piso del carro: miles de golpes diminutos, cada uno con su tono. Se repite sin costura. */
export function gravel(rate: number): Float32Array<ArrayBuffer> {
  const n = rate * 2, out = new Float32Array(n), r = rng(77);
  for (let k = 0; k < 2600; k++) {
    const at = Math.floor(r() * n), f = 500 + r() ** 2 * 4200, a = r() ** 4 * 0.9 + 0.05, len = Math.floor(rate * (0.002 + r() * 0.007));
    for (let i = 0; i < len; i++) out[(at + i) % n]! += a * Math.sin((i / rate) * 6.283 * f) * Math.exp((-i / len) * 4.5);
  }
  return out;
}
/** Llanta patinando en asfalto: un chillido que nunca queda en una sola nota, con aspereza de caucho. */
export function squeal(rate: number): Float32Array<ArrayBuffer> {
  const n = rate * 2, out = new Float32Array(n), r = rng(31), k = 6.283 / n;
  const turn = Math.PI * 2, voices = [820, 1090, 1240].map((f) => ({ cyc: Math.round(f * 2), a: r() * 6, b: r() * 6 }));
  let lp = 0;
  for (let i = 0; i < n * 2; i++) {
    const j = i % n, t = j / n;
    let s = 0;
    voices.forEach((v, q) => { const wob = Math.sin(k * j * 7 + v.a) * 5 + Math.sin(k * j * 19 + v.b) * 1.6, ph = turn * v.cyc * t + wob; s += (Math.sin(ph) + 0.45 * Math.sin(ph * 2) + 0.2 * Math.sin(ph * 3)) * (0.5 + 0.5 * Math.sin(k * j * (3 + q * 2) + v.b)); });
    lp += (r() * 2 - 1 - lp) * 0.35;
    out[j] = (s * 0.22 + lp * 0.3) * (0.75 + 0.25 * Math.sin(k * j * 61));
  }
  return out;
}
