// Modos de RASTER (D-019): cada modo es una experiencia distinta.
//
//   inicio  → pantalla de entrada: Jugar (consola), Modo Fiesta, Cuenta (próximamente), Salir.
//   consola → casa y amigos: catálogo de juegos; se juega con mandos, teclado, mouse o celulares.
//   fiesta  → la pared de un bar o un evento: afiche con QR, mesas, panel del operador, torneo.
//             Antes se llamaba "bar"; el dueño pidió un nombre más comercial (2026-12-04).
//
// Se puede entrar directo con ?modo=fiesta (o ?modo=bar, el nombre viejo) o ?modo=consola.
//
// Entradas en consola:
//   - Celulares: como siempre (QR).
//   - Mandos y teclado: en el menú navegan; en Estela juegan como un jugador más (cada uno abre
//     su propia conexión al servidor, igual que un celular: el servidor sigue mandando).
//   - Juegos invitados: el teclado y el mouse le llegan directo al juego; los mandos se
//     traducen a las teclas del juego aquí mismo.
//   - Volver al catálogo: Select del mando, Esc (en un juego invitado, mantener Esc).
//   - Pausa: Start del mando o P del teclado abre el menú de pausa (seguir, volver a empezar,
//     ajustar la proyección, catálogo, inicio). En un juego invitado con mando propio
//     (raster.json "pad"), Start es la pausa del juego.

import { io, type Socket } from 'socket.io-client';
import { cardOf } from '../card/cards.ts';
import { ACTIONS, controllerTyped, cycleTank, DEFAULT_TANK, sanitizeTank, TANK_PARTS, type TankStyle } from '@raster/shared';
import type {
  Action,
  ClientToServerEvents,
  GuestGame,
  GuestPadButton,
  PlayerView,
  RoomMode,
  RoomSnapshot,
  ServerToClientEvents,
  StoreProgress,
  UpdateState,
} from '@raster/shared';
import { noticesFor, TEAM_COLOR_VAR, type Notice } from '@raster/shared';
import { markSeen, wasSeen } from '../net/notices.ts';
import { LagTest } from './lag-test.ts';
import { KnockPrompt } from './knock.ts';
import { orugaPadAction, Pads, TRAZO_KEYS, trazoPadAction, type PadButton, type PadInfo } from '../input/pads.ts';
import { TOUCH_PAD, TouchPad, wantsTouchPad } from '../input/touch-pad.ts';
import { PauseMenu, type PauseItem } from './pause.ts';
import { GAME_LOOKS } from './game-art.ts';
import { ModeCards } from './mode-cards.ts';
import { StoreView } from './store.ts';
import { Lineup, type LineupDevice } from './lineup.ts';

export type AppMode = 'inicio' | 'consola' | 'fiesta';
type Sock = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface ModesOptions {
  serverUrl: string;
  socket: () => Sock | null;
  /** Manda una tecla del juego invitado (según sus botones) dentro del marco. */
  guestKey: (action: Action, pressed: boolean) => void;
  /** Mando completo en un juego invitado (raster.json "pad"): true si el juego usa ese botón. */
  guestPad?: (button: GuestPadButton, pressed: boolean) => boolean;
  /** Abre el ajuste de la proyección (calibración). */
  calibrate?: () => void;
  /** Sonido de la pantalla (el menú de pausa lo prende y lo apaga). */
  sound?: { readonly muted: boolean; setMuted(muted: boolean): void };
  /** Modo liviano (aparatos débiles), se cambia en la pausa. */
  lite?: { readonly on: boolean; set(on: boolean): void };
  guestFrame: HTMLIFrameElement;
  /** QR del control (SVG) para una dirección. */
  qr: (url: string) => string;
  onChange?: (mode: AppMode) => void;
  /** Si en la sala del Modo Fiesta se está viendo un arte o una visual (tapa la sala de espera). */
  visualShowing?: () => boolean;
  /** Apaga lo que se proyecta (arte o visuales) y deja ver la sala de espera con su QR. */
  stopVisual?: () => void;
  /** Mientras se calibra, las teclas son de la calibración. */
  blocked?: () => boolean;
  /** Vuelve a mirar los avisos (D-181); false si no se pudo. */
  checkNotices?: () => Promise<boolean>;
  /** Abre la ventana de cuenta (D-027). */
  openAccount?: () => void;
  /** Abre la comunidad (D-063). */
  openCommunity?: () => void;
  /** Abre Arte, el Estudio en la pantalla (D-065). */
  openArt?: () => void;
  /** Abre la música, Sonora (D-096), desde la tienda (D-097). */
  openMusic?: () => void;
  /** Abre "Con un amigo" (VPN, D-074). Sin esto, la tarjeta no sale. */
  openVpn?: () => void;
  /** Antes que todo: si devuelve true, el botón ya se usó (el editor de superficies). */
  padHook?: (button: PadButton, pressed: boolean, finger: boolean) => boolean;
  /** ORUGA: el ángulo desde el cañón del tanque de ese jugador hasta un punto de la pantalla (mouse). */
  orugaAim?: (clientX: number, clientY: number, playerId: string) => number | null;
  /** Montajes guardados del lugar (para "¿Sobre qué montaje?" al abrir un juego de volumen). */
  montajes?: () => { list: { id: string; name: string }[]; current: string } | null;
}

interface CatalogItem {
  id: string; // 'estela' o el id del invitado
  name: string;
  players: string;
  blurb: string;
  author?: string;
  min: number;
}

/** El juego que abre el catálogo (pedido del dueño, 2026-12-28), antes que los propios. */
const LEAD = 'derrape';
/** El segundo, justo debajo. Después van los propios y los demás invitados por nombre, como los manda el servidor. */
const NEXT = 'pulso';

/** DAKART sin bajar: su cuadro ya está de primero y lleva a la Tienda. */
const DAKART_TO_GET: CatalogItem = {
  id: LEAD,
  name: 'DAKART (beta)',
  players: 'Bájalo en la Tienda',
  blurb: 'Rally del desierto, solo o multijugador.',
  min: 0,
};

const ESTELA: CatalogItem = {
  id: 'estela',
  name: 'SLATER.IO',
  players: '1 a 6, misma pantalla',
  blurb: 'Cada uno deja una estela de luz. Choca y quedas fuera. Solo: contra bots.',
  min: 1,
};

/** Tarjeta "Con un amigo" (D-074): jugar con alguien de otra casa por una VPN. */
const AMIGO: CatalogItem = {
  id: 'amigo',
  name: 'Con un amigo',
  players: 'Por VPN',
  blurb: 'Alguien de otra casa entra a esta partida desde su pared, o tú a la suya.',
  min: 0,
};

/** Tarjeta de la tienda (D-032): al final del catálogo. */
const TIENDA: CatalogItem = {
  id: 'tienda',
  name: 'Tienda',
  players: 'Más juegos',
  blurb: 'Baja juegos nuevos. Después se juegan sin internet.',
  min: 0,
};

const TRAZO: CatalogItem = {
  id: 'trazo',
  name: 'STICKBRAWL',
  players: '1 a 4, misma pantalla',
  blurb: 'Un stickman con armas contra sombras. Camina por la pared y por las caras de una caja.',
  min: 1,
};

/** ORUGA (D-072): primera versión, un cañón; las armas, los poderes y los bots vienen después. */
const ORUGA: CatalogItem = {
  id: 'oruga',
  name: 'TANKS TANKS',
  players: '1 a 4, misma pantalla',
  blurb: 'Tanques que se disparan en arco y rompen la tierra. Gana el primero en ganar 3 rondas.',
  min: 1,
};

/** Teclado: dos jugadores en el mismo teclado (flechas + Enter, y WASD + Espacio). */
const KEY_ACTIONS: Record<string, [slot: 0 | 1, action: Action]> = {
  ArrowUp: [0, 'up'],
  ArrowDown: [0, 'down'],
  ArrowLeft: [0, 'left'],
  ArrowRight: [0, 'right'],
  Enter: [0, 'a'],
  ShiftRight: [0, 'a'],
  KeyW: [1, 'up'],
  KeyS: [1, 'down'],
  KeyA: [1, 'left'],
  KeyD: [1, 'right'],
  Space: [1, 'a'],
};

/** Cómo se llama un mando en "¿Quién juega?" ("Xbox 1", o "En pantalla" el táctil). */
function padName(info: PadInfo): string {
  return info.index === TOUCH_PAD ? 'En pantalla' : `${info.kind} ${info.index + 1}`;
}

/** Un jugador local (teclado o mando) conectado al servidor como si fuera un celular. */
class LocalPlayer {
  private sock: Sock | null = null;
  private held = new Set<Action>();
  /** El id que le dio el servidor (para mostrar su color en "¿Quién juega?"). */
  playerId = '';

  constructor(
    readonly label: string,
    private readonly url: string,
  ) {}

  join(roomCode: string): void {
    if (this.sock) return;
    const sock: Sock = (this.sock = io(this.url, { transports: ['websocket'], forceNew: true }));
    sock.on('connect', () =>
      sock.emit('player:join', { roomCode, name: this.label }, (res) => {
        if (res.ok) this.playerId = res.playerId;
        if (res.ok && this.tankStyle) sock.emit('player:tank', this.tankStyle);
      }),
    );
  }

  get joined(): boolean {
    return !!this.sock;
  }

  /** ORUGA: cómo se ve su tanque (se manda ya, y otra vez si se reconecta). */
  private tankStyle: TankStyle | null = null;
  tank(style: TankStyle): void {
    this.tankStyle = style;
    if (this.sock?.connected) this.sock.emit('player:tank', style);
  }

  input(action: Action, pressed: boolean): void {
    if (!this.sock?.connected) return;
    if (pressed === this.held.has(action)) return;
    if (pressed) this.held.add(action);
    else this.held.delete(action);
    this.sock.emit('player:input', { action, pressed });
  }

  /** ORUGA: apuntar a un ángulo (stick derecho o mouse). Como mucho cada 33 ms; el último siempre llega. */
  aim(angle: number): void {
    if (!this.sock?.connected) return;
    this.aimWant = angle;
    if (this.aimTimer) return;
    const send = () => {
      if (this.aimWant === null) {
        this.aimTimer = 0;
        return;
      }
      this.sock?.emit('player:aim', this.aimWant);
      this.aimWant = null;
      this.aimTimer = window.setTimeout(send, 33);
    };
    send();
  }
  private aimWant: number | null = null;
  private aimTimer = 0;

  leave(): void {
    this.sock?.disconnect();
    this.sock = null;
    this.playerId = '';
    this.held.clear();
  }
}

