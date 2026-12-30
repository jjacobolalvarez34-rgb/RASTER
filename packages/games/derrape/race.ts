// DAKART: una carrera. Junta la pista, los carros, los rivales y lo que pasa en la vía, y lleva el
// puesto, el daño, el nitro y lo que cuenta para las estrellas. Con la misma semilla y las mismas
// teclas sale siempre igual.

import { CARS, carById, type CarSpec } from './cars.ts';
import { FACTORY, tuned, type Tune } from './setup.ts';
import { judge, TRAIL, trail, type Cause } from './fault.ts';
import { assist, hauled, lendHand, noHelp, strand, waitAid, type Help } from './rescue.ts';
import { BREAKS, hitCars, hitSolid, tickFallen, type Fallen, type Stuff } from './crash.ts';
import { danger, sow, strike, tickHazard, type Hazard, type HazardNoise } from './hazards.ts';
import { mapById } from './maps.ts';
import { holdOf, axes, DT, newCar, noInput, putCar, setCar, steerMax, stepCar, type Car, type CarInput } from './physics.ts';
import { buildTrack, gridHeight, nearest, place, STEP, type Prop, type Track } from './track.ts';
import { HOME } from './flags.ts';
import { FIELD, inside, REACHED, REPAIR, SERVICE, type Trek } from './trek.ts';
import { clamp, lerp, rng, smooth } from './util.ts';
import { BOT, FIX, GHOST, HAND, HELPING, N, NITRO, official, pack, SIZE, SOS } from './wire.ts';
import { arrive as settle, type Arrival } from './arrival.ts';
import { pace, tickTale, type Say, type Tale } from './tale.ts';
import { cellAt, LINE, PLOT, PLOTS, RUNOFF, SIDE, worldY, type World } from './world.ts';

export type Level = 'facil' | 'normal' | 'dificil';
/** `corner`: qué tanto del agarre usan los rivales en las curvas; `top`: tope en recta (m/s); `drift`: si derrapan. */
export const LEVELS: Record<Level, { name: string; skill: number; corner: number; top: number; drift: boolean; heat: number; band: number; hurt: number; chase: number }> = {
  facil: { name: 'Fácil', skill: 0.82, corner: 1, top: 62, drift: false, heat: 0.75, band: 1, hurt: 0.6, chase: 0.8 },
  normal: { name: 'Normal', skill: 0.92, corner: 1.14, top: 78, drift: true, heat: 1, band: 0.8, hurt: 1, chase: 0.95 },
  dificil: { name: 'Difícil', skill: 1.02, corner: 1.22, top: 99, drift: true, heat: 1.3, band: 0.45, hurt: 1.35, chase: 1.08 },
};

export interface Racer {
  car: Car;
  name: string;
  paint: number;
  /** El país que representa. */
  land: string;
  /** Rival: qué tan bien maneja, qué tan bravo es. Sin cerebro = el jugador. */
  brain?: { skill: number; rage: number; lane: number; stuck: number; pick: number; think: number; /** Hasta dónde llegó, y cuántos segundos lleva sin avanzar. */ far?: number; idle?: number };
  /** Travesía: la ruta que escogió, si no es la conocida. */
  way?: Track;
  input: CarInput;
  health: number;
  /** Qué tan caliente está el centro del carro, de 0 a 1. Pasada la mitad, se va dañando. */
  core: number;
  nitro: number;
  /** Segundos que faltan para volver a la vía. */
  down: number;
  /** Hora en la que quedó inutilizable; 0 = sigue en carrera. */
  out: number;
  /** Abolladuras en metros del carro: lugar y hondura (x, y, z, h), hasta DENTS. */
  dents: Float32Array;
  /** Daño de cada parte, de 0 a 1, en el orden de PARTS. */
  parts: Float32Array;
  /** Gasolina, de 1 a 0. Los rivales no gastan. */
  fuel: number;
  /** Rival: hitos que ya pasó y segundos de taller que le faltan. */
  passed: number;
  pit: number;
  /** En el taller, de 0 a 1: el gato lo levanta, y mientras tanto nadie le hace daño. */
  fix: number;
  /** Hora y fuerza del último golpe. */
  sore: [number, number];
  /** Recién vuelto: no choca con nadie. */
  ghost: number;
  finish: number;
  /** Hora en la que paró en el control, después de la meta. Solo en la Travesía. */
  home: number;
  /** Quién lo tocó de último y cuándo. */
  blame: number;
  blameT: number;
  lost: number;
  /** Hora en la que quedó varado, esperando ayuda; 0 = no. */
  sos: number;
  /** Hora en la que salieron a recoger el carro de un amigo que quedó fuera; 0 = no, -1 = ya se lo llevaron. */
  haul: number;
  /** Segundos que lleva recibiendo ayuda o, si está parado junto a un varado, dándola. */
  aid: number;
  giving: boolean;
  /** Segundos de penalización. Si ayudó a alguien, bajan y pueden quedar por debajo de cero. */
  fine: number;
  /** Hasta cuándo no se le abre otro caso por un choque, y su velocidad de hace poco. */
  judged: number;
  trail: Float32Array;
  /** Un amigo por la red: su número en la sala y lo último que contó de su carro. */
  id?: number;
  net?: Float32Array;
}
export interface Pickup { s: number; d: number; x: number; y: number; z: number; kind: 'nitro' | 'arreglo'; off: number }
export interface Junk { s: number; d: number; x: number; y: number; z: number; rot: number; kind: 'caja' | 'llanta' | 'cono' | 'barril'; broken: boolean }

export const DENTS = 8;
/** Las partes del plano del carro. La izquierda es la de quien maneja. */
export const PARTS = ['Motor', 'Dirección izquierda', 'Dirección derecha', 'Puerta izquierda', 'Puerta derecha', 'Cola', 'Chasis'] as const;
/** Un tanque a fondo dura 14 minutos: solo se acaba si uno se demora muchísimo. */
export const TANK = 840;
export type RaceEvent =
  | { type: 'fuera'; who: number; name: string }
  | { type: 'temblor'; force: number }
  | { /** Una llanta va sobre lava viva. */ type: 'quema'; who: number; x: number; y: number; z: number }
  | { /** Se reventó una llanta del jugador, de tanto calor. */ type: 'pincha'; x: number; y: number; z: number }
  | { type: 'cuenta'; n: number }
  | { type: 'choque'; who: number; hard: number; x: number; y: number; z: number; part: number }
  | { type: 'explota'; who: number; x: number; y: number; z: number }
  | { type: 'vuelve'; who: number }
  | { type: 'derribo'; name: string }
  | { type: 'salto'; time: number }
  | { type: 'derrape'; meters: number }
  | { type: 'roce' }
  | { type: 'recoge'; kind: Pickup['kind'] }
  | { type: 'rompe'; kind: Junk['kind'] | 'barril'; x: number; y: number; z: number; who: number }
  | { type: 'parte'; what: Stuff; x: number; y: number; z: number; size: number; who: number }
  | { type: 'puesto'; place: number; up: boolean }
  | { type: 'peligro'; noise: HazardNoise }
  | { type: 'moja' }
  | { type: 'alcanza' }
  | { type: 'hito'; n: number; name: string; left: number; /** Sin él, el jugador. */ who?: number }
  | { type: 'taller'; left: number }
  | { type: 'reparado' }
  | { type: 'gasolina'; empty: boolean }
  | { type: 'meta'; place: number; who?: number }
  /** Del guion del rally: alguien habla, o el jugador ayudó a un rival. */
  | { type: 'voz'; lines: readonly Say[] }
  | { type: 'ayuda'; name: string }
  /** Alguien quedó varado, o lo levantaron. `by`: quién, o -1 si fue el camión. */
  | { type: 'varado'; who: number }
  | { type: 'rescate'; who: number; by: number }
  /** Penalización por chocar. Con amigos, `culpa` es lo que vio este computador: decide la sala. */
  | { type: 'multa' | 'culpa'; who: number; con: number; s: number; why: Cause };

export interface Tally { drift: number; air: number; jumps: number; near: number; downs: number; wrecks: number; top: number; clean: boolean; bestJump: number }
export interface Race {
  track: Track;
  level: Level;
  seed: number;
  racers: Racer[];
  /** Las carpas de la salida, una por carro y en el mismo orden; la última es la cabina de la transmisión. Solo en la Travesía. */
  camp: Prop[];
  /** El campamento de la meta. Solo en la Travesía. */
  arrival: Arrival | null;
  hazards: Hazard[];
  pickups: Pickup[];
  junk: Junk[];
  /** Postes y árboles que ya se partieron, y cómo van cayendo. */
  broken: Set<Prop>;
  fallen: Fallen[];
  /** Antes de cero es la cuenta. */
  time: number;
  finishS: number;
  over: boolean;
  chaser: { s: number; speed: number; on: boolean } | null;
  /** Solo en la Travesía: qué hito sigue y dónde fue el último piso firme. */
  trek: Trek | null;
  /** El guion de la etapa. Solo en el rally. */
  tale: Tale | null;
  place: number;
  tally: Tally;
  drifting: number;
  events: RaceEvent[];
  /** Segundos que lleva el jugador en el aire. */
  aloft: number;
  /** Resto de tiempo que no alcanzó para un paso. */
  rest: number;
  steps: number;
  solo: boolean;
  /** Con amigos: los demás carros los manejan otros computadores. */
  net: boolean;
  /** Hay ayuda para el que quede varado, y penalización por chocar a otro. */
  rules: boolean;
  help: Help;
}

