// Control en el celular. Solo manda intenciones (D-002): "apreté derecha", "solté derecha".

import './style.css';
import { io, type Socket } from 'socket.io-client';
import {
  SERVER_PORT,
  SHAPE_NAME,
  TEAM_COLOR_NAME,
  TEAM_COLOR_VAR,
  randomName,
  BADGES,
  type Action,
  type ClientToServerEvents,
  type JoinResponse,
  type PlayerStatus,
  type Look,
  type ServerToClientEvents,
  type Shape,
} from '@raster/shared';
import { glitchLogoUrl, playIntro } from '@raster/brand';
import iconUrl from '../../docs/marca/raster-icono-app.svg?url';
import { moveTrack, startTrack, swipeMin, type Track } from './gestures.ts';
import { savedTank, TankPanel } from './tank-panel.ts';
import { addOwned, badgeKey, CardPanel, savedCard } from './card-panel.ts';
import { armOnFirstTouch, browserAwakeEnv, KeepAwake } from './keep-awake.ts';
import awakeMp4 from './assets/awake.mp4';
import awakeWebm from './assets/awake.webm';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const viewJoin = $<HTMLFormElement>('view-join');
const viewPad = $('view-pad');
const codeField = $('code-field');
const codeInput = $<HTMLInputElement>('code');
const nameInput = $<HTMLInputElement>('name');
const playButton = $<HTMLButtonElement>('play');
const joinMessage = $('join-message');
const overlay = $('overlay');
const overlayText = $('overlay-text');
const overlayAction = $<HTMLButtonElement>('overlay-action');
const pingLabel = $('pad-ping');

$<HTMLImageElement>('logo').src = glitchLogoUrl();
void playIntro(); // al entrar, siempre (D-013)
document.documentElement.classList.remove('booting'); // el intro ya tapa la página
$<HTMLLinkElement>('favicon').href = iconUrl;

// Que la pantalla no se apague mientras se juega: empieza con el primer toque.
const awake = new KeepAwake(browserAwakeEnv({ mp4: awakeMp4, webm: awakeWebm }));
armOnFirstTouch(awake);

// ─── Ganchos para pruebas y medición de latencia (tests/e2e) ────────────────
const debug = {
  playerId: '',
  pingMs: null as number | null,
  /** Cada intención enviada, con Date.now() justo antes de mandarla. */
  inputs: [] as { action: Action; pressed: boolean; at: number }[],
  /** Cómo se mantiene prendida la pantalla: 'off', 'lock' o 'video'. */
  get awake() {
    return awake.how;
  },
};
(window as unknown as { __raster: typeof debug }).__raster = debug;

// ─── Almacenamiento (puede fallar en modo privado) ──────────────────────────
const store = {
  get(kind: 'session' | 'local', key: string): string | null {
    try {
      return (kind === 'session' ? sessionStorage : localStorage).getItem(key);
    } catch {
      return null;
    }
  },
  set(kind: 'session' | 'local', key: string, value: string | null): void {
    try {
      const s = kind === 'session' ? sessionStorage : localStorage;
      if (value === null) s.removeItem(key);
      else s.setItem(key, value);
    } catch {
      /* sin almacenamiento: no se podrá recuperar el jugador al recargar */
    }
  },
};
const playerKey = (code: string) => `raster.player.${code}`;

// ─── Estado ─────────────────────────────────────────────────────────────────
let roomCode = (new URLSearchParams(location.search).get('sala') ?? '').toUpperCase().trim();
let joined = false;
/** Reintentos al volver la conexión: la pantalla puede tardar en recrear la sala. */
let rejoinTries = 0;
const held = new Set<Action>();

const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  import.meta.env.DEV ? `${location.protocol}//${location.hostname}:${SERVER_PORT}` : location.origin,
  { transports: ['websocket'] },
);
// Para las pruebas: el socket, como en la pantalla.
(window as unknown as { __rasterSocket: () => typeof socket }).__rasterSocket = () => socket;

// ─── Entrar ─────────────────────────────────────────────────────────────────
codeField.hidden = roomCode.length > 0;
codeInput.value = roomCode;
nameInput.value = store.get('local', 'raster.name') ?? '';

$('random-name').addEventListener('click', () => {
  nameInput.value = randomName();
  markTable();
});

