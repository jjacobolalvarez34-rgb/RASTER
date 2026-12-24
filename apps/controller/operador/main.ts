// Panel del operador (Etapa 2): iniciar, pausar, volver a la sala y sacar jugadores desde tu celular.

import './style.css';
import { io, type Socket } from 'socket.io-client';
import {
  OBJECT_ROLE_NAME,
  OBJECT_ROLES,
  SERVER_PORT,
  TEAM_COLOR_VAR,
  type ClientToServerEvents,
  type CalibrationState,
  type EstelaMode,
  type Look,
  type NormQuad,
  type ObjectRole,
  type OperatorRoom,
  type OperatorState,
  type ServerToClientEvents,
  type Shape,
  type StoreList,
  type StoreProgress,
  type UpdateState,
  type VisualState,
  VISUAL_SCENE_NAME,
  VISUAL_SCENES,
} from '@raster/shared';
import { glitchLogoUrl, playIntro } from '@raster/brand';
import iconUrl from '../../../docs/marca/raster-icono-app.svg?url';
import { setupStudio } from './studio.ts';
import { setupScan } from './scan.ts';
import { setupVenue } from './venue.ts';
import { setupMapear } from './mapear.ts';
import { setupMusic } from './music.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const KEY_STORE = 'raster.operatorKey';

$<HTMLLinkElement>('favicon').href = iconUrl;
$<HTMLImageElement>('logo').src = glitchLogoUrl();
$<HTMLImageElement>('top-logo').src = glitchLogoUrl();
void playIntro(); // al entrar, siempre (D-013)
document.documentElement.classList.remove('booting'); // el intro ya tapa la página

// ─── Clave ──────────────────────────────────────────────────────────────────
function storedKey(): string {
  try {
    return localStorage.getItem(KEY_STORE) ?? '';
  } catch {
    return '';
  }
}
function storeKey(key: string | null): void {
  try {
    if (key) localStorage.setItem(KEY_STORE, key);
    else localStorage.removeItem(KEY_STORE);
  } catch {
    /* sin almacenamiento: habrá que escribir la clave cada vez */
  }
}

// La clave del QR se guarda y se quita de la barra de direcciones (para no compartirla sin querer).
const params = new URLSearchParams(location.search);
let key = (params.get('key') ?? storedKey()).toUpperCase();
if (params.has('key')) {
  // Se guarda ya (no recién al entrar): si la página se recarga antes de conectar, no se pierde.
  // Si resulta que no es la clave, el login la borra.
  storeKey(key);
  history.replaceState(null, '', location.pathname);
}

const SERVER = import.meta.env.DEV ? `${location.protocol}//${location.hostname}:${SERVER_PORT}` : location.origin;
const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(SERVER, { transports: ['websocket'] });
// Para las pruebas: el socket, como en la pantalla y el control.
(window as unknown as { __rasterSocket: () => typeof socket }).__rasterSocket = () => socket;
/** RASTER Estudio (Etapa 8): subir una imagen y proyectarla. */
const studioPanel = setupStudio({ socket, server: SERVER, key: () => key });
const scanPanel = setupScan(socket);
const venuePanel = setupVenue(socket, (t, x, ok, a) => confirmSheet(t, x, ok, a));
setupMusic(socket, $);
/** Mapear (D-053): capas, recortes y la pared desde el celular. */
const mapPanel = setupMapear(socket, (title, text, ok, action) => confirmSheet(title, text, ok, action));

function showGate(message = ''): void {
  $('view-panel').hidden = true;
  $('view-key').hidden = false;
  $('key-message').textContent = message;
  $<HTMLInputElement>('key').value = key;
}

function login(): void {
  if (!key) return showGate();
  socket.emit('operator:hello', { key }, (res) => {
    if (!res.ok) {
      storeKey(null);
      showGate('Esa clave no es, o la cambiaron. En el computador de RASTER: tecla O.');
      return;
    }
    storeKey(key);
    $('view-key').hidden = true;
    $('view-panel').hidden = false;
    venuePanel.refresh();
  });
}

$<HTMLFormElement>('view-key').addEventListener('submit', (e) => {
  e.preventDefault();
  key = $<HTMLInputElement>('key').value.toUpperCase().replace(/\s+/g, '');
  if (!key) return showGate('Escribe la clave.');
  if (!socket.connected) return showGate('Sin conexión con RASTER. ¿Estás en el mismo wifi?');
  login();
});

const conn = $('conn');
socket.on('connect', () => {
  conn.classList.add('is-on');
  conn.lastElementChild!.textContent = 'En línea';
  login();
});
socket.on('disconnect', (reason) => {
  conn.classList.remove('is-on');
  conn.lastElementChild!.textContent = 'Sin conexión';
  // El servidor lo cerró (cambiaron la clave en otro panel): volver a entrar, que pide la nueva.
  if (reason === 'io server disconnect') socket.connect();
});
if (!key) showGate();

// ─── Estado ─────────────────────────────────────────────────────────────────
let rooms: OperatorRoom[] = [];
let nightRows: OperatorState['night'] = [];
let guestsAvailable: OperatorState['guests'] = [];
let selected = '';
const current = () => rooms.find((r) => r.code === selected);

socket.on('operator:state', (state: OperatorState) => {
  // Primero las salas con pantalla abierta, y entre ellas la más nueva.
  rooms = [...state.rooms].reverse().sort((a, b) => Number(b.hasScreen) - Number(a.hasScreen));
  if (!current()) selected = rooms[0]?.code ?? '';
  nightRows = state.night;
  guestsAvailable = state.guests;
  renderStartup(state.startup);
  renderKnocks(state.knocks ?? []);
  renderNight();
  render();
});

