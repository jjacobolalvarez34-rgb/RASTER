// RASTER ONE para computador (D-017).
// Arranca el servidor de RASTER dentro del programa y abre la pantalla a pantalla completa.
// Con dos monitores (laptop + proyector): la pantalla va al proyector y el panel del
// operador queda en la laptop. Sin internet: todo corre en este computador.
//
// Arranque (D-028): la ventana de carga (solo el logo) sale apenas abre el programa; mientras,
// arranca el servidor y la pantalla carga escondida. Cuando la pantalla está lista, se muestra
// (con el encendido del proyector y la intro del logo) y se cierra la ventana de carga.

import { app, BrowserWindow, Menu, dialog, screen, shell } from 'electron';
import { spawn } from 'node:child_process';
import { constants, existsSync, readFileSync } from 'node:fs';
import { copyFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

// RASTER_TRACE=1: imprime cuánto tarda cada paso del arranque (para medir que abra rápido).
const T0 = Date.now();
const trace = (what) => process.env.RASTER_TRACE && console.log(`[arranque] ${what}: ${Date.now() - T0} ms`);

// Puerto preferido 3001; si está ocupado (otro programa, o pnpm dev), se usa el siguiente libre.
const PREFERRED_PORT = Number(process.env.RASTER_PORT ?? 3001);
let PORT = PREFERRED_PORT;
let BASE = `http://localhost:${PORT}`;

function portFree(port) {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, '0.0.0.0', () => probe.close(() => resolve(true)));
  });
}

async function pickPort() {
  for (let p = PREFERRED_PORT; p < PREFERRED_PORT + 20; p++) {
    if (await portFree(p)) return p;
  }
  throw new Error(`No hay un puerto libre entre ${PREFERRED_PORT} y ${PREFERRED_PORT + 19}.`);
}

// Dónde está lo compilado (pnpm build): dentro del instalador, o en dist/raster al probar desde el repo.
const rasterDir = app.isPackaged
  ? join(process.resourcesPath, 'raster')
  : join(import.meta.dirname, '..', '..', 'dist', 'raster');
const dataDir = join(app.getPath('userData'), 'datos');

if (!app.requestSingleInstanceLock()) app.quit();
// Si se abre RASTER otra vez, se muestra la ventana que ya está abierta.
app.on('second-instance', () => {
  const [win] = BrowserWindow.getAllWindows();
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

async function startServer() {
  if (!existsSync(join(rasterDir, 'server.mjs'))) {
    throw new Error(`No está RASTER compilado en ${rasterDir}. Corre "pnpm build" primero.`);
  }
  PORT = await pickPort();
  BASE = `http://localhost:${PORT}`;
  process.env.RASTER_PORT = String(PORT);
  process.env.RASTER_PROD = '1';
  process.env.RASTER_PUBLIC_DIR = join(rasterDir, 'public');
  process.env.RASTER_DATA_DIR = dataDir;
  process.env.RASTER_DESKTOP = '1'; // el panel muestra el arranque del computador (D-081)
  // Qué archivo le toca a este RASTER cuando sale una versión nueva (D-119).
  if (app.isPackaged) {
    process.env.RASTER_UPDATE_KIND =
      process.platform === 'linux' ? 'linux' : process.env.PORTABLE_EXECUTABLE_FILE ? 'portable' : process.platform === 'win32' ? 'instalador' : '';
  }
  // Música (D-096): Sonora viene en los recursos del instalador (Windows). Desde el repo, se puede
  // probar con RASTER_SONORA apuntando a un sonora.exe compilado.
  const sonora = app.isPackaged ? join(process.resourcesPath, 'sonora', 'sonora.exe') : process.env.RASTER_SONORA;
  if (sonora && existsSync(sonora)) process.env.RASTER_SONORA = sonora;
  else delete process.env.RASTER_SONORA;
  await import(pathToFileURL(join(rasterDir, 'server.mjs')).href);
  // Esperar a que responda.
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`${BASE}/salud`);
      if (r.ok) return;
    } catch {
      /* todavía arrancando */
    }
    await new Promise((res) => setTimeout(res, 100));
  }
  throw new Error(`El servidor de RASTER no respondió en el puerto ${PORT}.`);
}