export const RIVALS: readonly { name: string; land: string; car: string; paint: number; rage: number; skill: number }[] = [
  { name: 'Nadia Vela', land: 'argentina', car: 'lince', paint: 1, rage: 0.1, skill: 1.02 },
  { name: 'El Tuerto', land: 'mexico', car: 'buitre', paint: 5, rage: 0.9, skill: 0.97 },
  { name: 'Ruta Marín', land: 'espana', car: 'avispa', paint: 2, rage: 0.25, skill: 1 },
  { name: 'Don Cemento', land: 'chile', car: 'toro', paint: 3, rage: 0.6, skill: 0.93 },
  { name: 'Las Gemelas', land: 'brasil', car: 'sapo', paint: 4, rage: 0.45, skill: 0.95 },
  { name: 'Óxido', land: 'bolivia', car: 'mula', paint: 6, rage: 1, skill: 0.94 },
  { name: 'Kilo', land: 'peru', car: 'grillo', paint: 7, rage: 0.3, skill: 0.91 },
];

/** Metros de fila para cada equipo, y qué tan atrás del carro queda su carpa. */
export const ROOM = 6.6;
const BEHIND = 14;
/** Con más de diez en la salida se forman dos filas intercaladas, para que quepan en el campamento: la segunda sale `STAGGER` metros más adelante. */
const ONE_LINE = 10, STAGGER = 9;
/** Segundos antes de la salida en la Travesía: alcanza para ver a los equipos. */
export const INTRO = 8.4;
export interface RaceOptions { map: string; car: string; level: Level; seed: number; rivals?: number; paint?: number; land?: string; track?: Track; name?: string; tune?: Tune; crew?: { id: number; name: string; car: string; paint: number; land?: string }[]; me?: number; /** Este equipo solo mira, y va en el carro de este piloto: queda de primero. */ ride?: number; /** El guion de la etapa, en el rally. */ tale?: Tale; /** Se mira la carrera de uno solo: `crew` es él con sus rivales. */ cast?: boolean; /** Con amigos: este computador lleva los carros de la máquina. */ drive?: boolean; /** Con ayuda y penalizaciones. */ rules?: boolean }

/** Cómo maneja un rival con amigos. El azar es suyo: el de la carrera tiene que salir igual para todos. */
function brainOf(name: string, r: () => number): NonNullable<Racer['brain']> {
  const v = RIVALS.find((q) => q.name === name) ?? RIVALS[0]!;
  return { skill: v.skill * (0.985 + r() * 0.03), rage: v.rage, lane: 0, stuck: 0, pick: r(), think: r() * 0.2 };
}
/** Los carros de la máquina que lleva este computador en una carrera con amigos, y siguen corriendo. */
export const mine = (r: Race): Racer[] => (r.net ? r.racers.filter((a) => a.id !== undefined && a.brain && !a.net && !a.finish && !a.out) : []);
/** A qué hora llegaría un rival si siguiera a su paso. */
export function due(r: Race, a: Racer): number {
  const end = a.way?.marks!.at(-1) ?? r.finishS, s = Math.max(200, a.car.s);
  return r.time + Math.max(1, end - s) / clamp(s / Math.max(30, r.time), 12, 45);
}

export function newRace(o: RaceOptions): Race {
  const track = o.track ?? buildTrack(mapById(o.map));
  const r = rng(o.seed), rules = LEVELS[o.level], friends = o.crew, rivals = friends ? friends.length - 1 : clamp(o.rivals ?? 7, 0, RIVALS.length);
  const racers: Racer[] = [];
  // En la Travesía salen todos en fila, uno al lado del otro y cada quien frente a su carpa. El jugador va en la mitad.
  const mid = friends ? 1e9 : Math.floor(rivals / 2), many = rivals + 1 > ONE_LINE, grid = (n: number): [number, number] => many && track.world ? [LINE + (n % 2) * STAGGER, ((rivals / 2 - n) * ROOM) / 2] : track.world ? [LINE, (rivals / 2 - (n === rivals && !friends ? mid : n < mid ? n : friends ? n : n + 1)) * ROOM] : [16 + (rivals - n) * Math.min(7.5, 61 / rivals), (n % 2 ? 1 : -1) * track.map.half * 0.42];
  const racer = (spec: CarSpec, name: string, paint: number, land: string, n: number): Racer => {
    const [s, d] = grid(n);
    return { car: newCar(spec, track, s, d), name, paint, land, input: noInput(), health: 100, core: 0, nitro: 0.35, down: 0, out: 0, dents: new Float32Array(DENTS * 4), parts: new Float32Array(PARTS.length), fuel: 1, passed: 0, pit: 0, fix: 0, sore: [-9, 0], ghost: 0, finish: 0, home: 0, blame: -1, blameT: -9, lost: 0, sos: 0, haul: 0, aid: 0, giving: false, fine: 0, judged: 0, trail: new Float32Array(TRAIL) };
  };
  // Si `me` no está en la lista, este equipo solo mira: todos los carros llegan por la red.
  const eyes = !!friends && !friends.some((f) => f.id === o.me);
  if (!eyes) racers.push(racer(tuned(carById(o.car), o.tune ?? FACTORY), o.name ?? 'Tú', o.paint ?? 0, o.land ?? HOME, friends ? Math.max(0, friends.findIndex((f) => f.id === o.me)) : rivals));
  friends?.forEach((f, i) => { if (f.id !== o.me) racers.push({ ...racer(carById(f.car), f.name, f.paint, f.land ?? HOME, i), id: f.id, ...(o.drive && f.id >= BOT ? { brain: brainOf(f.name, rng(o.seed + f.id)) } : {}) }); });
  if (eyes && o.ride) racers.sort((a, b) => Number(b.id === o.ride) - Number(a.id === o.ride));
  // Los que se manejan aquí van antes que los que llegan por la red: así chocan con todos.
  if (o.drive) racers.sort((a, b) => Number(a.id !== undefined && !a.brain) - Number(b.id !== undefined && !b.brain));
  for (let i = 0; i < rivals && !friends; i++) {
    const v = RIVALS[i]!;
    racers.push({ ...racer(carById(v.car), v.name, v.paint, v.land, i), brain: { skill: v.skill * (0.985 + r() * 0.03), rage: v.rage, lane: 0, stuck: 0, pick: r(), think: r() * 0.2 } });
  }
  // Los rivales gastan su parte del azar: sin esto, lo que hay tirado en la vía saldría en otro lado.
  if (o.cast) for (let i = 0; i < rivals * 3; i++) r();
  const camp = !track.world ? [] : racers.map(({ car }): Prop => { const h = track.h[Math.round(LINE / STEP)]!, m = place(track, LINE, 0), lead = (car.x - m.x) * Math.sin(h) + (car.z - m.z) * Math.cos(h), far = many && lead > STAGGER / 2 ? BEHIND + STAGGER + 10 : BEHIND, x = car.x - Math.sin(h) * far, z = car.z - Math.cos(h) * far; return { kind: 'carpa', x, y: gridHeight(track, x, z), z, s: 0, d: 0, size: 1, rot: h, r: 2.5, tint: 0 }; });
  // Al final de la fila, la cabina de la transmisión.
  if (camp.length) { const h = camp[0]!.rot, m = place(track, LINE, 0), d = -(rivals / (many ? 4 : 2) + 1) * ROOM - 0.4, x = m.x + Math.cos(h) * d - Math.sin(h) * BEHIND, z = m.z - Math.sin(h) * d - Math.cos(h) * BEHIND; camp.push({ kind: 'carpa', x, y: gridHeight(track, x, z), z, s: 0, d: 0, size: 1, rot: h, r: 2.6, tint: 0 }); }
  // Con amigos cada computador se pone de primero: el puesto en el campamento sale del número de sala, igual para todos.
  const order = o.cast ? racers.map((a) => (a.id! >= BOT ? a.id! - BOT + 1 : 0)) : friends ? racers.map((a) => Math.max(0, friends.findIndex((f) => f.id === (a.id ?? o.me)))) : racers.map((_, n) => n);
  // En la Travesía cada quien escoge su ruta: arrancan juntos y se separan.
  if (track.ways && (!friends || o.drive)) racers.forEach((a, n) => {
    if (friends && !a.brain) return;
    // En el rally nadie toma una ruta que empiece devolviéndose, y a quien la historia necesita cerca le toca la principal.
    const list = o.tale ? track.ways!.filter((w) => Math.cos(w.h[20]! - track.h[20]!) > 0.3) : track.ways!;
    const w = n && !o.tale?.roles.get(a.name)?.main ? list[(n + o.seed) % (list.length + 1) - 1] : undefined;
     if (w) { a.way = w; a.car.i = nearest(w, a.car.x, a.car.z); }
  });
  const pickups: Pickup[] = [], junk: Junk[] = [];
  const free = (s: number): boolean => !track.jumps.some((j) => s > j.at - 20 && s < j.at + j.gap + 30);
  const wide = track.world ? 5 : 1;
  for (let s = 140; s < track.length - 130; s += (95 + r() * 110) * wide) {
    if (!free(s)) continue;
    const d = (r() - 0.5) * 2 * (track.map.half - 1.4), p = place(track, s, d);
    pickups.push({ s, d, x: p.x, y: p.y, z: p.z, kind: r() < 0.76 ? 'nitro' : 'arreglo', off: 0 });
  }
  const kinds: Junk['kind'][] = ['caja', 'llanta', 'cono', 'barril'];
  for (let s = 110; track.map.junk && s < track.length - 120; s += (1000 / track.map.junk) * (0.5 + r())) {
    if (!free(s)) continue;
    const kind = kinds[Math.floor(r() * 4)]!, side = r() < 0.5 ? 1 : -1, n = 1 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const d = side * (track.map.half * (0.35 + r() * 0.75)), at = s + i * 1.5, p = place(track, at, d);
      junk.push({ s: at, d, x: p.x, y: p.y, z: p.z, rot: r() * 6, kind, broken: false });
    }
  }
  junk.sort((a, b) => a.s - b.s);
  const race: Race = {
    track, trek: track.world ? { next: 0, stop: 0, near: false, field: false, needs: false, safe: [racers[0]!.car.x, racers[0]!.car.z, track.h[Math.round(LINE / STEP)]!] } : null, tale: o.tale ?? null, camp, arrival: settle(track, order), level: o.level, seed: o.seed, racers, hazards: !track.map.hazards.length ? [] : rivals === 0 && o.rivals === 0 ? sow(track, o.seed, rules.heat * 0.7) : sow(track, o.seed, rules.heat), pickups, junk, broken: new Set(), fallen: [],
    time: track.world && !friends ? -INTRO : -3.4, finishS: track.world ? track.marks!.at(-1)! : track.length - 100, over: false,
    chaser: track.map.chaser ? { s: -130, speed: track.map.chaser.speed * rules.chase, on: false } : null,
    place: rivals + 1, tally: { drift: 0, air: 0, jumps: 0, near: 0, downs: 0, wrecks: 0, top: 0, clean: true, bestJump: 0 }, drifting: 0, events: [], aloft: 0, rest: 0, steps: 0, solo: friends ? !rivals : o.rivals === 0, net: !!friends, rules: !!o.rules, help: noHelp(),
  };
  for (const a of racers) if (a.id !== undefined && !a.brain) a.net = pack(a, -99, reach(race, a.car));
  return race;
}

