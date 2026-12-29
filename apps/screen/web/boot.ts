// Arranque de la versión web (Etapa 6, opción A, D-044): primero el servidor de RASTER dentro de la
// página, después la pantalla de siempre. Un solo aparato, con teclado o mandos; sin celulares.
import './shims/process.ts';
import { seedFile } from './shims/fs.ts';
import { memServer } from './bus.ts';
import { setupInstall } from './install.ts';

declare global {
  interface Window {
    __RASTER_WEB__?: boolean;
  }
}
window.__RASTER_WEB__ = true;
document.documentElement.classList.add('is-web'); // el catálogo ocupa todo: aquí no hay panel del QR

// En la web se juega en un solo aparato: sin Modo Fiesta (celulares), sin cuenta y sin tienda.
const hide = (sel: string) => document.querySelector<HTMLElement>(sel)?.setAttribute('hidden', '');
hide('[data-testid="home-fiesta"]');
hide('[data-testid="home-cuenta"]');
hide('[data-testid="home-comunidad"]');
hide('[data-testid="console-store"]'); // la Tienda guarda juegos en el computador: solo en el programa
hide('[data-testid="home-arte"]'); // sube archivos al servidor del programa instalado
// Sin celulares: ni QR ni código de sala en el catálogo (salía una dirección que no existe).
const join = document.querySelector<HTMLElement>('.console-join');
if (join) join.style.display = 'none';
// En un celular o tableta se juega con el mando dibujado en la pantalla (input/touch-pad.ts).
const touch = matchMedia('(pointer: coarse)').matches;
const consolaHint = document.querySelector('[data-testid="home-consola"] small');
if (consolaHint) consolaHint.textContent = touch ? 'DAKART y todos los juegos · toca uno' : 'DAKART y todos los juegos';
const here = document.querySelector('#amigos-aqui-text');
if (here) here.textContent = touch ? 'Todos frente a este celular, cada quien con un control conectado.' : 'Todos frente a esta pantalla, con controles o compartiendo el teclado.';
const how = document.querySelector('.console-how');
if (how) how.textContent = touch ? 'Toca un juego y aprieta A en el mando de la pantalla para entrar.' : 'Conecta un mando y aprieta cualquier botón, o usa el teclado (flechas o WASD).';
// Los avisos de abajo, sin la Tienda ni el panel del operador, que aquí no existen.
const homeHint = document.querySelector('.home-hint');
if (homeHint) homeHint.textContent = touch ? 'Toca para elegir' : 'Mando: cruz y A · Teclado: flechas y Enter · o haz clic';
const consoleHint = document.querySelector('.console-hint');
if (consoleHint) consoleHint.textContent = touch ? 'Toca un juego para jugar' : 'A o Enter: jugar · B o Esc: volver · En un juego: Select o mantener Esc para salir';
const note = document.createElement('p');
note.className = 'web-note';
note.dataset.testid = 'web-note';
note.innerHTML = 'Versión web de prueba, en un solo aparato. Con celulares como control y en la pared: <a href="../descargas/">descarga RASTER</a>.';
document.querySelector('.home-head')?.append(note);

// Juegos invitados que vienen con la versión web: el servidor los busca en su carpeta de siempre.
const GUESTS = '/raster/apps/screen/public/invitados';
const manifests = {
  ...import.meta.glob<string>('../public/invitados/*/raster.json', { query: '?raw', import: 'default', eager: true }),
  ...import.meta.glob<string>('../../../store/juegos/*/raster.json', { query: '?raw', import: 'default', eager: true }),
  // Solo en la web (no en el programa ni en Android): el paseo de la gatita, del regalo de diciembre.
  ...import.meta.glob<string>('./invitados/*/raster.json', { query: '?raw', import: 'default', eager: true }),
};
for (const [file, raw] of Object.entries(manifests)) {
  const id = file.split('/').slice(-2, -1)[0]!;
  seedFile(`${GUESTS}/${id}/raster.json`, raw);
  try {
    const entry = (JSON.parse(raw) as { entry?: string }).entry ?? 'index.html';
    seedFile(`${GUESTS}/${id}/${entry}`, ''); // el servidor solo revisa que exista; lo sirve la página
  } catch {
    /* manifiesto dañado: el servidor avisa */
  }
}

await import('../../../server/index.ts');
(window as unknown as { __rasterWebServer: unknown }).__rasterWebServer = memServer(); // para revisar desde las pruebas
await import('../main.ts');
setupInstall();
