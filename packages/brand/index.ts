// Marca RASTER en la web: logos animados e intro que SIEMPRE se reproducen.
//
// Los SVG de docs/marca/ apagan su animación con `prefers-reduced-motion`. Aquí se
// quita esa regla y se usan como imagen aislada (blob): así la intro se ve aunque el
// celular tenga "reducir movimiento" o ahorro de batería (decisión del dueño, D-013).

import introSvg from '../../docs/marca/animados/raster-logo-intro.svg?raw';
import glitchSvg from '../../docs/marca/animados/raster-logo-glitch.svg?raw';
import introVideo from '../../docs/marca/intro/raster-intro-logo.mp4?url';
import introVideoVertical from '../../docs/marca/intro/raster-intro-logo-vertical.mp4?url';

const REDUCED_MOTION_RULE = /@media \(prefers-reduced-motion: reduce\)\{[^{}]*\{[^{}]*\}\}/g;

const urls = new Map<string, string>();

/** URL de un SVG de la marca con la animación siempre encendida. */
function alwaysAnimated(svg: string): string {
  let url = urls.get(svg);
  if (!url) {
    url = URL.createObjectURL(new Blob([svg.replace(REDUCED_MOTION_RULE, '')], { type: 'image/svg+xml' }));
    urls.set(svg, url);
  }
  return url;
}

/** Wordmark con "glitch" (en reposo, con un salto de vez en cuando). */
export const glitchLogoUrl = (): string => alwaysAnimated(glitchSvg);

/** Duración de la animación de la intro (los colores llegan y se alinean). */
export const INTRO_MS = 2600;

/**
 * Si el video no bajó entero y empezó en este tiempo (wifi lento), se usa la animación SVG, que no
 * tiene sonido. Antes arrancaba a medio bajar y se quedaba trabado hasta 3 s (medido el 2026-12-24).
 * Era 2 s, pero en la app recién instalada el video tarda en arrancar cerca de 1,5 s (medido en la
 * 0.5.1) y más en la primera vez: se pasaba del límite y la intro salía muda (2026-12-14).
 */
const VIDEO_START_MS = 4000;
/** Si el video se queda quieto este rato, la intro termina en vez de dejar la pantalla trabada. */
const VIDEO_STUCK_MS = 2500;

/** Espera a que la página se vea: en una pestaña de atrás la intro corría sola y al llegar iba por el final. */
const whenVisible = (): Promise<void> =>
  document.hidden
    ? new Promise((ok) => {
        const look = () => {
          if (document.hidden) return;
          document.removeEventListener('visibilitychange', look);
          ok();
        };
        document.addEventListener('visibilitychange', look);
      })
    : Promise.resolve();

/**
 * Intro del logo a pantalla completa, al entrar. Se reproduce siempre; tocar la salta.
 * Se resuelve cuando la intro termina (o se salta).
 * Es el video con sonido (2026-12-05, `docs/marca/intro/`): horizontal o vertical según la
 * pantalla. En las apps (Windows y Android) suena solo. En un navegador que no deja sonar sin
 * un toque, arranca mudo con "Toca para el sonido": el primer toque lo activa y el segundo salta.
 * Si el video no carga a tiempo, sale la animación SVG de siempre (nunca se queda en negro).
 * powerOn: antes del logo, el "encendido" del proyector (una línea de luz que se abre, como un
 * televisor de tubo, con el corrimiento rojo/azul de la marca). Para la pantalla de la pared.
 */
