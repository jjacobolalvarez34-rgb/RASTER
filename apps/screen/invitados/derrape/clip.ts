// DAKART: guarda un trozo de la repetición como video (D-194). No graba la pantalla: vuelve a correr la carrera y dibuja
// cuadro por cuadro, así que sale igual de fluido en un equipo lento. Primero calcula el sonido y después la imagen, con la
// misma toma. Todo pasa en este equipo: no se manda nada a ninguna parte.

import type { Race } from '../../../../packages/games/derrape/race.ts';
import type { Reel } from '../../../../packages/games/derrape/replay.ts';
import { Heli, type Tv } from './broadcast.ts';
import { Take, type Look, type Range } from './film.ts';
import { mp4, type AudioTrack, type Piece, type VideoTrack } from './mp4.ts';

/** Cuadros por segundo del video, y pasos de carrera por segundo de video: siempre los mismos, en las dos pasadas. */
const FPS = 30, STEPS = 60, RATE = 48000;
export type Shape = 'ancho' | 'alto';
export const SHAPES: Record<Shape, { name: string; size: [number, number] }> = { ancho: { name: 'Horizontal', size: [1920, 1080] }, alto: { name: 'Vertical', size: [1080, 1920] } };
export interface Order { reel: Reel; range: Range; look: Look; /** 1 es normal; menos, cámara lenta. */ speed: number; shape: Shape }
/** Quien pone el sonido y la imagen: el juego. */
export interface Studio {
  /** Prepara el sonido sobre esa cinta de audio. Devuelve qué hacer en cada paso. */
  sound(ctx: OfflineAudioContext, race: Race): Promise<(take: Take, events: ReturnType<Take['step']>, at: number) => void>;
  /** Dibuja un cuadro y devuelve de dónde copiarlo. */
  draw(race: Race, tv: Tv | null, dt: number, size: [number, number]): HTMLCanvasElement;
  events(take: Take, events: ReturnType<Take['step']>): void;
  heli: Heli;
  /** La marca, encima de cada cuadro. */
  stamp(g: CanvasRenderingContext2D, w: number, h: number): void;
  /** Cuánto va, de 0 a 1. Si devuelve `false`, se cancela. */
  tell(part: number): boolean;
}
const VIDEO = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'vp09.00.40.08'], AUDIO = ['mp4a.40.2', 'opus'];
/** Este navegador sabe hacer videos. */
export const canFilm = (): boolean => 'VideoEncoder' in window && 'AudioEncoder' in window;
const breathe = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0));
/** Segundos que se corren antes de empezar, para que el polvo ya esté en el aire. */
const WARM = 1.5;

async function videoKind(size: [number, number]): Promise<VideoEncoderConfig | null> {
  for (const codec of VIDEO) {
    const c: VideoEncoderConfig = { codec, width: size[0], height: size[1], bitrate: 14_000_000, framerate: FPS, ...(codec.startsWith('avc') ? { avc: { format: 'avc' as const } } : {}) };
    if ((await VideoEncoder.isConfigSupported(c).catch(() => null))?.supported) return c;
  }
  return null;
}
async function audioKind(): Promise<AudioEncoderConfig | null> {
  for (const codec of AUDIO) { const c = { codec, sampleRate: RATE, numberOfChannels: 2, bitrate: 192_000 }; if ((await AudioEncoder.isConfigSupported(c).catch(() => null))?.supported) return c; }
  return null;
}
const bytes = (v: AllowSharedBufferSource): Uint8Array => (ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice() : new Uint8Array(v).slice());
const chunk = (c: EncodedVideoChunk | EncodedAudioChunk): Piece => { const data = new Uint8Array(c.byteLength); c.copyTo(data); return { data, key: c.type === 'key' }; };

