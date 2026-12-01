// Pantalla que se proyecta. Pide una sala al servidor, muestra el QR y dibuja a los jugadores.

import './style.css';
import { io, type Socket } from 'socket.io-client';
import { renderSVG } from 'uqr';
import {
  SERVER_PORT,
  WORLD,
  type ClientToServerEvents,
  type RoomSnapshot,
  type ScreenHelloResponse,
  type ServerToClientEvents,
} from '@raster/shared';
import { LobbyScene } from './scenes/lobby.ts';
import logoUrl from '../../docs/marca/animados/raster-logo-glitch.svg?url';
import iconUrl from '../../docs/marca/raster-icono-app.svg?url';

const STAGE_W = 1920;
const STAGE_H = 1080;
const ROOM_KEY = 'raster.screen.room';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage');
const fieldHost = $('field-canvas');
const fieldEmpty = $('field-empty');
const status = $('status');

$<HTMLImageElement>('logo').src = logoUrl;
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

async function start(): Promise<void> {
  fitStage();
  await Promise.all([
    document.fonts.load('900 120px "Unbounded"'),
    document.fonts.load('700 48px "IBM Plex Mono"'),
  ]);
  const { w, h } = fieldSize();
  // El campo se dibuja a la resolución real de la pared, no a la del escenario.
  await scene.init(fieldHost, w, h, stageScale * window.devicePixelRatio);
  window.addEventListener('resize', () => {
    fitStage();
    const size = fieldSize();
    scene.resize(size.w, size.h, stageScale * window.devicePixelRatio);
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
    fieldEmpty.hidden = snap.players.length > 0;
  });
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
