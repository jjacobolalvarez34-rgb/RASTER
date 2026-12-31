// DAKART: todo el sonido sale de código (WebAudio): motor, llantas, golpes, nitro y una batería
// acelerada que sube con la carrera. Recibe la hora de cada cosa, así que también sirve para grabar.

import { axes } from '../../../../packages/games/derrape/physics.ts';
import { LEVELS, nearby as standing, type Race, type RaceEvent } from '../../../../packages/games/derrape/race.ts';
import { clamp, rng } from '../../../../packages/games/derrape/util.ts';
import { engineLoop, gravel, POINTS, squeal } from './engine.ts';
import type { Bit } from './narrator.ts';
import { brush, glide, Place, seen, slow, type Ears } from './space.ts';

/** Cuánto chilla la caja de cada carro: los de carreras llevan piñones rectos. */
const WHINE: Record<string, number> = { colibri: 1, mula: 0.3, avispa: 1.1, sapo: 0.5, buitre: 0.45, toro: 0.35, cometa: 1.4, grillo: 0.8, lince: 0.95, tapir: 0.35, mamut: 0.3, condor: 0.7, zorro: 1.2, iguana: 0.8, armadillo: 0.6 };
/** Cuánto eco devuelve cada mapa. */
const ECHO: Record<string, number> = { canon: 0.5, ciudad: 0.5, refineria: 0.4, bosque: 0.24, selva: 0.24, volcan: 0.3 };
/** Cuánto rebota el motor propio alrededor de quien maneja. */
const RIM = 0.2;
const BPM = 174;
/** Raíz de cada mapa (Hz) y escala menor en semitonos. */
const ROOT: Record<string, number> = { bosque: 41.2, canon: 43.65, costa: 49, sal: 36.7, selva: 38.9, nieve: 46.25, refineria: 34.65, volcan: 32.7, ciudad: 41.2, nevado: 46.25, duna: 38.9 };
const SCALE = [0, 3, 5, 7, 10, 12, 15];

/** Gente que grita y aplaude a lo lejos: ruido que sube y baja como muchas voces a la vez. */
function cheer(rate: number): Float32Array<ArrayBuffer> {
  const n = rate * 4, out = new Float32Array(n), r = rng(11), voices = Array.from({ length: 14 }, () => ({ f: 190 + r() * 330, p: r() * 6.28, w: 1 + Math.floor(r() * 5), q: r() * 6.28 }));
  let low = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    low += (r() * 2 - 1 - low) * 0.4;
    let v = low * 0.5;
    // Cada voz da vueltas completas en los cuatro segundos: al repetirse no se nota el corte.
    for (const k of voices) { const loud = Math.max(0, Math.sin(6.2832 * k.w * t + k.q)); if (loud > 0) { const x = (Math.round(k.f * 4) * t + k.p + 0.012 * Math.sin(6.2832 * 18 * t + k.q)) % 1; v += (x * 2 - 1) * loud * loud * 0.09; } }
    out[i] = v;
  }
  return out;
}

interface Take { buf: AudioBuffer; rpm: number }
/** Un motor sonando: todos sus trozos giran a la vez, en fase, y se oyen los dos vecinos de las revoluciones que lleva. */
class Motor {
  private readonly tracks: { src: AudioBufferSourceNode; gain: GainNode; rpm: number; load: boolean }[] = [];
  private readonly points: number[];
  private readonly gain: GainNode;
  /** Dónde suena: sin lugar, suena en todo el centro (el propio). */
  readonly place: Place | null;
  private readonly to: AudioNode[];
  /** Hora en que se calló. Callado un rato se desconecta: ubicar el silencio también cuesta. */
  private off = 0;
  get heard(): boolean { return this.off === 0; }
  constructor(ctx: BaseAudioContext, readonly id: string, on: Take[], off: Take[], to: AudioNode[], placed: boolean) {
    const at = ctx.currentTime + 0.02;
    this.points = on.map((t) => t.rpm);
    this.gain = ctx.createGain(); this.gain.gain.value = 0;
    this.place = placed ? new Place(ctx, to) : null;
    this.to = this.place ? [this.place.in] : to;
    for (const n of this.to) this.gain.connect(n);
    for (const [takes, load] of [[on, true], [off, false]] as const) for (const t of takes) {
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      src.buffer = t.buf; src.loop = true; src.playbackRate.value = 1300 / t.rpm; gain.gain.value = 0;
      src.connect(gain).connect(this.gain);
      src.start(at);
      this.tracks.push({ src, gain, rpm: t.rpm, load });
    }
  }
  drive(rpm: number, load: number, vol: number, at: number, ease = 0.018): void {
    if (this.off < 0) for (const n of this.to) this.gain.connect(n);
    this.off = 0;
    const P = this.points;
    let k = 0;
    while (k < P.length - 2 && rpm > P[k + 1]!) k++;
    const u = clamp(Math.log(rpm / P[k]!) / Math.log(P[k + 1]! / P[k]!), 0, 1), both = this.tracks.length > P.length;
    this.tracks.forEach((t, n) => {
      const q = n % P.length, near = q === k ? (1 - u) ** 0.75 : q === k + 1 ? u ** 0.75 : 0;
      glide(t.src.playbackRate, rpm / t.rpm, at, ease);
      glide(t.gain.gain, near * (both ? (t.load ? load ** 0.7 : (1 - load) ** 0.7 * 0.75) : 1), at, 0.02);
    });
    glide(this.gain.gain, vol, at, 0.02);
  }
  hush(at: number): void {
    if (this.off < 0) return;
    if (!this.off) { this.off = at; glide(this.gain.gain, 0, at, 0.05); } else if (at - this.off > 0.5) { this.gain.disconnect(); this.off = -1; }
  }
  stop(): void { for (const t of this.tracks) t.src.stop(); this.gain.disconnect(); this.place?.close(); }
}

interface Word { s: AudioBufferSourceNode; g: GainNode; at: number; bit: Bit }
/** Cuántos rivales se oyen a la vez. Más no se distinguen, y cada uno cuesta. */
const HEARD = 3;
/** Hasta aquí la mezcla pasa igual; de aquí a 1 se dobla suave. Sin esto, los picos se recortan y el sonido revienta. */
const KNEE = 0.72;
export const soft = (x: number): number => { const a = Math.abs(x); return a <= KNEE ? x : Math.sign(x) * (KNEE + (0.98 - KNEE) * Math.tanh((a - KNEE) / (0.98 - KNEE))); };
/** Lo que se pasa de 1 también tiene que caber en la curva. */
const ROOM = 3;

/** Lo que falta por decir de una frase que se corta en el segundo `now`. */
export const left = (words: readonly Pick<Word, 'at' | 'bit'>[], now: number): Bit[] => words.map(({ at, bit }) => { const gone = Math.max(0, now - at); return { ...bit, from: bit.from + gone, long: bit.long - gone }; }).filter((b) => b.long > 0.05);

