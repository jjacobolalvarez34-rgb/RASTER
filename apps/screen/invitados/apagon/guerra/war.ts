// APAGÓN, guerra de prueba: las reglas. No es parte del juego todavía: sirve para saber si pelear así engancha.
// Todo es JSON y sin azar escondido: con las mismas órdenes sale siempre la misma guerra.

/** 0 la loma (norte), 1 el camino (centro, donde está el puente), 2 la veta (sur). */
export type Zone = 0 | 1 | 2;
export const ZONES: readonly Zone[] = [0, 1, 2];
export const ZONE_NAME = ['La loma', 'El camino', 'La veta'] as const;
/** Lo que se puede romper del otro lado, y lo que se puede arreglar de este. */
export type Job = 'puente' | 'torres' | 'planta';
export type Place = Zone | Job | 'casa';
export type Kind = 'linea' | 'milicia' | 'zapa' | 'blindados';
export const KIND_NAME: Record<Kind, string> = { linea: 'Línea', milicia: 'Milicia', zapa: 'Zapa', blindados: 'Blindados' };
export type Lead = 'bruno' | 'ovidio' | 'luz' | 'candelaria' | null;
export interface Unit { id: number; side: 0 | 1; kind: Kind; lead: Lead; /** Cuánta gente le queda en pie, de 0 a 1. Nadie se muere: se devuelven heridos. */ men: number; at: Place; to: Place | null; /** Meses que le faltan para llegar, y los que eran. */ left: number; total: number; /** Trabajo hecho en lo que está rompiendo o arreglando, de 0 a 1. */ done: number; rest: boolean; /** Qué compañía es, y cuántos meses lleva: los reclutas aprenden. */ num: number; age: number }
export type Light = 'hospital' | 'fabrica' | 'casas';
export type Phase = 'prepara' | 'guerra' | 'fin';
export type Deal = 'veta' | 'plata' | 'ceder';
export interface End { how: Deal | 'liga' | 'caida'; vein: boolean; money: number; peace: number; good: 0 | 1 | 2; lostBlocks: number }
export interface Note { t: number; id: string }
export interface War {
  seed: number; t: number; phase: Phase; units: Unit[]; uid: number;
  /** Por dónde va la línea en cada zona: 0 la puerta de la ciudad, 100 el río. */
  line: [number, number, number]; speed: [number, number, number];
  /** Aguantar: no avanza, pero se defiende mejor. */
  hold: [boolean, boolean, boolean];
  /** Trincheras de cada lado, de 0 a 1. */
  dug: [[number, number, number], [number, number, number]];
  /** Cuánto cansancio lleva cada ciudad, de 0 a 100. */
  tired: [number, number];
  money: number; armed: boolean; clear: boolean;
  /** Si hay mesas de inscripción en la calle, y cuánto lleva la compañía que se está formando, de 0 a 1. */
  enlist: boolean; pool: number; forced: number; made: number;
  /** 0 en pie; si no, el mes en que terminan de poner otro. */
  bridge: number; towers: number;
  /** Mes en que vuelve la luz; 0 si no hay apagón. `light`: a quién se le dio lo que queda. `ask`: espera la respuesta. */
  dark: number; light: Light | null; ask: boolean; hitAt: number; hits: number;
  /** Barrios del borde tomados. */
  taken: [boolean, boolean, boolean];
  notes: Note[]; end: End | null; wounded: number; spent: number;
}

/** Segundos que dura un mes a velocidad normal, y meses que tardan en llegar. */
export const MONTH = 18, WARN = 3;
/** Más atrás de esto, la veta queda del lado de ellos. */
export const VEIN = 56;
export const ARMS = 250, KIT = 40, MOST = 6, MEN = 200;
/** Lo que cobra una compañía al mes: en el cuartel y en el campo. */
export const PAY = [12, 20] as const;
const FORCE: Record<Kind, number> = { linea: 1, milicia: 0.62, zapa: 0.45, blindados: 1.7 };
/** Los blindados valen menos en la loma: no hay por dónde subir. */
const OPEN = [0.6, 1.1, 1] as const;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const isZone = (p: Place | null): p is Zone => typeof p === 'number';

