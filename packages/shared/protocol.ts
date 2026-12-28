// Protocolo entre servidor, pantalla y control. ÚNICA FUENTE DE VERDAD:
// si se agrega un mensaje, se agrega aquí primero (ARQUITECTURA.md).
//
// Regla D-002: los celulares solo mandan intenciones; el servidor decide.

import type { Look } from './looks.ts';
import type { PlayerCard } from './profile.ts';
import type { ObjectClass, Orientation, SpaceScale } from './spacemap.ts';
import type { StudioArt, StudioState } from './studio.ts';
import type { VisualRequest, VisualState } from './visual.ts';
import type { WebcamScan } from './scan.ts';
import type { TankStyle } from './tank.ts';

// ─── Intenciones del control ────────────────────────────────────────────────

/**
 * Botones lógicos del control. En la Etapa 0 eran las cuatro flechas; luego A y, desde 2026-12-14,
 * B (TRAZO: saltar, así arriba y abajo quedan para apuntar). Cada juego dice cuáles usa.
 */
export type Action = 'up' | 'down' | 'left' | 'right' | 'a' | 'b';

export const ACTIONS: readonly Action[] = ['up', 'down', 'left', 'right', 'a', 'b'];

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
  /** En qué está la sala: esperando (lobby) o jugando. */
  mode: RoomMode;
  /** Número de tick del servidor. */
  tick: number;
  /** Date.now() del servidor al crear la foto (la pantalla corre en el mismo computador). */
  time: number;
  players: PlayerView[];
  /** Torneo en curso en la sala (null si no hay). */
  tournament: TournamentView | null;
  /** Juego invitado en pantalla (solo en modo 'invitado'). */
  guest: { id: string; entry: string; name: string; source?: GuestGame['source']; buttons: GuestButton[]; pad?: GuestGame['pad']; padEvents?: boolean; touch?: boolean; controls?: string } | null;
}

// ─── Respuestas ─────────────────────────────────────────────────────────────

export interface ScreenHelloRequest {
  /** Código de una sala anterior, para retomarla si la pantalla se recarga. */
  roomCode?: string;
  /**
   * Pantalla de otra casa (un amigo por VPN, D-074): entra a la sala que ya existe y no la crea
   * si no está. No mueve la calibración del anfitrión.
   */
  remote?: boolean;
  /** Ficha que dio el anfitrión al aceptar esta pantalla remota (D-085): vuelve a entrar sola. */
  pairToken?: string;
}

export interface ScreenHelloResponse {
  roomCode: string;
  /** Ruta del control en el servidor: "/" en desarrollo (Vite aparte), "/c/" en RASTER ONE (un solo puerto). */
  controllerPath: string;
  /** Direcciones IPv4 del computador en la red local, la mejor primero. */
  lanAddresses: string[];
  controllerPort: number;
  /** Juegos invitados disponibles (catálogo del modo consola, D-019). */
  guests: GuestGame[];
  /** Ficha para abrir archivos .raster por HTTP desde la pantalla (D-063); cambia cada vez que arranca el servidor. */
  packToken: string;
  /** Direcciones de este computador en una VPN (Tailscale, ZeroTier, Radmin…), para jugar con un amigo (D-074). */
  vpnAddresses?: { address: string; kind: string }[];
  /** Pantalla remota: la sala pedida no existe (el código está mal o el anfitrión la cerró). */
  missing?: boolean;
  /** Pantalla de otra red: espera a que el anfitrión la acepte (D-085). */
  pending?: boolean;
}

/** Una pantalla de otra red que pide entrar a una sala (D-085). */
export interface ScreenKnock {
  id: string;
  room: string;
  /** IP desde donde llama. */
  from: string;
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
  /** Llave de insignias de este celular (D-099): 32 hexadecimales. */
  badgeKey?: string;
}

/** Las insignias que este celular tiene en este RASTER (D-099). `earned`: la que acaba de ganar. */
export interface PlayerBadges {
  owned: string[];
  earned?: string;
}

export type JoinError = 'room-not-found' | 'room-full' | 'bad-request';

export type JoinResponse =
  | { ok: true; playerId: string; name: string; look: Look; rejoined: boolean }
  | { ok: false; error: JoinError };

// ─── Eventos de Socket.IO ───────────────────────────────────────────────────

