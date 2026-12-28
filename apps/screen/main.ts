// Pantalla que se proyecta. Pide una sala al servidor, muestra el QR y dibuja a los jugadores.

import './style.css';
import { io, type Socket } from 'socket.io-client';
import { renderSVG } from 'uqr';
import {
  applyHomography,
  homography,
  isFlatMesh,
  meshInverse,
  rectQuad,
  SERVER_PORT,
  WORLD,
  TEAM_COLOR_VAR,
  keyForCode,
  type GuestPadButton,
  type ClientToServerEvents,
  type EstelaFrame,
  type EstelaObstacle,
  type NightRow,
  type TournamentView,
  type RoomMode,
  type PlayerCard,
  type RoomSnapshot,
  type ScreenHelloResponse,
  type StudioState,
  type Action,
  type ServerToClientEvents,
  controllerBase,
  controllerTyped,
  type MusicOrder,
} from '@raster/shared';
import { cssColor, LobbyScene } from './scenes/lobby.ts';
import { CardAnnouncer, cardOf, setCards } from './card/cards.ts';
import { EstelaScene } from './scenes/estela.ts';
import { TrazoScene } from './scenes/trazo.ts';
import { OrugaScene } from './scenes/oruga.ts';
import { estelaSounds, orugaSounds, Sfx, trazoSounds } from './audio/sfx.ts';
import { asMedia } from './audio/unlock.ts';
import { ScreenKeyboard } from './input/osk.ts';
import { CalibEditor } from './calibration/editor.ts';
import { OutputLayer } from './calibration/output.ts';
import { Modes } from './modes/modes.ts';
import { AccountPanel } from './account/panel.ts';
import { CommunityPanel } from './account/community-panel.ts';
import { ArtPanel } from './studio/art-panel.ts';
import { ProjectionSim } from './sim/projection.ts';
import { VisualLayer } from './visual/layer.ts';
import { webcamScan } from './calibration/webcam.ts';
import { Lite } from './lite.ts';
import { parseRemote, remoteCalibration, startPing } from './net/remote.ts';
import { watchNotices } from './net/notices.ts';
import { VpnPanel, type VpnInfo } from './modes/vpn-panel.ts';
import { SonoraEmbed } from './music/embed.ts';
import { MusicPanel } from './music/panel.ts';
import { drawCardBadge, glitchLogoUrl, playIntro, startBackdrop } from '@raster/brand';
import iconUrl from '../../docs/marca/raster-icono-app.svg?url';

const STAGE_W = 1920;
const STAGE_H = 1080;
const ROOM_KEY = 'raster.screen.room';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage');
// RASTER VISUAL (Etapa 4): la pared como arte que escucha el lugar, cuando no se juega.
const visualLayer = new VisualLayer(stage);
// Modo liviano (aparatos débiles): se decide antes de dibujar nada. En las pruebas automáticas
// (navigator.webdriver) no se prende solo: así dan siempre lo mismo.
const lite = new Lite(localStorage, new URLSearchParams(location.search).has('liviano'), navigator.webdriver ? {} : (navigator as never));
document.body.classList.toggle('lite', lite.on);
visualLayer.setLite(lite.on);
/** Resolución del campo de los juegos: la de la pared, o tres cuartos (y nunca más de 1) en el modo liviano. */
const fieldRes = () => (lite.on ? Math.min(1, stageScale * window.devicePixelRatio) * 0.75 : stageScale * window.devicePixelRatio);
(window as unknown as { __lite: { readonly on: boolean; res(): number } }).__lite = {
  get on() {
    return lite.on;
  },
  res: fieldRes,
};
let visualOn = false;
const fieldHost = $('field-canvas');
const fieldEmpty = $('field-empty');
const status = $('status');

$<HTMLImageElement>('logo').src = glitchLogoUrl();
$<HTMLImageElement>('home-logo').src = glitchLogoUrl();
void playIntro({ powerOn: true }); // al entrar, siempre (D-013): encendido del proyector y logo
document.documentElement.classList.remove('booting'); // el intro ya tapa la página
$<HTMLLinkElement>('favicon').href = iconUrl;

// Fondo: muro de LED con barrido raster. Quieto en partida, con juego invitado o efectos apagados
// (la latencia manda).
startBackdrop($<HTMLCanvasElement>('fx-dither'), $('fx-scan'), () => {
  const layout = document.getElementById('layout');
  return (
    document.body.classList.contains('fx-off') ||
    document.body.classList.contains('lite') ||
    !!layout?.classList.contains('is-game') ||
    visualLayer.showing ||
    !document.querySelector<HTMLIFrameElement>('#guest')?.hidden
  );
});

// ─── Ganchos para pruebas y medición de latencia (tests/e2e) ────────────────
interface VelocityChange {
  playerId: string;
  vx: number;
  vy: number;
  /** Date.now() al recibir la foto en la pantalla. */
  at: number;
}
const debug = {
  roomCode: '',
  /** La pantalla saludó al servidor y puede mandar órdenes (se pierde al cortarse la conexión). */
  ready: false,
  snapshot: null as RoomSnapshot | null,
  velocityChanges: [] as VelocityChange[],
  estela: null as null | Pick<EstelaFrame, 'phase' | 'round' | 'scores' | 'matchWinner' | 'paused'>,
  estelaEvents: [] as string[],
  /** Objetos reales que la pantalla mandó como obstáculos de Estela (en unidades del campo). */
  obstacles: [] as EstelaObstacle[],
  /** Tarjetas de los jugadores que llegaron del servidor (D-067). */
  cards: {} as Record<string, PlayerCard>,
};
(window as unknown as { __raster: typeof debug }).__raster = debug;

// ─── Escenario escalado ─────────────────────────────────────────────────────
let stageScale = 1;
let output: OutputLayer | null = null;
let editor: CalibEditor | null = null;
/** El escenario lo ubica la capa de salida (calibración de 4 esquinas, Etapa 3a). */
function fitStage(): void {
  output?.apply();
  stageScale = output?.scale ?? Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
}

/** Tamaño del campo dentro del escenario (lo que deja libre el panel del QR). */
function fieldSize(): { w: number; h: number } {
  const box = fieldHost.parentElement!;
  const s = Math.min((box.clientWidth - 4) / WORLD.width, (box.clientHeight - 4) / WORLD.height);
  return { w: Math.floor(WORLD.width * s), h: Math.floor(WORLD.height * s) };
}

