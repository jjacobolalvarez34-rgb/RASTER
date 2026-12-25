// Sonidos de la pantalla, sintetizados con Web Audio: sin archivos (no pesa y funciona sin internet).
// Qué suena con cada evento del juego se decide en funciones puras (trazoSounds, estelaSounds) que se prueban aparte.

import type { EstelaEventView, OrugaEventView, TrazoEventView, TrazoWeapon } from '@raster/shared';

export type SfxName =
  | 'swordSwing'
  | 'bowShot'
  | 'pistolShot'
  | 'shotgunShot'
  | 'smgShot'
  | 'rocketShot'
  | 'grenadeThrow'
  | 'blast'
  | 'empty'
  // Obstáculos de TRAZO (2026-12-14)
  | 'debrisFall'
  | 'logRoll'
  | 'fireJet'
  | 'hit'
  | 'kill'
  | 'bruteKill'
  | 'heroDown'
  | 'heroBack'
  | 'transfer'
  | 'pickup'
  | 'life'
  | 'wave'
  | 'won'
  | 'lost'
  | 'count'
  | 'go'
  | 'crash'
  | 'orb'
  | 'roundWin'
  | 'matchWin'
  // ORUGA (2026-12-14)
  | 'cannonShot'
  | 'tankDown'
  | 'beamZap'
  | 'waterRise'
  // RISCO
  | 'riscoJump'
  | 'riscoAirJump'
  | 'riscoWallJump'
  | 'riscoLand'
  | 'riscoDash'
  | 'riscoFragment'
  | 'riscoCrystal'
  | 'riscoDie'
  | 'riscoSplash'
  | 'riscoRoom'
  | 'riscoFinish';

/** Cuántas veces puede sonar lo mismo en un mismo cuadro (si caen 6 sombras juntas, no suenan 6 golpes encima). */
const MAX_PER_FRAME: Partial<Record<SfxName, number>> = { kill: 2, hit: 2, swordSwing: 2, bowShot: 2, pistolShot: 2, smgShot: 1, blast: 2, crash: 2, orb: 2 };

function capped(names: SfxName[]): SfxName[] {
  const count = new Map<SfxName, number>();
  return names.filter((n) => {
    const c = (count.get(n) ?? 0) + 1;
    count.set(n, c);
    return c <= (MAX_PER_FRAME[n] ?? 1);
  });
}

const SWING: Record<TrazoWeapon, SfxName> = {
  espada: 'swordSwing',
  arco: 'bowShot',
  pistola: 'pistolShot',
  escopeta: 'shotgunShot',
  subfusil: 'smgShot',
  bazuca: 'rocketShot',
  granada: 'grenadeThrow',
};

/** Sonidos de un cuadro de TRAZO. */
export function trazoSounds(events: readonly TrazoEventView[]): SfxName[] {
  const out: SfxName[] = [];
  for (const e of events) {
    if (e.type === 'swing') out.push(SWING[e.weapon] ?? 'swordSwing');
    else if (e.type === 'hit') out.push('hit');
    else if (e.type === 'kill') out.push(e.kind === 'bruto' ? 'bruteKill' : 'kill');
    else if (e.type === 'heroDown') out.push('heroDown');
    else if (e.type === 'heroBack') out.push('heroBack');
    else if (e.type === 'transfer') out.push('transfer');
    else if (e.type === 'pickup') out.push('pickup');
    else if (e.type === 'blast') out.push('blast');
    else if (e.type === 'empty') out.push('empty');
    else if (e.type === 'break') out.push('debrisFall');
    else if (e.type === 'obstacle') out.push(e.kind === 'escombro' ? 'debrisFall' : e.kind === 'tronco' ? 'logRoll' : 'fireJet');
    else if (e.type === 'crash') out.push('crash');
    else if (e.type === 'life') out.push('life');
    else if (e.type === 'wave') out.push('wave');
    else if (e.type === 'won') out.push('won');
    else if (e.type === 'lost') out.push('lost');
  }
  return capped(out);
}

