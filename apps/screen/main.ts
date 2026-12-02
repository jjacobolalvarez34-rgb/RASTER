// Pantalla que se proyecta. Pide una sala al servidor, muestra el QR y dibuja a los jugadores.

import './style.css';
import { io, type Socket } from 'socket.io-client';
import { renderSVG } from 'uqr';
import {
  SERVER_PORT,
  WORLD,
  TEAM_COLOR_VAR,
  type ClientToServerEvents,
  type EstelaFrame,
  type NightRow,
  type RoomMode,
  type RoomSnapshot,
  type ScreenHelloResponse,
  type ServerToClientEvents,
} from '@raster/shared';
import { LobbyScene } from './scenes/lobby.ts';
import { EstelaScene } from './scenes/estela.ts';
import { glitchLogoUrl, playIntro } from '@raster/brand';
import iconUrl from '../../docs/marca/raster-icono-app.svg?url';

const STAGE_W = 1920;
const STAGE_H = 1080;
const ROOM_KEY = 'raster.screen.room';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage');
const fieldHost = $('field-canvas');
const fieldEmpty = $('field-empty');
const status = $('status');

$<HTMLImageElement>('logo').src = glitchLogoUrl();
void playIntro(); // al entrar, siempre (D-013)
$<HTMLLinkElement>('favicon').href = iconUrl;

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
  snapshot: null as RoomSnapshot | null,
  velocityChanges: [] as VelocityChange[],
  estela: null as null | Pick<EstelaFrame, 'phase' | 'round' | 'scores' | 'matchWinner'>,
  estelaEvents: [] as string[],
};
(window as unknown as { __raster: typeof debug }).__raster = debug;

// ─── Escenario escalado ─────────────────────────────────────────────────────
let stageScale = 1;
function fitStage(): void {
  stageScale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  const x = (window.innerWidth - STAGE_W * stageScale) / 2;
  const y = (window.innerHeight - STAGE_H * stageScale) / 2;
  stage.style.transform = `translate(${x}px, ${y}px) scale(${stageScale})`;
}

/** Tamaño del campo dentro del escenario (lo que deja libre el panel del QR). */
function fieldSize(): { w: number; h: number } {
  const box = fieldHost.parentElement!;
  const s = Math.min((box.clientWidth - 4) / WORLD.width, (box.clientHeight - 4) / WORLD.height);
  return { w: Math.floor(WORLD.width * s), h: Math.floor(WORLD.height * s) };
}

// ─── Arranque ───────────────────────────────────────────────────────────────
const scene = new LobbyScene();
let estela: EstelaScene | null = null;
let mode: RoomMode = 'lobby';
const layoutEl = $('layout');
const scoreboard = $('scoreboard');
const message = $('message');
const hint = $('hint');

function resizeField(): void {
  const size = fieldSize();
  scene.resize(size.w, size.h, stageScale * window.devicePixelRatio);
  estela?.layout(size.w, size.h);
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
  estela?.setVisible(game);
  if (game) {
    setWaiting(false);
    fieldEmpty.hidden = true;
    hint.hidden = true;
  }
  requestAnimationFrame(resizeField); // el campo cambió de tamaño
}

async function start(): Promise<void> {
  fitStage();
  await Promise.all([
    document.fonts.load('900 120px "Unbounded"'),
    document.fonts.load('700 48px "IBM Plex Mono"'),
  ]);
  const { w, h } = fieldSize();
  // El campo se dibuja a la resolución real de la pared, no a la del escenario.
  await scene.init(fieldHost, w, h, stageScale * window.devicePixelRatio);
  estela = new EstelaScene(scene.app);
  estela.layout(w, h);
  window.addEventListener('resize', () => {
    fitStage();
    const size = fieldSize();
    scene.resize(size.w, size.h, stageScale * window.devicePixelRatio);
    estela?.layout(size.w, size.h);
  });
  connect();
}

