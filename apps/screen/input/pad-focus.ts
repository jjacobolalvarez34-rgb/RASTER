// Mover el foco con la cruz del mando dentro de una ventana (Cuenta, Comunidad, Arte): va al
// control más cercano en esa dirección, prefiriendo los que están alineados.

export type PadDir = 'up' | 'down' | 'left' | 'right';

let crossing = false;
/** Si el foco se está moviendo ahora con la cruz (el teclado en pantalla no se abre solo por eso). */
export const movingByCross = (): boolean => crossing;

/** Mueve el foco dentro de `root` entre los elementos de `selector` que se ven. */
export function moveFocusIn(root: HTMLElement, dir: PadDir, selector: string): void {
  const all = [...root.querySelectorAll<HTMLElement>(selector)].filter((x) => x.offsetParent !== null);
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !all.includes(cur)) {
    crossing = true;
    try {
      all[0]?.focus();
    } finally {
      crossing = false;
    }
    return;
  }
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const x of all) {
    if (x === cur) continue;
    const b = x.getBoundingClientRect();
    const dx = b.left + b.width / 2 - ax;
    const dy = b.top + b.height / 2 - ay;
    const along = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
    const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (along <= 4) continue;
    const score = along + across * 2.5;
    if (score < bestScore) [best, bestScore] = [x, score];
  }
  crossing = true;
  try {
    best?.focus();
  } finally {
    crossing = false;
  }
  best?.scrollIntoView({ block: 'nearest' });
}
