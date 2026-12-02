// Servidor de RASTER: salas, jugadores y bucle del juego.
// La pantalla y los controles se conectan aquí por Socket.IO (solo websocket).

import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Server, type Socket } from 'socket.io';
import {
  ACTIONS,
  CONTROLLER_PORT,
  SERVER_PORT,
  TICK_HZ,
  type Action,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@raster/shared';
import { normalizeRoomCode } from './rooms/codes.ts';
import { RoomRegistry } from './rooms/registry.ts';
import { applyInput, disconnectPlayer, joinPlayer, snapshot, step, type Room } from './rooms/room.ts';
import { buildFrame, buzzesFor, endGame, gameInput, startEstela, statusFor, stepGame } from './rooms/game.ts';
import { startLoop } from './loop/loop.ts';
import { getLanAddresses } from './net/lan.ts';

interface SocketData {
  role?: 'screen' | 'player';
  roomCode?: string;
  playerId?: string;
}

type RasterSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

const port = Number(process.env.RASTER_PORT ?? SERVER_PORT);
const debug = process.env.RASTER_DEBUG === '1';

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('RASTER servidor OK\n');
});

const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(httpServer, {
  transports: ['websocket'], // sin long-polling: menos latencia
  cors: { origin: true },
  pingInterval: 5000,
  pingTimeout: 5000,
});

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
      }
    }
  }
  socket.data = {};
}

io.on('connection', (socket: RasterSocket) => {
  socket.on('screen:hello', (req, ack) => {
    if (typeof ack !== 'function') return;
    leaveCurrentRole(socket);
    const wanted = normalizeRoomCode(req?.roomCode);
    const room = (wanted && registry.get(wanted)) || registry.create();
    socket.data = { role: 'screen', roomCode: room.code };
    socket.join(screenChannel(room.code));
    registry.screenAttached(room.code);
    if (room.game) room.game.sentSegments = 0; // pantalla nueva o recargada: mandarle toda la estela
    ack({ roomCode: room.code, lanAddresses: getLanAddresses(), controllerPort: CONTROLLER_PORT });
    socket.emit('room:snapshot', snapshot(room, Date.now()));
    console.log(`Pantalla conectada a la sala ${room.code}`);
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
    ack(res);
    socket.emit('player:status', statusFor(room, res.playerId));
    console.log(`${res.rejoined ? 'Volvió' : 'Entró'} ${res.name} a la sala ${room.code}`);
  });

  socket.on('player:input', (msg) => {
    const { role, roomCode, playerId } = socket.data;
    if (role !== 'player' || !roomCode || !playerId) return;
    if (!msg || !ACTIONS.includes(msg.action as Action) || typeof msg.pressed !== 'boolean') return;
    const room = registry.get(roomCode);
    if (!room) return;
    if (room.game) {
      // En partida las intenciones van al juego (Estela: mantener izquierda/derecha).
      if (room.players.get(playerId)?.connected) gameInput(room.game, playerId, msg.action, msg.pressed);
      return;
    }
    if (!applyInput(room, playerId, msg.action, msg.pressed)) return;
    // La pantalla se entera YA, sin esperar al próximo tick (D-008).
    sendSnapshot(room, Date.now());
  });

  socket.on('screen:start', (game) => {
    const room = screenRoom(socket);
    if (!room || game !== 'estela') return;
    if (room.game && room.game.state.phase !== 'matchOver') return; // ya hay una partida en curso
    const session = startEstela(room, Date.now() & 0x7fffffff);
    if (!session) return;
    console.log(`Empieza Estela en la sala ${room.code} con ${session.ids.length} mesas`);
    sendStatusAll(room);
  });

  socket.on('screen:lobby', () => {
    const room = screenRoom(socket);
    if (!room || !room.game) return;
    endGame(room);
    sendStatusAll(room);
  });

  socket.on('ping', (ack) => {
    if (typeof ack === 'function') ack();
  });

  socket.on('disconnect', () => leaveCurrentRole(socket));
});

function screenRoom(socket: RasterSocket): Room | undefined {
  const { role, roomCode } = socket.data;
  return role === 'screen' && roomCode ? registry.get(roomCode) : undefined;
}

function toPlayer(playerId: string): RasterSocket | undefined {
  const id = playerSockets.get(playerId);
  return id ? (io.sockets.sockets.get(id) as RasterSocket | undefined) : undefined;
}

function sendStatusAll(room: Room): void {
  for (const id of room.players.keys()) toPlayer(id)?.emit('player:status', statusFor(room, id));
}

/** Foto de la partida a la pantalla + vibraciones y estados de los celulares según lo que pasó. */
function sendGame(room: Room): void {
  const session = room.game;
  if (!session) return;
  const frame = buildFrame(session, room);
  if (registry.hasScreen(room.code)) io.to(screenChannel(room.code)).emit('estela:frame', frame);
  if (frame.events.length === 0) return;
  for (const { id, pattern } of buzzesFor(frame.events, session.ids)) toPlayer(id)?.emit('player:buzz', pattern);
  sendStatusAll(room);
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
      if (room.game) stepGame(room.game, dt);
    }
  },
  (now) => {
    for (const room of registry.rooms()) {
      if (room.dirty) sendSnapshot(room, now);
      sendGame(room);
    }
  },
);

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

httpServer.listen(port, '0.0.0.0', () => {
  const lan = getLanAddresses();
  console.log(`RASTER servidor en el puerto ${port}`);
  console.log(lan.length
    ? `Controles: http://${lan[0]}:${CONTROLLER_PORT}  (red local)`
    : 'No se encontró una red local: conecta el computador al wifi o al hotspot.');
});

function shutdown(): void {
  loop.stop();
  io.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
