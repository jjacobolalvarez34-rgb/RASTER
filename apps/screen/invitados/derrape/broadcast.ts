// DAKART: la transmisión. Escoge a quién se sigue y con qué cámara, y corta sola de una a otra, como en la televisión.
// Sirve igual para una carrera en vivo y para una repetición: solo necesita la carrera y el tiempo que pasó.

import { axes, type Car } from '../../../../packages/games/derrape/physics.ts';
import { along, type Race } from '../../../../packages/games/derrape/race.ts';
import { gridHeight, heightAt, place, project, type Track } from '../../../../packages/games/derrape/track.ts';
import { clamp, lerp, rng } from '../../../../packages/games/derrape/util.ts';
import { BOOTH } from './crew.ts';
import type { V3 } from './gl.ts';
import { byRank, type Hot } from './talk.ts';
import { shaky } from './particles.ts';

export type Cam = 'helicoptero' | 'poste' | 'bajo' | 'grua' | 'dron' | 'lado' | 'abordo' | 'estudio';
export const CAMS: Record<Cam, string> = { helicoptero: 'Helicóptero', poste: 'Cámara de ruta', bajo: 'A ras de piso', grua: 'Grúa', dron: 'Dron', lado: 'Carro escolta', abordo: 'A bordo', estudio: 'Cabina' };
/** Las que se quedan quietas donde las pusieron y giran para seguir al carro. */
const FIXED = new Set<Cam>(['poste', 'bajo', 'grua']);
/** Lo que ve la cámara que está al aire. */
/** Lo que acompaña a quienes narran, al lado de la mesa. */
export type Aside = 'carrera' | 'tabla' | 'foto' | 'carta';
const ASIDES: readonly Aside[] = ['carrera', 'tabla', 'foto', 'carta'];
export interface Tv { /** Solo en la cabina. */ aside?: Aside; cam: Cam; who: number; eye: V3; look: V3; fov: number }
/** Por dónde va a pasar un carro dentro de unos segundos. En una repetición se sabe; en vivo se calcula. */
export type Ahead = (who: number, seconds: number) => V3 | null;

const M = new Float64Array(9);
const nose = (c: Car): number => { axes(c, M); return Math.atan2(M[6]!, M[8]!); };
const span = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ground = (t: Track, x: number, z: number): number => Math.max(gridHeight(t, x, z), t.waterY);
const AT = { s: 0, d: 0, i: 0 };
/** El piso donde se puede parar una cámara: la vía va más alta que el terreno, y con el terreno solo quedaba enterrada. */
const floor = (t: Track, x: number, z: number): number => { if (t.world) return ground(t, x, z); project(t, x, z, -1, AT); return Math.max(ground(t, x, z), heightAt(t, AT.s, AT.d, x, z)); };
/** Si entre dos puntos no se atraviesa el terreno. */
export function clear(t: Track, a: V3, b: V3): boolean {
  const n = Math.min(40, Math.ceil(Math.hypot(a[0] - b[0], a[2] - b[2]) / 5));
  for (let i = 1; i < n; i++) { const u = i / n; if (gridHeight(t, lerp(a[0], b[0], u), lerp(a[2], b[2], u)) > lerp(a[1], b[1], u) - 0.25) return false; }
  return true;
}

