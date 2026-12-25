// DERRAPE: todo el sonido sale de código (WebAudio): motor, llantas, golpes, nitro y una batería
// acelerada que sube con la carrera. Recibe la hora de cada cosa, así que también sirve para grabar.

import { LEVELS, type Race, type RaceEvent } from '../../../../packages/games/derrape/race.ts';
import { clamp, rng } from '../../../../packages/games/derrape/util.ts';

const VOICE: Record<string, number> = { colibri: 1.06, mula: 0.72, avispa: 1.18, sapo: 1, buitre: 0.8, toro: 0.55, cometa: 1.5 };
const BPM = 174;
/** Raíz de cada mapa (Hz) y escala menor en semitonos. */
const ROOT: Record<string, number> = { bosque: 41.2, canon: 43.65, costa: 49, sal: 36.7, selva: 38.9, nieve: 46.25, refineria: 34.65, volcan: 32.7, ciudad: 41.2 };
const SCALE = [0, 3, 5, 7, 10, 12, 15];

export class Sound {
  private readonly out: GainNode;
  private readonly fx: GainNode;
  private readonly song: GainNode;
  private readonly noise: AudioBuffer;
  private readonly engine: { osc: OscillatorNode[]; cut: BiquadFilterNode; gain: GainNode };
  private readonly rival: { osc: OscillatorNode; cut: BiquadFilterNode; gain: GainNode };
  private readonly loops: Record<'llanta' | 'tierra' | 'viento' | 'nitro' | 'ruge' | 'agua', { gain: GainNode; cut: BiquadFilterNode }>;
  private readonly whistle: { osc: OscillatorNode; gain: GainNode };
  private puff = 0;
  private shift = 0;
  private step = 0;
  private nextStep = -1;
  private pattern: { bass: number[]; lead: number[]; root: number } = { bass: [], lead: [], root: 41.2 };
  heat = 0;

  constructor(readonly ctx: BaseAudioContext) {
    const c = ctx;
    this.out = c.createGain();
    const press = c.createDynamicsCompressor();
    press.threshold.value = -14; press.ratio.value = 5; press.attack.value = 0.004; press.release.value = 0.16;
    this.out.connect(press).connect(c.destination);
    this.fx = c.createGain();
    this.song = c.createGain();
    this.fx.gain.value = 0.9; this.song.gain.value = 0.55;
    this.fx.connect(this.out); this.song.connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0), r = rng(5);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;

    const osc = (type: OscillatorType): OscillatorNode => { const o = c.createOscillator(); o.type = type; o.frequency.value = 40; o.start(); return o; };
    const filter = (type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const silent = (): GainNode => { const g = c.createGain(); g.gain.value = 0; return g; };
    const drive = c.createWaveShaper(), curve = new Float32Array(257);
    for (let i = 0; i < 257; i++) curve[i] = Math.tanh((i / 128 - 1) * 3);
    drive.curve = curve;
    const all = [osc('sawtooth'), osc('square'), osc('sawtooth'), osc('triangle')], cut = filter('lowpass', 800, 1.4), gain = silent();
    [0.4, 0.3, 0.16, 0.5].forEach((v, i) => { const g = c.createGain(); g.gain.value = v; all[i]!.connect(g).connect(drive); });
    drive.connect(cut).connect(gain).connect(this.fx);
    this.engine = { osc: all, cut, gain };
    const ro = osc('sawtooth'), rc = filter('lowpass', 600), rg = silent();
    ro.connect(rc).connect(rg).connect(this.fx);
    this.rival = { osc: ro, cut: rc, gain: rg };
    const wo = osc('triangle'), wg = silent();
    wo.connect(wg).connect(this.fx);
    this.whistle = { osc: wo, gain: wg };
    const loop = (type: BiquadFilterType, f: number, q: number): { gain: GainNode; cut: BiquadFilterNode } => {
      const s = c.createBufferSource(), b = filter(type, f, q), g = silent();
      s.buffer = this.noise; s.loop = true; s.start();
      s.connect(b).connect(g).connect(this.fx);
      return { gain: g, cut: b };
    };
    this.loops = { llanta: loop('bandpass', 1150, 7), tierra: loop('lowpass', 620, 0.6), viento: loop('bandpass', 500, 0.5), nitro: loop('bandpass', 1700, 0.8), ruge: loop('lowpass', 110, 1), agua: loop('highpass', 1500, 0.5) };
  }

