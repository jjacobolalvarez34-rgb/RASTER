// DAKART: el guion de una etapa del rally (D-153). Una lista de señales: cuándo pasa algo, qué se dice y qué hace cada
// rival. No dibuja nada ni guarda nada. Para sumar una mecánica nueva: una condición más en `When`, una acción más en
// `Act`, y listo; lo que deba recordarse entre etapas se deja en `flags`.

import type { Race, Racer } from './race.ts';
import { DT, putCar } from './physics.ts';
import { clamp, smooth } from './util.ts';

/** Quién habla: la cabina de la transmisión, el equipo por el radio, o un rival por su nombre. */
export type Speaker = 'chucho' | 'marisol' | 'berta' | (string & {});
export type Say = readonly [who: Speaker, text: string];
/** Cómo corre un rival. `pace`: 1 es lo suyo. `gap`: metros a los que quiere ir del jugador (positivo, adelante). */
export interface Role { pace?: number; gap?: number | null; rage?: number; /** Va por la ruta principal, no por una alterna. */ main?: boolean }
export type When =
  | { /** Segundos de carrera. */ time: number }
  | { /** El jugador marcó este hito (1 = el primero). */ mark: number }
  | { /** Un rival pasó por este hito. */ passed: string; mark: number }
  | { /** Parte de la ruta que lleva el jugador, de 0 a 1. */ far: number }
  | { /** El jugador tiene a este rival a menos de `within` metros. */ near: string; within: number }
  | { /** Se dejó esta marca en la historia. */ flag: string }
  | { /** El jugador ayudó a este rival en esta misma etapa. */ aid: string }
  | { /** El carro del jugador bajó de esta salud. */ hurt: number }
  | { /** El jugador llegó. */ done: true };
export type Act =
  | { who: string; role: Role }
  | { /** Se vara en el hito que le sigue al jugador, hasta que lo ayuden o pasen `secs` segundos. */ stuck: string; secs: number }
  | { flag: string }
  | { kits: number }
  | { /** El cielo se cierra (1) o se abre (0) en `secs` segundos, y con qué. */ sky: number; secs: number; rain?: Rain }
  | { /** Se va o vuelve la señal: sin ella no hay brújula ni carta. */ chart: boolean }
  | { /** El suelo tiembla: de 0 a 1. */ quake: number };
/** Lo que trae una tormenta. Sin nada, solo niebla. */
export type Rain = 'lluvia' | 'nieve' | 'polvo' | 'ceniza';
export interface Cue { id: string; when: When; /** No se mira hasta que esté esta marca. */ after?: string; /** Solo si está (o no está, con `!`) esta marca. */ only?: string; /** Segundos de espera desde que se cumple. */ wait?: number; say?: readonly Say[]; acts?: readonly Act[] }

/** Lo que lleva la etapa mientras se corre. */
export interface Tale {
  cues: readonly Cue[];
  fired: Set<string>;
  /** Señales cumplidas que esperan su momento. */
  due: { cue: Cue; at: number }[];
  /** Lo que la historia recuerda. */
  flags: Set<string>;
  /** Repuestos que lleva el jugador. */
  kits: number;
  /** Segundos que lleva ayudando a alguien. */
  help: number;
  roles: Map<string, Role>;
  /** Quién se va a varar. `until` es 0 mientras todavía anda. */
  stuck: Map<string, { until: number; secs: number; at: number }>;
  /** A quién se ayudó en esta etapa. */
  aided: Set<string>;
  /** El cielo que pide la historia: de dónde venía, a dónde va y cuándo empezó a cambiar. */
  sky: { from: number; to: number; at: number; secs: number; rain?: Rain };
  /** Sin señal: ni brújula ni carta. */
  blind: boolean;
}
/** Qué tan cerrado está el cielo ahora, de 0 a 1. */
export const storm = (k: Tale, time: number): number => k.sky.from + (k.sky.to - k.sky.from) * smooth(0, 1, (time - k.sky.at) / Math.max(0.1, k.sky.secs));
/** Empujón de viento de lado en plena tormenta (m/s²): va y viene, y siempre del mismo lado del mapa. */
const GUST = 1.5;
/** Hasta dónde hay que acercarse para ayudar, y cuántos segundos toma. */
export const HELP = { near: 14, secs: 4 };
const EVERY = 12;

export function newTale(cues: readonly Cue[], roles: Record<string, Role>, flags: Iterable<string>, kits: number): Tale {
  return { cues, fired: new Set(), due: [], flags: new Set(flags), kits, help: 0, roles: new Map(Object.entries(roles)), stuck: new Map(), aided: new Set(), sky: { from: 0, to: 0, at: 0, secs: 1 }, blind: false };
}
const find = (r: Race, name: string): Racer | undefined => r.racers.find((a, n) => n && a.name === name);
const apart = (a: Racer, b: Racer): number => Math.hypot(a.car.x - b.car.x, a.car.z - b.car.z);

