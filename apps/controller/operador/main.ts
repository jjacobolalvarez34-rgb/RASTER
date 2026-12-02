// Panel del operador (Etapa 2): iniciar, pausar, volver a la sala y sacar jugadores desde tu celular.

import './style.css';
import { io, type Socket } from 'socket.io-client';
import {
  SERVER_PORT,
  TEAM_COLOR_VAR,
  type ClientToServerEvents,
  type Look,
  type OperatorRoom,
  type OperatorState,
  type ServerToClientEvents,
  type Shape,
} from '@raster/shared';
import { glitchLogoUrl, playIntro } from '@raster/brand';
import iconUrl from '../../../docs/marca/raster-icono-app.svg?url';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const KEY_STORE = 'raster.operatorKey';

$<HTMLLinkElement>('favicon').href = iconUrl;
$<HTMLImageElement>('logo').src = glitchLogoUrl();
$<HTMLImageElement>('top-logo').src = glitchLogoUrl();
void playIntro(); // al entrar, siempre (D-013)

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
if (params.has('key')) history.replaceState(null, '', location.pathname);

const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  `${location.protocol}//${location.hostname}:${SERVER_PORT}`,
  { transports: ['websocket'] },
);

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
      showGate('Esa clave no es. Revisa la consola del computador.');
      return;
    }
    storeKey(key);
    $('view-key').hidden = true;
    $('view-panel').hidden = false;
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
socket.on('disconnect', () => {
  conn.classList.remove('is-on');
  conn.lastElementChild!.textContent = 'Sin conexión';
});
if (!key) showGate();

// ─── Estado ─────────────────────────────────────────────────────────────────
let rooms: OperatorRoom[] = [];
let nightRows: OperatorState['night'] = [];
let selected = '';
const current = () => rooms.find((r) => r.code === selected);

socket.on('operator:state', (state: OperatorState) => {
  // Primero las salas con pantalla abierta, y entre ellas la más nueva.
  rooms = [...state.rooms].reverse().sort((a, b) => Number(b.hasScreen) - Number(a.hasScreen));
  if (!current()) selected = rooms[0]?.code ?? '';
  nightRows = state.night;
  renderNight();
  render();
});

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
  const inMatch = !!game && game.phase !== 'matchOver';

  // Ahora
  const now = $('now');
  now.classList.toggle('is-lobby', !game);
  now.classList.toggle('is-paused', room.paused);
  let eyebrow = 'Ahora';
  let title = 'Sala de espera';
  let sub = connected === 1 ? '1 jugador conectado' : `${connected} jugadores conectados`;
  if (game) {
    eyebrow = 'Estela';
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
    : game?.phase === 'matchOver' ? 'Jugar otra vez' : 'Jugar Estela';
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
  $('act-lobby').hidden = !game;

  // Marcador
  $('scores-block').hidden = !game;
  if (game) {
    const needed = Math.floor(game.rounds / 2) + 1;
    $('scores').replaceChildren(
      ...game.scores.map((s) => {
        const p = room.players.find((x) => x.id === s.id);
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

// ─── Acciones ───────────────────────────────────────────────────────────────
$('act-play').addEventListener('click', () => {
  if (!selected) return;
  if (current()?.tournament) socket.emit('operator:tournament', { room: selected, action: 'play' });
  else socket.emit('operator:start', { room: selected, game: 'estela' });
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