export interface ClientToServerEvents {
  /** La pantalla pide (o retoma) una sala. */
  'screen:hello': (req: ScreenHelloRequest, ack: (res: ScreenHelloResponse) => void) => void;
  /** Medir la ida y vuelta (pantalla remota por VPN, D-074): el servidor contesta de una. */
  'net:ping': (ack: () => void) => void;
  /** La pantalla empieza una partida (por ahora con la barra espaciadora; Etapa 2: panel del operador). */
  /** Empezar un juego; `bots` rellena con bots (modo solitario o para probar). */
  'screen:start': (game: GameId, opts?: { bots?: number; empty?: boolean; vs?: boolean; teams?: boolean; level?: 'facil' | 'normal' | 'dificil' }) => void;
  /** La pantalla vuelve a la sala de espera. */
  'screen:lobby': () => void;
  /** La pantalla pausa o sigue la partida (Start del mando, menú de pausa). */
  'screen:pause': (paused: boolean) => void;
  /**
   * Objetos reales de la pared ya convertidos a unidades del campo de Estela (D-023). Los manda la
   * pantalla, que sabe dónde quedó el campo en la pared; el servidor decide los choques.
   */
  'screen:obstacles': (list: EstelaObstacle[]) => void;
  /** Tienda de juegos (D-032): el catálogo con lo instalado (pantalla u operador). */
  'store:list': (opts: { refresh?: boolean }, ack: (res: StoreList) => void) => void;
  /** Bajar (o actualizar) un juego de la tienda. El progreso llega con `store:progress`. */
  'store:install': (id: string) => void;
  /** Quitar un juego bajado. */
  'store:remove': (id: string) => void;
  /** Modo consola (D-019): la pantalla lanza un juego invitado del catálogo. */
  'screen:guest': (id: string) => void;
  /** El panel del operador entra con su clave. */
  'operator:hello': (req: { key: string }, ack: (res: { ok: boolean }) => void) => void;
  /** Acciones del operador sobre una sala. */
  'operator:start': (req: { room: string; game: GameId }) => void;
  'operator:pause': (req: { room: string; paused: boolean }) => void;
  'operator:lobby': (req: { room: string }) => void;
  /** Modo de Estela para las próximas partidas de esa sala. */
  'operator:estelaMode': (req: { room: string; mode: EstelaMode }) => void;
  /** Modo de TRAZO para la próxima partida que empiece el panel (juntos o todos contra todos). */
  'operator:trazoMode': (req: { room: string; mode: TrazoMode }) => void;
  /** ORUGA: todos contra todos o juntos contra la máquina (bots). */
  'operator:orugaMode': (req: { room: string; mode: 'vs' | 'equipos' }) => void;
  /** Prueba de retraso en la pared de esa sala (abrir o cerrar), para medir el proyector. */
  'operator:lagTest': (req: { room: string; on: boolean }) => void;
  /** Arranque del computador (D-081): solo en la app de computador. */
  'operator:startup': (req: Partial<StartupSettings>) => void;
  /** Versión nueva de RASTER (D-119), pantalla de este equipo u operador: bajarla, y después instalarla (cierra RASTER). */
  'update:download': () => void;
  'update:install': () => void;
  /** Aceptar o no una pantalla de otra red (D-085): la pantalla del anfitrión o el panel. */
  'screen:knockAnswer': (req: { id: string; ok: boolean }) => void;
  /** Cambiar la clave del panel (por si salió en una foto). Los demás paneles abiertos se cierran. */
  'operator:newKey': (ack: (res: { ok: true; key: string } | { ok: false }) => void) => void;
  'operator:kick': (req: { room: string; playerId: string }) => void;
  /** Calibración: mover las esquinas, patrón de prueba, modo calibrar, volver a cero (pantalla u operador). */
  'calibration:set': (corners: NormQuad) => void;
  'calibration:pattern': (on: boolean) => void;
  /** Escaneo (Etapa 9): la pantalla muestra las 4 marcas verdes para tomar la foto de la pared. */
  'calibration:scan': (on: boolean) => void;
  /**
   * Lugar en la nube (modo en línea, D-060), pantalla u operador: el lugar entero tal como se guarda
   * (montajes y cuál está activo), para subirlo; y reemplazarlo por uno bajado.
   */
  'calibration:export': (ack: (res: { venue: string; data: unknown }) => void) => void;
  'calibration:import': (data: unknown, ack: (ok: boolean) => void) => void;
  /** Escaneo con la webcam de la pantalla (solo el panel): marcas, foto y respuesta con `scan:webcam-result`. */
  'scan:webcam': () => void;
  /** La pantalla devuelve la foto de su webcam ya enderezada (o por qué no pudo). */
  'scan:webcam-result': (res: WebcamScan) => void;
  'calibration:edit': (on: boolean) => void;
  'calibration:reset': () => void;
  'calibration:effects': (on: boolean) => void;
  'calibration:masks': (masks: NormPoint[][]) => void;
  /** RASTER VISUAL (Etapa 4): prender, escena, rotación, horario (pantalla u operador). */
  'visual:set': (req: VisualRequest) => void;
  /** Estudio (Etapa 8, D-049), solo el panel: crear o cambiar un arte. Las imágenes se suben por HTTP (POST /estudio/subir). */
  'studio:art': (art: StudioArt) => void;
  /** Estudio, solo el panel: borrar un arte o una imagen (y los artes que la usan). */
  'studio:delete': (req: { kind: 'arte' | 'imagen'; id: string }) => void;
  /** Reemplaza las caras extra (agregar, mover, quitar). */
  'calibration:faces': (faces: CalibrationFace[]) => void;
  /** Reemplaza los objetos trazados (D-029). */
  'calibration:objects': (objects: CalibrationObject[]) => void;
  /** Reemplaza todo el montaje de una vez (deshacer, rehacer, salir sin guardar). */
  'calibration:layout': (layout: CalibrationLayout) => void;
  /**
   * Mapping desde el celular (D-053): lo que va quedando mientras se arrastra. El servidor lo pasa
   * a las pantallas sin guardarlo (se guarda al soltar, con calibration:layout). null = volver a lo guardado.
   */
  'calibration:preview': (layout: CalibrationLayout | null) => void;
  /** Mapping desde el celular: prender o apagar las guías en la pared y cuál capa está elegida. */
  'calibration:mapping': (req: { on: boolean; sel?: LayerSel | null }) => void;
  /** La pantalla avisa la forma de su ventana (para que el lienzo del celular calce). */
  'calibration:viewport': (size: { w: number; h: number }) => void;
  /** Elegir, crear, renombrar o borrar un montaje. */
  'calibration:montaje': (req: MontajeAction) => void;
  /** Borra la tabla de la noche. */
  'operator:resetNight': () => void;
  /** Datos del lugar de las últimas `days` noches (7 o 30). Con `clear`, los borra primero. */
  'operator:stats': (req: { days: number; clear?: boolean }, ack: (s: VenueSummary | null) => void) => void;
  /**
   * Música (D-096): la pantalla de este equipo o el operador abren el panel (arranca Sonora si
   * hace falta) y mandan órdenes. `ack` devuelve lo que suena después de la orden.
   */
  'music:open': (ack: (s: MusicState) => void) => void;
  'music:close': () => void;
  'music:order': (req: { order: MusicOrder; value?: number; q?: string }, ack?: (s: MusicState) => void) => void;
  /** Sonora web dentro de RASTER (D-108), solo la pantalla de este equipo: su dirección, y si además está la app. */
  'music:web': (ack: (r: { url: string | null; app: boolean }) => void) => void;
  /** Lo que suena en el marco de la pantalla (D-108); null: ya no hay. */
  'music:here': (s: MusicState | null) => void;
  /** Lanza un juego invitado en la sala. */
  'operator:guest': (req: { room: string; id: string }) => void;
  /** Torneo: armarlo con las mesas conectadas, jugar la próxima llave o cancelarlo. */
  'operator:tournament': (req: { room: string; action: 'create' | 'play' | 'cancel' }) => void;
  /** Torneo: dar una llave por ganada (la otra mesa no está). */
  'operator:walkover': (req: { room: string; matchId: string; winner: string }) => void;
  /** Un celular entra a una sala. */
  'player:join': (req: JoinRequest, ack: (res: JoinResponse) => void) => void;
  /** Un celular aprieta o suelta un botón. */
  'player:input': (msg: InputMessage) => void;
  /**
   * ORUGA: apuntar el cañón con el stick derecho o el mouse (los mandos y el teclado de la pantalla).
   * Ángulo en la pared, en radianes: 0 a la derecha, π/2 arriba, π a la izquierda. Es una intención:
   * el servidor decide la elevación y hacia dónde mira el tanque.
   */
  'player:aim': (angle: number) => void;
  /** ORUGA: cómo se ve su tanque (solo se ve, no cambia el juego). Se puede mandar en la sala o jugando. */
  'player:tank': (style: TankStyle) => void;
  /** Su tarjeta (D-067): avatar, marco, letra, fondo, entrada. El servidor la valida contra el catálogo. */
  'player:card': (card: PlayerCard) => void;
  /** Medición de ping: el servidor responde de inmediato. */
  ping: (ack: () => void) => void;
}