// Arranque del computador (modo kiosco, D-081): lo elige el operador y lo guarda el servidor.
function readStartup() {
  try {
    const s = JSON.parse(readFileSync(join(dataDir, 'arranque.json'), 'utf8'));
    return { atLogin: s.atLogin === true, fiesta: s.fiesta === true };
  } catch {
    return { atLogin: false, fiesta: false };
  }
}

/** Abrir solo al prender el computador (Windows y macOS; en Linux lo hace el sistema). */
function applyStartup(s) {
  if (!app.isPackaged || process.platform === 'linux') return; // en desarrollo no se registra el Electron del repo
  app.setLoginItemSettings({ openAtLogin: s.atLogin });
  trace(`arranque: al prender ${s.atLogin ? 'sí' : 'no'}, Modo Fiesta ${s.fiesta ? 'sí' : 'no'}`);
}
// El servidor corre en este mismo proceso y avisa cuando el operador lo cambia.
process.on('raster:startup', applyStartup);
/**
 * Instalar la versión nueva (D-119). El servidor ya la bajó y comprobó su huella.
 * Instalador: se abre en modo actualizar (sin preguntas, conserva los datos) y RASTER se cierra.
 * Portable: la nueva queda junto a la vieja y se abre. Linux: queda en Descargas.
 */
async function installUpdate({ file, kind }) {
  try {
    if (kind === 'instalador') {
      const p = spawn(file, ['--updated'], { detached: true, stdio: 'ignore' });
      p.once('spawn', () => {
        p.unref();
        app.quit();
      });
      // Si Windows pide permiso de administrador, se abre como con doble clic.
      p.once('error', () => void openAndQuit(file));
      return;
    }
    const near = kind === 'portable' ? process.env.PORTABLE_EXECUTABLE_DIR : null;
    const copy = async (dir) => {
      const to = join(dir, basename(file));
      await copyFile(file, to, constants.COPYFILE_FICLONE);
      return to;
    };
    const downloads = app.getPath('downloads');
    const saved = near ? await copy(near).catch(() => copy(downloads)) : await copy(downloads);
    if (kind === 'portable') await openAndQuit(saved);
    else shell.showItemInFolder(saved);
  } catch (err) {
    dialog.showErrorBox('RASTER', `No se pudo instalar la versión nueva: ${err?.message ?? err}\n\nEl archivo está en:\n${file}`);
  }
}
async function openAndQuit(file) {
  const problem = await shell.openPath(file);
  if (problem) dialog.showErrorBox('RASTER', `No se pudo abrir la versión nueva: ${problem}\n\nEl archivo está en:\n${file}`);
  else app.quit();
}
process.on('raster:update', (ready) => void installUpdate(ready));
// Clave nueva: la tarjeta abierta tenía la vieja.
process.on('raster:operatorKey', () => closeCard());

function operatorUrl() {
  try {
    const key = readFileSync(join(dataDir, 'operator-key'), 'utf8').trim();
    return `${BASE}/c/operador/?key=${key}`;
  } catch {
    return `${BASE}/c/operador/`;
  }
}

// El proyector suele ser la pantalla que NO es la principal.
function displaysInUse() {
  const primary = screen.getPrimaryDisplay();
  const projector = screen.getAllDisplays().find((d) => d.id !== primary.id) ?? primary;
  return { primary, projector };
}

/** Ventana de carga: el logo en el centro de la pantalla donde va a salir RASTER. */
function openSplash() {
  const { projector } = displaysInUse();
  const width = Math.round(Math.min(560, projector.workArea.width * 0.5));
  const height = Math.round(width * 0.5);
  const splash = new BrowserWindow({
    width,
    height,
    x: Math.round(projector.workArea.x + (projector.workArea.width - width) / 2),
    y: Math.round(projector.workArea.y + (projector.workArea.height - height) / 2),
    frame: false,
    resizable: false,
    movable: false,
    skipTaskbar: false,
    alwaysOnTop: true,
    backgroundColor: '#000000',
    title: 'RASTER',
    show: false,
  });
  splash.once('ready-to-show', () => {
    splash.show();
    trace('ventana de carga visible');
  });
  splash.webContents.once('did-finish-load', () => trace('ventana de carga: html cargado'));
  splash.loadFile(join(import.meta.dirname, 'splash', 'index.html'));
  return splash;
}