export function makeWar(seed = 1): War {
  const w: War = { seed, t: 0, phase: 'prepara', units: [], uid: 0, line: [84, 84, 84], speed: [0, 0, 0], hold: [true, true, true], dug: [[0, 0, 0], [0, 0, 0]], tired: [8, 5], money: 600, armed: false, clear: false, enlist: false, pool: 0, forced: 0, made: 0, bridge: 0, towers: 0, dark: 0, light: null, ask: false, hitAt: 0, hits: 0, taken: [false, false, false], notes: [], end: null, wounded: 0, spent: 0 };
  add(w, 0, 'linea', 'bruno', 'casa'); add(w, 0, 'linea', 'ovidio', 'casa'); add(w, 0, 'zapa', 'candelaria', 'casa');
  // Ferralia va siempre por la veta; lo que cambia de una guerra a otra es por dónde aprieta además.
  const plan: [Kind, Zone][] = seed % 2 ? [['blindados', 2], ['blindados', 2], ['blindados', 1], ['linea', 1], ['linea', 0]] : [['blindados', 2], ['linea', 2], ['blindados', 1], ['blindados', 1], ['linea', 0]];
  for (const [k, z] of plan) add(w, 1, k, null, z);
  return w;
}
function add(w: War, side: 0 | 1, kind: Kind, lead: Lead, at: Place, men = 1): void { w.units.push({ id: ++w.uid, side, kind, lead, men, at, to: null, left: 0, total: 0, done: 0, rest: false, num: side || kind === 'zapa' ? 0 : ++w.made, age: 0 }); }
const note = (w: War, id: string): void => { w.notes.push({ t: w.t, id }); };

// ---------- cuánto puede cada lado ----------
export const at = (w: War, side: 0 | 1, z: Zone): Unit[] => w.units.filter((u) => u.side === side && u.at === z && u.to === null);
export const bridgeDown = (w: War): boolean => w.bridge > w.t;
export const towersDown = (w: War): boolean => w.towers > w.t;
export const isDark = (w: War): boolean => w.dark > w.t;
/** Qué tanto llega de lo que se manda, de 0 a 1. */
export function supply(w: War, u: Unit, z: Zone): number {
  if (u.side) return bridgeDown(w) ? (u.kind === 'blindados' ? 0.4 : 0.72) : 1;
  let short = (w.clear ? 0.03 : 0.26) + (w.line[z] / 100) * 0.12 + (w.money <= 0 ? 0.2 : 0); if (u.lead === 'ovidio') short *= 0.5;
  return 1 - short;
}
export const arms = (w: War, side: 0 | 1): number => (side ? 0.93 - (towersDown(w) ? 0.34 : 0) : (w.armed ? 1.22 : 0.92) - (isDark(w) && w.light !== 'fabrica' ? 0.18 : 0));
const spirit = (w: War, u: Unit): number => 1.12 - w.tired[u.side] * 0.005 + (u.lead === 'luz' ? 0.18 : 0);
export function forceOf(w: War, u: Unit, z: Zone): number { return (FORCE[u.kind] + (u.kind === 'milicia' ? 0.38 * Math.min(1, u.age / 5) : 0)) * (u.kind === 'blindados' ? OPEN[z] : 1) * u.men * supply(w, u, z) * arms(w, u.side) * spirit(w, u); }
/** La fuerza de un lado en una zona, con sus trincheras. */
export function power(w: War, side: 0 | 1, z: Zone): number {
  const list = at(w, side, z); let v = list.reduce((a, u) => a + forceOf(w, u, z), 0); if (!v) return 0;
  // Cerca de la casa propia se pelea mejor; lejos, todo llega tarde.
  const near = 1 - w.line[z] / 100; v *= (1 + 0.4 * w.dug[side][z]) * (side ? 1 - 0.28 * near : 1 + 0.38 * near); if (!side) { if (w.hold[z]) v *= 1.15; if (list.some((u) => u.lead === 'bruno')) v *= w.hold[z] ? 1.15 : 0.95; }
  return v;
}
/** Hacia dónde va la línea: puntos por mes. Positivo, avanza la ciudad. */
export function drift(w: War, z: Zone): number {
  const a = power(w, 0, z), b = power(w, 1, z); if (!a && !b) return 0; if (!a) return -13; if (!b) return w.hold[z] ? 0 : 16;
  const k = Math.log(a / b), v = Math.abs(k) < 0.07 ? 0 : (k - Math.sign(k) * 0.07) * 14; return w.hold[z] ? Math.min(0, v) : clamp(v, -12, 13);
}
/** Lo que más pesa hoy en esa zona, dicho en una frase. */
export function why(w: War, z: Zone): string {
  const own = at(w, 0, z), his = at(w, 1, z), v = drift(w, z), tanks = his.some((u) => u.kind === 'blindados');
  if (w.phase === 'prepara') return own.length ? (w.dug[0][z] > 0.9 ? 'Las trincheras están listas' : 'Están cavando trincheras') : 'No hay nadie cuidando';
  if (!own.length) return his.length ? 'Entran solos: no hay nadie' : 'No hay nadie de ningún lado';
  if (!his.length) return w.hold[z] ? 'Se fueron. Se puede avanzar' : 'Avanzan sin que nadie los pare';
  if (v < -1.5) {
    if (tanks && !bridgeDown(w)) return 'Sus blindados llegan completos por el puente';
    if (!w.clear && supply(w, own[0]!, z) < 0.75) return 'Tus camiones se quedan en el trancón';
    if (w.dug[0][z] < 0.35) return 'Sin trincheras no aguantan'; if (!w.armed) return 'Ellos tienen mejores armas'; if (w.tired[0] > 55) return 'Tu gente está cansada'; return 'Son más que los tuyos';
  }
  if (v > 1.5) return tanks && bridgeDown(w) ? 'Sus blindados se quedaron sin repuestos' : 'Se están devolviendo';
  return w.hold[z] && Math.log(power(w, 0, z) / power(w, 1, z)) > 0.15 ? 'Aguantan bien. Ya podrían empujar' : 'Nadie avanza';
}