export interface ServerToClientEvents {
  /** Versión nueva de RASTER (D-119), a la pantalla de este equipo y al panel. */
  'update:state': (s: UpdateState) => void;
  /** Android: la app de este equipo abre el instalador del sistema con lo que ya se bajó. */
  'update:open': () => void;
  /** Tienda (D-032): cómo va una descarga. */
  'store:progress': (p: StoreProgress) => void;
  /** Cambió la lista de juegos (se bajó o se quitó uno). */
  'guests:update': (guests: GuestGame[]) => void;
  /** Estado de la sala, a la pantalla. */
  'room:snapshot': (snapshot: RoomSnapshot) => void;
  /** Las tarjetas de los jugadores de la sala, ya validadas. Solo cuando cambia una (nunca en cada tick). */
  'room:cards': (cards: Record<string, PlayerCard>) => void;
  /** Música (D-096): lo que suena, mientras alguien tiene el panel abierto o cambia la canción. */
  'music:state': (s: MusicState) => void;
  /** Una orden del operador para la música que suena en la pantalla (D-108). */
  'music:do': (req: { order: MusicOrder; value?: number; q?: string }) => void;
  /** Otra pestaña tomó este jugador; este control debe dejar de mandar. */
  'player:replaced': () => void;
  /** La sala ya no existe (el control debe volver a la entrada). */
  'room:closed': () => void;
  /** Foto de la partida de Estela, a la pantalla (una por despertar del bucle). */
  'estela:frame': (frame: EstelaFrame) => void;
  /** Foto de TRAZO (60 por segundo mientras se juega). */
  'trazo:frame': (frame: TrazoFrame) => void;
  /** ORUGA (D-072): foto de la partida de tanques. */
  'oruga:frame': (frame: OrugaFrame) => void;
  /** Qué tiene que mostrar este celular: botones y si está vivo, fuera o esperando. */
  'player:status': (status: PlayerStatus) => void;
  /** Vibrar con este patrón (ms), ej. [40] al arrancar, [300] al chocar. */
  'player:buzz': (pattern: number[]) => void;
  /** Insignias de este celular (D-099): al entrar y cada vez que gana una. */
  'player:badges': (badges: PlayerBadges) => void;
  /** El operador sacó a este jugador de la sala. */
  'player:kicked': () => void;
  /** Calibración del lugar, a las pantallas y al panel (al conectarse y cada vez que cambia). */
  'calibration:state': (state: CalibrationState) => void;
  /** A las pantallas: tomar la foto de la pared con su webcam (las marcas ya están prendidas). */
  'scan:capture': () => void;
  /** Al panel que lo pidió: la foto de la webcam ya enderezada, o por qué no se pudo. */
  'scan:webcam-result': (res: WebcamScan) => void;
  /** Mapping desde el celular: lo que se está arrastrando (sin guardar), a las pantallas. */
  'calibration:preview': (layout: CalibrationLayout | null) => void;
  /** RASTER VISUAL, a las pantallas y al panel (al conectarse y cada vez que cambia). */
  'visual:state': (state: VisualState) => void;
  /** Imágenes y artes del Estudio (a la pantalla y al panel). */
  'studio:state': (state: StudioState) => void;
  /** Tabla de la noche, a las pantallas (al conectarse y cada vez que cambia). */
  'night:table': (rows: NightRow[]) => void;
  /** A la pantalla de la sala: una partida terminó (la sube a la nube si la cuenta es Pro, D-061). */
  'match:result': (record: MatchRecord) => void;
  /** Juego invitado: un celular apretó o soltó un botón (la pantalla lo vuelve tecla). */
  'guest:input': (msg: { slot: number; action: Action; pressed: boolean }) => void;
  /**
   * Un celular apretó o soltó un botón (fuera de los juegos invitados). La pantalla lo usa solo en
   * el modo consola y con un menú abierto (catálogo, "¿Quién juega?", pausa…); en partida lo ignora.
   */
  'player:nav': (msg: { player: string; action: Action; pressed: boolean }) => void;
  /** El operador abre o cierra la prueba de retraso en la pared. */
  'lag:test': (on: boolean) => void;
  /** Estado de todas las salas, al panel del operador (unas 4 veces por segundo). */
  'operator:state': (state: OperatorState) => void;
  /** A la pantalla del anfitrión: otra pantalla pide entrar a su sala (D-085). */
  'screen:knock': (knock: ScreenKnock) => void;
  /** El pedido ya no está (lo respondieron en otro lado o se fue). */
  'screen:knockGone': (id: string) => void;
  /** A la pantalla que esperaba: la aceptaron (con su ficha para volver) o no. */
  'screen:approved': (res: { pairToken: string }) => void;
  'screen:denied': () => void;
}

// ─── Partidas (Etapa 1: Estela) ─────────────────────────────────────────────

export type GameId = 'estela' | 'trazo' | 'oruga';
/** 'invitado': un juego web de otra persona, mostrado en la pantalla (D-016). */
export type RoomMode = 'lobby' | GameId | 'invitado';

/** Estado de un celular: en la sala de espera, esperando la próxima partida, vivo o fuera. */
export type PlayerState = 'lobby' | 'waiting' | 'alive' | 'out';

export interface PlayerStatus {
  mode: RoomMode;
  state: PlayerState;
  /** La partida está en pausa. */
  paused: boolean;
  /** Texto extra para el celular (ej. "Tu llave: Semifinal contra Mesa 3"). */
  note?: string;
  /** Botones que muestra el control (Estela: solo izquierda y derecha). */
  buttons: Action[];
  /** Nombre de cada botón cuando el juego lo define (juegos invitados: "Saltar"). */
  labels?: Partial<Record<Action, string>>;
  /** El juego se juega mejor con gestos: tocar = A, deslizar = flechas (el celular deja elegir botones). */
  gestures?: boolean;
}

export type EstelaPhase = 'countdown' | 'playing' | 'roundOver' | 'matchOver';