// Tarjeta del panel del operador (tecla O, D-080). Con un solo monitor no hay otro lugar donde ver
// la clave. Es una ventana aparte encima de la pared: la página de la pantalla (y los juegos
// invitados que corren dentro) nunca reciben la clave. El servidor la entrega dentro de este mismo
// proceso, sin red.
const CARD_SECONDS = 20;
const CARD_MODES =
  "document.body.classList.contains('mode-inicio') || document.body.classList.contains('mode-fiesta')";
let card = null;
let cardBusy = false;

function closeCard() {
  if (card && !card.isDestroyed()) card.close();
  card = null;
}

function operatorCardInfo() {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), 2000);
    process.emit('raster:operatorCard', (info) => {
      clearTimeout(t);
      resolve(info);
    });
  });
}

async function openCard(wall) {
  if (card || cardBusy) return;
  cardBusy = true;
  try {
    const info = await operatorCardInfo();
    if (!info || wall.isDestroyed()) return;
    const b = wall.getBounds();
    const height = Math.round(Math.min(b.height * 0.86, 900));
    const width = Math.round(Math.min(b.width * 0.8, height * 1.1));
    const w = new BrowserWindow({
      parent: wall,
      x: Math.round(b.x + (b.width - width) / 2),
      y: Math.round(b.y + (b.height - height) / 2),
      width,
      height,
      frame: false,
      resizable: false,
      movable: false,
      // Sin foco: el teclado sigue en la pared y Esc u O la cierran desde allá.
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      backgroundColor: '#000000',
      title: 'RASTER — Panel del operador',
      show: false,
      webPreferences: { sandbox: true, contextIsolation: true },
    });
    card = w;
    w.setAlwaysOnTop(true, 'screen-saver');
    const timer = setTimeout(() => w === card && closeCard(), CARD_SECONDS * 1000);
    w.on('closed', () => {
      clearTimeout(timer);
      if (card === w) card = null;
    });
    await w.loadFile(join(import.meta.dirname, 'card', 'index.html'));
    if (w.isDestroyed()) return;
    await w.webContents.executeJavaScript(`fill(${JSON.stringify(info)}, ${CARD_SECONDS})`);
    if (!w.isDestroyed()) w.showInactive();
    trace('tarjeta del panel visible');
  } catch (err) {
    trace(`tarjeta del panel: ${err?.message ?? err}`);
    closeCard();
  } finally {
    cardBusy = false;
  }
}

const SPLASH_MIN_MS = 1200; // que el logo alcance a verse aunque todo cargue muy rápido