export class Modes {
  mode: AppMode = 'inicio';
  private roomCode = '';
  private roomMode: RoomMode = 'lobby';
  /** El juego invitado en pantalla (para la ayuda de controles de la pausa). */
  private guestNow: RoomSnapshot['guest'] = null;
  /** El menú de pausa está detenido un juego invitado (se le avisa con `raster-pause`). */
  private guestPaused = false;
  private players: PlayerView[] = [];
  private guests: GuestGame[] = [];
  private homeSel = 0;
  private gameSel = 0;
  private keyboard: [LocalPlayer, LocalPlayer];
  private pads = new Map<number, LocalPlayer>();
  private padInfo: PadInfo[] = [];
  private realPads: PadInfo[] = [];
  /** El mando dibujado en la pantalla táctil (la web en el celular). */
  private readonly touch: TouchPad | null = wantsTouchPad() ? new TouchPad((b, p) => {
        this.onPad(TOUCH_PAD, b, p);
        this.syncTouch();
      }) : null;
  private escTimer = 0;
  private barEscAt = 0;
  private toastTimer = 0;
  private readonly pause: PauseMenu;
  /** Prueba de retraso (pausa o `?retraso`). */
  private readonly lagTest: LagTest;
  /** Otra pantalla pide entrar a la sala (D-085). */
  readonly knock: KnockPrompt;
  /** Unirme a otro RASTER del wifi (D-086). */
  private readonly joinPick: PauseMenu;
  private readonly noticePick: PauseMenu;
  private joinFound: { room: string; url: string; host: string }[] = [];
  private lagFromPause = false;
  /** "¿Sobre qué montaje?" antes de un juego de volumen (TRAZO): los guardados, pared vacía o uno nuevo. */
  private readonly montajePick: PauseMenu;
  /** "¿Cómo juegan?": el modo del juego en tarjetas grandes (TRAZO: juntos o todos contra todos). */
  private readonly modePick: ModeCards;
  /** Tienda de juegos (D-032). */
  private readonly store: StoreView;
  /** TRAZO se juega sin los objetos del montaje ("Pared vacía"); "otra partida" repite lo mismo. */
  private trazoEmpty = false;
  /** TRAZO todos contra todos (D-071); "otra partida" repite lo mismo. */
  private trazoVs = false;
  /** La partida está en pausa porque la pausó este menú (al calibrar, vuelve el menú al terminar). */
  private pausedByMenu = false;
  /** Se entró a calibrar desde la pausa de un invitado: al terminar vuelve el menú (el juego sigue quieto). */
  private calibratingGuest = false;
  private readonly isApp: boolean;
  /** "¿Quién juega?" antes de Estela o TRAZO: qué mandos y qué mitad del teclado juegan. */
  private readonly lineup: Lineup;
  /** El juego que espera en "¿Quién juega?". */
  private lineupGame: CatalogItem | null = null;
  /** Se pidió empezar y alguien recién entró: se espera a que el servidor lo tenga (máx. 3 s). */
  private startPending: { at: number; want: number } | null = null;
  /** Se usó el teclado en esta pantalla (si no, sus tarjetas no se muestran: proyector Android). */
  private keyboardSeen = matchMedia('(pointer: fine)').matches;
  /** La partida de Estela terminó (A o Espacio: otra). */
  estelaOver = false;

  private readonly home = byId('home');
  /** Menús del inicio: el principal y el de Modo Fiesta (local u online). */
  private readonly homeMenus = [byId('home-menu'), byId('home-fiesta-menu'), byId('home-amigos-menu')];
  private homePage = 0;
  private readonly consoleEl = byId('console');
  private readonly games = byId('console-games');
  private readonly more = byId('console-more');
  private readonly playersEl = byId('console-players');
  private readonly toastEl = byId('console-toast');
  private readonly guestBack = byId('guest-back');
  /** Dónde va el juego invitado dentro del escenario (para devolverlo en Modo Fiesta). */
  private guestSlot!: { parent: HTMLElement; next: ChildNode | null };