// ─── Pantallas de otra red que piden entrar (D-085) ─────────────────────────
function renderKnocks(list: OperatorState['knocks']): void {
  $('knocks').hidden = list.length === 0;
  const ul = $('knock-list');
  ul.replaceChildren(
    ...list.map((k) => {
      const li = document.createElement('li');
      li.className = 'knock-row';
      const who = document.createElement('span');
      who.textContent = `${k.from || 'otra red'} → sala ${k.room}`;
      const yes = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-ghost', textContent: 'Dejarla' });
      yes.dataset.testid = 'op-knock-yes';
      const no = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-ghost', textContent: 'No' });
      yes.addEventListener('click', () => socket.emit('screen:knockAnswer', { id: k.id, ok: true }));
      no.addEventListener('click', () => socket.emit('screen:knockAnswer', { id: k.id, ok: false }));
      li.append(who, yes, no);
      return li;
    }),
  );
}

// ─── Arranque del computador (D-081) ────────────────────────────────────────
let startupNow: OperatorState['startup'] = null;
function renderStartup(s: OperatorState['startup']): void {
  startupNow = s;
  $('startup-block').hidden = !s;
  if (!s) return;
  $('startup-login').setAttribute('aria-pressed', String(s.atLogin));
  $('startup-fiesta').setAttribute('aria-pressed', String(s.fiesta));
}
$('startup-login').addEventListener('click', () => {
  if (startupNow) socket.emit('operator:startup', { atLogin: !startupNow.atLogin });
});
$('startup-fiesta').addEventListener('click', () => {
  if (startupNow) socket.emit('operator:startup', { fiesta: !startupNow.fiesta });
});

// ─── Versión nueva (D-119) ──────────────────────────────────────────────────
let updateNow: UpdateState | null = null;
socket.on('update:state', (s) => {
  updateNow = s;
  $('update-block').hidden = s.phase === 'nada';
  const go = $('update-go') as HTMLButtonElement;
  go.disabled = s.phase === 'bajando';
  go.textContent = s.phase === 'bajando' ? `Bajando: ${s.pct} %` : s.phase === 'lista' ? (s.how === 'guarda' ? 'Guardar en Descargas' : 'Instalar ahora') : `Bajar RASTER ${s.version}`;
  $('update-help').textContent =
    s.phase === 'error'
      ? (s.error ?? 'No se pudo bajar.')
      : s.phase === 'lista'
        ? s.how === 'guarda'
          ? 'Queda en la carpeta Descargas del computador de la pared: cierra RASTER, descomprímela y ábrela.'
          : 'RASTER se cierra y se abre el instalador en el aparato de la pared. Hazlo cuando nadie esté jugando.'
        : `Tienes la ${s.current}. Pesa ${s.mb} MB y se baja sin interrumpir el juego.`;
});
$('update-go').addEventListener('click', () => {
  if (updateNow?.phase !== 'lista') return void socket.emit('update:download');
  if (updateNow.how === 'guarda') return void socket.emit('update:install');
  confirmSheet('¿Instalar la versión nueva?', 'RASTER se cierra en la pared. Si hay una partida, se corta.', 'Instalar', () => socket.emit('update:install'));
});

$('new-key').addEventListener('click', () =>
  confirmSheet(
    '¿Cambiar la clave del panel?',
    'La clave de ahora deja de servir y los demás paneles abiertos se cierran. Este celular queda con la nueva.',
    'Cambiar',
    () =>
      socket.emit('operator:newKey', (res) => {
        if (!res.ok) {
          $('key-help').textContent = 'No se pudo cambiar: esta clave está fija en el computador (RASTER_OPERATOR_KEY).';
          return;
        }
        key = res.key;
        storeKey(key);
        $('key-help').innerHTML = '';
        $('key-help').append('Clave nueva: ', Object.assign(document.createElement('b'), { textContent: key }), '. Este celular ya la tiene guardada; anótala para otro celular.');
      }),
  ),
);

const roomSelect = $<HTMLSelectElement>('room-select');
roomSelect.addEventListener('change', () => {
  selected = roomSelect.value;
  render();
});

const color = (look: Look) => `var(${TEAM_COLOR_VAR[look.color]})`;
const SHAPE_SVG: Record<Shape, string> = {
  circle: '<circle r="10"/>',
  square: '<rect x="-9" y="-9" width="18" height="18"/>',
  triangle: '<path d="M0-11 10.5 7.5h-21z"/>',
  diamond: '<path d="M0-11.5 11.5 0 0 11.5-11.5 0z"/>',
};
function shapeIcon(look: Look): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-12 -12 24 24');
  svg.setAttribute('class', 'shape');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.fill = color(look);
  svg.innerHTML = SHAPE_SVG[look.shape];
  return svg;
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (className) e.className = className;
  return e;
}