function openWindows(splash, splashSince) {
  const { primary, projector } = displaysInUse();

  const wall = new BrowserWindow({
    x: projector.bounds.x,
    y: projector.bounds.y,
    width: projector.bounds.width,
    height: projector.bounds.height,
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: '#000000',
    title: 'RASTER — Pantalla',
    show: false,
    // La intro suena sola, sin esperar un toque (es lo normal en Electron; se deja escrito).
    webPreferences: { backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' },
  });
  // Las fotos de DAKART van derecho a Descargas: una ventana de "guardar como" sobre la pared detendría el juego (D-170).
  wall.webContents.session.on('will-download', (_e, item) => {
    if (/^dakart-[\d-]+\.png$/.test(item.getFilename()) && item.getURL().startsWith(`blob:${BASE}`)) item.setSavePath(join(app.getPath('downloads'), item.getFilename()));
  });
  // Gatillos duros del control de PS5 en DAKART (D-156): solo ese control, y solo para las páginas de RASTER.
  const triggersOf = (d, origin) => d?.vendorId === 0x054c && [0x0ce6, 0x0df2].includes(d.productId) && origin === BASE;
  wall.webContents.session.setDevicePermissionHandler(({ deviceType, origin, device }) => deviceType === 'hid' && triggersOf(device, origin));
  wall.webContents.session.on('select-hid-device', (e, { deviceList, frame }, pick) => {
    e.preventDefault();
    const from = frame?.url ? new URL(frame.url).origin : '';
    pick(deviceList.find((d) => triggersOf(d, from))?.deviceId ?? null);
  });
  // La pantalla se muestra cuando ya pintó (sin parpadeo blanco) y la ventana de carga se va.
  wall.once('ready-to-show', () => {
    const wait = Math.max(0, SPLASH_MIN_MS - (Date.now() - splashSince));
    setTimeout(() => {
      wall.show();
      wall.focus();
      trace('pantalla visible');
      if (splash && !splash.isDestroyed()) splash.close();
    }, wait);
  });
  wall.webContents.once('dom-ready', () => trace('pantalla: dom listo'));
  wall.webContents.once('did-finish-load', () => trace('pantalla: carga completa'));
  wall.loadURL(readStartup().fiesta ? `${BASE}/?modo=fiesta` : `${BASE}/`);
  // F11: entrar/salir de pantalla completa. Ctrl+Q: salir. O: tarjeta del panel del operador.
  wall.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const plain = !input.control && !input.alt && !input.meta;
    const key = input.key.toLowerCase();
    if (card && plain && (key === 'escape' || key === 'o' || key === 'backspace')) {
      e.preventDefault();
      closeCard();
      return;
    }
    // Solo en el Inicio y en el Modo Fiesta: en los juegos la O es de los juegos. La página no
    // puede fingir esta tecla: llega del teclado de verdad, antes que a la página.
    if (plain && key === 'o' && !input.isAutoRepeat) {
      wall.webContents
        .executeJavaScript(CARD_MODES)
        .then((ok) => ok && openCard(wall))
        .catch(() => undefined);
    }
    if (input.key === 'F11') wall.setFullScreen(!wall.isFullScreen());
    if (input.control && input.key.toLowerCase() === 'q') app.quit();
  });
  // Cerrar la pantalla (botón Salir del inicio, D-019) cierra RASTER entero, aunque quede el panel.
  wall.on('closed', () => app.quit());

  // Con dos monitores, el panel del operador en la laptop.
  if (projector.id !== primary.id) {
    const panel = new BrowserWindow({
      width: 460,
      height: Math.min(900, primary.workAreaSize.height),
      x: primary.workArea.x + primary.workArea.width - 480,
      y: primary.workArea.y + 20,
      autoHideMenuBar: true,
      backgroundColor: '#000000',
      title: 'RASTER — Panel del operador',
    });
    panel.loadURL(operatorUrl());
    // Si cambian la clave desde el panel (por una foto de la pared), esta ventana entra con la nueva.
    const reload = () => !panel.isDestroyed() && panel.loadURL(operatorUrl());
    process.on('raster:operatorKey', reload);
    panel.on('closed', () => process.off('raster:operatorKey', reload));
  }

  // Los enlaces externos (si alguno) se abren en el navegador, no en RASTER.
  for (const w of BrowserWindow.getAllWindows()) {
    w.webContents.setWindowOpenHandler(({ url }) => {
      if (!url.startsWith(BASE)) shell.openExternal(url);
      return { action: 'deny' };
    });
  }
}

Menu.setApplicationMenu(null);
app.whenReady().then(async () => {
  trace('electron listo');
  const splashSince = Date.now();
  const splash = openSplash();
  try {
    await startServer();
    trace('servidor listo');
    applyStartup(readStartup());
    openWindows(splash, splashSince);
  } catch (err) {
    if (!splash.isDestroyed()) splash.close();
    dialog.showErrorBox('RASTER', String(err?.message ?? err));
    app.quit();
  }
});
// Cerrar la ventana de carga mientras arranca también cierra RASTER.
app.on('window-all-closed', () => app.quit());
// Antes de salir, el servidor cierra lo que abrió (Sonora, D-096). Como mucho 2 s.
let quitting = false;
app.on('before-quit', (e) => {
  const beforeQuit = globalThis.__rasterBeforeQuit;
  if (quitting || typeof beforeQuit !== 'function') return;
  quitting = true;
  e.preventDefault();
  void Promise.race([beforeQuit().catch(() => undefined), new Promise((ok) => setTimeout(ok, 2000))]).finally(() => app.quit());
});
