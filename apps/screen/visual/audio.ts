// RASTER VISUAL (Etapa 4): escuchar el lugar. El micrófono del aparato que proyecta pasa por un
// analizador (Web Audio API) y sale en tres niveles (graves, medios, agudos), un espectro corto
// para el ecualizador y los golpes (el bombo).
//
// Cada nivel se normaliza con su propio máximo que baja despacio (control de ganancia): así las
// visuales reaccionan igual con la música bajita de la tarde y a todo volumen a la 1 de la mañana.
// Sin micrófono (sin permiso, o un aparato sin él) se usa un ritmo de muestra de 120 BPM, para
// que la pared nunca quede quieta.

export interface Levels {
  /** 0–1, ya normalizados. */
  bass: number;
  mid: number;
  treble: number;
  /** Hubo golpe en este cuadro. */
  beat: boolean;
  /** Segundos desde el último golpe. */
  beatAge: number;
  /** Espectro en bandas (de graves a agudos, espaciadas como el oído), 0–1. */
  spectrum: Float32Array;
  /** true = micrófono; false = ritmo de muestra. */
  live: boolean;
}

export const SPECTRUM_BANDS = 32;

/** Energía promedio (0–1) entre dos frecuencias, en los datos de `getByteFrequencyData`. */
export function bandEnergy(freq: Uint8Array, sampleRate: number, lo: number, hi: number): number {
  const binHz = sampleRate / 2 / freq.length;
  const a = Math.max(0, Math.floor(lo / binHz)), b = Math.min(freq.length - 1, Math.ceil(hi / binHz));
  if (b < a) return 0;
  let sum = 0;
  for (let i = a; i <= b; i++) sum += freq[i]!;
  return sum / ((b - a + 1) * 255);
}

/** Bordes de las bandas del espectro: de 40 Hz a 14 kHz en escala logarítmica. */
export function spectrumEdges(n = SPECTRUM_BANDS, lo = 40, hi = 14000): number[] {
  return Array.from({ length: n + 1 }, (_, i) => lo * (hi / lo) ** (i / n));
}

/** Control de ganancia: divide por un máximo que sube al instante y baja despacio. */
export class Agc {
  private peak: number;
  constructor(
    private readonly floor = 0.08,
    private readonly fall = 0.997,
  ) {
    this.peak = floor;
  }
  push(v: number): number {
    this.peak = Math.max(v, this.peak * this.fall, this.floor);
    return Math.min(1, v / this.peak);
  }
}

/**
 * Golpes: la energía de los graves salta claramente por encima de su promedio reciente.
 * Con un descanso mínimo entre golpes (nadie toca el bombo más rápido que eso).
 */
export class BeatDetector {
  private hist: number[] = [];
  private last = -Infinity;
  constructor(
    private readonly size = 43,
    private readonly ratio = 1.35,
    private readonly minGap = 0.18,
  ) {}
  /** `energy` sin normalizar; `t` en segundos. */
  push(energy: number, t: number): boolean {
    const avg = this.hist.length ? this.hist.reduce((a, b) => a + b, 0) / this.hist.length : energy;
    this.hist.push(energy);
    if (this.hist.length > this.size) this.hist.shift();
    const hit = this.hist.length >= 8 && energy > avg * this.ratio && energy > 0.12 && t - this.last >= this.minGap;
    if (hit) this.last = t;
    return hit;
  }
  /** Segundos desde el último golpe. */
  age(t: number): number {
    return t - this.last;
  }
}

/** Ritmo de muestra (sin micrófono): 120 golpes por minuto y un espectro que respira. */
export function demoLevels(t: number, prevT: number, out: Float32Array): Omit<Levels, 'live'> {
  const period = 0.5;
  const age = t % period;
  // Un golpe por compás nuevo, vaya la pantalla al ritmo que vaya.
  const beat = Math.floor(t / period) !== Math.floor(prevT / period);
  const kick = Math.exp(-age * 7);
  for (let i = 0; i < out.length; i++) {
    const f = i / out.length;
    out[i] = Math.max(0, Math.min(1, (1 - f) * kick * 0.9 + 0.25 + 0.2 * Math.sin(t * 2.3 + i * 0.7) * (0.4 + f)));
  }
  return { bass: kick, mid: 0.4 + 0.25 * Math.sin(t * 1.7), treble: 0.45 + 0.35 * Math.sin(t * 0.9), beat, beatAge: age, spectrum: out };
}

/** El micrófono y su análisis. `read()` se llama en cada cuadro. */
export class Listener {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freq = new Uint8Array(0);
  private readonly spectrum = new Float32Array(SPECTRUM_BANDS);
  private readonly edges = spectrumEdges();
  private readonly agc = { bass: new Agc(), mid: new Agc(), treble: new Agc(), spec: Array.from({ length: SPECTRUM_BANDS }, () => new Agc(0.12)) };
  private readonly beats = new BeatDetector();
  private starting: Promise<boolean> | null = null;
  private stream: MediaStream | null = null;
  private lastT = 0;

  get live(): boolean {
    return !!this.analyser;
  }

  /** Pide el micrófono (una vez). true si quedó escuchando. */
  start(): Promise<boolean> {
    if (this.analyser) return Promise.resolve(true);
    this.starting ??= (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return false;
        // Sin cancelación de eco ni supresión de ruido: se quiere el sonido del lugar tal cual.
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        const ctx = new AudioContext();
        const src = ctx.createMediaStreamSource(this.stream);
        const an = ctx.createAnalyser();
        an.fftSize = 2048;
        an.smoothingTimeConstant = 0.6;
        src.connect(an); // no va a los parlantes: solo se analiza
        this.ctx = ctx;
        this.analyser = an;
        this.freq = new Uint8Array(an.frequencyBinCount);
        if (ctx.state === 'suspended') await ctx.resume().catch(() => undefined);
        return true;
      } catch {
        return false;
      } finally {
        this.starting = null;
      }
    })();
    return this.starting;
  }

  /** Suelta el micrófono (al apagar las visuales, para que no quede la luz de "grabando"). */
  stop(): void {
    this.stream?.getTracks().forEach((tr) => tr.stop());
    void this.ctx?.close().catch(() => undefined);
    this.stream = null;
    this.ctx = null;
    this.analyser = null;
  }

  read(t: number): Levels {
    const an = this.analyser, ctx = this.ctx;
    const prevT = this.lastT;
    this.lastT = t;
    if (!an || !ctx) return { ...demoLevels(t, prevT, this.spectrum), live: false };
    an.getByteFrequencyData(this.freq);
    const sr = ctx.sampleRate;
    const rawBass = bandEnergy(this.freq, sr, 30, 150);
    const beat = this.beats.push(rawBass, t);
    for (let i = 0; i < SPECTRUM_BANDS; i++) this.spectrum[i] = this.agc.spec[i]!.push(bandEnergy(this.freq, sr, this.edges[i]!, this.edges[i + 1]!));
    return {
      bass: this.agc.bass.push(rawBass),
      mid: this.agc.mid.push(bandEnergy(this.freq, sr, 250, 2000)),
      treble: this.agc.treble.push(bandEnergy(this.freq, sr, 4000, 12000)),
      beat,
      beatAge: this.beats.age(t),
      spectrum: this.spectrum,
      live: true,
    };
  }
}