/** Avanza la carrera el tiempo que pasó en la pantalla, en pasos fijos. */
export function tickRace(r: Race, input: CarInput, seconds: number): void {
  r.rest = Math.min(r.rest + seconds, 0.12);
  while (r.rest >= DT) { r.rest -= DT; stepRace(r, input); }
}

/** Metros recorridos, contados sobre la ruta conocida: así se comparan carros que van por rutas distintas. */
export function along(r: Race, a: Racer): number {
  if (r.net) return a.net ? a.net[N.far]! : reach(r, a.car, a === r.racers[0] ? r.trek?.next : a.passed);
  const w = a.way, s = a.car.s;
  if (!w) return s;
  const own = w.marks!, main = r.track.marks!;
  let k = 0;
  while (k < own.length && s > own[k]!) k++;
  const a0 = k ? own[k - 1]! : 0, a1 = own[k] ?? w.length, b0 = k ? main[k - 1]! : 0, b1 = main[k] ?? r.track.length;
  return b0 + ((s - a0) / Math.max(1, a1 - a0)) * (b1 - b0);
}
/** Con amigos: qué tan adelante va un carro. En la Travesía cada quien toma su ruta, así que cuentan los hitos y lo que falta para el que sigue. */
export function reach(r: Race, c: Car, next = 0): number {
  const h = r.track.world?.hitos[next];
  return r.track.world ? next * 20000 - (h ? Math.hypot(h.x - c.x, h.z - c.z) : 0) : c.s;
}
const M = new Float64Array(9);
export function stepRace(r: Race, input: CarInput): void {
  const { track: t, racers } = r;
  // La presentación de los equipos se salta con el freno de mano.
  if (r.time < -3.4 && input.hand) r.time = -3.4;
  const before = r.time;
  r.time += DT;
  r.steps++;
  if (r.time < 0) {
    if (Math.ceil(before) !== Math.ceil(r.time) && r.time > -3) r.events.push({ type: 'cuenta', n: Math.ceil(-r.time) });
  } else if (before < 0) r.events.push({ type: 'cuenta', n: 0 });
  const go = r.time >= 0, me = racers[0]!;

  racers.forEach((a, n) => {
    const c = a.car, t = a.way ?? r.track;
    a.ghost = Math.max(0, a.ghost - DT);
    if (a.out) {
      // Inutilizable: rueda hasta parar y se queda ahí, estorbando.
      if (hauled(r, a)) { c.vx = 0; c.vy = 0; c.vz = 0; }
      else if (r.time - a.out < 12) stepCar(c, Math.abs(c.speed) < 1 ? { ...NOTHING, hand: true } : { ...NOTHING, brake: 0.25 }, t);
      else { c.vx = 0; c.vy = 0; c.vz = 0; }
      c.rpm = 0;
      return;
    }
    if (a.down > 0) {
      a.down -= DT;
      c.vx *= 1 - 2 * DT; c.vz *= 1 - 2 * DT;
      if (a.down <= 0) back(r, n);
      return;
    }
    if (a.sos && !a.net) return stranded(r, a, t);
    if (a.net) { if (go) return follow(r, a, n); } else if (n > 0) { if (a.brain && (r.steps + n) % 4 === 0 && !(a.finish && r.arrival)) think(r, a); } else copy(a.input, a.finish && !r.arrival ? COAST : input);
    if (!go) { a.input.gas = n || a.net ? 0.4 : a.input.gas; a.input.hand = true; a.input.brake = 1; a.input.nitro = false; a.input.steer = 0; }
    else if (a.finish && r.arrival) arriving(r, a, n, r.arrival);
    else if (a.finish) { a.input.nitro = false; a.input.gas = 0; a.input.brake = 0.35; }
    if (!go) {
      // En la salida el carro se queda en su puesto; el motor sí sube de vueltas.
      const rev = n || a.net ? 0.5 + 0.5 * Math.sin(r.time * 5 + n) : input.gas;
      stepCar(c, { ...NOTHING, brake: 0, hand: true }, t);
      c.vx *= 0.9; c.vz *= 0.9;
      c.rpm = lerp(c.rpm, 1300 + rev * 4800, 0.06);
      return;
    }
    if (t.world) service(r, a, n);
    if (!n) burn(r, a);
    const wants = a.input.nitro && a.nitro > 0.01;
    a.input.nitro = wants;
    if (wants) a.nitro = Math.max(0, a.nitro - 0.24 * DT);
    slip(r, a, n);
    stepCar(c, a.input, t);
    if (a.finish && !t.world) stopBeforeEnd(c, t);
    solids(r, a, n);
    if (c.hit > 1.6) hurt(r, n, c.hit, c.hx, c.hy, c.hz);
    if (c.i > 0 && t.hole[c.i] && c.y < t.y[Math.max(0, Math.floor(jumpBefore(t, c.s) / STEP))]! - 5.5) plunge(r, n);
    if (c.flipped > 1.3) back(r, n);
    a.lost = Math.abs(c.speed) < 1.2 && (a.input.gas > 0.4 || a.input.brake > 0.4) ? a.lost + DT : 0;
    if (a.lost > (n ? 1.6 : 3.2)) back(r, n);
    if (go && a.brain && !a.net && !a.finish) free(r, a, n);
    if (t.world) outside(r, n);
    if (!a.finish && (r.trek && !n ? r.trek.next >= t.world!.hitos.length : c.s >= (a.way ? a.way.marks!.at(-1)! : r.finishS) || crossed(r, a))) {
      a.finish = r.time;
      if (n === 0) { endDrift(r); r.over = true; r.place = rank(r); r.events.push({ type: 'meta', place: r.place }); }
    }
  });
  if (!go) return;

  if (r.rules) { trail(r); if (r.net) lendHand(r); }
  carsTouch(r);
  // Peligros: solo los que están cerca de alguien.
  for (const h of r.hazards) {
    let ahead = 1e9, side = 0, close = false;
    for (const a of racers) {
      const q = h.s - a.car.s;
      if (Math.abs(q) < 240) close = true;
      if (q > 3 && q < ahead) { ahead = q; side = a.car.d; }
    }
    // Los que esperan a alguien esperan sobre todo al jugador.
    const mine = h.s - me.car.s;
    if (!h.live && mine > 0 && mine < 260) { ahead = mine; side = me.car.d; }
    if (!close) continue;
    const tell = (noise: HazardNoise): void => void r.events.push({ type: 'peligro', noise });
    tickHazard(h, t, DT, ahead, side, tell);
    if (!h.live) continue;
    for (let n = 0; n < racers.length; n++) {
      const a = racers[n]!;
      if (a.down > 0 || a.ghost > 0 || a.out || a.net || a.fix > SAFE) continue;
      const hit = strike(h, a.car, t, tell);
      if (hit) {
        if (hit.what === 'rompe') r.events.push({ type: 'rompe', kind: 'barril', x: hit.x, y: hit.y, z: hit.z, who: n });
        if (hit.what === 'moja' && n === 0) r.events.push({ type: 'moja' });
        if (hit.hard > 3) hurt(r, n, hit.hard * (n ? 0.55 : 1), hit.x, hit.y, hit.z);
        h.near.add(n);
      } else if (n === 0 && !h.near.has(0) && me.car.speed > 12) {
        for (const b of h.balls) {
          if (b.gone || !b.heavy) continue;
          const q = Math.hypot(b.x - me.car.x, b.z - me.car.z, b.y - me.car.y);
          if (q < b.r + 2.3) { h.near.add(0); gain(r, 0.12); r.tally.near++; r.events.push({ type: 'roce' }); break; }
        }
      }
    }
  }
  for (const p of r.pickups) {
    if (p.off > 0) { p.off -= DT; continue; }
    racers.forEach((a, n) => {
      if (Math.abs(a.car.s - p.s) > 4 || p.off > 0 || a.down > 0 || a.out || a.sos || Math.hypot(a.car.x - p.x, a.car.z - p.z) > 2.1 || Math.abs(a.car.y - p.y) > 3) return;
      p.off = 9;
      if (p.kind === 'nitro') a.nitro = Math.min(1, a.nitro + 0.34);
      else { a.health = Math.min(100, a.health + 40); for (let k = 0; k < a.parts.length; k++) a.parts[k]! *= 0.5; a.car.wear *= 0.4; a.car.bent *= 0.3; for (let k = 3; k < a.dents.length; k += 4) a.dents[k]! *= 0.5; }
      if (n === 0) r.events.push({ type: 'recoge', kind: p.kind });
    });
  }
  for (const f of r.fallen) tickFallen(f, t, DT);
  if (r.trek) explore(r, r.trek);
  if (r.tale) tickTale(r, r.tale);
  if (r.track.world?.land === 'ceniza' && r.steps % 12 === 0) scorch(r, r.track.world);
  chase(r);
  scoring(r);
}