/** Sonidos de un cuadro de ORUGA. */
export function orugaSounds(events: readonly OrugaEventView[]): SfxName[] {
  const out: SfxName[] = [];
  for (const e of events) {
    if (e.type === 'fire') out.push(e.weapon === 'rayo' ? 'beamZap' : 'cannonShot');
    else if (e.type === 'crater') out.push('blast');
    else if (e.type === 'hit') out.push('hit');
    else if (e.type === 'destroyed') out.push('tankDown');
    else if (e.type === 'beam') out.push('beamZap');
    else if (e.type === 'crate') out.push('debrisFall');
    else if (e.type === 'pickup') out.push('pickup');
    else if (e.type === 'power' || e.type === 'swap') out.push('transfer');
    else if (e.type === 'shield') out.push('orb');
    else if (e.type === 'round') out.push('go');
    else if (e.type === 'roundOver') out.push('roundWin');
    else if (e.type === 'over') out.push('matchWin');
    else if (e.type === 'sudden') out.push('waterRise');
  }
  return capped(out);
}

/** Sonidos de un cuadro de Estela. */
export function estelaSounds(events: readonly EstelaEventView[]): SfxName[] {
  const out: SfxName[] = [];
  for (const e of events) {
    if (e.type === 'roundStart') out.push('count');
    else if (e.type === 'go') out.push('go');
    else if (e.type === 'crash') out.push('crash');
    else if (e.type === 'orb') out.push('orb');
    else if (e.type === 'drop') out.push('transfer');
    else if (e.type === 'roundWin') out.push('roundWin');
    else if (e.type === 'matchWin') out.push('matchWin');
  }
  return capped(out);
}

/** Sonidos de un paso de RISCO (eventos de packages/games/risco: salto, dash, fragmento…). */
export function riscoSounds(events: readonly string[]): SfxName[] {
  const map: Record<string, SfxName> = {
    jump: 'riscoJump',
    doubleJump: 'riscoAirJump',
    wallJump: 'riscoWallJump',
    land: 'riscoLand',
    dash: 'riscoDash',
    fragment: 'riscoFragment',
    crystal: 'riscoCrystal',
    die: 'riscoDie',
    splash: 'riscoSplash',
    room: 'riscoRoom',
    finish: 'riscoFinish',
    // Mundo abierto (D-066): el hongo suena como un salto alto; el sello como el cristal; la puerta, como llegar.
    bounce: 'riscoAirJump',
    seal: 'riscoCrystal',
    gate: 'riscoFinish',
    // Subida con marea: la marea que empieza a subir suena como el agua de ORUGA; sin vidas, como morir.
    tide: 'waterRise',
    gameOver: 'riscoDie',
    // La torre: el refugio suena como un cristal; el bloque que se quiebra, como una caída.
    zone: 'riscoCrystal',
    broken: 'riscoLand',
  };
  return capped(events.flatMap((e) => (map[e] ? [map[e]] : [])));
}

/** Dónde se guarda "sonido sí o no". Es la misma clave para la pantalla y para los juegos
 *  invitados (mismo origen): si cambia en uno, los demás se enteran por el evento `storage`. */
export const STORE_KEY = 'raster-sonido';