// ─── Arranque ───────────────────────────────────────────────────────────────
const scene = new LobbyScene();
// Al entrar a la sala, cada jugador se anuncia con su tarjeta grande (D-067).
const announcer = new CardAnnouncer(document.body);
let lastSnap: RoomSnapshot | null = null;
let cardsPrimed = false;
function announceCards(snap: RoomSnapshot): void {
  announcer.setEnabled(snap.mode === 'lobby');
  announcer.forget(new Set(snap.players.map((p) => p.id)));
  if (snap.mode !== 'lobby') return;
  for (const p of snap.players) if (p.connected) announcer.announce(p.id, p.name, cssColor(p.look.color));
}
let estela: EstelaScene | null = null;
/** TRAZO dibuja fuera del escenario: un lienzo por superficie (D-021). */
const trazo = new TrazoScene();
(window as unknown as { __trazo: TrazoScene['debug'] }).__trazo = trazo.debug;
const oruga = new OrugaScene();
(window as unknown as { __oruga: OrugaScene['debug'] }).__oruga = oruga.debug;
/** Sonidos de los juegos (sintetizados). La M los apaga y prende; ?silencio arranca callado. */
const sfx = new Sfx();
(window as unknown as { __sfx: Sfx }).__sfx = sfx;
let mode: RoomMode = 'lobby';
const layoutEl = $('layout');
const scoreboard = $('scoreboard');
const message = $('message');
const hint = $('hint');

function resizeField(): void {
  const size = fieldSize();
  scene.resize(size.w, size.h, fieldRes());
  estela?.layout(size.w, size.h);
  syncObstacles();
}

/**
 * Estela con objetos reales (D-023): cada objeto trazado en la pared, pasado a unidades del campo
 * (ventana -> escenario con la homografía y la malla -> campo). Lo decide el servidor; aquí solo
 * se calcula dónde cae cada objeto, porque solo la pantalla sabe dónde quedó el campo.
 */
let sentObstacles = '';
function syncObstacles(): void {
  if (!estela || !output || mode !== 'estela') return;
  const list: EstelaObstacle[] = [];
  const canvas = fieldHost.querySelector('canvas');
  const back = homography(output.wallPx(), rectQuad(STAGE_W, STAGE_H));
  if (canvas && back) {
    let cx = 0;
    let cy = 0;
    for (let el: HTMLElement | null = canvas; el && el !== stage; el = el.offsetParent as HTMLElement | null) {
      cx += el.offsetLeft;
      cy += el.offsetTop;
    }
    const box = estela.fieldBox();
    const mesh = output.layout.mesh;
    const curved = mesh && !isFlatMesh(mesh) ? mesh : null;
    for (const o of output.layout.objects) {
      if (o.role === 'decorativo') continue;
      const points = o.points.map((p) => {
        let q = applyHomography(back, { x: p.x * window.innerWidth, y: p.y * window.innerHeight });
        if (curved) {
          const g = meshInverse(curved, { x: q.x / STAGE_W, y: q.y / STAGE_H });
          q = { x: g.x * STAGE_W, y: g.y * STAGE_H };
        }
        return { x: Math.round(((q.x - cx - box.x) / box.scale) * 10) / 10, y: Math.round(((q.y - cy - box.y) / box.scale) * 10) / 10 };
      });
      list.push({ role: o.role === 'rebote' ? 'rebote' : 'solido', points });
    }
  }
  const key = JSON.stringify(list);
  if (key === sentObstacles) return;
  sentObstacles = key;
  debug.obstacles = list;
  estela.setObstacles(list);
  socketRef?.emit('screen:obstacles', list);
}

// ─── Juego invitado (D-016) ───
const guestFrame = $<HTMLIFrameElement>('guest');
let guestNow: RoomSnapshot['guest'] = null;
/** keyCode clásico de las teclas más comunes (algunos juegos viejos todavía lo leen). */
const KEY_CODES: Record<string, number> = {
  Space: 32, Enter: 13, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ShiftLeft: 16, ShiftRight: 16,
};
/** keyCode viejo (algunos juegos todavía lo leen): letras y números = su código ASCII. */
function legacyKeyCode(code: string): number | undefined {
  if (KEY_CODES[code]) return KEY_CODES[code];
  const m = /^(?:Key|Digit)([A-Z0-9])$/.exec(code);
  return m ? m[1]!.charCodeAt(0) : undefined;
}
/** Aprieta o suelta una tecla dentro del juego invitado. `fromPad`: la apretó un mando (el juego puede mostrar los botones del mando). */
function guestKeyEvent(code: string, key: string, pressed: boolean, fromPad = false): void {
  const win = guestFrame.contentWindow as (Window & typeof globalThis) | null;
  const doc = guestFrame.contentDocument;
  if (!win || !doc) return;
  const ev = new win.KeyboardEvent(pressed ? 'keydown' : 'keyup', { key, code, bubbles: true, cancelable: true });
  const legacy = legacyKeyCode(code);
  if (legacy) {
    Object.defineProperty(ev, 'keyCode', { get: () => legacy });
    Object.defineProperty(ev, 'which', { get: () => legacy });
  }
  if (fromPad) Object.defineProperty(ev, 'rasterPad', { value: true });
  (doc.activeElement ?? doc.body ?? doc).dispatchEvent(ev);
}
/** Manda al juego invitado la tecla que corresponde a un botón del celular (o del mando, si el juego no define el suyo). */
function sendGuestKey(action: Action, pressed: boolean): void {
  const button = guestNow?.buttons.find((b) => b.action === action);
  if (button) guestKeyEvent(button.code, button.key, pressed);
}
/** Mando completo en un juego invitado (raster.json "padEvents" o "pad"). Devuelve false si el juego no lo define. */
function sendGuestPad(button: GuestPadButton, pressed: boolean): boolean {
  if (guestNow?.padEvents) {
    const win = guestFrame.contentWindow as (Window & typeof globalThis) | null;
    win?.dispatchEvent(new win.CustomEvent('raster-pad', { detail: { button, pressed } }));
    return true;
  }
  const pad = guestNow?.pad;
  if (!pad) return false;
  const code = pad[button];
  if (code) guestKeyEvent(code, keyForCode(code), pressed, true);
  return true;
}

/** Avisa al juego invitado si hay sonido (`raster-sound`, detail: { muted }). Los del mismo origen
 *  además lo leen de localStorage ("raster-sonido"). */
