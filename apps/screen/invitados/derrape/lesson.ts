// DAKART: la escuela de manejo (D-168). Un paso a la vez, en campo abierto: se explica con el botón del control que se
// tiene en la mano y se pasa cuando se hizo de verdad. Aquí no se dibuja: solo se sabe qué sigue.

import { putCar, type CarInput } from '../../../../packages/games/derrape/physics.ts';
import type { Race } from '../../../../packages/games/derrape/race.ts';

export type Device = 'teclado' | 'mando' | 'celular';
/** Con qué se está jugando y cómo tiene puestos los controles. */
export interface Hands { device: Device; btn: (b: string) => string; manual: boolean; triggers: boolean; /** Con los dedos en la pantalla del juego. */ touch?: boolean }
/** Lo que pasó en este cuadro. */
export interface Seen { input: CarInput; /** Apretó el freno de mano, no el freno girando. */ lever: boolean; view: number; aim: number; sheet: boolean }
interface Memory { left: number; right: number; hold: number; view: number; opened: boolean }
export interface Step {
  id: string;
  title: string;
  text: (h: Hands) => string;
  /** Deja listo lo que el paso necesita. */
  begin?: (r: Race) => void;
  /** Cuánto lleva hecho, de 0 a 1. */
  done: (r: Race, e: Seen, m: Memory, dt: number) => number;
  /** Con esto en la mano el paso no existe. */
  not?: (h: Hands) => boolean;
}
const b = (s: string): string => `<b>${s}</b>`;
const pick = (h: Hands, keys: string, pad: string, phone: string): string => b(h.device === 'teclado' ? keys : h.device === 'mando' ? pad : phone);
/** En la pantalla táctil los botones llevan su nombre escrito; en el celular que hace de control, no. */
const tap = (h: Hands, name: string, remote: string): string => (h.touch ? name : remote);
export const gasOf = (h: Hands): string => pick(h, 'W o flecha arriba', h.triggers ? h.btn('A') : h.btn('RT'), tap(h, 'Acelerar', 'A'));
export const brakeOf = (h: Hands): string => pick(h, 'S o flecha abajo', h.triggers ? h.btn('X') : h.btn('LT'), tap(h, 'Freno', 'abajo'));
export const handOf = (h: Hands): string => (h.touch && h.device === 'celular' ? b('Freno de mano') : h.device === 'celular' ? `${b('A')} y ${b('abajo')} a la vez` : pick(h, 'Espacio', h.btn('B'), ''));
export const nitroOf = (h: Hands): string => pick(h, 'Shift', h.triggers || h.manual ? h.btn(h.triggers ? 'RB' : 'X') : h.btn('RB'), tap(h, 'Nitro', 'arriba'));
export const upOf = (h: Hands): string => pick(h, 'E', h.btn(h.triggers ? 'RT' : 'RB'), '');
export const downOf = (h: Hands): string => pick(h, 'Q', h.btn(h.triggers ? 'LT' : 'LB'), '');
export const fixOf = (h: Hands): string => pick(h, 'F', h.btn('X'), tap(h, 'Reparar', 'arriba'));
const phone = (h: Hands): boolean => h.device === 'celular';
const remote = (h: Hands): boolean => phone(h) && !h.touch;

