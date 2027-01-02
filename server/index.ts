// Servidor de RASTER: salas, jugadores y bucle del juego.
// La pantalla y los controles se conectan aquí por Socket.IO (solo websocket).

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { renderSVG, renderUnicodeCompact } from 'uqr';
import { Server, type Socket } from 'socket.io';
import {
  ACTIONS,
  CONTROLLER_PORT,
  controllerBase,
  SHORT_PORT,
  ESTELA_MODES,
  sanitizeTank,
  MAX_VIDEO_BYTES,
  PACK_EXT,
  PACK_MAX_BYTES,
  PACK_MIME,
  packFileName,
  SCREEN_PORT,
  SERVER_PORT,
  TICK_HZ,
  type Action,
  type ClientToServerEvents,
  type GameId,
  type GuestGame,
  type OperatorState,
  type ServerToClientEvents,
  type StoreProgress,
  type MusicState,
} from '@raster/shared';
import { normalizeRoomCode } from './rooms/codes.ts';
import { RoomRegistry } from './rooms/registry.ts';
import { applyInput, disconnectPlayer, joinPlayer, removePlayer, roomCards, setPlayerCard, snapshot, step, type Room } from './rooms/room.ts';
import { buildFrame, buzzesFor, crewOf, endGame, gameInput, startEstela, statusFor, stepGame } from './rooms/game.ts';
import { DEFAULT_CONFIG, parseObstacles, setObstacles, standings } from '@raster/games/estela';
import { VS as TRAZO_VS } from '@raster/games/trazo';
import {
  buildTrazoFrame,
  endTrazo,
  startTrazo,
  stepTrazo,
  TRAZO_BUTTONS,
  trazoBuzzes,
  trazoGameInput,
  trazoOver,
  trazoResults,
} from './rooms/trazo.ts';
import { buildOrugaFrame, endOruga, ORUGA_BUTTONS, orugaAim, orugaBuzzes, orugaGameInput, orugaOver, orugaResults, startOruga, stepOruga, type OrugaMode } from './rooms/oruga.ts';
import type { BotLevel } from '@raster/games/oruga';
import { startLoop } from './loop/loop.ts';
import { VisualControl } from './visual/visual.ts';
import { STARTUP_EVENT, StartupStore } from './startup/startup.ts';
import { OperatorKey } from './operator/key.ts';
import { byteRange, StudioStore } from './studio/studio.ts';
import { artPack, openPack, venuePack } from './studio/pack.ts';
import { handleYoutube, setYoutubeBackup } from './youtube/youtube.ts'; // convertidor de PULSO, temporal (ver el archivo)
import { NightBoard } from './night/night.ts';
import { VenueStats } from './stats/stats.ts';
import { BadgeLedger, badgeHash, estelaAwards, orugaAwards, trazoAwards, type Award } from './profile/badges.ts';
import { cleanState, MUSIC_ORDERS, NO_MUSIC, Sonora, sonoraApp, WEB_ORDERS } from './music/sonora.ts';
import { findSonoraWeb, SonoraWeb } from './music/web.ts';
import { CalibrationStore, cleanLayout } from './calibration/store.ts';
import { cleanWebcamScan, WEBCAM_TIMEOUT_MS } from './calibration/webcam.ts';
import { serveStatic, type StaticMount } from './static.ts';
import { loadGuests } from './guests/catalog.ts';
import { GameStore } from './store/store.ts';
import { isUpdateKind, REPO, UPDATE_EVENT, Updater } from './update/update.ts';
import {
  cancelTournament,
  createTournament,
  finishCurrentMatch,
  playNextMatch,
  tournamentNote,
  tournamentView,
  walkover,
} from './tournament/tournament.ts';
import { getLanAddresses, getVpnAddresses, isLocalScreen, isPrivateAddress } from './net/lan.ts';
import { ScreenPairs } from './net/pairs.ts';
import { DerrapeRooms, type Doors } from './derrape/rooms.ts';
import { CityRooms } from './apagon/rooms.ts';
import { scanRasters, type FoundRaster } from './net/scan.ts';

interface SocketData {
  role?: 'screen' | 'player' | 'operator';
  /** Pantalla de este mismo equipo, con página local: la única que ajusta la pared, la tienda y el Estudio. */
  local?: boolean;
  roomCode?: string;
  playerId?: string;
}

type RasterSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

const port = Number(process.env.RASTER_PORT ?? SERVER_PORT);

// ─── Modo producción / RASTER ONE (D-017) ───
// En desarrollo, Vite sirve la pantalla (5173) y el control (5174). En producción
// (pnpm build + pnpm start, o las apps de escritorio y Android) este mismo puerto
// sirve todo: pantalla en /, control en /c/, panel en /c/operador/.
const HERE = dirname(fileURLToPath(import.meta.url));
/** Carpeta con lo compilado (public/screen, public/c). Solo existe en producción. */
const PUBLIC_DIR = process.env.RASTER_PUBLIC_DIR ?? join(HERE, 'public');
const PROD = process.env.RASTER_PROD === '1' || existsSync(join(PUBLIC_DIR, 'screen', 'index.html'));
// En producción (bar, apps de escritorio y Android) un error inesperado se anota y RASTER sigue:
// dentro de la app de Android, si Node se cierra se cierra la app entera.
if (PROD) {
  process.on('uncaughtException', (err) => console.error('Error no atrapado (RASTER sigue):', err));
  process.on('unhandledRejection', (err) => console.error('Promesa rechazada (RASTER sigue):', err));
}
/** Datos que deben sobrevivir: clave del operador, tabla de la noche, lugares. */
const DATA_DIR = process.env.RASTER_DATA_DIR ?? join(HERE, '..', '.raster');
const mounts: StaticMount[] = [
  { prefix: '/', dir: join(PUBLIC_DIR, 'screen') },
  { prefix: '/c/', dir: join(PUBLIC_DIR, 'c') },
];
// Puede pasar a SHORT_PORT (80) si RASTER instalado logra escuchar también ahí (D-082).
let controllerPort = PROD ? port : CONTROLLER_PORT;
const controllerPath = PROD ? '/c/' : '/';
const debug = process.env.RASTER_DEBUG === '1';

const startedAt = Date.now();
/** DAKART con amigos (D-130): salas en red local y por VPN. */
const derrape = new DerrapeRooms();
/** APAGÓN con amigos (D-209): la misma idea, pero aquí la sala sí lleva la partida. */
const cities = new CityRooms();
/** Direcciones por donde entran los demás a este equipo. */
const doors = (): Doors[] => {
  const vpn = getVpnAddresses(), at = PROD ? port : SCREEN_PORT;
  return [...getLanAddresses().filter((a) => !vpn.some((v) => v.address === a)).map((address) => ({ address: `${address}:${at}`, kind: 'red local' })), ...vpn.map((v) => ({ address: `${v.address}:${at}`, kind: v.kind }))];
};
const httpServer = createServer((req, res) => {
  // Estudio (Etapa 8, D-049): subir imágenes (solo el panel, con su clave) y servirlas.
  if (req.url?.startsWith('/estudio/')) {
    handleStudioHttp(req, res);
    return;
  }
  // Archivos .raster (D-063): bajar un arte o el lugar, y abrir uno (panel con su clave o la pantalla).
  if (req.url?.startsWith('/paquete/')) {
    handlePackHttp(req, res);
    return;
  }
  // Convertidor de YouTube para PULSO (temporal: se quita cuando RASTER se cobre). RASTER_YOUTUBE=no lo apaga.
  if (req.url?.startsWith('/youtube/') && handleYoutube(req, res)) return;
  // Las direcciones de este equipo solo se le cuentan a su propia pantalla.
  const near = (): Doors[] => (isLocalScreen(req.socket.remoteAddress, req.headers.origin) ? doors() : []);
  if (derrape.answer(req, res, near) || cities.answer(req, res, near)) return;
  // Juegos bajados de la tienda (D-032): también en desarrollo (Vite los pide aquí).
  if (req.url?.startsWith('/juegos/') && serveStatic(storeMounts, req, res)) return;
  if (PROD && req.url !== '/salud' && req.url !== '/red' && req.url !== '/buscar' && req.url !== '/espacio' && serveStatic(mounts, req, res)) return;
  // /espacio: el mapa del espacio (D-033) del lugar, para los juegos que arman su nivel con la pared (RISCO, D-034).
  if (req.url === '/espacio') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' });
    res.end(JSON.stringify(calibration.spaceMap()));
    return;
  }
  // /red: dirección del control en la red local, para las tarjetas de las mesas (operador/imprimir.html).
  if (req.url === '/red') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' });
    // `raster` y `rooms`: para que otro RASTER de la red lo encuentre y su celular entre sin QR (D-086).
    const rooms = registry.rooms().filter((r) => registry.hasScreen(r.code)).map((r) => r.code);
    res.end(JSON.stringify({ raster: true, lanAddresses: getLanAddresses(), controllerPort, controllerPath, rooms }));
    return;
  }
  // /buscar: otros RASTER en la red de este equipo (D-086). Solo para la pantalla de este mismo
  // equipo (la app de Android lo usa para que el celular entre a otro RASTER sin el QR).
  if (req.url === '/buscar') {
    const origin = req.headers.origin;
    if (!isLocalScreen(req.socket.remoteAddress, origin)) {
      res.writeHead(403);
      res.end();
      return;
    }
    const headers = { 'content-type': 'application/json; charset=utf-8', ...(origin ? { 'access-control-allow-origin': origin } : {}) };
    void searchRasters().then((found) => {
      res.writeHead(200, headers);
      res.end(JSON.stringify(found));
    });
    return;
  }
  // /salud: memoria y conexiones, para la prueba larga (pnpm test:soak) y para revisar en un bar.
  if (req.url === '/salud') {
    const mem = process.memoryUsage();
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' });
    res.end(
      JSON.stringify({
        uptimeS: Math.round((Date.now() - startedAt) / 1000),
        rssMB: +(mem.rss / 1048576).toFixed(1),
        heapUsedMB: +(mem.heapUsed / 1048576).toFixed(1),
        rooms: registry.rooms().length,
        sockets: io.of('/').sockets.size, // de los dos puertos (D-082)
      }),
    );
    return;
  }
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('RASTER servidor OK\n');
});