export function playIntro({ holdMs = 700, powerOn = false }: { holdMs?: number; powerOn?: boolean } = {}): Promise<void> {
  // En pruebas automáticas (Playwright) se salta, para no demorar cada prueba.
  if (navigator.webdriver) return Promise.resolve();
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.setAttribute('role', 'img');
    overlay.setAttribute('aria-label', 'RASTER');
    Object.assign(overlay.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '2147483647',
      background: '#000',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
    } satisfies Partial<CSSStyleDeclaration>);
    const img = document.createElement('img');
    img.alt = '';
    Object.assign(img.style, { width: '100%', height: '100%', objectFit: 'contain' });
    overlay.append(img);

    let finished = false;
    let svgMode = false;
    let watch = 0;
    const finish = () => {
      if (finished) return;
      finished = true;
      // Fundido corto. Con la Web Animations API no depende de las preferencias del sistema.
      const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease-out', fill: 'forwards' });
      const done = () => {
        overlay.remove();
        stopVideo();
        resolve();
      };
      fade.finished.then(done, done);
      setTimeout(done, 600); // por si el navegador no anima
    };

    // ─── Video con sonido ───
    const video = document.createElement('video');
    // Se baja entero antes de empezar: así no se queda esperando datos a la mitad.
    const abort = new AbortController();
    let videoUrl = '';
    const loaded = fetch(innerHeight > innerWidth * 1.1 ? introVideoVertical : introVideo, { signal: abort.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`video ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (finished || svgMode) return;
        videoUrl = URL.createObjectURL(blob);
        video.src = videoUrl;
      });
    loaded.catch(() => undefined); // se mira en showVideo
    video.preload = 'auto';
    video.playsInline = true;
    video.controls = false;
    video.disablePictureInPicture = true;
    // Android dibuja un círculo con un "play" mientras el video no arranca (pedido del dueño,
    // 2026-12-14): póster vacío y el video invisible hasta que de verdad empieza a sonar.
    video.poster = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    Object.assign(video.style, { width: '100%', height: '100%', objectFit: 'contain', display: 'none', opacity: '0', background: '#000' } satisfies Partial<CSSStyleDeclaration>);
    const hint = document.createElement('p');
    hint.textContent = 'Toca para el sonido';
    Object.assign(hint.style, {
      position: 'absolute',
      left: '0',
      right: '0',
      bottom: '6vh',
      margin: '0',
      textAlign: 'center',
      font: '500 16px "IBM Plex Mono", monospace',
      letterSpacing: '0.12em',
      color: 'rgb(242 242 242 / 0.75)',
      display: 'none',
    } satisfies Partial<CSSStyleDeclaration>);
    overlay.append(video, hint);
    const stopVideo = () => {
      clearInterval(watch);
      abort.abort();
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      videoUrl = '';
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.remove();
      hint.remove();
    };

    const showSvg = () => {
      if (finished || svgMode) return;
      svgMode = true;
      stopVideo();
      overlay.append(img);
      setTimeout(finish, INTRO_MS + holdMs + 2500); // nunca se queda pegada
      img.src = alwaysAnimated(introSvg);
    };
    const showVideo = () => {
      if (finished) return;
      img.remove();
      video.style.display = 'block';
      const late = setTimeout(showSvg, VIDEO_START_MS);
      video.addEventListener(
        'playing',
        () => {
          clearTimeout(late);
          // Si el aviso llegó tarde (página ocupada), se devuelve: la intro se ve desde el principio.
          if (video.currentTime > 0.3) video.currentTime = 0;
          video.style.opacity = '1';
          let at = -1;
          let since = performance.now();
          watch = window.setInterval(() => {
            if (video.currentTime !== at || document.hidden) {
              at = video.currentTime;
              since = performance.now();
            } else if (performance.now() - since > VIDEO_STUCK_MS) finish();
          }, 250);
        },
        { once: true },
      );
      video.addEventListener('ended', finish, { once: true });
      video.addEventListener('error', showSvg, { once: true });
      loaded
        .then(() => {
          if (finished || svgMode) return;
          setTimeout(finish, 9000); // nunca se queda pegada
          video.muted = false;
          return video.play().catch(() => {
            // El navegador no deja sonar sin un toque: mudo, con aviso.
            if (finished || svgMode) return;
            video.muted = true;
            hint.style.display = 'block';
            return video.play();
          });
        })
        .catch(showSvg);
    };

    overlay.addEventListener('click', () => {
      if (!svgMode && video.muted && hint.style.display === 'block') {
        video.muted = false;
        hint.style.display = 'none';
        return;
      }
      finish();
    });
    img.addEventListener('load', () => setTimeout(finish, INTRO_MS + holdMs), { once: true });
    img.addEventListener('error', finish, { once: true });
    document.body.append(overlay);
    void whenVisible().then(() => {
      if (finished) return;
      if (powerOn) powerOnBeam(overlay, showVideo);
      else showVideo();
    });
  });
}

/** Duración del encendido del proyector (antes del logo). */
export const POWER_ON_MS = 1100;

/**
 * Encendido: punto de luz que se estira en una línea, la línea se abre a toda la pantalla con
 * las franjas del raster y se apaga en negro. Con la Web Animations API, así se ve siempre.
 */
function powerOnBeam(overlay: HTMLElement, then: () => void): void {
  const layer = (style: Partial<CSSStyleDeclaration>) => {
    const el = document.createElement('div');
    Object.assign(el.style, { position: 'absolute', inset: '0', pointerEvents: 'none', ...style });
    overlay.append(el);
    return el;
  };
  const beam = layer({
    background: '#F2F2F2',
    boxShadow: '0 -3px 0 #FF2D55, 0 3px 0 #2E6BFF, 0 0 40px 6px rgb(242 242 242 / 0.6)',
    transform: 'scale(0, 0.004)',
  });
  const lines = layer({
    background: 'repeating-linear-gradient(0deg, rgb(0 0 0 / 0.55) 0 2px, transparent 2px 4px)',
    opacity: '0',
  });
  const t = POWER_ON_MS;
  const anim = beam.animate(
    [
      { transform: 'scale(0, 0.004)', filter: 'brightness(1)', opacity: 1 },
      { transform: 'scale(0.02, 0.004)', offset: 0.12, easing: 'cubic-bezier(.2,.9,.2,1)' },
      { transform: 'scale(1, 0.004)', offset: 0.36 },
      { transform: 'scale(1, 0.004)', offset: 0.46, easing: 'cubic-bezier(.8,0,.2,1)' },
      { transform: 'scale(1, 1)', filter: 'brightness(1.6)', opacity: 1, offset: 0.66 },
      { transform: 'scale(1, 1)', filter: 'brightness(1)', opacity: 0 },
    ],
    { duration: t, fill: 'forwards' },
  );
  lines.animate(
    [
      { opacity: 0 },
      { opacity: 0, offset: 0.46 },
      { opacity: 1, offset: 0.66 },
      { opacity: 0 },
    ],
    { duration: t, fill: 'forwards' },
  );
  let done = false;
  const next = () => {
    if (done) return;
    done = true;
    beam.remove();
    lines.remove();
    then();
  };
  anim.finished.then(next, next);
  setTimeout(next, t + 400); // por si el navegador no anima
}

export { startBackdrop, type Backdrop } from './backdrop.ts';

export { StudioSource, type SourceFrame } from './studio-source.ts';
export { drawTankBody, drawTankCannon, drawTankPreview, drawTankWreck, TANK_BARREL, TANK_HALF, TANK_HEIGHT } from './tank.ts';
export { drawAvatar, drawBanner, drawCardBadge, drawCardName, drawFrame, drawPlayerCard } from './card.ts';
export { Shake, SHAKE, shakeTransform, type ShakeOffset } from './shake.ts';