/** El helicóptero vuela de verdad: acelera, se inclina y le da la vuelta a quien sigue. También se ve desde el carro. */
export class Heli {
  p: V3 = [0, 0, 0];
  v: V3 = [0, 0, 0];
  /** Hacia dónde apunta la trompa y cuánto se inclina. */
  yaw = 0; pitch = 0; roll = 0;
  private turn = 0.9;
  private up = 0;
  private ready = false;
  reset(): void { this.ready = false; this.up = 0; }
  step(r: Race, c: Car, dt: number): void {
    if (dt <= 0 && this.ready) return;
    this.turn += dt * 0.085;
    const v = Math.hypot(c.vx, c.vz), way = v > 4 ? Math.atan2(c.vx, c.vz) : nose(c), far = 46 + 10 * Math.sin(this.turn * 1.7), a = way + this.turn, lead = Math.min(v, 45) * 0.5;
    const gx = c.x + Math.sin(a) * far + Math.sin(way) * lead, gz = c.z + Math.cos(a) * far + Math.cos(way) * lead;
    const low = Math.max(ground(r.track, gx, gz), ground(r.track, this.p[0], this.p[2]), ground(r.track, this.p[0] + this.v[0] * 1.5, this.p[2] + this.v[2] * 1.5)), gy = Math.max(low + 17, c.y + 23 + 7 * Math.sin(this.turn * 2.3)) + this.up;
    // Si una loma se mete en la mitad, sube hasta volver a ver el carro.
    this.up = clamp(this.up + (this.ready && !clear(r.track, this.p, [c.x, c.y + 1, c.z]) ? 16 : -5) * dt, 0, 60);
    if (!this.ready || Math.hypot(gx - this.p[0], gz - this.p[2]) > 420) { this.p = [gx, gy, gz]; this.v = [c.vx, 0, c.vz]; this.ready = true; this.yaw = way; return; }
    // Un resorte sin rebote hacia su lugar, que ya viaja a la velocidad del carro.
    const w = 0.75, pull = (goal: number, i: number, own: number): number => clamp(w * w * (goal - this.p[i]!) + 2 * w * (own - this.v[i]!), -13, 13), ax = pull(gx, 0, c.vx), ay = pull(gy, 1, 0), az = pull(gz, 2, c.vz);
    this.v[0] += ax * dt; this.v[1] += ay * dt; this.v[2] += az * dt;
    for (let i = 0; i < 3; i++) this.p[i]! += this.v[i]! * dt;
    this.p[1] = Math.max(this.p[1], ground(r.track, this.p[0], this.p[2]) + 9);
    const go = Math.hypot(this.v[0], this.v[2]), want = go > 6 ? Math.atan2(this.v[0], this.v[2]) : Math.atan2(c.x - this.p[0], c.z - this.p[2]), off = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)), k = 1 - Math.exp(-dt * 1.8);
    this.yaw += off * k;
    this.pitch = lerp(this.pitch, clamp(go / 130, 0, 0.32), k);
    this.roll = lerp(this.roll, clamp(off * 0.7, -0.4, 0.4), k);
  }
}

/** Las dunas del logo tapan la imagen, se cambia de tema por debajo y siguen de largo. En segundos. */
export const COVER = 0.52, WIPE = 1.15;

export class Director {
  /** Por dónde va la transición del logo; -1 si no hay. Solo sale entre la cabina y la carrera, no en cada corte. */
  veil = -1;
  private held: { cam: Cam; who: number; seconds: number } | null = null;
  /** Lo que está al aire. */
  tv: Tv = { cam: 'helicoptero', who: 0, eye: [0, 0, 0], look: [0, 0, 0], fov: 0.8 };
  /** Cámara y carro fijados a mano; sin ellos, escoge el director. */
  cam: Cam | null = null;
  who: number | null = null;
  /** Hay campo para poner algo al lado de la mesa. En la pantallita no cabe. */
  roomy = false;
  /** Este director está en la ruta: nunca corta a la cabina. Es el del recuadro. */
  field = false;
  /** Las cámaras las lleva alguien de la sala: aquí solo se cambia cuando esa persona cambia. */
  led = false;
  private visits = 0;
  /** Cuántos cortes lleva: cambia con cada uno. */
  cuts = 0;
  /** Segundos del plano al aire y los que le quedan. */
  age = 0;
  private left = 0;
  private hidden = 0;
  private side = 1;
  private high = 0;
  private frame = 8;
  /** Cuándo salió cada carro por última vez. */
  private seen: number[] = [];
  private news = -99;
  /** Cuándo se vio por última vez a quienes narran. */
  private desk = 0;
  private dice: () => number;
  private clock = 0;
  constructor(seed = 1, private readonly ahead: Ahead | null = null) { this.dice = rng(seed); }

