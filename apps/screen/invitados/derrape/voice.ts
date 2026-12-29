// DAKART: el micrófono de cercanía (D-191). La voz va directo de un computador a otro; la sala solo pasa el
// mensaje con el que se encuentran. Apagado de entrada, y solo se transmite mientras se aprieta el botón.

import type { Mate } from '../../../../packages/games/derrape/wire.ts';

/** Hasta aquí se oye de lleno, y desde aquí ya no se oye. En metros. */
export const NEAR = 14, FAR = 170;
/** Qué tan fuerte llega una voz según lo lejos que va el otro carro. */
export function loudness(d: number): number {
  if (!(d < FAR)) return 0;
  return d <= NEAR ? 1 : ((FAR - d) / (FAR - NEAR)) ** 2;
}
/** De qué lado llega: -1 a la izquierda, 1 a la derecha. `x`, `z`: hacia dónde queda. `fx`, `fz`: hacia dónde se mira. */
export function side(x: number, z: number, fx: number, fz: number): number {
  const d = Math.hypot(x, z) * Math.hypot(fx, fz);
  // De cerca no se corre: quien va al lado no puede sonar en un solo audífono.
  return d < 1e-3 ? 0 : ((fx * z - fz * x) / d) * Math.min(1, Math.hypot(x, z) / 25) * 0.7;
}

/** Con quién hay que estar conectado: la gente que prendió la voz. Llama siempre el del número más bajo, para no llamarse los dos. */
export const partners = (crew: readonly Mate[], me: number): { id: number; call: boolean }[] =>
  (crew.some((m) => m.id === me && m.voice) ? crew.filter((m) => m.voice && !m.bot && m.id !== me).map((m) => ({ id: m.id, call: me < m.id })) : []);

/** Para encontrarse por internet cada quien pregunta su propia dirección. Por ahí no pasa la voz. En red local no hace falta. */
const FINDER: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }];
/** Cuánto se espera a juntar las direcciones, y a que la conexión salga. */
const GATHER = 2000, PATIENCE = 15_000;
type Note = { n: number; sdp: string; answer?: boolean };
type State = 'buscando' | 'bien' | 'no';
interface Line { pc: RTCPeerConnection; n: number; call: boolean; state: State; tries: number; out: GainNode; pan: StereoPannerNode; el: HTMLAudioElement | null; clock: ReturnType<typeof setTimeout> }

export interface Post {
  /** Le manda a otro, por la sala, lo que necesita para conectarse. */
  send(id: number, d: string): void;
  /** Cambió algo que se ve en pantalla. */
  changed(): void;
  /** Con esta persona la red no dejó. */
  blocked(id: number): void;
}

export class Voice {
  on = false;
  /** Ya se sabe si hay micrófono: se puede avisar a la sala. */
  ready = false;
  /** Tiene micrófono. Sin él se oye, pero no se habla. */
  mic = false;
  talking = false;
  /** Los que esta persona no quiere oír. */
  readonly hushed = new Set<number>();
  private track: MediaStreamTrack | null = null;
  private stream: MediaStream | null = null;
  private readonly lines = new Map<number, Line>();
  private bus: DynamicsCompressorNode | null = null;
  private last = 0;

  constructor(private readonly ctx: () => AudioContext | null, private readonly far: boolean, private readonly post: Post) {}

  /** ¿Se puede en esta página? El navegador solo da el micrófono en páginas seguras (https) o en el mismo equipo. */
  static get able(): boolean { return typeof RTCPeerConnection === 'function'; }