let playersKey = '';
function render(): void {
  const room = current();
  $('no-screen').hidden = !!room?.hasScreen;
  roomSelect.hidden = rooms.length < 2;
  roomSelect.replaceChildren(...rooms.map((r) => new Option(r.code, r.code, false, r.code === selected)));
  $('room-code').textContent = room?.code ?? '····';
  $('room-code').hidden = rooms.length >= 2;
  if (!room) return;

  const connected = room.players.filter((p) => p.connected).length;
  const name = (id: string | null) => room.players.find((p) => p.id === id)?.name ?? '—';
  const game = room.game;
  const tz = room.trazo ?? null;
  const oruga = room.mode === 'oruga';
  const inMatch = (!!game && game.phase !== 'matchOver') || (!!tz && tz.phase !== 'won' && tz.phase !== 'lost') || oruga;

  // Ahora
  const now = $('now');
  now.classList.toggle('is-lobby', !game);
  now.classList.toggle('is-paused', room.paused);
  let eyebrow = 'Ahora';
  let title = 'Sala de espera';
  let sub = connected === 1 ? '1 jugador conectado' : `${connected} jugadores conectados`;
  if (room.mode === 'invitado' && room.guest) {
    eyebrow = 'Juego invitado';
    title = room.guest;
    sub = 'Los celulares controlan el juego en la pared';
  } else if (oruga) {
    // ORUGA (D-072): por ahora solo el estado; el marcador del panel viene en un paso siguiente.
    eyebrow = 'TANKS TANKS';
    [title, sub] = room.paused ? ['En pausa', 'La pantalla muestra "Pausa"'] : ['Jugando', 'Tanques: gana el primero en ganar 3 rondas'];
  } else if (tz) {
    eyebrow = 'STICKBRAWL';
    const alive = tz.heroes.filter((h) => h.alive || h.lives > 0).length;
    const pts = tz.heroes.reduce((a, h) => a + h.score, 0);
    const winner = tz.heroes.find((h) => h.id === tz.vs?.winner);
    if (tz.mode === 'vs') eyebrow = 'STICKBRAWL · todos contra todos';
    if (room.paused) [title, sub] = ['En pausa', tz.mode === 'vs' ? `Ronda ${tz.wave}` : `Oleada ${tz.wave} de ${tz.waves}`];
    else if (tz.phase === 'intro') [title, sub] = ['Presentación', 'Empieza en unos segundos'];
    else if (tz.mode === 'vs' && tz.phase === 'won') [title, sub] = [`Ganó ${winner?.name ?? ''}`, `Primero en ganar ${tz.vs?.target ?? 3} rondas`];
    else if (tz.mode === 'vs') [title, sub] = [`Ronda ${tz.wave}`, `${alive} en pie`];
    else if (tz.phase === 'won') [title, sub] = ['¡Ganaron!', `${pts} puntos entre todos`];
    else if (tz.phase === 'lost') [title, sub] = ['Cayeron', `Llegaron a la oleada ${tz.wave}`];
    else [title, sub] = [`Oleada ${tz.wave} de ${tz.waves}`, `${alive} en pie · ${pts} puntos`];
  } else if (game) {
    eyebrow = 'SLATER.IO';
    const round = `Ronda ${game.round} de ${game.rounds}`;
    if (room.paused) [title, sub] = ['En pausa', `${round} · la pantalla muestra "Pausa"`];
    else if (game.phase === 'countdown') [title, sub] = ['Cuenta regresiva', round];
    else if (game.phase === 'playing') [title, sub] = ['Jugando', round];
    else if (game.phase === 'roundOver') [title, sub] = ['Fin de ronda', round];
    else [title, sub] = [`¡Ganó ${name(game.matchWinner)}!`, 'Partida terminada'];
  }
  $('now-eyebrow').textContent = eyebrow;
  $('now-title').textContent = title;
  $('now-sub').textContent = sub;
  const rounds = $('rounds');
  rounds.replaceChildren(
    ...(game
      ? Array.from({ length: game.rounds }, (_, i) => {
          const seg = el('i');
          if (i + 1 < game.round || game.phase === 'matchOver') seg.className = 'is-done';
          else if (i + 1 === game.round) seg.className = 'is-now';
          return seg;
        })
      : []),
  );

  // Acciones (con torneo, el botón principal juega la próxima llave)
  const play = $<HTMLButtonElement>('act-play');
  const t = room.tournament;
  const nextM = t?.next ? t.rounds.flatMap((r) => r.matches).find((m) => m.id === t.next) : undefined;
  const tName = (id: string | null) => (id && t?.players[id]?.name) || '—';
  const missing = nextM ? [nextM.a, nextM.b].filter((id) => !room.players.find((p) => p.id === id)?.connected) : [];
  play.hidden = inMatch || (!!t && !nextM);
  play.textContent = t && nextM
    ? `Jugar llave: ${tName(nextM.a)} vs ${tName(nextM.b)}`
    : game?.phase === 'matchOver' ? 'Jugar otra vez' : 'Jugar SLATER.IO';
  play.disabled = t ? missing.length > 0 || !room.hasScreen : connected < 2 || !room.hasScreen;
  $('play-help').hidden = play.hidden || !play.disabled || (!!t && missing.length > 0);
  $('play-help').textContent = !room.hasScreen
    ? 'Primero abre la pantalla en el computador.'
    : 'Hacen falta al menos 2 jugadores conectados.';
  renderTournament(room, missing);
  const pause = $<HTMLButtonElement>('act-pause');
  pause.hidden = !inMatch;
  pause.textContent = room.paused ? 'Seguir' : 'Pausar';
  pause.classList.toggle('is-resume', room.paused);
  $('act-lobby').hidden = !game && !tz && !oruga && room.mode !== 'invitado';
  // Modo de Estela (lo guarda el servidor por sala).
  $('estela-modes').hidden = inMatch || !!t;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#estela-modes [data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === room.estelaMode));
  $('mode-help').hidden = inMatch || !!t;
  $('mode-help').textContent = MODE_HELP[room.estelaMode];
  const trazoBtn = $<HTMLButtonElement>('act-trazo');
  trazoBtn.hidden = inMatch || !!t;
  trazoBtn.disabled = connected < 1 || !room.hasScreen;
  // Modo de TRAZO: todos contra todos necesita al menos dos (con uno, juega juntos contra las sombras).
  const trazoMode = room.trazoMode ?? 'coop';
  $('trazo-modes').hidden = inMatch || !!t;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#trazo-modes [data-trazo]')) b.setAttribute('aria-pressed', String(b.dataset.trazo === trazoMode));
  $('trazo-help').hidden = inMatch || !!t;
  $('trazo-help').textContent =
    trazoMode === 'vs'
      ? connected < 2
        ? 'Todos contra todos necesita al menos 2: con uno, juega contra las sombras.'
        : 'Por rondas: gana el primero en ganar 3. Las armas caen del cielo.'
      : '10 oleadas de sombras, juntos, por tres lugares.';
  const orugaBtn = $<HTMLButtonElement>('act-oruga');
  orugaBtn.hidden = inMatch || !!t;
  orugaBtn.disabled = connected < 1 || !room.hasScreen;
  const orugaMode = room.orugaMode ?? 'vs';
  $('oruga-modes').hidden = inMatch || !!t;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#oruga-modes [data-oruga]')) b.setAttribute('aria-pressed', String(b.dataset.oruga === orugaMode));
  $('oruga-help').hidden = inMatch || !!t;
  $('oruga-help').textContent =
    orugaMode === 'equipos'
      ? 'Ustedes contra bots que completan los 4 tanques. Entre compañeros no se dañan.'
      : connected < 2
        ? 'Con una persona, juega contra dos bots. Gana el primero en ganar 3 rondas.'
        : 'Cada tanque por su cuenta. Gana el primero en ganar 3 rondas.';
  renderGuests(room);

  // Marcador
  $('scores-block').hidden = !game;
  if (game) {
    const needed = Math.floor(game.rounds / 2) + 1;
    $('scores').replaceChildren(
      ...game.scores.map((s) => {
        const p = room.players.find((x) => x.id === s.id) ?? game.bots?.find((x) => x.id === s.id);
        const li = el('li');
        li.style.color = p ? color(p.look) : 'var(--raster-gray)';
        const pips = el('span', '', 'pips');
        pips.setAttribute('aria-label', `${s.wins} rondas ganadas`);
        for (let i = 0; i < needed; i++) pips.append(el('i', '', i < s.wins ? 'is-on' : ''));
        const n = el('span', p?.name ?? '—', 'player-name');
        n.style.color = 'var(--raster-white)';
        const pts = el('span', String(s.score), 'pts');
        pts.append(el('small', ' pts'));
        li.append(p ? shapeIcon(p.look) : el('span'), n, pips, pts);
        return li;
      }),
    );
  }

  // Jugadores
  $('player-count').textContent = room.players.length ? `· ${connected}/${room.players.length}` : '';
  $('players-empty').hidden = room.players.length > 0;
  // Solo se rehace si cambió algo: si no, el botón "Sacar" se reemplaza en cada estado del
  // servidor (varias veces por segundo en una partida) y cuesta tocarlo.
  const pk = JSON.stringify([room.code, room.players.map((p) => [p.id, p.name, p.connected, p.look])]);
  if (pk === playersKey) return;
  playersKey = pk;
  $('players').replaceChildren(
    ...room.players.map((p) => {
      const li = el('li', '', `player${p.connected ? '' : ' is-off'}`);
      const info = el('span', p.name, 'player-name');
      info.append(el('span', p.connected ? 'Conectado' : 'Sin señal', 'player-state'));
      const kick = el('button', 'Sacar', 'kick');
      kick.type = 'button';
      kick.setAttribute('aria-label', `Sacar a ${p.name}`);
      kick.addEventListener('click', () =>
        confirmSheet(`¿Sacar a ${p.name}?`, 'Su celular vuelve a la entrada. Puede volver a entrar escaneando el QR.', 'Sacar', () =>
          socket.emit('operator:kick', { room: room.code, playerId: p.id }),
        ),
      );
      li.append(shapeIcon(p.look), info, kick);
      return li;
    }),
  );
}

