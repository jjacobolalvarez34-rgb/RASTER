// RASTER ONE para computador (D-017).
// Arranca el servidor de RASTER dentro del programa y abre la pantalla a pantalla completa.
// Con dos monitores (laptop + proyector): la pantalla va al proyector y el panel del
// operador queda en la laptop. Sin internet: todo corre en este computador.
//
// Arranque (D-028): la ventana de carga (solo el logo) sale apenas abre el programa; mientras,
// arranca el servidor y la pantalla carga escondida. Cuando la pantalla está lista, se muestra
// (con el encendido del proyector y la intro del logo) y se cierra la ventana de carga.

import { app, BrowserWindow, Menu, dialog, screen, shell } from 'electron';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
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
  // F11: entrar/salir de pantalla completa. Ctrl+Q: salir.
  wall.webContents.on('before-input-event', (_e, input) => {
    if (input.type !== 'keyDown') return;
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