export interface EstelaLineView {
  id: string;
  name: string;
  look: Look;
  x: number;
  y: number;
  angle: number;
  alive: boolean;
  inGap: boolean;
  /** Línea manejada por un bot (modo solitario). */
  bot?: boolean;
  /** Poderes activos. */
  turbo?: boolean;
  ghost?: boolean;
}

export type OrbKind = 'turbo' | 'fantasma' | 'borron';
export interface OrbView {
  id: number;
  kind: OrbKind;
  x: number;
  y: number;
}

/**
 * Modos de Estela (ESTELA.md): normal (un celular por mesa), fantasmas (las mesas eliminadas
 * sueltan orbes) y pareja (dos celulares por línea: uno gira a la izquierda y otro a la derecha).
 */
export type EstelaMode = 'normal' | 'fantasmas' | 'pareja';
export const ESTELA_MODES: readonly EstelaMode[] = ['normal', 'fantasmas', 'pareja'];

export type EstelaEventView =
  | { type: 'roundStart'; round: number }
  /** Modo fantasmas: una mesa eliminada soltó un orbe. */
  | { type: 'drop'; id: string; kind: OrbKind; x: number; y: number }
  /** Modo fantasmas: ese celular ya puede soltar otro orbe. */
  | { type: 'ghostReady'; id: string }
  | { type: 'go' }
  | { type: 'crash'; id: string; x: number; y: number }
  /** Rebotó en un objeto real de rebote (D-023). */
  | { type: 'bounce'; id: string; x: number; y: number }
  | { type: 'orb'; id: string; kind: OrbKind; x: number; y: number }
  | { type: 'roundWin'; id: string | null }
  | { type: 'matchWin'; id: string };

/** Un objeto real como obstáculo de Estela: sólido (choca) o de rebote. Puntos en unidades del campo. */
export interface EstelaObstacle {
  role: 'solido' | 'rebote';
  points: { x: number; y: number }[];
}

export interface EstelaFrame {
  phase: EstelaPhase;
  /** El operador pausó la partida. */
  paused: boolean;
  /** Segundos desde que empezó la fase. */
  time: number;
  round: number;
  rounds: number;
  /** Duración de la cuenta regresiva, en segundos. */
  countdown: number;
  /** Velocidad actual de las líneas (unidades/s), para anticipar el movimiento. */
  speed: number;
  /** Mundo de Estela (unidades). */
  width: number;
  height: number;
  trailWidth: number;
  lines: EstelaLineView[];
  /** Orbes en la pared. */
  orbs?: OrbView[];
  /**
   * Segmentos de estela nuevos, desde el índice `segmentStart` de la ronda.
   * Aplanados de a 5 números: x1, y1, x2, y2, índice de la línea en `lines`.
   * `segmentStart === 0` significa "borra todo y dibuja desde cero".
   */
  segmentStart: number;
  segments: number[];
  /** Tabla: rondas ganadas y puntos, de mejor a peor. */
  scores: { id: string; score: number; wins: number }[];
  roundWinner: string | null;
  matchWinner: string | null;
  /** Lo que pasó desde la foto anterior (choques, inicio de ronda, ganador). */
  events: EstelaEventView[];
}

// ─── Panel del operador (Etapa 2) ───────────────────────────────────────────

export interface OperatorPlayer {
  id: string;
  name: string;
  look: Look;
  connected: boolean;
}

export interface OperatorRoom {
  code: string;
  hasScreen: boolean;
  mode: RoomMode;
  paused: boolean;
  players: OperatorPlayer[];
  tournament: TournamentView | null;
  /** Nombre del juego invitado en pantalla (null si no hay). */
  guest: string | null;
  /** Modo de Estela elegido para la sala. */
  estelaMode: EstelaMode;
  /** Modo de TRAZO elegido para la sala (el panel; la pantalla elige el suyo al empezar). */
  trazoMode: TrazoMode;
  orugaMode?: 'vs' | 'equipos';
  /** Solo si hay partida. */
  game: null | {
    phase: EstelaPhase;
    round: number;
    rounds: number;
    scores: { id: string; score: number; wins: number }[];
    matchWinner: string | null;
    /** Bots de la partida (modo solitario), para mostrar su nombre y color. */
    bots?: { id: string; name: string; look: Look }[];
  };
  /** Solo si se juega TRAZO. */
  trazo?: null | {
    phase: TrazoPhase;
    wave: number;
    waves: number;
    heroes: { id: string; name: string; score: number; lives: number; alive: boolean }[];
    mode?: TrazoMode;
    vs?: { target: number; winner: string | null };
  };
}

export interface OperatorState {
  rooms: OperatorRoom[];
  night: NightRow[];
  /** Juegos invitados instalados. */
  guests: GuestGame[];
  /** Arranque del computador (D-081); null si RASTER no corre como app de computador. */
  startup: StartupSettings | null;
  /** Pantallas de otra red esperando que las acepten (D-085). */
  knocks: ScreenKnock[];
}

/** Versión nueva de RASTER (D-119): qué hay y cómo va. `nada`: no hay, o no se sabe. */
export interface UpdateState {
  current: string;
  version: string | null;
  phase: 'nada' | 'hay' | 'bajando' | 'lista' | 'error';
  pct: number;
  mb: number;
  error?: string;
  /** `abre`: la app abre el instalador. `guarda`: queda en Descargas para ponerla a mano (Linux). */
  how: 'abre' | 'guarda';
}

/** Cómo arranca RASTER en el computador (modo kiosco, D-081). */
export interface StartupSettings {
  /** Abrir RASTER solo al prender el computador. */
  atLogin: boolean;
  /** Entrar directo al Modo Fiesta (sin pasar por el Inicio). */
  fiesta: boolean;
}

/** Una mesa en la tabla de la noche (todas las partidas desde las 6 a. m.). */
/** Una partida terminada, para los resultados en la nube (modo online, D-061). */
export interface MatchRecord {
  game: GameId;
  /** Cuándo terminó (ISO). */
  at: string;
  players: { name: string; points: number; roundWins: number; won: boolean }[];
}

/** Datos del lugar para el dueño (panel del operador): las últimas noches, sin nombres. */
/** Órdenes para Sonora (D-096). `poner` busca `q` y toca lo primero (solo Sonora web, D-108). */
export type MusicOrder = 'pausa' | 'siguiente' | 'anterior' | 'volumen' | 'mostrar' | 'esconder' | 'poner';

