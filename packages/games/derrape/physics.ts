// DAKART: física de un carro. Cuerpo rígido con cuatro ruedas de suspensión propia: el peso pasa
// adelante al frenar y afuera al girar, y cada llanta agarra según lo que carga y el piso que pisa.
// La llanta tiene un tope de agarre repartido entre avanzar y girar: por eso acelerar o frenar de más
// en la curva hace deslizar. Paso fijo de 1/120 s.
//
// Ejes del carro: x izquierda, y arriba, z adelante. Rumbo y curva positivos = izquierda.

import type { CarSpec } from './cars.ts';
import { DRAG, ground, GRIP, place, type Ground, type Track } from './track.ts';
import type { Surface } from './maps.ts';
import { clamp, lerp, smooth } from './util.ts';

export const DT = 1 / 120;
const G = 9.81;
const GEARS = [3.4, 2.25, 1.62, 1.24, 0.99, 0.82];
/** Agarre de lado respecto al de avanzar, y a qué altura empuja (1 = en el piso): así dobla fuerte sin voltearse. */
const SIDE = 1.95, LOW = 0.3;
const IDLE = 1300;
export const REDLINE = 7400;
/** Desde aquí el tacómetro se pone rojo: es el momento de cambiar. */
export const RED = 6300;
/** Con nitro, la sexta se estira hasta aquí: es la única marcha que pasa de su tope. */
const STRETCH = 8900;

export interface CarInput {
  /** -1 derecha, 1 izquierda. */
  steer: number;
  gas: number;
  brake: number;
  hand: boolean;
  nitro: boolean;
  /** Mantiene apretado el botón del taller. */
  fix?: boolean;
}
/** Un solo freno: derecho, frena; girando, derrapa (freno de mano). Con poco giro sigue frenando, para entrar suave a una curva. */
export function brakeOrDrift(c: Car, inp: CarInput): void {
  if (inp.hand || inp.brake < 0.35 || c.speed < 8.5) return;
  if (c.slide ? inp.steer * Math.sign(c.slide) > 0.05 : Math.abs(inp.steer) > 0.45) { inp.hand = true; inp.brake = 0; }
}
export const noInput = (): CarInput => ({ steer: 0, gas: 0, brake: 0, hand: false, nitro: false });

/** Volante con teclas o botones: entra rápido y cambia de lado más rápido todavía. Con stick, casi directo. */
export function easeSteer(now: number, want: number, fine: boolean, dt: number): number {
  const rate = fine ? 22 : want === 0 ? 11 : Math.sign(want) !== Math.sign(now) ? 16 : 9;
  return now + clamp(want - now, -rate * dt, rate * dt);
}
/** Cuánto dobla la rueda a fondo según la velocidad. */
export const steerMax = (spec: CarSpec, v: number): number => lerp(spec.steer, 0.17, smooth(4, 56, v) ** 0.7);

export interface Wheel {
  /** Compresión de la suspensión, en metros. */
  comp: number;
  spin: number;
  angle: number;
  on: boolean;
  /** Fuerza vertical y cuánto patina (1 = al límite del agarre). */
  load: number;
  slip: number;
  surface: Surface;
  x: number;
  y: number;
  z: number;
  /** Qué tan caliente está la llanta, de 0 a 1. Desde BLAND agarra cada vez menos, y a tope se pincha. */
  heat: number;
  /** Pinchada: agarra la mitad y arrastra, hasta que la cambien. */
  flat: boolean;
}
export interface Car {
  spec: CarSpec;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** Orientación (cuaternión) y giro (en ejes del mundo). */
  qx: number; qy: number; qz: number; qw: number;
  wx: number; wy: number; wz: number;
  wheels: [Wheel, Wheel, Wheel, Wheel];
  steer: number;
  gear: number;
  rpm: number;
  shift: number;
  /** Cambios a mano, y cambios pedidos que faltan por entrar (+1 sube, -1 baja). */
  manual: boolean;
  ask: number;
  /** Caja automática: qué tan a fondo va el pie, hace cuánto cambió y cuánto lleva patinando en rojo. */
  want: number;
  since: number;
  flare: number;
  boost: number;
  /** Carga del turbo (0 a 1), y soplido al soltar: baja de 1 a 0. */
  turbo: number;
  puff: number;
  /** Dónde va en la vía. */
  s: number;
  d: number;
  i: number;
  /** Velocidad hacia adelante y ángulo de derrape. */
  speed: number;
  drift: number;
  /** Derrape con freno de mano: hacia dónde (signo) y cuánto lleva puesto (0 a 1). */
  slide: number;
  air: number;
  flipped: number;
  /** Golpe más fuerte de este paso (m/s) y si raspó una pared. */
  hit: number;
  scrape: number;
  /** Dónde fue ese golpe. */
  hx: number;
  hy: number;
  hz: number;
  /** Averías: fuerza que perdió el motor (0 a 1) y dirección torcida (hacia dónde jala, -1 a 1). */
  wear: number;
  bent: number;
  /** Resta agarre un rato (aceite, agua, golpe). */
  slick: number;
}