// ---------- órdenes ----------
/** Meses de camino. El cuartel queda a la salida de la ciudad: la tropa no se tranca, los camiones de lo que gasta sí. */
export function trip(u: Unit, to: Place): number {
  return (u.at === 'casa' || to === 'casa' ? 0.4 : 0.25) + (to === 'puente' ? 0.5 : to === 'torres' ? 0.75 : to === 'planta' ? 0 : 0.25);
}
/** Meses de trabajo para romper o arreglar algo. Si la línea está lejos del río, toca dar la vuelta de noche. */
export const toil = (w: War, j: Job): number => (j === 'planta' ? 1.2 : (j === 'puente' ? 1 : 1.3) * (w.line[1] > 45 ? 1 : 1.5));
/** Por qué no puede ir, o nada si puede. */
export function bar(w: War, u: Unit, to: Place): string | null {
  if (w.phase === 'fin' || u.side) return 'No se puede'; if (u.rest) return 'Se están curando'; if ((u.to ?? u.at) === to) return 'Ya van para allá';
  if (to === 'casa' || isZone(to)) return null; if (u.kind !== 'zapa') return 'Eso solo lo hace la zapa de Candelaria';
  if (to === 'planta') return isDark(w) ? null : 'La planta está bien';
  if (w.phase === 'prepara') return 'Romperle algo antes de que ataque sería empezar la guerra';
  return (to === 'puente' ? bridgeDown(w) : towersDown(w)) ? 'Eso ya está caído' : null;
}
export function send(w: War, id: number, to: Place): string | null {
  const u = w.units.find((q) => q.id === id); if (!u) return 'No se puede'; const no = bar(w, u, to); if (no) return no;
  u.total = u.left = trip(u, to); u.to = to; u.done = 0; return null;
}
export function buyArms(w: War): boolean { if (w.armed || w.money < ARMS || w.phase === 'fin') return false; w.money -= ARMS; w.spent += ARMS; w.armed = true; return true; }
export function light(w: War, l: Light): void { w.light = l; w.ask = false; note(w, `luz-${l}`); }
export const mine = (w: War): Unit[] => w.units.filter((u) => !u.side);
/** Cuánta gente se une en un mes, en compañías. Depende de cómo esté la ciudad y de si hay con qué pagarles. */
export const joining = (w: War): number => (mine(w).length >= MOST ? 0 : clamp(0.85 - w.tired[0] * 0.011, 0.04, 0.8) * (w.money <= 0 ? 0.3 : 1) * (w.line[2] <= VEIN ? 1.25 : 1));
function form(w: War, men: number): void { w.money = Math.max(0, w.money - KIT); w.spent += KIT; add(w, 0, 'milicia', mine(w).some((u) => u.lead === 'luz') ? null : 'luz', 'casa', men); }
/** Servicio obligatorio: una compañía ya mismo, y la ciudad lo resiente cada vez más. */
export const anger = (w: War): number => 9 + w.forced * 5;
export function draft(w: War): boolean { if (mine(w).length >= MOST || w.money < KIT || w.phase === 'fin') return false; w.tired[0] = Math.min(99, w.tired[0] + anger(w)); w.forced++; form(w, 0.8); note(w, 'obligan'); return true; }
/** Dinero que entra o sale cada mes. */
export const income = (w: War): number => 95 - mine(w).reduce((a, u) => a + (u.at === 'casa' && u.to === null ? PAY[0] : PAY[1]), 0) - (w.clear ? 30 : 0) + (w.line[2] > VEIN ? 30 : 0) - (isDark(w) ? 35 : 0) - w.taken.filter(Boolean).length * 40;

