/**
 * Que la pantalla del celular no se apague mientras se juega.
 *
 * - Con HTTPS (contexto seguro) el navegador ofrece `navigator.wakeLock`: se usa ese.
 * - En la red local RASTER va por HTTP, y ahí no hay wakeLock. Se reproduce en bucle
 *   un video negro de 16×16, mudo y casi invisible: mientras un video se reproduce,
 *   el navegador no apaga la pantalla. Es la técnica de NoSleep.js, sin la dependencia.
 *
 * El navegador solo deja empezar el video dentro de un toque, por eso `start()` se
 * llama desde el toque de "Jugar" y, por si se volvió a entrar sin tocar, desde el
 * primer toque cualquiera (`armOnFirstTouch`).
 */

export interface AwakeLock {
  release(): Promise<void>;
}

export interface AwakeVideo {
  play(): Promise<void>;
  pause(): void;
}

export interface AwakeEnv {
  /** `navigator.wakeLock` si existe y la página es segura; si no, null. */
  wakeLock: { request(type: 'screen'): Promise<AwakeLock> } | null;
  /** Crea (una vez) el video de respaldo. */
  makeVideo: () => AwakeVideo;
}

export type AwakeHow = 'off' | 'lock' | 'video';

export class KeepAwake {
  private on = false;
  private lock: AwakeLock | null = null;
  private video: AwakeVideo | null = null;
  /** Cómo se está manteniendo prendida la pantalla (para depurar y para las pruebas). */
  how: AwakeHow = 'off';

  constructor(private readonly env: AwakeEnv) {}

  /** Llamar dentro de un toque. Se puede llamar varias veces. */
  start(): void {
    this.on = true;
    if (this.how !== 'off') return;
    if (this.env.wakeLock) this.requestLock();
    else this.playVideo();
  }

  stop(): void {
    this.on = false;
    this.how = 'off';
    void this.lock?.release().catch(() => undefined);
    this.lock = null;
    this.video?.pause();
  }

  /** Al volver a la pestaña: el navegador suelta el bloqueo y pausa el video al esconderla. */
  resume(): void {
    if (!this.on) return;
    this.how = 'off';
    this.lock = null;
    this.start();
  }

  private requestLock(): void {
    this.how = 'lock';
    this.env.wakeLock!.request('screen').then(
      (lock) => {
        if (!this.on) void lock.release().catch(() => undefined);
        else this.lock = lock;
      },
      // Sin permiso (batería baja, política del navegador): el video sí puede.
      () => {
        if (this.on) this.playVideo();
      },
    );
  }

  private playVideo(): void {
    this.how = 'video';
    this.video ??= this.env.makeVideo();
    this.video.play().catch(() => {
      // Fuera de un toque no deja: queda apagado y el próximo toque lo intenta.
      if (this.how === 'video') this.how = 'off';
    });
  }
}

/** El ambiente real del navegador. */
export function browserAwakeEnv(sources: { mp4: string; webm: string }): AwakeEnv {
  const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<AwakeLock> } };
  return {
    wakeLock: window.isSecureContext && nav.wakeLock ? nav.wakeLock : null,
    makeVideo: () => {
      const v = document.createElement('video');
      v.muted = true; // mudo: no le quita el audio a la música del celular
      v.loop = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true');
      v.dataset.testid = 'keep-awake';
      // En la página y con tamaño: un video escondido con display:none no cuenta.
      Object.assign(v.style, {
        position: 'fixed',
        left: '0',
        bottom: '0',
        width: '1px',
        height: '1px',
        opacity: '0.01',
        pointerEvents: 'none',
      });
      for (const [src, type] of [
        [sources.webm, 'video/webm'],
        [sources.mp4, 'video/mp4'],
      ] as const) {
        const s = document.createElement('source');
        s.src = src;
        s.type = type;
        v.append(s);
      }
      document.body.append(v);
      return v;
    },
  };
}

/** Engancha los toques y la vuelta a la pestaña. */
export function armOnFirstTouch(awake: KeepAwake): void {
  const kick = (): void => awake.start();
  window.addEventListener('pointerdown', kick, { capture: true, passive: true });
  window.addEventListener('keydown', kick, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') awake.resume();
  });
}