const wheel = (): Wheel => ({ comp: 0, spin: 0, angle: 0, on: false, load: 0, slip: 0, surface: 'grava', x: 0, y: 0, z: 0, heat: 0, flat: false });
/** Desde aquí la goma se ablanda. A tope conserva poco más de la mitad del agarre. */
export const BLAND = 0.5;

/** Agarre del carro en un piso, con las llantas que lleva. */
export const holdOf = (sp: CarSpec, s: Surface): number => GRIP[s] * sp.grip * (sp.set?.grip[s] ?? 1);
const EVEN = [1, 1] as const, FLAT = [0, 0] as const;

export function newCar(spec: CarSpec, t: Track, s: number, d: number): Car {
  const c: Car = {
    spec, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, qx: 0, qy: 0, qz: 0, qw: 1, wx: 0, wy: 0, wz: 0,
    wheels: [wheel(), wheel(), wheel(), wheel()], steer: 0, gear: 1, rpm: IDLE, shift: 0, manual: false, ask: 0, want: 0, since: 9, flare: 0, boost: 0, turbo: 0, puff: 0, s, d, i: 0,
    speed: 0, drift: 0, slide: 0, air: 0, flipped: 0, hit: 0, scrape: 0, slick: 0, hx: 0, hy: 0, hz: 0, wear: 0, bent: 0,
  };
  putCar(c, t, s, d, 0);
  return c;
}
/** Alto del centro del carro sobre el piso, quieto. */
export const rideHeight = (spec: CarSpec): number => spec.cg + spec.wheel * 0.35;

/** Pone el carro en la vía, derecho y a una velocidad. */
export function putCar(c: Car, t: Track, s: number, d: number, speed: number): void {
  const p = place(t, s, d);
  const a = place(t, Math.min(t.length, s + 2), d), b = place(t, Math.max(0, s - 2), d);
  const pitch = Math.atan2(a.y - b.y, 4);
  setCar(c, p.x, p.y, p.z, p.h, pitch, speed);
  c.s = s; c.d = d;
  c.i = Math.round(s / 2);
}
/** Pone el carro en un punto del mundo, con rumbo e inclinación. */
export function setCar(c: Car, x: number, y: number, z: number, h: number, pitch: number, speed: number): void {
  c.x = x; c.z = z; c.y = y + rideHeight(c.spec) + 0.05;
  const sy = Math.sin(h / 2), cy = Math.cos(h / 2), sp = Math.sin(-pitch / 2), cp = Math.cos(-pitch / 2);
  c.qx = cy * sp; c.qy = sy * cp; c.qz = -sy * sp; c.qw = cy * cp;
  c.vx = Math.sin(h) * speed; c.vz = Math.cos(h) * speed; c.vy = Math.tan(pitch) * speed;
  c.wx = c.wy = c.wz = 0;
  for (const w of c.wheels) { w.spin = speed / c.spec.wheel; w.comp = 0; w.slip = 0; }
  c.steer = 0; c.flipped = 0; c.air = 0; c.slick = 0; c.speed = speed; c.drift = 0; c.slide = 0;
  c.ask = 0; c.want = 0.5; c.since = 9; c.flare = 0; c.shift = 0;
  c.gear = 1;
  while (c.gear < 6 && (speed / c.spec.wheel) * GEARS[c.gear - 1]! * finalOf(c.spec) * 9.549 > 5200) c.gear++;
}

/** Par del motor según las vueltas: flojo abajo, pleno en el medio, se cae al final. */
/** Relación final de cada carro, según hasta dónde le da la sexta. */
export const finalOf = (sp: CarSpec): number => (7000 / 9.549) * sp.wheel / (GEARS[5]! * (sp.top / 3.6));
/** Hasta dónde llega una marcha, en vueltas del motor. */
const limitOf = (gear: number, boost: number): number => (gear === 6 ? lerp(REDLINE, STRETCH, boost) : REDLINE);
/** Velocidad tope de una marcha, en km/h. Con nitro solo cambia la sexta. */
export const gearTop = (sp: CarSpec, gear: number, boost = 0): number => (limitOf(gear, boost) / 9.549 / (GEARS[gear - 1]! * finalOf(sp))) * sp.wheel * 3.6;
/** Fuerza del motor. Cada marcha empuja fuerte hasta unas tres cuartas partes de su tope y de ahí se ahoga: el último trecho sube despacio. Con nitro no se ahoga. */
const torque = (rpm: number, gear: number, boost: number): number => { const top = limitOf(gear, boost); return rpm > top ? 0 : 1.07 * lerp(0.72, 1, smooth(1200, 4200, rpm)) * lerp(1, lerp(0.4, 0.95, boost), smooth(0.74, 0.97, rpm / top)); };