function soundToGuest(): void {
  try {
    const win = guestFrame.contentWindow as (Window & typeof globalThis) | null;
    if (win) asMedia(win.navigator);
    win?.dispatchEvent(new win.CustomEvent('raster-sound', { detail: { muted: sfx.muted } }));
  } catch {
    /* otro origen */
  }
}
guestFrame.addEventListener('load', soundToGuest);
/** Los juegos invitados también aligeran lo suyo en el modo liviano (evento `raster-lite`). */
function liteToGuest(): void {
  try {
    const win = guestFrame.contentWindow as (Window & typeof globalThis) | null;
    win?.dispatchEvent(new win.CustomEvent('raster-lite', { detail: { on: lite.on } }));
  } catch {
    /* otro origen */
  }
}
guestFrame.addEventListener('load', liteToGuest);
/** De quién es el perfil que ve el juego invitado: el primero que entró con tarjeta. Sigue siendo suyo mientras esté conectado. */
let guestOwner = '';
let guestProfileSent = '';
/** El perfil de RASTER llega a los juegos invitados (evento `raster-profile`, D-113). Solo cuando cambia, o al cargar. */
function profileToGuest(force = false): void {
  if (!guestNow) return;
  const withCard = (lastSnap?.players ?? []).filter((p) => p.connected && cardOf(p.id));
  const who = withCard.find((p) => p.id === guestOwner) ?? withCard[0];
  guestOwner = who?.id ?? '';
  const detail = who ? { name: who.name, avatar: cardOf(who.id)!.avatar, color: cssColor(who.look.color) } : null;
  const key = JSON.stringify(detail);
  if (!force && key === guestProfileSent) return;
  guestProfileSent = key;
  try {
    const win = guestFrame.contentWindow as (Window & typeof globalThis) | null;
    win?.dispatchEvent(new win.CustomEvent('raster-profile', { detail }));
  } catch {
    /* otro origen */
  }
}
guestFrame.addEventListener('load', () => profileToGuest(true));
lite.onChange((on) => {
  document.body.classList.toggle('lite', on);
  visualLayer.setLite(on);
  if (sceneReady) resizeField();
  liteToGuest();
});
// Teclado en pantalla para escribir con el mando, aquí y en los campos de los juegos invitados.
const osk = new ScreenKeyboard(document.body);
(window as unknown as { __osk: ScreenKeyboard }).__osk = osk;
guestFrame.addEventListener('load', () => {
  osk.close();
  try {
    if (guestFrame.contentDocument) osk.watch(guestFrame.contentDocument);
  } catch {
    /* otro origen */
  }
});
// Un juego invitado pide el menú de pausa de RASTER. Con `menu: true` lo pide desde su propia pausa (D-172).
window.addEventListener('message', (e) => {
  if (e.source !== guestFrame.contentWindow) return;
  const ask = (e.data as { raster?: unknown } | null)?.raster;
  // Un juego con sus propios controles táctiles también trae su salida.
  if (ask === 'salir') return void modes.back();
  if (ask !== 'pausa') return;
  modes.requestPause((e.data as { menu?: unknown }).menu === true);
});

/** Pasa el foco al juego invitado: así el teclado y el mouse le llegan directo. */
function focusGuest(): void {
  guestFrame.focus();
  try {
    guestFrame.contentWindow?.focus();
  } catch {
    /* otro origen: no pasa con los invitados de RASTER */
  }
}

function showGuest(guest: RoomSnapshot['guest']): void {
  if (guest?.id === guestNow?.id) return;
  guestNow = guest;
  guestFrame.hidden = !guest;
  // Los bajados de la tienda (D-032) los sirve el servidor en /juegos/; los que vienen con RASTER, /invitados/.
  // Relativa a la pantalla, no a la raíz: en la versión web la pantalla vive en /jugar/ (en la raíz
  // del sitio está la landing, y Cloudflare devolvía la landing dentro del juego).
  if (guest) guestFrame.src = `${guest.source === 'tienda' ? 'juegos' : 'invitados'}/${guest.id}/${guest.entry}`;
  else guestFrame.removeAttribute('src');
}

/** Torneo: entre llaves, la pantalla muestra el cuadro a todo el ancho. */
let tournament: TournamentView | null = null;
let bracketKey = '';
function setTournament(view: TournamentView | null): void {
  const was = layoutEl.classList.contains('is-tournament');
  layoutEl.classList.toggle('is-tournament', !!view);
  $('bracket').hidden = !view;
  if (view) {
    setWaiting(false);
    renderBracket(view);
  }
  if (was !== !!view) requestAnimationFrame(resizeField);
}

const SHAPE_SVG: Record<string, string> = {
  circle: '<circle r="10"/>',
  square: '<rect x="-9" y="-9" width="18" height="18"/>',
  triangle: '<path d="M0-11 10.5 7.5h-21z"/>',
  diamond: '<path d="M0-11.5 11.5 0 0 11.5-11.5 0z"/>',
};

function renderBracket(view: TournamentView): void {
  const key = JSON.stringify(view);
  if (key === bracketKey) return;
  bracketKey = key;
  const who = (id: string | null) => (id ? view.players[id] : undefined);
  const head = el('div', '', 'bracket-head');
  const parts: HTMLElement[] = [head];
  if (view.champion) {
    const c = who(view.champion);
    head.append(el('h2', 'Torneo', 'bracket-title'));
    parts.push(el('p', `¡Campeón: ${c?.name ?? '—'}!`, 'champion', c ? `var(${TEAM_COLOR_VAR[c.look.color]})` : undefined));
  } else {
    head.append(el('h2', 'Torneo', 'bracket-title'));
    const next = view.rounds.flatMap((r) => r.matches.map((m) => ({ ...m, round: r.name }))).find((m) => m.id === view.next);
    if (next) {
      const p = el('p', 'Siguiente: ', 'bracket-next');
      p.append(el('b', `${who(next.a)?.name ?? '—'} vs ${who(next.b)?.name ?? '—'}`), ` · ${next.round}`);
      head.append(p);
    }
  }
  const cols = el('div', '', 'bracket-cols');
  // Con 4 llaves en la primera ronda (5 a 8 mesas), cajas más bajas para que todo quepa.
  cols.classList.toggle('is-dense', (view.rounds[0]?.matches.length ?? 0) > 2);
  for (const round of view.rounds) {
    const col = el('div', '', 'bracket-col');
    col.append(el('h3', `${round.name} · al mejor de ${round.bestOf}`));
    for (const m of round.matches) {
      const box = el('div', '', 'match');
      box.classList.toggle('is-next', m.id === view.next);
      box.classList.toggle('is-current', m.id === view.current);
      for (const id of [m.a, m.b]) {
        const p = who(id);
        const slot = el('div', p?.name ?? (m.winner ? 'pasa directo' : 'por definir'), 'slot');
        if (!p) slot.classList.add('is-empty');
        else {
          slot.style.color = `var(${TEAM_COLOR_VAR[p.look.color]})`;
          const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('viewBox', '-12 -12 24 24');
          svg.style.fill = 'currentColor';
          svg.innerHTML = SHAPE_SVG[p.look.shape] ?? '';
          slot.prepend(svg);
          if (m.winner && m.winner !== id) slot.classList.add('is-out');
        }
        box.append(slot);
      }
      col.append(box);
    }
    cols.append(col);
  }
  parts.push(cols);
  $('bracket').replaceChildren(...parts);
}