/** Lo que suena en Sonora (D-096). `available: false`: no hay Sonora o no arrancó. */
export interface MusicState {
  available: boolean;
  /** No hay Sonora en este equipo (Android, navegador, o RASTER_MUSICA=0). */
  missing?: boolean;
  title: string | null;
  artists: string | null;
  /** Portada (https), o null. */
  cover: string | null;
  playing: boolean;
  positionMs: number;
  durationMs: number;
  /** 0 a 1. */
  volume: number;
  muted: boolean;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface VenueSummary {
  /** De la más vieja a la más nueva (solo noches con algo). */
  nights: { night: string; matches: number; players: number }[];
  matches: number;
  players: number;
  /** Celulares que ya habían venido otra noche. */
  returning: number;
  byGame: { game: string; matches: number }[];
  /** Partidas por hora del reloj (0–23), sumadas en el período. */
  hours: number[];
  peakHour: number | null;
}

export interface NightRow {
  name: string;
  look: Look;
  matches: number;
  matchWins: number;
  roundWins: number;
  points: number;
}

// ─── Torneo por llaves (Etapa 2) ────────────────────────────────────────────

export interface TournamentMatchView {
  id: string;
  a: string | null;
  b: string | null;
  winner: string | null;
}

export interface TournamentView {
  rounds: { name: string; bestOf: number; matches: TournamentMatchView[] }[];
  /** Nombre y look de cada mesa del torneo (aunque después se desconecte). */
  players: Record<string, { name: string; look: Look }>;
  /** Llave que se está jugando ahora. */
  current: string | null;
  /** Próxima llave por jugar. */
  next: string | null;
  champion: string | null;
}

// ─── Calibración (Etapa 3a) ─────────────────────────────────────────────────

/** Esquina en coordenadas de la ventana de la pantalla, de 0 a 1 (sirve para cualquier resolución). */
export interface NormPoint {
  x: number;
  y: number;
}

/** Arriba-izquierda, arriba-derecha, abajo-derecha, abajo-izquierda. */
export type NormQuad = [NormPoint, NormPoint, NormPoint, NormPoint];

export interface CalibrationState {
  /** Lugar (bar, casa…): cada uno guarda su calibración. */
  venue: string;
  /** null = sin calibrar (la imagen ocupa la ventana tal cual). */
  corners: NormQuad | null;
  /** Mostrar el patrón de prueba (cuadrícula, colores, zona segura). */
  pattern: boolean;
  /** Escaneo (Etapa 9): mostrando las marcas para la foto. Pasajero, no se guarda. */
  scan?: boolean;
  /** Modo calibrar: la pantalla muestra las 4 esquinas para arrastrarlas. */
  editing: boolean;
  /** Efectos retro de fondo (D-015). Se apagan en computadores lentos; se guarda por lugar. */
  effects: boolean;
  /** Máscaras (Etapa 3b): polígonos en negro, en coordenadas de la ventana (0–1). Tapan lo que no es superficie. */
  masks: NormPoint[][];
  /** Caras extra (Etapa 3b, D-021): cada superficie con su nombre y sus 4 esquinas. La pared es `corners`. */
  faces: CalibrationFace[];
  /** Objetos reales trazados (D-023, D-029): repisas, cuadros, la barra… Los juegos los usan como nivel. */
  objects: CalibrationObject[];
  /** Malla curva de la pared (Etapa 3c): 8×8 puntos en coordenadas del escenario (0–1). null = plana. */
  mesh?: NormPoint[] | null;
  /** Medidas reales de la pared (mapa del espacio, D-033). null = sin medir. */
  escala: SpaceScale | null;
  /** Objetos 3D medidos (Etapa 7, D-048): caja en cm y matriz del proyector, para sombras y relieve. */
  solids?: CalibrationSolid[];
  /** Recortes con forma (D-053): tapan luz como las máscaras, pero se mueven por sus 4 esquinas. */
  cuts?: CalibrationCut[];
  /** Forma de la ventana de la pantalla (ancho / alto), para que el lienzo del celular calce. Pasajero. */
  aspecto?: number;
  /** Se está mapeando desde el celular: la pared muestra bordes, puntos y cuadrícula. Pasajero. */
  mapping?: boolean;
  /** La capa elegida en el celular (se resalta en la pared). Pasajero. */
  mapSel?: LayerSel | null;
  /** Montaje activo (D-029): cada lugar puede guardar varios (pared del fondo, tarima del viernes…). */
  montaje: string;
  /** Todos los montajes del lugar, en orden. */
  montajes: MontajeInfo[];
}

export interface MontajeInfo {
  id: string;
  name: string;
}

/** Qué es un objeto para los juegos (D-023). */
export type ObjectRole = 'plataforma' | 'muro' | 'peligro' | 'rebote' | 'decorativo';
export const OBJECT_ROLES: readonly ObjectRole[] = ['plataforma', 'muro', 'peligro', 'rebote', 'decorativo'];
export const OBJECT_ROLE_NAME: Record<ObjectRole, string> = {
  plataforma: 'Plataforma',
  muro: 'Muro',
  peligro: 'Peligro',
  rebote: 'Rebote',
  decorativo: 'Decorativo',
};

/** Un objeto real de la pared, trazado como rectángulo o forma libre (en coordenadas de la ventana, 0–1). */
export interface CalibrationObject {
  id: string;
  name: string;
  role: ObjectRole;
  /** 'rect': 4 puntos (se edita como caja); 'libre': de 3 a 32 puntos. */
  shape: 'rect' | 'libre';
  points: NormPoint[];
  /** Qué es (mapa del espacio, D-033). Sin esto se adivina por el nombre. */
  clase?: ObjectClass;
}

/** Todo lo que se dibuja de un montaje (para deshacer, rehacer y salir sin guardar de una vez). */
export interface CalibrationLayout {
  corners: NormQuad | null;
  faces: CalibrationFace[];
  masks: NormPoint[][];
  objects: CalibrationObject[];
  /** Malla curva de la pared (Etapa 3c). null o ausente = plana. */
  mesh?: NormPoint[] | null;
  /** Medidas reales de la pared (mapa del espacio, D-033). null o ausente = sin medir. */
  escala?: SpaceScale | null;
  /** Objetos 3D medidos (Etapa 7). Ausente = quedan como estaban. */
  solids?: CalibrationSolid[];
  /** Recortes con forma (D-053). Ausente = quedan como estaban. */
  cuts?: CalibrationCut[];
}

/**
 * Un objeto 3D medido con el asistente (Etapa 7, D-048): una caja de w × h × d cm y la matriz
 * del proyector (3×4, por filas) que lleva sus puntos (cm) a la ventana (0–1). Sus caras visibles
 * son caras normales que empiezan con `${name} · `; si se borran todas, el objeto ya no se usa.
 */
export interface CalibrationSolid {
  name: string;
  w: number;
  h: number;
  d: number;
  P: number[];
  /**
   * Solo si el objeto vino de un modelo con forma propia (D-087): su envolvente (x, y, z en cm,
   * seguidos; hasta 64 puntos) para que la sombra tenga su forma, y hacia dónde mira cada una de
   * sus caras (`${name} · Cara k` usa los 3 números desde 3·(k−1)). Sin esto, es una caja.
   */
  hull?: number[];
  normales?: number[];
}

/** Acciones sobre los montajes del lugar. */
export type MontajeAction =
  | { action: 'select'; id: string }
  | { action: 'new'; name?: string; copy?: boolean }
  | { action: 'rename'; id: string; name: string }
  | { action: 'delete'; id: string };

/** Formas de la biblioteca del mapping (D-053). */
export type LayerShape = 'rect' | 'circulo' | 'triangulo' | 'rombo' | 'libre';
/**
 * Qué muestra una capa (D-053). 'auto' es lo de siempre: negro, la luz que gira con RASTER VISUAL
 * prendido y el dibujo de los juegos de volumen (TRAZO).
 */
export type LayerContent = 'auto' | 'negro' | 'visuales' | 'arte';

/** Una cara de un volumen (frente o costado de una caja, una barra…): una capa del mapping. */
export interface CalibrationFace {
  name: string;
  corners: NormQuad;
  /** Pared o mesa (mapa del espacio, D-033). Sin esto se adivina por el nombre. */
  orientacion?: Orientation;
  /** Forma dentro de sus 4 esquinas (D-053). Sin esto, rectángulo. */
  forma?: LayerShape;
  /** Solo forma 'libre': el contorno dentro de la cara (0–1, antes de deformar), de 3 a 32 puntos. */
  contorno?: NormPoint[];
  /** Qué muestra (D-053). Sin esto, 'auto'. */
  contenido?: LayerContent;
  /** Si muestra un arte: el id del arte del Estudio. */
  arte?: string;
}

/** Qué está elegido en el editor del celular: la pared, una capa (cara) o un recorte. */
export interface LayerSel {
  kind: 'pared' | 'capa' | 'recorte';
  index: number;
}

/** Un recorte con forma (D-053): deja en negro lo que cubre. */
export interface CalibrationCut {
  forma: LayerShape;
  corners: NormQuad;
  /** Solo forma 'libre': el contorno dentro de sus esquinas (0–1), de 3 a 32 puntos. */
  contorno?: NormPoint[];
}

// ─── Tienda de juegos (D-032) ───────────────────────────────────────────────

/** Un juego del catálogo de la tienda (catalogo.json). */
export interface StoreGame {
  id: string;
  name: string;
  author?: string;
  version: string;
  description: string;
  /** Ej. "1 jugador", "1 a 4 jugadores". */
  players: string;
  /** Tamaño del paquete en bytes. */
  size: number;
  /** Huella SHA-256 del paquete (se revisa antes de instalar). */
  sha256: string;
  /** Nombre del .zip, al lado del catálogo. */
  file: string;
}

/** Un juego de la tienda con la versión instalada (null si no está). */
export interface StoreItem extends StoreGame {
  installed: string | null;
}

/**
 * Una app de la tienda que viene con RASTER (no se baja): hoy Sonora, la música (D-096, D-097).
 * `ready`: está en este equipo y se puede abrir.
 */
export interface StoreApp {
  id: string;
  name: string;
  author?: string;
  description: string;
  ready: boolean;
}

export interface StoreList {
  games: StoreItem[];
  /** Apps que vienen con RASTER (D-097). */
  apps?: StoreApp[];
  /** Lo que ya está bajado (también sin internet). */
  installed: { id: string; name: string; version: string }[];
  /** Sin internet o el catálogo no se pudo leer: los juegos bajados funcionan igual. */
  error?: string;
  offline?: boolean;
}

/** Cómo va una descarga. */
export interface StoreProgress {
  id: string;
  state: 'bajando' | 'instalando' | 'listo' | 'error' | 'quitado';
  pct: number;
  error?: string;
}

// ─── Juegos invitados (D-016) ───────────────────────────────────────────────

/** Un botón del celular y la tecla que aprieta dentro del juego. */
export interface GuestButton {
  action: Action;
  /** KeyboardEvent.code, ej. "Space", "ArrowLeft", "KeyX". */
  code: string;
  /** KeyboardEvent.key, ej. " ", "ArrowLeft", "x". */
  key: string;
  label: string;
}

/** raster.json de un juego invitado (apps/screen/public/invitados/<id>/raster.json). */
export interface GuestGame {
  id: string;
  /** "tienda": bajado de la tienda (se sirve en /juegos/<id>/); si no, viene con RASTER (/invitados/<id>/). */
  source?: 'tienda';
  name: string;
  author?: string;
  /** Archivo que abre el juego, relativo a su carpeta (normalmente index.html). */
  entry: string;
  /** Cuántos celulares lo controlan a la vez (el resto espera). */
  players: number;
  buttons: GuestButton[];
  /** Control por gestos en el celular (tocar = A; deslizar = flechas). */
  gestures?: boolean;
  /**
   * Mando completo (opcional): qué tecla (KeyboardEvent.code) aprieta cada botón del mando.
   * Sin esto, el mando usa los mismos botones que el celular. Select queda para RASTER (catálogo).
   */
  pad?: Partial<Record<GuestPadButton, string>>;
  /**
   * El juego lee el mando por su cuenta: RASTER le manda cada botón con el evento
   * `raster-pad` (detail: { button, pressed }) en su ventana, sin traducirlo a teclas.
   * Así el juego usa su propia distribución (B = volver en los menús, impulso al jugar…).
   */
  padEvents?: boolean;
  /** El juego dibuja sus propios controles en la pantalla táctil: RASTER no le pone encima la cruz ni los botones. */
  touch?: boolean;
  /** Cómo se juega, en una línea (la muestra el menú de pausa de RASTER). Máx. 200 letras. */
  controls?: string;
}

/** Botones del mando que un juego invitado puede usar (Select es de RASTER: vuelve al catálogo). */
export type GuestPadButton = Action | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'lt' | 'rt' | 'start';
export const GUEST_PAD_BUTTONS: readonly GuestPadButton[] = ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'start'];