const g: Ground = { y: 0, nx: 0, ny: 1, nz: 0, s: 0, d: 0, i: 0, surface: 'grava' };
// Fuerza y giro acumulados del paso.
// En un arreglo de números y no en variables sueltas: así no deja basura en cada suma.
const F = new Float64Array(6);
function push(px: number, py: number, pz: number, ax: number, ay: number, az: number): void {
  F[0]! += ax; F[1]! += ay; F[2]! += az;
  F[3]! += py * az - pz * ay;
  F[4]! += pz * ax - px * az;
  F[5]! += px * ay - py * ax;
}

/** Marco del carro: columnas izquierda, arriba y adelante en el mundo. */
export function axes(c: Car, m: Float64Array | number[]): void {
  const { qx, qy, qz, qw } = c;
  m[0] = 1 - 2 * (qy * qy + qz * qz); m[1] = 2 * (qx * qy + qz * qw); m[2] = 2 * (qx * qz - qy * qw);
  m[3] = 2 * (qx * qy - qz * qw); m[4] = 1 - 2 * (qx * qx + qz * qz); m[5] = 2 * (qy * qz + qx * qw);
  m[6] = 2 * (qx * qz + qy * qw); m[7] = 2 * (qy * qz - qx * qw); m[8] = 1 - 2 * (qx * qx + qy * qy);
}
const M = new Float64Array(9);
const roll = new Float64Array(4);
const bentInput: CarInput = { steer: 0, gas: 0, brake: 0, hand: false, nitro: false };
const HULL = [
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0.8, 1, 0.3], [-0.8, 1, 0.3], [0.8, 1, -0.6], [-0.8, 1, -0.6],
] as const;

