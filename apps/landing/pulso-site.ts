// Páginas de la comunidad de PULSO (D-105): identidad propia, sin el muro de LED de RASTER.
// La barra se encoge al bajar, el círculo de abajo sube al principio (como en osu!) y la banda
// de arriba es un ecualizador que respira.

import './pulso.css';
import './pulso.ts';
import './pulso-subir.ts';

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

const eq = document.getElementById('pn-eq');
if (eq) {
  const n = Math.max(24, Math.min(96, Math.round(window.innerWidth / 16)));
  for (let i = 0; i < n; i++) {
    const b = document.createElement('i');
    // Una onda suave con algo de azar: parece una canción, no un patrón.
    const h = 30 + 45 * Math.abs(Math.sin(i * 0.37)) + Math.random() * 25;
    b.style.setProperty('--h', `${Math.min(100, h).toFixed(0)}%`);
    b.style.setProperty('--dl', `${(-Math.random() * 1.6).toFixed(2)}s`);
    eq.append(b);
  }
}