let nightKey = '';
function renderNight(): void {
  const key = JSON.stringify(nightRows);
  if (key === nightKey) return;
  nightKey = key;
  $('night-empty').hidden = nightRows.length > 0;
  $('night-reset').hidden = nightRows.length === 0;
  $('night').replaceChildren(
    ...nightRows.map((r, i) => {
      const li = el('li');
      const n = el('span', `${i + 1}. ${r.name}`, 'player-name');
      n.append(el('span', `${r.matchWins} de ${r.matches} ${r.matches === 1 ? 'partida' : 'partidas'} · ${r.roundWins} ${r.roundWins === 1 ? 'ronda' : 'rondas'}`, 'player-state'));
      const pts = el('span', String(r.points), 'pts');
      pts.append(el('small', ' pts'));
      li.append(shapeIcon(r.look), n, el('span'), pts);
      return li;
    }),
  );
}

$('night-reset').addEventListener('click', () =>
  confirmSheet('¿Reiniciar la tabla de la noche?', 'Se borran los resultados de todas las partidas de esta noche.', 'Reiniciar', () =>
    socket.emit('operator:resetNight'),
  ),
);

const MODE_HELP: Record<EstelaMode, string> = {
  normal: 'Normal: un celular por mesa.',
  fantasmas: 'Fantasmas: las mesas que quedan fuera sueltan orbes en la pared (uno cada 5 s).',
  pareja: 'Pareja: dos celulares por línea, uno gira a la izquierda y el otro a la derecha. Hacen falta 3 o más.',
};

// ─── Acciones ───────────────────────────────────────────────────────────────
for (const b of document.querySelectorAll<HTMLButtonElement>('#estela-modes [data-mode]')) {
  b.addEventListener('click', () => {
    if (selected) socket.emit('operator:estelaMode', { room: selected, mode: b.dataset.mode as EstelaMode });
  });
}

$('act-play').addEventListener('click', () => {
  if (!selected) return;
  if (current()?.tournament) socket.emit('operator:tournament', { room: selected, action: 'play' });
  else socket.emit('operator:start', { room: selected, game: 'estela' });
});

$('act-trazo').addEventListener('click', () => {
  if (selected) socket.emit('operator:start', { room: selected, game: 'trazo' });
});

for (const b of document.querySelectorAll<HTMLButtonElement>('#trazo-modes [data-trazo]')) {
  b.addEventListener('click', () => {
    if (selected) socket.emit('operator:trazoMode', { room: selected, mode: b.dataset.trazo === 'vs' ? 'vs' : 'coop' });
  });
}

for (const b of document.querySelectorAll<HTMLButtonElement>('#oruga-modes [data-oruga]')) {
  b.addEventListener('click', () => {
    if (selected) socket.emit('operator:orugaMode', { room: selected, mode: b.dataset.oruga === 'equipos' ? 'equipos' : 'vs' });
  });
}

$('act-oruga').addEventListener('click', () => {
  if (selected) socket.emit('operator:start', { room: selected, game: 'oruga' });
});