const COAST = { ...noInput(), brake: 0.3 }, NOTHING = noInput();
const copy = (a: CarInput, b: CarInput): void => { a.steer = b.steer; a.gas = b.gas; a.brake = b.brake; a.hand = b.hand; a.nitro = b.nitro; a.fix = b.fix; };
const gain = (r: Race, v: number): void => void (r.racers[0]!.nitro = Math.min(1, r.racers[0]!.nitro + v));
const jumpBefore = (t: Track, s: number): number => { let at = s; for (const j of t.jumps) if (j.at <= s + 1) at = j.at - 2; return at; };

/** Segundos que se adivina hacia adelante lo que contó un amigo, y desde cuándo se da por perdida su señal. */
const GUESS = 0.5, QUIET = 2;
/**
 * El carro de un amigo: corre con la misma física y con lo que él está apretando, y se lleva suave hacia donde contó
 * que iba. Así se ve parejo aunque los mensajes lleguen cada tanto y tarde.
 */
function follow(r: Race, a: Racer, n: number): void {
  const q = a.net!, c = a.car, t = r.track, age = r.time - q[N.time]!, flags = q[N.flags]!, i = a.input;
  if (t.world) {
    const list = t.world.hitos, was = a.passed;
    a.passed = marked(q);
    if (onlooker(r) && a.passed > was && !a.finish) r.events.push({ type: 'hito', n: a.passed, name: list[a.passed - 1]?.name ?? '', left: list.length - a.passed, who: n });
  }
  if (r.trek && (r.steps + n * 7) % 60 === 0) c.i = nearest(t, c.x, c.z);
  if (age > QUIET) {
    // Sin señal: frena y no estorba.
    a.ghost = 0.2;
    stepCar(c, { ...NOTHING, brake: c.speed > 2 ? 0.7 : 0, hand: c.speed <= 2 }, t);
    return;
  }
  i.steer = q[N.steer]!; i.gas = q[N.gas]!; i.brake = q[N.brake]!; i.hand = (flags & HAND) > 0; i.nitro = (flags & NITRO) > 0;
  a.health = Math.max(1, q[N.health]!);
  if (flags & GHOST) a.ghost = 0.2;
  a.giving = (flags & HELPING) > 0;
  if (!(flags & SOS)) a.sos = 0; else if (!a.sos) { a.sos = r.time; r.events.push({ type: 'varado', who: n }); }
  a.fix = clamp(a.fix + (flags & FIX ? 3 : -3) * DT, 0, 1);
  stepCar(c, i, t);
  solids(r, a, n);
  const ago = clamp(age, 0, GUESS), wy = q[N.wy]!, half = wy * ago * 0.5, cos = Math.cos(half), sin = Math.sin(half), vx = q[N.vx]!, vz = q[N.vz]!;
  const ex = q[N.x]! + (vx * cos + vz * sin) * ago - c.x, ey = q[N.y]! + q[N.vy]! * ago - c.y, ez = q[N.z]! + (vz * cos - vx * sin) * ago - c.z;
  const jump = Math.hypot(ex, ey, ez) > 9, k = jump ? 1 : NEAR, kv = jump ? 1 : NEARV;
  c.x += ex * k; c.y += ey * k; c.z += ez * k;
  const c2 = Math.cos(half * 2), s2 = Math.sin(half * 2);
  c.vx += (vx * c2 + vz * s2 - c.vx) * kv; c.vy += (q[N.vy]! - c.vy) * kv; c.vz += (vz * c2 - vx * s2 - c.vz) * kv;
  c.wx += (q[N.wx]! - c.wx) * kv; c.wy += (wy - c.wy) * kv; c.wz += (q[N.wz]! - c.wz) * kv;
  // Hacia dónde apunta: lo que contó, más lo que alcanzó a girar desde entonces.
  let [x, y, z, w] = [q[N.qx]!, q[N.qy]!, q[N.qz]!, q[N.qw]!];
  [x, y, z, w] = [x * cos + z * sin, y * cos + w * sin, z * cos - x * sin, w * cos - y * sin];
  const side = x * c.qx + y * c.qy + z * c.qz + w * c.qw < 0 ? -k : k, keep = 1 - k;
  x = c.qx * keep + x * side; y = c.qy * keep + y * side; z = c.qz * keep + z * side; w = c.qw * keep + w * side;
  const l = Math.hypot(x, y, z, w) || 1;
  c.qx = x / l; c.qy = y / l; c.qz = z / l; c.qw = w / l;
  c.slide = q[N.slide]!; c.flipped = 0;
  if (jump) c.i = nearest(t, c.x, c.z);
}
const NEAR = 1 - Math.exp(-DT * 9), NEARV = 1 - Math.exp(-DT * 14);
const mate = (r: Race, id: number): number => r.racers.findIndex((a) => a.id === id);
/** Llegó una posición por la red. Las viejas que llegan tarde no cuentan. */
export function hear(r: Race, v: Float32Array): void {
  const a = r.racers[mate(r, v[N.id]!)];
  if (!a?.net || v.length !== SIZE || v[N.time]! <= a.net[N.time]!) return;
  // La primera noticia de un carro: se pone de una vez donde va, aunque ya esté parado o fuera.
  if (a.net[N.time]! < -90) {
    const c = a.car;
    c.x = v[N.x]!; c.y = v[N.y]!; c.z = v[N.z]!; c.qx = v[N.qx]!; c.qy = v[N.qy]!; c.qz = v[N.qz]!; c.qw = v[N.qw]!;
    c.i = nearest(r.track, c.x, c.z);
    if (r.track.world) a.passed = marked(v);
  }
  a.net = v;
}
/** La fila de salida de una carrera contra la máquina, como la necesita quien la mira: quién va en cada lugar. */
export function lineUp(r: Race): { me: number; order: number[] } {
  const rivals = r.racers.length - 1, me = r.track.world ? Math.floor(rivals / 2) : rivals, order = Array.from({ length: rivals }, (_, i) => i + 1);
  order.splice(me, 0, 0);
  return { me, order };
}
/** Hitos que ya marcó un amigo: salen de qué tan adelante dice que va (`reach`). */
const marked = (v: Float32Array): number => Math.max(0, Math.ceil(v[N.far]! / 20000));
/** Este equipo solo mira: no maneja ningún carro. */
export const onlooker = (r: Race): boolean => !!r.racers[0]?.net;
/** Cómo quedó de golpeado el carro de un amigo. Si acaba de pasar, además se ve y se oye el golpe. */
export function dress(r: Race, id: number, dents: number[], parts: number[], old = false): void {
  const n = mate(r, id), a = r.racers[n];
  if (!a?.net) return;
  let part = 0, more = 0;
  for (let k = 0; k < a.parts.length; k++) { const d = (parts[k] ?? 0) - a.parts[k]!; if (d > more) { more = d; part = k; } }
  // Al revés de `hurt`: de lo que se dañó sale qué tan duro fue.
  if (!old && more > 0.03 && !a.out) { const c = a.car; r.events.push({ type: 'choque', who: n, hard: clamp(3.5 + ((more - 0.03) * 38 * c.spec.armor) / (2.2 * LEVELS[r.level].hurt), 3, 18), x: c.x, y: c.y, z: c.z, part }); }
  for (let k = 0; k < a.dents.length; k++) a.dents[k] = dents[k] ?? 0;
  for (let k = 0; k < a.parts.length; k++) a.parts[k] = parts[k] ?? 0;
}
/** Un amigo quedó fuera de la carrera. */
export function drop(r: Race, id: number, boom: boolean): void { const n = mate(r, id); if (r.racers[n]?.net) wreck(r, n, boom); }
/** Un amigo llegó a la meta. */
export function arrive(r: Race, id: number, time: number): void {
  const n = mate(r, id), a = r.racers[n];
  if (!a?.net) return;
  a.finish = time;
  if (onlooker(r)) r.events.push({ type: 'meta', place: rank(r, n), who: n });
}

