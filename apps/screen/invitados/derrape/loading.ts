// DAKART: la pantalla de carga. Fotos de la tierra que se va a correr, tomadas dentro del juego, que pasan una a una.
// Armar la tierra ocupa el hilo de la página varios segundos: por eso las fotos se mueven solo con opacidad y
// transformación, que la tarjeta de video sigue animando aunque la página esté ocupada.

import { dakartLogo } from './logo.ts';

const STEP = 3400, FADE = 900;
/** Cuántas fotos hay de cada tierra (foto-<tierra>-<n>.webp, junto al juego). */
const PHOTOS: Record<string, number> = { travesia: 4, nevado: 4, duna: 4, ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`rally${i + 1}`, 3])) };
export const photosOf = (map: string): string[] => Array.from({ length: PHOTOS[map] ?? 2 }, (_, i) => new URL(`foto-${map}-${i + 1}.webp`, location.href).href);

const TREK = ['En cada hito paras 10 segundos y el equipo te repara el carro.', 'No hay camino marcado: tú escoges por dónde.', 'La carta no pausa la carrera. Mírala en terreno plano.', 'Los saltos largos y los derrapes cargan el nitro.', 'La transmisión en vivo se puede ver mientras manejas.'];
const TRACK = ['Frena antes de la curva y acelera al salir.', 'Derrapar carga el nitro. Guárdalo para la recta.', 'Los golpes dañan partes distintas: mira el plano del carro.', 'Si te quedas atascado, puedes volver a la pista.'];

const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Pone las fotos y espera, sin pasarse de medio segundo, a que la primera se pueda ver. */
export async function openLoading(box: HTMLElement, map: string, trek: boolean): Promise<void> {
  const reel = box.querySelector<HTMLElement>('.reel')!, tips = trek ? TREK : TRACK;
  box.querySelector('.logo')!.innerHTML = dakartLogo();
  box.querySelector('.tip')!.textContent = tips[Math.floor(Math.random() * tips.length)]!;
  const urls = photosOf(map), turn = Math.floor(Math.random() * urls.length), all = urls.length * STEP;
  const imgs = urls.map((_, i) => {
    const img = new Image();
    img.alt = '';
    img.src = urls[(i + turn) % urls.length]!;
    // Si falta una foto, queda el fondo.
    img.onerror = () => img.remove();
    return img;
  });
  await Promise.race([imgs[0]!.decode().catch(() => {}), new Promise((ok) => setTimeout(ok, 500))]);
  reel.replaceChildren(...imgs);
  if (reduced()) { for (const i of imgs.slice(1)) i.remove(); imgs[0]!.style.opacity = '1'; return; }
  const a = FADE / all, b = STEP / all, one = urls.length === 1;
  for (const [i, img] of imgs.entries()) {
    const side = i % 2 ? -1 : 1, from = `scale(1.05) translateX(${side * 1.2}%)`, to = `scale(1.13) translateX(${-side * 1.2}%)`;
    img.animate(one ? [{ opacity: 0, transform: from }, { opacity: 1, offset: 0.1 }, { opacity: 1, transform: to }] : [{ opacity: 0, transform: from, offset: 0 }, { opacity: 1, offset: a }, { opacity: 1, offset: b }, { opacity: 0, transform: to, offset: Math.min(1, a + b) }, { opacity: 0, transform: to, offset: 1 }], { duration: all, delay: i * STEP, iterations: one ? 1 : Infinity, fill: 'both' });
  }
}
export const closeLoading = (box: HTMLElement): void => { box.hidden = true; box.querySelector('.reel')!.replaceChildren(); };
