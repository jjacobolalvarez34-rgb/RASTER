// Animaciones del sitio que necesitan JavaScript (lo demás está en motion.css). Versión
// cinematográfica (2026-12-04): se ven siempre, también con "reducir movimiento" (D-026).
//  - Entrada: línea del proyector que se abre, el logo cae y golpea (destello y temblor).
//  - Profundidad al bajar: la portada se aleja (logo, título y texto a distintas velocidades).
//  - Títulos que se dibujan por franjas con rojo y azul que se juntan (CSS); contenido que entra
//    como una señal; kickers que se escriben con cursor de bloque.
//  - Cintas de texto gigante que corren con la velocidad del scroll y se inclinan.
//  - Tarjetas que se inclinan hacia el mouse, botones con imán, haz que sigue al mouse.
//  - Barra de avance arriba y líneas de barrido de pantalla.
//  - Saltos del menú con barrido: una cortina baja, salta a la sección y la descubre (2026-12-05).
//  - Entre páginas (portada, comunidad, descargas) la misma cortina: baja antes de irse y se
//    levanta en la página nueva, que espera tapada (2026-12-15: antes se veía la página y
//    después el efecto).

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

  // Con red lenta, la entrada espera las letras de la marca (hasta 2,5 s): así el título nunca sale
  // primero con otra letra y después cambia.
  const fonts = document.fonts
    ? Promise.all([document.fonts.load('900 1em Unbounded'), document.fonts.load('400 1em "IBM Plex Mono"')]).catch(() => undefined)
    : Promise.resolve();
  // ─── Entrada ───
  // La página está tapada desde el CSS (`body::before`) hasta que arranca la entrada.
  const uncover = () => document.documentElement.classList.add('is-uncovered');
  const fromPage = takePageWipe();
  const startIntro = () => {
    if (fromPage !== null) {
      // Viene de otra página del sitio: la cortina ya está abajo; se levanta y descubre esta.
      const wipe = el('jump-wipe is-on');
      el('jump-label', wipe).textContent = fromPage;
      wipe.style.clipPath = 'inset(0 0 0 0)';
      uncover();
      requestAnimationFrame(() => document.body.classList.add('is-ready'));
      wipe
        .animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }], { duration: 420, delay: 80, easing: 'cubic-bezier(0.1, 0.6, 0.3, 1)', fill: 'forwards' })
        .finished.finally(() => wipe.remove());
      return;
    }
    uncover();
    const intro = el('intro');
    el('intro-line', intro);
    const flash = el('slam-flash');
    setTimeout(() => {
      intro.remove();
      flash.remove();
    }, 2200);
    requestAnimationFrame(() => document.body.classList.add('is-ready'));
  };
  void Promise.race([fonts, new Promise((ok) => setTimeout(ok, 2500))]).then(startIntro);
  el('scanlines');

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
    // La nota va con los botones (mismo ritmo): si se quedara quieta, los botones se le montarían encima.
    [document.querySelector('.hero-note'), 0.38, 0],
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

  jumpWipe();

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

/**
 * Saltos del menú (2026-12-05). Recorrer toda la página con el desplazamiento suave hace que
 * cada sección del camino dispare su entrada y se ve trabado. En su lugar: una cortina con
 * líneas de pantalla baja (con el borde de luz rojo y azul), se salta al instante a la sección
 * y la cortina sigue bajando para descubrirla. Para saltos cortos queda el desplazamiento suave.
 */
function jumpWipe(): void {
  const wipe = el('jump-wipe');
  const label = el('jump-label', wipe);
  const edge = el('jump-edge');
  const HEADER = 80; // igual que scroll-padding-top en style.css
  let jumping = false;
  const sweep = (duration: number, easing: string) =>
    edge.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${innerHeight}px)` }], { duration, easing, fill: 'forwards' });

  // Volver con "atrás": el navegador puede traer la página tal como quedó (con la cortina abajo).
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    wipe.getAnimations().forEach((a) => a.cancel());
    edge.getAnimations().forEach((a) => a.cancel());
    wipe.classList.remove('is-on');
    edge.classList.remove('is-on');
    jumping = false;
  });

  document.addEventListener('click', (e) => {
    if (jumping || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    // A otra página del sitio: baja la cortina, se va, y la página nueva la levanta.
    const page = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
    if (page && isSitePage(page)) {
      e.preventDefault();
      jumping = true;
      const text = page.textContent?.trim() ?? '';
      label.textContent = text;
      wipe.classList.add('is-on');
      edge.classList.add('is-on');
      sweep(260, 'cubic-bezier(0.7, 0, 0.9, 0.4)');
      const go = () => {
        try {
          sessionStorage.setItem(PAGE_WIPE, text.slice(0, 40));
        } catch {
          /* sin almacenamiento: la página nueva entra con su entrada de siempre */
        }
        location.href = page.href;
      };
      wipe
        .animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], { duration: 260, easing: 'cubic-bezier(0.7, 0, 0.9, 0.4)', fill: 'forwards' })
        .finished.then(go, go);
      return;
    }
    const a = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    const id = a?.getAttribute('href')?.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!a || !target) return;
    const top = Math.max(0, target.getBoundingClientRect().top + scrollY - HEADER);
    if (Math.abs(top - scrollY) < innerHeight * 1.2) return; // cerca: basta el desplazamiento suave
    e.preventDefault();
    jumping = true;
    label.textContent = a.textContent?.trim() ?? '';
    wipe.classList.add('is-on');
    edge.classList.add('is-on');
    const IN = 'cubic-bezier(0.7, 0, 0.9, 0.4)';
    const OUT = 'cubic-bezier(0.1, 0.6, 0.3, 1)';
    sweep(260, IN);
    wipe
      .animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], { duration: 260, easing: IN, fill: 'forwards' })
      .finished.then(() => {
        const root = document.documentElement;
        root.style.scrollBehavior = 'auto';
        scrollTo(0, top);
        root.style.scrollBehavior = '';
        history.pushState(null, '', `#${id}`);
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        sweep(380, OUT);
        return wipe.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }], { duration: 380, delay: 60, easing: OUT, fill: 'forwards' })
          .finished;
      })
      .finally(() => {
        wipe.classList.remove('is-on');
        edge.classList.remove('is-on');
        jumping = false;
      });
  });
}

/** Marca que deja una página al irse con la cortina (el texto del enlace), para la siguiente. */
const PAGE_WIPE = 'raster-cortina';

/** ¿Llegamos desde otra página del sitio con la cortina abajo? Devuelve el texto y la borra. */
function takePageWipe(): string | null {
  try {
    const v = sessionStorage.getItem(PAGE_WIPE);
    sessionStorage.removeItem(PAGE_WIPE);
    return v;
  } catch {
    return null;
  }
}

/** Un enlace a otra página de este sitio (no a una sección de la misma, ni a un archivo, ni afuera). */
export function isSitePage(a: HTMLAnchorElement): boolean {
  if (a.target && a.target !== '_self') return false;
  if (a.hasAttribute('download')) return false;
  let url: URL;
  try {
    url = new URL(a.href, location.href);
  } catch {
    return false;
  }
  if (url.origin !== location.origin) return false;
  if (url.pathname === location.pathname) return false; // misma página (con o sin #)
  return url.pathname.endsWith('/') || url.pathname.endsWith('.html');
}
