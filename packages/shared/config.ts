// Puertos y constantes que comparten servidor, pantalla y control.

/** Servidor de juego (Socket.IO). */
export const SERVER_PORT = 3001;
/** Pantalla que se proyecta (Vite). */
export const SCREEN_PORT = 5173;
/** Control en el celular (Vite). Es la dirección que va en el QR. */
export const CONTROLLER_PORT = 5174;
/**
 * Puerto corto (D-082): RASTER instalado también atiende en el 80 si está libre, y ahí "/" lleva
 * al control. Así basta escribir la IP en el celular.
 */
export const SHORT_PORT = 80;

/** Dirección del control (para el QR), sin ":80" cuando va por el puerto corto. */
export function controllerBase(host: string, port: number, path: string): string {
  return `http://${host}${port === SHORT_PORT ? '' : `:${port}`}${path}`;
}

/** Lo que se escribe a mano en el celular: solo la IP con el puerto corto; si no, IP:puerto/c. */
export function controllerTyped(host: string, port: number, path: string): string {
  if (port === SHORT_PORT) return host;
  return `${host}:${port}${path === '/' ? '' : path.replace(/\/$/, '')}`;
}

/** Ritmo del bucle del servidor. */
export const TICK_HZ = 60;

/** Mundo lógico en unidades fijas (16:9). La pantalla lo escala a lo que tenga. */
export const WORLD = { width: 1600, height: 900 } as const;

/** Radio de cada punto, en unidades del mundo. */
export const DOT_RADIUS = 40;
/** Velocidad del punto, en unidades del mundo por segundo. */
export const DOT_SPEED = 520;

export const MAX_PLAYERS = 8;
export const MAX_NAME_LENGTH = 14;

/** Letras del código de sala: sin 0/O ni 1/I/L, que se confunden al leerlas de lejos. */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 4;

/** Cuánto se guarda un jugador desconectado antes de borrarlo. */
export const PLAYER_GRACE_MS = 5 * 60_000;
/** Cuánto vive una sala sin pantalla ni jugadores conectados. */
export const ROOM_IDLE_MS = 10 * 60_000;