/** Llantas nuevas y motor frío. */
function cool(a: Racer): void { a.core = 0; for (const q of a.car.wheels) { q.heat = 0; q.flat = false; } }
/** Deja el carro como nuevo. */
function repair(a: Racer): void {
  a.health = 100; a.fuel = 1;
  cool(a);
  a.car.wear = 0; a.car.bent = 0;
  a.dents.fill(0); a.parts.fill(0);
}
/** Taller de los hitos: dentro del círculo de uno ya marcado, mantener el botón diez segundos deja el carro como nuevo. */
function service(r: Race, a: Racer, n: number): void {
  const list = r.track.world!.hitos, c = a.car, i = a.input;
  /** Frena solo y queda clavado en el sitio. */
  const hold = (): boolean => {
    const v = Math.hypot(c.vx, c.vz);
    i.gas = 0; i.nitro = false; i.brake = 0; i.steer = v < 8 ? 0 : i.steer;
    if (v > 6) { i.brake = c.speed > 3 ? 1 : 0; c.vx *= 0.992; c.vz *= 0.992; return false; }
    i.hand = true; c.vx *= 0.94; c.vz *= 0.94;
    return v < 1.6;
  };
  const lift = (on: boolean): void => { a.fix = clamp(a.fix + (on ? 2.6 : -3) * DT, 0, 1); };
  if (n) {
    // Los rivales también paran si vienen muy golpeados.
    const h = (a.way ?? r.track).marks![a.passed];
    if (h !== undefined && c.s > h) { a.passed++; if (a.health < 60 && a.passed < list.length) a.pit = REPAIR; }
    if (a.pit <= 0) return lift(false);
    lift(hold());
    a.pit -= DT;
    if (a.pit <= 0) repair(a);
    return;
  }
  const k = r.trek!;
  const broken = a.health < 99.5 || a.parts.some((v) => v > 0.02) || c.wheels.some((q) => q.flat), post = list.some((h, m) => m < k.next && Math.hypot(h.x - c.x, h.z - c.z) < SERVICE);
  k.needs = broken || a.fuel < 0.95;
  // En plena ruta solo se puede en el rally, con lo que se lleve en el carro.
  k.field = !post && broken && !a.finish && r.time > 0 && !!r.tale && r.tale.kits >= FIELD;
  k.near = k.needs && !a.finish && (post || k.field);
  // Mientras el botón siga apretado, acelerar no lo corta. Si se suelta, lo avanzado se pierde de a poco.
  if (!k.near || !i.fix) { k.stop = Math.max(0, k.stop - DT * 2); return lift(false); }
  const still = hold();
  lift(still);
  if (!still) return;
  if (Math.ceil(k.stop + DT) !== Math.ceil(k.stop)) r.events.push({ type: 'taller', left: REPAIR - Math.ceil(k.stop) });
  k.stop += DT;
  if (k.stop < REPAIR) return;
  const field = k.field, fuel = a.fuel;
  k.stop = 0; k.near = false; k.field = false; k.needs = false;
  // En el rally un arreglo completo gasta un repuesto. Sin repuestos, tanquean y lo dejan andando.
  if (field) { r.tale!.kits -= FIELD; repair(a); a.fuel = fuel; } else if (r.tale && a.health < 99.5 && r.tale.kits < 1) { a.fuel = 1; a.health = Math.max(a.health, 45); a.car.wear *= 0.6; a.car.bent *= 0.4; cool(a); } else { if (r.tale && broken) r.tale.kits = Math.max(0, r.tale.kits - 1); repair(a); }
  r.events.push({ type: 'reparado' });
}
/** Gasta gasolina. Vacío, el carro apenas camina, pero llega hasta un hito. */
function burn(r: Race, a: Racer): void {
  if (a.finish) return;
  const was = a.fuel;
  a.fuel = Math.max(0, was - ((0.2 + 0.8 * a.input.gas + (a.input.nitro && a.nitro > 0.01 ? 0.3 : 0)) / TANK) * DT);
  if (was > 0.15 && a.fuel <= 0.15) r.events.push({ type: 'gasolina', empty: false });
  if (was > 0 && a.fuel === 0) r.events.push({ type: 'gasolina', empty: true });
  if (a.fuel > 0) return;
  a.input.nitro = false;
  if (a.car.speed > 8) a.input.gas = 0;
}
/** En qué parte del carro cayó un golpe (índice de PARTS). `x` izquierda y `z` adelante, desde el centro. */
export function partAt(x: number, z: number, w: number, l: number): number {
  if (z > l * 0.22) return Math.abs(x) < w * 0.22 ? 0 : x > 0 ? 1 : 2;
  if (z < -l * 0.26) return 5;
  return Math.abs(x) < w * 0.28 ? 6 : x > 0 ? 3 : 4;
}

/** Rebufo: detrás de otro carro el aire frena menos. */
function slip(r: Race, a: Racer, n: number): void {
  if (a.car.speed < 18) return;
  for (let m = 0; m < r.racers.length; m++) {
    const b = r.racers[m]!, q = b.car.s - a.car.s;
    if (m === n || a.way !== b.way || q < 4 || q > 17 || Math.abs(b.car.d - a.car.d) > 1.5) continue;
    axes(a.car, M);
    a.car.vx += M[6]! * 1.5 * DT; a.car.vz += M[8]! * 1.5 * DT;
    return;
  }
}

/** Árboles, rocas, postes y lo que se rompe. */
function solids(r: Race, a: Racer, n: number): void {
  const c = a.car, half = r.track.map.half;
  const rad = c.spec.size[0] / 2, len = c.spec.size[2] / 2;
  if (r.track.world || Math.abs(c.d) > half - 0.5) for (const list of nearby(r.track, c, r.camp, r.arrival)) {
    if (list.length) {
      axes(c, M);
      for (const p of list) {
        if (Math.abs(p.x - c.x) > p.r + 4 || Math.abs(p.z - c.z) > p.r + 4 || c.y > p.y + 3 + p.size * 3) continue;
        if (r.broken.has(p)) continue;
        for (const o of [0.5, -0.5]) {
          const ox = M[6]! * len * o, oz = M[8]! * len * o, dx = c.x + ox - p.x, dz = c.z + oz - p.z, q = Math.hypot(dx, dz) || 0.01, deep = p.r + rad * 0.9 - q;
          if (deep <= 0) continue;
          const f = hitSolid(c, p, ox, oz, dx / q, dz / q, rad * 0.9);
          if (f) {
            r.broken.add(p);
            r.fallen.push(f);
            r.events.push({ type: 'parte', what: BREAKS[p.kind]!.stuff, x: p.x, y: p.y, z: p.z, size: p.size, who: n });
          } else { c.x += (dx / q) * deep; c.z += (dz / q) * deep; }
          break;
        }
      }
    }
  }
  if (c.air > 0.3) return;
  for (const j of r.junk) {
    if (j.s < c.s - 5 || j.broken) continue;
    if (j.s > c.s + 5) break;
    if (Math.hypot(j.x - c.x, j.z - c.z) > rad + 0.95 || Math.abs(j.y - c.y) > 2) continue;
    j.broken = true;
    const soft = Math.min(1, 1100 / c.spec.mass);
    c.vx *= 1 - 0.035 * soft; c.vz *= 1 - 0.035 * soft;
    r.events.push({ type: 'rompe', kind: j.kind, x: j.x, y: j.y, z: j.z, who: n });
  }
}

/** Un rival que forcejea contra algo se mueve un poco y no cuenta como quieto: si en diez segundos no avanza, vuelve a la vía. */
function free(r: Race, a: Racer, n: number): void {
  const b = a.brain!, s = a.car.s;
  if (b.far === undefined || r.help.who === n || s > b.far + 10 || s < b.far - 60 || a.fix > 0 || a.down > 0 || r.tale?.stuck.get(a.name)?.until) { b.far = s; b.idle = 0; return; }
  if ((b.idle = (b.idle ?? 0) + DT) < 10) return;
  back(r, n);
  b.far = a.car.s; b.idle = 0;
}
/** Un rival que pasó la línea de la meta por un lado del arco también llegó, aunque su ruta diga que le falta. */
function crossed(r: Race, a: Racer): boolean {
  if (!r.track.world || !a.brain || a.net) return false;
  const g = r.track.world.goal, c = a.car, x = c.x - g.x, z = c.z - g.z, f = x * Math.sin(g.h) + z * Math.cos(g.h);
  return f >= 0 && f < RUNOFF + 90 && Math.abs(x * Math.cos(g.h) - z * Math.sin(g.h)) < 45 && c.s > (a.way ? a.way.marks!.at(-1)! : r.finishS) - 400;
}

const around: Prop[][] = [];
/** Lo que hay cerca del carro: en una pista, por tramo; en el mundo abierto, por los cuadros que toca. */
export function nearby(t: Track, c: Car, camp: Prop[], goal: Arrival | null): Prop[][] {
  around.length = 0;
  if (!t.world) { const l = t.solids[Math.floor(c.s / 16)]; if (l) around.push(l); return around; }
  const at = (v: number): number => clamp(Math.floor((v + SIDE / 2) / PLOT), 0, PLOTS - 1), x0 = at(c.x - 5), x1 = at(c.x + 5), z0 = at(c.z - 5), z1 = at(c.z + 5);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) around.push(t.world.plots[z * PLOTS + x]!);
  if (camp.length && Math.abs(c.x - camp[0]!.x) + Math.abs(c.z - camp[0]!.z) < 130) around.push(camp);
  if (goal && Math.abs(c.x - goal.arch.x) + Math.abs(c.z - goal.arch.z) < 400) around.push(goal.solids);
  return around;
}
/** Bordes del mundo: el valle se cierra, y el mar no se cruza. */
function outside(r: Race, n: number): void {
  const c = r.racers[n]!.car, x = inside(c.x), z = inside(c.z);
  if (x !== c.x) { c.x = x; c.vx *= -0.2; }
  if (z !== c.z) { c.z = z; c.vz *= -0.2; }
  if (worldY(r.track.world!, c.x, c.z) < r.track.waterY - 1.3 && c.y < r.track.waterY + 0.4) back(r, n);
}
/** Punto de la ruta más cercano, sin salirse del tramo entre hitos: donde la ruta pasa junto a sí misma, buscar en toda saltaría de uno a otro. */
function onLeg(r: Race, k: Trek, x: number, z: number): number {
  const t = r.track, m = t.marks!, at = (s: number): number => clamp(Math.round(s / STEP), 0, t.n - 1);
  return nearest(t, x, z, -1, at((m[k.next - 1] ?? 0) - 150), at((m[k.next] ?? t.length) + 150));
}
/** Travesía: marca hitos, recuerda el último piso firme y ubica al jugador respecto al camino conocido. */
function explore(r: Race, k: Trek): void {
  const t = r.track, c = r.racers[0]!.car, list = t.world!.hitos, h = list[k.next];
  if (onlooker(r)) { k.next = r.racers[0]!.passed; return; }
  // La meta cuenta al pasar la línea del arco, no al acercarse.
  const g = t.world!.goal, last = k.next === t.world!.hitos.length - 1;
  if (h && Math.hypot(h.x - c.x, h.z - c.z) < (last ? REACHED + 20 : REACHED) && (!last || (c.x - g.x) * Math.sin(g.h) + (c.z - g.z) * Math.cos(g.h) >= 0)) {
    k.next++;
    gain(r, 0.4);
    r.events.push({ type: 'hito', n: k.next, name: h.name, left: list.length - k.next });
  }
  if (r.steps % 60) return;
  c.i = onLeg(r, k, c.x, c.z);
  axes(c, M);
  if (c.wheels.every((w) => w.on && w.surface !== 'agua') && M[4]! > 0.86 && c.speed > 4) k.safe = [c.x, c.z, Math.atan2(M[6]!, M[8]!)];
}