/** Altavoz de la pantalla. Se crea al primer sonido; si el navegador lo deja en pausa, despierta con la primera tecla o toque. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  muted: boolean;
  /** Para las pruebas: lo último que sonó. */
  readonly played: SfxName[] = [];

  constructor() {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORE_KEY);
    } catch {
      /* sin almacenamiento: con sonido */
    }
    this.muted = saved === 'no' || new URLSearchParams(location.search).has('silencio');
    // El primer toque es en el menú: el audio se arma ahí, y no con el primer disparo (era un tirón de ~140 ms en plena partida).
    const wake = () => void (this.muted ? this.ctx : this.ensure())?.resume().catch(() => {});
    window.addEventListener('keydown', wake);
    window.addEventListener('pointerdown', wake);
    // Otro documento (la pantalla o un juego invitado) cambió el sonido: seguirlo sin volver a guardar.
    window.addEventListener('storage', (e) => {
      if (e.key === STORE_KEY) this.apply(e.newValue === 'no');
    });
  }

  private apply(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  /** Lluvia de fondo (ruido suave filtrado) de 0 a 1; sin sonido o en 0, nada. */
  setAmbience(level: number): void {
    const v = Math.max(0, Math.min(1, level));
    if (!this.ambience) {
      if (v < 0.02 || this.muted) return;
      const ctx = this.ensure();
      if (!ctx || ctx.state !== 'running' || !this.noiseBuf) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1400;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g).connect(this.master!);
      src.start();
      this.ambience = g;
    }
    if (this.ctx) this.ambience.gain.setTargetAtTime(v * 0.05, this.ctx.currentTime, 0.5);
  }
  private ambience: GainNode | null = null;

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(STORE_KEY, muted ? 'no' : 'si');
    } catch {
      /* nada */
    }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  playAll(names: readonly SfxName[]): void {
    for (const n of names) this.play(n);
  }

  play(name: SfxName): void {
    this.played.push(name);
    if (this.played.length > 50) this.played.splice(0, this.played.length - 50);
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.005;
    switch (name) {
      case 'swordSwing':
        this.noise(t, 0.12, 0.35, 'bandpass', 3200, 900);
        break;
      // Disparos (2026-12-14): golpe seco de ruido con un tono que cae; cada arma con su cuerpo.
      case 'pistolShot':
        this.noise(t, 0.09, 0.42, 'bandpass', 2600, 800);
        this.tone(t, 300, 90, 'square', 0.06, 0.14);
        break;
      case 'shotgunShot':
        this.noise(t, 0.26, 0.55, 'lowpass', 2600, 260);
        this.tone(t, 150, 45, 'sawtooth', 0.18, 0.22);
        this.noise(t + 0.22, 0.05, 0.12, 'bandpass', 1800);
        break;
      case 'smgShot':
        this.noise(t, 0.05, 0.3, 'bandpass', 3200, 1400);
        this.tone(t, 420, 160, 'square', 0.035, 0.08);
        break;
      case 'rocketShot':
        this.noise(t, 0.45, 0.35, 'bandpass', 900, 2400);
        this.tone(t, 90, 220, 'sawtooth', 0.4, 0.12);
        break;
      case 'grenadeThrow':
        this.noise(t, 0.12, 0.18, 'highpass', 2200);
        this.tone(t + 0.04, 900, 1300, 'triangle', 0.05, 0.05);
        break;
      case 'blast':
        this.noise(t, 0.7, 0.6, 'lowpass', 1600, 90);
        this.tone(t, 70, 28, 'sine', 0.6, 0.45);
        break;
      case 'debrisFall':
        // Silbido que baja: algo viene cayendo.
        this.tone(t, 1400, 500, 'sine', 0.5, 0.06);
        break;
      case 'logRoll':
        this.noise(t, 1.2, 0.22, 'lowpass', 260, 180);
        this.tone(t, 60, 55, 'triangle', 1.1, 0.14);
        break;
      case 'fireJet':
        this.noise(t, 0.9, 0.38, 'bandpass', 700, 1600);
        this.tone(t, 110, 80, 'sawtooth', 0.5, 0.06);
        break;
      case 'empty':
        this.tone(t, 1800, 1800, 'square', 0.02, 0.06);
        this.tone(t + 0.06, 1500, 1500, 'square', 0.02, 0.05);
        break;
      case 'bowShot':
        this.tone(t, 180, 120, 'triangle', 0.18, 0.28);
        this.noise(t + 0.02, 0.1, 0.12, 'highpass', 4000);
        break;
      case 'hit':
        this.tone(t, 220, 90, 'square', 0.07, 0.18);
        this.noise(t, 0.06, 0.3, 'bandpass', 2400);
        break;
      case 'kill':
        this.noise(t, 0.25, 0.4, 'bandpass', 1500, 400);
        [880, 1320, 1760].forEach((f, i) => this.tone(t + 0.03 + i * 0.035, f, f * 0.7, 'square', 0.05, 0.06));
        break;
      case 'bruteKill':
        this.tone(t, 110, 40, 'sawtooth', 0.5, 0.35);
        this.noise(t, 0.45, 0.5, 'lowpass', 1200, 200);
        break;
      case 'heroDown':
        this.tone(t, 440, 70, 'sawtooth', 0.6, 0.25);
        this.noise(t, 0.3, 0.25, 'lowpass', 800, 200);
        break;
      case 'heroBack':
        [392, 523, 659].forEach((f, i) => this.tone(t + i * 0.07, f, f, 'triangle', 0.12, 0.16));
        break;
      case 'transfer':
        this.tone(t, 600, 1400, 'sine', 0.15, 0.12);
        break;
      case 'pickup':
        this.tone(t, 660, 660, 'square', 0.06, 0.1);
        this.tone(t + 0.07, 990, 990, 'square', 0.08, 0.1);
        break;
      case 'life':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(t + i * 0.08, f, f, 'triangle', 0.14, 0.16));
        break;
      case 'wave':
        this.tone(t, 90, 45, 'sine', 0.4, 0.45);
        this.noise(t, 0.3, 0.2, 'lowpass', 600);
        this.tone(t + 0.15, 330, 660, 'sawtooth', 0.35, 0.08);
        break;
      case 'won':
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(t + i * 0.12, f, f, 'square', i === 5 ? 0.5 : 0.11, 0.12));
        break;
      case 'lost':
        [392, 349, 311, 262].forEach((f, i) => this.tone(t + i * 0.2, f, f * 0.98, 'triangle', 0.22, 0.16));
        break;
      case 'count':
        this.tone(t, 660, 660, 'sine', 0.12, 0.16);
        break;
      case 'go':
        this.tone(t, 990, 990, 'square', 0.22, 0.14);
        break;
      case 'crash':
        this.noise(t, 0.35, 0.45, 'lowpass', 2200, 300);
        this.tone(t, 160, 50, 'sawtooth', 0.3, 0.2);
        break;
      case 'orb':
        this.tone(t, 880, 1320, 'sine', 0.1, 0.14);
        break;
      case 'roundWin':
        [659, 784, 988].forEach((f, i) => this.tone(t + i * 0.09, f, f, 'triangle', 0.16, 0.16));
        break;
      case 'cannonShot':
        // Golpe grave y seco: un cañón, no una pistola.
        this.tone(t, 120, 45, 'sine', 0.3, 0.4);
        this.noise(t, 0.18, 0.28, 'lowpass', 1200, 200);
        break;
      case 'tankDown':
        this.noise(t, 1, 0.55, 'lowpass', 1400, 60);
        this.tone(t, 90, 24, 'sawtooth', 0.8, 0.25);
        break;
      case 'beamZap':
        this.tone(t, 1800, 300, 'sawtooth', 0.25, 0.1);
        break;
      case 'waterRise':
        // Aviso que sube lento: viene el agua.
        this.tone(t, 180, 360, 'triangle', 1.2, 0.14);
        this.noise(t, 1.4, 0.12, 'lowpass', 500, 900);
        break;
      case 'matchWin':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(t + i * 0.11, f, f, 'square', i === 4 ? 0.6 : 0.12, 0.12));
        break;
      // RISCO: suaves y cortos (se oyen cientos de veces por partida).
      case 'riscoJump':
        this.tone(t, 300, 520, 'triangle', 0.09, 0.07);
        break;
      case 'riscoAirJump':
        this.tone(t, 420, 760, 'triangle', 0.1, 0.07);
        this.noise(t, 0.08, 0.04, 'highpass', 3000);
        break;
      case 'riscoWallJump':
        this.noise(t, 0.05, 0.08, 'bandpass', 1400);
        this.tone(t, 340, 560, 'triangle', 0.08, 0.06);
        break;
      case 'riscoLand':
        this.noise(t, 0.06, 0.07, 'lowpass', 700, 200);
        break;
      case 'riscoDash':
        this.noise(t, 0.16, 0.12, 'bandpass', 900, 2600);
        break;
      case 'riscoFragment':
        this.tone(t, 988, 988, 'sine', 0.08, 0.08);
        this.tone(t + 0.06, 1319, 1319, 'sine', 0.14, 0.08);
        break;
      case 'riscoCrystal':
        this.tone(t, 660, 1320, 'sine', 0.18, 0.09);
        this.tone(t + 0.04, 990, 1980, 'sine', 0.16, 0.05);
        break;
      case 'riscoDie':
        this.noise(t, 0.3, 0.16, 'lowpass', 1600, 200);
        this.tone(t, 330, 90, 'triangle', 0.3, 0.1);
        break;
      case 'riscoSplash':
        this.noise(t, 0.25, 0.12, 'bandpass', 1800, 500);
        break;
      case 'riscoRoom':
        [392, 523, 659].forEach((f, i) => this.tone(t + i * 0.08, f, f, 'sine', 0.18, 0.07));
        break;
      case 'riscoFinish':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(t + i * 0.12, f, f, 'triangle', i === 4 ? 0.7 : 0.14, 0.1));
        break;
    }
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
    } catch {
      return null;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    // Un compresor suave para que muchos golpes juntos no saturen.
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    this.master.connect(comp).connect(this.ctx.destination);
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  private tone(at: number, f1: number, f2: number, type: OscillatorType, dur: number, vol: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, at);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(this.master!);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  private noise(at: number, dur: number, vol: number, kind: BiquadFilterType, f1: number, f2?: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = kind;
    filter.frequency.setValueAtTime(f1, at);
    if (f2) filter.frequency.exponentialRampToValueAtTime(f2, at + dur);
    filter.Q.value = kind === 'bandpass' ? 1.2 : 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(filter).connect(g).connect(this.master!);
    src.start(at, Math.random() * 0.2);
    src.stop(at + dur + 0.02);
  }
}
