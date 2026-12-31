// APAGÓN: el sonido. La música va por etapas y en dos capas dentro del mismo archivo (canales 1 y 2 cantan, 3 y 4 golpean):
// cuando la ciudad está mal, el golpe se adelanta y el resto se oye como detrás de una pared.
import { host, options } from './session.ts';
export type Sfx = 'over' | 'click' | 'open' | 'close' | 'build' | 'no' | 'news' | 'bad' | 'coin' | 'era' | 'dark' | 'power' | (typeof GEST)[number];
/** Los sonidos de cada cosa que se hace. Salen de `scripts/apagon/gestos.py`, en este mismo orden. */
const GEST = ['pick', 'done', 'demolish', 'upgrade', 'repair', 'switch', 'pause', 'go', 'pay', 'pact', 'letter', 'push', 'crowd', 'siren', 'cheer', 'fly', 'vote', 'spy', 'slide', 'layer'] as const, STEP = 2.6;
/** Lo que se oye por tenerlo cerca de la cámara: cada uno da vueltas en su pedazo de `cerca.ogg`. */
export const NEAR_BY = ['rio', 'obra', 'gente', 'fabrica', 'fuego'] as const;
export type NearBy = (typeof NEAR_BY)[number];
const LOOP = 8;
export type Scene = 'nada' | 'entrada' | 'menu' | 'era1' | 'era2' | 'era3' | 'era4' | 'gana' | 'pierde';
const ORDER: readonly Sfx[] = ['over', 'click', 'open', 'close', 'build', 'no', 'news', 'bad', 'coin', 'era', 'dark', 'power'], SLOT = 4;
/** Qué suena en cada parte del juego, en orden, y cuántos segundos de solo ciudad hay entre pieza y pieza. */
const LIST: Record<Scene, { songs: string[]; gap: number; air?: string }> = {
  nada: { songs: [], gap: 0 }, entrada: { songs: ['entrada'], gap: 1e6 }, menu: { songs: ['ventana'], gap: 5, air: 'neon' }, gana: { songs: ['gana', 'ventana'], gap: 3 }, pierde: { songs: ['pierde', 'ventana'], gap: 4 },
  era1: { songs: ['barrio', 'barrio2'], gap: 14, air: 'barrio' }, era2: { songs: ['industria', 'industria2'], gap: 14, air: 'industria' }, era3: { songs: ['concreto', 'concreto2'], gap: 14, air: 'concreto' }, era4: { songs: ['neon', 'neon2'], gap: 14, air: 'neon' },
};
const FILES = import.meta.glob<string>('./musica/*.ogg', { eager: true, query: '?url', import: 'default' });
const url = (id: string): string => FILES[`./musica/${id}.ogg`] ?? '';
interface Deck { id: string; el: HTMLAudioElement; out: GainNode; hit: GainNode; soft: BiquadFilterNode }