export function stepCar(c: Car, inp: CarInput, t: Track, dt = DT): void {
  const sp = c.spec, m = sp.mass;
  axes(c, M);
  const lx = M[0]!, ly = M[1]!, lz = M[2]!, ux = M[3]!, uy = M[4]!, uz = M[5]!, ax = M[6]!, ay = M[7]!, az = M[8]!;
  F.fill(0);
  F[1] = -m * G;
  c.hit = 0; c.scrape = 0;
  // Con la dirección torcida el carro jala hacia un lado y hay que corregirlo.
  if (c.bent) { bentInput.steer = clamp(inp.steer + c.bent * 0.2, -1, 1); bentInput.gas = inp.gas; bentInput.brake = inp.brake; bentInput.hand = inp.hand; bentInput.nitro = inp.nitro; inp = bentInput; }
  c.slick = Math.max(0, c.slick - dt);
  c.boost = clamp(c.boost + (inp.nitro ? 5 : -3) * dt, 0, 1);

  const fwd = c.vx * ax + c.vy * ay + c.vz * az, left = c.vx * lx + c.vy * ly + c.vz * lz;
  const fast = Math.hypot(c.vx, c.vz);
  c.speed = fwd;
  c.drift = fast > 3 && fwd > 0 ? Math.atan2(left, fwd) : 0;

  // Dirección: gira menos cuanto más rápido, y ayuda a contravolantear cuando la cola se va.
  const max = steerMax(sp, fast);
  // Derrape: el freno de mano en curva lo arranca; curva y gas lo sostienen; soltar o contravolantear lo cierra.
  if (c.slide === 0 && inp.hand && Math.abs(inp.steer) > 0.2 && fwd > 8 && c.air === 0) c.slide = Math.sign(inp.steer) * 0.01;
  if (c.slide !== 0) {
    const way = Math.sign(c.slide), into = inp.steer * way, hold = fwd > 6 && (inp.hand ? into > -0.3 : into > 0.15 && (inp.gas > 0.1 || inp.nitro));
    c.slide = way * clamp(Math.abs(c.slide) + (hold ? 4.5 : into < -0.3 ? -5 : -2.6) * dt, 0, 1);
  }
  const slide01 = Math.abs(c.slide);
  const help = fast > 5 && fwd > 0 ? clamp(c.drift, -0.7, 0.7) * (inp.hand ? 0.25 : 0.72) : 0;
  const want = clamp(inp.steer * max + help, -sp.steer, sp.steer);
  c.steer += clamp(want - c.steer, -9 * dt, 9 * dt);

  // Reversa: frenar casi quieto.
  let gas = inp.gas, brake = inp.brake, reverse = false;
  if (fwd < 1.2 && inp.brake > 0.1 && inp.gas < 0.1) { reverse = true; gas = inp.brake; brake = 0; }
  else if (fwd < -1 && inp.gas > 0.1) { brake = 1; gas = 0; }

  // Motor y caja automática.
  const set = sp.set, front = set ? set.front : sp.drive === 'adelante' ? 1 : sp.drive === '4x4' ? 0.45 : 0;
  const w = c.wheels;
  const spin = ((w[0].spin + w[1].spin) * front + (w[2].spin + w[3].spin) * (1 - front)) / 2;
  const final = finalOf(sp);
  const ratio = (reverse ? -3.2 : GEARS[c.gear - 1]!) * final;
  const turned = Math.abs(spin * ratio) * 9.549;
  c.rpm += (Math.max(turned, IDLE + gas * 2500 * (c.gear === 1 ? 1 : 0)) - c.rpm) * Math.min(1, dt * 22);
  c.shift = Math.max(0, c.shift - dt);
  // Con el carro de lado cuenta lo que avanza, no hacia dónde mira: así la caja no caza cambios en pleno derrape.
  const road = (fwd > 0 ? Math.max(fwd, fast * 0.97) : 0) / sp.wheel, inGear = (n: number): number => road * GEARS[n - 1]! * final * 9.549;
  c.since += dt;
  c.want += (gas - c.want) * Math.min(1, dt * (gas > c.want ? 9 : 0.9));
  c.flare = turned > RED && c.air === 0 ? c.flare + dt : 0;
  if (c.manual) {
    // A mano: sube cuando quiera; no baja si el motor se pasaría de vueltas.
    if (c.ask > 0 && c.gear < 6 && c.shift < 0.05) { c.gear++; c.shift = 0.13; }
    else if (c.ask < 0 && c.gear > 1 && inGear(c.gear - 1) < REDLINE * 1.04) { c.gear--; c.shift = 0.09; }
    c.ask = 0;
  } else if (!reverse && c.shift === 0) {
    // A fondo estira hasta el rojo; con el pie suave cambia antes. Si patina en rojo, sube igual para que las llantas agarren.
    const top = lerp(4500, lerp(6250, 6900, c.boost), smooth(0.3, 0.9, c.want)), low = brake > 0.2 ? 4300 : lerp(2700, 4600, smooth(0.3, 0.9, c.want));
    const spun = c.flare > 0.7 && inGear(c.gear + 1) > low;
    if (c.gear < 6 && c.since > 0.35 && ((turned > top && inGear(c.gear) > top * 0.87) || spun)) { c.gear++; c.shift = 0.14; c.since = 0; }
    else if (c.gear > 1 && c.since > (brake > 0.2 ? 0.22 : 0.6) && inGear(c.gear - 1) < low) { c.gear--; c.shift = 0.1; c.since = 0; }
  }
  // Turbo: lo mueven los gases, así que carga con vueltas y acelerador, con su demora. Al soltar de golpe
  // la presión que sobra se escapa (soplido); los de rally guardan parte para la salida de la curva.
  const blow = gas > 0.3 ? gas * smooth(1900, 4300, c.rpm) : sp.turbo.hold * smooth(3000, 5200, c.rpm) * (Math.abs(fwd) > 6 ? 1 : 0);
  c.puff = Math.max(0, c.puff - dt * 2.2);
  if (gas < 0.2 && c.turbo > 0.62 && c.puff === 0) { c.puff = 1; c.turbo -= 0.25; }
  c.turbo += (blow - c.turbo) * Math.min(1, dt * (blow > c.turbo ? 2.6 / sp.turbo.lag : 2.4));
  const peak = (sp.power / (5600 / 9.549)) * (1 - sp.turbo.push * 0.45 + sp.turbo.push * c.turbo);
  let drive = torque(c.rpm, reverse ? 1 : c.gear, c.boost) * peak * ratio * gas * (c.shift > 0 ? 0.25 : 1) * (1 + 0.45 * c.boost * sp.nitro) * (1 - 0.45 * c.wear);
  // En automática el carro dosifica: deja patinar un poco y recorta, así las vueltas suben con la velocidad.
  if (!c.manual && !reverse && c.slide === 0 && c.air === 0) { const free = Math.max(4200, inGear(c.gear) * 1.1); drive *= 1 - 0.92 * smooth(free, free * 1.14, turned); }
  // Al enderezar después de derrapar, el motor afloja un poco: si no, la tracción trasera sigue empujando la cola.
  if (c.slide === 0 && c.air === 0 && Math.abs(inp.steer) < 0.3 && Math.abs(c.drift) > 0.06) drive *= 0.5;
  if (gas < 0.05 && Math.abs(fwd) > 1) drive -= Math.sign(fwd) * peak * 0.06 * Math.abs(ratio);

  // Suspensión y llantas.
  const rest = sp.travel * 0.55, k = (m / 4) * (sp.stiff * 2 * Math.PI) ** 2 * 0.62, damp = 2 * 0.42 * Math.sqrt(k * (m / 4));
  const hz = sp.base / 2, hx = sp.track / 2;
  // El anclaje queda a una altura tal que el carro quieto apoya en rideHeight.
  const ks = set?.k ?? EVEN, ds = set?.d ?? EVEN, bs = set?.b ?? EVEN, hs = set?.h ?? FLAT, ahead = set?.brake ?? 0.62, sag = (m * G) / 4 / k, base = sp.wheel + rest - rideHeight(sp);
  let grounded = 0, scrub = 0;
  const cs = Math.cos(c.steer), sn = Math.sin(c.steer);
  roll.fill(0);
  for (let n = 0; n < 4; n++) {
    const wh = w[n]!, isFront = n < 2, sx = n % 2 === 0 ? hx : -hx, sz = isFront ? hz : -hz;
    const axle = isFront ? 0 : 1, kn = k * ks[axle], hang = base - sag / ks[axle] - hs[axle];
    const rx = lx * sx + ux * hang + ax * sz, ry = ly * sx + uy * hang + ay * sz, rz = lz * sx + uz * hang + az * sz;
    ground(t, c.x + rx, c.z + rz, c.i, g);
    const tall = (c.y + ry - g.y) * g.ny / Math.max(0.25, ux * g.nx + uy * g.ny + uz * g.nz);
    const comp = clamp(sp.wheel + rest - tall, 0, sp.travel + 0.12);
    wh.on = comp > 0 && uy > 0.15;
    wh.surface = g.surface;
    wh.x = c.x + rx - ux * (tall - 0.02); wh.y = c.y + ry - uy * (tall - 0.02); wh.z = c.z + rz - uz * (tall - 0.02);
    if (!wh.on) {
      wh.comp = 0; wh.load = 0; wh.slip = 0;
      wh.spin += ((drive * (isFront ? front : 1 - front)) / 2 / 6) * dt * 0.5;
      wh.spin *= 1 - (brake > 0 || (inp.hand && !isFront) ? 8 : 0.6) * dt;
      wh.spin = clamp(wh.spin, -160, 260);
      wh.angle += wh.spin * dt;
      continue;
    }
    grounded++;
    const rate = clamp((comp - wh.comp) / dt, -5, 5);
    wh.comp = comp;
    let load = kn * comp + damp * ds[axle] * rate;
    // Tope: aguanta el golpe pero casi no lo devuelve; si no, el carro rebota como pelota.
    if (comp > sp.travel) load += kn * 9 * (comp - sp.travel) * (rate > 0 ? 1.4 : 0.2);
    load = clamp(load, 0, m * G * 3.2);
    roll[n] = comp;
    wh.load = load;
    // Punto de contacto y su velocidad.
    const px = rx - ux * tall, py = ry - uy * tall, pz = rz - uz * tall;
    const vx = c.vx + c.wy * pz - c.wz * py, vy = c.vy + c.wz * px - c.wx * pz, vz = c.vz + c.wx * py - c.wy * px;
    // Dirección de la rueda, acostada sobre el piso.
    let dx = isFront ? ax * cs + lx * sn : ax, dy = isFront ? ay * cs + ly * sn : ay, dz = isFront ? az * cs + lz * sn : az;
    const dot = dx * g.nx + dy * g.ny + dz * g.nz;
    dx -= g.nx * dot; dy -= g.ny * dot; dz -= g.nz * dot;
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len; dy /= len; dz /= len;
    // Izquierda de la rueda: normal x adelante.
    const ex = g.ny * dz - g.nz * dy, ey = g.nz * dx - g.nx * dz, ez = g.nx * dy - g.ny * dx;
    const vl = vx * dx + vy * dy + vz * dz, vs = vx * ex + vy * ey + vz * ez;
    const loose = g.surface !== 'asfalto' && g.surface !== 'metal';
    let mu = holdOf(sp, g.surface) * (loose ? lerp(0.86, 1.06, sp.dirt) : 1);
    if (c.slick > 0) mu *= 0.45;
    if (wh.heat > BLAND) mu *= 1 - (0.45 * (wh.heat - BLAND)) / (1 - BLAND);
    if (wh.flat) mu *= 0.55;
    if (inp.hand && !isFront) mu *= 0.72;
    // Con más carga la llanta rinde un poco menos.
    mu *= 1.08 - 0.08 * (load / ((m * G) / 4));
    const grip = mu * load, ref = Math.max(Math.abs(vl), 3.5);
    // Deslizamiento a lo largo y de lado, en veces el punto de mejor agarre.
    const kp = loose ? 0.16 : 0.1, ap = loose ? 0.2 : 0.13;
    const along = (wh.spin * sp.wheel - vl) / ref / kp, across = vs / ref / ap;
    const slide = Math.hypot(along, across);
    const curve = slide < 1e-4 ? 0 : Math.sin((loose ? 1.36 : 1.5) * Math.atan(slide * (loose ? 1.75 : 1.5))) / slide;
    // La rueda gira con lo que empuja el motor, lo que frena y lo que devuelve el piso (implícito: no vibra).
    const inertia = 0.9 + sp.wheel * sp.wheel * 9, push1 = (grip * curve) / (ref * kp);
    const motor = (drive * (isFront ? front : 1 - front)) / 2;
    const before = wh.spin;
    let next = (before + (dt / inertia) * (motor + push1 * sp.wheel * vl)) / (1 + (dt / inertia) * push1 * sp.wheel * sp.wheel);
    const stop = (brake * sp.brake * m * G * 0.95 * sp.wheel * (isFront ? ahead / 2 : (1 - ahead) / 2) + (inp.hand && !isFront ? m * G * 0.5 * sp.wheel * (1 - 0.85 * slide01) : 0)) * (dt / inertia);
    next = Math.abs(next) <= stop ? 0 : next - Math.sign(next) * stop;
    wh.spin = clamp(next, -160, 260);
    wh.angle += wh.spin * dt;
    let long = clamp(push1 * (wh.spin * sp.wheel - vl), -grip, grip);
    // De lado, nunca más de lo que detiene el deslizamiento en un par de pasos.
    let lat = clamp(-(grip * curve * across), -(Math.abs(vs) * m) / 4 / dt * 0.5, (Math.abs(vs) * m) / 4 / dt * 0.5);
    // Por dentro la llanta agarra más de lado que a lo largo; derrapando, casi todo lo lleva el derrape (abajo).
    const total = Math.hypot(long, lat);
    if (total > grip && total > 0) { long *= grip / total; lat *= grip / total; }
    lat *= SIDE * (1 - 0.75 * slide01);
    scrub += (ex * c.vx + ez * c.vz) * lat;
    long -= clamp(vl * m, -1, 1) * load * (DRAG[g.surface] * (set?.drag[g.surface] ?? 1) + (wh.flat ? 0.34 : 0)) * (1 + Math.abs(vl) * 0.03);
    wh.slip = Math.abs(vl) + Math.abs(vs) + Math.abs(wh.spin) > 1.5 ? slide : 0;
    push(px, py, pz, g.nx * load + dx * long, g.ny * load + dy * long, g.nz * load + dz * long);
    push(px, py * LOW, pz, ex * lat, ey * lat, ez * lat);
  }
  // Doblar siempre frena algo; aquí frena la mitad que en la vida real, para no perder la curva al soltar el gas.
  if (scrub < 0 && fast > 4 && brake < 0.1) { const f = (-scrub / (fast * fast)) * 0.55; F[0]! += c.vx * f; F[2]! += c.vz * f; }
  // Barras estabilizadoras: menos balanceo.
  for (let a = 0; a < 4; a += 2) {
    const b = a + 1;
    if (!w[a]!.on || !w[b]!.on) continue;
    const f = (roll[a]! - roll[b]!) * k * ks[a / 2]! * bs[a / 2]! * 0.35;
    push(lx * hx, ly * hx, lz * hx, ux * f, uy * f, uz * f);
    push(-lx * hx, -ly * hx, -lz * hx, -ux * f, -uy * f, -uz * f);
  }

  // Aire, peso por velocidad y empuje del nitro.
  const v2 = Math.hypot(c.vx, c.vy, c.vz);
  F[0]! -= c.vx * v2 * sp.drag; F[1]! -= c.vy * v2 * sp.drag * 0.6; F[2]! -= c.vz * v2 * sp.drag;
  if (grounded) { const f = sp.down * fwd * fwd; F[0]! -= ux * f; F[1]! -= uy * f; F[2]! -= uz * f; }
  if (c.boost > 0) { const f = c.boost * sp.nitro * m * 4.4 * clamp(1.5 - fwd / 62, 0.3, 1) * (1 - smooth(0.95, 1.01, inGear(c.gear) / limitOf(c.gear, c.boost)));
    // Derrapando empuja hacia donde va el carro y no hacia la trompa: alarga el derrape en vez de clavarlo adentro.
    const k = fast > 5 ? slide01 : 0, q = (k * 1.7) / Math.max(5, fast);
    F[0]! += f * (ax * (1 - k) + c.vx * q); F[1]! += f * ay * (1 - k); F[2]! += f * (az * (1 - k) + c.vz * q);
  }

  const ix = (m * (sp.size[1] ** 2 + sp.size[2] ** 2)) / 12, iy = (m * (sp.size[0] ** 2 + sp.size[2] ** 2)) / 11, iz = (m * (sp.size[0] ** 2 + sp.size[1] ** 2)) / 10;
  if (grounded >= 2) {
    c.air = 0;
    // Mano invisible: lleva el giro hacia lo que pide el volante, sin pasarse del agarre.
    const hold = holdOf(sp, w[0].surface) * G * (c.slick > 0 ? 0.5 : 1);
    const top = (hold * SIDE * 1.1) / Math.max(6, Math.abs(fwd));
    const rate = c.wx * ux + c.wy * uy + c.wz * uz;
    // Sin freno de mano la cola se suelta, pero no da la vuelta: pasado un ángulo, la mano la trae.
    const wild = set?.loose ?? 0.24, tail = fwd > 3 && Math.abs(c.drift) > wild ? (c.drift - Math.sign(c.drift) * wild) * 6 : 0;
    let f = (clamp((fwd * Math.tan(inp.steer * max)) / sp.base, -top, top) + tail - rate) * 11 * smooth(1, 6, fast) * (1 - slide01);
    if (slide01 > 0 && fast > 3) {
      // Derrapando: la trompa se abre hacia adentro y el camino se curva según el volante, sin perder la velocidad.
      const way = Math.sign(c.slide), into = clamp(inp.steer * way, -1, 1);
      const open = c.slide * (0.5 + 0.2 * into), bend = way * Math.min(1.25, (hold * (1.15 + 0.65 * into) * (1 - 0.18 * c.boost)) / fast);
      f += (bend + 5.5 * (open + c.drift) - rate) * 9 * slide01;
      const side = m * bend * slide01, keep = (m * (1.2 * inp.gas - 4.2) * slide01) / fast;
      F[0]! += c.vz * side + c.vx * keep; F[2]! += -c.vx * side + c.vz * keep;
    }
    F[3]! += ux * f * iy; F[4]! += uy * f * iy; F[5]! += uz * f * iy;
  } else if (grounded === 0) {
    c.air += dt;
    // Cae un poco más rápido que en la vida real: los saltos se sienten con peso.
    F[1]! -= m * G * 0.32;
    // En el aire se endereza un poco y deja acomodar la nariz.
    const pitch = c.wx * lx + c.wy * ly + c.wz * lz, bank = c.wx * ax + c.wy * ay + c.wz * az;
    const nose = clamp((inp.brake - inp.gas * 0.35) * 0.8, -1, 1);
    const fp = (-(ay * -1.6) - pitch * 1.9 - nose * 0.5) * ix, fr = (-ly * 3.2 - bank * 2.2) * iz;
    F[3]! += lx * fp + ax * fr; F[4]! += ly * fp + ay * fr; F[5]! += lz * fp + az * fr;
  }

  // La carrocería contra el piso.
  let belly = 0;
  // Con las cuatro ruedas bien apoyadas y el carro derecho, la carrocería no llega al piso.
  const clear = grounded === 4 && uy > 0.8 && Math.max(roll[0]!, roll[1]!, roll[2]!, roll[3]!) < sp.travel;
  if (!clear) for (const [qx, qy, qz] of HULL) {
    const hxs = (sp.size[0] / 2) * qx, hys = qy ? sp.size[1] - sp.cg - 0.1 : -sp.cg * 0.42, hzs = (sp.size[2] / 2) * qz * 0.94;
    const rx = lx * hxs + ux * hys + ax * hzs, ry = ly * hxs + uy * hys + ay * hzs, rz = lz * hxs + uz * hys + az * hzs;
    if (!t.world && c.y + ry > t.y[c.i]! + 40) continue;
    ground(t, c.x + rx, c.z + rz, c.i, g, false);
    const deep = g.y - (c.y + ry);
    if (deep <= 0) continue;
    belly++;
    const vx = c.vx + c.wy * rz - c.wz * ry, vy = c.vy + c.wz * rx - c.wx * rz, vz = c.vz + c.wx * ry - c.wy * rx;
    const vn = vx * g.nx + vy * g.ny + vz * g.nz;
    const f = clamp(m * (120 * Math.min(deep, 0.6) * (vn > 0 ? 0.3 : 1) - 5.5 * vn), 0, m * 60);
    const pain = -vn * (uy > 0.75 && g.ny > 0.8 ? 0.45 : 1);
    if (pain > c.hit && pain > 2.5) { c.hit = pain; c.hx = c.x + rx; c.hy = c.y + ry; c.hz = c.z + rz; }
    const sxv = vx - vn * g.nx, syv = vy - vn * g.ny, szv = vz - vn * g.nz, sl = Math.hypot(sxv, syv, szv);
    const fr = sl > 0.05 ? (Math.min(0.34 * f, (sl * m) / 8 / dt) / sl) : 0;
    push(rx, ry, rz, g.nx * f - sxv * fr, g.ny * f - syv * fr, g.nz * f - szv * fr);
  }

  // Integra.
  c.vx += (F[0]! / m) * dt; c.vy += (F[1]! / m) * dt; c.vz += (F[2]! / m) * dt;
  const tl = (F[3]! * lx + F[4]! * ly + F[5]! * lz) / ix, tu = (F[3]! * ux + F[4]! * uy + F[5]! * uz) / iy, ta = (F[3]! * ax + F[4]! * ay + F[5]! * az) / iz;
  c.wx += (lx * tl + ux * tu + ax * ta) * dt; c.wy += (ly * tl + uy * tu + ay * ta) * dt; c.wz += (lz * tl + uz * tu + az * ta) * dt;
  const calm = 1 - (grounded ? 0.5 : 0.15) * dt;
  c.wx = clamp(c.wx * calm, -7, 7); c.wy = clamp(c.wy * calm, -7, 7); c.wz = clamp(c.wz * calm, -7, 7);
  c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
  const { qx, qy, qz, qw, wx, wy, wz } = c, h = dt / 2;
  c.qx += (wx * qw + wy * qz - wz * qy) * h; c.qy += (wy * qw + wz * qx - wx * qz) * h;
  c.qz += (wz * qw + wx * qy - wy * qx) * h; c.qw += (-wx * qx - wy * qy - wz * qz) * h;
  const q = 1 / Math.hypot(c.qx, c.qy, c.qz, c.qw);
  c.qx *= q; c.qy *= q; c.qz *= q; c.qw *= q;

  ground(t, c.x, c.z, c.i, g, false);
  c.i = g.i; c.s = g.s; c.d = g.d;
  // Borde del mapa: roca, baranda o edificios.
  const over = Math.abs(c.d) + sp.size[0] / 2 - t.map.limit;
  if (over > 0) {
    const sign = Math.sign(c.d), cos = Math.cos(t.h[c.i]!), sin = Math.sin(t.h[c.i]!);
    const nx = -cos * sign, nz = sin * sign;
    c.x += nx * over; c.z += nz * over;
    bounce(c, nx, nz, 0.25, 0.22);
    c.scrape = Math.min(1, fast / 25);
  }
  c.flipped = uy < 0.35 && (belly > 0 || grounded === 0) && fast < 9 ? c.flipped + dt : 0;
}

