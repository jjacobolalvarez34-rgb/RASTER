// RASTER ONE para computador (D-017).
// Arranca el servidor de RASTER dentro del programa y abre la pantalla a pantalla completa.
// Con dos monitores (laptop + proyector): la pantalla va al proyector y el panel del
// operador queda en la laptop. Sin internet: todo corre en este computador.

import { app, BrowserWindow, Menu, dialog, screen, shell } from 'electron';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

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

function operatorUrl() {
  try {
    const key = readFileSync(join(dataDir, 'operator-key'), 'utf8').trim();
    return `${BASE}/c/operador/?key=${key}`;
  } catch {
    return `${BASE}/c/operador/`;
  }
}

function openWindows() {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  // El proyector suele ser la pantalla que NO es la principal.
  const projector = displays.find((d) => d.id !== primary.id) ?? primary;

  const wall = new BrowserWindow({
    x: projector.bounds.x,
    y: projector.bounds.y,
    width: projector.bounds.width,
    height: projector.bounds.height,
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: '#000000',
    title: 'RASTER — Pantalla',
    webPreferences: { backgroundThrottling: false },
  });
  wall.loadURL(`${BASE}/`);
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
  try {
    await startServer();
    openWindows();
  } catch (err) {
    dialog.showErrorBox('RASTER', String(err?.message ?? err));
    app.quit();
  }
});
app.on('window-all-closed', () => app.quit());