  /** Las cámaras que hay en esta carrera. */
  static list(r: Race): Cam[] { return (Object.keys(CAMS) as Cam[]).filter((c) => c !== 'estudio' || !!booth(r)); }
  next(r: Race): void { const l = [null, ...Director.list(r)]; this.pick(l[(l.indexOf(this.cam) + 1) % l.length]!); }
  /** Una cámara fija, o la que quiera el director. */
  pick(cam: Cam | null): void { this.cam = cam; this.led = false; this.left = 0; }
  follow(r: Race, by: number): void {
    const now = this.who ?? this.tv.who, n = r.racers.length;
    this.who = (now + by + n) % n;
    this.led = false;
    this.left = 0;
  }
  /** Todavía están hablando de lo que se ve: el plano espera, sin pasarse. */
  wait(): void { if (this.age < 14) this.left = Math.max(this.left, 0.4); }
  /** Pide un plano ya. Lo usan la apertura y los golpes que vale la pena ver. */
  cutTo(r: Race, cam: Cam, who: number, seconds: number): void { this.cut(r, cam, who, seconds); }

  /** La toma que puso quien lleva la transmisión: se queda hasta que ponga otra. */
  lead(r: Race, cam: Cam, who: number): void { this.led = true; this.cut(r, cam, who, 1e6); }