function carsTouch(r: Race): void {
  const list = r.racers;
  for (let i = 0; i < list.length; i++) {
    const a = list[i]!;
    if (a.down > 0 || a.ghost > 0 || a.haul || a.fix > SAFE) continue;
    // Con amigos, cada quien resuelve solo sus propios choques.
    if (a.net) break;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j]!;
      if (b.down > 0 || b.ghost > 0 || b.haul || b.fix > SAFE) continue;
      const A = a.car, B = b.car;
      if (Math.abs(A.x - B.x) > 7 || Math.abs(A.z - B.z) > 7 || Math.abs(A.y - B.y) > 1.9) continue;
      axes(A, M);
      const af = M[6]!, az = M[8]!;
      axes(B, M);
      const bf = M[6]!, bz = M[8]!;
      const ra = A.spec.size[0] / 2, rb = B.spec.size[0] / 2, la = A.spec.size[2] / 2 - ra * 0.75, lb = B.spec.size[2] / 2 - rb * 0.75;
      let deep = 0, nx = 0, nz = 0, oa = 0, ob = 0;
      for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) {
        const dx = B.x + bf * lb * q - A.x - af * la * p, dz = B.z + bz * lb * q - A.z - az * la * p, w = Math.hypot(dx, dz) || 0.01;
        if (ra + rb - w > deep) { deep = ra + rb - w; nx = dx / w; nz = dz / w; oa = p; ob = q; }
      }
      if (deep <= 0) continue;
      const ma = 1 / A.spec.mass, mb = 1 / B.spec.mass, sum = ma + mb;
      A.x -= nx * deep * (ma / sum); A.z -= nz * deep * (ma / sum);
      B.x += nx * deep * (mb / sum); B.z += nz * deep * (mb / sum);
      if (r.rules) { const v = judge(r, i, j, nx, nz); if (v) { r.events.push({ type: r.net ? 'culpa' : 'multa', ...v }); if (!r.net) list[v.who]!.fine += v.s; } }
      a.blame = j; b.blame = i; a.blameT = b.blameT = r.time;
      const vn = -hitCars(A, B, [af * la * oa + nx * ra, az * la * oa + nz * ra], [bf * lb * ob - nx * rb, bz * lb * ob - nz * rb], nx, nz, oa * (af * nx + az * nz), -ob * (bf * nx + bz * nz));
      if (-vn > 2.2) {
        const x = A.x + af * la * oa + nx * ra, y = (A.y + B.y) / 2, z = A.z + az * la * oa + nz * ra;
        // Quien pega más duro contra el otro sale mejor librado.
        const fa = A.vx * nx + A.vz * nz, fb = -(B.vx * nx + B.vz * nz);
        // Lo que duele es cuánto cambia de golpe la velocidad: al liviano le toca la peor parte.
        hurt(r, i, -vn * (fa > fb ? 0.95 : 1.25) * (ma / sum), x, y, z);
        hurt(r, j, -vn * (fb > fa ? 0.95 : 1.25) * (mb / sum), x, y, z);
      }
    }
  }
}

/** Con el gato puesto no recibe daño ni choca con nadie. */
const SAFE = 0.05;
/** Un golpe daña el carro donde cayó: abolla la lata, y según la zona quita fuerza al motor o tuerce la dirección. */
function hurt(r: Race, n: number, hard: number, x: number, y: number, z: number): void {
  const a = r.racers[n]!, c = a.car, [w, h, l] = c.spec.size;
  if (a.down > 0 || a.finish || a.out || a.sos || a.net || a.fix > SAFE) return;
  // El mismo golpe dura varios pasos: solo cuenta lo que pase del anterior.
  if (r.time - a.sore[0] < 0.4) { if (hard <= a.sore[1] * 1.15) return; const more = hard - a.sore[1]; a.sore = [r.time, hard]; hard = Math.max(more, 3.5); } else a.sore = [r.time, hard];
  axes(c, M);
  const dx = x - c.x, dy = y - c.y, dz = z - c.z, lim = (v: number, k: number): number => clamp(v, -k, k);
  const px = lim(dx * M[0]! + dy * M[1]! + dz * M[2]!, w / 2), py = lim(dx * M[3]! + dy * M[4]! + dz * M[5]!, h / 2), pz = lim(dx * M[6]! + dy * M[7]! + dz * M[8]!, l / 2);
  const loss = Math.min(65, Math.max(0, hard - 3.5) * 2.2 * (n ? 0.5 : LEVELS[r.level].hurt) / c.spec.armor);
  const part = partAt(px, pz, w, l);
  a.parts[part] = Math.min(1, a.parts[part]! + loss / 38 + Math.min(0.06, hard * 0.006));
  r.events.push({ type: 'choque', who: n, hard, x, y, z, part });
  dent(a.dents, px, py, pz, clamp(((hard - 0.8) * 0.034) / Math.sqrt(c.spec.armor), 0.015, 0.4));
  // Adelante va el radiador; las esquinas de adelante llevan la dirección.
  c.wear = Math.min(1, c.wear + (loss / 100) * (pz > l * 0.22 ? 1.1 : 0.3));
  if (pz > 0 && Math.abs(px) > w * 0.22) c.bent = clamp(c.bent + Math.sign(px) * (loss / 100) * 0.9, -1, 1);
  a.health -= loss;
  if (n === 0 && loss > 6) r.tally.clean = false;
  // En el rally un rival no se queda por el camino él solo: la historia lo necesita. Si lo saca el jugador, sí.
  if (r.tale && n && a.health <= 0 && !(a.blame === 0 && r.time - a.blameT < 2.5)) a.health = 6;
  if (a.health <= 0) fail(r, n, hard > 11);
}
/** La lava calienta las llantas que la pisan y, más despacio, el centro del carro. La goma se ablanda y, si llega a tope,
 *  se pincha; el centro, pasada la mitad, daña motor y chasis de a poco hasta que se enfríe. Con aire se enfría todo más rápido. */
export const HEAT = { up: 0.42, core: 0.22, down: 0.045, air: 0.055, hurt: 7 };
function scorch(r: Race, w: World): void {
  const dt = 12 * DT;
  for (const [n, a] of r.racers.entries()) {
    const c = a.car, cool = (HEAT.down + HEAT.air * Math.min(1, Math.abs(c.speed) / 30)) * dt;
    if (a.net) continue;
    let on = 0;
    for (const q of c.wheels) {
      const lava = q.on && w.kind[cellAt(q.x, q.z) * 4 + 1]! > 150;
      q.heat = clamp(q.heat + (lava ? HEAT.up * (c.spec.set?.soft ?? 1) * dt : -cool), 0, 1);
      if (!lava || a.finish || a.out) continue;
      if (!on++) r.events.push({ type: 'quema', who: n, x: q.x, y: q.y, z: q.z });
      // A los rivales no se les pincha: la historia los necesita andando.
      if (!n && q.heat >= 1 && !q.flat) { q.flat = true; r.events.push({ type: 'pincha', x: q.x, y: q.y, z: q.z }); }
    }
    a.core = clamp(a.core + (on ? (HEAT.core * dt * on) / 4 : -cool), 0, 1);
    const over = a.core - 0.5;
    if (over <= 0 || a.finish || a.out || a.sos || a.fix > SAFE) continue;
    const loss = (over * 2 * HEAT.hurt * dt * (n ? 0.3 : 1)) / c.spec.armor;
    a.health = Math.max(n ? 6 : 0, a.health - loss);
    a.parts[0] = Math.min(1, a.parts[0]! + loss / 60); a.parts[6] = Math.min(1, a.parts[6]! + loss / 60);
    c.wear = Math.min(1, c.wear + loss / 130);
    if (a.health <= 0) fail(r, n, false);
  }
}
/** Suma una abolladura: ahonda la que esté cerca, o reemplaza la más leve. */
function dent(list: Float32Array, x: number, y: number, z: number, deep: number): void {
  let at = 0, least = Infinity;
  for (let k = 0; k < list.length; k += 4) {
    if (list[k + 3]! > 0 && Math.hypot(list[k]! - x, list[k + 1]! - y, list[k + 2]! - z) < 0.65) { list[k + 3] = Math.min(0.5, list[k + 3]! + deep * 0.7); return; }
    if (list[k + 3]! < least) { least = list[k + 3]!; at = k; }
  }
  if (deep > least) { list[at] = x; list[at + 1] = y; list[at + 2] = z; list[at + 3] = deep; }
}

