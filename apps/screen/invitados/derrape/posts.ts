// DAKART con amigos: los puestos de quien no maneja (D-193). El copiloto va en el carro de un piloto, con la carta, y le
// canta por dónde; quien lleva la transmisión escoge las cámaras que ven los demás.

import { SIGNS, type Mate, type Post, type Sign } from '../../../../packages/games/derrape/wire.ts';

/** Lo que se le puede cantar al piloto: cómo se lee, con qué se dice y su dibujo. */
export const SAY: Record<Sign, { name: string; key: string; pad: 'left' | 'right' | 'up' | 'down' | 'a'; icon: string }> = {
  izq: { name: 'Izquierda', key: 'Izquierda', pad: 'left', icon: 'M14 4L5 12l9 8M5 12h15' },
  der: { name: 'Derecha', key: 'Derecha', pad: 'right', icon: 'M10 4l9 8-9 8M19 12H4' },
  dale: { name: 'Dale', key: 'Arriba', pad: 'up', icon: 'M4 13l8-9 8 9M12 4v16' },
  frena: { name: 'Frena', key: 'Abajo', pad: 'down', icon: 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM8 12h8' },
  ojo: { name: '¡Ojo!', key: 'Espacio', pad: 'a', icon: 'M12 3l10 18H2zM12 10v5M12 17.5v1' },
};
/** La seña de cada tecla. Las flechas y las letras de siempre. */
export const SIGN_KEYS: Record<string, Sign> = { ArrowLeft: 'izq', KeyA: 'izq', Numpad4: 'izq', ArrowRight: 'der', KeyD: 'der', Numpad6: 'der', ArrowUp: 'dale', KeyW: 'dale', Numpad8: 'dale', ArrowDown: 'frena', KeyS: 'frena', Numpad2: 'frena', Space: 'ojo', Numpad0: 'ojo' };
export const drawSign = (s: Sign): string => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SAY[s].icon}"/></svg>`;

export interface Choice { as: Post | null; con?: number; label: string }
/** En qué carro va alguien: el suyo, o el de su piloto. */
export const carOf = (m: Pick<Mate, 'id' | 'post' | 'with'>): number => (m.post === 'copi' ? (m.with ?? 0) : m.id);
const nameOf = (crew: readonly Mate[], id: number | undefined): string => crew.find((m) => m.id === id)?.name ?? 'nadie';
/** El puesto de alguien, como se lee en la lista. Vacío si es piloto. */
export const postName = (m: Mate, crew: readonly Mate[]): string => (m.post === 'copi' ? `copiloto de ${nameOf(crew, m.with)}` : m.post === 'tele' ? 'lleva la transmisión' : '');
/** Los puestos que puede escoger ahora, en el orden en que pasan. `live`: ya hay una carrera andando y no la corre. */
export function choices(crew: readonly Mate[], me: number, live: boolean): Choice[] {
  const others = crew.filter((m) => m.id !== me), free = others.filter((m) => !m.bot && !m.post && (!live || m.racing) && !others.some((q) => q.post === 'copi' && q.with === m.id));
  return [
    { as: null, label: live ? 'piloto en la próxima' : 'piloto' },
    ...free.map((m): Choice => ({ as: 'copi', con: m.id, label: `copiloto de ${m.name}` })),
    ...(others.some((m) => m.post === 'tele') ? [] : [{ as: 'tele' as const, label: 'transmisión' }]),
  ];
}
/** Cuál de esos tiene puesto. */
export const chosen = (list: readonly Choice[], me: Mate | undefined): number => Math.max(0, list.findIndex((c) => c.as === (me?.post ?? null) && c.con === (me?.post === 'copi' ? me.with : undefined)));

/** Cuánto queda una seña a la vista, en milisegundos. */
const STAY = 1900;
/** La seña que se ve en grande, y la barra con la que el copiloto las da. */
export class SignBoard {
  private readonly out = document.getElementById('hud-sign')!;
  private readonly bar = document.getElementById('hud-copi')!;
  private timer = 0;
  constructor(say: (s: Sign) => void) {
    for (const s of SIGNS) {
      const b = document.createElement('button');
      b.type = 'button'; b.tabIndex = -1; b.dataset.sign = s;
      b.innerHTML = `${drawSign(s)}<b>${SAY[s].name}</b>`;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); say(s); });
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      this.bar.append(b);
    }
  }
  /** `own`: la dio este mismo equipo, y basta con que se marque en la barra. */
  show(s: Sign, own = false): void {
    if (own) { const b = this.bar.querySelector<HTMLElement>(`[data-sign="${s}"]`)!; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); return; }
    this.out.innerHTML = `${drawSign(s)}<b>${SAY[s].name}</b>`;
    this.out.dataset.sign = s;
    this.out.hidden = true; void this.out.offsetWidth; this.out.hidden = false;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => { this.out.hidden = true; }, STAY);
  }
  clear(): void { clearTimeout(this.timer); this.out.hidden = true; }
}