// Mesas 1 a 12: un toque y el nombre queda "Mesa N" (Etapa 2: nombres de mesa). Solo en el Modo
// Fiesta: el QR del catálogo (jugar en casa) trae "casa=1" y ahí se pide solo el nombre.
const atHome = new URLSearchParams(location.search).has('casa');
const tables = $('tables');
if (atHome) {
  tables.closest<HTMLElement>('.tables')!.hidden = true;
  nameInput.placeholder = 'Tu nombre';
}
for (let n = 1; n <= 12; n++) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'table arcade';
  b.textContent = String(n);
  b.setAttribute('aria-label', `Mesa ${n}`);
  b.addEventListener('click', () => {
    nameInput.value = `Mesa ${n}`;
    markTable();
  });
  tables.append(b);
}
function markTable(): void {
  for (const b of tables.querySelectorAll('button')) {
    b.setAttribute('aria-pressed', String(nameInput.value === b.getAttribute('aria-label')));
  }
}
nameInput.addEventListener('input', markTable);
markTable();

viewJoin.addEventListener('submit', (e) => {
  e.preventDefault();
  void goLandscape(); // tiene que ser dentro del toque: el navegador lo exige
  if (!codeField.hidden) roomCode = codeInput.value.toUpperCase().replace(/\s+/g, '');
  if (!roomCode) {
    joinMessage.textContent = 'Escribe el código que aparece en la pared.';
    return;
  }
  if (!nameInput.value.trim()) nameInput.value = randomName();
  join(nameInput.value);
});

function join(name: string): void {
  // Id de esta pestaña (recarga) o, si no hay, el último de este celular (volvió a escanear).
  const sessionId = store.get('session', playerKey(roomCode));
  const localId = store.get('local', playerKey(roomCode));
  playButton.disabled = true;
  joinMessage.textContent = socket.connected ? '' : 'Conectando…';

  socket.timeout(8000).emit(
    'player:join',
    { roomCode, name, playerId: sessionId ?? localId ?? undefined, sameTab: sessionId !== null, badgeKey: badgeKey() },
    (err, res) => {
      playButton.disabled = false;
      if (err) {
        joinMessage.textContent = 'No hay conexión con RASTER. Revisa que estés en el mismo wifi.';
        return;
      }
      onJoin(res);
    },
  );
}

function onJoin(res: JoinResponse): void {
  if (!res.ok && res.error === 'room-not-found' && rejoinTries > 0 && rejoinTries < 15) {
    rejoinTries++;
    overlayText.textContent = 'Reconectando…';
    overlayAction.hidden = true;
    overlay.hidden = false;
    setTimeout(() => join(nameInput.value || ($('pad-name').textContent ?? '')), 2000);
    return;
  }
  rejoinTries = 0;
  if (!res.ok) {
    joined = false;
    showJoin(
      res.error === 'room-full'
        ? 'La sala está llena. Espera a que alguien salga.'
        : 'No encontramos esa sala. Revisa el código en la pared.',
    );
    if (res.error === 'room-not-found') codeField.hidden = false;
    return;
  }
  joined = true;
  debug.playerId = res.playerId;
  store.set('session', playerKey(roomCode), res.playerId);
  store.set('local', playerKey(roomCode), res.playerId);
  store.set('local', 'raster.name', res.name);
  showPad(res.name, res.look);
  // ORUGA: cómo se ve su tanque (lo que eligió la última vez en este celular).
  socket.emit('player:tank', savedTank());
  // Su tarjeta (D-067): la pared la muestra al entrar.
  socket.emit('player:card', savedCard());
}

// "Tu tanque" (ORUGA): se abre desde arriba del control mientras espera en la sala.
const tankPanel = new TankPanel(document.body, (style) => socket.emit('player:tank', style));
/** El color de su mesa, ya resuelto (antes de entrar, blanco). */
function teamColor(): string {
  const team = getComputedStyle(document.documentElement).getPropertyValue('--team').trim();
  const resolved = team.startsWith('var(') ? getComputedStyle(document.documentElement).getPropertyValue(team.slice(4, -1)).trim() : team;
  return resolved || '#F2F2F2';
}
$('tank-open').addEventListener('click', () => tankPanel.open(teamColor()));

// "Mi tarjeta" (D-067): se arma antes de entrar o en la sala. Fuera de una sala solo se guarda.
const cardPanel = new CardPanel(document.body, (card) => {
  if (joined) socket.emit('player:card', card);
});
$('card-open').addEventListener('click', () => cardPanel.open(teamColor(), $('pad-name').textContent ?? ''));
$('card-open-join').addEventListener('click', () => cardPanel.open('#F2F2F2', ($('name') as HTMLInputElement).value.trim()));

/**
 * Control horizontal (DISENO.md): pantalla completa + giro a horizontal.
 * Funciona en Android (Chrome). iPhone no deja forzarlo: ahí aparece el aviso "Gira el celular".
 */