/** El carro no da más. Si puede llegar ayuda, queda varado; si no, fuera. */
function fail(r: Race, n: number, boom: boolean): void {
  if (n || !r.rules || !strand(r)) return wreck(r, n, boom);
  r.tally.wrecks++; r.tally.clean = false; endDrift(r);
  r.events.push({ type: 'varado', who: 0 });
}
/** Varado: rueda hasta parar y espera. */
function stranded(r: Race, a: Racer, t: Track): void {
  const c = a.car;
  copy(a.input, NOTHING);
  a.input.hand = Math.abs(c.speed) < 1; a.input.brake = a.input.hand ? 0 : 0.25;
  if (r.time - a.sos < 6) { stepCar(c, a.input, t); solids(r, a, 0); if (t.world) outside(r, 0); } else { c.vx = 0; c.vy = 0; c.vz = 0; c.speed = 0; }
  c.rpm = 0;
  const now = waitAid(r);
  if (now === 'fuera') return wreck(r, 0, false);
  // Si quedó volcado o en el agua, lo ponen en piso firme.
  if (now === 'listo' && (1 - 2 * (c.qx * c.qx + c.qz * c.qz) < 0.5 || (t.world && worldY(t.world, c.x, c.z) < t.waterY - 0.2))) back(r, 0);
}
/** El carro no da más: queda fuera de la carrera para siempre. Si el golpe fue muy duro, además explota. */
function wreck(r: Race, n: number, boom: boolean): void {
  const a = r.racers[n]!, c = a.car;
  if (a.out) return;
  a.out = r.time;
  a.sos = 0;
  a.health = 0;
  a.down = 0;
  c.wear = 1;
  c.boost = 0;
  if (boom) { r.events.push({ type: 'explota', who: n, x: c.x, y: c.y, z: c.z }); c.vy += 3; c.wx += Math.sin(n + r.time) * 1.6; c.wz += Math.cos(n + r.time) * 1.6; }
  r.events.push({ type: 'fuera', who: n, name: a.name });
  if (n === 0) { r.tally.wrecks++; r.tally.clean = false; endDrift(r); r.over = true; r.place = rank(r); }
  else if (a.blame === 0 && r.time - a.blameT < 2.5) {
    r.tally.downs++;
    gain(r, 0.5);
    r.events.push({ type: 'derribo', name: a.name });
  }
}
/** Se fue al vacío: vuelve a la vía, pero el porrazo cuenta. */
function plunge(r: Race, n: number): void {
  const a = r.racers[n]!, c = a.car;
  if (a.down > 0 || a.out) return;
  hurt(r, n, n ? 9 : 10, c.x + c.vx * 0.05, c.y - 0.5, c.z + c.vz * 0.05);
  if (!a.out) a.down = 0.9;
}
/** Pasada la meta queda poca pista: el carro frena lo que haga falta para no salirse por el final. */
function stopBeforeEnd(c: Car, t: Track): void {
  const top = Math.sqrt(2 * 13 * Math.max(0, t.length - 8 - c.s)), v = Math.hypot(c.vx, c.vz);
  if (v > top) { c.vx *= top / v; c.vz *= top / v; }
}

/** Después de la meta: se va frenando hasta el control, se para un momento y cada rival sigue despacio a su carpa. Quien
 *  juega lleva la dirección y puede frenar antes; el carro solo le ayuda a no pasarse. */
function arriving(r: Race, a: Racer, n: number, g: Arrival): void {
  const c = a.car, i = a.input, v = c.speed, sin = Math.sin(g.arch.rot), cos = Math.cos(g.arch.rot), side = (x: number, z: number): number => (x - g.arch.x) * cos - (z - g.arch.z) * sin, front = (x: number, z: number): number => (x - g.arch.x) * sin + (z - g.arch.z) * cos;
  const f = front(c.x, c.z), left = RUNOFF - 4 - f, since = r.time - a.finish, p = g.parking[n]!, pf = front(p.x, p.z);
  i.nitro = false; i.fix = false;
  if (!a.home && ((Math.abs(v) < 1 && left < 12) || since > 15)) a.home = r.time;
  const wait = a.home && (!n || r.time - a.home < 1.4);
  // Con amigos cada computador va de primero en su lista: el carril para frenar sale del puesto, para que no paren todos en el mismo.
  const lane = r.net ? Math.round(pf / 5.75) : n;
  let d = ((lane % 3) - 1) * 3.6, ahead = f + Math.max(11, v * 0.7), want = Math.sqrt(12 * Math.max(0, left));
  if (a.home && !wait) {
    if (Math.hypot(p.x - c.x, p.z - c.z) < 3 || r.time - a.home > 20) return void park(r, n);
    // Por la calle, derecho hasta estar cerca de su puesto.
    const close = pf - f < 13;
    d = close ? side(p.x, p.z) : Math.sign(side(p.x, p.z)) * 3.6; ahead = close ? pf : f + 11; want = close ? 4 : 8;
  }
  axes(c, M);
  const dx = g.arch.x + sin * ahead + cos * d - c.x, dz = g.arch.z + cos * ahead - sin * d - c.z, angle = Math.atan2(dx * M[0]! + dz * M[2]!, dx * M[6]! + dz * M[8]!);
  if (Math.abs(angle) > 1) want = Math.min(want, 9);
  const turn = Math.abs(angle) > 1.4 ? Math.sign(angle) : clamp((Math.atan((2 * c.spec.base * Math.sin(angle)) / Math.max(1, Math.hypot(dx, dz))) / steerMax(c.spec, Math.max(4, v))) * 1.7 - c.wy * 0.05, -1, 1);
  const brake = wait || v < 1 ? 0 : clamp((v - want) * 0.35, 0, 1);
  i.gas = !wait && v < 9 && v < want - 1 ? 0.4 : 0;
  if (n) { i.steer = turn; i.brake = brake; i.hand = false; }
  else { if (Math.abs(i.steer) < 0.12) i.steer = turn; i.brake = v < 1 ? 0 : Math.max(brake, i.brake); }
  // Ya parado, el freno metería reversa: se queda con el de mano.
  if (wait || (want < 1 && v < 1)) { i.hand = true; i.steer = 0; }
}
/** Deja un carro frente a su carpa, en el campamento de la meta. */
export function park(r: Race, n: number): boolean {
  const p = r.arrival?.parking[n], c = r.racers[n]!.car;
  if (!p) return false;
  setCar(c, p.x, p.y, p.z, p.rot, 0, 0);
  c.boost = 0; c.rpm = 0;
  r.racers[n]!.down = 0; r.racers[n]!.input.hand = true;
  return true;
}
/** Todavía hay alguien corriendo, sin contar al jugador. */
export const running = (r: Race): boolean => r.racers.some((a, n) => (n > 0 || !!a.net) && !a.finish && !a.out);

/** Vuelve a la vía, un poco atrás y con algo de velocidad. */
export function back(r: Race, n: number): void {
  const a = r.racers[n]!, t = a.way ?? r.track;
  if (r.trek && !n) {
    const [x, z, h] = r.trek.safe;
    setCar(a.car, x, worldY(t.world!, x, z), z, h, 0, 4);
    a.car.i = onLeg(r, r.trek, x, z);
    a.down = 0; a.lost = 0; a.ghost = 1.6;
    r.events.push({ type: 'vuelve', who: n });
    return;
  }
  let s = clamp(a.car.s - 6, 12, t.length - 60);
  for (const j of t.jumps) if (s > j.at - 26 && s < j.at + j.gap + 4) s = j.gap ? j.at + j.gap + 6 : j.at + 5;
  let d = t.line[Math.round(s / STEP)]!;
  for (const h of r.hazards) if (h.kind === 'torre' && h.done && Math.abs(h.s - s) < 12) { s = h.s + 9; d = 0; }
  putCar(a.car, t, s, d, 12);
  a.down = 0;
  a.lost = 0;
  a.ghost = 1.6;
  if (r.chaser && n === 0) r.chaser.s = Math.min(r.chaser.s, s - 70);
  r.events.push({ type: 'vuelve', who: n });
}

function chase(r: Race): void {
  const k = r.chaser, me = r.racers[0]!;
  if (!k || me.finish) return;
  if (r.time < 5) return;
  k.on = true;
  // Se siente cerca todo el tiempo: acelera si se queda y afloja un poco cuando está encima.
  const lag = me.car.s - k.s;
  k.s += k.speed * (lag > 90 ? 1.35 : lag < 25 ? 0.9 : 1) * DT;
  if (lag > 150) k.s = me.car.s - 150;
  if (lag < 1 && me.down <= 0 && me.ghost <= 0 && !me.out && !me.net) {
    r.events.push({ type: 'alcanza' });
    wreck(r, 0, true);
  }
}

/** Puesto del jugador: 1 = primero. */
export function rank(r: Race, n = 0): number {
  const a = r.racers[n]!, far = along(r, a);
  let p = 1;
  r.racers.forEach((b, m) => {
    if (m === n) return;
    // Los que quedaron fuera van detrás de todos los que siguen.
    if (!a.out !== !b.out) { if (a.out) p++; return; }
    // El reloj oficial lleva las penalizaciones. A quien llegó penalizado lo puede pasar uno que todavía viene.
    if (a.finish ? (b.finish ? official(b) < official(a) : a.fine > 0 && !r.net && r.time + (r.finishS - along(r, b)) / clamp(along(r, b) / Math.max(30, r.time), 12, 45) + b.fine < official(a)) : b.finish > 0 || along(r, b) > far) p++;
  });
  return p;
}

function endDrift(r: Race): void {
  if (r.drifting > 14) r.events.push({ type: 'derrape', meters: Math.round(r.drifting) });
  r.drifting = 0;
}
function scoring(r: Race): void {
  const me = r.racers[0]!, c = me.car, k = r.tally;
  if (me.finish || me.out) return;
  k.top = Math.max(k.top, c.speed);
  if (c.air > 0) {
    // Volcado o atascado sin tocar con las ruedas no es un salto: ese vuelo ya no cuenta (-1).
    const up = 1 - 2 * (c.qx * c.qx + c.qz * c.qz);
    r.aloft = r.aloft < 0 || up < 0.2 || c.speed < 3 ? -1 : c.air;
  }
  else {
    if (r.aloft > 0.55 && me.down <= 0) {
      k.jumps++; k.air += r.aloft; k.bestJump = Math.max(k.bestJump, r.aloft);
      gain(r, r.aloft * 0.12);
      r.events.push({ type: 'salto', time: r.aloft });
    }
    r.aloft = 0;
  }
  const sliding = Math.abs(c.drift) > 0.2 && c.speed > 9 && c.air === 0 && me.down <= 0;
  if (sliding) { const m = c.speed * DT; r.drifting += m; k.drift += m; gain(r, 0.085 * DT); }
  else if (r.drifting && Math.abs(c.drift) < 0.1) endDrift(r);
  if (r.steps % 24 === 0) {
    const p = rank(r);
    if (p !== r.place) { r.events.push({ type: 'puesto', place: p, up: p < r.place }); r.place = p; }
  }
}