export class Sound {
  private ctx: AudioContext | null = null; private music!: GainNode; private fx!: GainNode; private air!: GainNode; private deck: Deck | null = null;
  private now: Scene = 'nada'; private at = 0; private timer = 0; private bank: AudioBuffer | null = null; private airs = new Map<string, AudioBuffer>(); private wind: { src: AudioBufferSourceNode; g: GainNode; id: string } | null = null;
  private gest: AudioBuffer | null = null; private around: AudioBuffer | null = null; private readonly close = new Map<NearBy, { src: AudioBufferSourceNode; g: GainNode; pan: StereoPannerNode }>(); private readonly told = new Map<Sfx, number>(); private tense = 0; private out = false; private near = 0.5; private lastOver = 0;
  /** ¿El navegador ya deja sonar? */
  get awake(): boolean { return this.ctx?.state === 'running'; }
  constructor() {
    if (typeof AudioContext === 'undefined') return; const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' })), end = c.createDynamicsCompressor(); end.threshold.value = -9; end.ratio.value = 4; end.attack.value = 0.004; end.release.value = 0.18; end.connect(c.destination);
    const g = (v: number): GainNode => { const q = c.createGain(); q.gain.value = v; q.connect(end); return q; }; this.music = g(0); this.fx = g(0); this.air = g(0); this.volumes();
    void fetch(url('efectos')).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => { this.bank = b; }).catch(() => undefined);
    const load = (id: string, set: (b: AudioBuffer) => void): void => { void fetch(url(id)).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then(set).catch(() => undefined); }; load('gestos', (b) => { this.gest = b; }); load('cerca', (b) => { this.around = b; });
    c.addEventListener('statechange', () => { if (c.state === 'running') this.start(); });
  }
  wake(): void { if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined); }
  private to(p: AudioParam, v: number, s = 0.3): void { const t = this.ctx!.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, s / 3); }
  volumes(): void { if (!this.ctx) return; const off = document.hidden || host.muted ? 0 : 1; this.to(this.music.gain, options.music ** 1.6 * 1.1 * off, 0.4); this.to(this.fx.gain, options.sfx ** 1.6 * off, 0.1); this.to(this.air.gain, options.sfx ** 1.6 * 0.9 * off, 0.4); }
  sfx(n: Sfx): void {
    const c = this.ctx; if (!c || !this.bank || c.state !== 'running') return; if (n === 'over') { if (c.currentTime - this.lastOver < 0.05) return; this.lastOver = c.currentTime; }
    // El mismo sonido dos veces a la vez solo suena más duro: se espera un poco.
    const t0 = c.currentTime, i = (GEST as readonly string[]).indexOf(n); if (n !== 'over' && t0 - (this.told.get(n) ?? -9) < 0.06) return; this.told.set(n, t0);
    if (i >= 0) { if (!this.gest) return; const s = c.createBufferSource(); s.buffer = this.gest; s.playbackRate.value = 0.96 + Math.random() * 0.08; s.connect(this.fx); s.start(0, i * STEP, STEP - 0.06); return; }
    const s = c.createBufferSource(); s.buffer = this.bank; s.playbackRate.value = n === 'era' || n === 'dark' || n === 'power' ? 1 : 0.95 + Math.random() * 0.1; s.connect(this.fx); s.start(0, ORDER.indexOf(n) * SLOT, SLOT - 0.1);
    if (n === 'era' && this.deck) { const g = this.deck.out.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.25, t, 0.05); g.setTargetAtTime(1, t + 2.4, 0.8); }
  }
  /** Cambia de lugar en el juego. La pieza que venía se va sola. */
  scene(s: Scene): void { if (s === this.now) return; this.now = s; this.at = 0; if (this.awake) this.start(); }
  private start(): void { clearTimeout(this.timer); this.fade(this.now === 'nada' ? 0.4 : 1.6); const l = LIST[this.now]; l.songs = l.songs.filter((q) => url(q)); this.breeze(l.air); if (l.songs.length) this.timer = window.setTimeout(() => { this.song(); }, this.now.startsWith('era') ? 1200 : 0); }
  private fade(s: number): void { const d = this.deck; if (!d) return; this.deck = null; this.to(d.out.gain, 0, s); d.el.onended = null; setTimeout(() => { d.el.pause(); d.el.removeAttribute('src'); d.el.load(); d.out.disconnect(); }, s * 1400 + 200); }
  private song(): void {
    const c = this.ctx, l = LIST[this.now]; if (!c || !l.songs.length) return; const id = l.songs[this.at % l.songs.length]!; this.at++;
    const el = new Audio(url(id)); el.preload = 'auto'; const src = c.createMediaElementSource(el), split = c.createChannelSplitter(4), join = c.createChannelMerger(2), hits = c.createChannelMerger(2), out = c.createGain(), hit = c.createGain(), soft = c.createBiquadFilter(); src.channelInterpretation = 'discrete'; split.channelInterpretation = 'discrete';
    soft.type = 'lowpass'; soft.frequency.value = this.cut(); soft.Q.value = 0.3; hit.gain.value = this.push(); src.connect(split); split.connect(join, 0, 0); split.connect(join, 1, 1); split.connect(hits, 2, 0); split.connect(hits, 3, 1); join.connect(soft).connect(out); hits.connect(hit).connect(out); out.connect(this.music);
    const mine: Deck = { id, el, out, hit, soft }; this.deck = mine; const next = (): void => { if (this.deck !== mine) return; this.deck = null; out.disconnect(); this.timer = window.setTimeout(() => { this.song(); }, l.gap * 1000); };
    el.onended = next; el.onerror = () => { if (this.deck === mine) { this.deck = null; l.songs = l.songs.filter((q) => q !== id); if (l.songs.length) this.timer = window.setTimeout(() => { this.song(); }, 500); } }; void el.play().catch(() => undefined);
  }
  private breeze(id?: string): void {
    const c = this.ctx!; if (this.wind?.id === id) return; const old = this.wind; this.wind = null; if (old) { this.to(old.g.gain, 0, 2); setTimeout(() => { old.src.stop(); old.g.disconnect(); }, 3500); } if (!id) return;
    const go = (b: AudioBuffer): void => { if (LIST[this.now].air !== id || this.wind) return; const src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g).connect(this.air); src.start(0, Math.random() * b.duration); this.wind = { src, g, id }; this.to(g.gain, this.level(), 3); };
    const have = this.airs.get(id); if (have) go(have); else void fetch(url(`aire-${id}`)).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((b) => { this.airs.set(id, b); go(b); }).catch(() => undefined);
  }
  /** Lo que queda cerca de la cámara: qué tan fuerte, de 0 a 1, y de qué lado, de -1 a 1. */
  hear(list: Record<NearBy, { v: number; pan: number }>): void {
    const c = this.ctx; if (!c || !this.around || c.state !== 'running') return;
    for (const [i, id] of NEAR_BY.entries()) {
      const { v, pan } = list[id]; let q = this.close.get(id);
      if (!q) { if (v < 0.03) continue; const src = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); src.buffer = this.around; src.loop = true; src.loopStart = i * LOOP; src.loopEnd = (i + 1) * LOOP; g.gain.value = 0; src.connect(g).connect(p).connect(this.air); src.start(0, (i + Math.random() * 0.9) * LOOP); q = { src, g, pan: p }; this.close.set(id, q); }
      this.to(q.g.gain, v * 0.8, 0.9); this.to(q.pan.pan, pan, 0.6); if (v < 0.01) { this.close.delete(id); const old = q; setTimeout(() => { old.src.stop(); old.pan.disconnect(); }, 2500); }
    }
  }
  private level(): number { return 0.35 + 0.9 * this.near; }
  private push(): number { return 0.75 + 0.6 * this.tense; }
  private cut(): number { return this.out ? 700 : 16000 - 9000 * this.tense; }
  /** `confidence` de 0 a 100, `dark` de 0 a 1 y qué tan cerca está la cámara, de 0 a 1. */
  mood(confidence: number, dark = 0, near = this.near): void {
    const t = Math.max(0, Math.min(1, (52 - confidence) / 32)), o = dark > 0.35; if (Math.abs(t - this.tense) < 0.02 && o === this.out && Math.abs(near - this.near) < 0.04) return; this.tense = t; this.out = o; this.near = near; if (!this.ctx) return;
    if (this.deck) { this.to(this.deck.hit.gain, this.push(), 3); this.to(this.deck.soft.frequency, this.cut(), 1.5); } if (this.wind) this.to(this.wind.g.gain, this.level(), 1);
  }
  /** Para las pruebas: qué está sonando. */
  get state(): { scene: Scene; song: string; t: number; ctx: string; close: string[] } { return { close: [...this.close].map(([k, q]) => `${k} ${q.g.gain.value.toFixed(2)}`), scene: this.now, song: this.deck?.id ?? '', t: this.deck?.el.currentTime ?? 0, ctx: this.ctx?.state ?? 'no' }; }
}