const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(httpServer, {
  transports: ['websocket'], // sin long-polling: menos latencia
  cors: { origin: true },
  pingInterval: 5000,
  pingTimeout: 5000,
  // Comprimir solo lo grande (las fotos de la partida a la pantalla): una pantalla remota por VPN
  // pasa de ~0,9 a ~0,3 Mbit/s (D-074, scripts/medir-red.mjs). Lo del celular es chico y va igual.
  perMessageDeflate: { threshold: 1024 },
});

derrape.attach(httpServer);
cities.attach(httpServer);

/**
 * Clave del panel del operador. Se guarda en .raster/ (ignorado por git) para que no
 * cambie cada vez que el servidor se reinicia. Se puede fijar con RASTER_OPERATOR_KEY.
 */
const opKey = new OperatorKey(DATA_DIR, process.env.RASTER_OPERATOR_KEY);
const operatorUrl = (): string =>
  `${controllerBase(getLanAddresses()[0] ?? 'localhost', controllerPort, controllerPath)}operador/?key=${opKey.value}`;
// Tarjeta del panel con un solo monitor (D-080): la pide la app de computador, que corre este
// servidor en su mismo proceso. Nunca pasa por la red ni por la página de la pantalla (donde
// corren los juegos invitados, que son código de otros).
(process as NodeJS.EventEmitter).on('raster:operatorCard', (reply: unknown) => {
  if (typeof reply !== 'function') return;
  reply({ url: operatorUrl(), key: opKey.value, svg: renderSVG(operatorUrl(), { border: 2, ecc: 'M' }) });
});
const night = new NightBoard(DATA_DIR);
/** Datos del lugar para el dueño (partidas, horas, gente que vuelve). Locales, sin nombres. */
const venue = new VenueStats(DATA_DIR);
/** Insignias ganadas en este RASTER (D-099), por huella de la llave de cada celular. */
const badges = new BadgeLedger(join(DATA_DIR, 'insignias.json'));

/**
 * Música con Sonora (D-096). Solo en la app de computador, que trae sonora.exe (RASTER_SONORA).
 * Se pregunta qué suena cada segundo mientras alguien tiene el panel abierto, y cada 5 s si no,
 * para avisar cuando cambia la canción. Si nadie lo abrió nunca, Sonora ni arranca.
 */
const sonoraExe = process.env.RASTER_SONORA;
const music = new Sonora({ exe: sonoraExe && existsSync(sonoraExe) ? sonoraExe : null, dataDir: DATA_DIR });
/**
 * Sonora web (D-108): la música de siempre en RASTER, sin la app. Suena en un marco de la pantalla de
 * este equipo; la pantalla cuenta qué suena (`music:here`) y el operador le manda órdenes por aquí.
 */
const musicWeb = new SonoraWeb(findSonoraWeb([process.env.RASTER_SONORA_WEB, join(HERE, 'sonora'), join(HERE, '..', '..', 'sonora', 'dist-web')]));
let musicHere: { id: string; state: MusicState } | null = null;
/** Operadores que esperan a que la pantalla encienda la música. */
let musicWaiting: ((s: MusicState) => void)[] = [];
if (musicWeb.installed) setYoutubeBackup((path, init) => musicWeb.ask(path, init)); // el convertidor de PULSO, si los servidores públicos fallan
const musicApp = () => sonoraApp(music.installed || musicWeb.installed);
const musicWatchers = new Set<string>();
let musicLast = '';
let musicTimer: ReturnType<typeof setTimeout> | null = null;
let musicStarted = false;
async function pollMusic(): Promise<void> {
  musicTimer = null;
  const s = await music.state();
  // La posición avanza sola: el panel la anima; solo se avisa cuando cambia otra cosa.
  const key = JSON.stringify({ ...s, positionMs: 0 });
  if (key !== musicLast || musicWatchers.size) {
    musicLast = key;
    io.to(SCREENS).emit('music:state', s);
    io.to(OPERATORS).emit('music:state', s);
  }
  if (s.available || musicWatchers.size) musicTimer = setTimeout(() => void pollMusic(), musicWatchers.size ? 1000 : 5000);
}
function watchMusic(): void {
  if (!musicTimer) musicTimer = setTimeout(() => void pollMusic(), 300);
}
// La app de computador avisa antes de cerrarse: si RASTER abrió Sonora, se cierra con él.
// También se guardan las insignias que esperaban su segundo de gracia (D-099).
(globalThis as { __rasterBeforeQuit?: () => Promise<void> }).__rasterBeforeQuit = () =>
  Promise.all([musicStarted ? music.close() : Promise.resolve(), musicWeb.close(), badges.save().catch(() => undefined)]).then(() => undefined);
const pairs = new ScreenPairs();
// Una búsqueda a la vez, y la última sirve unos segundos (D-086).
let searching: Promise<FoundRaster[]> | null = null;
let lastSearch = { at: 0, found: [] as FoundRaster[] };
function searchRasters(): Promise<FoundRaster[]> {
  if (Date.now() - lastSearch.at < 5000) return Promise.resolve(lastSearch.found);
  searching ??= scanRasters(getLanAddresses())
    .catch(() => [])
    .then((found) => {
      lastSearch = { at: Date.now(), found };
      searching = null;
      return found;
    });
  return searching;
}
const SCREENS = 'screens';
/**
 * Juegos que vienen con RASTER (D-016), leídos al arrancar desde la carpeta pública de la pantalla.
 * La demo "Salto" es solo para las pruebas: sale únicamente con RASTER_DEMOS=1 (lo pone scripts/dev-e2e.mjs).
 */
const withDemos = { tests: process.env.RASTER_DEMOS === '1' };
const builtinGuests = PROD
  ? loadGuests(join(PUBLIC_DIR, 'screen', 'invitados'), console.warn, [], withDemos)
  : loadGuests(join(HERE, '..', 'apps', 'screen', 'public', 'invitados'), console.warn, [join(HERE, '..', 'apps', 'screen', 'invitados')], withDemos);

/**
 * Tienda de juegos (D-032): los juegos bajados quedan en los datos de RASTER (juegos/<id>/).
 * El catálogo se baja de la versión "juegos" de GitHub; en desarrollo, del que arma `pnpm tienda`.
 */
const STORE_URL =
  process.env.RASTER_STORE_URL ??
  (PROD
    ? `https://github.com/${REPO}/releases/download/juegos/catalogo.json`
    : pathToFileURL(join(HERE, '..', 'dist', 'tienda', 'catalogo.json')).href);
const store = new GameStore(join(DATA_DIR, 'juegos'), STORE_URL);
const storeMounts: StaticMount[] = [{ prefix: '/juegos/', dir: store.dir }];

/** Todos los juegos invitados: los que vienen con RASTER y los bajados (si se repite, gana el bajado). */
function allGuests(): typeof builtinGuests {
  const bought = store.installed((msg) => console.warn(`Tienda: ${msg}`));
  const ids = new Set(bought.map((g) => g.id));
  return [...builtinGuests.filter((g) => !ids.has(g.id)), ...bought].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}
let guests = allGuests();
if (guests.length) console.log(`Juegos invitados: ${guests.map((g) => g.name).join(', ')}`);

/** Se bajó o se quitó un juego: todos ven la lista nueva. */
function refreshGuests(): void {
  guests = allGuests();
  io.to(SCREENS).emit('guests:update', guests);
  // El panel del operador recibe la lista con su estado (4 veces por segundo).
}
/** Calibración del lugar (Etapa 3a). RASTER_VENUE elige el lugar; cada uno guarda la suya. */
const visual = new VisualControl(DATA_DIR);
// Arranque del computador (D-081): solo cuando este servidor corre dentro de la app de computador.
const DESKTOP = process.env.RASTER_DESKTOP === '1';
const startup = new StartupStore(DATA_DIR);
/**
 * Aviso de versión nueva (D-119). La app dice qué archivo le toca (RASTER_UPDATE_KIND); sin eso
 * (desarrollo, `pnpm start`) no se pregunta nada. RASTER_UPDATE_URL es para las pruebas.
 */
