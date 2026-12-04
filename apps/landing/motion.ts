// Animaciones del sitio que necesitan JavaScript (lo demás está en motion.css). Versión
// cinematográfica (2026-12-04): se ven siempre, también con "reducir movimiento" (D-026).
//  - Entrada: línea del proyector que se abre, el logo cae y golpea (destello y temblor).
//  - Profundidad al bajar: la portada se aleja (logo, título y texto a distintas velocidades).
//  - Títulos que se dibujan por franjas con rojo y azul que se juntan (CSS); contenido que entra
//    como una señal; kickers que se escriben con cursor de bloque.
//  - Cintas de texto gigante que corren con la velocidad del scroll y se inclinan.
//  - Tarjetas que se inclinan hacia el mouse, botones con imán, haz que sigue al mouse.
//  - Barra de avance arriba y líneas de barrido de pantalla.

import './motion.css';

const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
/** Escribe el texto letra por letra con un cursor de bloque (como una consola). */
function typeOn(node: HTMLElement, cps: number, delay = 0): void {
  const final = node.textContent ?? '';
  if (!final.trim()) return;
  node.setAttribute('aria-label', final);
  node.textContent = '';
  node.classList.add('is-typing');
  const start = performance.now() + delay;
  const tick = (now: number) => {
    const n = Math.max(0, Math.floor(((now - start) / 1000) * cps));
    node.textContent = final.slice(0, n);
    if (n < final.length) requestAnimationFrame(tick);
    else
      setTimeout(() => {
        node.classList.remove('is-typing');
        node.removeAttribute('aria-label');
      }, 900);
  };
  requestAnimationFrame(tick);
}

function el(cls: string, parent: HTMLElement = document.body): HTMLDivElement {
  const d = document.createElement('div');
  d.className = cls;
  d.setAttribute('aria-hidden', 'true');
  parent.append(d);
  return d;
}

export function startMotion(): void {
  document.documentElement.classList.add('js-motion');

  // ─── Entrada ───
  const intro = el('intro');
  el('intro-line', intro);
  const flash = el('slam-flash');
  setTimeout(() => {
    intro.remove();
    flash.remove();
  }, 2200);
  el('scanlines');
  requestAnimationFrame(() => document.body.classList.add('is-ready'));

  // ─── Títulos, cascadas y kickers ───
  for (const group of document.querySelectorAll<HTMLElement>('.steps, .lines, .modes, .who, .plans')) {
    if (!group.classList.contains('who')) group.classList.add('cascade');
    [...group.children].forEach((child, i) => (child as HTMLElement).style.setProperty('--i', String(i)));
  }
  const seen = new WeakSet<Element>();
  new MutationObserver((records) => {
    for (const r of records) {
      const sec = r.target as HTMLElement;
      if (!sec.classList.contains('is-on') || seen.has(sec)) continue;
      seen.add(sec);
      const kicker = sec.querySelector<HTMLElement>('.kicker');
      if (kicker) typeOn(kicker, 38, 120);
    }
  }).observe(document.querySelector('main')!, { attributes: true, attributeFilter: ['class'], subtree: true });

  // ─── Scroll: barra, profundidad de la portada y cintas ───
  const bar = el('progress');
  const hero = document.querySelector<HTMLElement>('.hero');
  const depth: [HTMLElement | null, number, number][] = [
    // Lo de arriba se queda menos atrás que lo de abajo: se separan al bajar, nunca se montan.
    [document.querySelector('.hero-logo'), 0.08, 0.0007],
    [document.querySelector('.hero-title'), 0.2, 0.0002],
    [document.querySelector('.hero-lead'), 0.3, 0],
    [document.querySelector('.hero-actions'), 0.38, 0],
  ];
  const marquees = [...document.querySelectorAll<HTMLElement>('.marquee-track')].map((track, i) => {
    // Se duplica el contenido para que la cinta no tenga fin.
    track.append(...[...track.children].map((c) => c.cloneNode(true)));
    return { track, x: 0, dir: i % 2 ? 1 : -1, visible: true };
  });
  const mio = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const m = marquees.find((q) => q.track.parentElement === e.target);
      if (m) m.visible = e.isIntersecting;
    }
  });
  marquees.forEach((m) => mio.observe(m.track.parentElement!));

  let lastY = scrollY;
  let vel = 0;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const y = scrollY;
    const dy = y - lastY;
    lastY = y;
    vel += (dy / Math.max(dt, 0.001) - vel) * 0.12;

    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;

    if (hero && y < innerHeight * 1.2) {
      const fade = Math.max(0, 1 - y / (innerHeight * 0.75));
      for (const [node, speed, grow] of depth) {
        if (!node) continue;
        node.style.translate = `0 ${y * speed}px`;
        node.style.scale = String(1 + y * grow);
        node.style.opacity = node.classList.contains('hero-logo') || document.body.classList.contains('is-ready') ? String(fade) : '';
      }
    }

    for (const m of marquees) {
      if (!m.visible) continue;
      const half = m.track.scrollWidth / 2;
      m.x += m.dir * (60 + Math.abs(vel) * 0.35) * dt;
      if (m.x < -half) m.x += half;
      if (m.x > 0) m.x -= half;
      const skew = Math.max(-12, Math.min(12, vel * 0.01 * -m.dir));
      m.track.style.transform = `translate3d(${m.x}px, 0, 0) skewX(${skew}deg)`;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // Hasta que termina la entrada, la opacidad de la portada la maneja la animación.
  for (const [node] of depth) node?.style.removeProperty('opacity');

  if (!finePointer) return;

  // ─── Haz del proyector que sigue al mouse ───
  const beam = el('beam-cursor');
  let tx = innerWidth / 2;
  let ty = innerHeight / 3;
  let x = tx;
  let yb = ty;
  let moving = false;
  const follow = () => {
    x += (tx - x) * 0.12;
    yb += (ty - yb) * 0.12;
    beam.style.transform = `translate3d(${x}px, ${yb}px, 0)`;
    if (Math.abs(tx - x) + Math.abs(ty - yb) > 0.5) requestAnimationFrame(follow);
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

  // ─── Tarjetas que se inclinan hacia el mouse ───
  for (const card of document.querySelectorAll<HTMLElement>('.line, .mode, .plan')) {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.classList.add('is-tilt');
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
      card.style.transform = `perspective(900px) rotateX(${-py * 10}deg) rotateY(${px * 12}deg) translateY(-6px)`;
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('is-tilt');
      card.style.transform = '';
    });
  }

  // ─── Botones con imán ───
  for (const btn of document.querySelectorAll<HTMLElement>('.btn')) {
    btn.addEventListener('pointermove', (e) => {
      if (btn.getAttribute('aria-disabled') === 'true') return;
      const r = btn.getBoundingClientRect();
      btn.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.25}px ${(e.clientY - r.top - r.height / 2) * 0.35}px`;
    });
    btn.addEventListener('pointerleave', () => (btn.style.translate = ''));
  }
}
