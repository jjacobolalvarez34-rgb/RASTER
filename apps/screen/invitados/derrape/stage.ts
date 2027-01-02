// DAKART: pasa la carrera a imagen. Pone cada carro, cada peligro y cada chispa donde van, y lleva la cámara.

import { carById, type CarSpec } from '../../../../packages/games/derrape/cars.ts';
import type { Fallen } from '../../../../packages/games/derrape/crash.ts';
import type { HazardKind, PropKind } from '../../../../packages/games/derrape/maps.ts';
import { axes, rideHeight, type Car } from '../../../../packages/games/derrape/physics.ts';
import { INTRO, ROOM, type Race, type RaceEvent, type Racer } from '../../../../packages/games/derrape/race.ts';
import { CONE } from '../../../../packages/games/derrape/rally-lands.ts';
import { AID, towAt } from '../../../../packages/games/derrape/rescue.ts';
import { storm } from '../../../../packages/games/derrape/tale.ts';
import { gridHeight, place, STEP, type Prop, type Track } from '../../../../packages/games/derrape/track.ts';
import { REACHED, REPAIR, SERVICE } from '../../../../packages/games/derrape/trek.ts';
import { clamp, lerp, smooth } from '../../../../packages/games/derrape/util.ts';
import { MAX_CREW } from '../../../../packages/games/derrape/wire.ts';
import { snowy, LINE, worldY } from '../../../../packages/games/derrape/world.ts';
import { booth, Heli, type Tv } from './broadcast.ts';
import { archModel, tentModel } from './camp.ts';
import { carModel, openBody, SLUR, smearOf, wheelModel, PAINTS, type CarModel } from './car-models.ts';
import { crewModel, faceAt, familyOf, hostModel } from './cast.ts';
import { heliModel, rotorModel, SEATS, tailModel } from './crew.ts';
import { gradeOf } from './notes.ts';
import { bendModel, gateModel, hitoModel, kmModel, warnModel } from './signs.ts';
import { DESIGNS } from './car-designs.ts';
import { airOf, burnt, flare, haze, HEADS } from './lamps.ts';
import { cracks, CRACKS, windshield } from './glass.ts';
import { Helm } from './helm.ts';
import { GLASS, cockpit, needleAt, RAKE, type Cockpit } from './cockpit.ts';
import { mat, mul, upload, type GL, type Mat, type Mesh, type V3, type MeshData } from './gl.ts';
import { skin, type Skin } from './livery.ts';
import { Shape } from './mesh.ts';
import { MOODS, POUR, stormy, type Mood } from './moods.ts';
import { KIND, Marks, Particles, shaky } from './particles.ts';
import { propModel, THING_OF, thingModel, type Thing as Kind } from './prop-models.ts';
import { boothModel, SPOTS } from './set.ts';
import { goalModel, pilotModel, STEPS, truck, villageModel, chiefModel, ropeModel } from './village.ts';
import { beside } from './ceremony.ts';
import { Recovery, type Ride, type Scene } from './recovery.ts';
import { sunOf, type Light, type Shot, type Thing } from './renderer.ts';
import { Scenery } from './scenery.ts';
import { platesModel } from './plates.ts';

interface Rig { spec: ReturnType<typeof carById>; model: CarModel; body: Mesh; /** Quieta, girando y a toda. */ wheels: readonly [Mesh, Mesh, Mesh]; skin: Skin; inside?: Inside }
/** Lo de adentro de un carro, armado la primera vez que se mira. */
interface Inside { at: Cockpit; body: Mesh; mesh: Mesh; wheel: Mesh; hands: Mesh[][]; lever: Mesh; needle: Mesh; arm: Mesh }
/** Quien maneja va un poquito más alto que su silla: se ve más camino sobre el volante (m). */
const RISE = 0.04;
/** Y mira apenas hacia abajo, para que el tablero quede donde estaba. */
const DIP = 0.06;
export type View = 'cerca' | 'lejos' | 'capo' | 'cabina';
export const VIEWS: readonly View[] = ['cerca', 'lejos', 'capo', 'cabina'];
export interface Ghost { t: Float32Array; n: number; car: string }
/** Números por cuadro de un fantasma: lugar y orientación. */
export const GHOST = 7;

const LOOSE = new Set(['grava', 'barro', 'arena', 'nieve', 'roca', 'sal', 'pasto', 'hielo']);
/** Nieve en polvo, un poco más oscura que el suelo: igual de blanca no se vería. */
const SNOW: V3 = [0.52, 0.58, 0.68];
/** En el mundo abierto el polvo es del color de lo que se pisa. */
const DUSTS: Partial<Record<string, V3>> = { nieve: SNOW, hielo: SNOW, sal: [0.62, 0.56, 0.56], arena: [0.56, 0.4, 0.24], pasto: [0.22, 0.2, 0.13], grava: [0.4, 0.23, 0.14], roca: [0.36, 0.25, 0.19] };
const RED: V3 = [7, 0.5, 0.2], ORANGE: V3 = [7, 2.4, 0.5], BLUE: V3 = [0.7, 2.2, 7];