/** El carro queda sobre el camino, a `back` metros del primer hito. */
function near(r: Race, back: number): void {
  const h = r.track.world!.hitos[0]!, c = r.racers[0]!.car;
  putCar(c, r.track, Math.max(20, h.s - back), 0, 0);
  r.events.push({ type: 'vuelve', who: 0 } as never);
}
const sliding = (r: Race, e: Seen): boolean => Math.abs(r.racers[0]!.car.speed) > 6 && e.input.hand && Math.abs(e.input.steer) > 0.2;
export const STEPS: readonly Step[] = [
  { id: 'gas', title: 'Acelera', text: (h) => `Mantén ${gasOf(h)} hasta pasar de 50 km/h.`, done: (r) => (r.racers[0]!.car.speed * 3.6) / 50 },
  { id: 'freno', title: 'Frena', text: (h) => `Ahora ${brakeOf(h)} hasta parar. Si sigues, el carro da reversa.`, done: (r, _e, m) => { const v = r.racers[0]!.car.speed; if (v > 8) m.opened = true; return m.opened ? (v < 1.5 ? 1 : 0.9 - v / 25) : 0; } },
  { id: 'giro', title: 'Gira', text: (h) => `Andando, gira a los dos lados con ${pick(h, 'A y D, o las flechas', 'el stick izquierdo', tap(h, 'la franja de la izquierda', 'izquierda y derecha'))}.`, done: (r, e, m, dt) => { if (r.racers[0]!.car.speed > 4) { if (e.input.steer > 0.4) m.left += dt; if (e.input.steer < -0.4) m.right += dt; } return (Math.min(0.7, m.left) + Math.min(0.7, m.right)) / 1.4; } },
  { id: 'cambios', title: 'Cambia de marcha', text: (h) => `${upOf(h)} sube y ${downOf(h)} baja. Sube cuando el tacómetro llegue a lo rojo, hasta tercera.`, not: (h) => !h.manual, done: (r) => (r.racers[0]!.car.gear - 1) / 2 },
  { id: 'curva', title: 'Frena girando', text: (h) => `Con velocidad, gira a fondo y toca ${brakeOf(h)}. El freno también sirve para derrapar: la cola se va de lado y el carro pierde velocidad.`, done: (r, e, m, dt) => { if (sliding(r, e) && !e.lever) m.hold += dt; return m.hold / 0.6; } },
  { id: 'derrape', title: 'Ahora con el freno de mano', text: (h) => `Gira y toca ${handOf(h)}${h.device === 'celular' && !h.touch ? '' : ', sin soltar el acelerador'}. No es para parar: derrapa aunque gires poco, y sales de la curva con más velocidad.`, done: (r, e, m, dt) => { if (sliding(r, e) && e.lever) m.hold += dt; return m.hold / 0.7; } },
  { id: 'nitro', title: 'Usa el nitro', text: (h) => `Acelera y mantén ${nitroOf(h)}. Se recarga derrapando y saltando.`, begin: (r) => { r.racers[0]!.nitro = 1; }, done: (r, _e, m, dt) => { if (r.racers[0]!.car.boost > 0.2) m.hold += dt; return m.hold / 0.8; } },
  { id: 'camara', title: 'Cambia la cámara', text: (h) => `${pick(h, 'C', h.btn('Y'), 'El botón de la cámara')} pasa por las cuatro vistas: cerca, lejos, capó y cabina.`, not: remote, done: (_r, e, m) => { if (m.view < 0) m.view = e.view; return e.view === m.view ? 0 : 1; } },
  { id: 'atras', title: 'Mira atrás', text: (h) => `Mantén ${pick(h, 'Z', 'el stick derecho hacia abajo', '')}. En la cabina verás el retrovisor.`, not: phone, done: (_r, e, m, dt) => { if (Math.abs(e.aim) > 2.2) m.hold += dt; return m.hold / 0.4; } },
  { id: 'carta', title: 'Abre la carta', text: (h) => `${pick(h, 'T', 'Cruceta arriba', 'Tocar el mapa')} abre el mapa grande, y otra vez lo cierra. El juego no se detiene.`, not: remote, done: (_r, e, m) => { if (e.sheet) m.opened = true; return m.opened ? (e.sheet ? 0.5 : 1) : 0; } },
  { id: 'hito', title: 'Marca el hito', text: () => 'La torre roja y blanca es un hito. Sigue la brújula de arriba y llega hasta el anillo rojo.', begin: (r) => { r.trek!.next = 0; r.racers[0]!.fuel = 1; near(r, 260); }, done: (r) => { const h = r.track.world!.hitos[0]!, c = r.racers[0]!.car; return r.trek!.next > 0 ? 1 : Math.min(0.95, Math.max(0, 1 - (Math.hypot(h.x - c.x, h.z - c.z) - 45) / 215)); } },
  {
    id: 'taller', title: 'Repara el carro', text: (h) => `Te golpeamos el carro a propósito. Dentro del anillo verde, mantén ${fixOf(h)} diez segundos: queda como nuevo y con el tanque lleno.`,
    begin: (r) => { const a = r.racers[0]!, h = r.track.world!.hitos[0]!; r.trek!.next = Math.max(1, r.trek!.next); a.health = 45; a.fuel = 0.4; a.parts.forEach((_, i) => { a.parts[i] = i < 3 ? 0.6 : 0.2; }); a.dents.set([0.4, 0.1, 1.7, 0.22, -0.6, 0.1, 1.2, 0.16]); if (Math.hypot(h.x - a.car.x, h.z - a.car.z) > 65) near(r, 30); },
    done: (r) => { const a = r.racers[0]!; return a.health > 99 && a.fuel > 0.95 ? 1 : Math.min(0.99, r.trek!.stop / 10); },
  },
];