/** Pantalla de espera: sin nadie conectado, la pantalla es un afiche (logo, QR grande, tabla de la noche). */
let waiting = false;
function setWaiting(next: boolean): void {
  if (next === waiting) return;
  waiting = next;
  layoutEl.classList.toggle('is-waiting', waiting);
  requestAnimationFrame(resizeField);
}

/** Sala de espera (puntos + QR) o partida (estelas + marcador a todo el ancho). */
function setMode(next: RoomMode): void {
  if (next === mode) return;
  mode = next;
  const game = mode !== 'lobby';
  layoutEl.classList.toggle('is-game', game);
  scoreboard.hidden = !game;
  message.hidden = !game;
  scene.setVisible(!game);
  estela?.setVisible(game && mode !== 'trazo' && mode !== 'oruga');
  trazo.setVisible(mode === 'trazo');
  oruga.setVisible(mode === 'oruga');
  if (game) {
    setWaiting(false);
    fieldEmpty.hidden = true;
    hint.hidden = true;
  }
  requestAnimationFrame(resizeField); // el campo cambió de tamaño
  syncVisual();
}

// Aviso corto sobre el arte proyectado en la sala del Modo Fiesta: cómo volver a la sala de espera
// (el arte tapa el QR). Sale unos segundos cada vez que el arte aparece y se va solo (D-054).
const visualHint = document.createElement('p');
visualHint.className = 'visual-hint';
visualHint.dataset.testid = 'visual-hint';
visualHint.textContent = 'B o Esc: ver la sala y el QR · Select: inicio';
visualHint.hidden = true;
stage.append(visualHint);
let visualHintWas = false;
let visualHintTimer = 0;

/** Las visuales se ven en el modo fiesta, en la sala de espera, sin juego invitado ni calibración. */
function syncVisual(): void {
  visualLayer.setBlocked(mode !== 'lobby' || !guestFrame.hidden || !!output?.editing || modes.mode !== 'fiesta');
  const show = visualLayer.showing && modes.mode === 'fiesta';
  if (show && !visualHintWas) {
    visualHint.hidden = false;
    clearTimeout(visualHintTimer);
    visualHintTimer = window.setTimeout(() => (visualHint.hidden = true), 8000);
  } else if (!show) visualHint.hidden = true;
  visualHintWas = show;
}

async function start(): Promise<void> {
  output = new OutputLayer(stage, {
    onScale: (scale) => {
      stageScale = scale;
      if (estela) resizeField();
    },
  });
  visualLayer.setFaces(() => ({ faces: output!.layout.faces, quads: output!.planeQuads().slice(1), solids: output!.layout.solids ?? [] }));
  // Editor de superficies (D-029): se ve sobre la pared mientras se calibra.
  editor = new CalibEditor(output, {
    onEdit: (on) => socketRef?.emit('calibration:edit', on),
    onLayout: (layout) => socketRef?.emit('calibration:layout', layout),
    onMontaje: (req) => socketRef?.emit('calibration:montaje', req),
    onPattern: (on) => socketRef?.emit('calibration:pattern', on),
  });
  fitStage();
  await Promise.all([
    document.fonts.load('900 120px "Unbounded"'),
    document.fonts.load('700 48px "IBM Plex Mono"'),
  ]);
  const { w, h } = fieldSize();
  // El campo se dibuja a la resolución real de la pared, no a la del escenario.
  await scene.init(fieldHost, w, h, fieldRes());
  sceneReady = true;
  estela = new EstelaScene(scene.app);
  estela.layout(w, h);
  window.addEventListener('resize', () => {
    fitStage();
    const size = fieldSize();
    scene.resize(size.w, size.h, fieldRes());
    estela?.layout(size.w, size.h);
  });
  connect();
  // Si nadie eligió y los primeros segundos van lentos, el modo liviano se prende solo (y se avisa).
  if (lite.auto) modes.toast('Modo liviano: este equipo es chico. Se cambia en la pausa');
  else if (!navigator.webdriver)
    void lite.watch().then(() => {
      if (lite.on && lite.auto) modes.toast('Modo liviano: este equipo va lento, se quitaron adornos. Se cambia en la pausa');
    });
}