/** Matriz con columnas izquierda, arriba y adelante, y un lugar. */
function frame(l: V3, u: V3, f: V3, p: V3): Mat {
  const m = mat();
  m.set([l[0], l[1], l[2], 0, u[0], u[1], u[2], 0, f[0], f[1], f[2], 0, p[0], p[1], p[2], 1]);
  return m;
}
const facing = (h: number, p: V3, sx = 1, sy = sx, sz = sx): Mat => frame([Math.cos(h) * sx, 0, -Math.sin(h) * sx], [0, sy, 0], [Math.sin(h) * sz, 0, Math.cos(h) * sz], p);
const spinX = (a: number): Mat => { const m = mat(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };
const spinY = (a: number): Mat => { const m = mat(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
/** Un poste partido: su matriz sale de girar lo derecho hasta donde apunta. */
function lying(f: Fallen): Mat {
  const { ux, uy, uz } = f, k = 1 / Math.max(0.02, 1 + uy), s = f.prop.size, h = f.tall / 2, cos = Math.cos(f.prop.rot), sin = Math.sin(f.prop.rot);
  const col = (x: number, y: number, z: number): V3 => { const q = (ux * x + uz * z) * k; return [s * (x + ux * y - ux * q), s * (uy * y - (ux * x + uz * z)), s * (z + uz * y - uz * q)]; };
  return frame(col(cos, 0, -sin), col(0, 1, 0), col(sin, 0, cos), [f.x - ux * h, f.y - uy * h, f.z - uz * h]);
}
const M = new Float64Array(9);

/** Dónde queda el pórtico de salida en las pistas. */
const LINE_ROAD = 78;
export class Stage {
  readonly particles: Particles;
  readonly marks: Marks;
  private readonly rigs = new Map<string, Rig>();
  private readonly bodies = new Map<string, { model: CarModel; mesh: Mesh }>();
  private readonly feet = new Map<string, readonly [Mesh, Mesh, Mesh]>();
  private things = new Map<Kind, Mesh>();
  private logs = new Map<PropKind, Mesh>();
  scenery: Scenery | null = null;
  mood: Mood = MOODS.bosque!;
  view: View = 'cerca';
  /** Para grabar: la cuenta de salida se ve desde el carro, sin la vuelta de la cámara. */
  seated = false;
  /** Cámara: lugar, hacia dónde mira y sacudida. */
  private eye: V3 = [0, 4, -8];
  private yaw = 0;
  private lookY = 0;
  /** Hacia dónde se pide mirar, en radianes desde el frente (positivo, izquierda), y hacia dónde se mira ya. */
  aim = 0;
  private gaze = 0;
  /** Qué tanto se está mirando el retrovisor, de 0 a 1. */
  private peer = 0;
  private reach = 1;
  /** Cabeza dentro de la cabina: sigue al carro con algo de retraso para que no maree. */
  private head: { f: V3; u: V3 } = { f: [0, 0, 1], u: [0, 1, 0] };
  private fov = 1.1;
  private shake = 0;
  /** Mitad de la sacudida si el dueño lo pide. */
  calm = false;
  /** Lo que está al aire en la transmisión; sin ella, la cámara es la del jugador. */
  tv: Tv | null = null;
  readonly heli = new Heli();
  /** Cuánto llueve donde se está mirando, de 0 a 1. */
  pouring = 0;
  /** Quién habla en la cabina. */
  talking = -1;
  /** Alrededor de qué se dibuja: el carro propio, o lo que mira la televisión. */
  private mid = { x: 0, z: 0 };
  private fresh = true;
  /** El jugador quedó fuera y está en su carpa. */
  home = false;
  /** La premiación del rally: los tres primeros de la tabla general y cuántos ya subieron, empezando por el tercero. */
  awards: { order: number[]; called: number } | null = null;
  /** Papelillo que cae sobre un puesto del podio. */
  confetti(r: Race, place: number, amount: number): void {
    const p = r.arrival!.all.find((q) => q.what === 'podio')!, x = STEPS[place - 1]![0], at: V3 = [p.x + Math.cos(p.rot) * x, p.y + 5.6, p.z - Math.sin(p.rot) * x];
    for (const c of [[0.8, 0.09, 0.027], [0.92, 0.38, 0.017], [0.9, 0.82, 0.7]] as V3[]) this.particles.burst(KIND.astilla, at, amount / 3, 3.4, c, 1, 0.075, 4.6, { fall: 1.5, drag: 0.9, up: 0.7 });
  }
  /** Vienen por el carro del jugador, que no da más. */
  rescue: Scene | null = null;
  /** Los equipos que vienen por los amigos que quedaron fuera, y dónde va cada helicóptero, para que suene. */
  private readonly crews = new Map<number, Recovery>();
  readonly choppers: V3[] = [];
  /** El rescate de un amigo como va ahora; null cuando ya se lo llevaron. */
  private fetching(r: Race, n: number): Recovery | null {
    const a = r.racers[n]!;
    if (a.haul < 0) return null;
    let k = this.crews.get(n);
    // Al saltar en la repetición la carrera es otra copia: se arma de nuevo.
    if (k?.who !== a) this.crews.set(n, (k = new Recovery(r, n)));
    return k.see(r.time + r.rest - a.haul) ? k : null;
  }
  private pickup(r: Race, who: number, scene: Scene, dt: number, time: number, out: Thing[]): void {
    const { truck: a, pickup: b, pilot, rope } = scene, me = r.racers[who]!, [p1, p2] = PAINTS[me.paint % PAINTS.length]!;
    const pose = ({ p, f }: Ride, y: number): Mat => { const n = Math.hypot(f[0], f[2]) || 1, l: V3 = [f[2] / n, 0, -f[0] / n], u: V3 = [f[1] * l[2], f[2] * l[0] - f[0] * l[2], -f[1] * l[0]]; return frame(l, u, f, [p[0], p[1] + y, p[2]]); };
    out.push({ mesh: this.keep('camion rescate', () => truck(0, false)), m: pose(a, 0) });
    this.carThings(out, 'mula', pose(b, 0.86), { paint: me.paint, dirt: 0.35 });
    if (pilot) out.push({ mesh: this.keep(`rescate ${me.paint}`, () => pilotModel(p1, p2, 0, true)), m: facing(pilot.rot + Math.sin(time * 0.8) * 0.12, pilot.p) });
    if (rope) {
      const [q, w] = rope, d: V3 = [w[0] - q[0], w[1] - q[1], w[2] - q[2]], l = Math.hypot(...d) || 1, f: V3 = [d[0] / l, d[1] / l, d[2] / l], n = Math.hypot(f[0], f[2]) || 1, s: V3 = [f[2] / n, 0, -f[0] / n], u: V3 = [f[1] * s[2], f[2] * s[0] - f[0] * s[2], -f[1] * s[0]];
      out.push({ mesh: this.keep('cable', ropeModel), m: frame(s, u, [d[0], d[1], d[2]], q) });
    }
    if (dt <= 0) return;
    // El viento de la hélice levanta el polvo, y las ruedas también.
    const h = scene.heli.p, floor = gridHeight(r.track, h[0], h[2]), low = clamp(1 - (h[1] - floor - 8) / 26, 0, 1), P = this.particles, dust = this.mood.dust;
    if (low > 0 && Math.random() < dt * 55 * low) { const w = Math.random() * 6.283, v = 7 + Math.random() * 7; P.add(KIND.humo, [h[0] + Math.sin(w) * 4, floor + 0.3, h[2] + Math.cos(w) * 4], [Math.sin(w) * v, 0.7, Math.cos(w) * v], dust, 0.3 * low, 1.1, 1.5, { grow: 3, drag: 0.9 }); }
    for (const q of [a, b]) if (q.on && Math.random() < dt * 16) P.add(KIND.humo, [q.p[0] - q.f[0] * 3, q.p[1] + 0.3, q.p[2] - q.f[2] * 3], [0, 0.8, 0], dust, 0.3, 0.8, 1.3, { grow: 2 });
  }
  /** Se está presentando la etapa: los pilotos esperan de pie al lado de su carro. */
  eve = false;
  private hurtFlash = 0;
  private booms: { p: V3; t: number }[] = [];
  private lamps: { of: Prop; s: number; p: V3; c: V3 }[] = [];
  /** Los letreros de la pista: curvas, avisos y mojones. */
  private signs: { key: string; make: () => MeshData; m: Mat }[] = [];
  readonly down = new Map<number, number>();

  constructor(readonly gl: GL) {
    this.particles = new Particles(gl);
    this.marks = new Marks(gl);
  }
  /** Un carro listo para dibujar. Con piezas del taller cambia el alerón o la llanta, y lo demás se comparte. */
  rig(id: string, on?: CarSpec): Rig {
    const spec = carById(id), wing = on?.wing ?? spec.wing, tire = on?.set?.tire ?? 'mixta', size = on?.set?.size ?? 0, stock = wing === spec.wing && tire === 'mixta' && !size, key = stock ? id : `${id} ${wing} ${tire} ${size}`;
    let r = this.rigs.get(key);
    if (!r) {
      const base = stock ? null : this.rig(id), body = `${id} ${wing}`, foot = `${id} ${tire} ${size}`, model = base && wing === spec.wing ? base.model : (this.bodies.get(body)?.model ?? carModel(id, wing));
      if (!this.bodies.has(body)) this.bodies.set(body, { model, mesh: upload(this.gl, model.body) });
      if (!this.feet.has(foot)) this.feet.set(foot, [upload(this.gl, wheelModel(id, tire, size)), upload(this.gl, wheelModel(id, tire, size, 1)), upload(this.gl, wheelModel(id, tire, size, 2))]);
      this.rigs.set(key, (r = { spec, model, body: this.bodies.get(body)!.mesh, wheels: this.feet.get(foot)!, skin: base?.skin ?? skin(this.gl, spec) }));
    }
    return r;
  }
  private inside(id: string, on?: CarSpec): Inside {
    const r = this.rig(id, on);
    if (!r.inside) {
      const at = cockpit(id), g = this.gl;
      r.inside = { at, body: upload(g, openBody(id, on?.wing)), mesh: upload(g, at.mesh), wheel: upload(g, at.wheel), hands: at.hands.map((h) => h.map((q) => upload(g, q))), lever: upload(g, at.lever.mesh), needle: upload(g, at.needle), arm: upload(g, at.arm) };
    }
    return r.inside;
  }
  /** Tablero, agujas, volante y brazos del carro propio. */
  private cabin(out: Thing[], c: Car, m: Mat, paint: number, dt: number): void {
    const k = this.inside(c.spec.id, c.spec), [p1, p2] = PAINTS[paint % PAINTS.length]!, base = { paint: p1, paint2: p2, indoor: true, room: { car: m, box: k.at.box } };
    const put = (mesh: Mesh, local: Mat, shadow = true): void => { out.push({ mesh, m: mul(m, local), ...base, shadow }); };
    put(k.mesh, mat());
    const cos = Math.cos(RAKE), sin = Math.sin(RAKE), tilt = (p: V3, a: number): Mat => { const x = Math.cos(a), y = Math.sin(a); return frame([x, -y * cos, -y * sin], [y, x * cos, x * sin], [0, -sin, cos], p); };
    const hub = k.at.hub, helm = this.helm;
    if (this.fresh || this.held !== c) { helm.reset(c); this.held = c; } else helm.step(c, dt);
    put(k.wheel, tilt(hub, helm.angle));
    put(k.needle, tilt(k.at.dials[0], needleAt(c.rpm / 8000)), false);
    put(k.needle, tilt(k.at.dials[1], needleAt((c.speed * 3.6) / 280)), false);
    const { foot, knob } = k.at.lever, lc = Math.cos(helm.lever), ls = Math.sin(helm.lever), lean = (p: V3): V3 => [foot[0] + p[0], foot[1] + p[1] * lc + p[2] * ls, foot[2] + p[2] * lc - p[1] * ls];
    put(k.lever, frame([1, 0, 0], [0, lc, -ls], [0, ls, lc], foot));
    // Las manos van en el aro o, al cambiar de agarre, un poco hacia afuera; la derecha, además, en la palanca. Los brazos salen del cuerpo, que queda quieto, y llegan a la muñeca.
    helm.hands.forEach((h, i) => {
      const side = h.side, go = i ? smooth(0, 1, helm.away) : 0, air = Math.sin(Math.PI * go), open = Math.max(h.lift, go > 0.1 && go < 0.9 ? 0.5 : 0), p = lean(knob);
      // En la palanca agarra igual que en el aro: el guante se corre hasta que la perilla le quede en la palma.
      const g = tilt([lerp(hub[0], p[0] - side * 0.172, go), lerp(hub[1], p[1], go) + air * 0.015, lerp(hub[2], p[2], go) - air * 0.045], h.at * (1 - go)), to = (q: number, l: V3): number => g[q]! * l[0] + g[q + 4]! * l[1] + g[q + 8]! * l[2] + g[q + 12]!;
      const off: V3 = [side * 0.018 * h.lift, 0, -0.042 * h.lift], wrist: V3 = [side * 0.199 + off[0], -0.047, -0.058 + off[2]];
      const a: V3 = [to(0, wrist), to(1, wrist), to(2, wrist)];
      for (let q = 0; q < 3; q++) g[q + 12] = to(q, off);
      put(k.hands[i]![open > 0.3 ? 1 : 0]!, g);
      // La manga no se estira: si la mano llega lejos, el codo la sigue.
      const b: V3 = [k.at.eye[0] + side * (0.27 + 0.08 * clamp(-side * h.at, 0, 1)), k.at.eye[1] - 0.47, k.at.eye[2] + 0.1], rest = Math.hypot(hub[0] + side * 0.199 - b[0], hub[1] - 0.065 - b[1], hub[2] - 0.038 - b[2]), e: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], fit = clamp(rest / Math.hypot(...e), 0.85, 1.1), d: V3 = [e[0] * fit, e[1] * fit, e[2] * fit], n = Math.hypot(d[0], d[2]) || 1, len = Math.hypot(...d);
      const x: V3 = [d[2] / n, 0, -d[0] / n], y: V3 = [(d[1] * x[2] - d[2] * x[1]) / len, (d[2] * x[0] - d[0] * x[2]) / len, (d[0] * x[1] - d[1] * x[0]) / len];
      put(k.arm, frame(x, y, d, a));
    });
  }
  private readonly helm = new Helm();
  /** El carro que se venía manejando: si cambia, el volante empieza derecho. */
  private held: Car | null = null;
  /** Círculo a rayas pegado al terreno: hasta dónde llega el taller, o dónde se marca el hito que sigue. */
  private ring(t: Track, n: number, kind: 'taller' | 'hito'): Mesh {
    const key = `${kind}${n}`;
    let m = this.rings.get(key);
    if (!m) {
      const h = t.world!.hitos[n]!, R = kind === 'taller' ? SERVICE : REACHED, s = new Shape(), dashes = kind === 'taller' ? 60 : 36, step = (Math.PI * 2) / dashes / 4;
      s.use({ color: kind === 'taller' ? [0, 0.9, 0.3] : [1, 0.05, 0.03], glow: 0.2, layer: 'brillo' });
      const at = (a: number, r: number): V3 => { const x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, worldY(t.world!, h.x + x, h.z + z) - h.y + 0.22, z]; };
      for (let i = 0; i < dashes; i++) for (let k = 0; k < 3; k++) { const a = (i * 4 + k) * step, b = a + step; s.face(at(a, R - 2.4), at(a, R), at(b, R), at(b, R - 2.4)); }
      this.rings.set(key, (m = upload(this.gl, s.done())));
    }
    return m;
  }
  private rings = new Map<string, Mesh>();
  /** Arma cada modelo la primera vez que hace falta. */
  private readonly keep = (key: string, build: () => ReturnType<typeof tentModel>): Mesh => { let m = this.rings.get(key); if (!m) this.rings.set(key, (m = upload(this.gl, build()))); return m; };
  /** El campamento de la meta: la calle de los equipos, el podio y la gente. */
  private village(r: Race, time: number, out: Thing[]): void {
    const g = r.arrival!, far = Math.hypot(g.arch.x - this.mid.x, g.arch.z - this.mid.z);
    if (far > 1000) return;
    out.push({ mesh: this.keep('llegada', goalModel), m: facing(g.arch.rot, [g.arch.x, g.arch.y, g.arch.z]) });
    r.racers.forEach((a, n) => { const p = g.tents[n]!, [p1, p2] = PAINTS[a.paint % PAINTS.length]!; out.push({ mesh: this.keep(`carpa ${a.name} ${a.land} ${a.paint}`, () => tentModel(a.name, a.land, p1, p2)), m: facing(p.rot, [p.x, p.y, p.z]) }); });
    for (const p of g.all) {
      if (p.what === 'carpa') continue;
      const small = p.what === 'porra' || p.what === 'bandera' || p.what === 'gasolina';
      const off = Math.hypot(p.x - this.mid.x, p.z - this.mid.z);
      if (small && off > 330) continue;
      // La gente brinca, y más si alguien está llegando.
      const hop = p.what === 'porra' ? Math.abs(Math.sin(time * 4.6 + p.n * 1.7)) * 0.09 : 0, wave = p.what === 'bandera' ? Math.sin(time * 1.9 + p.n) * 0.22 : p.what === 'porra' ? Math.sin(time * 2.1 + p.n) * 0.05 : 0;
      out.push({ mesh: this.keep(`${p.what}${p.n}`, () => villageModel(p.what, p.n)!), m: facing(p.rot + wave, [p.x, p.y + hop, p.z]), shadow: !small || off < 130 });
    }
    if (this.home) {
      const p = g.parking[0]!, a = r.racers[0]!, [p1, p2] = PAINTS[a.paint % PAINTS.length]!, x = p.x + Math.sin(p.rot) * 0.9 - Math.cos(p.rot) * 1.75, z = p.z + Math.cos(p.rot) * 0.9 + Math.sin(p.rot) * 1.75;
      out.push({ mesh: this.keep(`yo ${a.paint}`, () => pilotModel(p1, p2, 0, true)), m: facing(p.rot + 0.5 + Math.sin(time * 0.6) * 0.12, [x, gridHeight(r.track, x, z), z]) });
    }
    // Los tres primeros, en su escalón apenas llegan.
    const stand = g.all.find((p) => p.what === 'podio')!, won = this.awards, up = won ? won.order.map((n, i) => ({ a: r.racers[n]!, n, i })).filter((q) => q.i >= won.order.length - won.called) : r.racers.map((a, n) => ({ a, n })).filter((q) => q.a.home && r.time - q.a.home > 5).sort((a, b) => a.a.finish - b.a.finish).slice(0, 3).map((q, i) => ({ ...q, i }));
    // En la premiación, los demás esperan junto a su carro, y Doña Berta junto al del jugador.
    if (won) {
      r.racers.forEach((a, n) => { if (up.some((q) => q.n === n)) return; const q = beside(r, n), [p1, p2] = PAINTS[a.paint % PAINTS.length]!; out.push({ mesh: this.keep(`espera ${a.name} ${n} ${a.paint}`, () => pilotModel(p1, p2, n, true, a.name)), m: facing(q.rot + Math.sin(time * 0.7 + n) * 0.1, [q.x, q.y, q.z]) }); });
      const q = beside(r, 0, -1);
      out.push({ mesh: this.keep('berta', chiefModel), m: facing(q.rot + Math.sin(time * 0.6) * 0.08, [q.x, q.y, q.z]) });
    }
    if (far < 460) up.forEach(({ a, n, i }) => { const [p1, p2] = PAINTS[a.paint % PAINTS.length]!, [x, y, z] = STEPS[i]!; out.push({ mesh: this.keep(`piloto ${a.name} ${n} ${a.paint}`, () => pilotModel(p1, p2, n, false, a.name)), m: mul(facing(stand.rot, [stand.x, stand.y, stand.z]), facing(Math.sin(time * 1.1 + i) * 0.2, [x, y + Math.abs(Math.sin(time * 3.1 + i)) * 0.05, z])) }); });
  }
  /** El campamento de la salida: la carpa de cada equipo y el arco. */
  private camp(r: Race, time: number, out: Thing[], lights: Light[]): void {
    const c = this.mid, at = r.camp[0];
    if (!at || Math.hypot(at.x - c.x, at.z - c.z) > 900) return;
    const keep = (key: string, build: () => ReturnType<typeof tentModel>): Mesh => { let m = this.rings.get(key); if (!m) this.rings.set(key, (m = upload(this.gl, build()))); return m; };
    const tv = booth(r);
    if (tv) {
      out.push({ mesh: keep('cabina', boothModel), m: facing(tv.rot, [tv.x, tv.y, tv.z]) });
      const near = Math.hypot(tv.x - c.x, tv.z - c.z) < 90, C = Math.cos(tv.rot), S = Math.sin(tv.rot);
      if (near) for (const { p: q, c: color, reach } of SPOTS) lights.push({ p: [tv.x + C * q[0] + S * q[2], tv.y + q[1], tv.z - S * q[0] + C * q[2]], c: color, reach });
      if (near) SEATS.forEach((q, n) => {
        // Quien habla se mueve más: cabecea y se gira hacia el otro.
        const on = this.talking === n ? 1 : 0.18, y = tv.y + q[1] + Math.abs(Math.sin(time * 5.3 + n)) * 0.012 * on, cos = Math.cos(tv.rot), sin = Math.sin(tv.rot);
        const family = familyOf(r.seed, n), face = faceAt(time, n, this.talking === n);
        out.push({ mesh: keep(`narra${n} ${family} ${face}`, () => hostModel(n, family, face)), m: mul(facing(tv.rot, [tv.x + cos * q[0] + sin * q[2], y, tv.z - sin * q[0] + cos * q[2]]), mul(spinY((n ? 0.22 : -0.22) + Math.sin(time * 1.3 + n * 2) * 0.09 * on), spinX(Math.sin(time * 4.1 + n) * 0.035 * on))) });
      });
    }
    r.camp.slice(0, r.racers.length).forEach((p, n) => { const a = r.racers[n]!, [p1, p2] = PAINTS[a.paint % PAINTS.length]!; out.push({ mesh: keep(`carpa ${a.name} ${a.land} ${a.paint}`, () => tentModel(a.name, a.land, p1, p2)), m: facing(p.rot, [p.x, p.y, p.z]) }); });
    if (this.eve) r.racers.forEach((a, n) => { const [p1, p2] = PAINTS[a.paint % PAINTS.length]!, h = r.camp[0]!.rot, x = a.car.x + Math.sin(h) * 0.7 + Math.cos(h) * 1.85, z = a.car.z + Math.cos(h) * 0.7 - Math.sin(h) * 1.85; if (Math.hypot(x - c.x, z - c.z) < 40) out.push({ mesh: keep(`espera ${a.name} ${n} ${a.paint}`, () => pilotModel(p1, p2, n, true, a.name)), m: facing(h - 0.35 + Math.sin(time * 0.7 + n) * 0.14, [x, gridHeight(r.track, x, z), z]) }); });
    const g = place(r.track, LINE + 26, 0), h = r.camp[0]!.rot, mid = place(r.track, LINE, 0), x = mid.x + Math.sin(h) * 26, z = mid.z + Math.cos(h) * 26;
    out.push({ mesh: keep('arco', () => archModel(ROOM * 4 + 3)), m: facing(h, [x, Math.min(g.y, gridHeight(r.track, x, z)), z]) });
  }
  /** Pone el helicóptero donde va: siguiendo al jugador o a quien esté al aire. */
  fly(r: Race, dt: number, who = 0): void { if (this.rescue) Object.assign(this.heli, this.rescue.heli, { roll: 0 }); else this.heli.step(r, r.racers[who]!.car, dt); }
  /** La misma carrera, vista por la televisión, sin mover ni un pelo de la cámara del jugador. */
  aside(r: Race, tv: Tv, time: number): Shot {
    const { eye, look, fov, fresh, shake, hurtFlash } = this, was = this.tv;
    this.tv = tv;
    const shot = this.shot(r, 0, time);
    this.tv = was;
    Object.assign(this, { eye, look, fov, fresh, shake, hurtFlash });
    return shot;
  }
  private helicopter(time: number, out: Thing[], h: { p: V3; yaw: number; pitch: number; roll: number } = this.heli, rescue = !!this.rescue): void {
    const [cy, sy, cp, sp, cr, sr] = [Math.cos(h.yaw), Math.sin(h.yaw), Math.cos(h.pitch), Math.sin(h.pitch), Math.cos(h.roll), Math.sin(h.roll)];
    const f: V3 = [sy * cp, -sp, cy * cp], l: V3 = [cy, 0, -sy], u: V3 = [f[1] * l[2] - f[2] * l[1], f[2] * l[0] - f[0] * l[2], f[0] * l[1] - f[1] * l[0]];
    const m = frame([l[0] * cr + u[0] * sr, l[1] * cr + u[1] * sr, l[2] * cr + u[2] * sr], [u[0] * cr - l[0] * sr, u[1] * cr - l[1] * sr, u[2] * cr - l[2] * sr], f, h.p);
    const keep = (key: string, build: () => ReturnType<typeof tentModel>): Mesh => { let q = this.rings.get(key); if (!q) this.rings.set(key, (q = upload(this.gl, build()))); return q; };
    const top = spinY(time * 31), tail = spinX(time * 43);
    top[13] = 1.8; top[14] = -0.2; tail[12] = 0.28; tail[13] = 0.95; tail[14] = -5.85;
    out.push({ mesh: rescue ? keep('heli rescate', () => heliModel('RESCATE')) : keep('heli', () => heliModel()), m }, { mesh: keep('helice', rotorModel), m: mul(m, top) }, { mesh: keep('cola', tailModel), m: mul(m, tail) });
  }
  /** Dos camarógrafos en cada hito. Siguen al carro que se acerca y se quitan si les va a pasar por encima. */
  private crew(r: Race, out: Thing[]): void {
    r.track.world!.hitos.forEach((h, n, all) => {
      if (Math.hypot(h.x - this.mid.x, h.z - this.mid.z) > 230) return;
      for (let i = 0; i < 2; i++) {
        const a = n * 2.1 + i * 2.5 + 0.6, far = REACHED * 0.62 + i * 4;
        let x = h.x + Math.sin(a) * far, z = h.z + Math.cos(a) * far, near = 1e9, see = r.racers[0]!.car;
        // En la meta esperan a cada lado del arco, para no quedar entre las carpas.
        const g = n === all.length - 1 ? r.arrival?.arch : null, k = i ? -1 : 1;
        if (g) { x = g.x + Math.cos(g.rot) * 8 * k + Math.sin(g.rot) * 6; z = g.z - Math.sin(g.rot) * 8 * k + Math.cos(g.rot) * 6; }
        for (const { car: c } of r.racers) { const q = Math.hypot(c.x - x, c.z - z); if (q < near) { near = q; see = c; } }
        if (near < 9) { const k = (9 - near) / Math.max(0.5, near); x += (x - see.x) * k; z += (z - see.z) * k; }
        const family = familyOf(r.seed, 10 + n * 2 + i), key = `camarografo${i} ${family}`;
        let m = this.rings.get(key);
        if (!m) this.rings.set(key, (m = upload(this.gl, crewModel(i, family))));
        out.push({ mesh: m, m: facing(Math.atan2(see.x - x, see.z - z), [x, gridHeight(r.track, x, z), z]) });
      }
    });
  }
  private thing(kind: Kind): Mesh {
    let m = this.things.get(kind);
    if (!m) {
      const t = this.scenery?.track;
      this.things.set(kind, (m = upload(this.gl, thingModel(kind, this.mood, t?.map.half ?? 5, t?.map.id ?? 'ciudad'))));
    }
    return m;
  }
  private felled(kind: PropKind): Mesh {
    let m = this.logs.get(kind);
    if (!m) this.logs.set(kind, (m = upload(this.gl, propModel(kind, false, this.mood, true))));
    return m;
  }
  /** Monta un mapa. Cambia de mapa solo si es otro. */
  load(track: Track): void {
    if (this.scenery?.track === track) return;
    this.drop();
    this.mood = MOODS[track.map.id]!;
    // Con el sol naranja del amanecer, la nieve que se levanta se vería café: se compensa para que siga blanca.
    const sun = this.mood.sunCol, mean = (sun[0] + sun[1] + sun[2]) / 3;
    this.snow = SNOW.map((v, i) => v * 1.2 * clamp((mean / sun[i]!) ** 0.42, 0.75, 1.5)) as V3;
    this.scenery = new Scenery(this.gl, track, this.mood, sunOf(this.mood));
    this.lamps = track.props.filter((p) => p.kind === 'farol').map((p) => ({ of: p, s: p.s, p: [p.x - Math.cos(p.rot) * 2.2 * p.size, p.y + 7 * p.size, p.z + Math.sin(p.rot) * 2.2 * p.size] as V3, c: [5, 3.2, 1.6] as V3 }));
    this.signs = [];
    if (track.map.limit >= 13 && !track.world) for (let i = 20; i < track.n - 20; i++) {
      const k = track.k[i]!;
      if (Math.abs(k) < 1 / 48 || Math.abs(track.k[i - 6]!) > 1 / 60) continue;
      const d = -Math.sign(k) * (track.map.half + 1.6);
      // El mismo número que dice el copiloto: el de la parte más cerrada.
      let top = 0;
      for (let j = i; j < Math.min(track.n, i + 60) && track.k[j]! * k > 0; j++) top = Math.max(top, Math.abs(track.k[j]!));
      const dir = k > 0 ? -1 : 1, n = gradeOf(top);
      for (const q of [0, 5, 10]) this.post(track, (i + q) * STEP, d, `curva${dir}${n}`, () => bendModel(dir, n));
      i += 24;
    }
    if (!track.world) {
      const side = track.map.half + 1.7, far = track.length - 160;
      for (let k = 1; LINE_ROAD + k * 1000 < far; k++) if (!track.jumps.some((j) => Math.abs(LINE_ROAD + k * 1000 - j.at) < 40 + j.gap)) this.post(track, LINE_ROAD + k * 1000, -side, `km${k}`, () => kmModel(k));
      for (const j of track.jumps) this.warn(track, j.at, j.gap ? 'VACÍO' : 'SALTO');
      for (const [a] of track.fords) this.warn(track, a, 'AGUA');
    }
  }
  /** Clava un letrero al borde de la vía, mirando a quien llega. */
  private post(t: Track, s: number, d: number, key: string, make: () => MeshData): void {
    const p = place(t, s, d);
    this.signs.push({ key, make, m: facing(p.h + Math.PI, [p.x, p.y, p.z]) });
  }
  /** Avisa con tiempo de frenar: 60 metros antes. */
  private warn(t: Track, s: number, text: string): void {
    if (s > 150) this.post(t, s - 60, -(t.map.half + 2), `aviso ${text}`, () => warnModel(text));
  }
  private drop(): void {
    this.scenery?.free();
    this.scenery = null;
    for (const m of [...this.things.values(), ...this.rings.values()]) { this.gl.deleteVertexArray(m.vao); this.gl.deleteBuffer(m.buffer); }
    this.things = new Map();
    this.rings = new Map();
    for (const m of this.logs.values()) { this.gl.deleteVertexArray(m.vao); this.gl.deleteBuffer(m.buffer); }
    this.logs = new Map();
  }
  reset(): void {
    this.home = false;
    this.awards = null;
    this.rescue = null;
    this.crews.clear();
    this.choppers.length = 0;
    this.particles.clear();
    this.marks.clear();
    this.booms = [];
    this.fresh = true;
    this.shake = 0;
    this.hurtFlash = 0;
    this.lost.length = 0;
    this.run.fill(0);
    this.heli.reset();
  }
  /** Lo que queda de temblor, en segundos, y qué tan fuerte fue. */
  private tremor = 0;
  private force = 0;
  /** El cráter del volcán: humo que sube y lava que salta. Con cada temblor sale más. */
  private crater(t: Track, dt: number): void {
    if (t.map.id !== 'rally8' || dt <= 0) return;
    const p = this.particles, x = CONE.x, z = CONE.z, y = gridHeight(t, x, z) + 40, mad = this.tremor > 0 ? 1 + this.force * 2 : 1, near = Math.random;
    if (near() < dt * 2.2 * mad) p.add(KIND.humo, [x + (near() - 0.5) * 90, y, z + (near() - 0.5) * 90], [9 + near() * 8, 34 * mad ** 0.5 + near() * 16, 5], [0.17, 0.155, 0.16], 0.72, 70, 26, { grow: 11, drag: 0.03 });
    if (near() < dt * 13 * mad) p.add(KIND.brillo, [x + (near() - 0.5) * 60, y + 10, z + (near() - 0.5) * 60], [(near() - 0.5) * 34, 38 * mad ** 0.5 + near() * 34, (near() - 0.5) * 34], [6, 1.7, 0.25], 0.9, 7 + near() * 8, 5.5, { fall: 14 });
  }
  kick(k: number): void {
    this.shake = Math.min(1, this.shake + k);
  }

  /** Lo que se ve cuando pasa algo. */
  on(e: RaceEvent, r: Race): void {
    const p = this.particles, me = r.racers[this.tv?.who ?? 0]!.car, near = (x: number, z: number): number => clamp(1 - Math.hypot(x - me.x, z - me.z) / 60, 0, 1);
    const dust = this.mood.dust;
    this.broke = 0;
    if (e.type === 'temblor') { this.tremor = 1.6 + e.force * 1.6; this.force = e.force; return; }
    if (e.type === 'pincha') { p.burst(KIND.astilla, [e.x, e.y + 0.2, e.z], 14, 6, [0.05, 0.05, 0.05], 1, 0.1, 1.4, { fall: 9 }); p.burst(KIND.humo, [e.x, e.y + 0.2, e.z], 10, 3, [0.6, 0.6, 0.6], 0.7, 0.5, 1, { grow: 2 }); this.kick(0.6); return; }
    if (e.type === 'quema') { p.burst(KIND.raya, [e.x, e.y, e.z], 26, 7, [7, 2.4, 0.4], 1, 0.03, 0.7, { fall: 9 }); p.burst(KIND.humo, [e.x, e.y, e.z], 6, 2, [0.2, 0.18, 0.18], 0.6, 0.6, 1.4, { grow: 1.8 }); return; }
    if (e.type === 'choque') {
      const at: V3 = [e.x, e.y + 0.2, e.z], n = Math.min(30, 4 + e.hard * 2);
      if (near(e.x, e.z) > 0) {
        p.burst(KIND.raya, at, n, 5 + e.hard * 0.7, [6, 3.4, 1], 1, 0.02, 0.45, { fall: 12 });
        p.burst(KIND.astilla, at, n * 0.4, 5, [0.2, 0.2, 0.2], 1, 0.07, 0.9, { fall: 14 });
      }
      this.shatter(e.who, r);
      if (e.who === 0) { this.kick(clamp(e.hard / 16, 0.1, 0.8)); if (e.hard > 6) this.hurtFlash = 1; }
    } else if (e.type === 'explota') this.boom([e.x, e.y, e.z], r, 1);
    else if (e.type === 'rompe') {
      const at: V3 = [e.x, e.y + 0.5, e.z], c: V3 = e.kind === 'caja' ? [0.5, 0.3, 0.14] : e.kind === 'cono' ? [0.8, 0.12, 0.02] : [0.05, 0.05, 0.05];
      p.burst(KIND.astilla, at, 14, 7, c, 1, 0.16, 1.1, { fall: 13, push: [me.vx * 0.5, 2, me.vz * 0.5] });
      p.burst(KIND.humo, at, 4, 2, dust, 0.5, 0.6, 0.8, { grow: 1.5, drag: 2 });
      if (e.kind === 'barril') { this.booms.push({ p: at, t: 0.35 }); p.burst(KIND.brillo, at, 10, 5, [5, 1.6, 0.3], 1, 0.7, 0.35, { grow: 2 }); }
      if (e.who === 0) this.kick(0.12);
    } else if (e.type === 'parte') {
      const at: V3 = [e.x, e.y + 0.6, e.z], v = r.racers[e.who]!.car, c: V3 = e.what === 'madera' ? [0.42, 0.27, 0.14] : e.what === 'metal' ? [0.35, 0.36, 0.38] : [0.2, 0.36, 0.12];
      if (near(e.x, e.z) > 0) {
        p.burst(KIND.astilla, at, 26, 8, c, 1, 0.13, 1.4, { fall: 13, push: [v.vx * 0.6, 3, v.vz * 0.6] });
        p.burst(KIND.humo, at, 6, 3, dust, 0.6, 0.7, 1, { grow: 1.8, drag: 2 });
        if (e.what === 'metal') p.burst(KIND.raya, at, 24, 11, [7, 3.8, 1.2], 1, 0.022, 0.6, { fall: 11 });
        if (e.what !== 'metal') p.burst(KIND.astilla, [e.x, e.y + 4 * e.size, e.z], 18, 4, this.mood.leaf, 1, 0.12, 2, { fall: 5 });
      }
      if (e.who === 0) this.kick(0.35);
    } else if (e.type === 'peligro') {
      const n = e.noise, at: V3 = [n.x, n.y, n.z], k = near(n.x, n.z);
      if (n.what === 'cae' && n.kind === 'meteoro') this.boom(at, r, 1);
      else if (n.what === 'pisa' || n.what === 'cae') { p.burst(KIND.humo, at, 22, 9, dust, 0.8, 1.2, 1.5, { grow: 2.5, drag: 2.4, up: 0.35 }); p.burst(KIND.astilla, at, 14, 8, dust, 1, 0.16, 1.2, { fall: 13 }); this.kick(k * 0.5); }
      else if (n.what === 'sale' && n.kind === 'geiser') this.kick(k * 0.15);
    } else if (e.type === 'recoge') p.burst(KIND.brillo, [me.x, me.y + 0.6, me.z], 16, 5, e.kind === 'nitro' ? BLUE : [0.4, 5, 1.6], 0.9, 0.16, 0.5, { push: [me.vx, 1, me.vz], drag: 1 });
    else if (e.type === 'salto' && e.time > 0.8) this.kick(clamp(e.time * 0.18, 0, 0.4));
    else if (e.type === 'moja') p.burst(KIND.astilla, [me.x, me.y + 0.5, me.z], 30, 8, [0.7, 0.85, 0.9], 0.8, 0.1, 0.8, { fall: 12, push: [me.vx * 0.6, 3, me.vz * 0.6] });
    else if (e.type === 'vuelve' && e.who === 0) { this.fresh = true; this.down.clear(); }
  }
  private boom(at: V3, r: Race, k: number): void {
    const p = this.particles, me = r.racers[this.tv?.who ?? 0]!.car, d = Math.hypot(at[0] - me.x, at[2] - me.z);
    this.booms.push({ p: [at[0], at[1] + 1, at[2]], t: 0.7 });
    p.burst(KIND.brillo, at, 26, 9 * k, [7, 2.6, 0.5], 0.9, 1.3, 0.55, { grow: 3, drag: 3 });
    p.burst(KIND.raya, at, 34, 20 * k, [7, 3.6, 0.9], 1, 0.035, 0.9, { fall: 11 });
    p.burst(KIND.humo, [at[0], at[1] + 0.8, at[2]], 20, 6, [0.05, 0.045, 0.045], 0.95, 1.6, 2.2, { grow: 2.4, drag: 2, push: [0, 2.5, 0] });
    p.burst(KIND.astilla, at, 22, 12, [0.09, 0.08, 0.08], 1, 0.2, 1.7, { fall: 13 });
    this.kick(clamp(1.1 - d / 45, 0, 0.9));
  }

  private carThings(out: Thing[], id: string, m: Mat, o: { open?: boolean; paint: number; dirt?: number; brake?: number; front?: number; hurt?: number; wheels?: Car['wheels']; steer?: number; dents?: Float32Array; spec?: CarSpec; lift?: number; work?: number; /** Lo que dice la placa: sin nombre, no lleva. */ tag?: { name: string; land: string } }): void {
    const rig = this.rig(id, o.spec), sp = rig.spec, [paint, paint2] = PAINTS[o.paint % PAINTS.length]!;
    out.push({ mesh: o.open ? this.inside(id, o.spec).body : rig.body, m, paint, paint2, brake: o.brake ?? 0.5, front: o.front, indoor: o.open, hurt: o.hurt ?? 0, skin: rig.skin, floor: -rideHeight(sp), dirt: o.dirt ?? 0, dents: o.dents, cracks: o.dents && !o.open ? this.broken(id, o.dents) : undefined });
    if (o.tag) { const { name, land } = o.tag; out.push({ mesh: this.keep(`placa ${id} ${name} ${land}`, () => platesModel(id, rig.model.body, name, land)), m, dents: o.dents, dirt: (o.dirt ?? 0) * 0.6, floor: -rideHeight(sp), shadow: false }); }
    // La carrocería se armó con las medidas de fábrica; las ruedas cuelgan según la suspensión que lleve puesta.
    const on = o.spec ?? sp, set = on.set, sag = 9.81 / ((on.stiff * 2 * Math.PI) ** 2 * 0.62);
    rig.model.hubs.forEach(([x, z], n) => {
      const axle = n < 2 ? 0 : 1, sink = sag / (set?.k[axle] ?? 1), y0 = on.wheel - sink - rideHeight(on) - (set?.h[axle] ?? 0), w = o.wheels?.[n], blur = smearOf(w?.spin ?? 0), local = mul(n < 2 ? spinY(o.steer ?? 0) : mat(), spinX((w?.angle ?? 0) * SLUR[blur]));
      // Cada llanta tiene su cuarto de la reparación: sale, da vueltas y vuelve a su lugar.
      const turn = clamp((o.work ?? 0) * 4.4 - [0, 1, 3, 2][n]! - 0.2, 0, 1), off = Math.sin(turn * Math.PI);
      local[12] = x + Math.sign(x) * off * 0.85; local[13] = y0 + clamp(w ? w.comp : sink, 0, on.travel + 0.05) * (1 - (o.lift ?? 0)) - off * 0.12; local[14] = z;
      // Pinchada: queda sobre el rin.
      if (w?.flat && !turn) { for (let i = 0; i < 11; i++) local[i]! *= 0.88; local[13]! -= on.wheel * 0.12; }
      out.push({ mesh: rig.wheels[blur], m: mul(m, local), paint, paint2, skin: rig.skin, wheel: true, floor: -sp.wheel * 0.7, dirt: (o.dirt ?? 0) * 0.8 });
    });
  }
  /** Hacia dónde se ven las delanteras. La física las dobla en un instante; una llanta pesa y llega un pelo después. */
  private readonly turns: number[] = [];
  private turned(n: number, steer: number, dt: number): number {
    const was = this.fresh ? steer : this.turns[n] ?? steer;
    return (this.turns[n] = was + (steer - was) * (1 - Math.exp(-dt * 13)));
  }
  /** Los vidrios rotos de un carro, según sus abolladuras. */
  private broken(id: string, dents: Float32Array): Float32Array | undefined {
    if (!dents.some((v, i) => i % 4 === 3 && v > 0.07)) return undefined;
    const out = new Float32Array(CRACKS * 4), spec = carById(id);
    return cracks(DESIGNS[spec.id]?.cabin, -rideHeight(spec), dents, out) > 0 ? out : undefined;
  }
  /** Las grietas del parabrisas propio corren: saltan de golpe y luego siguen avanzando un rato. */
  private readonly run = new Float32Array(CRACKS * 4);
  private readonly want = new Float32Array(CRACKS * 4);
  /** Un dibujo de ensayo, detrás de la carga: la cabina con el vidrio roto, para que la tarjeta arme ya esos programas. Si no, el juego se congela al sentarse y en el primer golpe. */
  warm = false;
  private split(id: string, dents: Float32Array, m: Mat, dt: number): Shot['screen'] {
    const spec = carById(id), cab = DESIGNS[spec.id]?.cabin, drop = -rideHeight(spec), { run, want } = this;
    if (!cab || cracks(cab, drop, dents, want, 0) <= 0) { run.fill(0); return undefined; }
    for (let k = 0; k < run.length; k += 4) {
      // Si en este puesto hay otra grieta, se busca dónde estaba para que no vuelva a crecer.
      let was = 0;
      for (let j = 0; j < run.length; j += 4) if (Math.hypot(run[j]! - want[k]!, run[j + 1]! - want[k + 1]!) < 0.05) was = Math.max(was, run[j + 3]!);
      const s = want[k + 3]!;
      this.grow[k / 4] = Math.min(s, dt > 0 ? Math.max(was, s * 0.55) + dt * (0.25 + (s - was) * 1.6) : was || s);
    }
    run.set(want);
    for (let k = 0; k < CRACKS; k++) run[k * 4 + 3] = this.grow[k]!;
    return { m, pane: new Float32Array(windshield(cab, drop).flat()), cracks: run };
  }
  private readonly grow = new Float32Array(CRACKS);
  /** Vidrio que llevaba roto cada carro, y cuánto se acaba de romper (lo oye el sonido). */
  private readonly lost: number[] = [];
  broke = 0;
  private shatter(n: number, r: Race): void {
    const a = r.racers[n]!, c = a.car, had = this.lost[n] ?? 0, list = this.broken(c.spec.id, a.dents), now = list ? [3, 7, 11, 15].reduce((q, k) => q + list[k]!, 0) : 0;
    this.lost[n] = now;
    this.broke = now - had > 0.08 ? Math.min(1, now - had) : 0;
    if (!this.broke || !list) return;
    axes(c, M);
    const [x, y, z] = list as unknown as V3, p = this.particles, at: V3 = [c.x + M[0]! * x + M[3]! * y + M[6]! * z, c.y + M[1]! * x + M[4]! * y + M[7]! * z, c.z + M[2]! * x + M[5]! * y + M[8]! * z], push: V3 = [c.vx * 0.7, 1.4, c.vz * 0.7];
    const s = this.mood.mid, glow: V3 = [s[0] * 0.7 + 0.12, s[1] * 0.75 + 0.13, s[2] * 0.75 + 0.13];
    p.burst(KIND.astilla, at, 8 + this.broke * 26, 3.5, glow, 0.9, 0.035, 1.1, { fall: 11, push });
    p.burst(KIND.humo, at, 3, 1.2, glow, 0.25, 0.25, 0.45, { grow: 1.6, push });
  }
  static pose(c: Car, ahead: number): Mat {
    axes(c, M);
    return frame([M[0]!, M[1]!, M[2]!], [M[3]!, M[4]!, M[5]!], [M[6]!, M[7]!, M[8]!], [c.x + c.vx * ahead, c.y + c.vy * ahead, c.z + c.vz * ahead]);
  }

  /** Arma el cuadro de una carrera. `dt` en cero = pausa. */
  shot(r: Race, dt: number, time: number, extra: { ghost?: Ghost | null; at?: number } = {}): Shot {
    this.load(r.track);
    const tv = this.tv, things: Thing[] = [], lights: Light[] = [], me = r.racers[tv?.who ?? 0]!, c = me.car, t = r.track, mood = r.tale ? stormy(this.mood, storm(r.tale, r.time), r.tale.sky.rain) : this.mood, w = t.world, shop = this.inShop(r), cab = this.warm || (!tv && this.view === 'cabina' && (r.time >= -0.7 || this.seated) && !me.finish && !shop && !this.home);
    this.crater(t, dt);
    this.pouring = mood.rain === 'lluvia' ? mood.pour ?? POUR : 0;
    // El temblor sacude la cámara mientras dura, y se va apagando.
    if (this.tremor > 0 && dt > 0) { this.tremor -= dt; this.shake = Math.max(this.shake, this.force * 0.75 * Math.min(1, this.tremor)); }
    const mid = (this.mid = tv ? { x: tv.look[0], z: tv.look[2] } : { x: c.x, z: c.z });
    /** Qué tan lejos queda algo: por la vía o, en campo abierto, en línea recta. */
    const away = (o: { s: number; x: number; z: number }): number => (w ? Math.hypot(o.x - mid.x, o.z - mid.z) : Math.abs(o.s - c.s));
    this.dusk = this.fresh ? (mood.head ? 1 : 0) : clamp(this.dusk + (mood.head ? dt : -dt) * 0.8, 0, 1);
    const seen: { a: Racer; n: number; m: Mat; far: number }[] = [];
    const jobs: { n: number; k: Recovery }[] = [];
    this.choppers.length = 0;
    r.racers.forEach((a, n) => {
      // Al amigo que quedó fuera se lo están llevando, o ya se lo llevaron.
      const job = a.haul ? this.fetching(r, n) : null, car = job?.car ?? a.car;
      if (a.haul && !job) { if (n < MAX_CREW) this.marks.blob(n, [0, -999, 0], [0, 0, 0], [0, 0, 0], 0); return; }
      const far = Math.hypot(car.x - mid.x, car.z - mid.z);
      if (job) { this.choppers.push(job.scene.heli.p); if (far < (w ? 900 : 330)) jobs.push({ n, k: job }); }
      if (w && (n || tv) && dt > 0 && far > 60 && far < 1500) this.plume(a, dt);
      if (far > (w ? 900 : 330)) return;
      // Destruido: queda el casco negro hasta volver. Recién vuelto: parpadea.
      if (a.ghost > 0 && Math.floor(a.ghost * 12) % 2 === 0 && !(cab && !n)) return;
      const m = Stage.pose(car, job ? 0 : r.rest);
      // En el taller: el gato lo levanta, las llantas salen y vuelven una por una, y la lata se va enderezando.
      const lift = a.fix * a.fix * (3 - 2 * a.fix), work = n ? 0 : a.sos ? a.aid / AID.secs : (r.trek?.stop ?? 0) / REPAIR;
      if (!a.out) seen.push({ a, n, m, far });
      if (lift > 0) { m[13]! += lift * (0.5 + a.car.spec.wheel * 0.6); if (dt > 0) this.workshop(a, m, n ? (time * 0.1 + n * 0.3) % 1 : work, dt, lights); }
      if (cab && !n) this.cabin(things, a.car, m, a.paint, dt);
      this.carThings(things, a.car.spec.id, m, { spec: a.car.spec, tag: far < 45 ? a : undefined, open: cab && !n, paint: a.paint, dents: work > 0 ? a.dents.map((v, i) => (i % 4 === 3 ? v * (1 - work) : v)) : a.dents, wheels: car.wheels, lift, work: lift > 0.5 ? work : 0, steer: this.turned(n, car.steer, dt), dirt: clamp(0.12 + (a.car.s / r.finishS) * 0.75, 0, 0.85) * (mood.wet > 0.9 ? 0.45 : 1), brake: a.out || a.sos ? 0.02 : a.input.brake > 0.1 || a.input.hand ? 1.6 + this.dusk * 0.6 : 0.3 + this.dusk * 0.35, front: a.out || a.sos ? 0.03 : 0.5 + this.dusk * 0.9, hurt: a.out ? 1 : (1 - a.health / 100) * 0.9 * (1 - work) });
      if (dt > 0 && far < 110 && !job?.towed) this.trails(a, n, dt, far, lights);
      if (n < MAX_CREW) this.shadow(n, car, t);
    });
    // El camión de asistencia: llega cerrado y abre el toldo al parar.
    const tow = towAt(r);
    if (tow) things.push({ mesh: this.keep(`asistencia${tow.parked}`, () => truck(0, tow.parked)), m: facing(tow.h, [tow.x, gridHeight(t, tow.x, tow.z), tow.z]) });
    this.scenery!.sync(r.broken);
    for (const f of r.fallen) if (away(f.prop) < 160) things.push({ mesh: this.felled(f.prop.kind), m: lying(f) });
    for (let n = r.racers.length; n < MAX_CREW; n++) this.marks.blob(n, [0, -999, 0], [0, 0, 0], [0, 0, 0], 0);
    if (extra.ghost && extra.at !== undefined) this.ghost(things, extra.ghost, extra.at);
    this.hazards(r, dt, time, things, lights);
    const c0 = c.s;
    for (const p of r.pickups) {
      const far = away(p);
      if (p.off > 0 || far > 170) continue;
      things.push({ mesh: this.thing(p.kind), m: facing(time * 2.4, [p.x, p.y + 1 + Math.sin(time * 3 + p.s) * 0.12, p.z], 1.15) });
      if (far < 60) lights.push({ p: [p.x, p.y + 1.2, p.z], c: p.kind === 'nitro' ? [0.4, 1.4, 5] : [0.3, 4, 1.4], reach: 7 });
    }
    for (const j of r.junk) {
      if (j.broken || j.s < c0 - 40) continue;
      if (j.s > c0 + 130) break;
      things.push({ mesh: this.thing(j.kind === 'barril' ? 'barril' : j.kind), m: facing(j.rot, [j.x, j.y + (j.kind === 'barril' ? 0.46 : 0), j.z]) });
    }
    if (w) { this.hitos(r, dt, things); this.camp(r, time, things, lights); if (r.arrival) this.village(r, time, things); this.crew(r, things); }
    if (this.rescue) this.pickup(r, 0, this.rescue, dt, time, things);
    for (const { n, k } of jobs) { this.pickup(r, n, k.scene, dt, time, things); this.helicopter(time, things, { ...k.scene.heli, roll: 0 }, true); }
    if (tv?.cam !== 'helicoptero') this.helicopter(time, things);
    for (const s of w ? [] : [LINE_ROAD, r.finishS]) if (Math.abs(s - c0) < 420) { const p = place(t, s, 0); const text = s === r.finishS ? 'META' : 'SALIDA'; things.push({ mesh: this.keep(`portico ${text}`, () => gateModel(t.map.half, text)), m: facing(p.h, [p.x, p.y, p.z]) }); }
    for (const { key, make, m } of this.signs) if (Math.abs(m[12]! - c.x) + Math.abs(m[14]! - c.z) < 200) things.push({ mesh: this.keep(key, make), m });
    if (r.chaser?.on && c0 - r.chaser.s < 200) this.chaser(r, dt, things, lights);
    for (const l of this.lamps) if (!r.broken.has(l.of) && Math.abs(l.s - c0) < 90) lights.push({ p: l.p, c: l.c, reach: 17 });
    for (let i = this.booms.length - 1; i >= 0; i--) { const b = this.booms[i]!; b.t -= dt; if (b.t <= 0) this.booms.splice(i, 1); else lights.push({ p: b.p, c: [40 * b.t, 16 * b.t, 4 * b.t], reach: 26 }); }
    this.particles.step(dt);
    // Las gotas que revientan en el suelo, por donde se va pasando.
    if (w && mood.rain === 'lluvia') for (let n = dt * 900 * (mood.pour ?? POUR); n > Math.random(); n--) {
      const a = Math.random() * 6.283, far = 3 + Math.random() * 15, x = mid.x + c.vx * 0.3 + Math.sin(a) * far, z = mid.z + c.vz * 0.3 + Math.cos(a) * far;
      this.particles.add(KIND.humo, [x, worldY(w, x, z) + 0.05, z], [0, 0.7, 0], [1, 1.05, 1.1], 0.55, 0.02, 0.16, { grow: 0.4, fall: 6 });
    }
    this.camera(r, dt, time);

    axes(c, M);
    // De noche, una luz suave detrás de la cámara para que el carro propio se lea siempre.
    if (mood.head) lights.push({ p: [c.x - M[6]! * 4.5, c.y + 3.6, c.z - M[8]! * 4.5], c: [2.6, 2.7, 3.1], reach: 13, bare: true });
    const k = tv ? 0 : this.shake * this.shake * (this.calm ? 0.35 : 1), g = tv || me.finish || shop || this.home || r.time < -0.7 && !this.seated ? 0 : this.gaze, yaw = this.yaw + g + shaky(time, 1) * k * 0.05, cos = Math.cos(yaw), sin = Math.sin(yaw), hood = cab || (!tv && this.view === 'capo' && r.time >= -0.7 && !me.finish && !shop && !this.home), F = cab ? this.head.f : ([M[6], M[7], M[8]] as V3), U = cab ? this.head.u : ([M[3], M[4], M[5]] as V3);
    // Hacia dónde se mira sin despegarse del carro: el frente girado alrededor de su techo.
    const cg = Math.cos(g), sg = Math.sin(g), side: V3 = [U[1] * F[2] - U[2] * F[1], U[2] * F[0] - U[0] * F[2], U[0] * F[1] - U[1] * F[0]], see: V3 = [F[0] * cg + side[0] * sg, F[1] * cg + side[1] * sg, F[2] * cg + side[2] * sg];
    const jolt = cab ? 0.12 : 1, eye: V3 = [this.eye[0] + shaky(time, 2) * k * 0.5 * jolt, this.eye[1] + shaky(time, 3) * k * 0.4 * jolt, this.eye[2] + shaky(time, 4) * k * 0.5 * jolt];
    const dip = cab ? DIP * 10 : 0, to: V3 = hood ? [eye[0] + see[0] * 10 - U[0] * dip, eye[1] + see[1] * 10 - U[1] * dip, eye[2] + see[2] * 10 - U[2] * dip] : [eye[0] + sin * 10, eye[1] + this.lookY * 10, eye[2] + cos * 10];
    // Retrovisor: el cristal, la escena de atrás y la cabeza que va hacia él.
    let rear: Shot['rear'], screen: Shot['screen'], pane: Shot['pane'], fov = this.fov;
    if (cab) {
      const { glass: q, rear: seen, wipe } = this.inside(c.spec.id, c.spec).at, turn = (a: V3): V3 => [M[0]! * a[0] + M[3]! * a[1] + M[6]! * a[2], M[1]! * a[0] + M[4]! * a[1] + M[7]! * a[2], M[2]! * a[0] + M[5]! * a[1] + M[8]! * a[2]];
      const o = turn(q.p), n = turn(q.n), p: V3 = [c.x + c.vx * r.rest + o[0], c.y + c.vy * r.rest + o[1], c.z + c.vz * r.rest + o[2]], e = this.peer * this.peer * (3 - 2 * this.peer), d = Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) || 1;
      const w0 = turn(seen), from: V3 = [p[0] - o[0] + w0[0], p[1] - o[1] + w0[1], p[2] - o[2] + w0[2]];
      rear = { eye: from, to: [from[0] - M[6]! * 10 - M[3]! * 0.5, from[1] - M[7]! * 10 - M[4]! * 0.5, from[2] - M[8]! * 10 - M[5]! * 0.5], up: [M[3]!, M[4]!, M[5]!], glass: frame(turn(q.u), turn(q.v), n, p), size: GLASS, live: e > 0 };
      const hull = DESIGNS[c.spec.id]?.cabin;
      screen = this.split(c.spec.id, me.dents, Stage.pose(c, r.rest), dt) ?? (this.warm && hull ? { m: Stage.pose(c, r.rest), pane: new Float32Array(windshield(hull, -rideHeight(c.spec)).flat()), cracks: new Float32Array(CRACKS * 4) } : undefined);
      if (wipe && hull) pane = { m: Stage.pose(c, r.rest), pane: new Float32Array(windshield(hull, -rideHeight(c.spec)).flat()), wipe, grime: 0.75 };
      if (screen) rear.broken = clamp((screen.cracks[3]! + screen.cracks[7]! - 0.75) * 2, 0, 1);
      for (let i = 0; i < 3; i++) to[i] = eye[i]! + lerp((to[i]! - eye[i]!) / 10, (p[i]! - eye[i]!) / d, e) * 10;
      fov = lerp(fov, 2 * Math.atan((GLASS[0] / 0.6) * 0.5625 / d), e);
    }
    const heads = this.shine(seen, eye, mood, cab, tv?.who ?? 0, lights);
    if (this.look) { to[0] = this.look[0]; to[1] = this.look[1]; to[2] = this.look[2]; }
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.4);
    const roll = shaky(time, 5) * k * 0.05 + (hood || tv ? 0 : clamp(c.drift, -0.6, 0.6) * 0.06);
    const up: V3 = hood ? U : [Math.cos(yaw) * roll, 1, -Math.sin(yaw) * roll];
    return {
      eye, to, up, fov, rear, screen, pane, near: cab || tv?.cam === 'abordo' ? 0.15 : undefined, inside: cab ? 2.4 : 0, focus: tv ? [...tv.look] : [c.x + see[0] * 18, c.y, c.z + see[2] * 18], vel: tv && !['dron', 'lado', 'abordo'].includes(tv.cam) ? [0, 0, 0] : [c.vx, c.vy, c.vz], time, things, lights, heads,
      mirrorY: c.y - rideHeight(c.spec), speed: tv ? 0 : (clamp((c.speed - 24) / 40, 0, 1) + c.boost * 0.5) * (cab ? 0.25 : 1), hurt: tv || this.home ? 0 : Math.max(this.hurtFlash * 0.7, me.health < 30 && me.down <= 0 ? 0.35 + 0.2 * Math.sin(time * 7) : 0), mood, scenery: this.scenery, marks: this.marks, strips: mood.head ? 0.7 : 0,
    };
  }
  /** Qué tan de noche va la luz de los carros: sube y baja despacio cuando entra una tormenta. */
  private dusk = 0;
  /** Faros, luces de atrás y haces. Devuelve los que alumbran la vía; los resplandores quedan en las partículas. */
  private shine(seen: { a: Racer; n: number; m: Mat; far: number }[], eye: V3, mood: Mood, cab: boolean, who: number, lights: Light[]): Shot['heads'] {
    const heads: Shot['heads'] = [], out = (this.particles.shine = [] as Particles['shine']), night = this.dusk, air = airOf(mood.rain, mood.mist[0]) * night;
    seen.sort((p, q) => (p.n === who ? -1 : q.n === who ? 1 : p.far - q.far));
    for (const [i, { a, n, m, far }] of seen.entries()) {
      const F: V3 = [m[8]!, m[9]!, m[10]!], at = (p: V3): V3 => [0, 1, 2].map((k) => m[k]! * p[0] + m[4 + k]! * p[1] + m[8 + k]! * p[2] + m[12 + k]!) as V3;
      const live = this.rig(a.car.spec.id, a.car.spec).model.lamps.filter((l) => !burnt(l, a.dents)), front = live.filter((l) => !l.rear), own = n === who, all = this.rig(a.car.spec.id, a.car.spec).model.lamps.filter((l) => !l.rear).length;
      // El propio va siempre de primero; con todos los faros rotos, alumbra cero.
      if (own && !front.length) heads.push({ p: [0, 0, 0], d: F, k: 0 });
      if (front.length && heads.length < HEADS && far < 110) {
        const p = front.reduce((s, l): V3 => [s[0] + l.p[0] / front.length, s[1] + l.p[1] / front.length, Math.max(s[2], l.p[2])], [0, 0, 0] as V3), d: V3 = [F[0], F[1] - 0.075, F[2]], l = Math.hypot(...d);
        heads.push({ p: at([p[0], Math.min(p[1], 0.45), p[2] + 0.12]), d: [d[0] / l, d[1] / l, d[2] / l], k: (own ? 5 : 2) * (0.1 + 0.9 * night) * Math.sqrt(front.length / all) });
      }
      const stop = a.input.brake > 0.1 || a.input.hand, dust = i < 7 && !own && far < 160 ? haze(this.particles.list, eye, at([0, 0.2, 0])) : 0;
      // Un carro con seis faroles no encandila el triple que uno con dos.
      const crowd = Math.min(1, Math.sqrt(2 / Math.max(1, front.length)));
      if (stop && night > 0.3 && far < 40) lights.push({ p: at([0, 0.25, -a.car.spec.size[2] / 2 - 0.5]), c: [1.3 * night, 0.08, 0.04], reach: 6 });
      for (const [k, l] of live.entries()) {
        if ((cab && own) || (far > 90 && k % 2)) continue;
        const p = at(l.p), e: V3 = [eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]], d = Math.hypot(...e) || 1, face = ((e[0] * F[0] + e[1] * F[1] + e[2] * F[2]) / d) * (l.rear ? -1 : 1);
        if (face < 0.04 || d > 420) continue;
        const near: V3 = [p[0] + (e[0] / d) * 0.22, p[1] + (e[1] / d) * 0.22, p[2] + (e[2] / d) * 0.22], beam = face ** 5, on = (l.rear ? 1 : crowd) * (l.rear ? (stop ? 0.5 + 0.5 * night : 0.06 + 0.3 * night) : (0.12 + 0.88 * night) * (0.2 + 0.8 * beam));
        const c: V3 = l.rear ? [5, 0.22, 0.1] : l.c[2] < 0.5 ? [5, 3.1, 0.9] : [5, 4.5, 3.6], grow = l.rear ? (stop ? 3.4 : 2.2) : 2 + 5 * beam * (0.35 + 0.65 * night);
        out.push(flare(KIND.faro, near, [0, 0, 0], c, on * Math.min(1, face * 4) * (1 - 0.65 * dust), Math.min(l.r, 0.13) * grow + d * 0.0035 * (0.4 + beam)));
        // Entre el polvo el faro pierde el centro y gana un halo grande, del color del polvo.
        if (dust > 0.08) { const t = mood.dust; out.push(flare(KIND.faro, near, [0, 0, 0], [c[0] * (0.35 + t[0]), c[1] * (0.35 + t[1]), c[2] * (0.35 + t[2])], on * dust * (l.rear ? 0.4 : 0.3) * Math.min(1, face * 3), 0.5 + dust * (l.rear ? 1 : 2.2) + d * 0.012)); }
      }
      // Los dos haces de afuera se dibujan en el aire: con lluvia, nieve o ceniza se ven más.
      if (air > 0.02 && far < 90 && front.length) for (const s of [1, -1]) {
        const l = front.reduce((q, w) => (w.p[0] * s > q.p[0] * s ? w : q));
        if (l.p[0] * s < 0.1) continue;
        const len = own ? 15 : 11;
        out.push(flare(KIND.haz, at(l.p), [F[0] * len + m[0]! * s * 0.5, F[1] * len - 0.5, F[2] * len + m[2]! * s * 0.5], l.c[2] < 0.5 ? [1, 0.78, 0.4] : [1, 0.93, 0.8], air * (own ? 0.8 : 1.15), 1.5));
      }
    }
    return heads;
  }
  private look: V3 | null = null;

  /** Las torres de los hitos se ven de lejos; la que sigue suelta humo rojo, como una bengala. */
  private hitos(r: Race, dt: number, out: Thing[]): void {
    r.track.world!.hitos.forEach((h, n) => {
      out.push({ mesh: this.thing('hito'), m: facing(n * 1.3, [h.x, h.y, h.z]), shadow: Math.abs(h.x - this.mid.x) < 200 });
      const me = this.mid, far = Math.hypot(h.x - me.x, h.z - me.z), base = facing(0, [h.x, h.y, h.z]);
      // Una cara de la placa mira hacia donde viene el camino.
      const from = r.track.world!.hitos[n - 1] ?? r.camp[0];
      if (far < 700) out.push({ mesh: this.keep(`placa ${n} ${h.name}`, () => hitoModel(n + 1, h.name)), m: facing(from ? Math.atan2(from.x - h.x, from.z - h.z) : 0, [h.x, h.y, h.z]), shadow: false });
      if (far < 900 && n === r.trek!.next) out.push({ mesh: this.ring(r.track, n, 'hito'), m: base, shadow: false });
      if (far < 900 && n < r.trek!.next && r.trek!.needs) out.push({ mesh: this.ring(r.track, n, 'taller'), m: base, shadow: false });
      if (n !== r.trek!.next || dt <= 0) return;
      if (Math.random() < dt * 9) this.particles.add(KIND.humo, [h.x + (Math.random() - 0.5) * 2, h.y + 27, h.z], [-1.6 + Math.random(), 11 + Math.random() * 3, -1 + Math.random()], [1.5, 0.12, 0.1], 0.85, 2.2, 15, { grow: 1.1 });
    });
  }
  private inShop(r: Race): boolean { return r.racers[0]!.fix > 0.25 && (r.trek?.stop ?? 0) > 0.3; }
  /** Chispas y soldadura mientras lo reparan. */
  private workshop(a: Racer, m: Mat, work: number, dt: number, lights: Light[]): void {
    const [w, , l] = a.car.spec.size, p = this.particles, n = Math.min(3, Math.floor(work * 4.4)), sx = [1, -1, -1, 1][n]!, sz = [1, 1, -1, -1][n]!, x = (sx * w) / 2, z = sz * l * 0.32;
    const at: V3 = [m[0]! * x + m[8]! * z + m[12]!, m[13]! - 0.1, m[2]! * x + m[10]! * z + m[14]!], out = (k: number): V3 => [m[0]! * sx * k, 1.5, m[2]! * sx * k], on = Math.sin(this.clock * 9) + Math.sin(this.clock * 23.7) > 0.1;
    this.clock += dt;
    if (!on) return;
    lights.push({ p: [at[0] + m[0]! * sx * 0.5, at[1] + 0.3, at[2] + m[2]! * sx * 0.5], c: [5 + Math.random() * 7, 8 + Math.random() * 7, 14 + Math.random() * 8], reach: 9 });
    if (Math.random() < dt * 40) p.burst(KIND.raya, at, 5, 4.5, [8, 5.2, 2], 1, 0.018, 0.5, { fall: 12, push: out(3) });
    if (Math.random() < dt * 5) p.add(KIND.humo, at, [0, 0.8, 0], [0.5, 0.5, 0.52], 0.25, 0.3, 1.2, { grow: 1.4 });
  }
  private clock = 0;
  /** Polvareda de un rival a lo lejos: así se sabe por dónde anda cada uno. */
  private plume(a: Racer, dt: number): void {
    const c = a.car;
    if (Math.abs(c.speed) < 7 || a.down > 0 || Math.random() > dt * 7) return;
    this.particles.add(KIND.humo, [c.x, c.y + 0.6, c.z], [c.vx * 0.12, 1.4 + Math.random(), c.vz * 0.12], (this.mood.hot ? undefined : DUSTS[c.wheels[2]?.surface ?? '']) ?? this.mood.dust, 0.6, 1.6, 4.5, { grow: 2.1, drag: 0.5 });
  }

  private snow: V3 = SNOW;
  private shadow(n: number, c: Car, t: Track): void {
    const g = t.world ? { y: gridHeight(t, c.x, c.z) } : place(t, clamp(c.s, 0, t.length), c.d), high = c.y - rideHeight(c.spec) - g.y;
    axes(c, M);
    const l = Math.hypot(M[0]!, M[2]!) || 1, f = Math.hypot(M[6]!, M[8]!) || 1, w = c.spec.size[0] * 0.62, z = c.spec.size[2] * 0.58;
    // En campo abierto la mancha se acuesta sobre la ladera.
    const lean = (x: number, zz: number): number => (t.world ? (gridHeight(t, c.x + x, c.z + zz) - gridHeight(t, c.x - x, c.z - zz)) / 2 : 0), lx = (M[0]! / l) * w, lz = (M[2]! / l) * w, fx = (M[6]! / f) * z, fz = (M[8]! / f) * z;
    this.marks.blob(n, [c.x, g.y + 0.03, c.z], [lx, lean(lx, lz), lz], [fx, lean(fx, fz), fz], t.hole[c.i] ? 0 : 0.72 * clamp(1 - high / 5, 0, 1));
  }

  /** Lo que un carro va dejando: polvo, agua, humo de llanta, chispas, fuego. */
  private trails(a: Racer, n: number, dt: number, far: number, lights: Light[]): void {
    const p = this.particles, c = a.car, mood = this.mood, less = n ? (far < 45 ? 0.6 : 0.25) : 1, chance = (rate: number): boolean => Math.random() < rate * dt * less;
    axes(c, M);
    const f: V3 = [M[6]!, M[7]!, M[8]!], v = Math.abs(c.speed);
    c.wheels.forEach((w, i) => {
      const id = `${n}:${i}`;
      if (!w.on || a.down > 0 || (a.out && v < 1)) { this.marks.trail(id, 0, 0, 0, 0, 0); return; }
      const loose = LOOSE.has(w.surface), wet = w.surface === 'agua' || (this.scenery!.track.ford[c.i] ?? 0) > 0, hard = clamp(w.slip - 0.7, 0, 2), world = this.scenery!.track.world, ice = !!world && (w.surface === 'nieve' || w.surface === 'hielo' || ((w.surface === 'grava' || w.surface === 'roca') && snowy(world, c.x, c.z))), dust = ice ? this.snow : (world && !mood.hot && DUSTS[w.surface]) || mood.dust;
      if (far < 60) this.marks.trail(id, w.x, w.y + 0.012, w.z, 0.11 + c.spec.wheel * 0.12, wet ? 0 : loose ? 0.35 + hard * 0.25 : hard > 0.35 ? clamp(hard * 0.5, 0, 0.85) : 0);
      if (v < 2 && hard < 0.4) return;
      const at: V3 = [w.x, w.y + 0.08, w.z];
      if (wet) {
        if (chance(26 + v)) p.add(KIND.humo, at, [c.vx * 0.35 + (Math.random() - 0.5) * 3, 2.4 + Math.random() * 2.4, c.vz * 0.35 + (Math.random() - 0.5) * 3], [0.75, 0.85, 0.88], 0.42, 0.35, 0.65, { grow: 1.4, fall: 7 });
        if (chance(30)) p.add(KIND.astilla, at, [c.vx * 0.5 + (Math.random() - 0.5) * 5, 3 + Math.random() * 4, c.vz * 0.5 + (Math.random() - 0.5) * 5], [0.6, 0.75, 0.8], 0.7, 0.05, 0.7, { fall: 13 });
      } else if (loose) {
        const back = i > 1 ? 1 : 0.45, mud = w.surface === 'barro', snow = dust === this.snow;
        if (chance((v * (mud ? 0.35 : 0.8) + hard * 24) * back)) p.add(KIND.humo, at, [c.vx * 0.22 + (Math.random() - 0.5) * 2, 0.5 + Math.random() * 1.4, c.vz * 0.22 + (Math.random() - 0.5) * 2], dust, mud ? 0.4 : snow ? 0.85 : 0.55, snow ? 0.42 : 0.3, mud ? 0.7 : 1.3 + Math.random() * (snow ? 0.9 : 0.6), { grow: mud ? 1.2 : snow ? 2.7 : 2.3, drag: 1.4 });
        if (chance((v * 0.4 + hard * 22) * back)) p.add(KIND.astilla, at, [c.vx * 0.3 - f[0] * w.spin * 0.05 + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 3.4, c.vz * 0.3 - f[2] * w.spin * 0.05 + (Math.random() - 0.5) * 3], [dust[0] * 0.6, dust[1] * 0.6, dust[2] * 0.6], 1, 0.022 + Math.random() * 0.035, 0.8, { fall: 13 });
      } else {
        if (hard > 0.4 && chance(hard * 34)) p.add(KIND.humo, at, [c.vx * 0.15, 0.6 + Math.random(), c.vz * 0.15], [0.7, 0.7, 0.72], 0.34, 0.35, 1.1, { grow: 1.9, drag: 1 });
        if (w.surface === 'metal' && hard > 0.5 && chance(24)) p.add(KIND.raya, at, [c.vx * 0.5, 1 + Math.random() * 2, c.vz * 0.5], [6, 3, 0.8], 1, 0.015, 0.4, { fall: 9 });
        if (mood.wet > 0.4 && chance(v * 0.55)) p.add(KIND.humo, at, [c.vx * 0.4, 0.8 + Math.random(), c.vz * 0.4], [0.6, 0.62, 0.7], 0.16, 0.3, 0.6, { grow: 1.8 });
      }
    });
    const rig = this.rig(c.spec.id), at = (q: V3): V3 => [c.x + M[0]! * q[0] + M[3]! * q[1] + M[6]! * q[2], c.y + M[1]! * q[0] + M[4]! * q[1] + M[7]! * q[2], c.z + M[2]! * q[0] + M[5]! * q[1] + M[8]! * q[2]];
    if (c.boost > 0.1 && a.down <= 0) for (const q of rig.model.pipes) {
      const o = at(q);
      if (chance(90)) p.add(KIND.brillo, o, [c.vx - f[0] * 9, c.vy + 0.2, c.vz - f[2] * 9], Math.random() < 0.6 ? BLUE : [5, 2, 6], 0.9 * c.boost, 0.2, 0.16, { grow: -0.7 });
      if (chance(60)) p.add(KIND.raya, o, [c.vx - f[0] * 16, c.vy, c.vz - f[2] * 16], [1.6, 3, 7], 0.9, 0.05, 0.12);
      if (far < 40) lights.push({ p: [o[0] - f[0] * 0.8, o[1] + 0.3, o[2] - f[2] * 0.8], c: [0.5 * c.boost, 1.3 * c.boost, 3.6 * c.boost], reach: 7 });
    }
    // Turbo: al soltar a fondo, la gasolina que sobra prende en el escape; al cambiar, un fogonazo corto.
    const bang = a.down > 0 ? 0 : c.puff > 0.3 && c.spec.turbo.hold > 0.3 ? 46 * c.puff : c.puff > 0.75 ? 34 : c.shift > 0.08 && c.turbo > 0.7 ? 26 : 0;
    if (bang && chance(bang)) for (const q of rig.model.pipes) {
      const o = at(q);
      p.add(KIND.brillo, o, [c.vx - f[0] * 7, c.vy + 0.3, c.vz - f[2] * 7], [8, 2.9, 0.5], 1, 0.26 + Math.random() * 0.2, 0.13, { grow: 1.2 });
      p.add(KIND.brillo, o, [c.vx - f[0] * 3, c.vy, c.vz - f[2] * 3], [2, 3.4, 8], 0.9, 0.16, 0.08);
      for (let i = 0; i < 3; i++) p.add(KIND.raya, o, [c.vx - f[0] * (8 + Math.random() * 8) + (Math.random() - 0.5) * 4, c.vy + Math.random() * 2, c.vz - f[2] * (8 + Math.random() * 8) + (Math.random() - 0.5) * 4], [7, 3.4, 0.9], 1, 0.02, 0.3, { fall: 9 });
      if (far < 40 && q === rig.model.pipes[0]) lights.push({ p: [o[0] - f[0] * 0.7, o[1] + 0.3, o[2] - f[2] * 0.7], c: [4.5, 1.7, 0.35], reach: 7 });
    }
    if (c.scrape > 0.1 && chance(120)) { const s = Math.sign(c.d) * c.spec.size[0] * 0.5; p.add(KIND.raya, at([s, 0, (Math.random() - 0.5) * 3]), [c.vx * 0.7 + (Math.random() - 0.5) * 4, 1 + Math.random() * 3, c.vz * 0.7 + (Math.random() - 0.5) * 4], [6, 3.2, 0.9], 1, 0.02, 0.45, { fall: 11 }); }
    // Lo que se recalentó echa humo: las llantas y, después, el capó.
    if (!a.out) { for (const q of c.wheels) if (q.heat > 0.55 && chance(q.heat * 7)) p.add(KIND.humo, [q.x, q.y + 0.25, q.z], [c.vx * 0.5, 1.2, c.vz * 0.5], [0.3, 0.28, 0.28], 0.5, 0.3, 1, { grow: 1.4 }); if (a.core > 0.4 && chance(a.core * 16)) p.add(KIND.humo, at([0, 0.35, c.spec.size[2] * 0.36]), [c.vx * 0.6, 2, c.vz * 0.6], [0.75, 0.75, 0.78], 0.5, 0.35, 1.2, { grow: 2 }); }
    // Ya en su carpa, el carro solo echa un hilo de humo.
    if (a.out && !n && this.home) { if (chance(5)) p.add(KIND.humo, at([0, 0.45, c.spec.size[2] * 0.34]), [0.2, 1.3, 0.1], [0.12, 0.12, 0.12], 0.4, 0.3, 1.6, { grow: 1.2 }); }
    else if (a.out || (a.sos && a.fix < 0.3)) { if (chance(26)) p.add(KIND.humo, [c.x, c.y + 0.7, c.z], [0, 2.6, 0], [0.04, 0.04, 0.04], 0.8, 0.8, 1.6, { grow: 1.6 }); if (chance(30)) p.add(KIND.brillo, [c.x + (Math.random() - 0.5) * 1.6, c.y + 0.3, c.z + (Math.random() - 0.5) * 2.6], [0, 2.4, 0], [6, 2, 0.4], 0.8, 0.5, 0.5, { grow: -0.6 }); }
    else if (a.health < 45 && chance(20 - a.health * 0.35)) p.add(KIND.humo, at([0, 0.35, c.spec.size[2] * 0.36]), [c.vx * 0.6, 1.5, c.vz * 0.6], a.health < 22 ? [0.05, 0.05, 0.05] : [0.4, 0.4, 0.42], 0.55, 0.35, 1.1, { grow: 1.7 });
  }

  private hazards(r: Race, dt: number, time: number, out: Thing[], lights: Light[]): void {
    const c = r.racers[this.tv?.who ?? 0]!.car, p = this.particles, half = r.track.map.half;
    const glow = (at: V3, col: V3, reach = 12): void => void lights.push({ p: at, c: col, reach });
    for (const h of r.hazards) {
      const ahead = h.s - c.s;
      if (ahead < -90 || ahead > 300) continue;
      const mesh = this.thing(THING_OF[h.kind as HazardKind]!), blink = Math.sin(time * 9) > 0 ? 1 : 0.15, chance = (rate: number): boolean => dt > 0 && ahead < 130 && Math.random() < rate * dt;
      const L: V3 = [Math.cos(h.h), 0, -Math.sin(h.h)], F: V3 = [Math.sin(h.h), 0, Math.cos(h.h)];
      switch (h.kind) {
        case 'roca':
          for (const b of h.balls) if (!b.gone && b.y > -900) {
            const roll = facing(h.h, [b.x, b.y, b.z]), s = Math.sin(b.spin * -h.side), k = Math.cos(b.spin), turn = mat();
            turn[0] = k * b.r; turn[1] = s * b.r; turn[4] = -s * b.r; turn[5] = k * b.r; turn[10] = b.r;
            out.push({ mesh, m: mul(roll, turn) });
            if (chance(9)) p.add(KIND.humo, [b.x, b.y - b.r, b.z], [0, 1, 0], this.mood.dust, 0.6, 0.7, 1.3, { grow: 1.8 });
          }
          break;
        case 'bola': {
          const b = h.balls[0]!, top: V3 = [h.x, h.y + 13.4, h.z], u: V3 = [top[0] - b.x, top[1] - b.y, top[2] - b.z], a = b.spin;
          out.push({ mesh: this.thing('portico'), m: facing(h.h, [h.x, h.y, h.z]) });
          out.push({ mesh: this.thing('cadena'), m: frame(L, u, F, [b.x, b.y, b.z]) });
          out.push({ mesh, m: frame([L[0] * Math.cos(a), Math.sin(a), L[2] * Math.cos(a)], [-L[0] * Math.sin(a), Math.cos(a), -L[2] * Math.sin(a)], F, [b.x, b.y, b.z]) });
          if (ahead < 90) for (const k of [1, -1]) glow([h.x + L[0] * k * (half + 2), h.y + 5, h.z + L[2] * k * (half + 2)], [6 * blink, 1.4 * blink, 0.3], 14);
          break;
        }
        case 'prensa':
          for (const b of h.blocks) { out.push({ mesh, m: facing(b.h, [b.x, b.y, b.z], b.hw, b.hh, b.hl) }); if (ahead < 70) glow([b.x - F[0] * 2, b.y + 1, b.z - F[2] * 2], b.on ? [6, 0.6, 0.2] : [0.3, 3, 0.8], 6); }
          break;
        case 'cruce': {
          const b = h.blocks[0]!;
          if (b.on) { out.push({ mesh, m: facing(b.h, [b.x, b.y, b.z]) }); glow([b.x + Math.sin(b.h) * 9, b.y + 0.6, b.z + Math.cos(b.h) * 9], [9, 7, 4], 20); }
          for (const k of [1, -1]) { const x = h.x + L[0] * k * (half + 1) - F[0] * 4, z = h.z + L[2] * k * (half + 1) - F[2] * 4; out.push({ mesh: this.keep('aviso CRUCE', () => warnModel('CRUCE')), m: facing(h.h + Math.PI, [x, h.y, z]) }); if (h.warn > 0.5) glow([x, h.y + 3.4, z], [8 * blink, 0.5, 0.3], 13); }
          break;
        }
        case 'geiser':
          out.push({ mesh, m: facing(h.h, [h.x, h.y, h.z]) });
          if (h.power && chance(170)) { const hot = r.track.map.id === 'volcan'; p.add(hot ? KIND.brillo : KIND.humo, [h.x + (Math.random() - 0.5) * 1.6, h.y + 0.3, h.z + (Math.random() - 0.5) * 1.6], [(Math.random() - 0.5) * 2.6, 12 + Math.random() * 8, (Math.random() - 0.5) * 2.6], hot ? [7, 2, 0.35] : [0.9, 0.95, 0.97], hot ? 0.9 : 0.75, 0.6, 0.95, { grow: 1.5, fall: 9 }); }
          else if (h.warn > 0.1 && chance(34 * h.warn)) p.add(KIND.humo, [h.x, h.y + 0.3, h.z], [Math.random() - 0.5, 2.5, Math.random() - 0.5], [0.9, 0.92, 0.95], 0.5, 0.4, 0.8, { grow: 1.5 });
          if (h.warn > 0.1 || h.power) glow([h.x, h.y + 1.4, h.z], r.track.map.id === 'volcan' ? [9, 2.4, 0.4] : [1.5, 4, 5], 11);
          break;
        case 'meteoro': {
          if (!h.live) break;
          const b = h.balls[0]!;
          out.push({ mesh, m: mul(facing(b.spin, [b.x, b.y, b.z], b.r), spinX(b.spin * 1.3)) });
          if (h.warn > 0) {
            glow([h.x, h.y + 1, h.z], [12 * h.warn * blink, 1.2, 0.4], 12);
            glow([b.x, b.y, b.z], [16, 6, 1.4], 30);
            if (dt > 0) { for (let i = 0; i < 3; i++) if (chance(60)) { p.add(KIND.brillo, [b.x, b.y, b.z], [(Math.random() - 0.5) * 3, 4, (Math.random() - 0.5) * 3], [7, 2.4, 0.4], 0.9, 1.4, 0.5, { grow: -1.5 }); p.add(KIND.humo, [b.x, b.y + 1, b.z], [0, 2, 0], [0.08, 0.06, 0.06], 0.7, 1.2, 1.4, { grow: 2 }); } }
            // Un aro de brasas marca dónde cae.
            for (let i = 0; i < 6; i++) if (chance(26)) { const a = Math.random() * 6.28; p.add(KIND.brillo, [h.x + Math.cos(a) * 2.8, h.y + 0.15, h.z + Math.sin(a) * 2.8], [0, 0.6, 0], RED, 0.9, 0.3, 0.3); }
          } else if (h.t < 6) glow([h.x, h.y + 1, h.z], [5, 1.6, 0.4], 9);
          break;
        }
        case 'pisada':
          h.balls.forEach((b, i) => { out.push({ mesh, m: facing(h.h + (i ? 0 : Math.PI), [b.x, b.y, b.z]) }); if (b.spin > 0.05 && ahead < 90) glow([b.x, h.y + 0.8, b.z], [5 * blink, 1.6 * blink, 0.4], 8); });
          break;
        case 'torre': {
          const b = h.blocks[0]!, a = h.power, s = -h.side * Math.sin(a), k = Math.cos(a), fwd: V3 = [L[0] * s, k, L[2] * s], up: V3 = [L[0] * -k * -h.side, Math.sin(a), L[2] * -k * -h.side];
          out.push({ mesh, m: frame(h.side > 0 ? F : [-F[0], 0, -F[2]], up, [fwd[0] * b.hl, fwd[1] * b.hl, fwd[2] * b.hl], b.y < -900 ? [h.x + L[0] * h.side * (half + 1.6), h.y + b.hl, h.z + L[2] * h.side * (half + 1.6)] : [b.x, b.y, b.z]) });
          if (h.live && !h.done && ahead < 90) glow([h.x, h.y + 3, h.z], [7 * blink, 1, 0.3], 14);
          break;
        }
        case 'barriles':
          for (const b of h.balls) if (!b.gone && b.y > -900) { const m = mul(frame(F, L, [0, 1, 0], [b.x, b.y, b.z]), spinY(b.spin)); out.push({ mesh, m }); }
          break;
        case 'ola': {
          if (!h.power && h.warn <= 0) break;
          const sea = r.track.map.sea ?? 1, limit = r.track.map.limit, k = clamp((limit + 14 - Math.abs(h.d) * Math.sign(h.d * sea)) / 14, 0.12, 1), q = place(r.track, h.s, clamp(h.d, -limit - 14, limit + 14)), road = h.y - 0.2, tall = (1.6 + 2.6 * smooth(0, 1, k)) * (h.power ? 1 : 0.5);
          out.push({ mesh, m: frame([L[0] * sea, 0, L[2] * sea], [0, tall, 0], [F[0] * sea * 13, 0, F[2] * sea * 13], [q.x, lerp(Math.min(q.y, road), road, k) - 0.3, q.z]) });
          if (h.power) for (let i = 0; i < 3; i++) if (chance(40)) { const z = (Math.random() - 0.5) * 24; p.add(KIND.humo, [q.x + F[0] * z, road + tall, q.z + F[2] * z], [-L[0] * sea * 4, 2 + Math.random() * 3, -L[2] * sea * 4], [0.9, 0.95, 0.97], 0.5, 0.5, 0.9, { grow: 1.8, fall: 7 }); }
          break;
        }
      }
    }
  }

  private chaser(r: Race, dt: number, out: Thing[], lights: Light[]): void {
    const t = r.track, s = clamp(r.chaser!.s, 0, t.length), p = place(t, s, 0), id = t.map.id, w = t.map.limit + 5, F: V3 = [Math.sin(p.h), 0, Math.cos(p.h)], L: V3 = [Math.cos(p.h), 0, -Math.sin(p.h)];
    if (id === 'ciudad') out.push({ mesh: this.thing('demoledor'), m: facing(p.h, [p.x, p.y, p.z]) });
    else out.push({ mesh: this.thing('frente'), m: facing(p.h, [p.x, p.y - 0.5, p.z], w, id === 'volcan' ? 7 : 13, 1.4) });
    for (const k of [-0.5, 0.5]) lights.push({ p: [p.x + L[0] * k * w + F[0] * 4, p.y + 4, p.z + L[2] * k * w + F[2] * 4], c: id === 'nieve' ? [0.6, 0.8, 1.4] : [16, 3, 0.6], reach: 26 });
    if (dt <= 0) return;
    const n = Math.random() < dt * 60 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const d = (Math.random() - 0.5) * 2 * w, at: V3 = [p.x + L[0] * d + F[0] * 3, p.y + 1 + Math.random() * 5, p.z + L[2] * d + F[2] * 3], v: V3 = [F[0] * (10 + Math.random() * 12), 1 + Math.random() * 6, F[2] * (10 + Math.random() * 12)];
      if (id === 'nieve') this.particles.add(KIND.humo, at, v, [0.95, 0.97, 1], 0.85, 1.8, 1.6, { grow: 3.4, drag: 0.8 });
      else { this.particles.add(KIND.brillo, at, v, ORANGE, 0.9, 0.35, 0.9, { fall: 5 }); if (Math.random() < 0.4) this.particles.add(KIND.humo, at, v, [0.06, 0.05, 0.05], 0.7, 1.6, 1.7, { grow: 2.4, drag: 1 }); }
    }
    this.kick(clamp(1 - (r.racers[0]!.car.s - r.chaser!.s) / 40, 0, 1) * dt * 1.6);
  }

  private ghost(out: Thing[], g: Ghost, at: number): void {
    const i = Math.floor(at * 20);
    if (i < 0 || i >= g.n - 1) return;
    const u = at * 20 - i, v = (k: number): number => lerp(g.t[i * GHOST + k]!, g.t[(i + 1) * GHOST + k]!, u), c = { qx: v(3), qy: v(4), qz: v(5), qw: v(6), x: v(0), y: v(1), z: v(2), vx: 0, vy: 0, vz: 0 } as Car;
    const l = Math.hypot(c.qx, c.qy, c.qz, c.qw) || 1;
    c.qx /= l; c.qy /= l; c.qz /= l; c.qw /= l;
    const from = out.length;
    this.carThings(out, g.car, Stage.pose(c, 0), { paint: 11 });
    for (let k = from; k < out.length; k++) { out[k]!.shadow = false; if (out[k]!.paint) { out[k]!.paint = [0.2, 0.9, 1.6]; out[k]!.paint2 = [0.4, 1.2, 1.8]; } }
  }

  /** Persigue por detrás, mirando hacia donde va el carro (no hacia donde apunta): así el derrape se ve. */
  private camera(r: Race, dt: number, time: number): void {
    const c = r.racers[0]!.car, t = r.track, me = r.racers[0]!;
    axes(c, M);
    this.look = null;
    const x = c.x + c.vx * r.rest, y = c.y + c.vy * r.rest, z = c.z + c.vz * r.rest;
    this.shake = Math.max(0, this.shake - dt * 1.7);
    if (this.tv) { this.eye = [...this.tv.eye]; this.look = [...this.tv.look]; this.fov = this.tv.fov; this.fresh = true; return; }
    const nose = Math.atan2(M[6]!, M[8]!);
    if (this.home && r.arrival) {
      // Frente a su carpa. El carro queda a la derecha, porque a la izquierda va el menú, y la cámara se mece apenas.
      const p = r.arrival.parking[0]!, sway = Math.sin(time * 0.17) * 0.35, f: V3 = [Math.sin(p.rot), 0, Math.cos(p.rot)], l: V3 = [Math.cos(p.rot), 0, -Math.sin(p.rot)], far = 7.4, off = 2.6 + sway * 3;
      const ex = p.x + f[0] * far + l[0] * off, ez = p.z + f[2] * far + l[2] * off, dx = x - ex, dz = z - ez, q = Math.hypot(dx, dz) || 1;
      this.eye = [ex, Math.max(gridHeight(t, ex, ez) + 1.1, p.y + 1.75), ez];
      this.look = [x + (dz / q) * 2.5, p.y + 1.55, z - (dx / q) * 2.5];
      this.fov = 0.86; this.fresh = true;
      return;
    }
    if (r.camp.length && r.time < -3.4) {
      // Presentación: un paneo de lado a lado por delante de la fila, con las carpas y los países detrás.
      const k = smooth(-INTRO, -3.4, r.time), a = r.racers.map((q) => q.car), [first, last] = [a.reduce((p, q) => (q.d > p.d ? q : p)), a.reduce((p, q) => (q.d < p.d ? q : p))], h = r.camp[0]!.rot, sin = Math.sin(h), cos = Math.cos(h), u = -0.04 + k * 1.08;
      const px = lerp(first.x, last.x, u), pz = lerp(first.z, last.z, u), turn = (0.5 - k) * 5, off = 10.5 + a.reduce((m, q) => Math.max(m, (q.x - px) * sin + (q.z - pz) * cos), 0), ex = px + sin * off - cos * turn, ez = pz + cos * off + sin * turn;
      this.eye = [ex, Math.max(gridHeight(t, ex, ez) + 1.2, y + 1.5 + Math.sin(k * Math.PI) * 0.7), ez];
      this.look = [px - sin * 6, y + 1.5, pz - cos * 6];
      this.yaw = nose; this.lookY = -0.12; this.fov = 0.86;
      this.fresh = true;
      return;
    }
    if (r.time < -0.7 && !this.seated) {
      // Salida: la cámara da la vuelta de la trompa a la cola.
      const k = smooth(-3.4, -0.7, r.time), a = nose + Math.PI * (0.12 + 0.88 * k), far = lerp(5.2, 7, k), up = lerp(0.7, 2.5, k);
      // En la fila hay un carro a cada lado: la cámara pasa por encima, no por el medio.
      this.eye = [x + Math.sin(a) * far, y + up + (r.camp.length ? Math.sin(k * Math.PI) * 2.6 : 0), z + Math.cos(a) * far];
      this.look = [x, y + 0.5 + k * 0.8, z];
      this.yaw = nose; this.lookY = -0.12; this.fov = lerp(0.8, 1.12, k);
      this.fresh = true;
      return;
    }
    if (this.inShop(r)) {
      // En el taller la cámara le da la vuelta al carro.
      const a = nose + 2.5 + r.trek!.stop * 0.42, far = 3.6 + c.spec.size[2] * 0.72, k = 1 - Math.exp(-dt * 3.2), ex = x + Math.sin(a) * far, ez = z + Math.cos(a) * far, ey = Math.max(y + 1.5, gridHeight(t, ex, ez) + 0.8);
      this.eye = [lerp(this.eye[0], ex, k), lerp(this.eye[1], ey, k), lerp(this.eye[2], ez, k)];
      this.look = [x, y + 0.55, z];
      this.fov = lerp(this.fov, 0.92, k);
      return;
    }
    if (me.finish && (!r.arrival || me.home)) {
      const a = time * 0.35;
      this.eye = [x + Math.sin(a) * 8, Math.max(y + 1.8, gridHeight(t, x + Math.sin(a) * 8, z + Math.cos(a) * 8) + 0.9), z + Math.cos(a) * 8];
      this.look = [x, y + 0.6, z];
      this.fov = 0.95;
      return;
    }
    const v = Math.hypot(c.vx, c.vz), way = v > 5 ? Math.atan2(c.vx, c.vz) : nose;
    let turn = way - nose;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const aim = nose + clamp(turn, -0.7, 0.7) * 0.5, snap = this.fresh ? 1 : 1 - Math.exp(-dt * 7.5);
    let q = aim - this.yaw;
    q = Math.atan2(Math.sin(q), Math.cos(q));
    this.yaw += q * snap;
    // Mirar con el stick derecho. Desde adentro no se le da la vuelta entera a la cabeza, y al pedir
    // atrás se queda del lado al que ya miraba: si no, un temblor del pulgar la haría latiguear.
    const held = this.view === 'capo' || this.view === 'cabina', most = this.view === 'cabina' ? 1.9 : 1.7, behind = Math.abs(this.aim) > 2.5 && this.gaze ? Math.sign(this.gaze) * most : clamp(this.aim, -most, most), peek = this.view === 'cabina' && Math.abs(this.aim) > 2.5, goal = peek ? 0 : held ? behind : this.aim;
    // Desde la cabina, mirar atrás es subir los ojos al retrovisor.
    this.peer = clamp(this.peer + (peek ? dt : -dt) * 5.5, 0, 1);
    if (held) this.gaze = clamp(this.gaze, -most, most);
    const far = held ? goal - this.gaze : Math.atan2(Math.sin(goal - this.gaze), Math.cos(goal - this.gaze));
    this.gaze += far * (1 - Math.exp(-dt * 9));
    this.gaze = Math.atan2(Math.sin(this.gaze), Math.cos(this.gaze));
    if (Math.abs(this.gaze) < 0.002 && !this.aim) this.gaze = 0;
    const boost = c.boost, wide = this.view === 'lejos';
    this.fov = lerp(this.fov, (this.view === 'capo' ? 1.22 : 1.08) + clamp(v / 62, 0, 1) * (this.view === 'cabina' ? 0.1 : 0.26) + boost * (this.view === 'cabina' ? 0.06 : 0.16), this.fresh ? 1 : 1 - Math.exp(-dt * 4));
    if (this.view === 'cabina') {
      const at = this.inside(c.spec.id, c.spec).at.eye, e: V3 = [at[0], at[1] + RISE, at[2]], soft = this.fresh ? 1 : 1 - Math.exp(-dt * (this.calm ? 9 : 16));
      this.eye = [x + M[0]! * e[0] + M[3]! * e[1] + M[6]! * e[2], y + M[1]! * e[0] + M[4]! * e[1] + M[7]! * e[2], z + M[2]! * e[0] + M[5]! * e[1] + M[8]! * e[2]];
      const mix = (a: V3, i: number): V3 => { const q: V3 = [lerp(a[0], M[i]!, soft), lerp(a[1], M[i + 1]!, soft), lerp(a[2], M[i + 2]!, soft)], n = Math.hypot(...q) || 1; return [q[0] / n, q[1] / n, q[2] / n]; };
      this.head = { f: mix(this.head.f, 6), u: mix(this.head.u, 3) };
      this.fresh = false;
      return;
    }
    if (this.view === 'capo') {
      const h = c.spec.size[1] * 0.62;
      this.eye = [x + M[3]! * h + M[6]! * 0.5, y + M[4]! * h + M[7]! * 0.5, z + M[5]! * h + M[8]! * 0.5];
      this.fresh = false;
      return;
    }
    const big = c.spec.size[2] / 4, full = (wide ? 8.6 : 5.9) * big ** 0.7 + 0.4 - boost * 0.35, high = (wide ? 3.3 : 2.05) * (0.6 + 0.4 * (c.spec.size[1] / 1.4));
    const round = this.yaw + this.gaze, dx = Math.sin(round), dz = Math.cos(round);
    // Al mirar a un lado, si hay una pared la cámara se acerca al carro en vez de treparse.
    let room = 1;
    if (this.gaze) while (room > 0.45 && gridHeight(t, x - dx * full * room, z - dz * full * room) > y + high) room -= 0.08;
    this.reach = room < this.reach ? room : lerp(this.reach, room, 1 - Math.exp(-dt * 4));
    const back = full * this.reach, ex = x - dx * back, ez = z - dz * back;
    let ey = y + high;
    ey = lerp(this.eye[1], ey, this.fresh ? 1 : 1 - Math.exp(-dt * (c.air > 0.2 ? 5 : 11)));
    ey = Math.max(ey, gridHeight(t, ex, ez) + 0.7, t.world || t.hole[c.i] ? -1e9 : place(t, clamp(c.s - back * Math.cos(this.gaze), 0, t.length), clamp(c.d - back * Math.sin(this.gaze), -t.map.half, t.map.half)).y + 0.9);
    this.eye = [ex, ey, ez];
    // Mira un poco por delante del carro.
    const ty = y + 1.05 + clamp(c.vy * 0.04, -0.6, 0.6);
    this.lookY = lerp(this.lookY, (ty - ey) / (back + 5) , this.fresh ? 1 : 1 - Math.exp(-dt * 10));
    this.fresh = false;
  }

  /** Garaje del menú: el carro sobre la plataforma, girando. */
  /** Un carro que quedó fuera en una pista cerrada: en su carpa, con lo que le quedó de lata. La pista sigue armada para la transmisión. */
  pit(a: Racer, time: number): Shot {
    const was = this.scenery, mood = this.mood;
    this.scenery = null;
    const shot = this.garage(a.car.spec, a.paint, time), [p1, p2] = PAINTS[a.paint % PAINTS.length]!, turn = Math.PI + 0.6 + Math.sin(time * 0.17) * 0.12, y = rideHeight(a.car.spec) + 0.06;
    this.scenery = was; this.mood = mood;
    this.particles.clear();
    shot.things.length = 0;
    this.carThings(shot.things, a.car.spec.id, facing(turn, [0, y, 0]), { spec: a.car.spec, tag: a, paint: a.paint, brake: 0.02, hurt: 1, dents: a.dents, dirt: 0.8 });
    shot.things.push({ mesh: this.thing('taller'), m: mat() }, { mesh: this.keep(`carpa ${a.name} ${a.land} ${a.paint}`, () => tentModel(a.name, a.land, p1, p2)), m: facing(Math.PI, [-0.6, 0.02, 4.6]) }, { mesh: this.keep(`yo ${a.paint}`, () => pilotModel(p1, p2, 0, true)), m: facing(Math.PI - 0.3, [2.1, 0.02, 0.5]) });
    shot.lights.push({ p: [-0.6, 2.2, 3.6], c: [5, 3.8, 2.2], reach: 9 });
    return shot;
  }
  garage(spec: CarSpec, paint: number, time: number, tag?: { name: string; land: string }): Shot {
    if (this.scenery) this.drop();
    this.mood = GARAGE;
    const sp = spec, things: Thing[] = [], a = time * 0.45 + 0.6, y = rideHeight(sp) + 0.06;
    // Con un eje más alto que el otro, el carro queda inclinado.
    this.carThings(things, sp.id, mul(facing(a, [0, y, 0]), spinX(sp.set ? (sp.set.h[1] - sp.set.h[0]) / sp.base : 0)), { spec, tag, paint, brake: 0.6 });
    things.push({ mesh: this.thing('taller'), m: mat() });
    for (let n = 0; n < MAX_CREW; n++) this.marks.blob(n, [0, -999, 0], [0, 0, 0], [0, 0, 0], 0);
    this.marks.blob(0, [0, 0.075, 0], [Math.cos(a) * sp.size[0] * 0.62, 0, -Math.sin(a) * sp.size[0] * 0.62], [Math.sin(a) * sp.size[2] * 0.56, 0, Math.cos(a) * sp.size[2] * 0.56], 0.85);
    const far = 5.4 + sp.size[2] * 0.72;
    // El carro queda a la derecha: a la izquierda va el menú.
    return {
      eye: [-1.4, 1.75, -far], to: [2.15, 0.62 + sp.size[1] * 0.12, 0], up: [0, 1, 0], fov: 0.82, focus: [0, 0.5, 0], vel: [0, 0, 0], time, things, heads: [], mirrorY: 0, speed: 0, hurt: 0, mood: GARAGE, scenery: null, marks: this.marks, strips: 2.6,
      lights: [{ p: [-2.6, 2.4, -2.6], c: [2.6, 2.7, 3], reach: 12 }, { p: [3, 1.6, -2], c: [3, 0.4, 0.9], reach: 10 }, { p: [0.5, 3.6, 2.4], c: [1.6, 2.2, 3.6], reach: 12 }],
    };
  }
}

const GARAGE: Mood = {
  ...MOODS.ciudad!, sun: [215, 48], sunCol: [0.7, 0.72, 0.8], top: [0.02, 0.022, 0.03], mid: [0.05, 0.05, 0.065], low: [0.02, 0.02, 0.024], fog: [0.01, 0.01, 0.014], wet: 0.3, clouds: [0, 0, 0, 0], ridge: [0, 0, 0, 0], ridgeCol: [0, 0, 0], look: [1.15, 1.08, 1.05, 0.45], tint: [1, 1, 1],
};
