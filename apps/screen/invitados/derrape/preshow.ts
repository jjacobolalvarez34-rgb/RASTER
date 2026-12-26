// DAKART: la previa de un evento (D-151). Desde que abre la sala hasta la hora de la salida, la transmisión va dando
// vueltas: la tierra, la cabina, quién apoya, los equipos que ya llegaron y la carta. Aquí está qué sale y qué se dice.

import { DOORS, type DakartEvent } from '../../../../packages/games/derrape/event.ts';
import type { Race } from '../../../../packages/games/derrape/race.ts';
import type { Mate } from '../../../../packages/games/derrape/wire.ts';
import { booth } from './broadcast.ts';
import { CLIPS, type Clip } from './narrator.ts';
import type { Cut } from './opening.ts';
import { REPLY, type Line } from './talk.ts';

export interface Pre {
  event: DakartEvent;
  /** Milisegundos para la salida, con el reloj de la sala. */
  left(): number;
  crew(): readonly Mate[];
  /** Si cambió quiénes están en la sala, el campamento con los de ahora. */
  gather(): Race | null;
  /** Cuántos miran. */
  eyes(): number;
  me: number;
}
/** A qué hora es, en la hora de quien lo lee. */
export const hourOf = (at: number): string => new Date(at).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
/** Cuándo es, corto, para la lista. */
export function whenOf(at: number, now: number): string {
  const left = at - now;
  if (left <= 0) return 'en vivo';
  if (left < 60 * 60_000) return `en ${Math.ceil(left / 60_000)} min`;
  const day = (t: number): number => new Date(t).setHours(0, 0, 0, 0), days = Math.round((day(at) - day(now)) / 86_400_000);
  return `${days === 0 ? 'hoy' : days === 1 ? 'mañana' : new Date(at).toLocaleDateString('es-CO', { weekday: 'short', day: 'numeric', month: 'short' })}, ${hourOf(at)}`;
}
export const isOpen = (e: DakartEvent, now: number): boolean => now >= e.at - DOORS;
/** Reloj de la cuenta: 1:05:09, 12:34 o 0:07. */
export function countOf(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), two = (n: number): string => String(n).padStart(2, '0');
  return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

const say = (c: Clip): Line => ({ who: 0, text: c[0], clips: [c] }), her = (text: string): Line => ({ who: 1, text });
/** Cuánto dura en pantalla: lo grabado, lo que dure; lo que sale en letras, lo que se tarda en leerlo. */
export const span = (l: Line): number => (l.clips ? l.clips.reduce((n, c) => n + c[2], 0) + 0.5 : Math.max(3, 1.2 + l.text.length * 0.062));
const joke = (n: number): Line[] => { const bank = CLIPS.mesa!, i = n % bank.length; return [say(bank[i]!), her(REPLY[i]!)]; };
export function camp(n: number): string { return n ? (n === 1 ? 'Ya hay un equipo en el campamento.' : `Ya hay ${n} equipos en el campamento.`) : 'Todavía no llega el primer equipo. La sala ya está abierta.'; }

/** Una vuelta de la previa. La primera saluda y dice de qué se trata; las demás cambian de charla y de tomas. */
export function round(r: Race, p: Pre, lap: number): Cut[] {
  const { event: e } = p, cuts: Cut[] = [], n = p.crew().length;
  const talk = (lines: Line[]): void => { if (booth(r)) cuts.push({ scene: 'cabina', shot: 0, seconds: lines.reduce((t, l) => t + span(l), 0), lines }); };
  for (let i = 0; i < 3; i++) cuts.push({ scene: 'tierra', shot: (i + lap) % 3, seconds: 4.5 });
  talk(lap ? joke(lap * 2) : [say(CLIPS.abre![0]!), her(`Esto es ${e.name}. La salida es a las ${hourOf(e.at)}, en ${r.track.map.name}.`), ...(e.note ? [her(e.note)] : [])]);
  if (e.sponsors.length) cuts.push({ scene: 'apoyo', shot: (lap + 1) % 3, seconds: 7 });
  for (let i = 0; i < Math.min(3, n, r.racers.length); i++) cuts.push({ scene: 'equipos', shot: i, seconds: 3.6 });
  cuts.push({ scene: 'mapa', shot: 0, seconds: 11 });
  talk([...joke(lap * 2 + 1), her(camp(n)), ...(lap && e.note && lap % 3 === 0 ? [her(e.note)] : [])]);
  return cuts;
}