  constructor(private readonly opts: ModesOptions) {
    this.keyboard = [new LocalPlayer('Flechas', opts.serverUrl), new LocalPlayer('WASD', opts.serverUrl)];
    const w = window as unknown as { RasterApp?: { quit?: () => void } };
    this.isApp = !!w.RasterApp?.quit || /Electron/i.test(navigator.userAgent);
    byId('home-exit').hidden = !this.isApp;
    byId('amigos-vpn').hidden = !opts.openVpn;
    // Unirme a otro RASTER (D-086): en la app de Android, donde el celular es la pantalla y el
    // control a la vez. `?unirse` lo muestra en cualquier lado (pruebas).
    byId('home-join').hidden = !((/Android/i.test(navigator.userAgent) && !!w.RasterApp) || new URLSearchParams(location.search).has('unirse'));

    new Pads({
      onButton: (pad, button, pressed) => this.onPad(pad, button, pressed),
      // ORUGA: el stick derecho apunta el cañón.
      onStick: (pad, angle) => {
        if (this.roomMode === 'oruga' && !this.pause.isOpen) this.pads.get(pad)?.aim(angle);
      },
      onChange: (pads) => {
        this.realPads = pads;
        this.padInfo = this.withTouch(pads);
        this.syncPadPlayers();
        this.renderPlayers();
        this.renderLineup();
      },
    });

    // El puntero (y los botones de volver) se ven al mover el mouse o tocar la pantalla, y se
    // esconden solos tras 3 s quietos (en la pared no estorban).
    document.body.classList.add('cursor-idle');
    window.addEventListener('pointermove', () => this.wakePointer());
    window.addEventListener('pointerdown', () => this.wakePointer());

    // Volver: Android (botón atrás) llama a window.__rasterBack(); en pantalla, los botones.
    (window as unknown as { __rasterBack: () => boolean }).__rasterBack = () => this.back();
    (window as unknown as { __rasterStep: () => boolean }).__rasterStep = () => this.step();
    byId('back-home').addEventListener('click', () => this.go('inicio'));
    this.guestBack.addEventListener('click', () => this.backToCatalog());
    this.guestSlot = { parent: opts.guestFrame.parentElement!, next: opts.guestFrame.nextSibling };

    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    if (this.touch) {
      this.padInfo = this.withTouch(this.realPads);
      // ORUGA en el celular: el dedo apunta el cañón tocando o arrastrando sobre el campo.
      const aim = (e: PointerEvent) => {
        if (e.pointerType === 'mouse' || this.touch!.contains(e.target)) return;
        if (this.roomMode !== 'oruga' || this.pause.isOpen || this.mode !== 'consola') return;
        const p = this.pads.get(TOUCH_PAD);
        const angle = p?.playerId ? this.opts.orugaAim?.(e.clientX, e.clientY, p.playerId) : null;
        if (p && angle != null) p.aim(angle);
      };
      noZoom(window);
      window.addEventListener('pointerdown', aim);
      window.addEventListener('pointermove', aim);
      // Tocar una tarjeta del catálogo abre "¿Quién juega?": ahí aparece el mando.
      window.addEventListener('click', () => setTimeout(() => this.syncTouch(), 0));
    }

    // ORUGA en el computador: el mouse apunta el cañón del que juega con el teclado, el clic
    // izquierdo dispara (mantener y soltar) y el derecho es B (poder o cambiar de arma).
    window.addEventListener('pointermove', (e) => {
      const p = this.mousePlayer();
      const angle = p && this.opts.orugaAim?.(e.clientX, e.clientY, p.playerId);
      if (p && angle != null) p.aim(angle);
    });
    const click = (e: PointerEvent, pressed: boolean) => {
      const p = this.mousePlayer();
      if (!p || e.pointerType !== 'mouse' || (e.button !== 0 && e.button !== 2)) return;
      p.input(e.button === 0 ? 'a' : 'b', pressed);
    };
    window.addEventListener('pointerdown', (e) => click(e, true));
    window.addEventListener('pointerup', (e) => click(e, false));
    window.addEventListener('contextmenu', (e) => {
      if (this.mousePlayer()) e.preventDefault();
    });

    for (const menu of this.homeMenus) {
      menu.addEventListener('pointermove', (e) => {
        const li = (e.target as HTMLElement).closest<HTMLElement>('li');
        if (li && !li.hidden) this.selectHome(this.homeItems().indexOf(li));
      });
      menu.addEventListener('click', (e) => {
        const li = (e.target as HTMLElement).closest<HTMLElement>('li');
        if (li) this.activateHome(li);
      });
    }
    this.games.addEventListener('pointermove', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('li');
      // El mouse marca sin correr la lista: si la corriera, se escaparía de debajo de la flecha.
      if (li) this.selectGame([...this.games.children].indexOf(li), false);
    });
    this.games.addEventListener('scroll', () => this.gameEdges(), { passive: true });
    // Se arma escondido (mide cero): al mostrarse o cambiar de tamaño se vuelve a mirar si hay más abajo.
    new ResizeObserver(() => this.gameEdges()).observe(this.games);
    this.more.addEventListener('click', () => {
      const g = this.games;
      const end = !g.classList.contains('has-more-down');
      g.scrollTo({ top: end ? 0 : g.scrollTop + g.clientHeight * 0.7, behavior: 'smooth' });
    });
    this.games.addEventListener('click', (e) => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('li');
      // En el celular quien toca es quien juega: entra de una (D-179).
      if (li) this.launch([...this.games.children].indexOf(li), this.touch ? `pad:${TOUCH_PAD}` : undefined);
    });
    byId('console-back').addEventListener('click', () => this.go('inicio'));
    byId('console-store').addEventListener('click', () => this.openStore());
    byId('console-music').addEventListener('click', () => this.opts.openMusic?.());

    // Juego invitado: el teclado le llega directo; mantener Esc (0,7 s) vuelve al catálogo.
    opts.guestFrame.addEventListener('load', () => this.watchGuestKeys());

    this.pause = new PauseMenu(document.body, (id) => this.pickPause(id));
    this.knock = new KnockPrompt(document.body, {
      answer: (id, ok) => this.opts.socket()?.emit('screen:knockAnswer', { id, ok }),
    });
    this.lagTest = new LagTest(document.body, {
      ping: (done) => {
        const sock = this.opts.socket();
        if (sock) sock.emit('net:ping', done);
      },
      onClose: () => {
        // Si se abrió desde la pausa, vuelve la pausa (la partida sigue detenida).
        if (!this.lagFromPause) return;
        this.lagFromPause = false;
        this.openPause();
      },
    });
    if (new URLSearchParams(location.search).has('retraso')) this.lagTest.open();
    this.store = new StoreView(document.body, {
      list: (refresh) =>
        new Promise((resolve) => {
          const sock = this.opts.socket();
          if (!sock) return resolve(null);
          sock.timeout(20_000).emit('store:list', { refresh }, (err, res) => resolve(err ? null : res));
        }),
      install: (id) => this.opts.socket()?.emit('store:install', id),
      remove: (id) => this.opts.socket()?.emit('store:remove', id),
      play: (id) => {
        this.store.close();
        const i = this.catalog().findIndex((c) => c.id === id);
        if (i < 0) return;
        this.selectGame(i);
        this.launch(i);
      },
      openApp: (id) => {
        if (id !== 'sonora') return;
        this.store.close();
        this.opts.openMusic?.();
      },
    });
    this.lineup = new Lineup(document.body, { start: () => this.lineupStart(), back: () => this.closeLineup(), tank: (id, dir) => this.tankInput(id, dir) });
    this.joinPick = new PauseMenu(document.body, (id) => this.pickJoin(id), {
      title: 'Unirme a otro RASTER',
      help: 'Cruz o flechas: elegir · A o Enter: entrar · B o Esc: volver',
      testid: 'join-pick',
    });
    this.noticePick = new PauseMenu(document.body, (id) => this.pickNotice(id), { title: 'Aviso', help: 'Cruz o flechas: elegir · A o Enter: aceptar', testid: 'notice' });
    this.montajePick = new PauseMenu(document.body, (id) => this.pickMontaje(id), {
      title: '¿Sobre qué montaje?',
      help: 'Cruz o flechas: elegir · A o Enter: jugar · B o Esc: volver',
      testid: 'montaje-pick',
    });

    this.modePick = new ModeCards(
      document.body,
      (id) => this.pickMontaje(id),
      () => undefined,
    );

    const wanted = new URLSearchParams(location.search).get('modo');
    this.go(wanted === 'fiesta' || wanted === 'bar' ? 'fiesta' : wanted === 'consola' ? 'consola' : 'inicio');
    this.selectHome(0);
  }

  /** La pantalla se conectó a su sala. */
  hello(roomCode: string, guests: GuestGame[], controllerUrl: string | null): void {
    this.roomCode = roomCode;
    this.guests = guests;
    byId('console-code').textContent = roomCode;
    // "casa=1": el celular entra como un jugador más, sin preguntar la mesa (eso es del Modo Fiesta).
    const qr = byId('console-qr');
    qr.innerHTML = controllerUrl ? this.opts.qr(`${controllerUrl}&casa=1`) : '';
    qr.dataset.url = controllerUrl ? `${controllerUrl}&casa=1` : '';
    // Entrar sin QR (a veces el proyector no deja leerlo): la dirección corta, sin el código de sala.
    let short = 'conecta el computador al wifi';
    if (controllerUrl) {
      const u = new URL(controllerUrl);
      // Con el puerto corto (D-082) basta la IP: ahí "/" lleva al control.
      short = controllerTyped(u.hostname, Number(u.port || 80), u.pathname);
    }
    byId('console-url').textContent = short;
    this.renderGames();
    if (this.mode === 'consola') this.joinLocals();
    if (this.pendingLobby) {
      this.pendingLobby = false;
      this.opts.socket()?.emit('screen:lobby');
    }
  }

  /** Cada foto de la sala. */
  update(snap: RoomSnapshot): void {
    const was = this.roomMode;
    this.roomMode = snap.mode;
    this.guestNow = snap.mode === 'invitado' ? snap.guest : null;
    this.players = snap.players;
    this.renderPlayers();
    this.renderLineup();
    // Alguien recién entraba cuando se pidió empezar: ahora que el servidor lo tiene, sí.
    const pending = this.startPending;
    if (pending && (this.connectedCount() >= pending.want || performance.now() - pending.at > 3000)) {
      this.startPending = null;
      this.startLineupGame();
    }
    if (was !== snap.mode) {
      this.closePause(false);
      this.pausedByMenu = false;
      this.applyVisibility();
      if (snap.mode === 'invitado' && this.mode === 'consola') this.focusGuest();
      // De vuelta en la sala: el teclado vuelve a la pantalla (el juego invitado se cerró).
      if (snap.mode === 'lobby') {
        this.guestBack.hidden = true;
        this.opts.guestFrame.blur();
        window.focus();
      }
    }
  }

  /** Atrás: juego → catálogo → inicio. Devuelve false si ya está en el inicio (la app decide). */
  back(): boolean {
    if (this.mode === 'inicio' && this.homePage > 0) {
      this.showHomePage(0);
      return true;
    }
    if (this.mode === 'inicio') return false;
    if (this.lineup.isOpen) this.closeLineup();
    else if (this.mode === 'consola' && this.roomMode !== 'lobby') this.backToCatalog();
    else this.go('inicio');
    return true;
  }

  /** El gesto de "atrás" del celular en la web: un roce del borde no puede botar la partida. Primero la pausa; en la pausa, sale. */
  step(): boolean {
    if (this.mode === 'consola' && this.roomMode !== 'lobby' && !this.pause.isOpen) {
      this.openPause();
      return true;
    }
    return this.back();
  }

  private pointerTimer = 0;
  private wakePointer(): void {
    document.body.classList.remove('cursor-idle');
    clearTimeout(this.pointerTimer);
    this.pointerTimer = window.setTimeout(() => {
      document.body.classList.add('cursor-idle');
      this.guestBack.hidden = true;
    }, 3000);
  }

  /**
   * En consola el juego invitado va a pantalla completa de verdad, fuera del escenario de
   * 1920×1080: así se dibuja a la resolución del aparato (en un celular, escalar un juego de
   * 1920×1080 lo vuelve lento) y no queda cortado. En el bar sigue dentro del escenario, que
   * es el que se deforma con la calibración del proyector.
   */
  private placeGuest(): void {
    const frame = this.opts.guestFrame;
    const full = this.mode === 'consola';
    if (full === frame.classList.contains('is-full')) return;
    frame.classList.toggle('is-full', full);
    if (full) document.body.append(frame);
    else this.guestSlot.parent.insertBefore(frame, this.guestSlot.next);
  }

  go(mode: AppMode): void {
    if (mode === 'inicio' && this.roomMode !== 'lobby') this.opts.socket()?.emit('screen:lobby');
    this.mode = mode;
    this.placeGuest();
    if (mode === 'consola') {
      this.joinLocals();
      this.playersKey = '-'; // fuerza el primer dibujo (con nadie, la clave es '' y no se dibujaba)
      this.renderPlayers();
    }
    else {
      this.leaveLocals();
      this.closeLineup();
    }
    this.applyVisibility();
    this.opts.onChange?.(mode);
    this.showNotice();
  }

  // ─── Visibilidad ───

  private applyVisibility(): void {
    const body = document.body;
    body.classList.toggle('mode-inicio', this.mode === 'inicio');
    body.classList.toggle('mode-consola', this.mode === 'consola');
    body.classList.toggle('mode-fiesta', this.mode === 'fiesta');
    body.classList.toggle('console-playing', this.mode === 'consola' && this.roomMode !== 'lobby');
    this.home.hidden = this.mode !== 'inicio';
    this.touch?.setGame(this.guestNow?.id ?? this.roomMode, this.ownTouch);
    this.syncTouch();
    this.consoleEl.hidden = !(this.mode === 'consola' && this.roomMode === 'lobby');
  }

  // ─── Inicio ───

  /** Cambia de menú en el inicio (0: principal, 1: Modo Fiesta, 2: Con amigos). Al volver, el cursor queda en la opción por la que se entró. */
  private showHomePage(page: number): void {
    const from = ['', 'fiesta', 'amigos'][this.homePage];
    this.homePage = page;
    this.homeMenus.forEach((m, i) => (m.hidden = i !== page));
    this.selectHome(page === 0 && from ? Math.max(0, this.homeItems().findIndex((li) => li.dataset.go === from)) : 0);
  }

  /** La cruz en el inicio: a los lados, la opción que sigue; arriba y abajo, la otra fila. */
  private moveHome(dir: 'left' | 'right' | 'up' | 'down'): void {
    if (dir === 'left' || dir === 'right') this.selectHome(this.homeSel + (dir === 'right' ? 1 : -1));
    else this.selectHome(otherRow(this.homeItems(), this.homeSel, dir));
  }

  private homeItems(): HTMLElement[] {
    return [...this.homeMenus[this.homePage]!.querySelectorAll<HTMLElement>('li')].filter((li) => !li.hidden);
  }

  private selectHome(i: number): void {
    const items = this.homeItems();
    if (!items.length) return;
    this.homeSel = (i + items.length) % items.length;
    items.forEach((li, k) => li.classList.toggle('is-sel', k === this.homeSel));
  }

  private activateHome(li: HTMLElement | undefined = this.homeItems()[this.homeSel]): void {
    const go = li?.dataset.go;
    const shut = go === 'consola' || go === 'arte' || go === 'fiesta' || go === 'unirse' || go === 'amigos' ? this.closing('raster') : undefined;
    if (shut) this.openNotice(shut);
    else if (go === 'consola') this.openCatalog();
    else if (go === 'fiesta') this.showHomePage(1);
    else if (go === 'amigos') this.showHomePage(2);
    else if (go === 'amigos-aqui') this.openCatalog(true);
    else if (go === 'amigos-linea') this.playOnline();
    else if (go === 'amigos-vpn') this.opts.openVpn?.();
    else if (go === 'fiesta-local') {
      this.showHomePage(0);
      // Desde el menú se entra a la sala de espera (QR, código, mesas), no a lo último que se
      // proyectó: el arte se prende con "Proyectar" en Arte o desde el panel del operador.
      this.opts.stopVisual?.();
      this.go('fiesta');
    } else if (go === 'fiesta-online') this.toast('Online: próximamente, con la versión Pro. Por ahora se juega en la red del lugar.');
    else if (go === 'volver') this.showHomePage(0);
    else if (go === 'salir') this.quit();
    else if (go === 'actualizar') this.startUpdate();
    else if (go === 'instalar') window.dispatchEvent(new Event('raster-install')); // solo en la web (web/install.ts)
    else if (go === 'cuenta') this.opts.openAccount?.();
    else if (go === 'comunidad') this.opts.openCommunity?.();
    else if (go === 'arte') this.opts.openArt?.();
    else if (go === 'unirse') void this.searchJoin();
  }

  /** `together`: solo lo que se juega entre varios en este dispositivo ("Con amigos", sin internet). */
  private openCatalog(together = false): void {
    this.showHomePage(0);
    this.online = false;
    if (this.together !== together) {
      this.together = together;
      this.gameSel = 0;
      this.renderGames();
    }
    this.go('consola');
  }

  /** En línea: abre DAKART directo en sus salas. Si no está bajado, lleva a la Tienda. */
  private playOnline(): void {
    this.openCatalog();
    this.online = true;
    this.launch(this.catalog().findIndex((c) => c.id === LEAD || c === DAKART_TO_GET));
  }

  /** Busca otros RASTER en el wifi y muestra sus salas para entrar como jugador (D-086). */
  private async searchJoin(): Promise<void> {
    this.joinFound = [];
    this.joinPick.setTitle('Buscando RASTER en este wifi…');
    this.joinPick.open([{ id: 'volver', label: 'Volver', hint: 'Tarda unos segundos' }]);
    let found: { host: string; joins: { room: string; url: string }[] }[] = [];
    try {
      const res = await fetch(`${this.opts.serverUrl}/buscar`, { signal: AbortSignal.timeout(20_000) });
      if (res.ok) found = await res.json();
    } catch {
      /* sin respuesta: lista vacía */
    }
    if (!this.joinPick.isOpen) return;
    this.joinFound = found.flatMap((f) => f.joins.map((j) => ({ ...j, host: f.host })));
    this.joinPick.setTitle(this.joinFound.length ? '¿A qué sala entras?' : 'No encontré otro RASTER en este wifi');
    this.joinPick.open([
      ...this.joinFound.map((j, i) => ({ id: `sala-${i}`, label: `Sala ${j.room}`, hint: j.host })),
      { id: 'otra-vez', label: 'Buscar otra vez', hint: this.joinFound.length ? '' : 'El otro RASTER tiene que estar abierto y en el mismo wifi' },
      { id: 'volver', label: 'Volver' },
    ]);
  }

  private pickJoin(id: string): void {
    if (id === 'otra-vez') return void this.searchJoin();
    const hit = /^sala-(\d+)$/.exec(id);
    const join = hit ? this.joinFound[Number(hit[1])] : undefined;
    this.joinPick.close();
    if (join) location.href = join.url;
  }

  private stopVisualHere(): void {
    this.opts.stopVisual?.();
    this.toast('Arte apagado: sala de espera. Para volver a proyectarlo: Arte > Proyectar.');
  }

  // ─── Versión nueva (D-119) ───

  private updateNow: UpdateState | null = null;

  /** Sale en el Inicio, nunca encima de una partida ni de la sala del Modo Fiesta. */
  updateState(s: UpdateState): void {
    const was = this.updateNow;
    this.updateNow = s;
    const li = byId('home-update');
    const sel = this.homeItems()[this.homeSel];
    li.hidden = s.phase === 'nada';
    // El menú cambió de largo: el elegido sigue siendo el mismo.
    if (this.homePage === 0 && sel) this.selectHome(Math.max(0, this.homeItems().indexOf(sel)));
    byId('home-update-text').textContent = updateText(s);
    if (this.notice?.kind === 'cierre' && s.phase !== was?.phase) this.openNotice(this.notice, this.afterNotice);
    else this.showNotice(); // ya se sabe la versión: puede haber un aviso solo para ella
    if (this.mode !== 'inicio' || s.phase === was?.phase) return;
    if (s.phase === 'error' && s.error) this.toast(s.error);
  }

  private startUpdate(): void {
    const s = this.updateNow;
    if (s?.phase === 'hay' || s?.phase === 'error') this.opts.socket()?.emit('update:download');
    else if (s?.phase === 'lista') {
      if (s.how === 'guarda') this.toast('Quedó en Descargas: cierra RASTER, descomprímela y ábrela.');
      this.opts.socket()?.emit('update:install');
    }
  }

  // ─── Avisos sin sacar versión nueva (D-181) ───

  private notices: Notice[] = [];
  private notice: Notice | null = null;
  /** Lo que se iba a abrir cuando salió el aviso de un juego. */
  private afterNotice: (() => void) | null = null;

  setNotices(list: Notice[]): void {
    this.notices = list;
    if (this.notice && !this.noticesOf(this.notice.app).some((n) => n.id === this.notice!.id)) this.closeNotice();
    this.showNotice();
  }

  private noticesOf(app: string): Notice[] {
    return noticesFor(this.notices, { app, web: !!window.__RASTER_WEB__, version: this.updateNow?.current ?? null, now: Date.now() });
  }

  private closing(app: string): Notice | undefined {
    return this.noticesOf(app).find((n) => n.kind === 'cierre');
  }

  /** Solo en el Inicio: nunca encima de una partida ni del Modo Fiesta. */
  private showNotice(): void {
    if (this.mode !== 'inicio' || this.noticePick.isOpen || this.joinPick.isOpen || this.opts.blocked?.()) return;
    const n = this.noticesOf('raster').find((x) => x.kind === 'cierre' || !wasSeen(x.id));
    if (n) this.openNotice(n);
  }

  private openNotice(n: Notice, after: (() => void) | null = null): void {
    this.notice = n;
    this.afterNotice = after;
    const shut = n.kind === 'cierre', up = this.updateNow, home = this.mode === 'inicio';
    this.noticePick.setTitle(n.title);
    this.noticePick.open([
      ...(shut ? [] : [{ id: 'ok', label: 'Entendido' }]),
      ...(shut && home && up && up.phase !== 'nada' ? [{ id: 'actualizar', label: 'Actualizar', hint: updateText(up) }] : []),
      ...(n.link ? [{ id: 'enlace', label: 'Abrir enlace', hint: new URL(n.link).hostname }] : []),
      ...(shut ? [{ id: 'revisar', label: 'Revisar otra vez' }] : []),
      ...(shut && !home ? [{ id: 'volver', label: 'Volver' }] : []),
      ...(shut && home && this.isApp ? [{ id: 'salir', label: 'Salir', hint: 'Cerrar RASTER' }] : []),
    ], 0, n.body);
  }

  private closeNotice(): void {
    this.noticePick.close();
    this.notice = this.afterNotice = null;
  }

  private pickNotice(id: string): void {
    const n = this.notice, after = this.afterNotice;
    if (!n) return;
    if (id === 'ok') {
      markSeen(n.id);
      this.closeNotice();
      if (after) after();
      else this.showNotice(); // puede haber otro esperando
    } else if (id === 'volver') this.closeNotice();
    else if (id === 'enlace') window.open(n.link, '_blank', 'noopener');
    else if (id === 'actualizar') this.startUpdate();
    else if (id === 'salir') this.quit();
    else if (id === 'revisar') {
      void this.opts.checkNotices?.().then((ok) => {
        if (this.notice === n || this.notice?.id === n.id) this.toast(ok ? 'Todavía sigue cerrado.' : 'No se pudo revisar: mira el internet.');
      });
    }
  }

  /** B o Escape: cierra lo que se puede cerrar. */
  private backNotice(): void {
    if (this.notice?.kind === 'aviso') this.pickNotice('ok');
    else if (this.mode !== 'inicio') this.closeNotice();
  }

  private quit(): void {
    const w = window as unknown as { RasterApp?: { quit?: () => void } };
    if (w.RasterApp?.quit) w.RasterApp.quit();
    else window.close();
  }

  // ─── Catálogo ───

  private together = false;
  /** Se entró por "En línea": DAKART abre en sus salas. */
  private online = false;

  private catalog(): CatalogItem[] {
    const all = this.wholeCatalog();
    // Con los dedos DAKART no se puede partir en dos: ahí los amigos van en línea.
    if (!this.together) return all;
    return all
      .filter((c) => c === ESTELA || c === TRAZO || c === ORUGA || (c.id === LEAD && c !== DAKART_TO_GET && !this.touch))
      .map((c) => (c.id === LEAD ? { ...c, players: '2 a 4, pantalla partida' } : c));
  }

  private wholeCatalog(): CatalogItem[] {
    const guest = (g: GuestGame): CatalogItem => ({
      id: g.id,
      name: g.name,
      players: g.players === 1 ? '1 jugador' : `hasta ${g.players} jugadores`,
      blurb: g.author ? `Juego invitado de ${g.author}` : 'Juego invitado',
      author: g.author,
      min: 0, // en consola se juega con el teclado, el mouse o un mando, directo en el juego
    });
    const lead = this.guests.find((g) => g.id === LEAD);
    return [
      ...(lead ? [{ ...guest(lead), players: 'Solo o en línea' }] : window.__RASTER_WEB__ ? [] : [DAKART_TO_GET]),
      ...this.guests.filter((g) => g.id === NEXT).map(guest),
      ESTELA,
      TRAZO,
      ORUGA,
      ...this.guests.filter((g) => g.id !== LEAD && g.id !== NEXT).map(guest),
      // La tienda necesita el programa instalado (guarda los juegos en el computador).
      // "Con un amigo" antes de la tienda: la tienda va siempre al final.
      ...(this.opts.openVpn ? [AMIGO] : []),
      ...(window.__RASTER_WEB__ ? [] : [TIENDA]),
    ];
  }

  /** Avance de una descarga de la tienda. */
  storeProgress(p: StoreProgress): void {
    this.store.onProgress(p);
  }

  /** Se bajó o se quitó un juego: el catálogo cambia. */
  setGuests(guests: GuestGame[]): void {
    const selected = this.catalog()[this.gameSel]?.id;
    this.guests = guests;
    this.renderGames();
    const i = this.catalog().findIndex((c) => c.id === selected);
    if (i >= 0) this.selectGame(i);
  }

  private renderGames(): void {
    byId('console-title').textContent = this.together ? 'En este dispositivo' : 'Catálogo';
    const sub = byId('console-sub');
    sub.hidden = !this.together;
    sub.textContent = this.touch ? 'Sin internet, un control por persona' : 'Sin internet, todos en la misma pantalla';
    this.consoleEl.classList.toggle('is-together', this.together);
    this.games.replaceChildren(
      ...this.catalog().map((item, i) => {
        const li = document.createElement('li');
        const lead = item.id === LEAD;
        li.className = lead ? 'game-card is-lead' : 'game-card';
        // Lo que no es un juego (la Tienda, Con un amigo) no lleva etiqueta.
        const tag = lead ? 'Nuevo' : item === AMIGO || item === TIENDA ? '' : 'En producción';
        li.dataset.id = item.id;
        li.style.setProperty('--seed', String(i));
        const look = GAME_LOOKS[item.id];
        li.title = item.blurb;
        li.innerHTML = `<div class="game-cover${look ? ' has-art' : ''}" aria-hidden="true">${look ? look.cover : `<span>${esc(item.name.slice(0, 1))}</span>`}</div>
          ${tag ? `<span class="game-tag">${tag}</span>` : ''}
          <b class="game-name">${esc(item.name)}</b>
          <span class="game-players">${esc(item.players)}</span>`;
        return li;
      }),
    );
    this.selectGame(Math.min(this.gameSel, this.games.children.length - 1));
  }

  /** La cruz sobre los cuadros: a los lados pasa al siguiente; arriba y abajo cambia de fila. */
  private moveGame(dir: 'left' | 'right' | 'up' | 'down'): void {
    if (dir === 'left' || dir === 'right') this.selectGame(this.gameSel + (dir === 'right' ? 1 : -1));
    else this.selectGame(otherRow([...this.games.children] as HTMLElement[], this.gameSel, dir));
  }

  private selectGame(i: number, reveal = true): void {
    const n = this.games.children.length;
    if (!n || i < 0) return;
    this.gameSel = (i + n) % n;
    [...this.games.children].forEach((li, k) => li.classList.toggle('is-sel', k === this.gameSel));
    // La lista se corre hasta el elegido (sin mover la página).
    const li = this.games.children[this.gameSel] as HTMLElement | undefined;
    if (li && reveal) {
      const top = li.offsetTop - this.games.offsetTop;
      const g = this.games;
      if (top - 12 < g.scrollTop) g.scrollTop = Math.max(0, top - 12);
      else if (top + li.offsetHeight > g.scrollTop + g.clientHeight) g.scrollTop = top + li.offsetHeight - g.clientHeight;
    }
    this.gameEdges();
  }

  /** Si hay más juegos arriba o abajo, el borde se desvanece: se entiende que la lista sigue. */
  private gameEdges(): void {
    const g = this.games;
    g.classList.toggle('has-more-up', g.scrollTop > 4);
    const down = g.scrollTop + g.clientHeight < g.scrollHeight - 4;
    g.classList.toggle('has-more-down', down);
    this.more.hidden = g.scrollHeight <= g.clientHeight + 4;
    this.more.textContent = down ? '↓ Más juegos' : '↑ Volver arriba';
  }

  /** `by`: el aparato que eligió el juego (`pad:0`, `kb:0`…): ese ya entra a jugar. */
  private launch(i = this.gameSel, by?: string): void {
    const item = this.catalog()[i];
    const sock = this.opts.socket();
    if (!item) return;
    if (!sock) {
      this.toast('Reconectando con el servidor… intenta otra vez en un momento');
      return;
    }
    // Avisos (D-181): lo cerrado no abre; lo que hay que contar se cuenta una vez y sigue.
    const shut = this.closing('raster') ?? this.closing(item.id);
    if (shut) return this.openNotice(shut);
    const news = this.noticesOf(item.id).find((n) => !wasSeen(n.id));
    if (news) return this.openNotice(news, () => this.launch(i, by));
    if (item.id === 'tienda') {
      void this.store.open();
      return;
    }
    if (item === DAKART_TO_GET) return this.openStore();
    if (item.id === 'amigo') {
      this.opts.openVpn?.();
      return;
    }
    if (item.id === 'estela' || item.id === 'trazo' || item.id === 'oruga') {
      this.openLineup(item, by);
      return;
    }
    if (item.id === LEAD) enterAt(this.online || this.together ? 'amigos' : null);
    this.online = false;
    sock.emit('screen:guest', item.id);
  }

  /** La Tienda desde el botón de arriba, Y en el mando o T en el teclado: la misma tarjeta del final. */
  private openStore(): void {
    if (this.mode !== 'consola' || this.roomMode !== 'lobby' || this.store.isOpen) return;
    const i = this.catalog().findIndex((c) => c.id === 'tienda');
    if (i >= 0) this.launch(i);
  }

  // ─── ¿Quién juega? (calibración de mandos) ───

  private openLineup(item: CatalogItem, by?: string): void {
    this.lineupGame = item;
    this.startPending = null;
    if (by) this.joinInput(by);
    // En el celular, si solo está quien tocó no hay nada que preguntar. En ORUGA sí: ahí se arma el tanque.
    if (by === `pad:${TOUCH_PAD}` && item !== ORUGA && this.padInfo.length === 1 && this.lineupCount() === 1) {
      this.lineupStart();
      window.setTimeout(() => {
        if (this.lineupGame !== item || !this.startPending) return;
        this.lineup.open(item.name, item.id); // el servidor se demora: se muestra quién está mientras llega
        this.renderLineup();
        this.syncTouch();
      }, 700);
      return;
    }
    this.lineup.open(item.name, item.id);
    this.renderLineup();
  }

  private closeLineup(): void {
    this.lineup.close();
    this.lineupGame = null;
    this.startPending = null;
  }

  private localFor(id: string): LocalPlayer | undefined {
    if (id === 'kb:0' || id === 'kb:1') return this.keyboard[id === 'kb:0' ? 0 : 1];
    return this.pads.get(Number(id.slice(4)));
  }

  /** Un mando o una mitad del teclado entra a jugar. */
  private joinInput(id: string): void {
    if (!this.roomCode) return;
    if (id.startsWith('pad:')) {
      const index = Number(id.slice(4));
      const info = this.padInfo.find((p) => p.index === index);
      if (!info) return;
      if (!this.pads.has(index)) this.pads.set(index, new LocalPlayer(padName(info), this.opts.serverUrl));
    }
    this.localFor(id)?.join(this.roomCode);
    this.renderLineup();
  }

  private leaveInput(id: string): void {
    const p = this.localFor(id);
    if (!p?.joined) return;
    p.leave();
    if (id.startsWith('pad:')) this.pads.delete(Number(id.slice(4)));
    this.renderLineup();
  }

  private isIn(id: string): boolean {
    return !!this.localFor(id)?.joined;
  }

  /** Lo que se ve en "¿Quién juega?": los mandos conectados, el teclado y los celulares. */
  private lineupDevices(): LineupDevice[] {
    const colorOf = (playerId: string) => {
      const p = this.players.find((x) => x.id === playerId && x.connected);
      return p ? TEAM_COLOR_VAR[p.look.color] : undefined;
    };
    const out: LineupDevice[] = [];
    for (const info of this.padInfo) {
      const id = `pad:${info.index}`;
      const local = this.pads.get(info.index);
      const inGame = !!local?.joined;
      out.push({ id, kind: 'pad', name: padName(info), in: inGame, color: inGame ? colorOf(local!.playerId) : undefined, hint: info.index === TOUCH_PAD ? '' : inGame ? 'B: salir' : 'A: entrar', ...this.tankFor(id, inGame) });
    }
    const keys = [
      { name: 'Flechas', join: 'Enter: entrar', leave: 'Retroceso: salir' },
      { name: 'WASD', join: 'Espacio: entrar', leave: 'Q: salir' },
    ];
    keys.forEach((k, slot) => {
      const local = this.keyboard[slot]!;
      if (!this.keyboardSeen && !local.joined) return;
      out.push({ id: `kb:${slot}`, kind: 'kb', name: k.name, in: local.joined, color: local.joined ? colorOf(local.playerId) : undefined, hint: local.joined ? k.leave : k.join, ...this.tankFor(`kb:${slot}`, local.joined) });
    });
    const localIds = new Set([...this.keyboard, ...this.pads.values()].map((p) => p.playerId).filter(Boolean));
    for (const p of this.players) {
      if (!p.connected || localIds.has(p.id)) continue;
      const card = cardOf(p.id);
      out.push({ id: `phone:${p.id}`, kind: 'phone', name: p.name, in: true, color: TEAM_COLOR_VAR[p.look.color], hint: 'Entró con el QR', ...(card ? { card } : {}) });
    }
    return out;
  }

  /** ORUGA: el tanque que arma cada aparato de aquí en "¿Quién juega?" (la cruz elige parte y opción). */
  private tanks = new Map<string, { style: TankStyle; part: number }>();
  private tankFor(id: string, joined: boolean): { tank?: { style: TankStyle; part: number } } {
    if (this.lineupGame?.id !== 'oruga' || !joined) return {};
    let t = this.tanks.get(id);
    if (!t) {
      let style = DEFAULT_TANK;
      try {
        style = sanitizeTank(JSON.parse(localStorage.getItem(`raster.tank.${id}`) ?? 'null'));
      } catch {
        /* sin almacenamiento */
      }
      t = { style, part: 0 };
      this.tanks.set(id, t);
      this.localFor(id)?.tank(style);
    }
    return { tank: t };
  }

  /** La cruz en "¿Quién juega?" de ORUGA: arriba y abajo eligen la parte; izquierda y derecha, la opción. */
  private tankInput(id: string, dir: 'up' | 'down' | 'left' | 'right'): boolean {
    if (this.lineupGame?.id !== 'oruga' || !this.isIn(id)) return false;
    const t = this.tankFor(id, true).tank;
    if (!t) return false;
    if (dir === 'up' || dir === 'down') t.part = (t.part + (dir === 'down' ? 1 : -1) + TANK_PARTS.length) % TANK_PARTS.length;
    else {
      t.style = cycleTank(t.style, TANK_PARTS[t.part]!.key, dir === 'right' ? 1 : -1);
      try {
        localStorage.setItem(`raster.tank.${id}`, JSON.stringify(t.style));
      } catch {
        /* sin almacenamiento */
      }
      this.localFor(id)?.tank(t.style);
    }
    this.renderLineup();
    return true;
  }

  /** Cuántos juegan: los aparatos de aquí que entraron (aunque el servidor aún no los tenga) y los celulares. */
  private lineupCount(): number {
    return this.lineupDevices().filter((d) => d.in).length;
  }

  private renderLineup(): void {
    if (!this.lineup.isOpen) return;
    this.lineup.render(this.lineupDevices(), this.lineupCount());
  }

  private lineupStart(): void {
    const want = this.lineupCount();
    if (!want) {
      this.lineup.say('Falta alguien: A en un mando, Enter o Espacio en el teclado, o el QR con un celular');
      return;
    }
    if (this.connectedCount() >= want) this.startLineupGame();
    else this.startPending = { at: performance.now(), want };
  }

  private startLineupGame(): void {
    const item = this.lineupGame;
    this.closeLineup();
    if (item?.id === 'estela') this.startEstela();
    else if (item?.id === 'trazo') this.askMontaje();
    else if (item?.id === 'oruga') this.askOrugaMode();
    this.syncTouch(); // puede llegar un momento después del toque
  }

  /** "¿Cómo juegan?" de ORUGA: todos contra todos, o juntos contra la máquina (bots). */
  private askOrugaMode(): void {
    const solo = this.connectedCount() < 2;
    this.modePick.open(
      'TANKS TANKS',
      [
        {
          id: 'oruga:vs',
          title: solo ? 'Contra dos bots' : 'Todos contra todos',
          rules: solo
            ? ['Tú contra dos tanques de la máquina', 'Gana el primero en ganar 3 rondas', 'A los 90 s sube el agua']
            : ['Cada tanque por su cuenta', 'Gana el primero en ganar 3 rondas', 'A los 90 s sube el agua'],
          players: solo ? '1 jugador' : '2 a 4 jugadores',
          art: 'vs',
        },
        {
          id: 'oruga:equipos',
          title: 'Juntos contra la máquina',
          rules: ['Ustedes en un equipo, los bots en otro', 'Entre compañeros no se dañan', 'Ganan las rondas como equipo'],
          players: '1 a 3 jugadores',
          art: 'coop',
        },
      ],
      this.orugaTeams ? 1 : 0,
    );
  }
  /** ORUGA por equipos contra los bots; "otra partida" repite lo mismo. */
  private orugaTeams = false;
  /** Dificultad de los bots de ORUGA; "otra partida" repite la misma. */
  private orugaLevel: 'facil' | 'normal' | 'dificil' = 'normal';

  /** "¿Qué tan difíciles?" de los bots de ORUGA. */
  private askOrugaLevel(): void {
    const items: PauseItem[] = [
      { id: 'nivel:facil', label: 'Fácil', hint: 'Fallan seguido y también se pelean entre ellos' },
      { id: 'nivel:normal', label: 'Normal', hint: 'Apuntan bien, pero no siempre' },
      { id: 'nivel:dificil', label: 'Difícil', hint: 'Casi no fallan' },
    ];
    this.montajePick.setTitle('¿Qué tan difíciles los bots?');
    this.montajePick.open(items, ['facil', 'normal', 'dificil'].indexOf(this.orugaLevel));
  }

  /** Mando en "¿Quién juega?": A entra (o empieza, si ya entró), B sale (o vuelve). */
  private lineupPad(pad: number, button: PadButton): void {
    const id = `pad:${pad}`;
    this.lineup.press(id);
    const inGame = this.isIn(id);
    if ((button === 'up' || button === 'down' || button === 'left' || button === 'right') && this.tankInput(id, button)) return;
    if (button === 'a' || button === 'start') {
      if (inGame) this.lineupStart();
      else this.joinInput(id);
    } else if (button === 'b') {
      if (inGame) this.leaveInput(id);
      else this.closeLineup();
    } else if (button === 'select') this.closeLineup();
  }

  /** Teclado en "¿Quién juega?": Enter / Espacio entran (o empiezan), Retroceso / Q salen, Esc vuelve. */
  private lineupKey(e: KeyboardEvent): void {
    e.preventDefault();
    if (e.code === 'Escape') {
      this.closeLineup();
      return;
    }
    const leave = e.code === 'Backspace' ? 'kb:0' : e.code === 'KeyQ' ? 'kb:1' : '';
    if (leave) {
      this.lineup.press(leave);
      this.leaveInput(leave);
      return;
    }
    const hit = KEY_ACTIONS[e.code];
    if (!hit) return;
    const id = `kb:${hit[0]}`;
    if (!this.keyboardSeen) {
      this.keyboardSeen = true;
      this.renderLineup();
    }
    this.lineup.press(id);
    if (hit[1] === 'up' || hit[1] === 'down' || hit[1] === 'left' || hit[1] === 'right') {
      this.tankInput(id, hit[1]);
      return;
    }
    if (hit[1] !== 'a') return;
    if (this.isIn(id)) this.lineupStart();
    else this.joinInput(id);
  }

  /** Antes de TRAZO: sobre qué montaje se juega (el de ahora viene marcado: A y listo). */
  private askMontaje(): void {
    // En el celular no hay pared que medir: se juega sobre lo que haya, sin preguntar.
    const info = this.touch ? undefined : this.opts.montajes?.();
    if (!info) {
      this.trazoEmpty = false;
      this.askTrazoMode();
      return;
    }
    this.montajePick.setTitle('¿Sobre qué montaje?');
    const list = info.list.length ? info.list : [{ id: info.current, name: 'Montaje 1' }];
    const items: PauseItem[] = list.map((m) => ({ id: `m:${m.id}`, label: m.name, hint: m.id === info.current ? 'El de ahora' : undefined }));
    items.push({ id: 'vacia', label: 'Pared vacía', hint: 'Sin objetos: las repisas y torres del juego' });
    if (this.opts.calibrate) items.push({ id: 'nuevo', label: 'Armar uno nuevo', hint: 'Abre el editor de superficies' });
    this.montajePick.open(items, Math.max(0, list.findIndex((m) => m.id === info.current)));
  }

  private pickMontaje(id: string): void {
    this.montajePick.close();
    const sock = this.opts.socket();
    if (!sock) return;
    if (id.startsWith('oruga:')) {
      this.modePick.close();
      this.orugaTeams = id === 'oruga:equipos';
      // Si va a haber bots, primero se elige qué tan difíciles son.
      if (this.orugaTeams || this.connectedCount() < 2) this.askOrugaLevel();
      else sock.emit('screen:start', 'oruga', { teams: false });
      return;
    }
    if (id.startsWith('nivel:')) {
      const level = id.slice('nivel:'.length);
      this.orugaLevel = level === 'facil' || level === 'dificil' ? level : 'normal';
      sock.emit('screen:start', 'oruga', { teams: this.orugaTeams, level: this.orugaLevel });
      return;
    }
    if (id.startsWith('modo:')) {
      this.modePick.close();
      this.trazoVs = id === 'modo:vs';
      sock.emit('screen:start', 'trazo', { empty: this.trazoEmpty, vs: this.trazoVs });
      return;
    }
    if (id === 'nuevo') {
      sock.emit('calibration:montaje', { action: 'new' });
      this.opts.calibrate?.();
      return;
    }
    this.trazoEmpty = id === 'vacia';
    if (id.startsWith('m:')) {
      const want = id.slice(2);
      if (want !== this.opts.montajes?.()?.current) sock.emit('calibration:montaje', { action: 'select', id: want });
    }
    this.askTrazoMode();
  }

  /**
   * "¿Cómo juegan?" en tarjetas grandes: juntos contra las sombras, o todos contra todos. Sale
   * siempre, para que se vea que hay dos modos; con un solo jugador, el segundo queda apagado.
   */
  private askTrazoMode(): void {
    const solo = this.connectedCount() < 2;
    this.modePick.open(
      'STICKBRAWL',
      [
        {
          id: 'modo:coop',
          title: 'Juntos contra las sombras',
          rules: ['10 oleadas de sombras, cada vez más', 'Se pierde si caen todos', 'Pasan por ciudad, bosque y fundición'],
          players: '1 a 4 jugadores',
          art: 'coop',
        },
        {
          id: 'modo:vs',
          title: 'Todos contra todos',
          rules: ['Rondas: queda uno en pie', 'Gana el primero en ganar 3', 'Las armas caen del cielo'],
          players: '2 a 4 jugadores',
          art: 'vs',
          locked: solo ? 'Hace falta otro jugador' : undefined,
        },
      ],
      this.trazoVs && !solo ? 1 : 0,
    );
  }

  /** En ORUGA, el que juega con el teclado (flechas o, si no, WASD) usa el mouse. */
  private mousePlayer(): LocalPlayer | null {
    if (this.roomMode !== 'oruga' || this.pause.isOpen || this.mode !== 'consola') return null;
    return [this.keyboard[0], this.keyboard[1]].find((p) => p.joined && p.playerId) ?? null;
  }

  private connectedCount(): number {
    return this.players.filter((p) => p.connected).length;
  }

  /** Bots para completar una partida: con una sola persona, dos bots (modo solitario). */
  soloBots(): number {
    const people = this.connectedCount();
    return people === 1 ? 2 : 0;
  }

  /** Empezar (o repetir) Estela, con bots si hay una sola persona. */
  private startEstela(): void {
    this.opts.socket()?.emit('screen:start', 'estela', { bots: this.soloBots() });
  }

  /** Otra partida del juego que se acaba de jugar (Estela o TRAZO). */
  private replay(): void {
    if (this.roomMode === 'trazo') this.opts.socket()?.emit('screen:start', 'trazo', { empty: this.trazoEmpty, vs: this.trazoVs });
    else if (this.roomMode === 'oruga') this.opts.socket()?.emit('screen:start', 'oruga', { teams: this.orugaTeams, level: this.orugaLevel });
    else this.startEstela();
  }

  // ─── Pausa ───

  get pauseOpen(): boolean {
    return this.pause.isOpen;
  }

  /**
   * Un juego invitado pide el menú de pausa de RASTER (`parent.postMessage({ raster: 'pausa' })`).
   * `fromGame`: lo pide desde su propia pausa (D-172), y al cerrar se vuelve a ella, no a la partida.
   */
  requestPause(fromGame = false): void {
    if (this.roomMode === 'invitado') this.openPause(fromGame);
  }

  private openPause(fromGame = false, at = 'seguir'): void {
    if (this.mode !== 'consola' || this.roomMode === 'lobby' || this.pause.isOpen) return;
    const own = this.roomMode === 'estela' || this.roomMode === 'trazo' || this.roomMode === 'oruga';
    const guest = this.roomMode === 'invitado';
    const items: PauseItem[] = [{ id: 'seguir', label: fromGame ? 'Volver al juego' : 'Seguir', look: 'main' }];
    if (own || guest) items.push({ id: 'otra', label: 'Volver a empezar' });
    items.push({ id: 'catalogo', label: 'Cambiar de juego' });
    items.push({ id: 'ajustes', label: 'Ajustes', hint: this.touch ? 'Sonido y música' : 'Sonido, música y proyección' });
    items.push({ id: 'inicio', label: 'Salir al inicio', look: 'minor' });
    if (own) {
      this.opts.socket()?.emit('screen:pause', true);
      this.pausedByMenu = true;
    }
    if (guest) this.pauseGuest(true);
    this.pauseFromGame = fromGame;
    this.inSettings = false;
    this.pause.setTitle('Pausa');
    this.pause.open(items, items.findIndex((it) => it.id === at), this.controlsHelp());
    this.syncTouch();
  }

  private pauseFromGame = false;
  private inSettings = false;
  /** Los ajustes van aparte: se tocan de vez en cuando y tapaban lo que se busca siempre (D-190). */
  private openPauseSettings(): void {
    // Con los dedos, ajustar el proyector y medir el retraso sobran (D-179).
    const fingers = !!this.touch;
    const snd = this.opts.sound;
    const lite = this.opts.lite;
    const items: PauseItem[] = [];
    if (snd) items.push({ id: 'sonido', label: snd.muted ? 'Sonido: apagado' : 'Sonido: prendido', hint: fingers ? 'Toca para cambiar' : 'A para cambiar' });
    if (this.opts.openMusic) items.push({ id: 'musica', label: 'Música', hint: fingers ? '' : 'F2, o LB y RB juntos fuera del juego' });
    if (lite) items.push({ id: 'liviano', label: lite.on ? 'Modo liviano: prendido' : 'Modo liviano: apagado', hint: 'Para equipos lentos' });
    if (this.opts.calibrate && !fingers) items.push({ id: 'proyeccion', label: 'Ajustar proyección', hint: 'Si se movió el proyector' });
    if (!fingers) items.push({ id: 'retraso', label: 'Prueba de retraso', hint: 'Si se siente lento en el proyector' });
    items.push({ id: 'atras', label: 'Volver', look: 'minor' });
    this.inSettings = true;
    this.pause.setTitle('Ajustes');
    this.pause.open(items);
  }

  /** B o Esc: de los ajustes a la pausa, y de la pausa al juego. */
  private backPause(): void {
    if (!this.inSettings) return this.closePause();
    this.pause.close();
    this.openPause(this.pauseFromGame, 'ajustes');
  }

  /** Cómo se juega lo que está en pantalla, en una línea (va en el menú de pausa). */
  private controlsHelp(): string {
    if (this.roomMode === 'estela') return 'Celular o mando: flechas giran · A: impulso. Teclado: flechas y Enter, o WASD y Espacio.';
    if (this.roomMode === 'oruga') return 'Mando: stick izquierdo anda, stick derecho apunta · mantén A y suelta para disparar · B: poder o cambiar de arma. Computador: el mouse apunta, clic dispara, clic derecho es B; las flechas andan (↑↓ también apuntan), X dispara y Z es B; o WASD, J y Espacio. Celular: ← → andan, ↑ ↓ apuntan.';
    if (this.roomMode === 'trazo') return 'Mando: stick o cruz mueven y apuntan · A salta · X o B atacan. Celular: flechas, A ataca, B salta. Teclado: flechas + Z salta y X ataca, o WASD + Espacio salta y J ataca.';
    const g = this.guestNow;
    if (!g) return '';
    if (g.controls) return g.controls;
    const arrow: Record<string, string> = { up: '↑', down: '↓', left: '←', right: '→', a: 'A', b: 'B' };
    return `Celular y mando: ${g.buttons.map((b) => `${arrow[b.action] ?? b.action} ${b.label}`).join(' · ')}. Select: catálogo.`;
  }

  /** Hay un juego invitado corriendo y nada lo tiene en pausa: los botones del mando son suyos. */
  get guestLive(): boolean {
    return this.roomMode === 'invitado' && !this.guestPaused;
  }

  /** Avisa al juego invitado que el menú lo detiene o lo suelta, y pasa el teclado a quien corresponde. */
  private pauseGuest(paused: boolean): void {
    if (this.guestPaused === paused) return;
    this.guestPaused = paused;
    const frame = this.opts.guestFrame;
    try {
      const win = frame.contentWindow as (Window & typeof globalThis) | null;
      win?.dispatchEvent(new win.CustomEvent('raster-pause', { detail: { paused } }));
      if (paused) {
        frame.blur();
        window.focus();
      } else if (!frame.hidden) {
        frame.focus();
        win?.focus();
      }
    } catch {
      /* otro origen: no pasa con los invitados de RASTER */
    }
  }

  /** Cierra el menú; `resume` sigue la partida si la pausó el menú. */
  private closePause(resume = true): void {
    if (!this.pause.isOpen) return;
    this.pause.close();
    this.syncTouch();
    if (resume) this.pauseGuest(false);
    else this.guestPaused = false;
    if (resume && this.pausedByMenu) {
      this.pausedByMenu = false;
      this.opts.socket()?.emit('screen:pause', false);
    }
  }

  private pickPause(id: string): void {
    if (id === 'seguir') this.closePause();
    else if (id === 'ajustes') this.openPauseSettings();
    else if (id === 'atras') this.backPause();
    else if (id === 'otra') {
      this.closePause(false);
      this.pausedByMenu = false;
      if (this.roomMode === 'invitado') {
        // Cualquier juego invitado vuelve a empezar igual: se carga de nuevo.
        const frame = this.opts.guestFrame;
        frame.src = frame.getAttribute('src') ?? '';
      } else this.replay();
    } else if (id === 'sonido') {
      const snd = this.opts.sound!;
      snd.setMuted(!snd.muted);
      this.pause.setLabel('sonido', snd.muted ? 'Sonido: apagado' : 'Sonido: prendido');
    } else if (id === 'liviano') {
      const lite = this.opts.lite!;
      lite.set(!lite.on);
      this.pause.setLabel('liviano', lite.on ? 'Modo liviano: prendido' : 'Modo liviano: apagado');
    } else if (id === 'musica') {
      this.opts.openMusic?.(); // encima de la pausa: al cerrarla, se sigue aquí
    } else if (id === 'proyeccion') {
      const guest = this.roomMode === 'invitado';
      this.closePause(false); // sigue en pausa mientras se calibra
      if (guest) {
        this.guestPaused = true; // el invitado no recibió "seguir": sigue quieto
        this.calibratingGuest = true;
      }
      this.opts.calibrate?.();
    } else if (id === 'retraso') {
      const guest = this.roomMode === 'invitado';
      this.closePause(false); // la partida sigue en pausa mientras se mide
      if (guest) this.guestPaused = true;
      this.lagFromPause = true;
      this.lagTest.open();
    } else if (id === 'catalogo') {
      this.closePause(false);
      this.backToCatalog();
    } else if (id === 'inicio') {
      this.closePause(false);
      this.go('inicio');
    }
  }

  /** Terminó la calibración: si se entró desde la pausa, vuelve el menú (la partida sigue en pausa). */
  calibrationDone(): void {
    if (this.calibratingGuest) {
      this.calibratingGuest = false;
      if (this.mode === 'consola' && this.roomMode === 'invitado') this.openPause();
      return;
    }
    if (this.pausedByMenu && this.mode === 'consola' && this.roomMode !== 'lobby') {
      this.pausedByMenu = false; // openPause lo vuelve a marcar
      this.openPause();
    }
  }

  /** Volver al catálogo; si la conexión se cortó, se pide apenas vuelva. */
  private pendingLobby = false;
  private backToCatalog(): void {
    const sock = this.opts.socket();
    if (sock) sock.emit('screen:lobby');
    else this.pendingLobby = true;
  }

  private playersKey = '';
  /** Lista de jugadores de la consola: solo se redibuja si cambió (llegan 60 fotos por segundo). */
  private renderPlayers(): void {
    if (this.mode !== 'consola') return;
    const connected = this.players.filter((p) => p.connected);
    const key = connected.map((p) => p.id + p.name + p.look.color).join('|');
    if (key === this.playersKey) return;
    this.playersKey = key;
    this.playersEl.replaceChildren(
      ...connected.map((p) => {
        const li = document.createElement('li');
        li.textContent = p.name;
        li.style.setProperty('--c', `var(${TEAM_COLOR_VAR[p.look.color]})`);
        return li;
      }),
    );
    if (!connected.length) {
      const li = document.createElement('li');
      li.className = 'is-empty';
      li.textContent = 'Nadie todavía';
      this.playersEl.append(li);
    }
  }

  // ─── Jugadores locales (teclado y mandos) ───

  /** Los mandos y el teclado entran en "¿Quién juega?" (no al conectarse ni al tocarlos: si no,
   *  un mando en la mesa o quien solo movió el menú sería un jugador fantasma). Al volver a la
   *  sala, los que ya estaban adentro siguen. */
  private joinLocals(): void {
    if (!this.roomCode) return;
    for (const p of [...this.keyboard, ...this.pads.values()]) if (p.joined) p.join(this.roomCode);
  }

  private leaveLocals(): void {
    for (const k of this.keyboard) k.leave();
    for (const p of this.pads.values()) p.leave();
    this.pads.clear();
  }

  /** En el celular, con un juego que trae sus propios controles y su propia salida (raster.json "touch"). */
  private get ownTouch(): boolean {
    return !!this.touch && !!this.guestNow?.touch;
  }

  /** El mando táctil: en la consola; en el catálogo solo con un menú abierto (si no, se toca la tarjeta). */
  private syncTouch(): void {
    if (!this.touch) return;
    if (!this.lineup || !this.pause) return void this.touch.show(this.mode === 'consola'); // todavía armándose (el constructor llama antes de crear los menús)
    this.touch.show(this.mode === 'consola' && !this.pause.isOpen); // la pausa se toca: el mando la taparía
    // Los menús se tocan directo: el mando no sale encima, solo «Volver» donde el menú no lo trae.
    this.touch.el.classList.toggle('is-lineup', this.lineup.isOpen);
    this.touch.el.classList.toggle('is-menu', this.lineup.isOpen || this.modePick.isOpen || this.montajePick.isOpen || this.store.isOpen);
  }

  /** Los mandos de verdad más el táctil (si esta pantalla lo usa). */
  private withTouch(pads: PadInfo[]): PadInfo[] {
    return this.touch ? [...pads, { index: TOUCH_PAD, kind: 'Táctil' }] : pads;
  }

  private syncPadPlayers(): void {
    const present = new Set(this.padInfo.map((p) => p.index));
    for (const [i, p] of this.pads) {
      if (!present.has(i)) {
        p.leave();
        this.pads.delete(i);
      }
    }
  }

  // ─── Entradas ───

  /** Abre o cierra la prueba de retraso (lo pide el panel del operador). */
  setLagTest(on: boolean): void {
    if (on) this.lagTest.open();
    else this.lagTest.close();
  }

  /**
   * Un celular en el modo consola: mueve el menú que esté abierto (catálogo, "¿Quién juega?", tienda,
   * "¿Cómo juegan?", montaje, pausa) con la cruz, A y B. En partida sus botones ya van al juego por el
   * servidor, así que aquí no hacen nada (salvo A para jugar otra vez al terminar Estela).
   */
  phoneNav(player: string, action: Action, pressed: boolean): void {
    if (this.lagTest.isOpen) {
      // En la prueba de retraso cuenta cualquier celular, también en el Modo Fiesta.
      if (pressed) this.lagTest.hit(`Celular de ${this.players.find((p) => p.id === player)?.name ?? 'alguien'}`);
      return;
    }
    if (!pressed || this.mode !== 'consola' || this.opts.blocked?.()) return;
    if (this.lineup.isOpen) {
      // El celular ya está adentro (entró con el QR): A empieza, B vuelve al catálogo.
      this.lineup.press(`phone:${player}`);
      if (action === 'a') this.lineupStart();
      else if (action === 'b') this.closeLineup();
      return;
    }
    if (this.store.isOpen || this.modePick.isOpen || this.montajePick.isOpen || this.pause.isOpen) {
      this.onPad(-1, action, true);
      return;
    }
    if (this.roomMode === 'lobby') {
      if (action === 'left' || action === 'up' || action === 'right' || action === 'down') this.moveGame(action);
      else if (action === 'a') this.launch(this.gameSel);
      else if (action === 'b') this.go('inicio');
      return;
    }
    if (action === 'a' && this.estelaOver && this.roomMode !== 'invitado') this.replay();
  }

  private onPad(pad: number, button: PadButton, pressed: boolean): void {
    if (this.knock.isOpen) {
      if (!pressed) return;
      if (button === 'a' || button === 'start') this.knock.reply(true);
      else if (button === 'b' || button === 'select') this.knock.reply(false);
      return;
    }
    if (this.lagTest.isOpen) {
      if (!pressed) return;
      if (button === 'b' || button === 'select' || button === 'start') this.lagTest.close();
      else this.lagTest.hit('Mando');
      return;
    }
    if (this.opts.padHook?.(button, pressed, pad === TOUCH_PAD)) return;
    if (this.noticePick.isOpen) {
      if (!pressed) return;
      if (button === 'up' || button === 'left') this.noticePick.move(-1);
      else if (button === 'down' || button === 'right') this.noticePick.move(1);
      else if (button === 'a' || button === 'start') this.noticePick.accept();
      else if (button === 'b' || button === 'select') this.backNotice();
      return;
    }
    if (this.joinPick.isOpen) {
      if (!pressed) return;
      if (button === 'up' || button === 'left') this.joinPick.move(-1);
      else if (button === 'down' || button === 'right') this.joinPick.move(1);
      else if (button === 'a' || button === 'start') this.joinPick.accept();
      else if (button === 'b' || button === 'select') this.joinPick.close();
      return;
    }
    if (this.mode === 'inicio') {
      if (!pressed || this.opts.blocked?.()) return;
      if (button === 'up' || button === 'down' || button === 'left' || button === 'right') this.moveHome(button);
      else if (button === 'a' || button === 'start') this.activateHome();
      else if (button === 'b' && this.homePage > 0) this.showHomePage(0);
      return;
    }
    if (this.mode === 'fiesta') {
      // En el bar los mandos solo sirven para volver al inicio (Select + Start juntos no hace falta: Select)
      // y, si hay un arte proyectado, B lo apaga para ver la sala de espera.
      if (pressed && button === 'select') this.go('inicio');
      else if (pressed && button === 'b' && this.opts.visualShowing?.()) this.stopVisualHere();
      return;
    }
    // Consola
    if (this.lineup.isOpen) {
      if (pressed) this.lineupPad(pad, button);
      return;
    }
    if (this.store.isOpen) {
      if (!pressed) return;
      if (button === 'up' || button === 'left') this.store.move(-1);
      else if (button === 'down' || button === 'right') this.store.move(1);
      else if (button === 'a' || button === 'start') this.store.accept();
      else if (button === 'y' || button === 'x') this.store.removeSelected();
      else if (button === 'b' || button === 'select') this.store.close();
      return;
    }
    if (this.modePick.isOpen) {
      if (!pressed) return;
      if (button === 'up' || button === 'left') this.modePick.move(-1);
      else if (button === 'down' || button === 'right') this.modePick.move(1);
      else if (button === 'a' || button === 'start') this.modePick.accept();
      else if (button === 'b' || button === 'select') this.modePick.back();
      return;
    }
    if (this.montajePick.isOpen) {
      if (!pressed) return;
      if (button === 'up' || button === 'left') this.montajePick.move(-1);
      else if (button === 'down' || button === 'right') this.montajePick.move(1);
      else if (button === 'a' || button === 'start') this.montajePick.accept();
      else if (button === 'b' || button === 'select') this.montajePick.close();
      return;
    }
    if (this.pause.isOpen) {
      if (!pressed) return;
      if (button === 'up' || button === 'left') this.pause.move(-1);
      else if (button === 'down' || button === 'right') this.pause.move(1);
      else if (button === 'a') this.pause.accept();
      else if (button === 'b') this.backPause();
      else if (button === 'start') this.closePause();
      return;
    }
    if (this.roomMode === 'lobby') {
      if (!pressed) return;
      if (button === 'left' || button === 'up' || button === 'right' || button === 'down') this.moveGame(button);
      else if (button === 'a' || button === 'start') this.launch(this.gameSel, `pad:${pad}`);
      else if (button === 'y') this.openStore();
      else if (button === 'b' || button === 'select') this.go('inicio');
      return;
    }
    if (button === 'select') {
      if (pressed) this.backToCatalog();
      return;
    }
    if (button === 'start') {
      if (this.roomMode === 'invitado' && this.opts.guestPad?.('start', pressed)) return; // la pausa del juego
      if (!pressed) return;
      if (this.estelaOver) this.replay();
      else this.openPause();
      return;
    }
    // TRAZO con mando (como en los juegos de peleas de stickmen): A salta, X o B atacan, y el stick
    // y la cruz mueven y apuntan (arriba no salta: así no se salta sin querer al apuntar).
    if (this.roomMode === 'oruga') {
      const action = orugaPadAction(button);
      if (action) this.pads.get(pad)?.input(action, pressed);
      return;
    }
    if (this.roomMode === 'trazo') {
      const action = trazoPadAction(button);
      if (action) this.pads.get(pad)?.input(action, pressed);
      return;
    }
    if (this.roomMode === 'invitado' && this.opts.guestPad?.(button, pressed)) return;
    if (!isAction(button)) return;
    if (this.roomMode === 'invitado') this.opts.guestKey(button, pressed);
    else if (pressed && button === 'a' && this.estelaOver) this.replay();
    else this.pads.get(pad)?.input(button, pressed);
  }

  private onKey(e: KeyboardEvent, pressed: boolean): void {
    // Esc mientras algo carga (un juego invitado) es "detener" para el navegador, y eso corta
    // la conexión de la pantalla con el servidor. Esc es de RASTER, no del navegador.
    if (e.code === 'Escape') e.preventDefault();
    if (this.knock.isOpen) {
      if (!pressed || e.repeat) return;
      if (e.code === 'Enter' || e.code === 'Space') this.knock.reply(true);
      else if (e.code === 'Escape' || e.code === 'Backspace') this.knock.reply(false);
      return;
    }
    if (this.lagTest.isOpen) {
      if (!pressed || e.repeat) return;
      if (e.code === 'Escape' || e.code === 'Backspace') this.lagTest.close();
      else this.lagTest.hit('Teclado');
      return;
    }
    if (e.target instanceof HTMLInputElement || this.opts.blocked?.()) return;
    // O: el panel del operador (D-080). En la app de computador la tarjeta la abre la app, en una
    // ventana aparte: la clave nunca pasa por esta página, donde corren los juegos invitados.
    if (pressed && !e.repeat && e.code === 'KeyO' && (this.mode === 'inicio' || this.mode === 'fiesta')) {
      if (!navigator.userAgent.includes('Electron')) {
        this.toast('Clave del panel: con la app de RASTER, tecla O; si no, en la consola del servidor.');
      }
      return;
    }
    const [slot, action] = KEY_ACTIONS[e.code] ?? [0, undefined];
    if (this.noticePick.isOpen) {
      if (!pressed) return;
      if (action === 'up' || action === 'left') this.noticePick.move(-1);
      else if (action === 'down' || action === 'right') this.noticePick.move(1);
      else if (action === 'a') this.noticePick.accept();
      else if (e.code === 'Escape' || e.code === 'Backspace') this.backNotice();
      else return;
      e.preventDefault();
      return;
    }
    if (this.joinPick.isOpen) {
      if (!pressed) return;
      if (action === 'up' || action === 'left') this.joinPick.move(-1);
      else if (action === 'down' || action === 'right') this.joinPick.move(1);
      else if (action === 'a') this.joinPick.accept();
      else if (e.code === 'Escape' || e.code === 'Backspace') this.joinPick.close();
      else return;
      e.preventDefault();
      return;
    }
    if (this.mode === 'inicio') {
      if (!pressed) return;
      if (action === 'up' || action === 'down' || action === 'left' || action === 'right') this.moveHome(action);
      else if (action === 'a') this.activateHome();
      else if ((e.code === 'Escape' || e.code === 'Backspace') && this.homePage > 0) this.showHomePage(0);
      else return;
      e.preventDefault();
      return;
    }
    if (this.mode === 'fiesta') {
      // Con un arte proyectado, Esc lo apaga y se ve la sala de espera.
      if (pressed && e.code === 'Escape' && this.opts.visualShowing?.()) {
        this.stopVisualHere();
        return;
      }
      // En el bar: Esc dos veces seguidas (con la sala en espera) vuelve al inicio.
      if (pressed && e.code === 'Escape' && this.roomMode === 'lobby') {
        const now = performance.now();
        if (now - this.barEscAt < 2500) this.go('inicio');
        else this.toast('Esc otra vez: volver al inicio');
        this.barEscAt = now;
      }
      return;
    }
    // Consola
    if (this.lineup.isOpen) {
      if (pressed && !e.repeat) this.lineupKey(e);
      return;
    }
    if (this.store.isOpen) {
      if (!pressed) return;
      e.preventDefault();
      if (action === 'up' || action === 'left') this.store.move(-1);
      else if (action === 'down' || action === 'right') this.store.move(1);
      else if (action === 'a') this.store.accept();
      else if (e.code === 'Delete' || e.code === 'KeyY') this.store.removeSelected();
      else if (e.code === 'Escape' || e.code === 'Backspace') this.store.close();
      return;
    }
    if (this.modePick.isOpen) {
      if (!pressed) return;
      e.preventDefault();
      if (action === 'up' || action === 'left') this.modePick.move(-1);
      else if (action === 'down' || action === 'right') this.modePick.move(1);
      else if (action === 'a') this.modePick.accept();
      else if (e.code === 'Escape' || e.code === 'Backspace') this.modePick.back();
      return;
    }
    if (this.montajePick.isOpen) {
      if (!pressed) return;
      e.preventDefault();
      if (action === 'up' || action === 'left') this.montajePick.move(-1);
      else if (action === 'down' || action === 'right') this.montajePick.move(1);
      else if (action === 'a') this.montajePick.accept();
      else if (e.code === 'Escape' || e.code === 'Backspace') this.montajePick.close();
      return;
    }
    if (this.roomMode === 'lobby') {
      if (!pressed) return;
      if (e.code === 'Escape' || e.code === 'Backspace') {
        this.go('inicio');
        e.preventDefault();
        return;
      }
      if (e.code === 'KeyT') {
        this.openStore();
        e.preventDefault();
        return;
      }
      if (!action) return;
      this.keyboardSeen = true;
      if (action === 'left' || action === 'up' || action === 'right' || action === 'down') this.moveGame(action);
      else if (action === 'a') this.launch(this.gameSel, `kb:${slot}`);
      e.preventDefault();
      return;
    }
    if (this.pause.isOpen) {
      if (!pressed) return;
      e.preventDefault();
      if (action === 'up' || action === 'left') this.pause.move(-1);
      else if (action === 'down' || action === 'right') this.pause.move(1);
      else if (action === 'a') this.pause.accept();
      else if (e.code === 'KeyP') this.closePause();
      else if (e.code === 'Escape' || e.code === 'Backspace') this.backPause();
      return;
    }
    if (this.roomMode === 'estela' || this.roomMode === 'trazo' || this.roomMode === 'oruga') {
      if (pressed && e.code === 'KeyP' && !this.estelaOver) {
        this.openPause();
        return;
      }
      if (pressed && e.code === 'Escape') {
        this.backToCatalog();
        return;
      }
      // TRAZO tiene su propio teclado: saltar y atacar en teclas aparte, las flechas apuntan.
      const [kslot, kaction] = this.roomMode === 'trazo' || this.roomMode === 'oruga' ? (TRAZO_KEYS[e.code] ?? [0, undefined]) : [slot, action];
      if (!kaction) return;
      e.preventDefault();
      if (pressed && kaction === 'a' && this.estelaOver) {
        this.replay();
        return;
      }
      this.keyboard[kslot].input(kaction, pressed); // solo si entró en "¿Quién juega?"
      return;
    }
    // Juego invitado con el foco en la pantalla (no en el juego). Mientras todavía carga (PULSO con su música
    // pesa varios MB), mantener Esc también vuelve al catálogo.
    if (e.code === 'Escape') {
      if (e.repeat || this.mode !== 'consola') return;
      clearTimeout(this.escTimer);
      if (pressed) this.escTimer = window.setTimeout(() => this.backToCatalog(), 700);
      return;
    }
    // Las demás teclas: pasarle el foco al juego.
    if (pressed) this.focusGuest();
  }

  private focusGuest(): void {
    const frame = this.opts.guestFrame;
    if (frame.hidden) return;
    // Mientras carga, el teclado se queda en la pantalla (si no, nadie oye el Esc que devuelve al catálogo).
    // Al terminar de cargar, watchGuestKeys le pasa el foco.
    const doc = frame.contentDocument;
    if (doc && (doc.URL === 'about:blank' || doc.readyState !== 'complete')) return;
    frame.focus();
    try {
      frame.contentWindow?.focus();
    } catch {
      /* otro origen: no pasa con los invitados de RASTER */
    }
  }

  /** Dentro del juego invitado: mantener Esc vuelve al catálogo (un toque corto sigue siendo del juego). */
  private watchGuestKeys(): void {
    let win: Window | null;
    try {
      win = this.opts.guestFrame.contentWindow;
      if (!win?.document || this.opts.guestFrame.hidden) return;
    } catch {
      return;
    }
    win.addEventListener(
      'keydown',
      (e) => {
        // La música (D-096) también se abre en medio de un juego invitado, que tiene su propio teclado.
        if (e.code === 'F2') {
          e.preventDefault();
          this.opts.openMusic?.();
          return;
        }
        if (e.code !== 'Escape') return;
        e.preventDefault(); // que el navegador no "detenga la carga" (corta la conexión)
        if (e.repeat || this.mode !== 'consola') return;
        clearTimeout(this.escTimer);
        this.escTimer = window.setTimeout(() => this.backToCatalog(), 700);
      },
      true,
    );
    win.addEventListener(
      'keyup',
      (e) => {
        if (e.code === 'Escape') clearTimeout(this.escTimer);
      },
      true,
    );
    // Tocar o mover el mouse dentro del juego muestra "Catálogo" unos segundos (en un celular
    // sin teclado ni mando es la forma de salir, además del botón atrás de Android).
    const show = () => {
      if (this.mode !== 'consola' || this.ownTouch) return;
      this.guestBack.hidden = false;
      this.wakePointer();
    };
    win.addEventListener('pointerdown', show, true);
    win.addEventListener('pointermove', show, true);
    noZoom(win);
    if (this.mode === 'consola') this.focusGuest();
  }

  toast(text: string): void {
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toastEl.hidden = true), 2600);
  }
}