export class Sound {
  private readonly out: GainNode;
  private readonly fx: GainNode;
  private readonly song: GainNode;
  private readonly noise: AudioBuffer;
  private readonly motors: GainNode;
  /** Lo lejos que se oyen los carros: manejando, de lleno; en la transmisión, detrás de las voces. */
  private readonly yard: GainNode;
  private yardAt = 1;
  private readonly echo: GainNode;
  private readonly gears: { osc: OscillatorNode; gain: GainNode };
  private takes = new Map<string, Take>();
  private mine: Motor | null = null;
  private readonly others = new Map<string, Motor>();
  private readonly ax = new Float64Array(9);
  private job = 0;
  private load01 = 0;
  private gear = 1;
  private readonly loops: Record<'llanta' | 'tierra' | 'piedra' | 'viento' | 'nitro' | 'turbo' | 'ruge' | 'agua' | 'lluvia' | 'techo' | 'izq' | 'der', { gain: GainNode; cut: BiquadFilterNode }>;
  private readonly whistle: { osc: OscillatorNode; gain: GainNode };
  private puff = 0;
  private shift = 0;
  private step = 0;
  private nextStep = -1;
  private pattern: { bass: number[]; lead: number[]; root: number } = { bass: [], lead: [], root: 41.2 };
  heat = 0;
  /** En la transmisión se oye desde la cámara: dónde está y hacia dónde mira. */
  ear: { x: number; y: number; z: number; fx: number; fz: number } | null = null;
  /** Metros hasta el helicóptero, y dónde va. */
  heli = 1e9;
  chopper: readonly [number, number, number] | null = null;
  /** Hacia dónde mira la cámara. Con eso se sabe qué queda a un lado, atrás o encima. */
  look: { f: readonly number[]; u: readonly number[] } | null = null;
  private ears: Ears | null = null;
  /** Los lugares fijos: el escape, las llantas, el helicóptero, lo que persigue, el peligro y la gente. */
  private readonly spots: Record<'escape' | 'llantas' | 'heli' | 'cazador' | 'peligro' | 'gente' | 'capo' | 'cola' | 'izq' | 'der', Place>;
  /** El motor propio. Con ubicación se reparte: los graves al centro, el motor adelante, el escape atrás y su rebote alrededor. */
  private readonly own: GainNode;
  private readonly whole: GainNode;
  private readonly split: readonly AudioNode[];
  private readonly rim: GainNode;
  /** Cuánto llueve, de 0 a 1. */
  rain = 0;
  /** Para los golpes: cada uno toma el que sigue. */
  private readonly pool: Place[];
  private turn = 0;
  private crowd: { x: number; y: number; z: number }[] = [];
  private crowdOf: Race | null = null;
  private readonly round: Record<'peligro' | 'gente', { gain: GainNode; cut: BiquadFilterNode }>;
  private readonly chop: GainNode;
  /** Quien relata: va por encima de todo, y mientras habla lo demás baja un poco. */
  private readonly vox: GainNode;
  /** Por aquí pasa quien habla por el radio del carro: sin graves ni agudos, y un poco apretado. */
  private readonly ham: BiquadFilterNode;
  private words: Word[] = [];
  /** La cabina: cada quien un poco a su lado, y los dos en el mismo cuarto. */
  private readonly seats: readonly AudioNode[];
  /** La música de fondo de la transmisión, y su volumen, que baja mientras hablan. */
  private readonly bedOut: GainNode;
  private readonly bedDuck: GainNode;
  private tape: Promise<AudioBuffer> | null = null;
  private reel: AudioBuffer | null = null;
  private bedOn: AudioBufferSourceNode | null = null;
  private bedAt = 0;
  /** Lo que faltaba por decir cuando se detuvo. */
  private kept: Bit[] | null = null;
  /** La radio del carro: filtrada como un parlante, para dejarle los graves al motor. Mientras alguien relata, baja. */
  private readonly cab: GainNode;
  readonly radio: GainNode;