let socketRef: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
/** Para pruebas y capturas: pasarle a la pantalla una foto inventada (por ejemplo, un fin de partida). */
(window as unknown as { __rasterSocket: () => typeof socketRef }).__rasterSocket = () => socketRef;
/** La escena del campo ya existe (antes no se puede cambiar su tamaño). */
let sceneReady = false;
/** Pantalla remota (un amigo por VPN, D-074): `?servidor=IP:puerto&sala=ABCD`, o `?sala=ABCD&remota=1`. */
const REMOTE = parseRemote(location.search, SERVER_PORT);
const SERVER_URL = REMOTE.serverUrl ?? (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:${SERVER_PORT}` : location.origin);

/** El lugar de este equipo (para anotar los resultados en la nube). */
let venueName = 'principal';
// Lo que quedó sin subir por falta de internet se reintenta cada 5 minutos (si no hay nada, no hace nada).
setInterval(() => void account.results.flush(), 5 * 60_000);

// Cuenta (D-027): opcional; el estado se ve debajo de "Cuenta" en el inicio.
const account = new AccountPanel(
  document.body,
  (text) => {
    const small = document.querySelector<HTMLElement>('[data-go="cuenta"] small');
    if (small) small.textContent = text;
  },
  // Lugar en la nube (D-060): el lugar lo guarda el servidor de RASTER.
  {
    exportVenue: () =>
      new Promise((done) => {
        if (!socketRef?.connected) return done(null);
        socketRef.timeout(5000).emit('calibration:export', (err, res) => done(err ? null : res));
      }),
    importVenue: (data) =>
      new Promise((done) => {
        if (!socketRef?.connected) return done(false);
        socketRef.timeout(5000).emit('calibration:import', data, (err, ok) => done(!err && ok));
      }),
  },
);

// Comunidad (D-063): explorar y traer artes, publicar los propios y archivos .raster.
let studioState: StudioState | null = null;
let packToken: string | null = null;
const community = new CommunityPanel(document.body, account.auth, {
  serverBase: SERVER_URL,
  studio: () => studioState,
  packToken: () => packToken,
  openAccount: () => account.open(),
  // Paredes y Preguntas (D-102): QR a la web para publicar desde el celular, si hay dominio.
  siteUrl: String(import.meta.env.VITE_SITE_URL ?? ''),
  qr: (url) => renderSVG(url, { border: 2, ecc: 'M' }),
});

// Arte (D-065): el Estudio en la pantalla misma (subir, editar, proyectar), sin el celular.
const art = new ArtPanel(document.body, {
  serverBase: SERVER_URL,
  packToken: () => packToken,
  saveArt: (a) => socketRef?.emit('studio:art', a),
  deleteArt: (id, asset) => {
    socketRef?.emit('studio:delete', { kind: 'arte', id });
    if (asset) socketRef?.emit('studio:delete', { kind: 'imagen', id: asset });
  },
  // Las visuales se ven en la sala del Modo Fiesta: proyectar prende el arte y lleva ahí.
  project: (id) => {
    socketRef?.emit('visual:set', { on: true, art: id });
    modes.go('fiesta');
  },
  publish: (id) => community.openPublish(id),
});

// Con un amigo por VPN (D-074): la dirección de este equipo y el formulario para entrar a otra sala.
let vpnInfo: VpnInfo | null = null;
const vpn = new VpnPanel(document.body, () => vpnInfo);

// Música (D-096): Sonora encima de todo, con F2, o LB + RB cuando no hay un juego invitado corriendo. Solo la pantalla de este equipo.
const NO_MUSIC_SCREEN = { available: false, title: null, artists: null, cover: null, playing: false, positionMs: 0, durationMs: 0, volume: 1, muted: false, hasNext: false, hasPrevious: false };
// Dos formas (D-108): Sonora web en un marco de esta pantalla (la de siempre: busca aquí mismo), o la
// app de Sonora del computador (D-096), para quien la tiene con su cuenta. Se cambia en el panel.
const MUSIC_KEY = 'raster.musica';
let musicApp = false; // ¿hay app en este equipo?
let musicFrom: 'aqui' | 'app' = readMusicFrom();
function readMusicFrom(): 'aqui' | 'app' {
  try {
    return localStorage.getItem(MUSIC_KEY) === 'app' ? 'app' : 'aqui';
  } catch {
    return 'aqui';
  }
}
function setMusicFrom(from: 'aqui' | 'app'): void {
  // La que se deja, en silencio: nunca suenan las dos.
  if (musicFrom === 'aqui' && sonora.state?.playing) sonora.order('pausa');
  else if (musicFrom === 'app') socketRef?.emit('music:close');
  musicFrom = from;
  try {
    localStorage.setItem(MUSIC_KEY, from);
  } catch {
    /* sin almacenamiento: vale para esta vez */
  }
}
const sonora = new SonoraEmbed(document.body, async () => {
  // En la versión web no hay servidor: la dirección se pone al publicar (VITE_SONORA_URL).
  if (window.__RASTER_WEB__) return (import.meta.env.VITE_SONORA_URL as string | undefined) || null;
  const sock = socketRef;
  if (!sock?.connected) return null;
  return new Promise((ok) =>
    sock.timeout(8000).emit('music:web', (err, r) => {
      musicApp = !err && r.app;
      ok(err ? null : r.url);
    }),
  );
});
const music = new MusicPanel(document.body, () => {
  const sock = socketRef;
  if (REMOTE.remote || (!window.__RASTER_WEB__ && !sock?.connected)) return null;
  if (musicFrom === 'app' && sock) {
    return {
      open: (ack) => sock.timeout(30_000).emit('music:open', (err, s) => ack(err ? { ...NO_MUSIC_SCREEN } : s)),
      close: () => sock.emit('music:close'),
      order: (order, value, ack) => sock.emit('music:order', { order, ...(value === undefined ? {} : { value }) }, ack),
      swap: { label: 'Buscar aquí mismo', go: () => setMusicFrom('aqui') },
    };
  }
  return {
    open: (ack) => void sonora.start().then((ok) => ack(ok ? (sonora.state ?? { ...NO_MUSIC_SCREEN, available: true }) : { ...NO_MUSIC_SCREEN, missing: !!window.__RASTER_WEB__ })),
    close: () => undefined,
    order: (order, value) => sonora.order(order, value),
    find: (q) => sonora.find(q),
    play: (i) => sonora.play(i),
    full: (on) => sonora.setFull(on),
    ...(musicApp ? { swap: { label: 'Usar la app Sonora', go: () => setMusicFrom('app') } } : {}),
  };
});
let musicTold = '';
sonora.onState = (s) => {
  if (musicFrom === 'aqui') music.update(s);
  // El operador ve lo que suena: se le cuenta cuando cambia algo (la posición, cada 5 s).
  const key = JSON.stringify([s.title, s.artists, s.playing, s.volume, s.muted, s.hasNext, s.hasPrevious, Math.floor(s.positionMs / 5000)]);
  if (key === musicTold) return;
  musicTold = key;
  socketRef?.emit('music:here', s);
};
sonora.onSongs = (songs) => music.found(songs);
sonora.onError = () => music.failed();
/** Una orden del operador desde su celular (D-108). */
function musicDo(req: { order: MusicOrder; value?: number; q?: string }): void {
  void sonora.start().then((ok) => {
    if (!ok) return;
    if (musicFrom !== 'aqui') setMusicFrom('aqui');
    if (sonora.state) socketRef?.emit('music:here', sonora.state);
    if (req.order === 'poner' && req.q) sonora.playFirst(req.q);
    else if (req.order === 'mostrar') music.open();
    else sonora.order(req.order, req.value);
  });
}

/**
 * Apaga lo que se proyecta en la sala del Modo Fiesta (arte o visuales): vuelve la sala de espera.
 * Si la pantalla todavía no saludó al servidor (recién abierta), queda pendiente y se apaga apenas
 * llegue el estado; si no, el arte que quedó prendido de antes taparía la sala igual.
 */
let stopVisualPending = false;
function stopVisual(): void {
  if (debug.ready && socketRef) {
    if (visualOn) socketRef.emit('visual:set', { on: false });
  } else stopVisualPending = true;
}

// Modos (D-019): inicio, consola (catálogo, mandos y teclado) y bar (afiche con QR, lo de siempre).
const modes: Modes = new Modes({
  serverUrl: SERVER_URL,
  // Solo con el saludo hecho: una orden que sale antes del saludo (al reconectar) se pierde.
  socket: () => (debug.ready ? socketRef : null),
  guestKey: sendGuestKey,
  guestPad: sendGuestPad,
  calibrate: () => socketRef?.emit('calibration:edit', true),
  lite: {
    get on() {
      return lite.on;
    },
    set: (on: boolean) => lite.set(on),
  },
  sound: {
    get muted() {
      return sfx.muted;
    },
    setMuted: (m: boolean) => {
      sfx.setMuted(m);
      soundToGuest();
    },
  },
  montajes: () => (output ? { list: output.current.montajes, current: output.current.montaje } : null),
  orugaAim: (x, y, playerId) => oruga.aimFromScreen(x, y, playerId),
  // Primero el teclado en pantalla (si hay un campo de texto), después el editor de superficies.
  // El mando dibujado en el celular no abre ese teclado: el celular ya trae el suyo.
  padHook: (button, pressed, finger) => ((osk.isOpen || music.isOpen) && osk.onPad(button, pressed)) || music.onPad(button, pressed, modes.guestLive) || (!finger && osk.onPad(button, pressed)) || account.onPad(button, pressed) || community.onPad(button, pressed) || art.onPad(button, pressed) || vpn.onPad(button, pressed) || (!!output?.editing && !!editor?.onPad(button, pressed)),
  guestFrame,
  qr: (url) => renderSVG(url, { border: 2, ecc: 'M' }),
  blocked: () => !!output?.editing || account.isOpen || community.isOpen || art.isOpen || vpn.isOpen,
  checkNotices: () => lookNotices(),
  openAccount: () => account.open(),
  openCommunity: () => community.open(),
  openArt: () => art.open(),
  // La pantalla remota ya es "la de un amigo": no ofrece la tarjeta (y en la web no hay VPN que valga).
  openVpn: REMOTE.remote || window.__RASTER_WEB__ ? undefined : () => vpn.open(),
  openMusic: () => music.open(),
  visualShowing: () => visualLayer.showing,
  stopVisual,
  onChange: () => {
    if (sceneReady) requestAnimationFrame(resizeField);
    queueMicrotask(syncVisual); // puede avisar mientras se crea `modes`: se mira después
  },
});

// Avisos sin sacar versión nueva (D-181). La pantalla de un amigo no los pide: le salen a él en la suya.
const lookNotices = REMOTE.remote
  ? async (): Promise<boolean> => false
  : watchNotices({ url: import.meta.env.VITE_SUPABASE_URL ?? '', key: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '' }, !!window.__RASTER_WEB__, (list) => modes.setNotices(list));

// Simulador de proyección (D-006): V lo prende y cambia la luz del lugar; ?simulador lo abre prendido.
const sim = new ProjectionSim({
  toast: (text) => modes.toast(text),
  blocked: () => !!output?.editing || !guestFrame.hidden || account.isOpen || community.isOpen || art.isOpen || vpn.isOpen,
});
(window as unknown as { __sim: ProjectionSim }).__sim = sim;

function connect(): void {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = (socketRef = io(SERVER_URL, { transports: ['websocket'] }));

  // Tienda de juegos (D-032).
  socket.on('store:progress', (p) => modes.storeProgress(p));
  socket.on('update:state', (s) => modes.updateState(s));
  socket.on('update:open', () => (window as unknown as { RasterApp?: { update?: () => void } }).RasterApp?.update?.());
  socket.on('guests:update', (list) => modes.setGuests(list));

  socket.on('calibration:state', (incoming) => {
    // La pantalla remota no toma las esquinas ni los recortes de la pared del anfitrión.
    const state = REMOTE.remote ? remoteCalibration(incoming) : incoming;
    venueName = state.venue;
    const wasEditing = !!output?.editing;
    output?.setState(state);
    editor?.setState(state);
    syncObstacles();
    if (wasEditing && !state.editing) modes.calibrationDone();
    document.body.classList.toggle('fx-off', !state.effects);
    syncVisual();
  });

  // Resultados en la nube (D-061): cada partida que termina aquí, si la cuenta es Pro.
  socket.on('match:result', (record) => void account.results.record(record, venueName));

  // Escaneo con la webcam de este equipo (Etapa 9): las marcas ya están prendidas.
  let scanning = false;
  socket.on('scan:capture', async () => {
    if (scanning) return;
    scanning = true;
    try {
      socket.emit('scan:webcam-result', await webcamScan());
    } finally {
      scanning = false;
    }
  });

  socket.on('studio:state', (state) => {
    studioState = state;
    visualLayer.setStudio(state, SERVER_URL);
    art.setStudio(state);
  });
  socket.on('visual:state', (state) => {
    if (stopVisualPending) {
      stopVisualPending = false;
      if (state.on) {
        socket.emit('visual:set', { on: false });
        state = { ...state, on: false }; // sin mostrarlo un instante mientras llega la respuesta
      }
    }
    visualOn = state.on;
    visualLayer.setState(state);
    art.setVisual(state);
    syncVisual();
  });

  // Ficha de una pantalla remota aceptada por el anfitrión (D-085): si se corta, vuelve a entrar sola.
  const pairKey = (room: string) => `raster.pair.${room}`;
  const pairMem = new Map<string, string>();
  const pairGet = (room: string | undefined) => {
    if (!room) return undefined;
    try {
      return sessionStorage.getItem(pairKey(room)) ?? pairMem.get(room);
    } catch {
      return pairMem.get(room);
    }
  };
  const sayHello = () => {
    const roomCode = REMOTE.room ?? safeGet(ROOM_KEY) ?? undefined;
    const pairToken = pairGet(roomCode);
    socket.emit('screen:hello', { roomCode, ...(REMOTE.remote ? { remote: true } : {}), ...(pairToken ? { pairToken } : {}) }, (res) => {
      if (res.missing) {
        status.textContent = `No está la sala ${res.roomCode || '(sin código)'} en ${REMOTE.host ?? 'el anfitrión'}. Revisa el código en su pantalla.`;
        status.hidden = false;
        return;
      }
      if (res.pending) {
        status.textContent = `Esperando que el anfitrión deje entrar esta pantalla a la sala ${res.roomCode}: en su pantalla, A o Enter.`;
        status.hidden = false;
        return;
      }
      if (!REMOTE.remote) safeSet(ROOM_KEY, res.roomCode);
      else remoteBadge(socket);
      vpnInfo = { roomCode: res.roomCode, vpn: res.vpnAddresses ?? [], serverPort: res.controllerPort, pagePort: location.port };
      packToken = res.packToken ?? null;
      debug.roomCode = res.roomCode;
      debug.ready = true;
      const url = showJoinInfo(res);
      modes.hello(res.roomCode, res.guests ?? [], url);
      status.hidden = true;
      sendViewport();
    });
  };
  socket.on('connect', sayHello);
  socket.on('screen:approved', ({ pairToken }) => {
    const room = REMOTE.room ?? safeGet(ROOM_KEY);
    if (room) {
      pairMem.set(room, pairToken);
      try {
        sessionStorage.setItem(pairKey(room), pairToken);
      } catch {
        /* sin almacenamiento: queda en memoria */
      }
    }
    sayHello();
  });
  socket.on('screen:denied', () => {
    status.textContent = 'El anfitrión no dejó entrar esta pantalla.';
    status.hidden = false;
  });
  // Pantalla del anfitrión: otra pantalla pide entrar (D-085).
  socket.on('screen:knock', (knock) => modes.knock.add(knock));
  socket.on('screen:knockGone', (id) => modes.knock.remove(id));
  // La forma de la ventana, para que el lienzo del mapping en el celular calce (D-053).
  let viewportTimer = 0;
  // La remota no: su ventana no es la de la pared que se mapea.
  const sendViewport = () => {
    if (!REMOTE.remote) socket.emit('calibration:viewport', { w: window.innerWidth, h: window.innerHeight });
  };
  window.addEventListener('resize', () => {
    clearTimeout(viewportTimer);
    viewportTimer = window.setTimeout(sendViewport, 300);
  });
  // Mapping desde el celular: lo que se arrastra se ve al instante (sin guardar; se guarda al soltar).
  socket.on('calibration:preview', (layout) => {
    // Si el editor de la pantalla está abierto, manda él.
    if (output?.editing) return;
    output?.preview(layout);
  });

  socket.on('disconnect', () => {
    debug.ready = false;
    status.textContent = 'Sin conexión con el servidor. Reintentando…';
    status.hidden = false;
  });

  socket.on('room:snapshot', (snap) => {
    lastSnap = snap;
    announceCards(snap);
    trackVelocity(snap);
    debug.snapshot = snap;
    scene.update(snap);
    showGuest(snap.mode === 'invitado' ? snap.guest : null);
    profileToGuest();
    modes.update(snap);
    setMode(snap.mode === 'invitado' ? 'lobby' : snap.mode);
    syncVisual();
    setTournament(snap.mode === 'lobby' ? snap.tournament : null);
    tournament = snap.tournament;
    if (mode === 'lobby') {
      fieldEmpty.hidden = snap.players.length > 0;
      const connected = snap.players.filter((p) => p.connected).length;
      hint.hidden = connected < 2;
      setWaiting(connected === 0);
    }
  });

  // Tarjetas de los jugadores (D-067): llegan validadas y solo cuando cambian.
  // De la app de Sonora (D-096); lo de Sonora web llega por su marco.
  socket.on('music:state', (s) => {
    if (musicFrom === 'app') music.update(s);
  });
  socket.on('music:do', musicDo);
  socket.on('room:cards', (cards) => {
    if (!cardsPrimed) {
      cardsPrimed = true;
      announcer.prime(Object.keys(cards));
    }
    debug.cards = cards;
    setCards(cards);
    scene.setCards(cards);
    if (lastSnap) announceCards(lastSnap);
    profileToGuest();
  });

  socket.on('night:table', (rows) => renderNight(rows));

  // Juego invitado: cada botón del celular se vuelve la tecla que el juego espera.
  socket.on('guest:input', ({ action, pressed }) => sendGuestKey(action, pressed));
  // Modo consola: el celular también mueve los menús de la pantalla.
  socket.on('player:nav', ({ player, action, pressed }) => modes.phoneNav(player, action, pressed));
  // El operador abre o cierra la prueba de retraso (Modo Fiesta: no hay pausa desde donde abrirla).
  socket.on('lag:test', (on) => modes.setLagTest(on));

  socket.on('trazo:frame', (frame) => {
    setMode('trazo');
    modes.estelaOver = frame.phase === 'won' || frame.phase === 'lost';
    trazo.update(frame);
    if (!frame.paused) sfx.playAll(trazoSounds(frame.events));
  });

  socket.on('oruga:frame', (frame) => {
    setMode('oruga');
    modes.estelaOver = frame.phase === 'over';
    oruga.update(frame);
    if (!frame.paused) sfx.playAll(orugaSounds(frame.events));
  });

  socket.on('estela:frame', (frame) => {
    setMode('estela');
    modes.estelaOver = frame.phase === 'matchOver';
    estela?.update(frame);
    renderScoreboard(frame);
    renderMessage(frame);
    debug.estela = { phase: frame.phase, round: frame.round, scores: frame.scores, matchWinner: frame.matchWinner, paused: frame.paused };
    for (const e of frame.events) debug.estelaEvents.push(e.type);
    sfx.playAll(estelaSounds(frame.events));
  });

  // Modo bar: barra espaciadora para jugar (o jugar otra vez), Esc para volver a la sala.
  // Con un juego invitado en pantalla las teclas son del juego: solo se le pasa el foco.
  // (En el inicio y en la consola manda modes.ts.)
  // M: sonido sí o no (en cualquier modo, salvo con un juego invitado, que tiene sus teclas).
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.repeat || output?.editing || !guestFrame.hidden || e.target instanceof HTMLInputElement) return;
    sfx.setMuted(!sfx.muted);
    modes.toast(sfx.muted ? 'Sonido apagado (M para prenderlo)' : 'Sonido prendido');
  });
  window.addEventListener('keydown', (e) => {
    if (output?.editing || modes.mode !== 'fiesta') return;
    if (!guestFrame.hidden) {
      focusGuest();
      return;
    }
    if (e.code === 'KeyI' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // I (de imagen): visuales sí o no (también desde el panel). La V es del simulador de proyección.
      socket.emit('visual:set', { on: !visualOn });
    } else if (e.code === 'Space') {
      e.preventDefault();
      socket.emit('screen:start', 'estela', { bots: modes.soloBots() }); // una sola persona: contra bots
    } else if (e.code === 'Escape') {
      socket.emit('screen:lobby');
    }
  });
}

const colorOf = (frame: EstelaFrame, id: string | null) => {
  const line = frame.lines.find((l) => l.id === id);
  return line ? `var(${TEAM_COLOR_VAR[line.look.color]})` : 'var(--raster-white)';
};
const nameOf = (frame: EstelaFrame, id: string | null) => frame.lines.find((l) => l.id === id)?.name ?? '';

/**
 * Pantalla de ganador de Estela: logo RASTER en glitch, el nombre del ganador en grande con su color
 * y un podio de tres escalones (2.º, 1.º, 3.º) que sube. Con una sola mesa contra bots, igual.
 */
function winnerScreen(frame: EstelaFrame): HTMLElement[] {
  const logo = document.createElement('img');
  logo.className = 'winner-logo';
  logo.src = glitchLogoUrl();
  logo.alt = 'RASTER';
  const name = el('p', nameOf(frame, frame.matchWinner), 'winner-name', colorOf(frame, frame.matchWinner));
  // Que entre entero: Unbounded ocupa unos 0,82 em por letra; tope de 180 px, ancho útil 1700 px.
  name.style.fontSize = `${Math.min(180, Math.floor(1700 / (Math.max(1, name.textContent!.length) * 0.82)))}px`;
  const head = el('div', '', 'winner-head');
  head.append(el('p', 'Ganó la partida', 'winner-label'), name);
  const podium = el('ol', '', 'podium');
  podium.setAttribute('aria-label', 'Podio');
  const top = frame.scores.slice(0, 3);
  // Orden en pantalla: 2.º a la izquierda, 1.º al centro, 3.º a la derecha.
  for (const place of [2, 1, 3]) {
    const s = top[place - 1];
    if (!s) continue;
    const color = colorOf(frame, s.id);
    const step = el('li', '', `podium-step place-${place}`);
    step.style.setProperty('--c', color);
    // Perfil (paso 3): quien armó su tarjeta queda parado encima de su escalón.
    const card = cardOf(s.id);
    if (card) {
      const avatar = document.createElement('canvas');
      avatar.className = 'podium-avatar';
      avatar.width = avatar.height = 112;
      avatar.dataset.testid = 'podium-avatar';
      const look = frame.lines.find((l) => l.id === s.id)?.look.color;
      drawCardBadge(avatar, card, look ? cssColor(look) : '#F2F2F2');
      step.append(avatar);
    }
    step.append(
      el('span', nameOf(frame, s.id), 'podium-name', color),
      el('span', `${s.wins} ${s.wins === 1 ? 'ronda' : 'rondas'} · ${s.score} pts`, 'podium-score'),
      el('span', `${place}.º`, 'podium-place'),
    );
    podium.append(step);
  }
  return [logo, head, podium];
}

function el(tag: string, text: string, className?: string, color?: string): HTMLElement {
  const e = document.createElement(tag);
  e.textContent = text;
  if (className) e.className = className;
  if (color) e.style.color = color;
  return e;
}

let scoreKey = '';
function renderScoreboard(frame: EstelaFrame): void {
  const key = frame.lines.map((l) => `${l.id}:${l.alive}`).join() + JSON.stringify(frame.scores);
  if (key === scoreKey) return;
  scoreKey = key;
  const score = new Map(frame.scores.map((s) => [s.id, s.score]));
  scoreboard.replaceChildren(
    ...frame.lines.map((l) => {
      const item = el('span', '', 'score', colorOf(frame, l.id));
      item.classList.toggle('is-out', !l.alive && frame.phase === 'playing');
      item.append(el('span', l.name), el('b', String(score.get(l.id) ?? 0)));
      return item;
    }),
  );
}

let messageKey = '';
function renderMessage(frame: EstelaFrame): void {
  const stage = tournament?.current ? tournament.rounds.find((r) => r.matches.some((m) => m.id === tournament!.current))?.name : undefined;
  const roundText = `${stage ? `${stage} · ` : ''}Ronda ${frame.round} de ${frame.rounds}${frame.round > frame.rounds ? ' (desempate)' : ''}`;
  let key = '';
  let parts: HTMLElement[] = [];
  if (frame.paused) {
    key = 'p';
    parts = [el('p', 'Pausa', 'title'), el('p', roundText, 'sub')];
  } else if (frame.phase === 'countdown') {
    const n = Math.max(1, Math.ceil(frame.countdown - frame.time));
    key = `c${frame.round}-${n}`;
    parts = [el('div', String(n), 'count'), el('p', roundText, 'sub')];
    // Primera ronda: el nombre con su identidad (D-075), como en su pantalla principal.
    if (frame.round === 1) parts.unshift(el('p', 'SLATER.IO', 'estela-name'));
  } else if (frame.phase === 'roundOver') {
    key = `r${frame.round}`;
    parts = frame.roundWinner
      ? [el('p', `¡Ganó ${nameOf(frame, frame.roundWinner)}!`, 'title', colorOf(frame, frame.roundWinner)), el('p', roundText, 'sub')]
      : [el('p', '¡Empate!', 'title'), el('p', roundText, 'sub')];
  } else if (frame.phase === 'matchOver') {
    key = 'm';
    parts = winnerScreen(frame);
    parts.push(
      el('p', modes.mode === 'consola' ? 'A o Enter: otra partida · Select o Esc: catálogo' : 'Espacio: otra partida · Esc: volver a la sala', 'sub'),
    );
  }
  if (key === messageKey) return;
  messageKey = key;
  message.replaceChildren(...parts);
}

/** Tabla de la noche en el afiche (las 5 primeras mesas). */
function renderNight(rows: NightRow[]): void {
  const list = $('night');
  list.hidden = rows.length === 0;
  list.replaceChildren(
    el('li', 'Tabla de la noche', 'night-title'),
    ...rows.map((r, i) => {
      const li = el('li', `${i + 1}. `, '', `var(${TEAM_COLOR_VAR[r.look.color]})`);
      li.append(el('b', r.name), ` · ${r.matchWins} ${r.matchWins === 1 ? 'partida' : 'partidas'} · ${r.roundWins} ${r.roundWins === 1 ? 'ronda' : 'rondas'}`);
      return li;
    }),
  );
}

/** Pantalla remota: un letrero arriba con a quién está conectada y cuánto tarda la red (una sola vez). */
let stopPing: (() => void) | null = null;
function remoteBadge(socket: Socket<ServerToClientEvents, ClientToServerEvents>): void {
  if (stopPing) return;
  const el = document.createElement('p');
  el.className = 'net-badge';
  el.dataset.testid = 'net-badge';
  el.setAttribute('role', 'status');
  document.body.append(el);
  stopPing = startPing((done) => socket.emit('net:ping', done), el, REMOTE.host);
}

/** Muestra el QR y la dirección del control; devuelve la dirección (o null sin red). */
function showJoinInfo(res: ScreenHelloResponse): string | null {
  const params = new URLSearchParams(location.search);
  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
  // La remota: el QR lleva a la VPN del anfitrión (los celulares de allá necesitan la VPN también).
  const host = params.get('host') ?? (REMOTE.remote ? REMOTE.host : null) ?? res.lanAddresses[0] ?? (isLocal ? null : location.hostname);
  $('room-code').textContent = res.roomCode;

  if (!host) {
    $('controller-url').textContent = 'conecta el computador al wifi';
    $('qr').innerHTML = '';
    return null;
  }
  const path = res.controllerPath ?? '/';
  const url = `${controllerBase(host, res.controllerPort, path)}?sala=${res.roomCode}`;
  $('controller-url').textContent = controllerTyped(host, res.controllerPort, path);
  $('qr').innerHTML = renderSVG(url, { border: 2, ecc: 'M' });
  $('qr').dataset.url = url;
  return url;
}

function trackVelocity(snap: RoomSnapshot): void {
  const prev = new Map(debug.snapshot?.players.map((p) => [p.id, p]) ?? []);
  const at = Date.now();
  for (const p of snap.players) {
    const before = prev.get(p.id);
    if (!before || before.vx !== p.vx || before.vy !== p.vy) {
      debug.velocityChanges.push({ playerId: p.id, vx: p.vx, vy: p.vy, at });
    }
  }
  if (debug.velocityChanges.length > 500) debug.velocityChanges.splice(0, 250);
}

function safeGet(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    /* sin almacenamiento: al recargar se crea otra sala */
  }
}

void start();
