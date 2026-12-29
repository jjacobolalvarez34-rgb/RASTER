// Directo DAKART: abre el juego en su propia ventana y lo transmite a YouTube. La tarjeta de video dibuja una sola vez:
// el video sale del mismo motor que pinta el juego, no de fotografiar la pantalla.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AAC, HEAD, image, sound } from './flv.mjs';
import { app, BrowserWindow, dialog, globalShortcut, ipcMain, powerSaveBlocker, safeStorage, session, shell } from 'electron';

const here = dirname(fileURLToPath(import.meta.url)), home = app.isPackaged ? dirname(process.execPath) : join(here, '../../dist/directo');
const GAME = process.env.DIRECTO_JUEGO ?? 'https://rastermamut.pages.dev/jugar/invitados/derrape/';
/** Las pruebas mandan el video a un servidor local en vez de YouTube. */
const TARGET = process.env.DIRECTO_DESTINO ?? 'rtmps://a.rtmps.youtube.com:443/live2/';
/** Tamaños del video y lo que se manda por segundo; si internet no alcanza se baja al siguiente. */
const VIDEO = { 1080: { w: 1920, h: 1080, rates: [12e6, 8e6, 5e6] }, 768: { w: 1366, h: 768, rates: [9e6, 6e6, 4e6] } };
/** Lo que se deja acumular si internet no alcanza (bytes): unos 20 segundos. */
const FULL = 30e6;

mkdirSync(join(home, 'datos'), { recursive: true });
app.setPath('userData', join(home, 'datos'));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Se puede pasar a otra ventana: el juego sigue dibujando aunque quede tapado.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
if (!app.requestSingleInstanceLock()) app.exit(0);

const prefsFile = join(home, 'datos', 'directo.json'), keyFile = join(home, 'datos', 'clave.dat');
let prefs = { imagen: 'directo', video: '1080', copia: false };
try { prefs = { ...prefs, ...JSON.parse(readFileSync(prefsFile, 'utf8')) }; } catch { /* primera vez */ }
const savePrefs = () => writeFileSync(prefsFile, JSON.stringify(prefs));
/** La clave se guarda cifrada con la cuenta de Windows: copiada a otro equipo no sirve. */
const loadKey = () => { try { return safeStorage.decryptString(readFileSync(keyFile)); } catch { return ''; } };

let game = null, panel = null, ff = null, round = 0, rate = 0, tries = 0, timer = null, from = 0, first = 0, live = false, closing = false, awake = null, file = '', piled = 0, ready = false;
let last = [];
const state = { estado: 'abriendo', nota: '', mal: false, segundos: 0, fps: 0, kbps: 0, juego: 0, voz: 0, mic: false, clave: existsSync(keyFile), imagen: prefs.imagen, video: prefs.video, copia: prefs.copia, cerrando: false };
const show = () => { if (panel && !panel.isDestroyed()) panel.webContents.send('estado', state); };
const say = (nota, mal = false) => { state.nota = nota; state.mal = mal; show(); };
const running = () => !['abriendo', 'listo'].includes(state.estado);
/** Llama a una función de preload.cjs como si la hubiera pedido un clic: sin eso el navegador no entrega la imagen. */
const inGame = (code) => game.webContents.executeJavaScriptInIsolatedWorld(999, [{ code }], true);
const inPage = (f, ...a) => game.webContents.executeJavaScript(`(${f})(...${JSON.stringify(a)})`, true);

function ffmpeg() {
  const own = join(home, 'ffmpeg.exe');
  if (existsSync(own)) return own;
  return (process.env.PATH ?? '').split(delimiter).filter(Boolean).map((d) => join(d, 'ffmpeg.exe')).find((f) => existsSync(f)) ?? null;
}
/** Las grabaciones quedan junto al programa: en Videos, Windows a veces no deja escribir. */
function newFile(kind) {
  const dir = join(home, 'grabaciones');
  mkdirSync(dir, { recursive: true });
  const d = new Date(), two = (v) => String(v).padStart(2, '0');
  return join(dir, `DAKART ${kind} ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}-${two(d.getMinutes())}-${two(d.getSeconds())}.mkv`);
}

