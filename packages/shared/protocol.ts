// Protocolo entre servidor, pantalla y control. ÚNICA FUENTE DE VERDAD:
// si se agrega un mensaje, se agrega aquí primero (ARQUITECTURA.md).
//
// Regla D-002: los celulares solo mandan intenciones; el servidor decide.

import type { Look } from './looks.ts';

// ─── Intenciones del control ────────────────────────────────────────────────

/** Botones lógicos del control. En la Etapa 0 son las cuatro flechas. */
export type Action = 'up' | 'down' | 'left' | 'right' | 'a';

export const ACTIONS: readonly Action[] = ['up', 'down', 'left', 'right', 'a'];

export interface InputMessage {
  action: Action;
  pressed: boolean;
}

// ─── Estado que dibuja la pantalla ──────────────────────────────────────────

export interface PlayerView {
  id: string;
  name: string;
  look: Look;
  /** Posición en unidades del mundo (WORLD). */
  x: number;
  y: number;
  /** Velocidad actual, para que la pantalla anticipe el movimiento entre ticks. */
  vx: number;
  vy: number;
  connected: boolean;
}

export interface RoomSnapshot {
  code: string;
  /** Número de tick del servidor. */
  tick: number;
  /** Date.now() del servidor al crear la foto (la pantalla corre en el mismo computador). */
  time: number;
  players: PlayerView[];
}

// ─── Respuestas ─────────────────────────────────────────────────────────────

export interface ScreenHelloRequest {
  /** Código de una sala anterior, para retomarla si la pantalla se recarga. */
  roomCode?: string;
}

export interface ScreenHelloResponse {
  roomCode: string;
  /** Direcciones IPv4 del computador en la red local, la mejor primero. */
  lanAddresses: string[];
  controllerPort: number;
}

export interface JoinRequest {
  roomCode: string;
  name: string;
  /** Jugador guardado en el navegador, para recuperarlo al volver. */
  playerId?: string;
  /**
   * true si el id viene de esta misma pestaña (recarga o reconexión): puede
   * reemplazar una conexión vieja. false si viene de otra pestaña: solo se
   * recupera si ese jugador está desconectado.
   */
  sameTab?: boolean;
}

export type JoinError = 'room-not-found' | 'room-full' | 'bad-request';

export type JoinResponse =
  | { ok: true; playerId: string; name: string; look: Look; rejoined: boolean }
  | { ok: false; error: JoinError };

// ─── Eventos de Socket.IO ───────────────────────────────────────────────────

export interface ClientToServerEvents {
  /** La pantalla pide (o retoma) una sala. */
  'screen:hello': (req: ScreenHelloRequest, ack: (res: ScreenHelloResponse) => void) => void;
  /** Un celular entra a una sala. */
  'player:join': (req: JoinRequest, ack: (res: JoinResponse) => void) => void;
  /** Un celular aprieta o suelta un botón. */
  'player:input': (msg: InputMessage) => void;
  /** Medición de ping: el servidor responde de inmediato. */
  ping: (ack: () => void) => void;
}

export interface ServerToClientEvents {
  /** Estado de la sala, a la pantalla. */
  'room:snapshot': (snapshot: RoomSnapshot) => void;
  /** Otra pestaña tomó este jugador; este control debe dejar de mandar. */
  'player:replaced': () => void;
  /** La sala ya no existe (el control debe volver a la entrada). */
  'room:closed': () => void;
}