async function goLandscape(): Promise<void> {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch {
    /* el navegador no deja: seguimos sin pantalla completa */
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    await orientation.lock?.('landscape');
  } catch {
    /* no se puede bloquear el giro: queda el aviso */
  }
}

const PORTRAIT_OK = 'raster.portraitOk';
if (store.get('session', PORTRAIT_OK)) document.body.classList.add('portrait-ok');
$('portrait-ok').addEventListener('click', () => {
  document.body.classList.add('portrait-ok');
  store.set('session', PORTRAIT_OK, '1');
});

function showJoin(message = ''): void {
  document.body.classList.remove('playing');
  releaseAll();
  overlay.hidden = true;
  viewPad.hidden = true;
  viewJoin.hidden = false;
  joinMessage.textContent = message;
}

// ─── Control ────────────────────────────────────────────────────────────────
const SHAPE_SVG: Record<Shape, string> = {
  circle: '<circle r="10"/>',
  square: '<rect x="-9" y="-9" width="18" height="18"/>',
  triangle: '<path d="M0-11 10.5 7.5h-21z"/>',
  diamond: '<path d="M0-11.5 11.5 0 0 11.5-11.5 0z"/>',
};

function showPad(name: string, look: Look): void {
  document.documentElement.style.setProperty('--team', `var(${TEAM_COLOR_VAR[look.color]})`);
  $('pad-name').textContent = name;
  $('pad-shape').innerHTML = SHAPE_SVG[look.shape];
  $('pad-look').textContent = `Eres el ${SHAPE_NAME[look.shape]} ${TEAM_COLOR_NAME[look.color].toLowerCase()}`;
  viewJoin.hidden = true;
  viewPad.hidden = false;
  overlay.hidden = true;
  document.body.classList.add('playing');
}

// ─── Estado en partida (lo decide el servidor) ──────────────────────────────
let buttons: Action[] = ['up', 'down', 'left', 'right'];
const STATE_TEXT: Record<PlayerStatus['state'], string> = {
  lobby: '',
  waiting: 'Espera la próxima partida',
  alive: '¡A jugar!',
  out: 'Fuera — espera la próxima ronda',
};

socket.on('player:status', (raw) => {
  // En casa (modo consola), fuera de partida o en pausa, el celular también mueve los menús de la
  // pantalla: cruz completa, A para elegir y B para volver.
  const menu = atHome && (raw.state === 'lobby' || raw.paused);
  const status: PlayerStatus = menu
    ? { ...raw, buttons: [...new Set<Action>([...raw.buttons, 'up', 'down', 'left', 'right', 'a', 'b'])], labels: { ...raw.labels, a: 'Elegir', b: 'Volver' } }
    : raw;
  buttons = status.buttons;
  // Solo los botones que pide el juego, con su nombre si lo trae (juegos invitados).
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-action]')) {
    const action = b.dataset.action as Action;
    b.hidden = !buttons.includes(action);
    const label = status.labels?.[action];
    let span = b.querySelector<HTMLElement>('.dir-label');
    if (label) {
      if (!span) {
        span = document.createElement('span');
        span.className = 'dir-label';
        b.append(span);
      }
      span.textContent = label;
      b.setAttribute('aria-label', label);
    } else if (span && action !== 'a' && action !== 'b') {
      span.remove();
    }
  }
  showGestures(status);
  const two = !buttons.includes('up');
  viewPad.classList.toggle('is-two', two);
  // Fuera o esperando, los botones se apagan; salvo el del fantasma (Estela, modo fantasmas: Soltar orbe).
  const ghost = status.state === 'out' && buttons.length === 1 && buttons[0] === 'a';
  viewPad.classList.toggle('is-idle', (status.state === 'waiting' || status.state === 'out') && !ghost);
  viewPad.classList.toggle('has-note', !!status.note);
  // Prioridad: pausa > nota del torneo > estado.
  $('pad-state').textContent = status.paused
    ? menu ? 'En pausa: elige con las flechas y A' : 'En pausa'
    : (status.note ?? (menu ? 'Elige en la pantalla con las flechas y A' : STATE_TEXT[status.state]));
  $('tank-open').hidden = status.state !== 'lobby';
  $('card-open').hidden = status.state !== 'lobby';
  if (status.state !== 'lobby') {
    tankPanel.close();
    cardPanel.close();
  }
  if (status.state !== 'alive' && status.state !== 'lobby' && !ghost) releaseAll();
});

socket.on('player:buzz', (pattern) => {
  navigator.vibrate?.(pattern);
});