/** KeyboardEvent.key que corresponde a un KeyboardEvent.code ("KeyX" → "x", "Space" → " "). */
export function keyForCode(code: string): string {
  if (code === 'Space') return ' ';
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) return letter[1]!.toLowerCase();
  const digit = /^Digit([0-9])$/.exec(code);
  if (digit) return digit[1]!;
  if (/^(Shift|Control|Alt|Meta)(Left|Right)$/.test(code)) return code.replace(/(Left|Right)$/, '');
  return code; // ArrowUp, Enter, Escape, Tab… se llaman igual
}

// ─── TRAZO (docs/juegos/TRAZO.md) ───────────────────────────────────────────

/** Armas de los héroes (2026-12-14: sin lanza ni maza; con pistolas, escopeta, subfusil, bazuca y granadas). */
export type TrazoWeapon = 'espada' | 'arco' | 'pistola' | 'escopeta' | 'subfusil' | 'bazuca' | 'granada';
/** Lo que vuela: flecha, bala, perdigón, cohete (explota al tocar) y granada (rebota y explota). */
export type TrazoShotKind = 'flecha' | 'bala' | 'perdigon' | 'cohete' | 'granada';
/** Sombras: desde el 2026-12-14 también la saltarina (salta encima) y la voladora (flota y se lanza en picada). */
export type TrazoFoeKind = 'sombra' | 'arquera' | 'bruto' | 'saltarina' | 'voladora';
/** Bioma: cambia por tramo de oleadas (1–3 ciudad, 4–6 bosque, 7–10 fundición). */
export type TrazoBiome = 'ciudad' | 'bosque' | 'fundicion';
/** Cosas del mundo que estorban (una por bioma): escombro que cae, tronco que rueda, chorro de fuego. */
export type TrazoObstacleKind = 'escombro' | 'tronco' | 'llama';
/** En VS, 'wave' es una ronda en juego y 'rest' el respiro entre rondas. */
export type TrazoPhase = 'intro' | 'wave' | 'rest' | 'won' | 'lost';
/** coop: todos contra las sombras; vs: todos contra todos, por rondas (D-071). */
export type TrazoMode = 'coop' | 'vs';