/** Dos dedos juegan, no acercan la página: el acercamiento la corre y ya no vuelve sola (D-179). */
function noZoom(win: Window): void {
  win.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false }); // iPhone
  const css = win.document.createElement('style');
  css.textContent = '@media (pointer: coarse) { html { touch-action: pan-x pan-y } }';
  win.document.head.append(css);
}

function updateText(s: UpdateState): string {
  if (s.phase === 'bajando') return `Bajando la ${s.version}: ${s.pct} %`;
  if (s.phase === 'lista') return s.how === 'guarda' ? `La ${s.version} está lista: guardar en Descargas` : `La ${s.version} está lista: instalar`;
  if (s.phase === 'error') return `${s.error ?? 'No se pudo bajar'}`;
  return `Salió la ${s.version} (${s.mb} MB)`;
}

/** El elemento de la fila de arriba o de abajo que queda más cerca; pasada la última fila, da la vuelta. */
function otherRow(items: HTMLElement[], from: number, dir: 'up' | 'down'): number {
  const at = items[from];
  if (!at) return 0;
  const down = dir === 'down';
  const top = (e: HTMLElement): number => e.offsetTop;
  const bottom = (e: HTMLElement): number => e.offsetTop + e.offsetHeight;
  const x = at.offsetLeft + at.offsetWidth / 2;
  // Entre bordes, no entre centros: la foto grande de DAKART ocupa dos filas.
  const beyond = items.filter((e) => (down ? top(e) >= bottom(at) - 2 : bottom(e) <= top(at) + 2));
  const pool = beyond.length ? beyond : items;
  const edge = down ? Math.min(...pool.map(top)) : Math.max(...pool.map(bottom));
  const row = pool.filter((e) => Math.abs((down ? top(e) : bottom(e)) - edge) < 8);
  const far = (e: HTMLElement): number => Math.max(0, e.offsetLeft - x, x - e.offsetLeft - e.offsetWidth);
  return items.indexOf(row.reduce((a, b) => (far(b) < far(a) ? b : a)));
}

/** Le deja dicho a DAKART en qué menú abrir (lo lee y lo borra al arrancar). */
function enterAt(menu: 'amigos' | null): void {
  try {
    if (menu) sessionStorage.setItem('dakart.entrar', menu);
    else sessionStorage.removeItem('dakart.entrar');
  } catch {
    /* sin permiso para guardar: abre en su portada */
  }
}

function isAction(b: PadButton): b is Action {
  return (ACTIONS as readonly string[]).includes(b);
}

function byId(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Falta #${id} en la pantalla`);
  return el;
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