/**
 * Hay rutas que llegan a un hito y se devuelven por donde vinieron. Ahí la ida y el regreso quedan a la misma distancia
 * del carro; si se contara la ida, volvería a buscar el hito y daría vueltas sin fin. Entre las dos, vale el regreso.
 */
function turnBack(t: Track, c: Car): void {
  const gap = (i: number): number => Math.hypot(c.x - t.x[i]!, c.z - t.z[i]!), near = gap(c.i) + 1.5;
  for (let i = Math.min(t.n - 1, c.i + 8); i > c.i + 1; i--) if (Math.cos(t.h[i]! - t.h[c.i]!) < -0.5 && gap(i) < near) { c.i = i; c.s = i * STEP; return; }
}
/** Un rival decide: por dónde pasar, qué tan rápido y a quién empujar. */
function think(r: Race, a: Racer): void {
  const t = a.way ?? r.track, c = a.car, b = a.brain!, me = r.racers[0]!, inp = a.input;
  if (r.help.who > 0 && r.racers[r.help.who] === a && assist(r, a)) return;
  if (t.world) turnBack(t, c);
  if (r.tale?.stuck.get(a.name)?.until) { inp.gas = 0; inp.nitro = false; inp.steer = 0; inp.brake = c.speed > 2 ? 0.7 : 0; inp.hand = c.speed <= 2; return; }
  const rage = r.tale?.roles.get(a.name)?.rage ?? b.rage;
  const v = Math.max(4, c.speed), look = 8 + v * 0.52, half = t.map.half - 1.1;
  const at = (s: number): number => clamp(Math.round(s / STEP), 0, t.n - 1);
  const line = t.line[at(c.s + look)]!;
  // Elige entre varios carriles el que menos estorbo tenga.
  let best = line, cost = Infinity;
  for (let q = -4; q <= 4; q++) {
    const d = (q / 4) * half;
    let e = Math.abs(d - line) * 0.32 + Math.abs(d - c.d) * 0.1 + Math.abs(d - b.lane) * 0.12;
    for (const h of r.hazards) {
      const gap = h.s - c.s;
      if (gap > -2 && gap < 62) e += danger(h, t, h.s, d, gap / v) * 1.5;
    }
    for (const o of r.racers) {
      if (o === a || o.down > 0) continue;
      if (o.way !== a.way) continue;
      const gap = o.car.s - c.s;
      if (gap > 1 && gap < 26 && o.car.speed < v + 1 && Math.abs(o.car.d - d) < 2.2) e += (1.7 - gap / 20) * (o === me ? 1 - rage : 1);
    }
    if (e < cost) { cost = e; best = d; }
  }
  b.lane = best;
  let aim = best;
  // Recién salidos de la fila, cada quien derecho por lo suyo: se van juntando de a poco.
  if (t.world && c.s < 230) aim = lerp(c.d, best, smooth(70, 230, c.s) * 0.6);
  // Los bravos se le tiran encima al jugador si van parejos.
  const near = along(r, me) - along(r, a);
  if (rage > 0.4 && me.down <= 0 && Math.abs(near) < 5 && !a.way && r.time > 8 && Math.sin(r.time * 0.9 + b.pick * 6) < rage - 0.35) aim = clamp(me.car.d, -half, half);
  const jump = t.jumps.find((j) => c.s > j.at - 42 && c.s < j.at + j.gap);
  if (jump) aim = c.d * 0.4;
  const s = Math.min(t.length, c.s + look), p = place(t, s, aim);
  axes(c, M);
  const dx = p.x - c.x, dz = p.z - c.z, fwd = dx * M[6]! + dz * M[8]!, left = dx * M[0]! + dz * M[2]!;
  const angle = Math.atan2(left, Math.max(0.1, fwd));
  const max = steerMax(c.spec, v);
  const rules = LEVELS[r.level], dist = Math.hypot(dx, dz);
  inp.steer = clamp((Math.atan((2 * c.spec.base * Math.sin(angle)) / dist) / max) * 1.7 - c.wy * 0.05, -1, 1);
  const skill = (b.skill * rules.skill + clamp(near / 420, -0.13, 0.13) * rules.band) * (r.tale ? pace(r.tale, a.name, -near, !!me.finish || !!me.out) : 1);
  let want = Infinity;
  for (let q = 0; q < 4; q++) want = Math.min(want, t.pace[at(c.s + v * (0.1 + q * 0.16))]!);
  want = Math.min(want * skill * rules.corner * Math.sqrt(c.spec.grip), rules.top * skill);
  if (t.lift) for (let q = 0; q < 4; q++) want = Math.min(want, t.lift[at(c.s + v * (0.05 + q * 0.12))]!);
  if (jump) want = Math.max(want, jump.gap ? 27 : 22);
  if (cost > 5 && !jump) want = Math.min(want, 15);
  // En la vía, salirse obliga a bajar; en campo abierto, solo si ya se apartó mucho de su ruta.
  if (Math.abs(c.d) > (t.world ? 22 : t.map.half)) want = Math.min(want, t.world ? 27 : 20);
  inp.gas = v < want ? 1 : v < want + 1 ? 0.35 : 0;
  inp.brake = v > want + 2 ? clamp((v - want) / 7, 0.2, 1) : 0;
  inp.hand = false;
  if (!(rules.drift && !jump && cost < 5 && skid(t, c, inp, dx, dz, dist)) && Math.abs(c.drift) > 0.4) inp.gas *= 0.5;
  const clear = Math.min(t.pace[at(c.s + 30)]!, t.pace[at(c.s + 60)]!) > v + 10;
  inp.nitro = a.nitro > 0.3 && clear && Math.abs(c.drift) < 0.15 && c.air === 0 && near > -60 ? true : inp.nitro && a.nitro > 0.05 && clear;
  if (a.nitro < 0.5) a.nitro += 0.012 * DT * 4;
  // Clavado de frente contra algo: marcha atrás un momento.
  b.stuck = Math.abs(c.speed) < 1.5 ? b.stuck + DT * 4 : 0;
}
/**
 * El derrape de los rivales: en una curva cerrada tiran el freno de mano, sostienen con gas y curva, y enderezan al
 * salir. El volante sale de cuánto hay que doblar el camino del carro, no la trompa. Dice si lo está usando.
 */
function skid(t: Track, c: Car, inp: CarInput, dx: number, dz: number, dist: number): boolean {
  const v = Math.hypot(c.vx, c.vz);
  if (v < 9 || c.air > 0) return false;
  const ux = c.vx / v, uz = c.vz / v, turn = Math.atan2(dx * uz - dz * ux, dx * ux + dz * uz);
  /** Agarre que pide la curva, comparado con el que hay. */
  const need = (v * v * 2 * Math.sin(turn)) / dist / (holdOf(c.spec, c.wheels[0]!.surface) * 9.81);
  if (!c.slide) {
    const h = (s: number): number => t.h[clamp(Math.round(s / STEP), 0, t.n - 1)]!, bend = Math.atan2(Math.sin(h(c.s + 6 + v * 1.3) - h(c.s + 2)), Math.cos(h(c.s + 6 + v * 1.3) - h(c.s + 2)));
    // Por fuera de la vía no se arriesga.
    if (v < 13 || (!t.world && Math.abs(c.d) > t.map.half - 0.6) || Math.abs(bend) < (t.world ? 0.45 : SKID) || Math.abs(need) < (t.world ? 0.55 : 0.75) || Math.abs(need) > 1.75 || bend * need < 0) return false;
    inp.steer = Math.sign(bend);
    inp.hand = true;
  } else {
    const way = Math.sign(c.slide), pull = need * way;
    // Ya casi salió: endereza de una vez.
    if (pull < 0.4) { inp.steer = -way * 0.5; inp.gas = 1; inp.brake = 0; return true; }
    inp.steer = way * clamp((pull - 1.15) / 0.65, 0.2, 1);
    // Si la curva pide más de lo que el derrape da, o ya se está abriendo, suelta el gas.
    inp.gas = pull > 1.5 || (!t.world && Math.abs(c.d) > t.map.half - 0.4 && c.d * way < 0) ? 0 : 1;
    inp.hand = Math.abs(c.slide) < 0.7;
    inp.brake = 0;
    return true;
  }
  inp.brake = 0;
  inp.gas = 1;
  return true;
}
/** Giro (radianes) desde el que a un rival le conviene derrapar en la vía. En campo abierto sobra espacio y lo hace antes. */
const SKID = 0.75;
/** Un piloto automático que maneja como un rival: lo usan las pruebas, las repeticiones y los videos. */
export function autopilot(r: Race, skill = 1): CarInput {
  // Pasada la meta suelta el timón: el carro llega solo al control.
  if (r.arrival && r.racers[0]!.finish) return noInput();
  const me = r.racers[0]!;
  me.brain ??= { skill, rage: 0, lane: 0, stuck: 0, pick: 0.5, think: 0 };
  me.brain.skill = skill / LEVELS[r.level].skill;
  // Solo se quiere saber qué haría: ni sus teclas ni el nitro que a un rival se le regala tocan la carrera.
  const keep = me.input, nitro = me.nitro;
  me.input = { ...keep };
  think(r, me);
  const out = me.input;
  me.input = keep; me.nitro = nitro;
  return out;
}
export { CARS };