/** Una superficie del juego: la pared o una cara (D-021). */
export interface TrazoPlaneView {
  name: string;
  /** Esquinas normalizadas (0–1): x1, y1, x2, y2, x3, y3, x4, y4 (arriba-izq en sentido horario). */
  quad: number[];
  /** Tamaño en unidades del juego (≈ píxeles de una imagen de 1920×1080). */
  w: number;
  h: number;
  /** Plataformas: x1, y1, x2, y2 de cada una, seguidas. */
  ledges: number[];
  /** Muros sólidos (torres): x1, arriba, x2, abajo de cada uno, seguidos. */
  blocks: number[];
  /** Peligros (quitan una vida): x1, arriba, x2, abajo de cada uno, seguidos. */
  hazards?: number[];
  /** Resortes (lanzan hacia arriba; también están en `ledges`): x1, y1, x2, y2 de cada uno. */
  springs?: number[];
  /** Objetos reales del montaje que se usan, para dibujarlos: papel y contorno (x, y seguidos). */
  shapes?: { role: string; pts: number[] }[];
}

export interface TrazoBodyView {
  id: string;
  plane: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: 1 | -1;
  ground: boolean;
}

export interface TrazoHeroView extends TrazoBodyView {
  name: string;
  look: Look;
  weapon: TrazoWeapon;
  /** Segundos desde que atacó (-1 si hace mucho). */
  atk: number;
  combo: number;
  lives: number;
  score: number;
  kills: number;
  alive: boolean;
  /** Parpadea: recién vuelto, no le pegan. */
  inv: boolean;
  /** Hacia dónde apunta el brazo del arma (radianes; negativo = hacia arriba), con su vaivén y el retroceso. */
  aim: number;
  /** Balas que le quedan (-1 = sin límite). */
  ammo: number;
  /** Balas con las que viene el arma que tiene en la mano (-1 = sin límite). */
  ammoMax?: number;
  /** VS: rondas ganadas. */
  wins?: number;
}

export interface TrazoFoeView extends TrazoBodyView {
  kind: TrazoFoeKind;
  hp: number;
  /** Vida con la que llegó: si es más de 1, la pantalla pinta sus rayitas de vida (D-098). */
  maxHp: number;
  /** Preparando el golpe: 0 a 1 (-1 = no). */
  windup: number;
  /** Trazándose al aparecer: 0 a 1 (1 = listo). */
  spawn: number;
  scale: number;
}

/** Un obstáculo en la pared: primero avisa (warn de 0 a 1), después cae, rueda o quema. */
export interface TrazoObstacleView {
  id: number;
  kind: TrazoObstacleKind;
  plane: number;
  /** Centro del escombro o del tronco; base del fuego. */
  x: number;
  y: number;
  vx: number;
  r: number;
  /** Aviso: 0 a 1 (1 = ya está activo). */
  warn: number;
  /** Segundos activo (0 mientras avisa). */
  age: number;
  /** Fuego: cuántos segundos quema. */
  burn?: number;
}

export type TrazoEventView =
  | { type: 'wave'; n: number }
  | { type: 'swing'; id: string; weapon: TrazoWeapon }
  | { type: 'hit'; plane: number; x: number; y: number; foe: boolean }
  | { type: 'kill'; id: string; kind: TrazoFoeKind; plane: number; x: number; y: number; vx: number; face: 1 | -1; by: string }
  | { type: 'heroDown'; id: string; plane: number; x: number; y: number; vx: number; face: 1 | -1 }
  | { type: 'heroBack'; id: string }
  | { type: 'transfer'; id: string; at: { x: number; y: number } }
  | { type: 'pickup'; id: string; weapon: TrazoWeapon }
  /** Se le acabaron las balas: vuelve a la espada. */
  | { type: 'empty'; id: string; weapon: TrazoWeapon }
  /** Explosión (cohete o granada): centro en la superficie y radio. */
  | { type: 'blast'; plane: number; x: number; y: number; r: number }
  /** Un pedazo de repisa pintada se rompe y cae (D-076). */
  | { type: 'break'; plane: number; x1: number; x2: number; y: number }
  | { type: 'life'; id: string }
  /** Un obstáculo empieza: el escombro se suelta, el tronco rueda, el fuego sale. */
  | { type: 'obstacle'; kind: TrazoObstacleKind; plane: number; x: number; y: number }
  /** El escombro toca el piso o el tronco se rompe contra un muro. */
  | { type: 'crash'; kind: TrazoObstacleKind; plane: number; x: number; y: number }
  /** VS: terminó la ronda n; `winner` null = empate (cayeron todos a la vez). */
  | { type: 'round'; n: number; winner: string | null }
  /** En VS, `winner` es quien ganó la partida. */
  | { type: 'won'; winner?: string }
  | { type: 'lost' };