const updateKind = process.env.RASTER_UPDATE_KIND;
const updateUrl = process.env.RASTER_UPDATE_URL;
const updater = new Updater({
  current: process.env.RASTER_BUILD_VERSION ?? '',
  kind: isUpdateKind(updateKind) ? updateKind : null,
  dir: join(DATA_DIR, 'actualizaciones'),
  onChange: (s) => {
    toLocalScreens((sock) => sock.emit('update:state', s));
    io.to(OPERATORS).emit('update:state', s);
  },
  ...(updateUrl ? { releasesUrl: updateUrl, downloads: new URL('/', updateUrl).href } : {}),
});
updater.start(updateUrl ? 500 : undefined);
/** Solo las pantallas de este equipo: la de un amigo por VPN no actualiza este RASTER. */
function toLocalScreens(send: (s: RasterSocket) => void): void {
  for (const s of io.sockets.sockets.values()) if (s.data.role === 'screen' && s.data.local === true) send(s as RasterSocket);
}
function sendVisual(): void {
  const state = visual.view();
  io.to(SCREENS).emit('visual:state', state);
  io.to(OPERATORS).emit('visual:state', state);
}

/** RASTER Estudio (Etapa 8, D-049): imágenes subidas y artes del lugar. */
const studio = new StudioStore(DATA_DIR);
visual.dropArt((id) => studio.hasArt(id));
function sendStudio(): void {
  const state = studio.get();
  io.to(SCREENS).emit('studio:state', state);
  io.to(OPERATORS).emit('studio:state', state);
  if (visual.dropArt((id) => studio.hasArt(id))) sendVisual();
}

const STUDIO_CORS = { 'access-control-allow-origin': '*' };
/** Ficha de la pantalla para abrir archivos .raster (la recibe al saludar, como el resto de lo que puede hacer). */
const packToken = randomBytes(16).toString('hex');

/**
 * GET /paquete/arte/<id> y GET /paquete/lugar: el archivo .raster para guardarlo.
 * POST /paquete/abrir (cuerpo = el archivo; cabecera x-raster-key del panel o x-raster-pantalla;
 * x-reemplazar: si para un lugar, que pisa la calibración).
 */
