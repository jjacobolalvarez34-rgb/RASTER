// Animaciones del sitio que necesitan JavaScript (lo demás está en motion.css):
//  - encendido de la portada (clase is-ready) y título que se "decodifica";
//  - cascada del contenido de cada sección (índice --i por elemento);
//  - kickers ("01 / Cómo funciona") que se decodifican al aparecer la sección;
//  - barra de avance arriba, haz del proyector que sigue al mouse y luz en las tarjetas.
// Con "reducir movimiento" hay una versión suave: aparece sin desplazarse (ver motion.css) y sin haz del mouse.

import './motion.css';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

const GLYPHS = 'RASTER01#/<>[]=+*';

/** Escribe el texto como si llegara una señal: letras al azar que se van fijando de izquierda a derecha. */
function scramble(el: HTMLElement, ms: number, delay = 0): void {
  const final = el.textContent ?? '';
  if (!final.trim()) return;
  el.setAttribute('aria-label', final);
  const start = performance.now() + delay;
  const tick = (now: number) => {
    const k = Math.min(1, Math.max(0, (now - start) / ms));
    const fixed = Math.floor(final.length * k);
    let out = final.slice(0, fixed);
    for (let i = fixed; i < final.length; i++) {
      const c = final[i]!;
      out += c === ' ' ? ' ' : now < start ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
    }
    el.textContent = out;
    if (k < 1) requestAnimationFrame(tick);
    else {
      el.textContent = final;
      el.removeAttribute('aria-label');
    }
  };
  requestAnimationFrame(tick);
}

export function startMotion(): void {
  document.documentElement.classList.add('js-motion');

  // Portada: se enciende al cargar.
  const title = document.querySelector<HTMLElement>('.hero-title .rgb-split');
  requestAnimationFrame(() => {
    document.body.classList.add('is-ready');
    if (title) scramble(title, 900, 900);
  });

  // Cascada: cada grupo marca a sus hijos con su orden.
  for (const group of document.querySelectorAll<HTMLElement>('.steps, .lines, .modes, .who, .plans')) {
    if (!group.classList.contains('who')) group.classList.add('cascade');
    [...group.children].forEach((child, i) => (child as HTMLElement).style.setProperty('--i', String(i)));
  }

  // Kickers que se decodifican cuando su sección se proyecta.
  const seen = new WeakSet<Element>();
  new MutationObserver((records) => {
    for (const r of records) {
      const sec = r.target as HTMLElement;
      if (!sec.classList.contains('is-on') || seen.has(sec)) continue;
      seen.add(sec);
      const kicker = sec.querySelector<HTMLElement>('.kicker');
      if (kicker) scramble(kicker, 600, 250);
    }
  }).observe(document.querySelector('main')!, { attributes: true, attributeFilter: ['class'], subtree: true });

  // Barra de avance.
  const bar = document.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.append(bar);
  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.setProperty('--p', String(max > 0 ? Math.min(1, scrollY / max) : 0));
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (!finePointer || reduced) return;

  // Haz del proyector que sigue al mouse (con un poco de retraso, como una luz pesada).
  const beam = document.createElement('div');
  beam.className = 'beam-cursor';
  beam.setAttribute('aria-hidden', 'true');
  document.body.append(beam);
  let tx = innerWidth / 2;
  let ty = innerHeight / 3;
  let x = tx;
  let y = ty;
  let moving = false;
  const follow = () => {
    x += (tx - x) * 0.12;
    y += (ty - y) * 0.12;
    beam.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    if (Math.abs(tx - x) + Math.abs(ty - y) > 0.5) requestAnimationFrame(follow);
    else moving = false;
  };
  addEventListener(
    'pointermove',
    (e) => {
      tx = e.clientX;
      ty = e.clientY;
      beam.classList.add('is-on');
      if (!moving) {
        moving = true;
        requestAnimationFrame(follow);
      }
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => beam.classList.remove('is-on'));

  // Luz que sigue al puntero dentro de cada tarjeta.
  for (const card of document.querySelectorAll<HTMLElement>('.line, .mode, .plan')) {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  }
}