  step(r: Race, heli: Heli, dt: number): Tv {
    this.age += dt; this.left -= dt; this.clock += dt;
    const c = r.racers[this.tv.who]?.car;
    if (this.veil >= 0) {
      this.veil += dt;
      if (this.held && this.veil >= COVER) { const h = this.held; this.held = null; this.air(r, h.cam, h.who, h.seconds); }
      if (this.veil > WIPE) this.veil = -1;
    }
    if (!this.held && (!c || this.left <= 0 || this.lost(r, c, dt))) { if (this.led) this.lead(r, this.tv.cam, this.tv.who); else this.cut(r); }
    // Si hay que ver a alguien que está lejos, el helicóptero ya está allá.
    const now = r.racers[this.tv.who]!.car;
    if (this.tv.cam === 'helicoptero' && span(heli.p, [now.x, now.y, now.z]) > 220) { heli.reset(); heli.step(r, now, 0); }
    this.aim(r, heli, dt);
    return this.tv;
  }
  /** Una cámara quieta deja de servir cuando el carro ya se fue o lo tapa una loma. */
  private lost(r: Race, c: Car, dt: number): boolean {
    if (!FIXED.has(this.tv.cam)) return false;
    const e = this.tv.eye, far = span(e, [c.x, c.y, c.z]), away = (c.x - e[0]) * c.vx + (c.z - e[2]) * c.vz > 0;
    if (far > 260 || (away && far > (this.tv.cam === 'bajo' ? 55 : 120))) return true;
    this.hidden = clear(r.track, e, [c.x, c.y + 0.6, c.z]) ? 0 : this.hidden + dt;
    return this.hidden > 0.45;
  }
  /** Pasó algo: si nadie fijó un carro a mano, la cámara se va para allá de una vez. */
  hot(r: Race, h: Hot): void {
    if (this.led || this.who !== null || !r.racers[h.who]) return;
    if (this.tv.who === h.who && this.tv.cam !== 'estudio') { this.left = Math.max(this.left, 4.5); return; }
    // Los de la cabina alcanzan a decir lo suyo, salvo que alguien se haya estrellado.
    if (this.tv.cam === 'estudio' && r.time > 5 && this.age < 8 && h.why !== 'golpe' && h.why !== 'fuera') return;
    // Un golpe manda sobre todo; lo demás espera a que el plano anterior se alcance a ver.
    if (this.clock - this.news < (h.why === 'golpe' || h.why === 'fuera' ? 2.5 : 5)) return;
    this.news = this.clock;
    const bag: Cam[] = h.why === 'golpe' || h.why === 'fuera' ? ['lado', 'dron', 'grua', 'helicoptero'] : h.why === 'adelanta' ? ['helicoptero', 'poste', 'dron'] : ['helicoptero', 'grua'];
    this.cut(r, this.cam ?? bag[Math.floor(this.dice() * bag.length)]!, h.who, 6);
  }
  /** Como en un programa: quien va adelante sale más, pero también los que pelean, los golpeados y quien lleva rato sin aparecer. */
  private pickWho(r: Race): number {
    if (this.who !== null && r.racers[this.who]) return this.who;
    const by = byRank(r).filter((n) => { const a = r.racers[n]!; return !a.out && !(a.finish && r.time - a.finish > 8); });
    if (!by.length) return 0;
    let best = by[0]!, top = -1;
    by.forEach((n, p) => {
      const a = r.racers[n]!, far = along(r, a), close = (m: number | undefined): boolean => m !== undefined && Math.abs(along(r, r.racers[m]!) - far) < 60, quiet = Math.min(40, this.clock - (this.seen[n] ?? -12));
      let w = quiet / 13 + (p === 0 ? 1.3 : p < 3 ? 0.5 : 0) + (close(by[p - 1]) || close(by[p + 1]) ? 0.9 : 0) + (a.health < 45 ? 0.5 : 0);
      // Un carro quieto se muestra de vez en cuando, no a cada rato.
      if (r.time > 4 && Math.hypot(a.car.vx, a.car.vz) < 1.5 && quiet < 30) w *= 0.25;
      if (n === this.tv.who) w *= 0.4;
      w *= 0.75 + this.dice() * 0.5;
      if (w > top) { top = w; best = n; }
    });
    return best;
  }
  /** Cada tanto, si la carrera está tranquila, se vuelve un momento a la cabina. */
  private rest(r: Race): boolean {
    return !this.field && this.cam === null && this.who === null && r.time > 30 && this.clock - this.desk > 50 && this.clock - this.news > 6 && !!booth(r) && !r.racers.some((a) => a.finish);
  }
  private pickCam(r: Race, who: number): Cam {
    if (this.cam && (this.cam !== 'estudio' || booth(r))) return this.cam;
    const c = r.racers[who]!.car, slow = Math.hypot(c.vx, c.vz) < 6, bag: [Cam, number][] = [['helicoptero', 3], ['poste', slow ? 0.4 : 3.4], ['bajo', slow ? 0 : 1.7], ['grua', slow ? 0.8 : 1.9], ['dron', 1.8], ['lado', slow ? 1.4 : 1.9], ['abordo', slow ? 0.2 : 1.3]];
    let total = 0;
    for (const b of bag) { if (b[0] === this.tv.cam) b[1] = 0; total += b[1]; }
    let q = this.dice() * total;
    for (const [cam, w] of bag) if ((q -= w) <= 0) return cam;
    return 'helicoptero';
  }
  private cut(r: Race, cam?: Cam, who = this.pickWho(r), seconds = 0): void {
    const rest = !cam && this.rest(r);
    const use = cam ?? (rest ? 'estudio' : this.pickCam(r, who));
    if (rest) seconds = 9;
    if (!this.cuts || (use === 'estudio') === (this.tv.cam === 'estudio')) { this.held = null; return this.air(r, use, who, seconds); }
    // Cambia el tema: primero tapan las dunas.
    this.held = { cam: use, who, seconds };
    if (this.veil < 0) this.veil = 0;
  }
  /** Pone el plano al aire. */
  private air(r: Race, use: Cam, who: number, seconds: number): void {
    if (use === 'estudio') this.desk = this.clock; else this.seen[who] = this.clock;
    this.side = this.dice() < 0.5 ? 1 : -1;
    this.high = this.dice();
    this.hidden = 0; this.age = 0; this.cuts++;
    this.frame = { helicoptero: 15 + this.dice() * 11, poste: 5.5 + this.dice() * 6, bajo: 6, grua: 10 + this.dice() * 6, dron: 0, lado: 0, abordo: 0, estudio: 0 }[use];
    const time = { helicoptero: 6.5, poste: 9, bajo: 6, grua: 9, dron: 5.5, lado: 5, abordo: 4, estudio: 5 }[use];
    this.left = seconds || time * (0.8 + this.dice() * 0.45);
    const aside = use === 'estudio' && this.roomy && r.time > 5 ? this.beside(r) : undefined;
    if (aside) this.left = Math.max(this.left, 9);
    if (FIXED.has(use)) { const e = this.spot(r, who, use); if (e) this.tv = { cam: use, who, eye: e, look: this.at(r, who), fov: 0.5 }; else use = 'dron'; }
    if (!FIXED.has(use)) this.tv = { cam: use, who, eye: [NaN, 0, 0], look: this.at(r, who), fov: 0.8, ...(aside ? { aside } : {}) };
  }
  /** Qué va al lado en esta visita a la cabina. Rotan; con un solo carro no hay tabla. */
  private beside(r: Race): Aside {
    const a = ASIDES[this.visits++ % ASIDES.length]!;
    return a === 'tabla' && r.racers.length < 2 ? this.beside(r) : a;
  }
  private at(r: Race, who: number): V3 { const c = r.racers[who]!.car; return [c.x + c.vx * r.rest, c.y + c.vy * r.rest, c.z + c.vz * r.rest]; }
  /** Por dónde va a estar un carro. */
  private soon(r: Race, who: number, s: number): V3 {
    const known = this.ahead?.(who, s);
    if (known) return known;
    const a = r.racers[who]!, c = a.car, t = a.way ?? r.track, v = Math.hypot(c.vx, c.vz);
    if (r.track.world ? !!a.way && !r.net : true) { const p = place(t, clamp(c.s + Math.max(3, v) * s, 0, t.length), r.track.world ? 0 : clamp(c.d, -t.map.half, t.map.half)); return [p.x, p.y, p.z]; }
    const x = c.x + (v > 3 ? c.vx : Math.sin(nose(c)) * 4) * s, z = c.z + (v > 3 ? c.vz : Math.cos(nose(c)) * 4) * s;
    return [x, gridHeight(r.track, x, z), z];
  }
  /** Busca dónde poner una cámara quieta: al lado de por donde va a pasar, sin una loma ni un árbol delante. */
  private spot(r: Race, who: number, cam: Cam): V3 | null {
    const t = r.track, [near, wide, low, tall] = cam === 'bajo' ? [3.4, 2.4, 0.42, 0.3] : cam === 'grua' ? [10, 9, 7, 6] : [6.5, 10, 1.5, 1.6];
    let best: V3 | null = null, top = 0;
    for (let i = 0; i < 12; i++) {
      const s = 1.5 + this.dice() * 1.9, p = this.soon(r, who, s), q = this.soon(r, who, s + 0.4), h = Math.atan2(q[0] - p[0], q[2] - p[2]), side = this.dice() < 0.5 ? 1 : -1, off = side * ((t.world ? 0 : t.map.half * 0.75) + near + this.dice() * wide);
      const x = p[0] + Math.cos(h) * off, z = p[2] - Math.sin(h) * off, e: V3 = [x, Math.max(floor(t, x, z), t.world ? -1e9 : p[1] - 1.5) + low + this.dice() * tall, z];
      if (this.crowded(t, e)) continue;
      let score = 0;
      for (const k of [0.4, 1, s, s + 0.8, s + 1.6]) { const g = this.soon(r, who, k); if (clear(t, e, [g[0], g[1] + 1, g[2]])) score += 1; }
      if (score > top) { top = score; best = e; }
      if (score === 5) break;
    }
    return top >= 3 ? best : null;
  }
  private crowded(t: Track, e: V3): boolean {
    for (const p of t.props) if (Math.abs(p.x - e[0]) < 4 && Math.abs(p.z - e[2]) < 4 && p.size * 2.2 > e[1] - p.y) return true;
    return false;
  }
  private aim(r: Race, heli: Heli, dt: number): void {
    const tv = this.tv, c = r.racers[tv.who]!.car, p = this.at(r, tv.who), v = Math.hypot(c.vx, c.vz), way = v > 4 ? Math.atan2(c.vx, c.vz) : nose(c), first = Number.isNaN(tv.eye[0]) || this.age === 0, big = c.spec.size[2] / 4;
    const zoom = (k: number): void => { tv.fov = first ? k : lerp(tv.fov, k, 1 - Math.exp(-dt * 2.2)); };
    /** El pulso de quien lleva la cámara: se nota más cuanto más cerca del lente se acerca la imagen. */
    const hand = (k: number): V3 => [shaky(this.clock * 0.16, 11) * k, shaky(this.clock * 0.19, 12) * k, shaky(this.clock * 0.17, 13) * k];
    const glide = (goal: V3, k: number): void => { if (first) tv.eye = [...goal]; else { const u = 1 - Math.exp(-dt * k); for (let i = 0; i < 3; i++) tv.eye[i] = tv.eye[i]! + [c.vx, c.vy, c.vz][i]! * dt * 0.96 + (goal[i]! - tv.eye[i]!) * u; } tv.eye[1] = Math.max(tv.eye[1], ground(r.track, tv.eye[0], tv.eye[2]) + 0.6, r.track.world ? -1e9 : p[1] - 0.2); };
    if (tv.cam === 'estudio') {
      const b = booth(r)!, cos = Math.cos(b.rot), sin = Math.sin(b.rot), slide = 0.5 - Math.min(1, this.age / 6), put = (q: V3, dx = 0): V3 => [b.x + cos * (q[0] + dx) + sin * q[2], b.y + q[1], b.z - sin * (q[0] + dx) + cos * q[2]];
      // Con algo al lado se mira un poco a la derecha: la mesa queda a la izquierda y el recuadro no tapa a nadie.
      tv.eye = put(BOOTH.eye, slide * (tv.aside ? 0.6 : 0.9)); tv.look = put(BOOTH.look, tv.aside ? 1.2 : 0); tv.fov = tv.aside ? 0.84 : 0.72;
    } else if (tv.cam === 'helicoptero') {
      tv.eye = [heli.p[0], heli.p[1] - 1.6, heli.p[2]];
      const d = span(tv.eye, p), h = hand(d * 0.006);
      tv.look = [p[0] + h[0] + c.vx * 0.08, p[1] + 0.4 + h[1], p[2] + h[2] + c.vz * 0.08];
      zoom(clamp(2 * Math.atan(this.frame / 2 / d) * (1.15 - 0.35 * Math.min(1, this.age / 6)), 0.13, 0.95));
    } else if (FIXED.has(tv.cam)) {
      const d = span(tv.eye, p), h = hand(tv.cam === 'grua' ? 0.05 : Math.min(0.5, d * 0.005));
      tv.look = [p[0] + h[0] + c.vx * 0.05, p[1] + 0.35 + h[1], p[2] + h[2] + c.vz * 0.05];
      zoom(clamp(2 * Math.atan((this.frame * big) / 2 / d), 0.1, tv.cam === 'bajo' ? 1.15 : 0.95));
    } else if (tv.cam === 'dron') {
      const far = (9 + this.high * 7) * big, a = way + this.side * 0.35 * Math.sin(this.age * 0.5 + this.high * 6);
      glide([p[0] - Math.sin(a) * far, p[1] + 3.2 + this.high * 4, p[2] - Math.cos(a) * far], 2.6);
      tv.look = [p[0] + Math.sin(way) * 6, p[1] + 0.8, p[2] + Math.cos(way) * 6]; tv.fov = 0.9;
    } else if (tv.cam === 'lado') {
      const lead = 2.4 - this.age * 0.7, off = this.side * (4.6 + this.high * 2.4) * big;
      glide([p[0] + Math.cos(way) * off + Math.sin(way) * lead, p[1] + 0.35 + this.high * 0.9, p[2] - Math.sin(way) * off + Math.cos(way) * lead], 5);
      tv.look = [p[0], p[1] + 0.3, p[2]]; tv.fov = 0.82;
    } else {
      // Pegada a la carrocería: se mueve con cada brinco.
      axes(c, M);
      const [w, h, l] = c.spec.size, on = (x: number, y: number, z: number): V3 => [p[0] + M[0]! * x + M[3]! * y + M[6]! * z, p[1] + M[1]! * x + M[4]! * y + M[7]! * z, p[2] + M[2]! * x + M[5]! * y + M[8]! * z], k = this.side;
      if (this.high < 0.6) { tv.eye = on(k * (w / 2 + 0.5), h * 0.32, -l * 0.3); tv.look = on(k * w * 0.35, h * 0.02, l * 1.2); } else { tv.eye = on(k * (w / 2 + 0.6), h * 0.5, l * 0.72); tv.look = on(0, h * 0.12, -l * 0.3); }
      tv.fov = 1.05;
    }
  }
}
/** Dónde quedó la cabina de transmisión, si la carrera tiene campamento. */
export const booth = (r: Race): { x: number; y: number; z: number; rot: number } | null => (r.camp.length > r.racers.length ? r.camp.at(-1)! : null);
