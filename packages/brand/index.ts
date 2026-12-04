// Marca RASTER en la web: logos animados e intro que SIEMPRE se reproducen.
//
// Los SVG de docs/marca/ apagan su animación con `prefers-reduced-motion`. Aquí se
// quita esa regla y se usan como imagen aislada (blob): así la intro se ve aunque el
// celular tenga "reducir movimiento" o ahorro de batería (decisión del dueño, D-013).

import introSvg from '../../docs/marca/animados/raster-logo-intro.svg?raw';
import glitchSvg from '../../docs/marca/animados/raster-logo-glitch.svg?raw';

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
 * Intro del logo a pantalla completa, al entrar. Se reproduce siempre; tocar la salta.
 * Se resuelve cuando la intro termina (o se salta).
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
    const finish = () => {
      if (finished) return;
      finished = true;
      // Fundido corto. Con la Web Animations API no depende de las preferencias del sistema.
      const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease-out', fill: 'forwards' });
      const done = () => {
        overlay.remove();
        resolve();
      };
      fade.finished.then(done, done);
      setTimeout(done, 600); // por si el navegador no anima
    };

    overlay.addEventListener('click', finish);
    img.addEventListener('load', () => setTimeout(finish, INTRO_MS + holdMs), { once: true });
    img.addEventListener('error', finish, { once: true });
    const showLogo = () => {
      if (finished) return;
      setTimeout(finish, INTRO_MS + holdMs + 2500); // nunca se queda pegada
      img.src = alwaysAnimated(introSvg);
    };
    document.body.append(overlay);
    if (powerOn) powerOnBeam(overlay, showLogo);
    else showLogo();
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