// ---------- la mesa ----------
/** Qué tantas ganas tiene Otto de firmar: su cansancio y por dónde va la línea. */
export const will = (w: War): number => clamp(w.tired[1] + ((w.line[0] + w.line[1] + w.line[2]) / 3 - 50) * 0.6 + (bridgeDown(w) ? 6 : 0), 0, 100);
export const NEEDS: Record<Deal, number> = { veta: 72, plata: 40, ceder: 0 };
export function deal(w: War, d: Deal): string | null {
  if (w.phase !== 'guerra') return 'La guerra no ha empezado'; if (d === 'veta' && w.line[2] <= VEIN) return 'La veta la tienen ellos: primero hay que recuperarla';
  return will(w) >= NEEDS[d] ? null : `Otto todavía no firma eso: sus ganas van en ${String(Math.round(will(w)))} de ${String(NEEDS[d])}`;
}
export function sign(w: War, d: Deal): string | null {
  const no = deal(w, d); if (no) return no;
  finish(w, d, d === 'veta', d === 'veta' ? 0 : d === 'plata' ? 450 : -200, d === 'plata' ? 5 : d === 'veta' ? 3 : 1, d === 'ceder' ? 0 : 2); return null;
}
function finish(w: War, how: End['how'], vein: boolean, money: number, peace: number, good: 0 | 1 | 2): void { w.phase = 'fin'; w.money = Math.max(0, w.money + money); w.end = { how, vein, money, peace, good, lostBlocks: w.taken.filter(Boolean).length }; w.speed = [0, 0, 0]; note(w, 'fin'); }