$('tour-create').addEventListener('click', () => {
  const room = current();
  if (!room) return;
  const n = room.players.filter((p) => p.connected).length;
  confirmSheet(`¿Armar torneo con ${n} mesas?`, 'Se sortean las llaves con las mesas conectadas ahora. Quien entre después no juega este torneo.', 'Armar', () =>
    socket.emit('operator:tournament', { room: room.code, action: 'create' }),
  );
});

$('tour-cancel').addEventListener('click', () => {
  const room = current();
  if (!room?.tournament) return;
  const go = () => socket.emit('operator:tournament', { room: room.code, action: 'cancel' });
  if (room.tournament.champion) go();
  else confirmSheet('¿Cancelar el torneo?', 'Se pierde el cuadro de llaves. La tabla de la noche no se borra.', 'Cancelar torneo', go);
});

// Tienda de juegos (D-032) desde el panel: la misma del catálogo de la pantalla.
let storeData: StoreList | null = null;
const storeBusy = new Map<string, StoreProgress>();
const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
function loadStore(refresh = false): void {
  $('store-status').textContent = 'Buscando juegos…';
  socket.timeout(20_000).emit('store:list', { refresh }, (err: unknown, res?: StoreList) => {
    storeData = err || !res ? { games: [], installed: [], error: 'El computador no respondió. Vuelve a intentarlo.' } : res;
    renderStore();
  });
}
function renderStore(): void {
  const data = storeData;
  if (!data) return;
  $('store-open').textContent = 'Actualizar la lista';
  $('store-status').textContent = data.error
    ? `${data.error}. Los juegos que ya bajaste funcionan igual.`
    : data.games.length
      ? 'Elige qué bajar. Al terminar aparece en Juegos invitados.'
      : 'No hay juegos en la tienda por ahora.';
  const rows = new Map<string, { name: string; sub: string; installed: string | null; latest: string | null }>();
  for (const g of data.games) rows.set(g.id, { name: g.name, sub: `${g.author ? g.author + ' · ' : ''}${g.players} · ${kb(g.size)}`, installed: g.installed, latest: g.version });
  for (const g of data.installed) if (!rows.has(g.id)) rows.set(g.id, { name: g.name, sub: 'Bajado', installed: g.version, latest: null });
  $('store-list').replaceChildren(
    ...[...rows].map(([id, r]) => {
      const li = el('li', '', 'player');
      li.dataset.game = id;
      const p = storeBusy.get(id);
      const state = p
        ? p.state === 'error'
          ? `Error: ${p.error ?? 'no se pudo'}`
          : p.state === 'bajando'
            ? `Bajando ${Math.round(p.pct)} %`
            : p.state === 'instalando'
              ? 'Instalando…'
              : r.sub
        : r.installed
          ? `${r.sub} · instalado ${r.installed}`
          : r.sub;
      const info = el('span', r.name, 'player-name');
      info.append(el('span', state, 'player-state'));
      const working = p?.state === 'bajando' || p?.state === 'instalando';
      const update = !!r.installed && !!r.latest && r.latest !== r.installed;
      const actions = el('span', '', 'store-actions');
      if (!r.installed || update) {
        const get = el('button', update ? 'Actualizar' : 'Bajar', 'kick');
        get.type = 'button';
        get.disabled = working || !r.latest;
        get.setAttribute('aria-label', `${update ? 'Actualizar' : 'Bajar'} ${r.name}`);
        get.addEventListener('click', () => {
          storeBusy.set(id, { id, state: 'bajando', pct: 0 });
          renderStore();
          socket.emit('store:install', id);
        });
        actions.append(get);
      }
      if (r.installed) {
        const rm = el('button', 'Quitar', 'kick');
        rm.type = 'button';
        rm.disabled = working;
        rm.setAttribute('aria-label', `Quitar ${r.name}`);
        rm.addEventListener('click', () =>
          confirmSheet(`¿Quitar ${r.name}?`, 'Se borra del computador. Se puede volver a bajar con internet.', 'Quitar', () => socket.emit('store:remove', id)),
        );
        actions.append(rm);
      }
      li.append(el('span'), info, actions);
      return li;
    }),
  );
}
$('store-open').addEventListener('click', () => loadStore(true));
socket.on('store:progress', (p) => {
  if (p.state === 'listo' || p.state === 'quitado') {
    storeBusy.delete(p.id);
    if (storeData) loadStore();
    return;
  }
  storeBusy.set(p.id, p);
  renderStore();
});

let guestKey = '';
function renderGuests(room: OperatorRoom): void {
  const list = guestsAvailable;
  $('guest-block').hidden = list.length === 0;
  const busy = !!room.game && room.game.phase !== 'matchOver';
  const key = JSON.stringify([list.map((g) => g.id), room.code, busy, room.mode, room.hasScreen]);
  if (key === guestKey) return;
  guestKey = key;
  $('guest-list').replaceChildren(
    ...list.map((g) => {
      const li = el('li', '', 'player');
      const info = el('span', g.name, 'player-name');
      info.append(el('span', `${g.author ? g.author + ' · ' : ''}${g.players} ${g.players === 1 ? 'celular' : 'celulares'} · ${g.buttons.map((b) => b.label).join(', ')}`, 'player-state'));
      const play = el('button', room.mode === 'invitado' ? 'En pantalla' : 'Jugar', 'kick');
      play.type = 'button';
      play.disabled = busy || room.mode === 'invitado' || !room.hasScreen;
      play.setAttribute('aria-label', `Jugar ${g.name}`);
      play.addEventListener('click', () => socket.emit('operator:guest', { room: room.code, id: g.id }));
      li.append(el('span'), info, play);
      return li;
    }),
  );
}

