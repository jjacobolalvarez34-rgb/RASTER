// DAKART: el carro que quedó inservible y todavía se puede salvar (D-183). Queda varado donde paró. Lo levanta quien
// pare a su lado (un amigo o, corriendo solo, un rival) o el camión de asistencia, que viene una vez por carrera.
// Quien ayuda no pierde: se le descuenta el tiempo que estuvo parado.

import { axes, DT, steerMax } from './physics.ts';
import type { Race, Racer } from './race.ts';
import { gridHeight, nearest } from './track.ts';
import { clamp } from './util.ts';
import { BOT } from './wire.ts';

/** `secs`: lo que toma. `near`: a cuánto hay que parar; `hear`: lo mismo, contando la demora de la red. `come`: lo que
 *  tarda el camión. `wait`: cuánto se espera a un amigo cuando ya no hay camión. `back`: segundos que se devuelven por
 *  frenar y volver a arrancar, además de los que estuvo parado, hasta `most`. */
export const AID = { secs: 8, near: 14, hear: 18, come: 35, wait: 90, back: 6, most: 20 };
/** Cómo queda el carro: anda, pero no como nuevo. */
const HEALTH = 55;
/** El camión: dónde se para, a qué hora llega y a qué hora se fue (0 = sigue ahí). */
export interface Tow { x: number; z: number; h: number; at: number; gone: number }
export interface Help { tow: Tow | null; /** Ya se gastó el camión de esta carrera. */ used: boolean; /** Hora en la que se acaba la espera; 0 = no se acaba. */ until: number; /** Qué rival viene a ayudar: -1 = ninguno todavía, -2 = ya no viene nadie más. */ who: number; /** Desde cuándo está cerca. */ since: number }
export const noHelp = (): Help => ({ tow: null, used: false, until: 0, who: -1, since: 0 });

const M = new Float64Array(9);
const apart = (a: Racer, b: Racer): number => Math.hypot(a.car.x - b.car.x, a.car.z - b.car.z);
/** Todavía hay un amigo corriendo que podría llegar. */
const friends = (r: Race): boolean => r.net && r.racers.some((b) => b.net && b.id! < BOT && !b.finish && !b.out && !b.sos);