/** Rebote contra algo quieto con normal (nx, nz). Devuelve qué tan fuerte fue. */
export function bounce(c: Car, nx: number, nz: number, give = 0.25, rub = 0.15): number {
  const vn = c.vx * nx + c.vz * nz;
  if (vn >= 0) return 0;
  c.vx -= (1 + give) * vn * nx; c.vz -= (1 + give) * vn * nz;
  const tan = c.vx * -nz + c.vz * nx, lose = Math.min(Math.abs(tan), -vn * rub) * Math.sign(tan);
  c.vx -= -nz * lose; c.vz -= nx * lose;
  // La nariz se acomoda a lo largo de la pared: raspar no clava el carro.
  axes(c, M);
  const facing = M[6]! * nx + M[8]! * nz, turn = M[6]! * nz - M[8]! * nx;
  if (facing < 0) c.wy += clamp(facing * Math.sign(-turn || 1) * -vn * 0.09, -1.6, 1.6);
  if (-vn > c.hit) { c.hit = -vn; c.hx = c.x - nx * c.spec.size[0] * 0.5 + M[6]! * Math.sign(-facing) * c.spec.size[2] * 0.42; c.hy = c.y - 0.1; c.hz = c.z - nz * c.spec.size[0] * 0.5 + M[8]! * Math.sign(-facing) * c.spec.size[2] * 0.42; }
  if (-vn > 5) c.slide = 0;
  return -vn;
}