let tourKey = '';
function renderTournament(room: OperatorRoom, missing: (string | null)[]): void {
  const t = room.tournament;
  const connected = room.players.filter((p) => p.connected).length;
  $('tour-off').hidden = !!t;
  $('tour-on').hidden = !t;
  const create = $<HTMLButtonElement>('tour-create');
  create.disabled = connected < 3 || !!room.game;
  create.textContent = connected < 3 ? 'Armar torneo (hacen falta 3 mesas)' : `Armar torneo con ${connected} mesas`;
  if (!t) return;
  const key = JSON.stringify([t, missing]);
  if (key === tourKey) return;
  tourKey = key;
  const name = (id: string | null) => (id && t.players[id]?.name) || null;
  const items: HTMLElement[] = [];
  if (t.champion) items.push(el('li', `¡Campeón: ${name(t.champion)}!`, 'tour-champion'));
  for (const round of t.rounds) {
    const li = el('li', '', 'tour-round');
    li.append(el('p', `${round.name} · al mejor de ${round.bestOf}`, 'eyebrow'));
    for (const m of round.matches) {
      const row = el('div', '', 'tour-match');
      row.classList.toggle('is-next', m.id === t.next);
      row.classList.toggle('is-current', m.id === t.current);
      const side = (id: string | null, cls: string) => {
        const span = el('span', name(id) ?? (m.winner ? 'pasa directo' : 'por definir'), cls);
        if (m.winner && id) span.classList.add(m.winner === id ? 'is-win' : 'is-out');
        return span;
      };
      row.append(side(m.a, 'a'), el('span', 'vs', 'vs'), side(m.b, 'b'));
      li.append(row);
    }
    items.push(li);
  }
  $('tour-rounds').replaceChildren(...items);
  $('tour-cancel').textContent = t.champion ? 'Cerrar torneo' : 'Cancelar torneo';

  // Si falta una mesa de la próxima llave: darla por ganada a la otra.
  const nextM = t.rounds.flatMap((r) => r.matches).find((m) => m.id === t.next);
  $('tour-missing').hidden = !nextM || missing.length === 0;
  if (nextM && missing.length) {
    $('tour-missing-text').textContent = `${missing.map(name).join(' y ')} no ${missing.length > 1 ? 'están conectadas' : 'está conectada'}. Espera a que vuelva o da la llave por ganada.`;
    $('tour-walk').replaceChildren(
      ...[nextM.a, nextM.b]
        .filter((id): id is string => !!id && !missing.includes(id))
        .map((id) => {
          const b = el('button', `Gana ${name(id)} (por ausencia)`, 'btn btn-ghost');
          b.type = 'button';
          b.addEventListener('click', () => socket.emit('operator:walkover', { room: room.code, matchId: nextM.id, winner: id }));
          return b;
        }),
    );
  }
}
$('act-pause').addEventListener('click', () => {
  const room = current();
  if (room) socket.emit('operator:pause', { room: room.code, paused: !room.paused });
});
$('act-lobby').addEventListener('click', () => {
  const room = current();
  if (!room) return;
  const go = () => socket.emit('operator:lobby', { room: room.code });
  if (room.game && room.game.phase !== 'matchOver') {
    confirmSheet('¿Terminar la partida?', 'Se pierde el marcador de esta partida y todos vuelven a la sala de espera.', 'Terminar', go);
  } else go();
});

// ─── Confirmación ───────────────────────────────────────────────────────────
// ─── Calibración de la imagen (Etapa 3a) ────────────────────────────────────
let calib: CalibrationState | null = null;
let liveCorners: NormQuad | null = null;
let selectedCorner = 0;
/** Superficie que se mueve: 0 = pared, 1… = caras (Etapa 3b). */
let selectedPlane = 0;
let draggingCorner = -1;
let lastCalibSend = 0;
const DEFAULT_CORNERS: NormQuad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];
const pad = $('calib-pad');
const dots = [0, 1, 2, 3].map((i) => {
  const d = el('button', String(i + 1), 'calib-dot');
  d.type = 'button';
  d.setAttribute('aria-label', `Esquina ${i + 1}`);
  d.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    d.setPointerCapture(e.pointerId);
    selectedCorner = i;
    draggingCorner = i;
    liveCorners = corners().map((p) => ({ ...p })) as NormQuad;
    renderCalib();
  });
  d.addEventListener('pointermove', (e) => {
    if (draggingCorner !== i || !liveCorners) return;
    const r = pad.getBoundingClientRect();
    liveCorners[i] = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    renderCalib();
    sendCorners(false);
  });
  const end = () => {
    if (draggingCorner !== i) return;
    draggingCorner = -1;
    sendCorners(true);
  };
  d.addEventListener('pointerup', end);
  d.addEventListener('pointercancel', end);
  pad.append(d);
  return d;
});

/** Esquinas de una superficie (0 = pared). */
const planeCorners = (plane: number): NormQuad =>
  plane === 0 ? (calib?.corners ?? DEFAULT_CORNERS) : (calib?.faces[plane - 1]?.corners ?? DEFAULT_CORNERS);
const corners = (): NormQuad => liveCorners ?? planeCorners(selectedPlane);

/** Cara nueva en el centro (corrida un poco por cada cara que ya haya). */
function defaultFace(n: number): NormQuad {
  const x0 = 0.35 + 0.04 * n;
  const y0 = 0.3 + 0.04 * n;
  return [
    { x: x0, y: y0 },
    { x: x0 + 0.3, y: y0 },
    { x: x0 + 0.3, y: y0 + 0.4 },
    { x: x0, y: y0 + 0.4 },
  ];
}

function sendCorners(final: boolean): void {
  const now = performance.now();
  if (!liveCorners || (!final && now - lastCalibSend < 60)) return;
  lastCalibSend = now;
  const q = liveCorners.map((p) => ({ ...p })) as NormQuad;
  if (selectedPlane === 0) socket.emit('calibration:set', q);
  else if (calib) socket.emit('calibration:faces', calib.faces.map((f, i) => (i === selectedPlane - 1 ? { name: f.name, corners: q } : f)));
}