function handlePackHttp(req: IncomingMessage, res: ServerResponse): void {
  const path = (req.url ?? '').split('?')[0]!;
  const reply = (code: number, body: unknown) => {
    res.writeHead(code, { ...STUDIO_CORS, 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  };
  if (path === '/paquete/abrir' && req.method === 'OPTIONS') {
    res.writeHead(204, { ...STUDIO_CORS, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type, x-raster-key, x-raster-pantalla, x-reemplazar', 'access-control-max-age': '600' });
    res.end();
    return;
  }
  if (req.method === 'GET') {
    const m = /^\/paquete\/arte\/([a-z0-9]{4,16})$/.exec(path);
    const file = m ? artPack(studio, m[1]!) : path === '/paquete/lugar' ? venuePack(calibration) : null;
    if (!file) return reply(404, { ok: false });
    res.writeHead(200, {
      ...STUDIO_CORS,
      'content-type': PACK_MIME,
      'content-length': String(file.bytes.length),
      'content-disposition': `attachment; filename="raster${PACK_EXT}"; filename*=UTF-8''${encodeURIComponent(packFileName(file.name))}`,
      'cache-control': 'no-store',
    });
    res.end(file.bytes);
    return;
  }
  if (path !== '/paquete/abrir' || req.method !== 'POST') return reply(404, { ok: false });
  const key = String(req.headers['x-raster-key'] ?? '').toUpperCase().trim();
  if (key !== opKey.value && req.headers['x-raster-pantalla'] !== packToken) return reply(403, { ok: false, error: 'Sin permiso para abrir archivos aquí' });
  const chunks: Buffer[] = [];
  let size = 0;
  let tooBig = false;
  req.on('data', (c: Buffer) => {
    size += c.length;
    if (size > PACK_MAX_BYTES) {
      tooBig = true;
      req.destroy();
      return;
    }
    chunks.push(c);
  });
  req.on('close', () => {
    if (tooBig && !res.headersSent) reply(413, { ok: false, error: 'El archivo pesa más de 45 MB' });
  });
  req.on('end', () => {
    if (tooBig) return;
    const r = openPack(new Uint8Array(Buffer.concat(chunks)), { studio, calibration }, req.headers['x-reemplazar'] === 'si');
    if (!r.ok) return reply(r.confirm ? 409 : 400, r);
    console.log(`Archivo .raster abierto: ${r.kind} "${r.name}"`);
    if (r.changed === 'studio') sendStudio();
    else sendCalibration();
    reply(200, r);
  });
}
/** POST /estudio/subir (cuerpo = la imagen; cabeceras x-raster-key y x-nombre) y GET /estudio/<id>. */
function handleStudioHttp(req: IncomingMessage, res: ServerResponse): void {
  const path = (req.url ?? '').split('?')[0]!;
  if (path === '/estudio/subir' && req.method === 'OPTIONS') {
    res.writeHead(204, { ...STUDIO_CORS, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type, x-raster-key, x-raster-pantalla, x-nombre', 'access-control-max-age': '600' });
    res.end();
    return;
  }
  const reply = (code: number, body: unknown) => {
    res.writeHead(code, { ...STUDIO_CORS, 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  };
  if (path === '/estudio/subir' && req.method === 'POST') {
    // El panel con su clave, o la pantalla con su ficha (Arte en la pantalla, D-065).
    const key = String(req.headers['x-raster-key'] ?? '').toUpperCase().trim();
    if (key !== opKey.value && req.headers['x-raster-pantalla'] !== packToken) return reply(403, { ok: false, error: 'Clave del panel incorrecta' });
    let name = 'Imagen';
    try {
      name = decodeURIComponent(String(req.headers['x-nombre'] ?? 'Imagen'));
    } catch {
      /* nombre mal escrito: queda "Imagen" */
    }
    const chunks: Buffer[] = [];
    let size = 0;
    let tooBig = false;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_VIDEO_BYTES) {
        tooBig = true;
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('close', () => {
      if (tooBig && !res.headersSent) reply(413, { ok: false, error: 'El archivo pesa más de 40 MB' });
    });
    req.on('end', () => {
      if (tooBig) return;
      const r = studio.addAsset(name, Buffer.concat(chunks));
      if (typeof r === 'string') return reply(400, { ok: false, error: r });
      reply(200, { ok: true, asset: r });
      sendStudio();
    });
    return;
  }
  const m = /^\/estudio\/([a-z0-9]{4,16})$/.exec(path);
  const img = m && (req.method === 'GET' || req.method === 'HEAD') ? studio.readAsset(m[1]!) : null;
  if (!img) return reply(404, { ok: false });
  const head = { ...STUDIO_CORS, 'content-type': img.mime, 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, immutable', 'accept-ranges': 'bytes' };
  // Por partes (Range): el navegador lo pide así para los videos.
  const total = img.data.length;
  const range = byteRange(req.headers.range, total);
  if (range === 'fuera') {
    res.writeHead(416, { ...STUDIO_CORS, 'content-range': `bytes */${total}` });
    res.end();
    return;
  }
  if (range) {
    const { start, end } = range;
    res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${total}`, 'content-length': String(end - start + 1) });
    res.end(req.method === 'HEAD' ? undefined : img.data.subarray(start, end + 1));
    return;
  }
  res.writeHead(200, { ...head, 'content-length': String(total) });
  res.end(req.method === 'HEAD' ? undefined : img.data);
}

const calibration = new CalibrationStore(
  join(DATA_DIR, 'lugares'),
  process.env.RASTER_VENUE ?? 'principal',
);
/** El panel que está mapeando desde el celular (D-053), para apagar las guías si se desconecta. */
let mappingBy: string | null = null;
/** El escaneo con la webcam de la pantalla en curso (Etapa 9): quién lo pidió y hasta cuándo se espera. */
let webcamScan: { by: string; timer: ReturnType<typeof setTimeout> } | null = null;
/** Termina el escaneo con webcam: la respuesta al panel que lo pidió y las marcas apagadas. */
function finishWebcamScan(res: Parameters<ServerToClientEvents['scan:webcam-result']>[0]): void {
  if (!webcamScan) return;
  clearTimeout(webcamScan.timer);
  io.to(webcamScan.by).emit('scan:webcam-result', res);
  webcamScan = null;
  calibration.setScan(false);
  sendCalibration();
}
function sendCalibration(): void {
  const state = calibration.get();
  io.to(SCREENS).emit('calibration:state', state);
  io.to(OPERATORS).emit('calibration:state', state);
}
const OPERATORS = 'operators';

const registry = new RoomRegistry();
/** Qué socket controla a cada jugador ahora mismo. */
const playerSockets = new Map<string, string>();

const screenChannel = (code: string) => `screen:${code}`;
const playersChannel = (code: string) => `players:${code}`;

function leaveCurrentRole(socket: RasterSocket): void {
  const { role, roomCode, playerId } = socket.data;
  if (!roomCode) return;
  if (role === 'screen') {
    socket.leave(screenChannel(roomCode));
    registry.screenDetached(roomCode);
  } else if (role === 'player' && playerId) {
    socket.leave(playersChannel(roomCode));
    if (playerSockets.get(playerId) === socket.id) {
      playerSockets.delete(playerId);
      const room = registry.get(roomCode);
      if (room) {
        disconnectPlayer(room, playerId, Date.now());
        // En partida, su línea sigue derecho (nadie queda girando solo).
        if (room.game) for (const a of ['left', 'right'] as const) gameInput(room.game, playerId, a, false);
        if (room.trazo) for (const a of TRAZO_BUTTONS) trazoGameInput(room.trazo, playerId, a, false);
        if (room.oruga) for (const a of ORUGA_BUTTONS) orugaGameInput(room.oruga, playerId, a, false);
      }
    }
  }
  socket.data = {};
}

/** Lanza un juego invitado en la sala (desde el panel o, en modo consola, desde la pantalla). */
function launchGuest(room: Room, game: GuestGame): void {
  if (room.game && room.game.state.phase !== 'matchOver') return;
  if (room.trazo && !trazoOver(room.trazo)) return;
  if (room.oruga && !orugaOver(room.oruga)) return;
  if (room.game) endGame(room);
  if (room.trazo) endTrazo(room);
  if (room.oruga) endOruga(room);

    const players = [...room.players.values()]
      .filter((p) => p.connected)
      .sort((a, b) => a.lookIndex - b.lookIndex)
      .slice(0, game.players)
      .map((p) => p.id);
    room.mode = 'invitado';
    room.guest = { game, players };
    room.dirty = true;
    venue.match(game.id);
    sendStatusAll(room);
  console.log(`Juego invitado "${game.name}" en la sala ${room.code}`);
}

io.on('connection', (socket: RasterSocket) => {
  socket.on('screen:hello', (req, ack) => {
    if (typeof ack !== 'function') return;
    leaveCurrentRole(socket);
    const wanted = normalizeRoomCode(req?.roomCode);
    const remote = req?.remote === true;
    // Una pantalla remota (un amigo por VPN) solo entra a una sala que ya existe: no la inventa.
    if (remote && (!wanted || !registry.get(wanted))) {
      ack({ roomCode: wanted ?? '', lanAddresses: [], controllerPort, controllerPath, guests: [], packToken: '', missing: true });
      return;
    }
    // Ajustar la pared, la tienda, el Estudio y abrir paquetes es solo de la pantalla de este
    // equipo (D-083); desde la red, eso va por el panel del operador, con su clave. Una remota
    // declarada (D-074) nunca cuenta como local, aunque venga por un túnel desde este equipo.
    const local = !remote && isLocalScreen(socket.handshake.address, socket.handshake.headers.origin);
    const existing = wanted ? registry.get(wanted) : undefined;
    // Una pantalla de otra red que quiere entrar a la sala de este equipo espera a que el
    // anfitrión la acepte (D-085): sin eso, cualquiera en el wifi del bar empezaba o pausaba juegos.
    if (existing && pairs.needsApproval(existing.code, local, req?.pairToken)) {
      const knock = { id: socket.id, room: existing.code, from: (socket.handshake.address ?? '').replace(/^::ffff:/, '') };
      const asked = pairs.ask(knock);
      socket.data = {};
      ack({ roomCode: existing.code, lanAddresses: [], controllerPort, controllerPath, guests: [], packToken: '', pending: true });
      if (asked) {
        for (const s of localScreens(existing.code)) s.emit('screen:knock', knock);
        io.to(OPERATORS).emit('operator:state', operatorState());
        console.log(`Pantalla de ${knock.from} pide entrar a la sala ${existing.code}`);
      }
      return;
    }
    const room = existing || registry.create(wanted);
    if (local) {
      pairs.host(room.code);
      // Los pedidos que llegaron mientras no estaba.
      for (const k of pairs.list(room.code)) socket.emit('screen:knock', k);
    }
    socket.data = { role: 'screen', roomCode: room.code, local };
    socket.join(screenChannel(room.code));
    socket.join(SCREENS);
    registry.screenAttached(room.code);
    socket.emit('night:table', night.table(5));
    socket.emit('calibration:state', calibration.get());
    socket.emit('visual:state', visual.view());
    socket.emit('studio:state', studio.get());
    if (local) socket.emit('update:state', updater.view());
    if (room.game) room.game.sentSegments = 0; // pantalla nueva o recargada: mandarle toda la estela
    if (room.oruga) room.oruga.sentGround = -1; // y la tierra entera de ORUGA
    ack({
      roomCode: room.code,
      lanAddresses: getLanAddresses(),
      controllerPort,
      controllerPath,
      guests,
      packToken: local ? packToken : '',
      vpnAddresses: getVpnAddresses(),
    });
    socket.emit('room:snapshot', snapshot(room, Date.now()));
    socket.emit('room:cards', roomCards(room));
    console.log(`Pantalla ${remote ? 'remota (VPN) ' : local ? '' : 'de la red '}conectada a la sala ${room.code}`);
  });

  socket.on('screen:knockAnswer', (req) => {
    const knock = pairs.get(req?.id);
    if (!knock || typeof req.ok !== 'boolean') return;
    const host = socket.data.role === 'screen' && socket.data.local === true && socket.data.roomCode === knock.room;
    if (!host && socket.data.role !== 'operator') return;
    const token = pairs.answer(knock.id, req.ok);
    const asker = io.sockets.sockets.get(knock.id);
    if (token) asker?.emit('screen:approved', { pairToken: token });
    else asker?.emit('screen:denied');
    knockGone(knock.room, knock.id);
    console.log(`Pantalla de ${knock.from} ${token ? 'aceptada' : 'rechazada'} en la sala ${knock.room}`);
  });

  socket.on('net:ping', (ack) => {
    if (typeof ack === 'function') ack();
  });

  socket.on('player:join', (req, ack) => {
    if (typeof ack !== 'function') return;
    if (!req || typeof req !== 'object') return ack({ ok: false, error: 'bad-request' });
    const room = registry.get(normalizeRoomCode(req.roomCode));
    if (!room) return ack({ ok: false, error: 'room-not-found' });

    leaveCurrentRole(socket);
    const res = joinPlayer(room, {
      name: req.name,
      playerId: req.playerId,
      sameTab: req.sameTab,
      newId: randomUUID,
      now: Date.now(),
    });
    if (!res.ok) return ack(res);

    // Si otra conexión controlaba a este jugador, la reemplazamos.
    const previous = playerSockets.get(res.playerId);
    if (previous && previous !== socket.id) {
      const old = io.sockets.sockets.get(previous) as RasterSocket | undefined;
      if (old) {
        old.data = {};
        old.emit('player:replaced');
        old.disconnect(true);
      }
    }
    playerSockets.set(res.playerId, socket.id);
    socket.data = { role: 'player', roomCode: room.code, playerId: res.playerId };
    socket.join(playersChannel(room.code));
    venue.join(res.playerId);
    // Insignias (D-099): se anotan con la huella de la llave del celular; sin llave, no hay.
    const joined = room.players.get(res.playerId);
    const hash = badgeHash(req.badgeKey);
    if (joined && hash) joined.badgeHash = hash;
    ack(res);
    socket.emit('player:status', playerStatus(room, res.playerId));
    socket.emit('player:badges', { owned: badges.owned(joined?.badgeHash) });
    console.log(`${res.rejoined ? 'Volvió' : 'Entró'} ${res.name} a la sala ${room.code}`);
  });

  socket.on('player:aim', (angle) => {
    const { role, roomCode, playerId } = socket.data;
    if (role !== 'player' || !roomCode || !playerId || typeof angle !== 'number' || !Number.isFinite(angle)) return;
    const room = registry.get(roomCode);
    if (room?.oruga && room.players.get(playerId)?.connected) orugaAim(room.oruga, playerId, angle);
  });

  socket.on('player:tank', (style) => {
    const { role, roomCode, playerId } = socket.data;
    if (role !== 'player' || !roomCode || !playerId) return;
    const player = registry.get(roomCode)?.players.get(playerId);
    if (player) player.tank = sanitizeTank(style);
  });

  // La tarjeta del jugador (D-067): se valida contra el catálogo y la pantalla la recibe solo si cambió.
  socket.on('player:card', (raw) => {
    const { role, roomCode, playerId } = socket.data;
    if (role !== 'player' || !roomCode || !playerId) return;
    const room = registry.get(roomCode);
    const owned = badges.owned(room?.players.get(playerId)?.badgeHash);
    if (room && setPlayerCard(room, playerId, raw, Date.now(), owned)) io.to(screenChannel(room.code)).emit('room:cards', roomCards(room));
  });

  socket.on('player:input', (msg) => {
    const { role, roomCode, playerId } = socket.data;
    if (role !== 'player' || !roomCode || !playerId) return;
    if (!msg || !ACTIONS.includes(msg.action as Action) || typeof msg.pressed !== 'boolean') return;
    const room = registry.get(roomCode);
    if (!room) return;
    // Los menús de la pantalla en el modo consola también se mueven con el celular (la pantalla decide si aplica).
    if (room.players.get(playerId)?.connected) io.to(screenChannel(room.code)).emit('player:nav', { player: playerId, action: msg.action as Action, pressed: msg.pressed });
    if (room.mode === 'invitado' && room.guest) {
      // Juego invitado: la pantalla convierte el botón en una tecla dentro del juego.
      const slot = room.guest.players.indexOf(playerId);
      if (slot >= 0) io.to(screenChannel(room.code)).emit('guest:input', { slot, action: msg.action, pressed: msg.pressed });
      return;
    }
    if (room.trazo) {
      if (room.players.get(playerId)?.connected) trazoGameInput(room.trazo, playerId, msg.action, msg.pressed);
      return;
    }
    if (room.oruga) {
      if (room.players.get(playerId)?.connected) orugaGameInput(room.oruga, playerId, msg.action, msg.pressed);
      return;
    }
    if (room.game) {
      // En partida las intenciones van al juego (Estela: mantener izquierda/derecha).
      if (room.players.get(playerId)?.connected) gameInput(room.game, playerId, msg.action, msg.pressed);
      return;
    }
    if (!applyInput(room, playerId, msg.action, msg.pressed)) return;
    // La pantalla se entera YA, sin esperar al próximo tick (D-008).
    sendSnapshot(room, Date.now());
  });

  socket.on('screen:start', (game, opts) => {
    const room = screenRoom(socket);
    const bots = typeof opts?.bots === 'number' && Number.isFinite(opts.bots) ? opts.bots : 0;
    if (room && game === 'estela') startGame(room, bots);
    if (room && game === 'trazo') startTrazoGame(room, opts?.empty === true, opts?.vs === true);
    if (room && game === 'oruga') {
      const level = opts?.level === 'facil' || opts?.level === 'dificil' ? opts.level : 'normal';
      startOrugaGame(room, opts?.empty === true, opts?.teams === true ? 'equipos' : 'vs', level);
    }
  });

  socket.on('screen:lobby', () => {
    const room = screenRoom(socket);
    if (room) toLobby(room);
  });

  socket.on('screen:obstacles', (list) => {
    const room = screenRoom(socket);
    if (!room) return;
    room.obstacles = parseObstacles(list, DEFAULT_CONFIG.width, DEFAULT_CONFIG.height);
    if (room.game) setObstacles(room.game.state, room.obstacles);
  });

  socket.on('screen:pause', (paused) => {
    const room = screenRoom(socket);
    if ((!room?.game && !room?.trazo && !room?.oruga) || typeof paused !== 'boolean') return;
    room.paused = paused;
    sendStatusAll(room);
    sendGame(room);
    sendTrazo(room);
    sendOruga(room);
  });

  // ─── Tienda de juegos (D-032): la pantalla o el panel del operador ───
  const localScreen = () => socket.data.role === 'screen' && socket.data.local === true;
  const canShop = () => localScreen() || socket.data.role === 'operator';
  socket.on('store:list', (opts, ack) => {
    if (typeof ack !== 'function' || !canShop()) return;
    // D-097: Sonora sale en la tienda como app que viene con RASTER (se abre, no se baja).
    void store.list(opts?.refresh === true).then((res) => ack({ ...res, apps: [musicApp()] }));
  });
  socket.on('store:install', (id) => {
    if (!canShop() || typeof id !== 'string') return;
    const tell = (p: StoreProgress) => {
      io.to(SCREENS).emit('store:progress', p);
      io.to(OPERATORS).emit('store:progress', p);
    };
    store
      .install(id, tell)
      .then((g) => {
        console.log(`Tienda: instalado ${g.name} (${store.versionOf(id)})`);
        refreshGuests();
      })
      .catch((err: Error) => console.warn(`Tienda: no se pudo instalar ${id}: ${err.message}`));
  });
  socket.on('store:remove', (id) => {
    if (!canShop() || typeof id !== 'string') return;
    // No se quita un juego que se está jugando. Una sala sin pantalla (se recargó o se cerró)
    // no lo está jugando: vuelve a su sala de espera y no estorba.
    const playing = registry.rooms().filter((r) => r.guest?.game.id === id);
    if (playing.some((r) => registry.hasScreen(r.code))) {
      socket.emit('store:progress', { id, state: 'error', pct: 0, error: 'Se está jugando: vuelve a la sala primero' });
      return;
    }
    for (const r of playing) toLobby(r);
    void store.remove(id).then((ok) => {
      if (!ok) return;
      console.log(`Tienda: quitado ${id}`);
      io.to(SCREENS).emit('store:progress', { id, state: 'quitado', pct: 0 });
      io.to(OPERATORS).emit('store:progress', { id, state: 'quitado', pct: 0 });
      refreshGuests();
    });
  });

  // ─── Versión nueva (D-119): la pantalla de este equipo o el panel del operador ───
  socket.on('update:download', () => {
    if (canShop()) void updater.download();
  });
  socket.on('update:install', () => {
    const ready = canShop() ? updater.ready() : null;
    if (!ready) return;
    console.log(`Actualizar: RASTER ${ready.version}`);
    // En el computador la instala la app (mismo proceso). En Android la pantalla se lo pide a la app.
    if (DESKTOP) (process as NodeJS.EventEmitter).emit(UPDATE_EVENT, ready);
    else toLocalScreens((s) => s.emit('update:open'));
  });

  socket.on('screen:guest', (id) => {
    const room = screenRoom(socket);
    const game = guests.find((g) => g.id === id);
    if (room && game) launchGuest(room, game);
  });

  // ─── Panel del operador ───
  socket.on('operator:hello', (req, ack) => {
    if (typeof ack !== 'function') return;
    if (!opKey.matches(req?.key)) return ack({ ok: false });
    leaveCurrentRole(socket);
    socket.data = { role: 'operator' };
    socket.join(OPERATORS);
    ack({ ok: true });
    socket.emit('operator:state', operatorState());
    socket.emit('calibration:state', calibration.get());
    socket.emit('visual:state', visual.view());
    socket.emit('studio:state', studio.get());
    socket.emit('update:state', updater.view());
    console.log('Panel del operador conectado');
  });

  const operatorRoom = (code: unknown) =>
    socket.data.role === 'operator' ? registry.get(normalizeRoomCode(code)) : undefined;

  socket.on('operator:start', (req) => {
    const room = operatorRoom(req?.room);
    // Con una sola persona en la sala, el panel la pone a jugar contra dos bots.
    const people = room ? [...room.players.values()].filter((p) => p.connected).length : 0;
    if (room && req.game === 'estela') startGame(room, people === 1 ? 2 : 0);
    // TRAZO con el modo del panel; todos contra todos necesita al menos dos.
    if (room && req.game === 'trazo') startTrazoGame(room, false, room.trazoMode === 'vs' && people >= 2);
    if (room && req.game === 'oruga') startOrugaGame(room, false, room.orugaMode);
  });
  socket.on('operator:pause', (req) => {
    const room = operatorRoom(req?.room);
    if ((!room?.game && !room?.trazo && !room?.oruga) || typeof req.paused !== 'boolean') return;
    room.paused = req.paused;
    sendStatusAll(room);
    sendGame(room);
    sendTrazo(room);
    sendOruga(room);
  });
  socket.on('operator:estelaMode', (req) => {
    const room = operatorRoom(req?.room);
    if (!room || !ESTELA_MODES.includes(req.mode)) return;
    room.estelaMode = req.mode;
    io.to(OPERATORS).emit('operator:state', operatorState());
  });
  socket.on('operator:orugaMode', (req) => {
    const room = operatorRoom(req?.room);
    if (!room || (req.mode !== 'vs' && req.mode !== 'equipos')) return;
    room.orugaMode = req.mode;
    io.to(OPERATORS).emit('operator:state', operatorState());
  });
  socket.on('operator:lagTest', (req) => {
    const room = operatorRoom(req?.room);
    if (!room || typeof req.on !== 'boolean') return;
    io.to(screenChannel(room.code)).emit('lag:test', req.on);
  });
  socket.on('operator:startup', (req) => {
    if (socket.data.role !== 'operator' || !DESKTOP) return;
    const next = startup.set(req);
    if (!next) return;
    // La app de computador corre este servidor en su mismo proceso: lo aplica ella.
    (process as NodeJS.EventEmitter).emit(STARTUP_EVENT, next);
    io.to(OPERATORS).emit('operator:state', operatorState());
  });
  socket.on('operator:newKey', (ack) => {
    if (typeof ack !== 'function') return;
    if (socket.data.role !== 'operator') return ack({ ok: false });
    const key = opKey.rotate();
    if (!key) return ack({ ok: false });
    ack({ ok: true, key });
    // Los demás paneles abiertos tenían la clave vieja: se van y al reconectar la piden de nuevo.
    for (const s of io.sockets.sockets.values()) {
      if (s.id !== socket.id && (s as RasterSocket).data.role === 'operator') s.disconnect(true);
    }
    // La app de computador recarga su ventana del panel con la clave nueva.
    (process as NodeJS.EventEmitter).emit('raster:operatorKey');
    console.log('Clave del panel cambiada desde el panel.');
  });
  socket.on('operator:trazoMode', (req) => {
    const room = operatorRoom(req?.room);
    if (!room || (req.mode !== 'coop' && req.mode !== 'vs')) return;
    room.trazoMode = req.mode;
    io.to(OPERATORS).emit('operator:state', operatorState());
  });
  socket.on('operator:lobby', (req) => {
    const room = operatorRoom(req?.room);
    if (room) toLobby(room);
  });
  // ─── Calibración: la pueden mover la pantalla (con el mouse) o el operador ───
  const canCalibrate = () => localScreen() || socket.data.role === 'operator';
  socket.on('calibration:set', (corners) => {
    if (canCalibrate() && calibration.setCorners(corners)) sendCalibration();
  });
  socket.on('visual:set', (req) => {
    // Un arte del Estudio tiene que existir.
    if (typeof req?.art === 'string' && !studio.hasArt(req.art)) return;
    if (canCalibrate() && visual.set(req)) sendVisual();
  });
  // ─── Estudio (Etapa 8): el panel del operador y la pantalla (Arte, D-065), los mismos que calibran ───
  socket.on('studio:art', (art) => {
    if (canCalibrate() && studio.saveArt(art)) sendStudio();
  });
  socket.on('studio:delete', (req) => {
    if (!canCalibrate()) return;
    const ok = req?.kind === 'arte' ? studio.deleteArt(req.id) : req?.kind === 'imagen' ? studio.deleteAsset(req.id) : false;
    if (ok) sendStudio();
  });
  socket.on('calibration:pattern', (on) => {
    if (!canCalibrate() || typeof on !== 'boolean') return;
    calibration.setPattern(on);
    sendCalibration();
  });
  socket.on('calibration:scan', (on) => {
    if (!canCalibrate() || typeof on !== 'boolean') return;
    calibration.setScan(on);
    sendCalibration();
  });
  // Lugar en la nube (D-060): la pantalla lo sube a Supabase con la cuenta; aquí solo se entrega y se recibe.
  socket.on('calibration:export', (ack) => {
    if (canCalibrate() && typeof ack === 'function') ack(calibration.exportVenue());
  });
  socket.on('calibration:import', (data, ack) => {
    const ok = canCalibrate() && calibration.importVenue(data);
    if (ok) sendCalibration();
    if (typeof ack === 'function') ack(ok);
  });
  // Escaneo con la webcam de la pantalla: el panel lo pide, la pantalla saca la foto y la endereza.
  socket.on('scan:webcam', () => {
    if (socket.data.role !== 'operator') return;
    if (webcamScan) return void socket.emit('scan:webcam-result', { ok: false, reason: 'Ya se está escaneando: espera unos segundos' });
    if (!io.sockets.adapter.rooms.get(SCREENS)?.size) return void socket.emit('scan:webcam-result', { ok: false, reason: 'No hay ninguna pantalla conectada' });
    webcamScan = {
      by: socket.id,
      timer: setTimeout(() => finishWebcamScan({ ok: false, reason: 'La pantalla no respondió a tiempo: ¿tiene una webcam conectada?' }), WEBCAM_TIMEOUT_MS),
    };
    calibration.setScan(true);
    sendCalibration();
    io.to(SCREENS).emit('scan:capture');
  });
  socket.on('scan:webcam-result', (res) => {
    if (!localScreen() || !webcamScan) return;
    const clean = cleanWebcamScan(res);
    if (clean) finishWebcamScan(clean);
  });
  socket.on('calibration:edit', (on) => {
    if (!canCalibrate() || typeof on !== 'boolean') return;
    calibration.setEditing(on);
    sendCalibration();
  });
  socket.on('calibration:masks', (masks) => {
    if (canCalibrate() && calibration.setMasks(masks)) sendCalibration();
  });
  socket.on('calibration:faces', (faces) => {
    if (canCalibrate() && calibration.setFaces(faces)) sendCalibration();
  });
  socket.on('calibration:objects', (objects) => {
    if (canCalibrate() && calibration.setObjects(objects)) sendCalibration();
  });
  socket.on('calibration:layout', (layout) => {
    if (canCalibrate() && calibration.setLayout(layout)) sendCalibration();
  });
  // Mapping desde el celular (D-053): lo que se arrastra va a las pantallas sin guardarse.
  socket.on('calibration:preview', (layout) => {
    if (!canCalibrate()) return;
    if (layout === null) {
      io.to(SCREENS).emit('calibration:preview', null);
      return;
    }
    const clean = cleanLayout(layout);
    if (clean) io.to(SCREENS).emit('calibration:preview', clean);
  });
  socket.on('calibration:mapping', (req) => {
    if (!canCalibrate() || !calibration.setMapping(req?.on, req?.sel)) return;
    mappingBy = req.on ? socket.id : null;
    sendCalibration();
  });
  socket.on('calibration:viewport', (size) => {
    if (localScreen() && calibration.setViewport(size)) sendCalibration();
  });
  socket.on('calibration:montaje', (req) => {
    if (canCalibrate() && calibration.montaje(req)) sendCalibration();
  });
  socket.on('calibration:effects', (on) => {
    if (!canCalibrate() || typeof on !== 'boolean') return;
    calibration.setEffects(on);
    sendCalibration();
  });
  socket.on('calibration:reset', () => {
    if (!canCalibrate()) return;
    calibration.reset();
    sendCalibration();
    console.log('Calibración reiniciada');
  });

  socket.on('operator:guest', (req) => {
    const room = operatorRoom(req?.room);
    const game = guests.find((g) => g.id === req?.id);
    if (room && game) launchGuest(room, game);
  });

  socket.on('operator:stats', (req, ack) => {
    if (typeof ack !== 'function') return;
    if (socket.data.role !== 'operator') return ack(null);
    const days = req?.days === 30 ? 30 : 7;
    if (req?.clear === true) {
      venue.clear();
      console.log('El operador borró los datos del lugar');
    }
    ack(venue.summary(days));
  });
  const canMusic = () => localScreen() || socket.data.role === 'operator';
  socket.on('music:open', (ack) => {
    if (typeof ack !== 'function') return;
    // El operador maneja lo que suena en la pantalla; si todavía no hay nada, la pantalla la enciende.
    if (socket.data.role === 'operator' && musicWeb.installed) {
      if (musicHere) return ack(musicHere.state);
      const screen = [...io.sockets.sockets.values()].find((s) => s.data.role === 'screen' && s.data.local === true);
      if (screen) {
        const wait = (s: MusicState) => {
          clearTimeout(late);
          ack(s);
        };
        const late = setTimeout(() => {
          musicWaiting = musicWaiting.filter((w) => w !== wait);
          ack(NO_MUSIC);
        }, 25_000);
        musicWaiting.push(wait);
        screen.emit('music:do', { order: 'esconder' });
        return;
      }
    }
    if (!canMusic() || !music.installed) return ack({ ...NO_MUSIC, missing: !music.installed });
    musicWatchers.add(socket.id);
    musicStarted = true;
    void music.ensure().then(async () => {
      ack(await music.state());
      watchMusic();
    });
  });
  socket.on('music:close', () => {
    musicWatchers.delete(socket.id);
  });
  socket.on('music:web', (ack) => {
    if (typeof ack !== 'function') return;
    if (!localScreen()) return ack({ url: null, app: false });
    void musicWeb.start().then((url) => ack({ url, app: music.installed }));
  });
  socket.on('music:here', (raw) => {
    if (!localScreen()) return;
    const state = raw === null ? null : cleanState(raw);
    if (!state) {
      if (musicHere?.id !== socket.id) return;
      musicHere = null;
      io.to(OPERATORS).emit('music:state', NO_MUSIC);
      return;
    }
    musicHere = { id: socket.id, state };
    for (const w of musicWaiting.splice(0)) w(state);
    io.to(OPERATORS).emit('music:state', state);
  });
  socket.on('music:order', (req, ack) => {
    const reply = typeof ack === 'function' ? ack : () => undefined;
    if (socket.data.role === 'operator' && musicHere) {
      if (!WEB_ORDERS.includes(req?.order)) return reply(musicHere.state);
      const value = typeof req.value === 'number' && Number.isFinite(req.value) ? Math.min(1, Math.max(0, req.value)) : undefined;
      const q = typeof req.q === 'string' ? req.q.trim().slice(0, 100) : '';
      if (req.order !== 'poner' || q) io.to(musicHere.id).emit('music:do', { order: req.order, ...(value === undefined ? {} : { value }), ...(q ? { q } : {}) });
      return; // la respuesta llega con `music:state`, cuando la pantalla lo haga
    }
    if (!canMusic() || !music.installed) return reply({ ...NO_MUSIC, missing: !music.installed });
    const order = req?.order;
    if (!MUSIC_ORDERS.includes(order)) return reply(NO_MUSIC);
    musicStarted = true;
    void music.order(order, req?.value).then(async () => {
      reply(await music.state());
      watchMusic();
    });
  });
  socket.on('operator:resetNight', () => {
    if (socket.data.role !== 'operator') return;
    night.reset();
    io.to(SCREENS).emit('night:table', night.table(5));
    console.log('El operador reinició la tabla de la noche');
  });
  socket.on('operator:tournament', (req) => {
    const room = operatorRoom(req?.room);
    if (!room) return;
    if (req.action === 'create' && !room.tournament && !room.game) {
      if (createTournament(room)) console.log(`Torneo armado en la sala ${room.code}`);
    } else if (req.action === 'play') {
      startGame(room);
    } else if (req.action === 'cancel' && room.tournament) {
      if (room.game) toLobby(room);
      cancelTournament(room);
      console.log(`Torneo cancelado en la sala ${room.code}`);
    }
    sendStatusAll(room);
  });
  socket.on('operator:walkover', (req) => {
    const room = operatorRoom(req?.room);
    if (!room || typeof req.matchId !== 'string' || typeof req.winner !== 'string') return;
    if (walkover(room, req.matchId, req.winner)) sendStatusAll(room);
  });
  socket.on('operator:kick', (req) => {
    const room = operatorRoom(req?.room);
    if (!room || typeof req.playerId !== 'string') return;
    const target = toPlayer(req.playerId);
    if (room.game) for (const a of ['left', 'right'] as const) gameInput(room.game, req.playerId, a, false);
    if (!removePlayer(room, req.playerId)) return;
    playerSockets.delete(req.playerId);
    if (target) {
      target.data = {};
      target.emit('player:kicked');
    }
    console.log(`El operador sacó a un jugador de la sala ${room.code}`);
  });

  socket.on('ping', (ack) => {
    if (typeof ack === 'function') ack();
  });

  socket.on('disconnect', () => {
    musicWatchers.delete(socket.id);
    if (musicHere?.id === socket.id) {
      musicHere = null;
      io.to(OPERATORS).emit('music:state', NO_MUSIC);
    }
    // Si se va el celular que estaba mapeando, la pared deja de mostrar las guías.
    if (mappingBy === socket.id) {
      mappingBy = null;
      calibration.setMapping(false, null);
      io.to(SCREENS).emit('calibration:preview', null);
      sendCalibration();
    }
    leaveCurrentRole(socket);
    const knock = pairs.drop(socket.id);
    if (knock) knockGone(knock.room, knock.id);
  });
});

/** Pantallas de este equipo conectadas a una sala. */
function localScreens(code: string): RasterSocket[] {
  const ids = io.sockets.adapter.rooms.get(screenChannel(code)) ?? new Set<string>();
  return [...ids]
    .map((id) => io.sockets.sockets.get(id) as RasterSocket | undefined)
    .filter((s): s is RasterSocket => s?.data.local === true);
}

function knockGone(room: string, id: string): void {
  for (const s of localScreens(room)) s.emit('screen:knockGone', id);
  io.to(OPERATORS).emit('operator:state', operatorState());
}

function startGame(room: Room, bots = 0): void {
  if (room.tournament) {
    const res = playNextMatch(room, Date.now() & 0x7fffffff);
    if (res.ok) {
      console.log(`Torneo en la sala ${room.code}: empieza la llave ${res.match.id}`);
      sendStatusAll(room);
    }
    return;
  }
  if (room.game && room.game.state.phase !== 'matchOver') return; // ya hay una partida en curso
  if (room.trazo) {
    if (!trazoOver(room.trazo)) return;
    endTrazo(room);
  }
  if (room.oruga) {
    if (!orugaOver(room.oruga)) return;
    endOruga(room);
  }
  const session = startEstela(room, Date.now() & 0x7fffffff, { bots, mode: room.estelaMode });
  if (!session) return;
  const withBots = session.bots.size ? ` (${session.bots.size} bots)` : '';
  console.log(`Empieza SLATER.IO en la sala ${room.code} con ${session.ids.length} mesas${withBots}`);
  sendStatusAll(room);
}

/** Empieza TRAZO sobre las superficies calibradas del lugar (D-021). */
function startTrazoGame(room: Room, empty = false, vs = false): void {
  if (room.game && room.game.state.phase !== 'matchOver') return;
  if (room.trazo && !trazoOver(room.trazo)) return;
  if (room.oruga && !orugaOver(room.oruga)) return;
  if (room.tournament) return; // el torneo es de Estela
  if (room.game) endGame(room);
  if (room.oruga) endOruga(room);
  if (room.guest) {
    room.guest = null;
    room.mode = 'lobby';
  }
  // "Pared vacía": las superficies del montaje, pero sin sus objetos (repisas y torres del juego).
  const cal = calibration.get();
  const session = startTrazo(room, Date.now() & 0x7fffffff, empty ? { ...cal, objects: [] } : cal, vs ? 'vs' : 'coop');
  if (!session) return;
  const how = session.state.mode === 'vs' ? ', todos contra todos' : '';
  console.log(`Empieza STICKBRAWL en la sala ${room.code} con ${session.ids.length} jugadores y ${session.state.planes.length} superficies${how}`);
  sendStatusAll(room);
}

/** Empieza ORUGA en la pared calibrada (D-072). */
function startOrugaGame(room: Room, empty = false, mode: OrugaMode = 'vs', level: BotLevel = 'normal'): void {
  if (room.game && room.game.state.phase !== 'matchOver') return;
  if (room.trazo && !trazoOver(room.trazo)) return;
  if (room.oruga && !orugaOver(room.oruga)) return;
  if (room.tournament) return; // el torneo es de Estela
  if (room.game) endGame(room);
  if (room.trazo) endTrazo(room);
  if (room.guest) {
    room.guest = null;
    room.mode = 'lobby';
  }
  const cal = calibration.get();
  const session = startOruga(room, Date.now() & 0x7fffffff, empty ? { ...cal, objects: [] } : cal, mode, level);
  if (!session) return;
  console.log(`Empieza TANKS TANKS en la sala ${room.code} con ${session.ids.length} tanques${mode === 'equipos' ? ', juntos contra la máquina' : ''}${session.bots.size ? ` (bots: ${level})` : ''}`);
  sendStatusAll(room);
}

function toLobby(room: Room): void {
  if (room.trazo) {
    endTrazo(room);
    sendStatusAll(room);
    return;
  }
  if (room.oruga) {
    endOruga(room);
    sendStatusAll(room);
    return;
  }
  if (room.guest) {
    room.guest = null;
    room.mode = 'lobby';
    room.dirty = true;
    sendStatusAll(room);
    return;
  }
  if (!room.game) return;
  // Si se corta una llave a mitad, no cuenta: se puede volver a jugar.
  if (room.tournament && room.game.state.phase !== 'matchOver') room.tournament.current = null;
  endGame(room);
  sendStatusAll(room);
}

function operatorState(): OperatorState {
  return {
    night: night.table(10),
    guests,
    startup: DESKTOP ? startup.view() : null,
    knocks: pairs.list(),
    rooms: registry.rooms().map((room) => ({
      code: room.code,
      hasScreen: registry.hasScreen(room.code),
      mode: room.mode,
      paused: room.paused,
      tournament: room.tournament ? tournamentView(room.tournament) : null,
      guest: room.guest?.game.name ?? null,
      estelaMode: room.estelaMode,
      trazoMode: room.trazoMode,
      orugaMode: room.orugaMode,
      trazo: room.trazo
        ? {
            phase: room.trazo.state.phase,
            wave: room.trazo.state.wave,
            waves: 10,
            heroes: [...room.trazo.state.heroes.values()].map((h) => ({ id: h.id, name: h.name, score: h.score, lives: Math.max(0, h.lives), alive: h.alive })),
            mode: room.trazo.state.mode,
            ...(room.trazo.state.mode === 'vs' ? { vs: { target: TRAZO_VS.target, winner: room.trazo.state.winner } } : {}),
          }
        : null,
      players: [...room.players.values()]
        .sort((a, b) => a.lookIndex - b.lookIndex)
        .map((p) => ({ id: p.id, name: p.name, look: p.look, connected: p.connected })),
      game: room.game
        ? {
            phase: room.game.state.phase,
            round: room.game.state.round,
            rounds: room.game.state.config.rounds,
            scores: standings(room.game.state),
            matchWinner: room.game.state.matchWinner,
            bots: [...room.game.bots].map(([id, b]) => ({ id, name: b.name, look: b.look })),
          }
        : null,
    })),
  };
}

function screenRoom(socket: RasterSocket): Room | undefined {
  const { role, roomCode } = socket.data;
  return role === 'screen' && roomCode ? registry.get(roomCode) : undefined;
}

/** Da las insignias que tocan (D-099) y le avisa al celular de cada una nueva. */
function giveBadges(room: Room, awards: Award[]): void {
  for (const { playerId, badge } of awards) {
    const hash = room.players.get(playerId)?.badgeHash;
    if (badges.award(hash, badge)) toPlayer(playerId)?.emit('player:badges', { owned: badges.owned(hash), earned: badge });
  }
}

function toPlayer(playerId: string): RasterSocket | undefined {
  const id = playerSockets.get(playerId);
  return id ? (io.sockets.sockets.get(id) as RasterSocket | undefined) : undefined;
}

function playerStatus(room: Room, id: string) {
  const note = tournamentNote(room, id);
  return note ? { ...statusFor(room, id), note } : statusFor(room, id);
}

function sendStatusAll(room: Room): void {
  for (const id of room.players.keys()) toPlayer(id)?.emit('player:status', playerStatus(room, id));
}

/** Foto de la partida a la pantalla + vibraciones y estados de los celulares según lo que pasó. */
function sendGame(room: Room): void {
  const session = room.game;
  if (!session) return;
  const frame = buildFrame(session, room);
  if (registry.hasScreen(room.code)) io.to(screenChannel(room.code)).emit('estela:frame', frame);
  if (frame.events.length === 0) return;
  if (frame.events.some((e) => e.type === 'matchWin')) {
    recordMatch(room);
    if (finishCurrentMatch(room)) {
      setTimeout(() => {
        if (room.game?.state.phase === 'matchOver') toLobby(room);
      }, 6000);
    }
  }
  for (const { id, pattern } of buzzesFor(frame.events, session.ids, (line) => crewOf(session, line))) toPlayer(id)?.emit('player:buzz', pattern);
  sendStatusAll(room);
}

/** Foto de TRAZO a la pantalla + vibraciones; al terminar, anota en la tabla y vuelve a la sala. */
function sendTrazo(room: Room): void {
  const session = room.trazo;
  if (!session) return;
  const frame = buildTrazoFrame(session, room);
  if (registry.hasScreen(room.code)) io.to(screenChannel(room.code)).emit('trazo:frame', frame);
  if (!frame.events.length) return;
  for (const { id, pattern } of trazoBuzzes(frame.events, session.ids)) toPlayer(id)?.emit('player:buzz', pattern);
  if (frame.events.some((e) => e.type === 'won' || e.type === 'lost')) {
    // Tabla de la noche: una sombra = 1 punto (así se compara con Estela); ganar = partida ganada.
    const results = trazoResults(session).flatMap((r) => {
      const player = room.players.get(r.id);
      return player ? [{ name: player.name, look: player.look, roundWins: 0, points: Math.round(r.points / 100), won: r.won }] : [];
    });
    night.record(results);
    io.to(SCREENS).emit('night:table', night.table(5));
    sendMatchResult(room, 'trazo', results);
    giveBadges(room, trazoAwards(session.state.mode, session.state.phase === 'won', session.ids.filter((id) => room.players.has(id))));
    setTimeout(() => {
      if (room.trazo === session) toLobby(room);
    }, 10_000);
  }
  if (frame.events.some((e) => e.type === 'heroDown' || e.type === 'heroBack' || e.type === 'won' || e.type === 'lost')) sendStatusAll(room);
}

/** Foto de ORUGA a la pantalla + vibraciones; al terminar, anota en la tabla y vuelve a la sala. */
function sendOruga(room: Room): void {
  const session = room.oruga;
  if (!session) return;
  const frame = buildOrugaFrame(session, room);
  if (registry.hasScreen(room.code)) io.to(screenChannel(room.code)).emit('oruga:frame', frame);
  if (!frame.events.length) return;
  for (const { id, pattern } of orugaBuzzes(frame.events, session.ids)) toPlayer(id)?.emit('player:buzz', pattern);
  if (frame.events.some((e) => e.type === 'over')) {
    // Tabla de la noche: un tanque destruido = 1 punto; ganar la partida = partida ganada.
    const results = orugaResults(session).flatMap((r) => {
      const player = room.players.get(r.id);
      return player ? [{ name: player.name, look: player.look, roundWins: r.roundWins, points: Math.round(r.points / 100), won: r.won }] : [];
    });
    night.record(results);
    io.to(SCREENS).emit('night:table', night.table(5));
    sendMatchResult(room, 'oruga', results);
    const champ = session.state.winner ? session.state.tanks.get(session.state.winner) : undefined;
    const humans = session.ids.filter((id) => !session.bots.has(id) && room.players.has(id));
    giveBadges(room, orugaAwards(session.state.teams, !!champ && !champ.bot, humans));
    setTimeout(() => {
      if (room.oruga === session) toLobby(room);
    }, 10_000);
  }
  // El celular se entera si cambió algo suyo (el nombre de B cambia con el poder guardado).
  if (frame.events.some((e) => e.type === 'destroyed' || e.type === 'round' || e.type === 'over' || e.type === 'pickup' || e.type === 'power' || e.type === 'swap')) sendStatusAll(room);
}

/** Anota en la tabla de la noche el resultado de la partida que acaba de terminar. */
function recordMatch(room: Room): void {
  const session = room.game;
  if (!session) return;
  // En pareja, lo de la línea cuenta para las dos personas.
  const results = standings(session.state).flatMap((s) =>
    crewOf(session, s.id).flatMap((id) => {
      const player = room.players.get(id);
      if (!player) return []; // lo sacaron durante la partida
      return [{ name: player.name, look: player.look, roundWins: s.wins, points: s.score, won: s.id === session.state.matchWinner }];
    }),
  );
  night.record(results);
  io.to(SCREENS).emit('night:table', night.table(5));
  sendMatchResult(room, 'estela', results);
  const lines = standings(session.state).map((s) => ({ humans: crewOf(session, s.id).filter((id) => room.players.has(id)), wins: s.wins }));
  giveBadges(room, estelaAwards(lines, (id) => room.players.get(id)?.badgeHash));
}

/** La partida terminada, a la pantalla de la sala (una sola: así no se sube dos veces a la nube). */
function sendMatchResult(room: Room, game: GameId, results: { name: string; points: number; roundWins: number; won: boolean }[]): void {
  if (results.length) venue.match(game);
  if (!results.length || !registry.hasScreen(room.code)) return;
  const players = results.map(({ name, points, roundWins, won }) => ({ name, points, roundWins, won }));
  io.to(screenChannel(room.code)).emit('match:result', { game, at: new Date().toISOString(), players });
}

function sendSnapshot(room: Room, now: number): void {
  if (!registry.hasScreen(room.code)) return;
  io.to(screenChannel(room.code)).emit('room:snapshot', snapshot(room, now));
  room.dirty = false;
}

const loop = startLoop(
  TICK_HZ,
  (dt, now) => {
    for (const room of registry.rooms()) {
      step(room, dt, now);
      if (room.game && !room.paused) stepGame(room.game, dt);
      if (room.trazo && !room.paused) stepTrazo(room.trazo, dt);
      if (room.oruga && !room.paused) stepOruga(room.oruga, dt);
    }
  },
  (now) => {
    for (const room of registry.rooms()) {
      if (room.dirty) sendSnapshot(room, now);
      sendGame(room);
      sendTrazo(room);
      sendOruga(room);
    }
  },
);

// RASTER VISUAL: horario de la noche y rotación de escenas.
setInterval(() => {
  if (visual.tick(new Date(), studio.get().arts)) sendVisual();
}, 5_000);

// Estado al panel del operador, 4 veces por segundo (solo si hay alguno conectado).
setInterval(() => {
  if (io.sockets.adapter.rooms.get(OPERATORS)?.size) io.to(OPERATORS).emit('operator:state', operatorState());
}, 250);

setInterval(() => {
  for (const code of registry.sweep(Date.now())) {
    io.to(playersChannel(code)).emit('room:closed');
    console.log(`Sala ${code} cerrada por inactividad`);
  }
  if (debug) {
    const s = loop.stats();
    console.log(`[loop] ${s.steps} pasos en ${s.wakes} despertares (cada ${s.avgWakeMs.toFixed(1)} ms, máx ${s.maxWakeMs.toFixed(1)} ms)`);
  }
}, 10_000);

/**
 * Puerto corto (D-082): RASTER instalado también atiende en el 80 si está libre, para que en el
 * celular baste escribir la IP. Es un segundo servidor HTTP con su propio socket.io enganchado al
 * mismo `io` (no un reenvío: así cada celular llega con su propia dirección, no como este equipo,
 * y la clave del panel sigue solo para la pantalla local, D-080). Si el 80 está ocupado o no se
 * puede (Android, Linux sin permisos), queda todo como siempre.
 */
function listenShort(done: () => void): void {
  if (!PROD || port === SHORT_PORT || process.env.RASTER_SHORT_PORT === '0') return done();
  const short = createServer((req, res) => {
    // Aquí la raíz es el control (la pantalla va por localhost:<puerto>).
    if (req.url === '/' || req.url?.startsWith('/?')) {
      res.writeHead(302, { location: `${controllerPath}${req.url.slice(1)}` });
      res.end();
      return;
    }
    httpServer.emit('request', req, res);
  });
  // Solo la red de la casa o del bar: si el equipo queda con una IP pública, el 80 no atiende a internet.
  short.on('connection', (s) => {
    if (!isPrivateAddress(s.remoteAddress)) s.destroy();
  });
  short.once('error', (err: NodeJS.ErrnoException) => {
    console.log(`Puerto corto ${SHORT_PORT} no disponible (${err.code ?? err.message}): los celulares usan el ${port}.`);
    done();
  });
  short.listen(SHORT_PORT, '0.0.0.0', () => {
    io.attach(short);
    derrape.attach(short);
    cities.attach(short);
    controllerPort = SHORT_PORT;
    done();
  });
}

httpServer.listen(port, '0.0.0.0', () => listenShort(() => {
  const lan = getLanAddresses();
  console.log(`RASTER servidor en el puerto ${port}`);
  console.log(lan.length
    ? `Controles: ${controllerBase(lan[0]!, controllerPort, controllerPath)}  (red local)`
    : 'No se encontró una red local: conecta el computador al wifi o al hotspot.');
  if (PROD) console.log(`Pantalla: http://localhost:${port}/  (ábrela a pantalla completa en el aparato conectado al proyector)`);
  console.log(`\nPanel del operador (escanéalo con TU celular, no lo compartas):\n${operatorUrl()}\nClave: ${opKey.value}\n`);
  console.log(renderUnicodeCompact(operatorUrl(), { border: 1 }));
}));

function shutdown(): void {
  loop.stop();
  derrape.close();
  cities.close();
  io.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