function connect(): void {
  const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
    `${location.protocol}//${location.hostname}:${SERVER_PORT}`,
    { transports: ['websocket'] },
  );

  socket.on('connect', () => {
    const roomCode = safeGet(ROOM_KEY) ?? undefined;
    socket.emit('screen:hello', { roomCode }, (res) => {
      safeSet(ROOM_KEY, res.roomCode);
      debug.roomCode = res.roomCode;
      showJoinInfo(res);
      status.hidden = true;
    });
  });

  socket.on('disconnect', () => {
    status.textContent = 'Sin conexión con el servidor. Reintentando…';
    status.hidden = false;
  });

  socket.on('room:snapshot', (snap) => {
    trackVelocity(snap);
    debug.snapshot = snap;
    scene.update(snap);
    setMode(snap.mode);
    if (mode === 'lobby') {
      fieldEmpty.hidden = snap.players.length > 0;
      const connected = snap.players.filter((p) => p.connected).length;
      hint.hidden = connected < 2;
      setWaiting(connected === 0);
    }
  });

  socket.on('night:table', (rows) => renderNight(rows));

  socket.on('estela:frame', (frame) => {
    setMode('estela');
    estela?.update(frame);
    renderScoreboard(frame);
    renderMessage(frame);
    debug.estela = { phase: frame.phase, round: frame.round, scores: frame.scores, matchWinner: frame.matchWinner };
    for (const e of frame.events) debug.estelaEvents.push(e.type);
  });

  // Barra espaciadora: jugar (o jugar otra vez). Esc: volver a la sala. (Etapa 2: panel del operador.)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      socket.emit('screen:start', 'estela');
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
  const roundText = `Ronda ${frame.round} de ${frame.rounds}${frame.round > frame.rounds ? ' (desempate)' : ''}`;
  let key = '';
  let parts: HTMLElement[] = [];
  if (frame.paused) {
    key = 'p';
    parts = [el('p', 'Pausa', 'title'), el('p', roundText, 'sub')];
  } else if (frame.phase === 'countdown') {
    const n = Math.max(1, Math.ceil(frame.countdown - frame.time));
    key = `c${frame.round}-${n}`;
    parts = [el('div', String(n), 'count'), el('p', roundText, 'sub')];
  } else if (frame.phase === 'roundOver') {
    key = `r${frame.round}`;
    parts = frame.roundWinner
      ? [el('p', `¡Ganó ${nameOf(frame, frame.roundWinner)}!`, 'title', colorOf(frame, frame.roundWinner)), el('p', roundText, 'sub')]
      : [el('p', '¡Empate!', 'title'), el('p', roundText, 'sub')];
  } else if (frame.phase === 'matchOver') {
    key = 'm';
    const podium = el('ol', '');
    frame.scores.slice(0, 3).forEach((s, i) => podium.append(el('li', `${i + 1}. ${nameOf(frame, s.id)} — ${s.wins} ${s.wins === 1 ? 'ronda' : 'rondas'} · ${s.score} pts`, '', colorOf(frame, s.id))));
    parts = [
      el('p', `¡Ganó ${nameOf(frame, frame.matchWinner)}!`, 'title', colorOf(frame, frame.matchWinner)),
      podium,
      el('p', 'Espacio: otra partida · Esc: volver a la sala', 'sub'),
    ];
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

function showJoinInfo(res: ScreenHelloResponse): void {
  const params = new URLSearchParams(location.search);
  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
  const host = params.get('host') ?? res.lanAddresses[0] ?? (isLocal ? null : location.hostname);
  $('room-code').textContent = res.roomCode;

  if (!host) {
    $('controller-url').textContent = 'conecta el computador al wifi';
    $('qr').innerHTML = '';
    return;
  }
  const url = `http://${host}:${res.controllerPort}/?sala=${res.roomCode}`;
  $('controller-url').textContent = `${host}:${res.controllerPort}`;
  $('qr').innerHTML = renderSVG(url, { border: 2, ecc: 'M' });
  $('qr').dataset.url = url;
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
