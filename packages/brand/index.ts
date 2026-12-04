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
 */
export function playIntro({ holdMs = 700 }: { holdMs?: number } = {}): Promise<void> {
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
    setTimeout(finish, INTRO_MS + holdMs + 2500); // nunca se queda pegada
    img.src = alwaysAnimated(introSvg);
    document.body.append(overlay);
  });
}

export { startBackdrop, type Backdrop } from './backdrop.ts';