function renderCalib(): void {
  if (!calib) return;
  const edit = $<HTMLButtonElement>('calib-edit');
  const pattern = $<HTMLButtonElement>('calib-pattern');
  edit.setAttribute('aria-pressed', String(calib.editing));
  edit.textContent = calib.editing ? 'Listo' : 'Calibrar';
  pattern.setAttribute('aria-pressed', String(calib.pattern));
  const n = calib.masks.length;
  $('mask-status').textContent = n
    ? `${n} ${n === 1 ? 'máscara tapa' : 'máscaras tapan'} lo que no es superficie.`
    : 'Sin zonas tapadas. Se dibujan en la pantalla: Calibrar, después B (rectángulo) o M (forma libre).';
  $('mask-clear').hidden = n === 0;
  const fx = $<HTMLButtonElement>('fx-toggle');
  fx.setAttribute('aria-pressed', String(calib.effects));
  fx.textContent = calib.effects ? 'Efectos retro: encendidos' : 'Efectos retro: apagados';
  $('calib-editor').hidden = !calib.editing;
  $('calib-venue').textContent = `· ${calib.venue}`;
  $('calib-status').textContent = calib.corners
    ? 'Calibrada para este lugar. Se guarda sola.'
    : 'Sin calibrar: la imagen ocupa la pantalla tal cual.';
  if (selectedPlane > calib.faces.length) selectedPlane = calib.faces.length;
  const names = ['Pared', ...calib.faces.map((f, i) => `${String.fromCharCode(65 + i)} · ${f.name}`)];
  const planes = $('calib-planes');
  planes.replaceChildren(
    ...names.map((name, i) => {
      const b = el('button', name);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(i === selectedPlane));
      b.addEventListener('click', () => {
        selectedPlane = i;
        selectedCorner = 0;
        liveCorners = null;
        renderCalib();
      });
      return b;
    }),
  );
  $('face-add').hidden = calib.faces.length >= 6;
  $('face-remove').hidden = selectedPlane === 0;
  const pts = (q: readonly { x: number; y: number }[]) => q.map((p) => `${p.x * 160},${p.y * 90}`).join(' ');
  $('calib-others').innerHTML =
    names.map((_, i) => (i === selectedPlane ? '' : `<polygon class="other" points="${pts(planeCorners(i))}"/>`)).join('') +
    calib.objects.map((o) => `<polygon class="obj is-${o.role}" points="${pts(o.points)}"/>`).join('') +
    calib.masks.map((m) => `<polygon class="cover" points="${pts(m)}"/>`).join('');
  renderMontajes();
  renderObjects();
  const q = corners();
  $('calib-poly').setAttribute('points', q.map((p) => `${p.x * 160},${p.y * 90}`).join(' '));
  dots.forEach((d, i) => {
    d.style.left = `${q[i]!.x * 100}%`;
    d.style.top = `${q[i]!.y * 100}%`;
    d.classList.toggle('is-selected', i === selectedCorner);
  });
  $('calib-which').textContent = `Esquina ${selectedCorner + 1}`;
}

/** Montajes del lugar (D-029): elegir cuál usan los juegos o crear uno nuevo. */
function renderMontajes(): void {
  if (!calib) return;
  const sel = $<HTMLSelectElement>('calib-montaje');
  const list = calib.montajes.length ? calib.montajes : [{ id: calib.montaje, name: 'Montaje 1' }];
  sel.replaceChildren(
    ...list.map((m) => {
      const o = el('option', m.name);
      o.value = m.id;
      o.selected = m.id === calib!.montaje;
      return o;
    }),
  );
  $<HTMLButtonElement>('montaje-new').hidden = list.length >= 12;
}

/** Objetos reales y zonas tapadas: qué es cada objeto para los juegos, y quitarlos. */
function renderObjects(): void {
  if (!calib) return;
  const rows: HTMLElement[] = [];
  calib.objects.forEach((o, i) => {
    const li = el('li', '', 'calib-object');
    const chip = el('i', '', `calib-chip is-${o.role}`);
    const name = el('span', o.name);
    const role = el('select');
    role.setAttribute('aria-label', `Qué es ${o.name} para los juegos`);
    for (const r of OBJECT_ROLES) {
      const opt = el('option', OBJECT_ROLE_NAME[r]);
      opt.value = r;
      opt.selected = r === o.role;
      role.append(opt);
    }
    role.addEventListener('change', () => {
      if (!calib) return;
      socket.emit('calibration:objects', calib.objects.map((x, j) => (j === i ? { ...x, role: role.value as ObjectRole } : x)));
    });
    const del = el('button', 'Quitar', 'btn btn-ghost');
    del.type = 'button';
    del.addEventListener('click', () =>
      confirmSheet(`¿Quitar ${o.name}?`, 'Deja de contar para los juegos. Se puede volver a trazar en la pantalla.', 'Quitar', () => {
        if (calib) socket.emit('calibration:objects', calib.objects.filter((_, j) => j !== i));
      }),
    );
    li.append(chip, name, role, del);
    rows.push(li);
  });
  calib.masks.forEach((_, i) => {
    const li = el('li', '', 'calib-object');
    const del = el('button', 'Quitar', 'btn btn-ghost');
    del.type = 'button';
    del.addEventListener('click', () =>
      confirmSheet(`¿Quitar Tapar ${i + 1}?`, 'Esa zona vuelve a mostrar la imagen.', 'Quitar', () => {
        if (calib) socket.emit('calibration:masks', calib.masks.filter((_, j) => j !== i));
      }),
    );
    li.append(el('i', '', 'calib-chip is-cover'), el('span', `Tapar ${i + 1}`), el('small', 'Zona en negro'), del);
    rows.push(li);
  });
  if (!rows.length) rows.push(el('li', 'Todavía no hay objetos ni zonas tapadas en este montaje.', 'calib-empty'));
  $('calib-objects').replaceChildren(...rows);
}

$<HTMLSelectElement>('calib-montaje').addEventListener('change', (e) =>
  socket.emit('calibration:montaje', { action: 'select', id: (e.target as HTMLSelectElement).value }),
);
$('montaje-new').addEventListener('click', () => socket.emit('calibration:montaje', { action: 'new' }));

