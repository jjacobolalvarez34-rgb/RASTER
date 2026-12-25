// Páginas de la comunidad de PULSO (D-105): identidad propia, sin el muro de LED de RASTER.
// La barra se encoge al bajar, el círculo de abajo sube al principio (como en osu!) y la banda
// de arriba es un ecualizador con la bolita saltando encima (pulso-anim.ts).

import './pulso.css';
import './pulso.ts';
import './pulso-subir.ts';
import './pulso-gente.ts';
import { equalizer, sing } from './pulso-anim.ts';
import { activeSession, env } from './nube.ts';
import { isModerator } from './revisar.ts';

const bar = document.getElementById('pn');
const up = document.getElementById('to-top');
let ticking = false;
const onScroll = () => {
  ticking = false;
  const y = window.scrollY;
  bar?.classList.toggle('is-scrolled', y > 24);
  up?.classList.toggle('on', y > 600);
};
window.addEventListener(
  'scroll',
  () => {
    if (!ticking) requestAnimationFrame(onScroll);
    ticking = true;
  },
  { passive: true },
);
up?.addEventListener('click', () => window.scrollTo({ top: 0 }));
onScroll();

// A quien puede aprobar niveles le sale "por revisar" en el menú, apenas entra con su cuenta.
const nav = document.querySelector<HTMLElement>('.pn-nav');
const here = /\/pulso\/revisar\//.test(location.pathname);
const showReview = async () => {
  const { url, key } = env();
  const s = url && key ? await activeSession(url, key) : null;
  const ok = here || (!!s && (await isModerator(url, key, s).catch(() => false)));
  const old = nav?.querySelector('[data-testid="nav-review"]');
  if (!ok) old?.remove();
  else if (nav && !old) {
    const a = document.createElement('a');
    a.href = new URL('../revisar/', nav.querySelectorAll('a')[1]!.href).href;
    a.textContent = 'por revisar';
    a.dataset.testid = 'nav-review';
    if (here) a.setAttribute('aria-current', 'page');
    nav.append(a);
  }
};
document.addEventListener('raster-sesion', () => void showReview());
void showReview();

const eq = document.getElementById('pn-eq');
if (eq) equalizer(eq);
document.querySelectorAll<HTMLElement>('.big-title, .pn-strip h1').forEach(sing);
