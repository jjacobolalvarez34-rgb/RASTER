// RASTER como aplicación (D-180): guardarla en el celular o en el computador desde la misma página, abrirla sin
// internet y que el gesto de "atrás" del celular no la cierre en plena partida. Solo en la versión web.

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let ask: InstallPrompt | null = null;
let changed = (): void => {};
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // el aviso del navegador tapa el menú: se ofrece desde el inicio de RASTER
  ask = e as InstallPrompt;
  changed();
});

export type Phone = 'iphone' | 'android' | 'otro';
/** De qué aparato es. El iPad dice que es un Mac: se le reconoce por los dedos. */
export function phoneOf(agent: string, touchPoints: number): Phone {
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1)) return 'iphone';
  return /Android/.test(agent) ? 'android' : 'otro';
}
/** Los pasos a mano, donde el navegador no trae el botón. */
export function stepsOf(phone: Phone): string[] {
  return phone === 'iphone'
    ? ['Ábrela en Safari y toca Compartir: el cuadro con la flecha hacia arriba.', 'Baja y elige «Agregar a inicio».', 'Entra desde el ícono de RASTER.']
    : ['Ábrela en Chrome y toca el menú: los tres puntos.', 'Elige «Instalar app» o «Agregar a la pantalla principal».', 'Entra desde el ícono de RASTER.'];
}
const installed = (): boolean =>
  ['fullscreen', 'standalone'].some((m) => matchMedia(`(display-mode: ${m})`).matches && !document.fullscreenElement) || (navigator as { standalone?: boolean }).standalone === true;

export function setupInstall(): void {
  if ('serviceWorker' in navigator && window.isSecureContext) void navigator.serviceWorker.register('./sw.js').catch((e: unknown) => console.warn('Sin modo sin internet:', e));

  const phone = phoneOf(navigator.userAgent, navigator.maxTouchPoints);
  const item = document.querySelector<HTMLElement>('#home-install');
  const turnBox = document.querySelector<HTMLElement>('.touch-turn-box');
  const go = (): void => {
    if (!ask) return showSteps(phone);
    const now = ask;
    ask = null; // cada permiso sirve una sola vez
    void now.prompt().then(() => now.userChoice).finally(changed);
  };
  // En vertical, el aviso de girar tapa el inicio: también se ofrece ahí.
  const low = document.createElement('button');
  low.type = 'button';
  low.className = 'touch-turn-skip';
  low.dataset.testid = 'touch-turn-install';
  low.textContent = 'Instalar la app';
  low.addEventListener('click', go);
  turnBox?.append(low);
  changed = () => {
    // En un computador solo si el navegador puede; en un celular siempre, aunque toque a mano.
    const off = installed() || (!ask && phone === 'otro');
    if (item) item.hidden = off;
    low.hidden = off;
  };
  changed();
  addEventListener('raster-install', go);
  addEventListener('appinstalled', () => { ask = null; if (item) item.hidden = true; low.hidden = true; });

  // "Atrás" en Android: del juego a la pausa, de ahí al catálogo, al inicio, y solo entonces sale.
  if (phone !== 'android') return;
  const hold = (): void => history.pushState({ raster: true }, '');
  hold();
  addEventListener('popstate', () => {
    if ((window as unknown as { __rasterStep: () => boolean }).__rasterStep()) hold();
    else history.back();
  });
}

function showSteps(phone: Phone): void {
  const box = document.createElement('div');
  box.className = 'install-card';
  box.dataset.testid = 'install-card';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Instalar RASTER');
  const inner = document.createElement('div'), title = document.createElement('h2'), list = document.createElement('ol'), ok = document.createElement('button');
  title.textContent = 'Instalar RASTER';
  for (const s of stepsOf(phone)) {
    const li = document.createElement('li');
    li.textContent = s;
    list.append(li);
  }
  ok.type = 'button';
  ok.textContent = 'Entendido';
  inner.append(title, list, ok);
  box.append(inner);
  const close = (): void => { box.remove(); removeEventListener('keydown', key, true); };
  const key = (e: KeyboardEvent): void => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); close(); } };
  ok.addEventListener('click', close);
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  addEventListener('keydown', key, true);
  document.body.append(box);
}
