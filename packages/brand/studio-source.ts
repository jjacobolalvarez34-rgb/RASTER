// Fuente de cuadros para los artes del Estudio (Etapa 8, D-049): baja la imagen o el video del
// servidor local y da sus pixeles, ya achicados, para dibujarlos como muro de LED. La usan la
// pantalla y la vista previa del panel.
//
// - Imagen quieta (PNG, JPG, WebP): se baja una vez y se guarda a lo más de 480 de lado.
// - GIF animado: con ImageDecoder (cada cuadro dura lo que dice el GIF); si el navegador no lo
//   tiene, se ve quieto.
// - Video (MP4, WebM): en silencio y en loop; cada cuadro se toma del video al tamaño del muro.

import { isMoving, isVideo, type StudioMime } from '@raster/shared';

export interface SourceFrame {
  px: Uint8ClampedArray;
  w: number;
  h: number;
  /** Cambia cuando cambian los pixeles (para no rehacer las celdas si es el mismo cuadro). */
  version: number;
  /** Video: se dibuja como foto (lo oscuro apagado), no como logo. */
  photo: boolean;
}

type Decoded = { image: CanvasImageSource & { close?: () => void }; w: number; h: number };
interface GifDecoder {
  tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null };
  decode(opts: { frameIndex: number }): Promise<{ image: VideoFrameLike }>;
  close(): void;
}
type VideoFrameLike = CanvasImageSource & { displayWidth: number; displayHeight: number; duration: number | null; close(): void };

export class StudioSource {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d', { willReadFrequently: true });
  private still: SourceFrame | null = null;
  private video: HTMLVideoElement | null = null;
  private gif: Decoded | null = null;
  private gifFrame = 0;
  private stopped = false;
  private version = 0;
  private last: SourceFrame | null = null;
  private lastKey = '';
  failed = false;

  constructor(
    private readonly url: string,
    readonly mime: StudioMime,
  ) {
    if (isVideo(mime)) this.startVideo();
    else if (mime === 'image/gif' && 'ImageDecoder' in window) void this.startGif().catch(() => this.startStill());
    else this.startStill();
  }

  get moving(): boolean {
    return isMoving(this.mime);
  }

  private startStill(): void {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const k = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
      this.canvas.width = w;
      this.canvas.height = h;
      if (!this.ctx) return;
      this.ctx.clearRect(0, 0, w, h);
      this.ctx.drawImage(img, 0, 0, w, h);
      this.still = { px: this.ctx.getImageData(0, 0, w, h).data, w, h, version: ++this.version, photo: false };
    };
    img.onerror = () => (this.failed = true);
    img.src = this.url;
  }

  private startVideo(): void {
    const v = document.createElement('video');
    v.crossOrigin = 'anonymous';
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.src = this.url;
    v.onerror = () => (this.failed = true);
    this.video = v;
    void v.play().catch(() => undefined);
  }

  private async startGif(): Promise<void> {
    const data = await (await fetch(this.url)).arrayBuffer();
    const Decoder = (window as unknown as { ImageDecoder: new (o: { data: ArrayBuffer; type: string }) => GifDecoder }).ImageDecoder;
    const dec = new Decoder({ data, type: 'image/gif' });
    await dec.tracks.ready;
    const count = dec.tracks.selectedTrack?.frameCount ?? 1;
    for (let i = 0; !this.stopped; i = (i + 1) % Math.max(1, count)) {
      const { image } = await dec.decode({ frameIndex: i });
      this.gif?.image.close?.();
      this.gif = { image, w: image.displayWidth, h: image.displayHeight };
      this.gifFrame++;
      // Cada cuadro dura lo que dice el GIF (en microsegundos); 100 ms si no dice.
      await new Promise((r) => setTimeout(r, Math.max(20, (image.duration ?? 100_000) / 1000)));
      if (count <= 1) break;
    }
    if (this.stopped) {
      this.gif?.image.close?.();
      dec.close();
    }
  }

  /**
   * El cuadro de ahora, a lo más de maxW × maxH (sin deformar). Las imágenes quietas se dan a su
   * tamaño guardado (las achica `logoCells`). null si todavía no cargó.
   */
  frame(maxW: number, maxH: number): SourceFrame | null {
    if (this.still) return this.still;
    if (!this.ctx) return null;
    let src: CanvasImageSource | null = null, sw = 0, sh = 0, key = '';
    if (this.video && this.video.readyState >= 2 && this.video.videoWidth) {
      src = this.video;
      sw = this.video.videoWidth;
      sh = this.video.videoHeight;
      key = `v${this.video.currentTime}`;
    } else if (this.gif) {
      src = this.gif.image;
      sw = this.gif.w;
      sh = this.gif.h;
      key = `g${this.gifFrame}`;
    }
    if (!src || !sw || !sh) return null;
    key += `:${maxW}x${maxH}`;
    if (key === this.lastKey && this.last) return this.last;
    // Dos veces el tamaño del muro: así el promedio de logoCells todavía suaviza los bordes.
    const k = Math.min((maxW * 2) / sw, (maxH * 2) / sh, 1);
    const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.ctx.clearRect(0, 0, w, h);
    this.ctx.drawImage(src, 0, 0, w, h);
    this.lastKey = key;
    this.last = { px: this.ctx.getImageData(0, 0, w, h).data, w, h, version: ++this.version, photo: isVideo(this.mime) };
    return this.last;
  }

  /** Dejar de reproducir mientras no se muestra (y seguir después). */
  setActive(on: boolean): void {
    if (!this.video) return;
    if (on && this.video.paused) void this.video.play().catch(() => undefined);
    if (!on && !this.video.paused) this.video.pause();
  }

  dispose(): void {
    this.stopped = true;
    if (this.video) {
      this.video.pause();
      this.video.removeAttribute('src');
      this.video.load();
    }
  }
}