  mute(on: boolean): void {
    this.out.gain.setTargetAtTime(on ? 0 : 1, this.ctx.currentTime, 0.02);
  }
  /** Baja la música sola (menús) o la deja plena. */
  music(v: number, at = this.ctx.currentTime): void {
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

  private set(p: AudioParam, v: number, at: number, t = 0.03): void {
    p.setTargetAtTime(v, at, t);
  }
  /** El motor y los ruidos continuos, según cómo va el carro. */
  update(r: Race | null, at: number, playing: boolean): void {
    const L = this.loops;
    if (!r || !playing) {
      for (const g of [this.engine.gain, this.rival.gain, L.llanta.gain, L.tierra.gain, L.viento.gain, L.nitro.gain, L.ruge.gain, L.agua.gain, this.whistle.gain]) this.set(g.gain, 0, at, 0.05);
      return;
    }
    const me = r.racers[0]!, c = me.car, on = me.down > 0 ? 0 : 1, load = 0.45 + 0.55 * me.input.gas, f = (c.rpm / 60) * 1.7 * VOICE[c.spec.id]!, v = Math.abs(c.speed);
    [1, 0.5, 1.503, 0.25].forEach((k, i) => this.set(this.engine.osc[i]!.frequency, f * k, at, 0.02));
    this.set(this.engine.cut.frequency, 300 + c.rpm * 0.34 * load + c.boost * 900, at);
    this.set(this.engine.gain.gain, on * (0.1 + 0.1 * load) * (c.shift > 0 ? 0.5 : 1), at);
    // Turbo: silbido que sube con la carga, soplido al soltar y estallidos en el escape. El compresor del Buitre chilla con las vueltas.
    const tb = c.spec.turbo, belt = tb.lag < 0.3;
    this.set(this.whistle.osc.frequency, belt ? 700 + c.rpm * 0.42 : 1900 + c.turbo * 5200 + c.rpm * 0.12, at, 0.05);
    this.set(this.whistle.gain.gain, on * (belt ? 0.016 * load : 0.03 * c.turbo * c.turbo * load), at, 0.05);
    if (on && c.puff > 0.85 && this.puff < 0.5) {
      if (!belt) { this.hit(at, 0.34, 'bandpass', 3400, 0.5, this.fx, 0.7, 1300); this.hit(at + 0.03, 0.2, 'highpass', 5200, 0.22, this.fx, 0.6); }
      if (tb.hold > 0.3) for (let i = 0, t = at + 0.07; i < 4; i++, t += 0.05 + Math.random() * 0.09) this.crack(t, 0.5 - i * 0.07);
    } else if (on && c.shift > 0 && this.shift <= 0 && c.turbo > 0.7) this.crack(at + 0.02, 0.4);
    this.puff = c.puff; this.shift = c.shift;
    let slide = 0, dirt = 0, water = 0;
    for (const w of c.wheels) {
      if (!w.on) continue;
      const hard = clamp(w.slip - 0.7, 0, 1.6);
      if (w.surface === 'asfalto' || w.surface === 'metal') slide += hard;
      else if (w.surface === 'agua') water += 0.3;
      else dirt += clamp(v / 40, 0, 1) * 0.5 + hard * 0.5;
    }
    this.set(L.llanta.gain.gain, on * clamp(slide * 0.11, 0, 0.3) * clamp(v / 8, 0, 1), at);
    this.set(L.llanta.cut.frequency, 900 + v * 9 + slide * 70, at);
    this.set(L.tierra.gain.gain, on * clamp(dirt * 0.1, 0, 0.34), at);
    this.set(L.tierra.cut.frequency, 300 + v * 22, at);
    this.set(L.agua.gain.gain, on * clamp(water * 0.16, 0, 0.2) * clamp(v / 12, 0, 1), at);
    this.set(L.viento.gain.gain, clamp((v - 12) / 60, 0, 1) * 0.22 + (c.air > 0.15 ? 0.09 : 0), at);
    this.set(L.viento.cut.frequency, 350 + v * 14, at);
    this.set(L.nitro.gain.gain, on * c.boost * 0.26, at);
    this.set(L.ruge.gain.gain, r.chaser?.on ? clamp(1 - (c.s - r.chaser.s) / 110, 0, 1) * 0.9 : 0, at, 0.1);
    let near = 1e9, who = 1;
    r.racers.forEach((a, n) => { if (!n) return; const q = Math.hypot(a.car.x - c.x, a.car.z - c.z); if (q < near) { near = q; who = n; } });
    const o = r.racers[who];
    if (o) {
      const close = clamp(1 - near / 34, 0, 1), doppler = 1 + clamp((c.speed - o.car.speed) * Math.sign(o.car.s - c.s) * 0.003, -0.1, 0.1);
      this.set(this.rival.osc.frequency, (o.car.rpm / 60) * 1.7 * VOICE[o.car.spec.id]! * doppler, at);
      this.set(this.rival.gain.gain, close * close * 0.13, at);
      this.set(this.rival.cut.frequency, 400 + close * 1500, at);
    }
    const lead = clamp((v - 14) / 30, 0, 1), danger = r.chaser?.on ? clamp(1 - (c.s - r.chaser.s) / 80, 0, 1) : 0, late = clamp(c.s / r.finishS, 0, 1);
    this.heat = clamp(0.25 + lead * 0.35 + danger * 0.3 + late * 0.35 + c.boost * 0.2, 0, 1) * (LEVELS[r.level] ? 1 : 1);
  }

  /** Programa la música que falta hasta `until`. */
  play(until: number): void {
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
    s.buffer = this.noise; b.type = type; b.Q.value = q;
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
    if (cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(cut, at); b.frequency.exponentialRampToValueAtTime(Math.max(80, cut * 0.25), at + len); b.Q.value = 5; o.connect(b).connect(g); } else o.connect(g);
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

  on(e: RaceEvent, r: Race, at: number): void {
    const f = this.fx, me = r.racers[0]!.car, near = (x: number, z: number, d = 70): number => clamp(1 - Math.hypot(x - me.x, z - me.z) / d, 0, 1) ** 1.6;
    switch (e.type) {
      case 'cuenta': this.tone(at, e.n ? 0.16 : 0.6, 'square', e.n ? 440 : 880, e.n ? 430 : 870, 0.16, f, 3000); break;
      case 'choque': { const k = near(e.x, e.z, 45) * clamp(e.hard / 14, 0.12, 1); if (k < 0.03) break; this.hit(at, 0.24, 'lowpass', 1500 + e.hard * 160, 0.9 * k, f, 0.8, 180); this.tone(at, 0.14, 'triangle', 130, 45, 0.7 * k, f); if (e.hard > 6) this.hit(at + 0.02, 0.4, 'highpass', 3800, 0.24 * k, f, 0.7, 6000); break; }
      case 'explota': this.blast(at, Math.max(0.15, near(e.x, e.z, 120))); break;
      case 'derribo': for (const [i, n] of [660, 880, 1320].entries()) this.tone(at + i * 0.07, 0.18, 'square', n, n, 0.12, f, 4000); break;
      case 'recoge': for (const [i, n] of (e.kind === 'nitro' ? [520, 780, 1170] : [440, 554, 660]).entries()) this.tone(at + i * 0.05, 0.14, 'triangle', n, n * 1.01, 0.2, f); break;
      case 'rompe': this.hit(at, 0.16, 'bandpass', e.kind === 'cono' ? 900 : 1500, 0.6 * near(e.x, e.z, 50), f, 0.7, 400); break;
      case 'roce': this.hit(at, 0.34, 'bandpass', 700, 0.5, f, 1.2, 2600); break;
      case 'salto': this.tone(at, 0.14, 'sine', 95, 38, 0.6, f); this.hit(at, 0.12, 'lowpass', 500, 0.4, f); break;
      case 'moja': this.hit(at, 0.7, 'bandpass', 900, 0.8, f, 0.5, 2600); break;
      case 'peligro': { const n = e.noise, k = near(n.x, n.z, 110); if (k < 0.02) break; if (n.what === 'pisa') { this.tone(at, 0.4, 'sine', 80, 24, 1 * k, f); this.hit(at, 0.35, 'lowpass', 320, 0.9 * k, f, 0.8, 60); } else if (n.what === 'cae') this.blast(at, k * 0.8); else if (n.what === 'pasa') { this.tone(at, 1.1, 'sawtooth', 311, 305, 0.16 * k, f, 1800); this.tone(at, 1.1, 'sawtooth', 370, 364, 0.14 * k, f, 1800); } else if (n.what === 'sale') this.hit(at, 0.8, 'bandpass', 300, 0.6 * k, f, 0.6, n.kind === 'geiser' ? 1700 : 160); break; }
      case 'alcanza': this.blast(at, 1); break;
      case 'meta': for (const [i, n] of [392, 523, 659, 784].entries()) this.tone(at + i * 0.1, 0.5, 'sawtooth', n, n, 0.13, f, 3600); break;
      default: break;
    }
  }
  private crack(at: number, k: number): void {
    this.hit(at, 0.07, 'lowpass', 3200, k, this.fx, 0.9, 260);
    this.tone(at, 0.06, 'square', 150, 60, k * 0.4, this.fx, 900);
  }
  private blast(at: number, k: number): void {
    this.hit(at, 1.3, 'lowpass', 2600, 1.1 * k, this.fx, 0.6, 60);
    this.tone(at, 0.6, 'sine', 100, 22, 1.1 * k, this.fx);
    this.hit(at + 0.05, 0.6, 'highpass', 2600, 0.24 * k, this.fx, 0.5);
  }
  /** Toques del menú. */
  tick(kind: 'mueve' | 'entra' | 'no'): void {
    const at = this.ctx.currentTime + 0.005;
    if (kind === 'mueve') this.tone(at, 0.05, 'square', 660, 640, 0.07, this.fx, 3000);
    else if (kind === 'entra') { this.tone(at, 0.09, 'square', 520, 780, 0.1, this.fx, 4000); this.hit(at, 0.1, 'lowpass', 900, 0.3, this.fx); } else this.tone(at, 0.14, 'square', 160, 120, 0.12, this.fx, 900);
  }
}