/** El juego trae una calidad hecha para transmitir (ON_AIR en renderer.ts), a los mismos 30 cuadros del video. */
const applyLook = () => inPage((k) => window.__derrape.air30?.(k === 'juego' ? null : k), prefs.imagen);

async function begin(kind) {
  if (running()) return;
  const exe = ffmpeg();
  if (!exe) return say('Falta ffmpeg.exe en la carpeta del programa.', true);
  live = kind === 'vivo';
  tries = rate = 0;
  first = 0;
  file = !live ? newFile('prueba') : prefs.copia ? newFile('directo') : '';
  state.estado = live ? 'conectando' : 'prueba';
  awake = powerSaveBlocker.start('prevent-display-sleep');
  say('');
  await send(exe);
}
/** Una conexión: programa que empaqueta más una tanda nueva de video. Si se corta se repite entera. */
async function send(exe) {
  const n = ++round, key = live ? loadKey() : '', url = TARGET + key;
  const clean = (s) => (key ? s.replaceAll(key, '[clave]') : s);
  const copy = file && tries ? file.replace(/\.mkv$/, ` (${tries + 1}).mkv`) : file;
  const out = !live ? ['-t', process.env.DIRECTO_SEGUNDOS ?? '20', '-y', copy]
    : copy ? ['-flags', '+global_header', '-f', 'tee', `[f=flv:flvflags=no_duration_filesize]${url}|[onfail=ignore]${copy.replaceAll('\\', '/').replaceAll("'", '')}`]
      : ['-f', 'flv', '-flvflags', 'no_duration_filesize', url];
  const p = spawn(exe, ['-hide_banner', '-loglevel', 'warning', '-progress', 'pipe:1', '-stats_period', '1', '-f', 'flv', '-i', 'pipe:0', '-map', '0:v:0', '-map', '0:a:0', '-c', 'copy', ...out], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  ff = p;
  last = [];
  piled = 0;
  from = Date.now();
  ready = false;
  let frames = 0, at = Date.now();
  p.stdin.on('error', () => { /* se cerró: lo cuenta 'close' */ });
  p.stderr.on('data', (b) => { last.push(clean(String(b))); last = last.slice(-60); });
  p.stdout.on('data', (b) => {
    const s = String(b), f = /frame=(\d+)/.exec(s), sent = /out_time_us=(\d+)/.exec(s);
    if (!f || !sent || ff !== p) return;
    const now = Date.now(), k = +f[1];
    if (k > 0 && !first) first = now;
    if (k > 0 && state.estado === 'conectando') { state.estado = 'vivo'; say(tries ? 'Volvió la conexión.' : ''); }
    if (now - at > 700) { state.fps = Math.round((k - frames) / ((now - at) / 1000)); frames = k; at = now; }
  });
  p.on('error', (e) => { last.push(String(e.message)); });
  p.on('close', (code) => { if (ff === p) void ended(exe, code); });
  try { const v = VIDEO[prefs.video] ?? VIDEO[1080]; await inGame(`directo.go(${n}, ${v.rates[rate]}, ${v.w}, ${v.h})`); } catch (e) { last.push(String(e?.message ?? e)); state.cerrando = true; p.kill(); say('No pude tomar la imagen del juego. Cierra este programa y vuelve a abrirlo.', true); }
}
async function ended(exe, code) {
  ff = null;
  round++;
  if (!game.isDestroyed()) await inGame('directo.halt()').catch(() => { /* la página se fue */ });
  writeFileSync(join(home, 'datos', 'registro.txt'), last.join(''));
  if (state.cerrando || !live) return done(code);
  // Un minuto en vivo cuenta como conexión buena: los intentos vuelven a empezar.
  if (Date.now() - from > 60_000) tries = 0;
  tries++;
  if (tries > 30) return done(1, 'No logré volver a conectar. Revisa internet y la clave.');
  state.estado = 'conectando';
  say(!first ? 'YouTube no aceptó la conexión. Revisa que la clave esté bien copiada. Sigo intentando.' : 'Se cortó la conexión. Volviendo a entrar.', true);
  timer = setTimeout(() => { timer = null; void send(exe); }, Math.min(tries, 5) * 1000);
}
function done(code, why = '') {
  const bad = code !== 0 && !live && !state.cerrando, f = file;
  Object.assign(state, { estado: 'listo', segundos: 0, fps: 0, kbps: 0, cerrando: false });
  if (awake !== null) powerSaveBlocker.stop(awake);
  awake = null;
  say(why || (bad ? 'No se pudo grabar. El motivo quedó en datos/registro.txt.' : live ? 'El directo terminó.' : 'La prueba quedó guardada.'), !!why || bad);
  if (f && existsSync(f) && !process.env.DIRECTO_DESTINO) shell.showItemInFolder(f);
  if (closing) app.quit();
}
/** Termina con orden: el video cierra, lo que falta sale y se cuelga. */
async function stop() {
  if (!running() || state.cerrando) return;
  state.cerrando = true;
  if (timer) { clearTimeout(timer); timer = null; return done(0); }
  show();
  const p = ff;
  await inGame('directo.halt()').catch(() => { /* la página se fue */ });
  setTimeout(() => { if (ff === p) p?.kill(); }, 8000);
}
async function mic() {
  const on = !state.mic;
  try { await inGame(`directo.setMic(${on})`); state.mic = on; show(); } catch { say('No encontré un micrófono.', true); }
}
const sure = (w, message) => dialog.showMessageBoxSync(w, { type: 'question', message, buttons: ['Terminar', 'Seguir en vivo'], defaultId: 1, cancelId: 1, noLink: true }) === 0;

const mine = (e) => game && !game.isDestroyed() && e.sender === game.webContents;
ipcMain.on('pedazo', (e, n, what, ms, data, key) => {
  if (!mine(e) || n !== round || !ff || !ff.stdin.writable) return;
  // Primero la guía de la imagen y la del sonido; sin ellas, lo demás no se entiende.
  if (what === 'imagen-guia') { if (!ready) { ready = true; ff.stdin.write(Buffer.concat([HEAD, image(0, data, true, true), sound(0, AAC, true)])); } return; }
  if (!ready || (what !== 'imagen' && what !== 'sonido')) return;
  const b = what === 'imagen' ? image(ms, data, key) : sound(ms, data);
  ff.stdin.write(b);
  piled += b.length;
  if (ff.stdin.writableLength > FULL && live && !state.cerrando) {
    // Internet no da para tanto: se vuelve a entrar con un video más liviano.
    rate = Math.min(rate + 1, 2);
    last.push('internet no alcanzó\n');
    ff.kill();
  }
});
ipcMain.on('fin', (e, n) => { if (mine(e) && n === round) ff?.stdin.end(); });
ipcMain.on('falla', (e, n, why) => { if (mine(e) && n === round) { last.push(`${why}\n`); ff?.kill(); } });
ipcMain.on('niveles', (e, a, b) => { if (mine(e)) { state.juego = Math.min(1, +a || 0); state.voz = Math.min(1, +b || 0); show(); } });
ipcMain.handle('panel', async (e, what, value) => {
  if (e.sender !== panel?.webContents) return;
  if (what === 'mic') return mic();
  if (what === 'imagen' && ['directo', 'liviana', 'juego'].includes(value)) { state.imagen = prefs.imagen = value; savePrefs(); show(); return applyLook(); }
  if (what === 'video' && value in VIDEO && !running()) { state.video = prefs.video = value; savePrefs(); return show(); }
  if (what === 'copia') { state.copia = prefs.copia = value === true; savePrefs(); return show(); }
  if (what === 'probar') return begin('prueba');
  if (what !== 'ir') return;
  if (running()) { if (state.estado !== 'vivo' || sure(panel, '¿Terminar el directo?')) await stop(); return; }
  const key = String(value ?? '').trim();
  if (key) {
    if (!/^[\w-]{10,80}$/.test(key)) return say('Esa clave no parece de YouTube: solo lleva letras, números y guiones.', true);
    writeFileSync(keyFile, safeStorage.encryptString(key));
    state.clave = true;
  }
  if (!loadKey()) { rmSync(keyFile, { force: true }); state.clave = false; return say('Pega primero la clave de YouTube.', true); }
  return begin('vivo');
});
setInterval(() => {
  if (!running()) return;
  state.segundos = first ? Math.floor((Date.now() - first) / 1000) : 0;
  state.kbps = Math.round((piled * 8) / 2 / 1000);
  piled = 0;
  if (['vivo', 'prueba'].includes(state.estado) && Date.now() - from > 15_000 && state.fps < 26) say('Va lento. Cambia la imagen del juego a Liviana y cierra otros programas.', true);
  else if (state.nota.startsWith('Va lento')) say('');
  else show();
}, 2000);

app.whenReady().then(async () => {
  const origin = new URL(GAME).origin, ses = session.defaultSession;
  ses.setDisplayMediaRequestHandler((q, ok) => (q.frame && q.frame === game?.webContents.mainFrame ? ok({ video: q.frame, audio: q.frame, enableLocalEcho: true }) : ok({})));
  const may = ['media', 'display-capture', 'fullscreen', 'pointerLock', 'clipboard-sanitized-write'];
  ses.setPermissionRequestHandler((c, what, ok) => ok(c === game?.webContents && may.includes(what)));
  ses.setPermissionCheckHandler((c, what) => c === game?.webContents && may.includes(what));
  const icon = join(here, 'icono.png');
  game = new BrowserWindow({ title: 'DAKART', icon, fullscreen: true, frame: false, backgroundColor: '#1a1210', webPreferences: { preload: join(here, 'preload.cjs'), backgroundThrottling: false } });
  game.removeMenu();
  game.on('page-title-updated', (e) => e.preventDefault());
  game.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  game.webContents.on('will-navigate', (e) => { if (new URL(e.url).origin !== origin) e.preventDefault(); });
  panel = new BrowserWindow({ title: 'Directo DAKART', icon, width: 400, height: 640, useContentSize: true, resizable: false, maximizable: false, fullscreenable: false, alwaysOnTop: true, backgroundColor: '#1a1210', webPreferences: { preload: join(here, 'panel-preload.cjs') } });
  panel.removeMenu();
  const quit = (w) => (e) => {
    if (closing && !running()) return;
    if (!running()) { closing = true; app.quit(); return; }
    e.preventDefault();
    if (state.estado !== 'vivo' || sure(w, 'Estás en vivo. ¿Terminar y cerrar?')) { closing = true; void stop(); }
  };
  game.on('close', quit(game));
  panel.on('close', quit(panel));
  await panel.loadFile(join(here, 'panel.html'));
  show();
  globalShortcut.register('Control+Alt+M', () => void mic());
  globalShortcut.register('Control+Alt+D', () => (panel.isVisible() ? panel.hide() : panel.show()));
  const load = async () => {
    try {
      await game.loadURL(GAME);
      for (let i = 0; i < 200 && !(await inPage(() => !!window.__derrape)); i++) await new Promise((r) => setTimeout(r, 200));
      await applyLook();
      state.estado = 'listo';
      say('Pon la carrera y la transmisión como quieras, y empieza.');
    } catch { say('No pude abrir DAKART. Revisa internet. Vuelvo a intentar.', true); setTimeout(() => void load(), 5000); }
  };
  await load();
});
app.on('window-all-closed', () => app.quit());
