// Movimiento de la comunidad de PULSO (D-118): la bolita del juego salta de barra en barra sobre
// el ecualizador de arriba y los títulos se encienden palabra por palabra, como la letra al cantar.
// Con "reducir movimiento" en el sistema no se mueve nada.

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Parte un título en palabras para que se enciendan una por una (el dibujo está en pulso.css). */
export function sing(title: HTMLElement): void {
  const words = (title.textContent ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length || still()) return;
  title.replaceChildren(
    ...words.flatMap((word, i) => {
      const w = document.createElement('span');
      w.className = 'sing';
      // Un título muy largo no puede tardar más que uno corto.
      w.style.setProperty('--w', `${Math.min(i, 6)}`);
      w.textContent = word;
      return i ? [' ', w] : [w];
    }),
  );
}

const HOP_MS = 480; // 125 pulsos por minuto

/** Puntos de un salto en arco entre dos alturas, siempre por encima de las dos. */
export function hop(x0: number, y0: number, x1: number, y1: number, rise: number, steps = 10) {
  const top = Math.min(y0, y1) - rise;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    // Sube y baja como algo que cae: cada mitad es media parábola.
    const y = t < 0.5 ? top + (y0 - top) * (1 - 2 * t) ** 2 : top + (y1 - top) * (2 * t - 1) ** 2;
    return { x: x0 + (x1 - x0) * t, y };
  });
}

/** Llena la banda de arriba con barras y pone a la bolita a saltar sobre ellas. */
export function equalizer(eq: HTMLElement): void {
  const n = Math.max(24, Math.min(96, Math.round(window.innerWidth / 16)));
  const bars = Array.from({ length: n }, (_, i) => {
    const b = document.createElement('i');
    // Una onda suave con algo de azar: parece una canción, no un patrón.
    const h = Math.min(100, 30 + 45 * Math.abs(Math.sin(i * 0.37)) + Math.random() * 25);
    b.style.setProperty('--h', `${h.toFixed(0)}%`);
    b.style.setProperty('--dl', `${(-Math.random() * 1.6).toFixed(2)}s`);
    return b;
  });
  eq.append(...bars);
  if (still() || !eq.animate || !('IntersectionObserver' in window)) return;

  const ball = document.createElement('b');
  ball.className = 'pn-ball';
  eq.append(ball);
  let at = -1;
  let from = { x: -20, y: 0 };
  let seen = false;
  let moving = false;

  const next = () => {
    if (!seen || document.hidden) {
      moving = false;
      return;
    }
    moving = true;
    const each = eq.clientWidth / n;
    const jump = Math.max(3, Math.round(84 / each));
    if (at >= n - 1) {
      at = -1;
      from = { x: -20, y: 0 };
    }
    at = Math.min(n - 1, at + jump);
    const bar = bars[at]!;
    const to = { x: bar.offsetLeft + bar.offsetWidth / 2, y: bar.offsetTop };
    const path = hop(from.x, from.y, to.x, to.y, 20);
    from = to;
    // La barra sube a recibirla, se hunde con el golpe y vuelve a lo suyo.
    bar.animate(
      [
        { transform: 'scaleY(1)', backgroundColor: 'transparent', offset: 0.45 },
        { transform: 'scaleY(1)', backgroundColor: '#fff', offset: 0.5 },
        { transform: 'scaleY(0.7)', backgroundColor: '#fff', offset: 0.62 },
      ],
      { duration: HOP_MS * 2 },
    );
    ball.animate(
      path.map((p) => ({ transform: `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)` })),
      { duration: HOP_MS, fill: 'forwards' },
    ).onfinish = next;
  };
  const wake = () => {
    if (!moving && seen && !document.hidden) next();
  };
  // Si la banda no se ve o la pestaña está atrás, la bolita descansa.
  new IntersectionObserver((es) => {
    seen = !!es.at(-1)?.isIntersecting;
    wake();
  }).observe(eq);
  document.addEventListener('visibilitychange', wake);
}