// Insignias (D-099): el servidor dice cuáles tiene este celular y avisa cuando gana una.
const badgeToast = document.createElement('p');
badgeToast.className = 'badge-toast';
badgeToast.hidden = true;
badgeToast.setAttribute('role', 'status');
badgeToast.dataset.testid = 'badge-toast';
document.body.append(badgeToast);
let badgeToastTimer = 0;
socket.on('player:badges', (b) => {
  addOwned(Array.isArray(b?.owned) ? b.owned : []);
  cardPanel.refresh();
  const won = BADGES.find((x) => x.id === b?.earned);
  if (!won) return;
  badgeToast.textContent = `Insignia nueva: ${won.label}. Ponla a la vista en "Mi tarjeta".`;
  badgeToast.hidden = false;
  navigator.vibrate?.([40, 60, 40]);
  clearTimeout(badgeToastTimer);
  badgeToastTimer = window.setTimeout(() => (badgeToast.hidden = true), 6000);
});

function send(action: Action, pressed: boolean): void {
  if (pressed && !buttons.includes(action)) return; // ese botón no existe en este juego
  if (pressed === held.has(action)) return; // ya estaba así
  if (pressed) held.add(action);
  else held.delete(action);
  document.querySelector(`[data-action="${action}"]`)?.classList.toggle('is-pressed', pressed);
  if (!joined || !socket.connected) return;
  debug.inputs.push({ action, pressed, at: Date.now() });
  if (debug.inputs.length > 500) debug.inputs.splice(0, 250);
  socket.emit('player:input', { action, pressed });
  if (pressed) navigator.vibrate?.(12);
}

function releaseAll(): void {
  for (const action of [...held]) send(action, false);
  held.clear();
  document.querySelectorAll('.is-pressed').forEach((el) => el.classList.remove('is-pressed'));
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-action]')) {
  const action = button.dataset.action as Action;
  button.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    send(action, true);
  });
  const release = () => send(action, false);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
}

// ─── Gestos (juegos invitados que lo piden) ─────────────────────────────────
// Tocar o mantener = A (el juego decide: en PULSO, mantener salta más alto).
// Deslizar → / ← = derecha / izquierda (un toque). Deslizar ↓ = abajo mientras el dedo siga.
// Las flechas chicas de la derecha son para moverse en los menús del juego.
const gesture = $('gesture');
const gestureArea = $('gesture-area');
const gestureBack = $('gesture-back');
let gestureWanted = false;
const preferButtons = () => store.get('local', 'raster.botones') === '1';

function showGestures(status: PlayerStatus): void {
  gestureWanted = !!status.gestures;
  const on = gestureWanted && !preferButtons();
  viewPad.classList.toggle('is-gesture', on);
  gesture.hidden = !on;
  gestureBack.hidden = !gestureWanted || on;
  if (!on) return;
  const l = status.labels ?? {};
  const rows: [string, string | undefined][] = [
    ['Toca o mantén', l.a],
    ['Desliza →', buttons.includes('right') ? l.right : undefined],
    ['Desliza ←', buttons.includes('left') ? l.left : undefined],
    ['Desliza ↓', buttons.includes('down') ? l.down : undefined],
  ];
  $('gesture-help').replaceChildren(
    ...rows
      .filter(([, label]) => label)
      .map(([how, label]) => {
        const li = document.createElement('li');
        const b = document.createElement('b');
        b.textContent = how;
        li.append(b, document.createTextNode(` ${label}`));
        return li;
      }),
  );
}

$('gesture-switch').addEventListener('click', () => {
  store.set('local', 'raster.botones', '1');
  releaseAll();
  viewPad.classList.remove('is-gesture');
  gesture.hidden = true;
  gestureBack.hidden = false;
});
gestureBack.addEventListener('click', () => {
  store.set('local', 'raster.botones', '0');
  viewPad.classList.add('is-gesture');
  gesture.hidden = false;
  gestureBack.hidden = true;
});