  /** Prende la voz. Devuelve lo que hay que contarle a la persona, si algo no salió. */
  async start(): Promise<string> {
    this.on = true;
    let why = '';
    if (!navigator.mediaDevices?.getUserMedia) why = 'Aquí el navegador no da el micrófono: oyes, pero no te oyen.';
    else {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        // La apagó mientras el navegador preguntaba.
        if (!this.on) { for (const t of s.getTracks()) t.stop(); return ''; }
        this.stream = s;
        this.track = s.getAudioTracks()[0] ?? null;
        if (this.track) this.track.enabled = false;
      } catch (e) {
        why = (e as Error).name === 'NotFoundError' ? 'No hay micrófono conectado: oyes, pero no te oyen.' : 'Sin permiso para el micrófono: oyes, pero no te oyen.';
      }
    }
    this.mic = !!this.track;
    this.ready = true;
    this.post.changed();
    return why;
  }
  stop(): void {
    this.on = false; this.ready = false; this.mic = false; this.talking = false;
    for (const id of [...this.lines.keys()]) this.drop(id);
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null; this.track = null;
    this.bus?.disconnect(); this.bus = null;
    this.hushed.clear();
    this.post.changed();
  }
  /** Se habla solo mientras se aprieta. */
  talk(yes: boolean): void {
    yes &&= this.on && this.mic;
    if (yes === this.talking) return;
    this.talking = yes;
    if (this.track) this.track.enabled = yes;
    this.post.changed();
  }

  /** La sala cambió: se conecta con quien prendió la voz y cuelga a quien la apagó o se fue. */
  sync(crew: readonly Mate[], me: number): void {
    const want = this.on ? partners(crew, me) : [];
    for (const id of [...this.lines.keys()]) if (!want.some((w) => w.id === id)) this.drop(id);
    for (const id of this.hushed) if (!crew.some((m) => m.id === id)) this.hushed.delete(id);
    for (const w of want) if (w.call && !this.lines.has(w.id)) void this.call(w.id, 0);
  }

  /** Llegó por la sala el mensaje de otro. */
  async hear(id: number, d: string): Promise<void> {
    if (!this.on) return;
    let m: Note;
    try { m = JSON.parse(d) as Note; } catch { return; }
    if (typeof m?.sdp !== 'string' || !Number.isInteger(m.n)) return;
    try {
      if (m.answer) {
        const l = this.lines.get(id);
        if (l?.call && l.n === m.n && l.pc.signalingState === 'have-local-offer') await l.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
        return;
      }
      this.drop(id);
      const l = this.open(id, m.n, false, 0);
      if (!l) return;
      await l.pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
      await l.pc.setLocalDescription(await l.pc.createAnswer());
      await gathered(l.pc);
      if (this.lines.get(id) === l) this.post.send(id, JSON.stringify({ n: l.n, sdp: l.pc.localDescription!.sdp, answer: true } satisfies Note));
    } catch { this.fail(id); }
  }

  /** Dónde suena cada quien: qué tan fuerte y de qué lado. */
  place(id: number, vol: number, pan: number): void {
    const l = this.lines.get(id), ctx = this.ctx();
    if (!l || !ctx) return;
    l.out.gain.setTargetAtTime(this.hushed.has(id) ? 0 : vol, ctx.currentTime, 0.08);
    l.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime, 0.08);
  }
  stateOf(id: number): State | null { return this.lines.get(id)?.state ?? null; }
  /** Quién está hablando ahora y se alcanza a oír. */
  speakers(): number[] {
    const out: number[] = [];
    for (const [id, l] of this.lines) {
      if (l.state !== 'bien' || this.hushed.has(id) || l.out.gain.value < 0.03) continue;
      const s = l.pc.getReceivers()[0]?.getSynchronizationSources()[0];
      if (s && (s.audioLevel ?? 0) > 0.012 && performance.now() - s.timestamp < 400) out.push(id);
    }
    return out;
  }

  private async call(id: number, tries: number): Promise<void> {
    const l = this.open(id, ++this.last + tries * 1000, true, tries);
    if (!l) return;
    try {
      if (!this.track) l.pc.addTransceiver('audio', { direction: 'recvonly' });
      await l.pc.setLocalDescription(await l.pc.createOffer());
      await gathered(l.pc);
      if (this.lines.get(id) === l) this.post.send(id, JSON.stringify({ n: l.n, sdp: l.pc.localDescription!.sdp } satisfies Note));
    } catch { this.fail(id); }
  }
  private open(id: number, n: number, call: boolean, tries: number): Line | null {
    const ctx = this.ctx();
    if (!ctx || !Voice.able) return null;
    if (!this.bus) { this.bus = ctx.createDynamicsCompressor(); this.bus.threshold.value = -20; this.bus.ratio.value = 5; this.bus.connect(ctx.destination); }
    const pc = new RTCPeerConnection({ iceServers: this.far ? FINDER : [] }), out = ctx.createGain(), pan = ctx.createStereoPanner();
    out.gain.value = 0;
    out.connect(pan).connect(this.bus);
    const l: Line = { pc, n, call, state: 'buscando', tries, out, pan, el: null, clock: setTimeout(() => { if (l.state === 'buscando') this.fail(id); }, PATIENCE) };
    this.lines.set(id, l);
    if (this.track && this.stream) pc.addTrack(this.track, this.stream);
    pc.ontrack = (e) => {
      const s = e.streams[0] ?? new MediaStream([e.track]);
      // Chrome no saca nada por WebAudio si la voz no está puesta también en una etiqueta de audio, aunque sea muda.
      l.el = new Audio(); l.el.muted = true; l.el.srcObject = s; void l.el.play().catch(() => {});
      ctx.createMediaStreamSource(s).connect(out);
    };
    pc.onconnectionstatechange = () => {
      if (this.lines.get(id) !== l) return;
      if (pc.connectionState === 'connected') { l.state = 'bien'; l.tries = 0; clearTimeout(l.clock); this.post.changed(); } else if (pc.connectionState === 'failed') this.fail(id);
    };
    return l;
  }
  /** No salió. Quien llama prueba una vez más; si tampoco, se cuenta. */
  private fail(id: number): void {
    const l = this.lines.get(id);
    if (!l || l.state === 'no') return;
    clearTimeout(l.clock);
    if (l.call && l.tries < 1) { this.drop(id); void this.call(id, l.tries + 1); return; }
    l.state = 'no';
    l.pc.close();
    this.post.blocked(id);
    this.post.changed();
  }
  private drop(id: number): void {
    const l = this.lines.get(id);
    if (!l) return;
    this.lines.delete(id);
    clearTimeout(l.clock);
    l.pc.onconnectionstatechange = null; l.pc.ontrack = null;
    l.pc.close();
    l.pan.disconnect();
    if (l.el) l.el.srcObject = null;
  }
}

/** Todas las direcciones van en un solo mensaje: así la sala no reparte decenas. */
function gathered(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((ok) => {
    const t = setTimeout(ok, GATHER);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } });
  });
}