/** Cuánto se deja ver el paso cumplido antes del que sigue. */
const REST = 1.1;
export class Lesson {
  at = 0;
  progress = 0;
  /** Segundos desde que se cumplió el paso; 0 = todavía no. */
  passed = 0;
  over = false;
  private steps: Step[];
  private m: Memory = Lesson.blank();
  private begun = false;
  private static blank(): Memory { return { left: 0, right: 0, hold: 0, view: -1, opened: false }; }
  constructor(h: Hands) { this.steps = STEPS.filter((s) => !s.not?.(h)); }
  get step(): Step { return this.steps[this.at]!; }
  get count(): number { return this.steps.length; }
  /** Avanza. Devuelve true en el momento de cumplir un paso. */
  tick(r: Race, e: Seen, dt: number): boolean {
    if (this.over || r.time < 0) return false;
    if (this.passed > 0) { if ((this.passed += dt) > REST) this.next(); return false; }
    if (!this.begun) { this.begun = true; this.step.begin?.(r); }
    this.progress = Math.max(0, Math.min(1, this.step.done(r, e, this.m, dt)));
    if (this.progress < 1) return false;
    this.passed = 0.001;
    return true;
  }
  skip(): void { if (!this.over) this.next(); }
  /** Cambió de teclado a control, o al revés: se quitan los pasos que faltan y ya no aplican, y vuelven los que sí. */
  hands(h: Hands): void {
    const now = this.step, seen = new Set(this.steps.slice(0, this.at).map((s) => s.id)), all = STEPS.filter((s) => seen.has(s.id) || s === now || !s.not?.(h));
    this.steps = all; this.at = all.indexOf(now);
  }
  private next(): void {
    this.passed = 0; this.progress = 0; this.begun = false; this.m = Lesson.blank();
    if (this.at + 1 >= this.steps.length) this.over = true; else this.at++;
  }
}
/** En qué se diferencian los dos frenos. El juego convierte el freno en derrape al girar a fondo (`brakeOrDrift`). */
export const BRAKES = 'El <b>freno</b> para el carro; girando a fondo, además derrapa. El <b>freno de mano</b> no es para parar: derrapa aunque gires poco y sin soltar el acelerador.';
/** Todos los controles, para tenerlos a la vista. */
export function sheetOf(h: Hands): [what: string, how: string][] {
  const all: [string, string][] = [
    ['Acelerar', gasOf(h)], ['Frenar y reversa', brakeOf(h)], ['Girar', pick(h, 'A y D', 'Stick izquierdo', tap(h, 'Franja izquierda', 'Izquierda y derecha'))], ['Freno de mano', handOf(h)], ['Nitro', nitroOf(h)],
    ['Reparar en un hito', fixOf(h)], ['Pausa', pick(h, 'P', h.btn('Start'), 'En la pantalla')],
  ];
  if (phone(h)) return h.touch ? [...all, ['Cámara', b('Botón de la cámara')], ['Carta grande', b('Tocar el mapa')], ['Lo demás', b('En la pausa')]] : all;
  if (h.manual) all.push(['Cambios', `${upOf(h)} y ${downOf(h)}`]);
  return [...all, ['Volver a la vía', pick(h, 'R', h.btn('Select'), '')], ['Cámara', pick(h, 'C', h.btn('Y'), '')], ['Mirar atrás', pick(h, 'Z', 'Stick derecho abajo', '')], ['Carta grande', pick(h, 'T', 'Cruceta arriba', '')], ['Transmisión', pick(h, 'B', 'Cruceta abajo', '')], ['Radio', pick(h, 'G', 'Hundir stick derecho', '')], ['Tomar una foto', pick(h, 'O', 'Hundir los dos sticks', '')]];
}