/** Dirección de un deslizamiento rápido, o null si todavía no lo es. */
// Reconocer deslizamientos: ver gestures.ts (sin límite de tiempo; mantener y deslizar funciona).
const touches = new Map<number, Track>();
const dot = $('gesture-dot');
gestureArea.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  gestureArea.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, startTrack(e.clientX, e.clientY, performance.now()));
  const r = gestureArea.getBoundingClientRect();
  dot.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
  gestureArea.classList.add('is-pressed');
  send('a', true);
});
/** Revisa si el dedo ya hizo un deslizamiento y lo manda. */
function checkSwipe(e: PointerEvent, lifting: boolean): void {
  const tr = touches.get(e.pointerId);
  if (!tr || tr.done) return;
  const dir = moveTrack(tr, e.clientX, e.clientY, performance.now(), swipeMin(window.innerWidth, window.innerHeight));
  if (!dir || dir === 'up' || !buttons.includes(dir)) return;
  gestureArea.dataset.swipe = dir;
  // El toque ya mandó A (para que saltar no tenga demora). Al deslizar se suelta A, así el
  // deslizamiento no se vuelve un salto completo (queda en un saltito o en nada, según el juego).
  if (touches.size === 1) send('a', false);
  if (dir === 'down' && !lifting) {
    send('down', true);
    return;
  }
  send(dir, true);
  setTimeout(() => send(dir, false), 90);
}
gestureArea.addEventListener('pointermove', (e) => checkSwipe(e, false));
const endTouch = (e: PointerEvent) => {
  if (e.type === 'pointerup') checkSwipe(e, true);
  touches.delete(e.pointerId);
  if (touches.size) return;
  send('a', false);
  send('down', false);
  gestureArea.classList.remove('is-pressed');
  delete gestureArea.dataset.swipe;
};
gestureArea.addEventListener('pointerup', endTouch);
gestureArea.addEventListener('pointercancel', endTouch);
gestureArea.addEventListener('lostpointercapture', endTouch);
for (const nav of document.querySelectorAll<HTMLButtonElement>('[data-nav]')) {
  const action = nav.dataset.nav as Action;
  nav.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    send(action, true);
  });
  const up = () => send(action, false);
  nav.addEventListener('pointerup', up);
  nav.addEventListener('pointercancel', up);
  nav.addEventListener('pointerleave', up);
}

// Teclado (para probar en el computador): flechas o WASD.
const KEYS: Record<string, Action> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
  Space: 'a', Enter: 'a',
};
window.addEventListener('keydown', (e) => {
  const action = KEYS[e.code];
  if (!action || viewPad.hidden) return;
  e.preventDefault();
  send(action, true);
});
window.addEventListener('keyup', (e) => {
  const action = KEYS[e.code];
  if (action) send(action, false);
});

// Si el celular se bloquea o se cambia de app, nadie se queda moviéndose.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) releaseAll();
});
window.addEventListener('blur', releaseAll);
window.addEventListener('pagehide', releaseAll);
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ─── Conexión ───────────────────────────────────────────────────────────────
socket.on('connect', () => {
  if (joined) {
    // Volvió la conexión: recuperar el mismo jugador (reintenta si la sala aún no vuelve).
    rejoinTries = 1;
    join(nameInput.value || ($('pad-name').textContent ?? ''));
  } else if (roomCode && store.get('session', playerKey(roomCode))) {
    // Recarga de la página: entrar directo, sin pasar por el formulario.
    join(store.get('local', 'raster.name') ?? '');
  } else if (joinMessage.textContent === 'Conectando…') {
    joinMessage.textContent = '';
  }
});

socket.on('disconnect', () => {
  releaseAll();
  if (joined) {
    overlayText.textContent = 'Reconectando…';
    overlayAction.hidden = true;
    overlay.hidden = false;
  }
});

socket.on('player:replaced', () => {
  joined = false;
  releaseAll();
  overlayText.textContent = 'Tu jugador se abrió en otra pestaña o en otro celular.';
  overlayAction.hidden = false;
  overlay.hidden = false;
});

overlayAction.addEventListener('click', () => {
  overlay.hidden = true;
  void goLandscape();
  join(nameInput.value || ($('pad-name').textContent ?? ''));
});

socket.on('player:kicked', () => {
  joined = false;
  store.set('session', playerKey(roomCode), null);
  store.set('local', playerKey(roomCode), null);
  showJoin('El operador te sacó de la sala. Puedes volver a entrar.');
});

socket.on('room:closed', () => {
  joined = false;
  store.set('session', playerKey(roomCode), null);
  store.set('local', playerKey(roomCode), null);
  codeField.hidden = false;
  codeInput.value = '';
  showJoin('La sala se cerró. Escribe el código nuevo de la pared.');
});

// Ping cada 2 segundos (PRUEBAS.md: "el control muestra el ping").
setInterval(() => {
  if (!socket.connected || !joined) return;
  const t0 = performance.now();
  socket.emit('ping', () => {
    const ms = Math.round(performance.now() - t0);
    debug.pingMs = ms;
    pingLabel.textContent = `${ms} ms`;
  });
}, 2000);