// RASTER VISUAL (Etapa 4): el servidor manda; el panel solo pide cambios.
let visual: VisualState | null = null;
function renderVisual(): void {
  if (!visual) return;
  const t = $<HTMLButtonElement>('visual-toggle');
  t.setAttribute('aria-pressed', String(visual.on));
  t.textContent = visual.on ? 'Visuales: encendidas' : 'Visuales: apagadas';
  $('visual-scenes').replaceChildren(
    ...VISUAL_SCENES.map((scene) => {
      const b = el('button', VISUAL_SCENE_NAME[scene]);
      b.type = 'button';
      b.dataset.scene = scene;
      b.setAttribute('aria-pressed', String(visual?.scene === scene && !visual?.art));
      b.addEventListener('click', () => socket.emit('visual:set', { scene }));
      return b;
    }),
  );
  $<HTMLInputElement>('visual-rotate').checked = visual.rotate;
  $<HTMLSelectElement>('visual-rotate-min').value = String(visual.rotateMin);
  const from = $<HTMLInputElement>('visual-from'), to = $<HTMLInputElement>('visual-to');
  if (document.activeElement !== from) from.value = visual.schedule.visualDesde ?? '';
  if (document.activeElement !== to) to.value = visual.schedule.juegosDesde ?? '';
}
socket.on('visual:state', (state) => {
  visual = state;
  renderVisual();
  studioPanel.setVisual(state);
});
$('visual-toggle').addEventListener('click', () => socket.emit('visual:set', { on: !visual?.on }));
$<HTMLInputElement>('visual-rotate').addEventListener('change', (e) => socket.emit('visual:set', { rotate: (e.target as HTMLInputElement).checked }));
$<HTMLSelectElement>('visual-rotate-min').addEventListener('change', (e) =>
  socket.emit('visual:set', { rotateMin: Number((e.target as HTMLSelectElement).value) }),
);
$<HTMLInputElement>('visual-from').addEventListener('change', (e) =>
  socket.emit('visual:set', { schedule: { visualDesde: (e.target as HTMLInputElement).value || null } }),
);
$<HTMLInputElement>('visual-to').addEventListener('change', (e) =>
  socket.emit('visual:set', { schedule: { juegosDesde: (e.target as HTMLInputElement).value || null } }),
);

socket.on('calibration:state', (state) => {
  calib = state;
  studioPanel.setCalibration(state);
  scanPanel.setCalibration(state);
  mapPanel.setCalibration(state);
  if (draggingCorner < 0) liveCorners = null;
  renderCalib();
});

$('face-add').addEventListener('click', () => {
  if (!calib || calib.faces.length >= 6) return;
  const used = new Set(calib.faces.map((f) => f.name));
  let k = calib.faces.length + 1;
  while (used.has(`Cara ${k}`)) k++;
  selectedPlane = calib.faces.length + 1;
  selectedCorner = 0;
  socket.emit('calibration:faces', [...calib.faces, { name: `Cara ${k}`, corners: defaultFace(calib.faces.length) }]);
});
$('face-remove').addEventListener('click', () => {
  if (!calib || selectedPlane === 0) return;
  const i = selectedPlane - 1;
  const face = calib.faces[i];
  if (!face) return;
  confirmSheet(`¿Quitar ${face.name}?`, 'Esa superficie deja de usarse. La pared y las otras caras quedan como están.', 'Quitar', () => {
    if (!calib) return;
    selectedPlane = 0;
    socket.emit('calibration:faces', calib.faces.filter((_, j) => j !== i));
  });
});
$('calib-edit').addEventListener('click', () => socket.emit('calibration:edit', !calib?.editing));
$('calib-pattern').addEventListener('click', () => socket.emit('calibration:pattern', !calib?.pattern));
$('lag-test').addEventListener('click', () => {
  if (!selected) return;
  const btn = $<HTMLButtonElement>('lag-test');
  const on = btn.getAttribute('aria-pressed') !== 'true';
  btn.setAttribute('aria-pressed', String(on));
  socket.emit('operator:lagTest', { room: selected, on });
});
$('fx-toggle').addEventListener('click', () => socket.emit('calibration:effects', !calib?.effects));
$('mask-clear').addEventListener('click', () =>
  confirmSheet('¿Borrar las máscaras?', 'Vuelve a verse toda la imagen, también donde no hay superficie.', 'Borrar', () =>
    socket.emit('calibration:masks', []),
  ),
);
$('calib-reset').addEventListener('click', () =>
  confirmSheet('¿Volver a cero la calibración?', 'La imagen vuelve a ocupar la pantalla tal cual, sin deformar, y se quitan las caras.', 'Volver a cero', () =>
    socket.emit('calibration:reset'),
  ),
);
for (const b of document.querySelectorAll<HTMLButtonElement>('.nudge')) {
  b.addEventListener('click', () => {
    // Fino: 1 px de una pantalla de 1920×1080; normal: 10 px.
    const step = $<HTMLInputElement>('calib-fine').checked ? 1 : 10;
    const q = corners().map((p) => ({ ...p })) as NormQuad;
    q[selectedCorner]!.x += (Number(b.dataset.dx) * step) / 1920;
    q[selectedCorner]!.y += (Number(b.dataset.dy) * step) / 1080;
    liveCorners = q;
    renderCalib();
    sendCorners(true);
    liveCorners = null;
  });
}

let onConfirm: (() => void) | null = null;
function confirmSheet(title: string, text: string, ok: string, action: () => void): void {
  $('sheet-title').textContent = title;
  $('sheet-text').textContent = text;
  $('sheet-ok').textContent = ok;
  onConfirm = action;
  $('sheet').hidden = false;
  $<HTMLButtonElement>('sheet-cancel').focus();
}
function closeSheet(): void {
  $('sheet').hidden = true;
  onConfirm = null;
}
$('sheet-cancel').addEventListener('click', closeSheet);
$('sheet').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeSheet();
});
$('sheet-ok').addEventListener('click', () => {
  onConfirm?.();
  closeSheet();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('sheet').hidden) closeSheet();
});