// ---------- el tiempo ----------
/** Avanza `dt` meses. */
export function run(w: War, dt: number): void {
  if (w.phase === 'fin' || w.ask) return; const was = w.t; w.t += dt; const turn = Math.floor(w.t) > Math.floor(was);
  w.money = Math.max(0, w.money + income(w) * dt);
  if (w.enlist) { w.pool += joining(w) * dt; if (w.pool >= 1 && mine(w).length < MOST) { w.pool = 0; form(w, 1); note(w, 'se-unen'); } }
  // Sin sueldo, la gente se va para la casa.
  if (w.money <= 0) { for (const u of mine(w)) u.men = Math.max(0.15, u.men - dt * 0.07); if (!w.notes.some((n) => n.id === 'sin-plata')) note(w, 'sin-plata'); }
  for (const u of w.units) {
    u.age += dt; if (u.to !== null) { u.left -= dt; if (u.left <= 0) { u.left = 0; u.at = u.to; u.to = null; if (!u.side && u.at !== 'casa') note(w, isZone(u.at) ? 'llegan' : `trabaja-${u.at}`); } continue; }
    if (u.at === 'casa') { u.men = Math.min(1, u.men + dt * (isDark(w) && w.light !== 'hospital' ? 0.04 : 0.2)); if (u.rest && u.men > 0.7) u.rest = false; continue; }
    if (isZone(u.at)) continue; const job: Job = u.at; u.done += dt / toil(w, job); if (u.done < 1) continue;
    if (job === 'puente') { w.bridge = w.t + 5; note(w, 'puente'); } else if (job === 'torres') { w.towers = w.t + 6; w.tired[1] += 12; note(w, 'torres'); } else { w.dark = 0; w.light = null; note(w, 'planta'); }
    if (job !== 'planta' && !w.hitAt) w.hitAt = w.t + 1.1; u.to = 'casa'; u.total = u.left = trip(u, 'casa'); u.done = 0;
  }
  for (const side of [0, 1] as const) for (const z of ZONES) { const list = at(w, side, z), d = w.dug[side]; if (list.length) d[z] = Math.min(1, d[z] + dt * (list.some((u) => u.kind === 'zapa') ? 0.8 : 0.4) * (Math.abs(w.speed[z]) < 5 ? 1 : 0)); if (side ? w.speed[z] > 5 : w.speed[z] < -5) d[z] = Math.max(0, d[z] - dt * 0.5); if (!list.length) d[z] = Math.max(0, d[z] - dt * 0.15); }
  if (w.phase === 'prepara') { if (w.t >= WARN) { w.phase = 'guerra'; w.hitAt = 0; note(w, 'empieza'); } return; }

  for (const z of ZONES) {
    const v = drift(w, z); w.speed[z] += (v - w.speed[z]) * Math.min(1, dt * 5); const old = w.line[z]; w.line[z] = clamp(old + w.speed[z] * dt, 0, 100);
    if (z === 2 && old > VEIN !== w.line[2] > VEIN) note(w, w.line[2] > VEIN ? 'veta-gana' : 'veta-pierde');
    if (w.line[z] <= 0 && !w.taken[z] && w.t > WARN + 1) { w.taken[z] = true; w.tired[0] += 14; note(w, 'barrio'); }
    if (w.taken[z] && w.line[z] > 14) { w.taken[z] = false; note(w, 'barrio-vuelve'); }
    const a = power(w, 0, z), b = power(w, 1, z); if (!a || !b) continue;
    for (const [side, r] of [[0, b / a], [1, a / b]] as const) for (const u of at(w, side, z)) {
      const hit = 0.085 * clamp(r, 0.4, 2) * (side === 0 && w.hold[z] ? 0.8 : 1) * dt; u.men = Math.max(0.15, u.men - hit); w.tired[side] += hit * 9; if (!side) w.wounded += hit * 200;
      if (!side && u.men < 0.32) { u.rest = true; u.to = 'casa'; u.total = u.left = trip(u, 'casa'); note(w, 'curar'); } if (side) u.men = Math.min(1, u.men + dt * (bridgeDown(w) ? 0.01 : 0.06));
    }
  }
  w.tired[0] += dt * (2.6 + (isDark(w) ? (w.light === 'casas' ? 1 : 3.5) : 0) + (w.line[2] <= VEIN ? 1.5 : 0) + w.taken.filter(Boolean).length * 4);
  w.tired[1] += dt * (2.6 + (bridgeDown(w) ? 2.5 : 0) + (towersDown(w) ? 4 : 0));
  // Otto contesta: tumba una planta. Si nadie le ha roto nada, igual lo hace, pero más tarde.
  if (w.hits === 0 && ((w.hitAt && w.t >= w.hitAt) || w.t >= WARN + 5)) { w.hits++; w.dark = w.t + 5; w.ask = true; w.light = null; w.tired[0] += 4; note(w, 'apagon'); }
  if (w.dark && w.t >= w.dark) { w.dark = 0; w.light = null; note(w, 'planta'); } if (w.bridge && w.t >= w.bridge) { w.bridge = 0; note(w, 'puente-vuelve'); } if (w.towers && w.t >= w.towers) { w.towers = 0; note(w, 'torres-vuelven'); }
  if (turn) think(w);
  w.tired = [clamp(w.tired[0], 0, 100), clamp(w.tired[1], 0, 100)];
  if (w.taken.filter(Boolean).length > 1 || w.tired[0] >= 100) finish(w, w.tired[0] >= 100 ? 'liga' : 'caida', false, -300, 1, 0);
  else if (w.tired[1] >= 100) finish(w, 'liga', w.line[2] > VEIN, w.line[2] > VEIN ? 150 : 250, 3, w.line[2] > VEIN ? 2 : 1);
}
/** Cada mes Ferralia mira dónde le va peor y manda refuerzo desde donde le sobra. Con el puente caído se demora más. */
function think(w: War): void {
  if (w.units.some((u) => u.side && u.to !== null)) return; const v = ZONES.map((z) => drift(w, z)), worst = ([2, 1, 0] as const).reduce((a, z) => (v[z]! > v[a]! + 1 ? z : a), 2 as Zone), best = ZONES.reduce((a, z) => (v[z]! < v[a]! && at(w, 1, z).length > 1 ? z : a), worst);
  if (best === worst || at(w, 1, best).length < 2 || v[worst]! < 4) return; const u = at(w, 1, best).sort((a, b) => b.men - a.men)[0]!; u.to = worst; u.total = u.left = bridgeDown(w) ? 0.7 : 0.45; note(w, 'refuerzo');
}