/** El carro del jugador no da más. Dice si se puede esperar ayuda; si no, queda fuera. */
export function strand(r: Race): boolean {
  const a = r.racers[0]!, k = r.help, c = a.car;
  if (a.net || (k.used && !friends(r))) return false;
  a.sos = r.time; a.aid = 0; a.health = 0;
  c.boost = 0; c.slide = 0;
  k.until = k.used ? r.time + AID.wait : 0;
  k.tow = null;
  if (!k.used) {
    k.used = true;
    // Al lado izquierdo y mirando por la ruta. El sitio se escoge cuando el carro ya paró.
    k.tow = { x: c.x, z: c.z, h: r.track.h[c.i] ?? 0, at: r.time + AID.come, gone: 0 };
  }
  return true;
}
/** Un paso de espera. Dice en qué quedó. */
export function waitAid(r: Race): 'espera' | 'listo' | 'fuera' {
  const a = r.racers[0]!, k = r.help, c = a.car, still = Math.hypot(c.vx, c.vz) < 1;
  if (k.tow && r.time < k.tow.at - 14) { const h = r.track.h[c.i] ?? 0; k.tow.x = c.x + Math.cos(h) * 4.6 + Math.sin(h) * 1.25; k.tow.z = c.z - Math.sin(h) * 4.6 + Math.cos(h) * 1.25; k.tow.h = h; }
  let by = -1;
  if (still) by = r.racers.findIndex((b, n) => n > 0 && (b.net ? b.giving : k.who === n && k.since > 0) && Math.abs(b.car.speed) < 2 && apart(a, b) < AID.hear);
  const on = still && (by > 0 || (!!k.tow && r.time >= k.tow.at));
  a.aid = Math.max(0, a.aid + (on ? DT : -DT * 0.5));
  a.fix = clamp(a.fix + (on ? 2.6 : -3) * DT, 0, 1);
  if (a.aid >= AID.secs) { revive(r, a, by); return 'listo'; }
  if (k.until && (r.time > k.until || (r.steps % 60 === 0 && !friends(r)))) return 'fuera';
  if (!r.net && k.who === -1 && r.steps % 60 === 0 && r.time - a.sos > 3 && k.tow && k.tow.at - r.time > 8) k.who = kind(r);
  return 'espera';
}
/** Vuelve a andar: golpeado, pero con llantas buenas y el motor frío. */
function revive(r: Race, a: Racer, by: number): void {
  const k = r.help, c = a.car, b = r.racers[by];
  a.sos = 0; a.aid = 0; a.health = HEALTH; a.core = 0; a.fuel = Math.max(a.fuel, 0.3); a.ghost = 1.6; a.lost = 0;
  if (!r.track.world) a.fix = 0;
  for (const q of c.wheels) { q.heat = 0; q.flat = false; }
  c.wear *= 0.5; c.bent *= 0.3;
  for (let i = 0; i < a.parts.length; i++) a.parts[i]! *= 0.5;
  for (let i = 3; i < a.dents.length; i += 4) a.dents[i]! *= 0.6;
  // Si el camión no había llegado, se devuelve: queda para otra.
  if (k.tow) { if (r.time < k.tow.at) { k.used = false; k.tow = null; } else k.tow.gone = r.time; }
  k.until = 0;
  if (b && !b.net) { b.fine -= Math.round(Math.min(AID.most, r.time - k.since) + AID.back); k.who = -2; }
  r.events.push({ type: 'rescate', who: 0, by });
}
/** El primer rival de buen corazón que venga detrás y pase cerca. */
function kind(r: Race): number {
  const me = r.racers[0]!, t = r.track;
  let best = -1, near = 380;
  r.racers.forEach((a, n) => {
    if (!n || !a.brain || a.finish || a.out || a.pit > 0 || a.brain.rage > 0.5 || r.tale?.stuck.has(a.name)) return;
    const w = a.way ?? t, i = nearest(w, me.car.x, me.car.z), left = i * 2 - a.car.s, off = Math.hypot(w.x[i]! - me.car.x, w.z[i]! - me.car.z);
    if (left > 30 && left < near && off < 45) { near = left; best = n; }
  });
  return best;
}
/** El rival que decidió ayudar: deja su ruta, se arrima y espera. Dice si ya decidió por él. */
export function assist(r: Race, a: Racer): boolean {
  const k = r.help, me = r.racers[0]!, c = a.car, i = a.input;
  if (!me.sos) { if (k.who > 0) k.who = -2; return false; }
  const gap = apart(a, me);
  if (gap > 110) return false;
  k.since ||= r.time;
  // Algo no lo deja llegar: sigue su camino.
  if (r.time - k.since > 34 && gap > AID.near) { k.who = -2; return false; }
  const h = (a.way ?? r.track).h[c.i]!, side = (c.x - me.car.x) * Math.cos(h) - (c.z - me.car.z) * Math.sin(h) > 0 ? 1 : -1;
  const dx = me.car.x + Math.cos(h) * 5 * side - c.x, dz = me.car.z - Math.sin(h) * 5 * side - c.z, left = Math.hypot(dx, dz), v = c.speed;
  i.nitro = false; i.hand = false; i.brake = 0; i.gas = 0;
  if (left < 5 || (gap < AID.near - 3 && v < 4)) { i.steer = 0; if (v > 1.5) i.brake = 0.8; else i.hand = true; return true; }
  axes(c, M);
  const angle = Math.atan2(dx * M[0]! + dz * M[2]!, dx * M[6]! + dz * M[8]!), want = Math.min(24, Math.sqrt(7 * Math.max(0, left - 4)) + 1.5);
  i.steer = clamp((Math.atan((2 * c.spec.base * Math.sin(angle)) / Math.max(1, left)) / steerMax(c.spec, Math.max(4, v))) * 1.7 - c.wy * 0.05, -1, 1);
  if (v > want + 0.5) i.brake = clamp((v - want) / 5, 0.15, 1); else if (v < want - 0.5) i.gas = v < 6 ? 0.45 : 0.7;
  return true;
}
/** Con amigos: parar junto a alguien varado es ayudarlo. No hay que apretar nada. */
export function lendHand(r: Race): void {
  const me = r.racers[0]!;
  if (me.net || me.sos) return;
  const b = me.out || me.finish || Math.abs(me.car.speed) > 1.5 ? undefined : r.racers.find((q) => q.net && q.sos && Math.abs(q.car.speed) < 2 && apart(q, me) < AID.near);
  me.giving = !!b;
  me.aid = b ? Math.min(AID.secs, me.aid + DT) : 0;
}
/** Se puede ir a buscar: en el agua, en el aire o de cabeza en un hueco, no. */
export function towable(r: Race, a: Racer): boolean {
  const c = a.car;
  return Math.abs(c.y - gridHeight(r.track, c.x, c.z)) < 2.5 && c.y > r.track.waterY - 0.2 && Math.hypot(c.vx, c.vz) < 4;
}
/** El carro de un amigo que quedó fuera: cuando para, sale su equipo a recogerlo (D-196). Se apunta la hora y nada más: con
 *  eso cada pantalla dibuja lo mismo, también en la repetición. Dice si ya van por él; desde ahí no estorba a nadie. */
export function hauled(r: Race, a: Racer): boolean {
  const ago = r.time - a.out;
  if (!a.haul && a.net && a.id !== undefined && a.id < BOT && ago > 1.7 && ago < 12 && towable(r, a)) a.haul = r.time;
  return !!a.haul;
}
/** El varado más cercano al que este jugador podría ayudar. */
export function fallen(r: Race, within = 500): { a: Racer; far: number } | null {
  const me = r.racers[0]!;
  if (!r.net || me.net || me.sos || me.out || me.finish) return null;
  let best: { a: Racer; far: number } | null = null;
  for (const a of r.racers) { const far = a.net && a.sos ? apart(a, me) : Infinity; if (far < within && far < (best?.far ?? Infinity)) best = { a, far }; }
  return best;
}
/** Dónde va el camión ahora: llega frenando por la ruta, espera y se va. null si no está a la vista. */
export function towAt(r: Race): { x: number; z: number; h: number; parked: boolean } | null {
  const k = r.help.tow;
  if (!k) return null;
  const t = k.gone ? r.time - k.gone - 1 : Math.min(0, r.time - k.at);
  if (t < -12 || t > 9) return null;
  const d = Math.abs(t) * t * 1.1 * (k.gone && t < 0 ? 0 : 1);
  return { x: k.x + Math.sin(k.h) * d, z: k.z + Math.cos(k.h) * d, h: k.h, parked: Math.abs(d) < 0.05 };
}