  constructor(readonly ctx: BaseAudioContext) {
    const c = ctx;
    this.out = c.createGain();
    const press = c.createDynamicsCompressor();
    press.threshold.value = -14; press.ratio.value = 5; press.attack.value = 0.004; press.release.value = 0.16;
    const trim = c.createGain(), top = c.createWaveShaper(), curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) curve[i] = soft(((i / (curve.length - 1)) * 2 - 1) * ROOM);
    top.curve = curve; trim.gain.value = 0.8 / ROOM;
    this.out.connect(press).connect(trim).connect(top).connect(c.destination);
    this.fx = c.createGain();
    this.song = c.createGain();
    this.fx.gain.value = 0.9; this.song.gain.value = 0.55;
    this.fx.connect(this.out); this.song.connect(this.out);
    this.vox = c.createGain(); this.vox.gain.value = 1.5; this.vox.connect(this.out);
    const seat = (side: number): AudioNode => { const p = c.createStereoPanner(); p.pan.value = side; p.connect(this.vox); return p; };
    this.seats = [seat(-0.16), seat(0.16)];
    this.bedOut = c.createGain(); this.bedDuck = c.createGain(); this.bedOut.gain.value = 0;
    this.bedOut.connect(this.bedDuck).connect(this.out);
    this.ham = c.createBiquadFilter(); this.ham.type = 'highpass'; this.ham.frequency.value = 420;
    const thin = c.createBiquadFilter(), mid = c.createBiquadFilter(), lift = c.createGain();
    thin.type = 'lowpass'; thin.frequency.value = 3400; mid.type = 'peaking'; mid.frequency.value = 1700; mid.gain.value = 6; lift.gain.value = 1.15;
    this.ham.connect(thin).connect(mid).connect(lift).connect(this.vox);
    this.radio = c.createGain(); this.cab = c.createGain(); this.radio.gain.value = 0;
    const low = c.createBiquadFilter(), high = c.createBiquadFilter();
    low.type = 'highpass'; low.frequency.value = 110; high.type = 'lowpass'; high.frequency.value = 9500;
    this.radio.connect(low).connect(high).connect(this.cab).connect(this.out);
    // Los motores van por su propio canal, el más fuerte de todos: grave que empuja el pecho, filo arriba, y apretado para que nunca se pierda.
    this.yard = c.createGain();
    this.motors = c.createGain(); this.motors.gain.value = 1.8;
    const deep = c.createBiquadFilter(), edge = c.createBiquadFilter(), tight = c.createDynamicsCompressor();
    deep.type = 'lowshelf'; deep.frequency.value = 130; deep.gain.value = 6;
    edge.type = 'peaking'; edge.frequency.value = 2300; edge.Q.value = 0.8; edge.gain.value = 3.5;
    tight.threshold.value = -16; tight.ratio.value = 3; tight.attack.value = 0.012; tight.release.value = 0.14;
    this.motors.connect(deep).connect(edge).connect(tight).connect(this.yard).connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0), r = rng(5);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;

    const osc = (type: OscillatorType): OscillatorNode => { const o = c.createOscillator(); o.type = type; o.frequency.value = 40; o.start(); return o; };
    const filter = (type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; slow(b.frequency, b.gain); return b; };
    const silent = (): GainNode => { const g = c.createGain(); g.gain.value = 0; return g; };
    const take = (data: Float32Array<ArrayBuffer>): AudioBuffer => { const b = c.createBuffer(1, data.length, c.sampleRate); b.copyToChannel(data, 0); return b; };
    // El aire libre: un eco corto y opaco, distinto en cada oído.
    const room = c.createConvolver(), len = Math.floor(c.sampleRate * 0.7), ir = c.createBuffer(2, len, c.sampleRate);
    for (let e = 0; e < 2; e++) { const o = ir.getChannelData(e); let lp = 0; for (let i = 0; i < len; i++) { lp += (r() * 2 - 1 - lp) * (0.45 - 0.35 * (i / len)); o[i] = i < c.sampleRate * 0.018 ? 0 : lp * Math.exp((-i / len) * 6); } }
    room.buffer = ir;
    this.echo = c.createGain(); this.echo.gain.value = 0.15;
    this.echo.connect(room).connect(this.fx);
    const whine = (type: OscillatorType): { osc: OscillatorNode; gain: GainNode } => { const o = osc(type), g = silent(); o.connect(g); this.nap(g, this.fx); return { osc: o, gain: g }; };
    // El motor propio, repartido alrededor. Los graves no se reparten: el oído no sabe de dónde vienen, y así siguen empujando.
    const part = (type: BiquadFilterType, f: number, vol: number, to: AudioNode): BiquadFilterNode => { const b = filter(type, f, 0.5), g = c.createGain(); g.gain.value = vol; b.connect(g).connect(to); return b; };
    this.own = c.createGain(); this.whole = c.createGain(); this.whole.connect(this.motors);
    const capo = new Place(c, [this.motors]), cola = new Place(c, [this.motors]), near = c.createConvolver(), n = Math.floor(c.sampleRate * 0.045), walls = c.createBuffer(2, n, c.sampleRate);
    // Rebotes en la lata y en el piso: unos pocos golpes, distintos en cada oído.
    for (let e = 0; e < 2; e++) { const o = walls.getChannelData(e); for (let i = 0; i < 14; i++) { const t = 0.0025 + 0.04 * (i / 14) ** 1.3 + r() * 0.0025; o[Math.min(n - 1, Math.floor(t * c.sampleRate))] = (r() < 0.5 ? -1 : 1) * Math.exp(-t * 48); } }
    near.buffer = walls; this.rim = c.createGain(); this.rim.gain.value = 0; near.connect(this.rim).connect(this.motors);
    // Repartido entre tantos lados se opaca: al de adelante se le devuelve el filo.
    const bright = filter('highshelf', 900); bright.gain.value = 8; bright.connect(capo.in);
    this.split = [part('lowpass', 210, 0.88, this.motors), part('highpass', 420, 0.7, bright), part('highpass', 420, 0.5, cola.in), part('highpass', 420, 1, near)];
    for (const to of this.split) this.own.connect(to);
    this.whistle = whine('sine');
    this.gears = whine('triangle');
    const spot = (): Place => new Place(c, [this.fx]);
    this.spots = { escape: spot(), llantas: spot(), heli: spot(), cazador: spot(), peligro: spot(), gente: spot(), capo, cola, izq: spot(), der: spot() };
    this.pool = Array.from({ length: 6 }, spot);
    const loop = (type: BiquadFilterType, f: number, q: number, buf = this.noise, to: AudioNode = this.fx): { gain: GainNode; cut: BiquadFilterNode } => {
      const s = c.createBufferSource(), b = filter(type, f, q), g = silent();
      s.buffer = buf; s.loop = true; s.start();
      s.connect(b).connect(g); this.nap(g, to);
      return { gain: g, cut: b };
    };
    // El viento y la lluvia rodean: cada oído oye los suyos. Las gotas del techo son golpecitos sueltos.
    const wide = c.createBuffer(2, c.sampleRate * 3, c.sampleRate), drops = c.createBuffer(2, c.sampleRate * 3, c.sampleRate);
    for (let e = 0; e < 2; e++) {
      const w = wide.getChannelData(e), o = drops.getChannelData(e);
      for (let i = 0; i < w.length; i++) w[i] = r() * 2 - 1;
      for (let k = 0; k < 420; k++) { const from = Math.floor(r() * o.length), k1 = 0.25 + r() ** 3 * 0.75, len = 90 + Math.floor(r() * 260); for (let i = 0; i < len; i++) o[(from + i) % o.length]! += (r() * 2 - 1) * k1 * Math.exp((-i / len) * 5); }
    }
    this.loops = { llanta: loop('bandpass', 1150, 0.7, take(squeal(c.sampleRate)), this.spots.llantas.in), tierra: loop('lowpass', 620, 0.6, this.noise, this.spots.llantas.in), piedra: loop('lowpass', 3000, 0.5, take(gravel(c.sampleRate)), this.spots.llantas.in), viento: loop('bandpass', 500, 0.5, wide), nitro: loop('bandpass', 1700, 0.8, this.noise, this.spots.escape.in), turbo: loop('bandpass', 3000, 5), ruge: loop('lowpass', 150, 1, this.noise, this.spots.cazador.in), agua: loop('highpass', 1500, 0.5, this.noise, this.spots.llantas.in), lluvia: loop('highpass', 1700, 0.4, wide), techo: loop('bandpass', 1500, 0.4, drops), izq: loop('bandpass', 700, 0.6, this.noise, this.spots.izq.in), der: loop('bandpass', 700, 0.6, this.noise, this.spots.der.in) };
    this.round = { peligro: loop('lowpass', 420, 0.9, this.noise, this.spots.peligro.in), gente: loop('bandpass', 950, 0.55, take(cheer(c.sampleRate)), this.spots.gente.in) };
    this.chop = this.blades(c);
  }

  /** Aspas: ruido grave cortado a golpes. */
  private blades(c: BaseAudioContext): GainNode {
    const s = c.createBufferSource(), low = c.createBiquadFilter(), beat = c.createGain(), lfo = c.createOscillator(), deep = c.createGain(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; low.type = 'lowpass'; low.frequency.value = 360; low.Q.value = 1.2;
    beat.gain.value = 0.5; lfo.type = 'sawtooth'; lfo.frequency.value = 13; deep.gain.value = 0.55; g.gain.value = 0;
    lfo.connect(deep).connect(beat.gain);
    s.connect(low).connect(beat).connect(g); this.nap(g, this.spots.heli.in);
    s.start(); lfo.start();
    return g;
  }

  /** Prepara los motores de la carrera: el del jugador completo y los rivales con menos trozos. `breathe` deja dibujar entre uno y otro. */
  /** Usa los motores que ya calculó otro sonido: hacerlos de nuevo toma segundos. */
  share(from: Sound): void { this.takes = from.takes; }
  async load(cars: string[], map: string, breathe: () => Promise<void>): Promise<void> {
    const job = ++this.job, c = this.ctx, mine = cars[0]!;
    this.echo.gain.value = ECHO[map] ?? 0.13;
    const get = async (id: string, points: number[], load: boolean): Promise<Take[]> => {
      const list: Take[] = [];
      for (const p of points) {
        const key = `${id}${p}${load}`;
        let t = this.takes.get(key);
        if (!t) {
          const l = engineLoop(id, p, load, c.sampleRate), buf = c.createBuffer(1, l.data.length, c.sampleRate);
          buf.copyToChannel(l.data, 0);
          this.takes.set(key, (t = { buf, rpm: l.rpm }));
          await breathe();
        }
        list.push(t);
      }
      return list;
    };
    if (this.mine?.id !== mine) {
      const on = await get(mine, POINTS, true), off = await get(mine, POINTS, false);
      if (job !== this.job) return;
      this.mine?.stop();
      this.mine = new Motor(c, mine, on, off, [this.own, this.echo], false);
    }
    const ids = new Set(cars.slice(1));
    for (const [id, m] of this.others) if (!ids.has(id)) { m.stop(); this.others.delete(id); }
    for (const id of ids) {
      if (this.others.has(id)) continue;
      const on = await get(id, [1900, 3700, 6100], true);
      if (job !== this.job) return;
      const m = new Motor(c, id, on, [], [this.motors, this.echo], true);
      m.place!.flat(!this.deep);
      this.others.set(id, m);
    }
  }

  private deep = true;
  private heard = HEARD;
  private vol = 1;
  /** El equipo no alcanza: un solo rival, sin eco ni ubicación. Suena más sencillo, pero no revienta. */
  light(): void { this.heard = 1; this.echo.disconnect(); this.space(false); }
  /** Sonido con ubicación (adelante, atrás, arriba y abajo) o solo a los lados. */
  space(on: boolean): void {
    on &&= this.heard > 1;
    this.deep = on;
    this.own.disconnect();
    for (const n of on ? this.split : [this.whole]) this.own.connect(n);
    for (const p of [...Object.values(this.spots), ...this.pool]) p.flat(!on);
    for (const m of this.others.values()) m.place!.flat(!on);
  }
  /** Por dónde sale algo que suena una vez, ahí donde pasa. */
  private there(x: number, y: number, z: number, at: number): AudioNode {
    if (!this.ears) return this.fx;
    const p = this.pool[(this.turn = (this.turn + 1) % this.pool.length)]!;
    p.aim(this.ears, x, y, z, at);
    return p.in;
  }
  /** Oídos: en el carro mirando a donde mira la cámara, o donde esté la cámara en la transmisión. */
  private listen(c: { x: number; y: number; z: number }): Ears {
    const e = this.ear, a = this.ax, f = this.look?.f ?? (e ? [e.fx, 0, e.fz] : [a[6]!, a[7]!, a[8]!]), u = this.look?.u ?? (e ? [0, 1, 0] : [a[3]!, a[4]!, a[5]!]);
    return (this.ears = seen(e ? [e.x, e.y, e.z] : [c.x, c.y + 0.7, c.z], f, u));
  }
  /** Lo que se mueve en la pista y la gente: suena lo más cercano de cada cosa. */
  private nearby(r: Race, at: number): void {
    const E = this.ears!, far = (x: number, y: number, z: number): number => Math.hypot(x - E.p[0]!, y - E.p[1]!, z - E.p[2]!);
    let best = 90, px = 0, py = 0, pz = 0, fast = 0, big = 1;
    for (const h of r.hazards) {
      if (!h.live || Math.abs(h.x - E.p[0]!) + Math.abs(h.z - E.p[2]!) > 220) continue;
      if (h.kind === 'geiser' || h.kind === 'ola') { const d = far(h.x, h.y, h.z); if (h.power > 0.05 && d < best) { best = d; px = h.x; py = h.y; pz = h.z; fast = 22 * h.power; big = 0.5; } continue; }
      for (const b of h.balls) { if (b.gone || b.y < -900) continue; const d = far(b.x, b.y, b.z); if (d < best) { best = d; px = b.x; py = b.y; pz = b.z; fast = Math.hypot(b.vx, b.vy, b.vz); big = b.r; } }
      for (const b of h.blocks) { if (b.y < -900) continue; const d = far(b.x, b.y, b.z); if (d < best) { best = d; px = b.x; py = b.y; pz = b.z; fast = Math.hypot(b.vx, b.vz); big = 1.4; } }
    }
    const R = this.round;
    if (best < 90) this.spots.peligro.aim(E, px, py, pz, at);
    this.set(R.peligro.gain.gain, best < 90 ? (0.95 * clamp(fast / 14, 0, 1) * (1 - best / 90) ** 2) / (1 + best / 30) : 0, at, 0.08);
    this.set(R.peligro.cut.frequency, 230 + 380 / Math.max(0.5, big) + fast * 9, at, 0.08);
    if (this.crowdOf !== r) {
      this.crowdOf = r;
      this.crowd = r.arrival ? r.arrival.all.filter((s) => s.what === 'porra') : r.track.props.filter((p) => p.kind === 'publico');
    }
    let near = 70, who = null;
    for (const s of this.crowd) { const d = far(s.x, s.y, s.z); if (d < near) { near = d; who = s; } }
    if (who) this.spots.gente.aim(E, who.x, who.y + 1.2, who.z, at);
    this.set(R.gente.gain.gain, who ? (0.5 * (1 - near / 70) ** 1.6) / (1 + near / 40) : 0, at, 0.12);
  }

  /** Árboles, piedras, postes y casas zumban al pasarles cerca, cada uno en su oído. */
  private passing(r: Race, E: Ears, v: number, at: number): void {
    const sum = [0, 0], px = [0, 0], py = [0, 0], pz = [0, 0];
    if (v > 11) for (const list of standing(r.track, r.racers[0]!.car, [], null)) for (const p of list) {
      const x = p.x - E.p[0]!, z = p.z - E.p[2]!;
      if (Math.abs(x) > 12 || Math.abs(z) > 12 || r.broken.has(p)) continue;
      const side = x * E.r[0]! + z * E.r[2]!, ahead = x * E.f[0]! + z * E.f[2]!, k = brush(Math.max(0, Math.abs(side) - p.r), ahead, v, p.r), e = side > 0 ? 1 : 0;
      sum[e]! += k; px[e]! += p.x * k; py[e]! += (p.y + 1.2) * k; pz[e]! += p.z * k;
    }
    for (const [e, id] of (['izq', 'der'] as const).entries()) {
      const k = Math.min(1.2, sum[e]!), l = this.loops[id];
      if (k > 0.01) this.spots[id].aim(E, px[e]! / sum[e]!, py[e]! / sum[e]!, pz[e]! / sum[e]!, at);
      this.set(l.gain.gain, k * 0.9, at, 0.022);
      this.set(l.cut.frequency, 380 + v * 13 + k * 260, at, 0.03);
    }
  }

  private mutedAll = false;
  private dimmed = 1;
  mute(on: boolean): void { this.mutedAll = on; this.level(0.02); }
  /** Baja todo el juego mientras un amigo habla. */
  dim(v: number): void { if (v !== this.dimmed) { this.dimmed = v; this.level(0.15); } }
  private level(ease: number): void { this.out.gain.setTargetAtTime(this.mutedAll ? 0 : this.dimmed, this.ctx.currentTime, ease); }
  /** Dice una frase, con el nombre adelante si lo trae. Si alguien seguía hablando, se le va la voz de a poco. */
  narrate(bits: readonly Bit[]): void {
    this.shush(0.3);
    const now = this.ctx.currentTime;
    let at = now + 0.03;
    for (const bit of bits) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = bit.buf; s.connect(g).connect(bit.radio ? this.ham : bit.seat === undefined ? this.vox : this.seats[bit.seat]!); s.start(at, bit.from, bit.long); this.words.push({ s, g, at, bit }); at += bit.long + (bit.rest ?? 0.06); }
    // Los motores no vuelven entre una frase y la respuesta: si suben y bajan a cada rato, la conversación suena cortada.
    for (const [g, low, full] of [[this.motors, 0.75, 1.5], [this.fx, 0.5, 0.9], [this.cab, 0.35, 1], [this.bedDuck, 0.5, 1]] as const) { g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(low, now, 0.09); g.gain.setTargetAtTime(full, at + 0.6, 0.6); }
  }
  /** Detiene a quien narra a media palabra, y al soltarlo sigue desde ahí. */
  hold(on: boolean): void {
    if (on) {
      const rest = left(this.words, this.ctx.currentTime);
      if (this.kept || !this.words.length) return;
      this.shush();
      this.kept = rest.length ? rest : null;
    } else if (this.kept) this.narrate(this.kept);
  }
  shush(fade = 0.05): void {
    this.kept = null;
    if (!this.words.length) return;
    const now = this.ctx.currentTime;
    for (const { s, g } of this.words) { try { g.gain.setTargetAtTime(0, now, fade / 3); s.stop(now + fade); } catch { /* ya había terminado */ } }
    this.words = [];
    for (const [g, full] of [[this.motors, 1.5], [this.fx, 0.9], [this.cab, 1], [this.bedDuck, 1]] as const) { g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(full, now + 0.25, 0.4); }
  }
  /** En la transmisión completa los motores quedan atrás. Se puede pedir en cada cuadro. */
  behind(on: boolean): void {
    const v = on ? 0.2 : 1;
    if (v !== this.yardAt) this.yard.gain.setTargetAtTime(this.yardAt = v, this.ctx.currentTime, 0.12);
  }
  /** La música de fondo de la transmisión: qué tan fuerte (0 la quita). Se puede pedir en cada cuadro. */
  bed(v: number): void {
    if (v === this.bedAt) return;
    const now = this.ctx.currentTime;
    if (v > 0 && !this.bedOn) {
      this.tape ??= fetch(new URL('fondo.mp3', location.href)).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b));
      // Mientras baja no se marca como pedida: el cuadro siguiente vuelve a preguntar.
      void this.tape.then((b) => { this.reel = b; }).catch(() => { this.bedAt = v; });
      if (!this.reel) return;
      // El archivo trae medio segundo de más a cada lado: la vuelta, de 48 pulsos, se da por dentro.
      const s = this.bedOn = this.ctx.createBufferSource();
      s.buffer = this.reel; s.loop = true; s.loopStart = 0.5; s.loopEnd = 29.3; s.connect(this.bedOut); s.start(now + 0.05, 0.5);
    }
    this.bedAt = v;
    this.bedOut.gain.cancelScheduledValues(now);
    this.bedOut.gain.setTargetAtTime(v, now, v ? 0.5 : 0.25);
    if (!v && this.bedOn) { this.bedOn.stop(now + 1.5); this.bedOn = null; }
  }
  /** Un reproductor de archivos conectado a la radio. */
  plug(): HTMLAudioElement {
    const el = new Audio();
    (this.ctx as AudioContext).createMediaElementSource(el).connect(this.radio);
    return el;
  }
  /** El ruido de mover el dial. */
  dial(): void {
    const at = this.ctx.currentTime + 0.005;
    this.hit(at, 0.22, 'bandpass', 900, 0.35, this.fx, 2.5, 4200);
    this.tone(at + 0.03, 0.16, 'sine', 2300, 700, 0.035, this.fx);
  }
  /** Baja la música sola (menús) o la deja plena. */
  music(v: number, at = this.ctx.currentTime): void {
    this.vol = v;
    this.song.gain.setTargetAtTime(v, at, 0.2);
  }
  /** Cada mapa arma su propio bajo y su propia melodía. */
  tune(map: string, seed: number): void {
    const r = rng(seed * 31 + map.length * 977 + map.charCodeAt(0));
    const bass: number[] = [], lead: number[] = [];
    for (let i = 0; i < 64; i++) {
      const bar = Math.floor(i / 16), base = [0, 0, 3, r() < 0.5 ? -2 : 5][bar]!;
      bass.push(i % 16 === 0 || r() < 0.46 ? base + (r() < 0.2 ? 12 : r() < 0.18 ? 7 : 0) : -99);
      lead.push(r() < 0.34 ? base + 24 + SCALE[Math.floor(r() * SCALE.length)]! : -99);
    }
    for (let i = 32; i < 48; i++) lead[i] = lead[i - 32]!;
    this.pattern = { bass, lead, root: ROOT[map] ?? 41.2 };
    this.step = 0;
    this.nextStep = -1;
  }

  /** Los ruidos continuos y por dónde salen. `off`: desde cuándo están en silencio; -1, desconectado. */
  private readonly naps = new Map<AudioParam, { g: GainNode; to: AudioNode; off: number }>();
  /** Un ruido continuo empieza dormido: conectado y en silencio, cuesta casi lo mismo que sonando. */
  private nap(g: GainNode, to: AudioNode): void { this.naps.set(g.gain, { g, to, off: -1 }); }
  private set(p: AudioParam, v: number, at: number, t = 0.03): void {
    const n = this.naps.get(p);
    if (n) {
      if (v < 0.0008) {
        v = 0;
        if (n.off < 0) return;
        if (!n.off) n.off = at; else if (at - n.off > Math.max(0.5, t * 8)) { n.g.disconnect(); n.off = -1; return; }
      } else { if (n.off < 0) n.g.connect(n.to); n.off = 0; }
    }
    glide(p, v, at, t);
  }
  /** La gente en la premiación, de 0 a 1. */
  ovation = 0;
  /** El motor y los ruidos continuos, según cómo va el carro. */
  update(r: Race | null, at: number, playing: boolean): void {
    const L = this.loops;
    if (!r || !playing) {
      for (const m of [this.mine, ...this.others.values()]) m?.hush(at);
      for (const g of [this.gears.gain, L.llanta.gain, L.tierra.gain, L.piedra.gain, L.viento.gain, L.nitro.gain, L.turbo.gain, L.ruge.gain, L.agua.gain, L.lluvia.gain, L.techo.gain, L.izq.gain, L.der.gain, this.whistle.gain, this.chop, this.round.peligro.gain]) this.set(g.gain, 0, at, 0.05);
      this.set(this.round.gente.gain.gain, this.ovation, at, 0.35);
      return;
    }
    // Desde una cámara lejana, el carro propio suena según a cuánto está y cambia de tono al pasar.
    const me = r.racers[0]!, c = me.car, ear = this.ear, gone = ear ? Math.hypot(c.x - ear.x, c.y - ear.y, c.z - ear.z) : 0, by = ear ? (1.5 * clamp(1 - gone / 260, 0, 1)) / (1 + gone / 16) : 1, bend = ear && gone > 1 ? clamp(1 - (c.vx * (c.x - ear.x) + c.vz * (c.z - ear.z)) / gone / 340, 0.85, 1.15) : 1;
    axes(c, this.ax);
    const E = this.listen(c), A = this.ax, tail = c.spec.size[2] / 2, v0 = Math.hypot(c.vx, c.vz);
    if (this.chopper) this.spots.heli.aim(E, ...this.chopper, at);
    // El motor va adelante y el escape atrás, cada uno a su lado, como en un carro de verdad.
    const from = (side: number, up: number, front: number): [number, number, number] => [c.x + A[0]! * side + A[3]! * up + A[6]! * front, c.y + A[1]! * side + A[4]! * up + A[7]! * front, c.z + A[2]! * side + A[5]! * up + A[8]! * front];
    this.spots.capo.aim(E, ...from(0.75, 0.1, tail * 0.85), at);
    this.spots.cola.aim(E, ...from(-0.95, -0.1, -tail), at);
    this.set(this.rim.gain, ear ? 0.12 : RIM, at, 0.1);
    this.passing(r, E, ear ? 0 : v0, at);
    this.set(L.lluvia.gain.gain, this.rain * 0.05, at, 0.3);
    this.set(L.techo.gain.gain, ear ? 0 : this.rain * 0.3, at, 0.3);
    this.spots.escape.aim(E, c.x - A[6]! * tail, c.y - A[7]! * tail, c.z - A[8]! * tail, at);
    // Lo que persigue viene por la vía, de atrás.
    if (r.chaser?.on) { const d = Math.max(4, c.s - r.chaser.s); this.spots.cazador.aim(E, c.x - A[6]! * d, c.y, c.z - A[8]! * d, at); }
    this.nearby(r, at);
    this.set(this.chop.gain, 1.5 * clamp(1 - this.heli / 190, 0, 1) ** 2, at, 0.15);
    const on = (me.down > 0 || me.out ? 0 : 1) * by, v = Math.abs(c.speed), cut = c.shift > 0;
    // Al cambiar se corta el gas un instante; contra el tope de vueltas el motor tartamudea.
    const limit = c.rpm > 7200 && me.input.gas > 0.5 && !cut, choke = limit && at % 0.09 < 0.045;
    this.load01 += ((cut || choke ? 0 : clamp(Math.max(me.input.gas, c.boost * 0.9), 0, 1)) - this.load01) * (cut || choke ? 0.8 : 0.35);
    const load = this.load01, high = clamp(c.rpm / 7400, 0, 1);
    this.mine?.drive(clamp(c.rpm, 1100, 7600) * bend, load, on * (0.62 + 0.5 * high) * (0.6 + 0.4 * load) * (cut ? 0.7 : 1) * (1 + c.boost * 0.15), at);
    this.set(this.gears.osc.frequency, 60 + v * 27, at, 0.03);
    this.set(this.gears.gain.gain, on * 0.011 * WHINE[c.spec.id]! * clamp(v / 14, 0, 1) * (cut ? 0.2 : 0.55 + 0.45 * load), at);
    if (on && c.gear !== this.gear) { this.hit(at, 0.05, 'bandpass', 420, 0.5, this.fx, 1.1, 160); this.hit(at + 0.035, 0.03, 'bandpass', 2100, 0.13, this.fx, 2); }
    if (on && choke && Math.random() < 0.25) this.crack(at, 0.22);
    // Turbo: aire que silba y sube con la carga, soplido entrecortado al soltar y estallidos en el escape. El compresor del Buitre chilla con las vueltas.
    // Se queda por debajo de los 5.000 Hz, donde el motor lo tapa: más arriba va solo y perfora, aunque suene bajito.
    const tb = c.spec.turbo, belt = tb.lag < 0.3;
    const pitch = belt ? 900 + c.rpm * 0.4 : 1700 + c.turbo * 2200 + c.rpm * 0.1, blow = belt ? load * high : c.turbo * c.turbo * load;
    this.set(this.whistle.osc.frequency, pitch, at, 0.05);
    this.set(L.turbo.cut.frequency, pitch, at, 0.05);
    this.set(L.turbo.gain.gain, on * 0.05 * blow, at, 0.05);
    this.set(this.whistle.gain.gain, on * (belt ? 0.012 : 0.006) * blow, at, 0.05);
    if (on && c.puff > 0.85 && this.puff < 0.5) {
      if (!belt) for (let i = 0, t = at, gap = 0.03; i < 6; i++, t += gap, gap *= 1.16) this.hit(t, 0.045 + i * 0.006, 'bandpass', 2900 - i * 260, 0.34 - i * 0.045, this.fx, 0.9, 1100);
      if (tb.hold > 0.3) for (let i = 0, t = at + 0.07; i < 4; i++, t += 0.05 + Math.random() * 0.09) this.crack(t, 0.5 - i * 0.07);
    } else if (on && cut && this.shift <= 0 && c.gear > this.gear && c.rpm > 5200) this.crack(at + 0.03, 0.42);
    this.puff = c.puff; this.shift = c.shift; this.gear = c.gear;
    let slide = 0, dirt = 0, water = 0, wl = 0, wf = 0, ww = 0.001;
    for (const w of c.wheels) {
      if (!w.on) continue;
      const hard = clamp(w.slip - 0.7, 0, 1.6), k = 0.1 + hard, q = c.wheels.indexOf(w);
      // De qué lado patina: las llantas van de a dos, izquierda y derecha, primero las de adelante.
      wl += k * (q % 2 ? -1 : 1); wf += k * (q < 2 ? 1 : -1); ww += k;
      if (w.surface === 'asfalto' || w.surface === 'metal') slide += hard;
      else if (w.surface === 'agua') water += 0.3;
      else dirt += clamp(v / 40, 0, 1) * 0.5 + hard * 0.5;
    }
    { const sl = (wl / ww) * c.spec.size[0], sf = (wf / ww) * tail; this.spots.llantas.aim(E, c.x + A[0]! * sl + A[6]! * sf - A[3]! * 0.5, c.y + A[1]! * sl + A[7]! * sf - A[4]! * 0.5, c.z + A[2]! * sl + A[8]! * sf - A[5]! * 0.5, at); }
    this.set(L.llanta.gain.gain, on * clamp(slide * 0.07, 0, 0.15) * clamp(v / 8, 0, 1), at);
    this.set(L.llanta.cut.frequency, 900 + v * 9 + slide * 70, at);
    this.set(L.tierra.gain.gain, on * clamp(dirt * 0.03, 0, 0.075), at);
    this.set(L.piedra.gain.gain, on * clamp(dirt * 0.035, 0, 0.09), at);
    this.set(L.piedra.cut.frequency, 1100 + v * 90, at);
    this.set(L.tierra.cut.frequency, 300 + v * 22, at);
    this.set(L.agua.gain.gain, on * clamp(water * 0.08, 0, 0.1) * clamp(v / 12, 0, 1), at);
    this.set(L.viento.gain.gain, clamp((v - 16) / 60, 0, 1) * 0.09 + (c.air > 0.15 ? 0.05 : 0), at);
    this.set(L.viento.cut.frequency, 350 + v * 14, at);
    this.set(L.nitro.gain.gain, on * c.boost * 0.16, at);
    this.set(L.ruge.gain.gain, r.chaser?.on ? clamp(1 - (c.s - r.chaser.s) / 110, 0, 1) * 0.9 : 0, at, 0.1);
    // Cada rival suena con su motor: el más cercano de cada carro, desde su lado y con el tono que cambia al cruzarse.
    const hx = ear?.x ?? c.x, hz = ear?.z ?? c.z, hvx = ear ? 0 : c.vx, hvz = ear ? 0 : c.vz, most = ear ? 220 : 80;
    const close: { m: Motor; o: typeof c; near: number; rank: number }[] = [];
    for (const [id, m] of this.others) {
      let near = 1e9, o = null;
      for (let n = 1; n < r.racers.length; n++) { const a = r.racers[n]!, q = Math.hypot(a.car.x - hx, a.car.z - hz); if (a.car.spec.id === id && a.down <= 0 && !a.out && q < near) { near = q; o = a.car; } }
      // El que ya suena lleva ventaja: dos carros parejos no se quitan el turno a cada rato.
      if (!o || near > most) m.hush(at); else close.push({ m, o, near, rank: m.heard ? near * 0.8 - 2 : near });
    }
    close.sort((a, b) => a.rank - b.rank);
    for (const [n, { m, o, near }] of close.entries()) {
      if (n >= this.heard) { m.hush(at); continue; }
      const dx = o.x - hx, dz = o.z - hz, away = near > 1 ? ((o.vx - hvx) * dx + (o.vz - hvz) * dz) / near : 0;
      m.place!.aim(E, o.x, o.y, o.z, at);
      m.drive(clamp(o.rpm, 1100, 7600) * clamp(1 - away / 340, 0.85, 1.15), 1, (1.25 * clamp(1 - near / most, 0, 1) ** 2) / (1 + near / 16), at, 0.03);
    }
    const lead = clamp((v - 14) / 30, 0, 1), danger = r.chaser?.on ? clamp(1 - (c.s - r.chaser.s) / 80, 0, 1) : 0, late = clamp(c.s / r.finishS, 0, 1);
    this.heat = clamp(0.25 + lead * 0.35 + danger * 0.3 + late * 0.35 + c.boost * 0.2, 0, 1) * (LEVELS[r.level] ? 1 : 1);
  }

  /** Programa la música que falta hasta `until`. */
  play(until: number): void {
    // Sin volumen no se programa ninguna nota.
    if (!this.vol) { this.nextStep = -1; return; }
    const dt = 60 / BPM / 4;
    if (this.nextStep < 0 || until - this.nextStep > 1) this.nextStep = until - 0.1;
    while (this.nextStep < until) {
      this.beat(this.step, this.nextStep, dt);
      this.step = (this.step + 1) % 64;
      this.nextStep += dt * (this.step % 2 ? 1.04 : 0.96);
    }
  }
  private hit(at: number, len: number, type: BiquadFilterType, f: number, vol: number, to: AudioNode, q = 0.8, end = f): void {
    const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; b.type = type; b.Q.value = q; slow(b.frequency);
    b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(Math.max(30, end), at + len);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + len);
    s.connect(b).connect(g).connect(to);
    s.start(at, Math.random() * 1.2, len + 0.02);
  }
  private tone(at: number, len: number, type: OscillatorType, f: number, end: number, vol: number, to: AudioNode, cut = 0): void {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(Math.max(15, end), at + len);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + len);
    if (cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; slow(b.frequency); b.frequency.setValueAtTime(cut, at); b.frequency.exponentialRampToValueAtTime(Math.max(80, cut * 0.25), at + len); b.Q.value = 5; o.connect(b).connect(g); } else o.connect(g);
    g.connect(to);
    o.start(at); o.stop(at + len + 0.02);
  }
  private beat(i: number, at: number, dt: number): void {
    const h = this.heat, s = this.song, q = i % 16, P = this.pattern, note = (n: number): number => P.root * 2 ** (n / 12);
    if (q === 0 || q === 10 || (h > 0.6 && q === 7) || (h > 0.85 && i % 32 === 30)) this.tone(at, 0.2, 'sine', 170, 42, 1, s);
    if (q === 4 || q === 12 || (h > 0.7 && (q === 15 || q === 9))) { const v = q === 4 || q === 12 ? 0.6 : 0.2; this.hit(at, 0.15, 'bandpass', 1900, v, s, 0.6); this.tone(at, 0.09, 'triangle', 240, 150, v * 0.7, s); }
    if (h > 0.3 && i % 2 === 0) this.hit(at, q % 4 === 2 ? 0.09 : 0.03, 'highpass', 8200, q % 4 === 2 ? 0.2 : 0.11, s);
    else if (h > 0.65) this.hit(at, 0.02, 'highpass', 9500, 0.08, s);
    const b = P.bass[i]!;
    if (b > -50) { this.tone(at, dt * 2.2, 'sawtooth', note(b), note(b), 0.34, s, 260 + h * 1500); this.tone(at, dt * 2, 'square', note(b) * 1.007, note(b), 0.13, s, 200 + h * 900); }
    const l = P.lead[i]!;
    if (l > -50 && h > 0.5) for (const k of [0.995, 1.006]) this.tone(at, dt * 1.7, 'sawtooth', note(l) * k, note(l) * k, 0.055 * h, s, 1400 + h * 2600);
    if (i === 0 && h > 0.55) this.hit(at, 1.1, 'highpass', 5200, 0.22, s);
  }

  /** Se rompe un vidrio: el chasquido seco, la lluvia de pedazos y unos cuantos que siguen sonando al caer. */
  glass(k: number, x: number, z: number, r: Race, at: number): void {
    const me = r.racers[0]!.car, v = clamp(1 - Math.hypot(x - me.x, z - me.z) / 45, 0, 1) ** 1.6 * (0.35 + 0.65 * k);
    if (v < 0.03) return;
    const f = this.there(x, me.y + 0.4, z, at);
    this.hit(at, 0.05, 'highpass', 2600, 0.75 * v, f, 0.7, 5200);
    this.hit(at + 0.015, 0.22 + 0.3 * k, 'bandpass', 5200, 0.42 * v, f, 1.1, 7600);
    for (let i = 0, n = 3 + Math.round(k * 9); i < n; i++) { const t = at + 0.04 + Math.random() ** 1.7 * 0.75, q = 2400 + Math.random() * 4600; this.tone(t, 0.05 + Math.random() * 0.09, 'sine', q, q * 0.985, 0.075 * v, f); }
  }

  on(e: RaceEvent, r: Race, at: number): void {
    const me = r.racers[0]!.car, near = (x: number, z: number, d = 70): number => clamp(1 - Math.hypot(x - me.x, z - me.z) / d, 0, 1) ** 1.6;
    // Lo que tiene lugar suena desde ahí; lo demás, en el centro.
    const n0 = e.type === 'peligro' ? e.noise : 'x' in e ? e : null, f = n0 && near(n0.x, n0.z, 120) > 0 ? this.there(n0.x, n0.y, n0.z, at) : this.fx;
    switch (e.type) {
      case 'cuenta': this.tone(at, e.n ? 0.16 : 0.6, 'square', e.n ? 440 : 880, e.n ? 430 : 870, 0.16, f, 3000); break;
      case 'choque': { const k = near(e.x, e.z, 45) * clamp(e.hard / 14, 0.12, 1); if (k < 0.03) break; this.hit(at, 0.24, 'lowpass', 1500 + e.hard * 160, 0.9 * k, f, 0.8, 180); this.tone(at, 0.14, 'triangle', 130, 45, 0.7 * k, f); for (const [i, n] of [230, 517, 890].entries()) this.tone(at, 0.22 - i * 0.05, 'triangle', n * (0.9 + Math.random() * 0.2), n * 0.8, 0.22 * k, f); if (e.hard > 6) { this.hit(at + 0.02, 0.4, 'highpass', 3800, 0.24 * k, f, 0.7, 6000); for (let i = 0; i < 6; i++) this.hit(at + 0.05 + Math.random() * 0.4, 0.03, 'bandpass', 3000 + Math.random() * 4000, 0.2 * k, f, 4); } break; }
      // El suelo: un trueno que viene de abajo y tarda en irse.
      case 'temblor': this.hit(at, 2.6, 'lowpass', 190, 1.1 * e.force, f, 0.7, 60); this.tone(at, 2.2, 'triangle', 44, 26, 0.8 * e.force, f); this.hit(at + 0.5, 2.4, 'lowpass', 120, 0.8 * e.force, f, 0.7, 45); break;
      case 'pincha': this.hit(at, 0.12, 'lowpass', 900, 1.2, f, 0.8, 200); this.hit(at + 0.05, 1.3, 'highpass', 2200, 0.5, f, 0.8, 900); break;
      case 'quema': { const k = near(e.x, e.z, 45); if (k > 0.05) this.hit(at, 0.7, 'highpass', 2600, 0.3 * k, f, 0.7, 5200); break; }
      case 'explota': this.blast(at, Math.max(0.15, near(e.x, e.z, 120)), f); break;
      case 'taller': {
        // Llave de impacto: ráfaga de golpes de metal, y cada tanto un martillazo a la lata.
        const n = e.left % 3 === 0 ? 0 : 13;
        for (let i = 0; i < n; i++) { this.hit(at + 0.1 + i * 0.032, 0.02, 'bandpass', 2500 + (i % 2) * 500, 0.3, f, 5); this.tone(at + 0.1 + i * 0.032, 0.03, 'sawtooth', 190 + i * 5, 180, 0.07, f, 1500); }
        if (!n) for (const t of [0.05, 0.36, 0.62]) { this.hit(at + t, 0.05, 'highpass', 2200, 0.35, f, 0.8); for (const [i, q] of [523, 1290, 2150].entries()) this.tone(at + t, 0.3 - i * 0.08, 'triangle', q, q * 0.985, 0.15 - i * 0.04, f); }
        break;
      }
      case 'reparado': for (const [i, n] of [330, 440, 554, 880].entries()) { this.hit(at + i * 0.09, 0.05, 'bandpass', 3200, 0.35, f, 3, 2400); this.tone(at + i * 0.09, 0.2, 'triangle', n, n, 0.2, f); } break;
      case 'gasolina': for (let i = 0; i < 2; i++) this.tone(at + i * 0.22, 0.14, 'square', e.empty ? 330 : 620, e.empty ? 300 : 620, 0.1, f, 2600); break;
      case 'derribo': for (const [i, n] of [660, 880, 1320].entries()) this.tone(at + i * 0.07, 0.18, 'square', n, n, 0.12, f, 4000); break;
      case 'recoge': for (const [i, n] of (e.kind === 'nitro' ? [520, 780, 1170] : [440, 554, 660]).entries()) this.tone(at + i * 0.05, 0.14, 'triangle', n, n * 1.01, 0.2, f); break;
      case 'rompe': this.hit(at, 0.16, 'bandpass', e.kind === 'cono' ? 900 : 1500, 0.6 * near(e.x, e.z, 50), f, 0.7, 400); break;
      case 'parte': {
        const k = near(e.x, e.z, 90);
        if (k < 0.03) break;
        this.hit(at, 0.05, 'highpass', 1400, 0.9 * k, f, 0.7);
        this.tone(at, 0.2, 'sine', 120, 38, 0.9 * k, f);
        if (e.what === 'metal') for (const [i, n] of [413, 1130, 1870, 2960].entries()) this.tone(at, 0.9 - i * 0.16, 'sine', n, n * 0.985, (0.2 - i * 0.035) * k, f);
        else for (let i = 0, t = at + 0.02; i < 9; i++, t += 0.015 + Math.random() * 0.06) this.hit(t, 0.03 + Math.random() * 0.04, 'bandpass', 700 + Math.random() * 1900, 0.55 * k * (1 - i / 11), f, 1.6, 350);
        this.hit(at + 1.1, 0.4, 'lowpass', 420, 0.5 * k * Math.min(1.4, e.size), f, 0.7, 70);
        break;
      }
      case 'multa': if (!e.who) for (let i = 0; i < 2; i++) this.tone(at + i * 0.2, 0.16, 'square', 240 - i * 60, 230 - i * 60, 0.16, f, 1800); break;
      case 'rescate': for (const [i, n] of [330, 440, 554, 880].entries()) this.tone(at + i * 0.09, 0.2, 'triangle', n, n, 0.2, f); break;
      case 'varado': case 'fuera': if (e.who === 0) { this.tone(at, 1.8, 'sawtooth', 150, 28, 0.3, this.motors, 900); this.hit(at + 0.1, 1.6, 'bandpass', 3400, 0.22, f, 0.5, 1500); } break;
      case 'roce': this.hit(at, 0.34, 'bandpass', 700, 0.5, f, 1.2, 2600); break;
      case 'salto': this.tone(at, 0.14, 'sine', 95, 38, 0.6, f); this.hit(at, 0.12, 'lowpass', 500, 0.4, f); break;
      case 'moja': this.hit(at, 0.7, 'bandpass', 900, 0.8, f, 0.5, 2600); break;
      case 'peligro': { const n = e.noise, k = near(n.x, n.z, 110); if (k < 0.02) break; if (n.what === 'pisa') { this.tone(at, 0.4, 'sine', 80, 24, 1 * k, f); this.hit(at, 0.35, 'lowpass', 320, 0.9 * k, f, 0.8, 60); } else if (n.what === 'cae') this.blast(at, k * 0.8, f); else if (n.what === 'pasa') { this.tone(at, 1.1, 'sawtooth', 311, 305, 0.16 * k, f, 1800); this.tone(at, 1.1, 'sawtooth', 370, 364, 0.14 * k, f, 1800); } else if (n.what === 'sale') this.hit(at, 0.8, 'bandpass', 300, 0.6 * k, f, 0.6, n.kind === 'geiser' ? 1700 : 160); break; }
      case 'alcanza': this.blast(at, 1); break;
      case 'meta': for (const [i, n] of [392, 523, 659, 784].entries()) this.tone(at + i * 0.1, 0.5, 'sawtooth', n, n, 0.13, f, 3600); break;
      default: break;
    }
  }
  private crack(at: number, k: number): void {
    // Gasolina que se quema en el tubo: chasquido seco, cuerpo grave y el eco del lugar.
    this.hit(at, 0.022, 'highpass', 1800, k * 0.7, this.spots.escape.in, 0.6);
    this.hit(at, 0.09, 'lowpass', 2600, k, this.spots.escape.in, 1.1, 200);
    this.hit(at, 0.09, 'lowpass', 2600, k * 1.6, this.echo, 0.8, 200);
    this.tone(at, 0.07, 'sine', 170, 55, k * 0.7, this.spots.escape.in);
  }
  private blast(at: number, k: number, to: AudioNode = this.fx): void {
    this.hit(at, 1.3, 'lowpass', 2600, 1.1 * k, to, 0.6, 60);
    this.tone(at, 0.6, 'sine', 100, 22, 1.1 * k, to);
    this.hit(at + 0.05, 0.6, 'highpass', 2600, 0.24 * k, to, 0.5);
  }
  /** Lo que canta el copiloto: cada seña con su dibujo, y las de los lados suenan de ese lado. */
  call(s: 'izq' | 'der' | 'dale' | 'frena' | 'ojo'): void {
    const at = this.ctx.currentTime + 0.005, pan = this.ctx.createStereoPanner();
    pan.pan.value = s === 'izq' ? -0.85 : s === 'der' ? 0.85 : 0;
    pan.connect(this.fx);
    for (const [n, f] of { izq: [740, 740], der: [740, 740], dale: [620, 930], frena: [520, 330], ojo: [990, 990, 990] }[s].entries()) this.tone(at + n * 0.1, 0.085, 'square', f, f, 0.16, pan, 4200);
    setTimeout(() => pan.disconnect(), 900);
  }
  /** Toques del menú. */
  tick(kind: 'mueve' | 'entra' | 'no'): void {
    const at = this.ctx.currentTime + 0.005;
    if (kind === 'mueve') this.tone(at, 0.05, 'square', 660, 640, 0.07, this.fx, 3000);
    else if (kind === 'entra') { this.tone(at, 0.09, 'square', 520, 780, 0.1, this.fx, 4000); this.hit(at, 0.1, 'lowpass', 900, 0.3, this.fx); } else this.tone(at, 0.14, 'square', 160, 120, 0.12, this.fx, 900);
  }
}