export interface TrazoFrame {
  phase: TrazoPhase;
  /** Segundos desde que empezó la fase. */
  phaseTime: number;
  time: number;
  paused: boolean;
  /** En VS, `wave` es la ronda. */
  wave: number;
  waves: number;
  mode: TrazoMode;
  /** VS: rondas para ganar la partida, quién ganó la última ('' = empate) y quién la partida. */
  vs?: { target: number; roundWinner: string | null; winner: string | null; rest: number };
  biome: TrazoBiome;
  /** Tamaño de la imagen entera en unidades del juego (los eventos con punto "at" usan estas unidades). */
  proj: { w: number; h: number };
  planes: TrazoPlaneView[];
  heroes: TrazoHeroView[];
  foes: TrazoFoeView[];
  /** Lo que vuela. `by`: id de quien lo disparó (para su color). */
  arrows: { id: number; plane: number; x: number; y: number; vx: number; vy: number; foe: boolean; kind: TrazoShotKind; by: string }[];
  /** Armas tiradas; `left`: segundos que le quedan antes de desaparecer. */
  drops: { id: number; plane: number; x: number; y: number; weapon: TrazoWeapon; left?: number }[];
  obstacles: TrazoObstacleView[];
  events: TrazoEventView[];
}

// ─── ORUGA (D-072): tanques 2D sobre el montaje ─────────────────────────────

export type OrugaPhase = 'intro' | 'play' | 'rest' | 'over';

/** Armas de ORUGA: el cañón y las que traen las cajas. */
export type OrugaWeapon = 'canon' | 'racimo' | 'rebote' | 'taladro' | 'mortero' | 'mina' | 'rayo';
/** Poderes de ORUGA (B): se guarda uno a la vez. */
export type OrugaPower = 'escudo' | 'turbo' | 'reparar' | 'doble' | 'ancla';

export type OrugaEventView =
  | { type: 'round'; n: number }
  | { type: 'fire'; id: string; x: number; y: number; power: number; weapon: OrugaWeapon }
  /** El racimo se abre; el rebote pega y vuelve; el taladro entra en la tierra; una mina queda puesta. */
  | { type: 'split'; x: number; y: number }
  | { type: 'bounce'; x: number; y: number }
  | { type: 'drill'; x: number; y: number }
  | { type: 'mine'; x: number; y: number }
  /** El rayo pega: la línea entera, de la boca del cañón al borde. */
  | { type: 'beam'; x: number; y: number; x2: number; y2: number; by: string }
  /** Cae una caja; alguien la junta. */
  | { type: 'crate'; x: number }
  | { type: 'pickup'; id: string; weapon?: OrugaWeapon; power?: OrugaPower }
  /** Alguien usa su poder; el escudo de alguien aguanta un golpe y se rompe. */
  | { type: 'power'; id: string; power: OrugaPower }
  | { type: 'shield'; id: string }
  /** B sin poder: cambió entre el cañón y el arma de caja (`weapon`: la que quedó en uso). */
  | { type: 'swap'; id: string; weapon: OrugaWeapon }
  /** Explosión: centro y radio del cráter (la tierra se resta en la pantalla con esto). */
  | { type: 'crater'; x: number; y: number; r: number }
  | { type: 'hit'; id: string; damage: number }
  | { type: 'destroyed'; id: string; by: string | null; x: number; y: number }
  | { type: 'roundOver'; n: number; winner: string | null }
  | { type: 'over'; winner: string }
  /** Muerte súbita: el agua empieza a subir. */
  | { type: 'sudden' };

export interface OrugaTankView {
  id: string;
  name: string;
  look: Look;
  /** Lo maneja la máquina. */
  bot?: boolean;
  x: number;
  y: number;
  vx: number;
  face: 1 | -1;
  ground: boolean;
  hp: number;
  alive: boolean;
  /** Elevación del cañón (radianes, 0 = horizontal hacia donde mira). */
  aim: number;
  /** Cómo se ve (casco, cañón, orugas, calcomanía): lo eligió el jugador. */
  style?: TankStyle;
  /** Barra de fuerza mientras carga (0 a 1), o -1. */
  power: number;
  weapon: OrugaWeapon;
  /** Disparos que le quedan del arma (0 con el cañón, que no se acaba). */
  ammo: number;
  /** Poder guardado (B), o null; y los que están activos. */
  perk: OrugaPower | null;
  shield: boolean;
  anchor: boolean;
  turbo: boolean;
  /** El arma de caja guardada (B la vuelve a sacar). */
  stash: { weapon: OrugaWeapon; ammo: number } | null;
  double: boolean;
  wins: number;
  kills: number;
  score: number;
}

export interface OrugaFrame {
  phase: OrugaPhase;
  phaseTime: number;
  paused: boolean;
  round: number;
  /** Rondas para ganar la partida. */
  target: number;
  roundWinner: string | null;
  winner: string | null;
  /** Por ahora se juega en la pared (las caras de la caja vienen después). */
  plane: TrazoPlaneView;
  hp: number;
  /** Muerte súbita: alto del agua en la pared (falta = sin agua). */
  water?: number;
  /** "Juntos contra la máquina": las personas contra los bots. */
  teams?: boolean;
  /**
   * Tierra: el alto de arriba en cada columna (cada `col` unidades). Viaja solo cuando cambia
   * (versión nueva) y cada tanto por si una pantalla llegó tarde; si no viene, sigue la última.
   */
  groundVersion: number;
  ground?: number[];
  col: number;
  tanks: OrugaTankView[];
  /** Lo que vuela. `kind`: el arma (o 'bolita', lo que suelta el racimo); `drill`: el taladro va por adentro de la tierra. */
  shells: { id: number; x: number; y: number; vx: number; vy: number; by: string; kind: OrugaWeapon | 'bolita'; drill?: boolean }[];
  crates: { id: number; x: number; y: number; landed: boolean; weapon?: OrugaWeapon; power?: OrugaPower }[];
  /** Minas puestas; `armed` cuando ya explotan al pasar. */
  mines: { id: number; x: number; y: number; armed: boolean; by: string }[];
  /** Rayos avisando: la línea fina y cuánto falta (0 a 1). */
  beams: { id: number; x: number; y: number; dx: number; dy: number; warn: number; by: string }[];
  events: OrugaEventView[];
}