/** El sonido del trozo, calculado aparte: avanza un paso cada vez que avanza la carrera. */
async function hear(o: Order, s: Studio, long: number): Promise<AudioBuffer> {
  const off = new OfflineAudioContext(2, Math.ceil(long * RATE), RATE), take = new Take(o.reel, o.range.from, o.look), step = await s.sound(off, take.race), total = Math.floor(long * STEPS);
  let stop = false;
  const go = (n: number): void => {
    const events = take.step(o.speed / STEPS);
    step(take, events, off.currentTime + 0.005);
    if (n % 30 === 0 && !s.tell((n / total) * 0.2)) stop = true;
  };
  go(0);
  for (let n = 1; n < total; n++) void off.suspend(n / STEPS).then(() => { try { if (!stop) go(n); } finally { void off.resume(); } }, () => {});
  const buf = await off.startRendering();
  // Entra y sale sin golpe.
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c), n = Math.min(RATE / 8, d.length / 2); for (let i = 0; i < n; i++) { d[i]! *= i / n; d[d.length - 1 - i]! *= i / n; } }
  return buf;
}
async function packAudio(buf: AudioBuffer): Promise<AudioTrack | null> {
  const config = await audioKind();
  if (!config) return null;
  const aac = config.codec !== 'opus', pieces: Piece[] = [];
  let setup = new Uint8Array(), broken: DOMException | null = null;
  const enc = new AudioEncoder({ output: (c, m) => { pieces.push(chunk(c)); if (m?.decoderConfig?.description) setup = bytes(m.decoderConfig.description) as typeof setup; }, error: (e) => { broken = e; } });
  enc.configure(config);
  const L = buf.getChannelData(0), R = buf.getChannelData(1), size = RATE / 5;
  for (let at = 0; at < buf.length && !broken; at += size) {
    const n = Math.min(size, buf.length - at), data = new Float32Array(n * 2);
    data.set(L.subarray(at, at + n)); data.set(R.subarray(at, at + n), n);
    const a = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: (at / RATE) * 1e6, data });
    enc.encode(a); a.close();
  }
  if (!broken) await enc.flush();
  if (enc.state !== 'closed') enc.close();
  if (broken || !pieces.length || (aac && !setup.length)) return null;
  return { kind: aac ? 'mp4a' : 'Opus', rate: RATE, span: aac ? 1024 : 960, setup, pieces };
}

/** Hace el video. Devuelve `null` si se canceló. */
export async function shoot(o: Order, s: Studio): Promise<Blob | null> {
  const size = SHAPES[o.shape].size, [w, h] = size, config = await videoKind(size);
  if (!config) throw new Error('Este navegador no sabe hacer videos');
  const long = (o.range.to - o.range.from) / o.speed, total = Math.max(1, Math.floor(long * FPS));
  let stopped = false;
  const buf = await hear(o, { ...s, tell: (v) => { const on = s.tell(v); if (!on) stopped = true; return on; } }, long);
  if (stopped) return null;
  const audio = await packAudio(buf), pieces: Piece[] = [];
  let setup = new Uint8Array(), broken: DOMException | null = null;
  const enc = new VideoEncoder({ output: (c, m) => { pieces.push(chunk(c)); if (m?.decoderConfig?.description) setup = bytes(m.decoderConfig.description) as typeof setup; }, error: (e) => { broken = e; } });
  enc.configure(config);
  const page = document.createElement('canvas'), g = page.getContext('2d', { alpha: false })!;
  page.width = w; page.height = h;
  try {
    // El polvo de antes: se corre un poco sin guardar nada, y se vuelve al principio del trozo.
    const from = o.range.from, warm = Math.min(WARM, from), before = new Take(o.reel, from - warm, { ...o.look, lens: 'piloto' }, new Heli());
    for (let n = 0; n < warm * FPS; n++) { s.events(before, before.step(1 / FPS)); s.draw(before.race, null, 1 / FPS, [320, 180]); }
    const take = new Take(o.reel, from, o.look, s.heli), each = STEPS / FPS;
    for (let n = 0; n < total; n++) {
      for (let i = 0; i < each; i++) s.events(take, take.step(o.speed / STEPS));
      g.drawImage(s.draw(take.race, take.tv, o.speed / FPS, size), 0, 0, w, h);
      s.stamp(g, w, h);
      const f = new VideoFrame(page, { timestamp: Math.round((n / FPS) * 1e6), duration: Math.round(1e6 / FPS) });
      enc.encode(f, { keyFrame: n % (FPS * 2) === 0 }); f.close();
      if (broken) throw broken;
      if (!s.tell(0.2 + 0.8 * ((n + 1) / total))) return null;
      do await breathe(); while (enc.encodeQueueSize > 3 && !broken);
    }
    await enc.flush();
    if (broken) throw broken;
  } finally { if (enc.state !== 'closed') enc.close(); }
  const video: VideoTrack = { kind: config.codec.startsWith('avc') ? 'avc1' : 'vp09', width: w, height: h, fps: FPS, setup, pieces };
  return mp4(video, audio);
}