function met(r: Race, k: Tale, w: When): boolean {
  const me = r.racers[0]!, next = r.trek?.next ?? 0;
  if ('time' in w) return r.time >= w.time;
  if ('passed' in w) return (find(r, w.passed)?.passed ?? 0) >= w.mark;
  if ('mark' in w) return next >= w.mark;
  if ('far' in w) return me.car.s >= w.far * r.finishS;
  if ('near' in w) { const a = find(r, w.near); return !!a && !a.out && !a.finish && !me.finish && r.time > 12 && apart(a, me) < w.within; }
  if ('flag' in w) return k.flags.has(w.flag);
  if ('aid' in w) return k.aided.has(w.aid);
  if ('hurt' in w) return me.health < w.hurt && !me.out;
  return !!me.finish;
}
function act(r: Race, k: Tale, a: Act): void {
  if ('role' in a) k.roles.set(a.who, { ...k.roles.get(a.who), ...a.role });
  else if ('stuck' in a) { const b = find(r, a.stuck); if (b && !b.finish && !b.out) k.stuck.set(a.stuck, { until: 0, secs: a.secs, at: (r.trek?.next ?? 0) + 1 }); }
  else if ('flag' in a) k.flags.add(a.flag);
  else if ('kits' in a) k.kits = Math.max(0, k.kits + a.kits);
  else if ('chart' in a) k.blind = !a.chart;
  else if ('quake' in a) r.events.push({ type: 'temblor', force: a.quake });
  else k.sky = { from: storm(k, r.time), to: a.sky, at: r.time, secs: a.secs, rain: a.rain ?? k.sky.rain };
}
/** Avanza el guion. Se llama en cada paso, con la carrera ya andando. */
export function tickTale(r: Race, k: Tale): void {
  lend(r, k);
  const me = r.racers[0]!.car, k1 = k.sky.rain === 'lluvia' || !k.sky.rain ? 0 : storm(k, r.time) - 0.3;
  if (k1 > 0 && me.speed > 8 && me.air <= 0) { const g = GUST * k1 * Math.max(0, Math.sin(r.time * 0.55) + 0.35 * Math.sin(r.time * 1.9)) * DT; me.vx += g * 0.8; me.vz += g * 0.6; }
  if (r.steps % EVERY) return;
  for (const [name, s] of k.stuck) {
    const a = find(r, name);
    if (!a || a.out || a.finish) { k.stuck.delete(name); continue; }
    if (!s.until) { if (wait(r, a, s.at)) { s.until = r.time + s.secs; k.flags.add(`varado ${name}`); } }
    else if (s.until && r.time > s.until) { k.stuck.delete(name); k.flags.delete(`varado ${name}`); }
  }
  for (const cue of k.cues) {
    if (k.fired.has(cue.id) || (cue.after && !k.flags.has(cue.after)) || !met(r, k, cue.when)) continue;
    k.fired.add(cue.id);
    // La condición se mira al cumplirse: si no era el caso, la señal se pierde.
    if (cue.only && k.flags.has(cue.only.replace('!', '')) === cue.only.startsWith('!')) continue;
    k.due.push({ cue, at: r.time + (cue.wait ?? 0) });
  }
  for (const d of k.due.filter((q) => r.time >= q.at)) {
    k.due.splice(k.due.indexOf(d), 1);
    for (const a of d.cue.acts ?? []) act(r, k, a);
    if (d.cue.say?.length) r.events.push({ type: 'voz', lines: d.cue.say });
  }
}
/**
 * La cita: el rival queda parado a la salida del hito `at` antes de que el jugador llegue. Si va atrasado se le adelanta
 * cuando nadie lo ve, porque la historia lo necesita ahí. Dice si ya está.
 */
function wait(r: Race, a: Racer, at: number): boolean {
  const me = r.racers[0]!, h = r.track.world?.hitos[at - 1], mark = r.track.marks?.[at - 1];
  if (!h || !mark || at >= r.track.marks!.length) return false;
  // Llegó él solo y antes que el jugador: se queda ahí mismo.
  if (a.passed >= at) return (r.trek?.next ?? 0) < at;
  const left = Math.hypot(h.x - me.car.x, h.z - me.car.z);
  if (left > 1100 || left < 350 || apart(a, me) < 350) return false;
  a.way = undefined;
  a.passed = at;
  putCar(a.car, r.track, mark + 34, 9, 0);
  a.down = 0; a.lost = 0;
  return true;
}
/** Parar junto a un rival varado le presta un repuesto. */
function lend(r: Race, k: Tale): void {
  const me = r.racers[0]!, name = [...k.stuck.keys()].find((q) => { const a = find(r, q); return a && k.stuck.get(q)!.until && Math.abs(a.car.speed) < 1.5 && apart(a, me) < HELP.near; });
  if (!name || k.kits < 1 || Math.abs(me.car.speed) > 1.5 || me.finish || me.out) { k.help = 0; return; }
  k.help += DT;
  if (k.help < HELP.secs) return;
  k.help = 0; k.kits--;
  k.stuck.delete(name);
  k.flags.delete(`varado ${name}`);
  k.flags.add(`ayudó ${name}`);
  k.aided.add(name);
  r.events.push({ type: 'ayuda', name });
}
/** A quién se le puede dar una mano ahora mismo. */
export function needy(r: Race): string | null {
  const k = r.tale, me = r.racers[0]!;
  return !k ? null : ([...k.stuck].find(([q, s]) => { const a = find(r, q); return a && s.until && apart(a, me) < 90; })?.[0] ?? null);
}
/** Por cuánto se multiplica el ritmo de un rival. Con `gap`, se acomoda para ir donde la historia lo pide. */
export function pace(k: Tale, name: string, lead: number, over: boolean): number {
  const q = k.roles.get(name), base = q?.pace ?? 1;
  // Al que se va a varar el carro ya le falla: si viene pegado se queda atrás, y si va adelante llega primero a la cita.
  if (!over && k.stuck.get(name)?.until === 0) return lead > 120 ? 1.15 : 0.45;
  // Cuando el jugador ya no corre, cada quien va a lo suyo.
  return over || q?.gap === undefined || q.gap === null ? base : base * clamp(1 + (q.gap - lead) / 260, 0.5, 1.09);
}
