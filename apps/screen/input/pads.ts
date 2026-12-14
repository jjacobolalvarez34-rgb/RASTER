// Mandos (D-019): Xbox, PlayStation, Nintendo y genéricos, con cable o inalámbricos.
//
// El navegador los entrega con la API de gamepad. Los conocidos traen la distribución
// "standard" (botón 0 = el de abajo: A en Xbox, X en PlayStation, B en Nintendo).
// Los genéricos a veces no: ahí se toma cualquiera de los 4 botones principales como A,
// y la cruz puede llegar como ejes (6 y 7) o como un "sombrero" en un solo eje (9).
//
// Cada mando se lee como cinco intenciones (arriba, abajo, izquierda, derecha, A) más
// B (volver), X (el de la izquierda: Cuadrado en PlayStation), Y, los bumpers (LB, RB),
// los gatillos (LT, RT), Start y Select.
// El navegador no muestra el mando hasta que se aprieta un botón: ese primer botón ya cuenta
// (antes se guardaba sin usarlo y había que apretar dos veces).

import type { Action } from '@raster/shared';

export type PadButton = Action | 'b' | 'x' | 'y' | 'lb' | 'rb' | 'lt' | 'rt' | 'start' | 'select';
export const PAD_BUTTONS: readonly PadButton[] = ['up', 'down', 'left', 'right', 'a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'start', 'select'];
/** Los gatillos son analógicos: cuentan como apretados desde la mitad del recorrido. */
const TRIGGER = 0.5;

export interface PadEvents {
  /** Un mando apretó o soltó algo. `pad` es el índice del mando (0..3). */
  onButton(pad: number, button: PadButton, pressed: boolean): void;
  /** Se conectó o desconectó un mando. */
  onChange?(pads: PadInfo[]): void;
  /**
   * Stick derecho inclinado (ORUGA apunta con él): ángulo en radianes, 0 a la derecha y π/2 arriba.
   * Solo avisa cuando está inclinado de verdad y el ángulo cambió.
   */
  onStick?(pad: number, angle: number): void;
}

export interface PadInfo {
  index: number;
  /** Nombre corto para mostrar: "Xbox", "PlayStation", "Nintendo" o "Mando". */
  kind: string;
}

const DEAD = 0.5;

/** Qué tipo de mando es, por el nombre que da el sistema. */
export function padKind(id: string): string {
  const s = id.toLowerCase();
  if (/xbox|xinput|microsoft|045e/.test(s)) return 'Xbox';
  if (/playstation|dualshock|dualsense|sony|054c|wireless controller/.test(s)) return 'PlayStation';
  if (/nintendo|switch|pro controller|joy-con|057e/.test(s)) return 'Nintendo';
  return 'Mando';
}

/** Dirección de un "sombrero" (cruz en un solo eje): valores de -1 a 1 en pasos de 1/7. */
export function hatDirections(v: number): Partial<Record<Action, boolean>> {
  if (v < -1.05 || v > 1.05) return {}; // suelto (muchos mandos dan ~1.28)
  const step = Math.round((v + 1) * 3.5); // 0 arriba, 1 arriba-der, 2 der, 3 abajo-der, 4 abajo, 5 abajo-izq, 6 izq, 7 arriba-izq
  return {
    up: step === 0 || step === 1 || step === 7,
    right: step === 1 || step === 2 || step === 3,
    down: step === 3 || step === 4 || step === 5,
    left: step === 5 || step === 6 || step === 7,
  };
}

/** Ángulo del stick derecho (ejes 2 y 3) si está inclinado más de la mitad; si no, null. */
export function rightStickAngle(gp: Pick<Gamepad, 'axes'>): number | null {
  const x = gp.axes[2] ?? 0;
  const y = gp.axes[3] ?? 0;
  if (Math.hypot(x, y) < DEAD) return null;
  return Math.atan2(0 - y || 0, x); // `|| 0`: sin -0 (atan2 daría -π en vez de π)
}

/** Estado de los botones de un mando, ya traducido a intenciones de RASTER. */
export function readPad(gp: Pick<Gamepad, 'mapping' | 'buttons' | 'axes'>): Record<PadButton, boolean> {
  const b = (i: number) => !!gp.buttons[i]?.pressed;
  const ax = (i: number) => gp.axes[i] ?? 0;
  const standard = gp.mapping === 'standard';
  const state: Record<PadButton, boolean> = {
    up: ax(1) < -DEAD,
    down: ax(1) > DEAD,
    left: ax(0) < -DEAD,
    right: ax(0) > DEAD,
    a: false,
    b: false,
    x: false,
    y: false,
    lb: false,
    rb: false,
    lt: false,
    rt: false,
    start: false,
    select: false,
  };
  if (standard) {
    state.up ||= b(12);
    state.down ||= b(13);
    state.left ||= b(14);
    state.right ||= b(15);
    state.a = b(0);
    state.b = b(1);
    state.x = b(2);
    state.y = b(3);
    state.lb = b(4);
    state.rb = b(5);
    state.lt = (gp.buttons[6]?.value ?? 0) > TRIGGER || b(6);
    state.rt = (gp.buttons[7]?.value ?? 0) > TRIGGER || b(7);
    state.select = b(8);
    state.start = b(9);
  } else {
    // Genéricos: cruz como ejes 6/7 o como sombrero en el eje 9.
    if (gp.axes.length > 7) {
      state.left ||= ax(6) < -DEAD;
      state.right ||= ax(6) > DEAD;
      state.up ||= ax(7) < -DEAD;
      state.down ||= ax(7) > DEAD;
    }
    if (gp.axes.length > 9) {
      const hat = hatDirections(ax(9));
      state.up ||= !!hat.up;
      state.down ||= !!hat.down;
      state.left ||= !!hat.left;
      state.right ||= !!hat.right;
    }
    // Algunos genéricos mandan la cruz como botones 12..15 aunque no digan "standard".
    state.up ||= b(12);
    state.down ||= b(13);
    state.left ||= b(14);
    state.right ||= b(15);
    state.a = b(0) || b(2); // el de abajo o el de la izquierda, según el fabricante
    state.b = b(1) || b(3);
    // Bumpers: casi todos los genéricos los mandan como 4 y 5. Los gatillos y Start/Select
    // cambian de lugar según el fabricante (6/7 pueden ser gatillos o Select/Start).
    state.lb = b(4);
    state.rb = b(5);
    state.select = b(8) || b(6);
    state.start = b(9) || b(7);
  }
  return state;
}

/**
 * TRAZO con mando (2026-12-14): A o LB saltan; X, B, RB o RT atacan y disparan; el stick y la cruz
 * mueven a los lados y apuntan arriba y abajo. Abajo + A baja de la plataforma.
 */
export function trazoPadAction(button: PadButton): Action | null {
  if (button === 'a' || button === 'lb') return 'b';
  if (button === 'x' || button === 'b' || button === 'rb' || button === 'rt') return 'a';
  if (button === 'left' || button === 'right' || button === 'down' || button === 'up') return button;
  return null;
}

/**
 * ORUGA con mando (2026-12-14, pedido del dueño): el stick izquierdo y la cruz solo andan; el cañón
 * se apunta con el stick derecho (`onStick`), así andar no mueve el cañón. A, RB o RT disparan
 * (mantener y soltar); B, X o LB usan el poder o cambian de arma.
 */
export function orugaPadAction(button: PadButton): Action | null {
  if (button === 'a' || button === 'rb' || button === 'rt') return 'a';
  if (button === 'b' || button === 'x' || button === 'lb') return 'b';
  if (button === 'left' || button === 'right') return button;
  return null;
}

/**
 * TRAZO con teclado (2026-12-14). Las flechas y WASD mueven y apuntan; saltar y atacar van en
 * teclas aparte para no saltar al apuntar:
 *  - flechas: Z, Shift derecho o Ctrl derecho saltan; X o Enter atacan;
 *  - WASD: Espacio salta; J o F atacan.
 */
export const TRAZO_KEYS: Record<string, [slot: 0 | 1, action: Action]> = {
  ArrowUp: [0, 'up'],
  ArrowDown: [0, 'down'],
  ArrowLeft: [0, 'left'],
  ArrowRight: [0, 'right'],
  KeyZ: [0, 'b'],
  ShiftRight: [0, 'b'],
  ControlRight: [0, 'b'],
  KeyX: [0, 'a'],
  Enter: [0, 'a'],
  KeyW: [1, 'up'],
  KeyS: [1, 'down'],
  KeyA: [1, 'left'],
  KeyD: [1, 'right'],
  Space: [1, 'b'],
  KeyJ: [1, 'a'],
  KeyF: [1, 'a'],
};

/** Lee los mandos en cada cuadro y avisa solo los cambios. */
export class Pads {
  private last = new Map<number, Record<PadButton, boolean>>();
  private lastStick = new Map<number, number>();
  private known = '';
  private raf = 0;

  constructor(private readonly events: PadEvents) {
    // Sin mandos no se sondea nada (la latencia manda): el ciclo arranca con el primer mando
    // y se detiene cuando se desconecta el último.
    window.addEventListener('gamepadconnected', () => this.wake());
    window.addEventListener('gamepaddisconnected', () => this.poll());
    if (this.connected().length) this.wake();
  }

  private wake(): void {
    if (this.raf) return;
    const loop = () => {
      this.poll();
      this.raf = this.connected().length ? requestAnimationFrame(loop) : 0;
    };
    this.raf = requestAnimationFrame(loop);
  }

  list(): PadInfo[] {
    return this.connected().map((gp) => ({ index: gp.index, kind: padKind(gp.id) }));
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private connected(): Gamepad[] {
    const all = navigator.getGamepads?.() ?? [];
    return [...all].filter((g): g is Gamepad => !!g && g.connected);
  }

  private poll(): void {
    const pads = this.connected();
    const key = pads.map((p) => `${p.index}:${p.id}`).join('|');
    if (key !== this.known) {
      this.known = key;
      for (const i of [...this.last.keys()]) if (!pads.some((p) => p.index === i)) this.last.delete(i);
      this.events.onChange?.(this.list());
    }
    for (const gp of pads) {
      const now = readPad(gp);
      const before = this.last.get(gp.index);
      this.last.set(gp.index, now);
      // Primera lectura: lo que ya está apretado cuenta (es el botón que hizo aparecer el mando).
      for (const btn of PAD_BUTTONS) {
        if (now[btn] !== (before ? before[btn] : false)) this.events.onButton(gp.index, btn, now[btn]);
      }
      if (this.events.onStick) {
        const angle = rightStickAngle(gp);
        const prev = this.lastStick.get(gp.index);
        // Solo cambios de más de un grado (así no se manda lo mismo en cada cuadro).
        if (angle !== null && (prev === undefined || Math.abs(Math.atan2(Math.sin(angle - prev), Math.cos(angle - prev))) > 0.017)) {
          this.lastStick.set(gp.index, angle);
          this.events.onStick(gp.index, angle);
        }
      }
    }
  }
}
