// Bots de Estela: para jugar en solitario o probar el juego sin más gente.
// Puro y determinista (mismo estado = misma decisión). Corre en el servidor, como un
// celular más: solo decide izquierda o derecha (D-002).
//
// Cómo piensa: prueba tres rumbos (izquierda, derecho, derecha), imagina por dónde
// pasaría manteniendo cada uno y se queda con el que más tarda en chocar. Luego
// prueba girar un rato y enderezar, para no dar vueltas en círculo. Si hay orbes
// cerca y el camino está libre, va por ellos.

import { blocked } from './obstacles.ts';
import { isGhost, lineSpeed, trailNear, type EstelaState, type Line } from './logic.ts';

export interface BotSkill {
  /** Cuántos segundos mira hacia adelante (más = más difícil). */
  lookAhead: number;
  /** Cada cuánto vuelve a decidir, en segundos (más = reacciona tarde). */
  reaction: number;
  /** Cuánto le atraen los orbes (0 = nada). */
  greed: number;
}

/** Nivel por defecto: juega bien, pero se le puede ganar. */
export const BOT_NORMAL: BotSkill = { lookAhead: 0.9, reaction: 0.1, greed: 0.6 };
export const BOT_EASY: BotSkill = { lookAhead: 0.55, reaction: 0.18, greed: 0.3 };

const STEP = 1 / 20;

export interface BotMemory {
  /** Segundo de la ronda en que decidió por última vez, y qué. */
  at: number;
  round: number;
  turn: -1 | 0 | 1;
}

export const newBotMemory = (): BotMemory => ({ at: -1, round: -1, turn: 0 });

/**
 * Qué mantiene apretado el bot. Devuelve la misma decisión hasta que pase su tiempo de
 * reacción (así no gira "perfecto" cada cuadro).
 */
export function botSteer(
  state: EstelaState,
  id: string,
  memory: BotMemory,
  skill: BotSkill = BOT_NORMAL,
): { left: boolean; right: boolean } {
  const line = state.lines.get(id);
  if (!line || !line.alive || state.phase !== 'playing') return { left: false, right: false };
  if (memory.round !== state.round || state.time < memory.at || state.time - memory.at >= skill.reaction) {
    memory.turn = choose(state, line, skill);
    memory.at = state.time;
    memory.round = state.round;
  }
  return { left: memory.turn === -1, right: memory.turn === 1 };
}

function choose(state: EstelaState, line: Line, skill: BotSkill): -1 | 0 | 1 {
  const options: (-1 | 0 | 1)[] = [0, -1, 1];
  let best: -1 | 0 | 1 = 0;
  let bestScore = -Infinity;
  for (const turn of options) {
    // Mantener el giro todo el tiempo, o girar un poco y enderezar: vale el mejor de los dos.
    const free = Math.max(freeTime(state, line, turn, skill.lookAhead), freeTime(state, line, turn, skill.lookAhead, 0.25));
    let score = free;
    if (turn === 0) score += 0.02; // ante la duda, derecho
    if (free > skill.lookAhead) score += skill.greed * orbPull(state, line, turn); // solo si el camino está libre
    if (score > bestScore) {
      bestScore = score;
      best = turn;
    }
  }
  return best;
}

/**
 * Cuántos segundos aguanta sin chocar si mantiene `turn` (o lo mantiene `holdFor`
 * segundos y después sigue derecho), hasta `horizon`.
 */
function freeTime(state: EstelaState, line: Line, turn: number, horizon: number, holdFor = Infinity): number {
  const c = state.config;
  const speed = lineSpeed(state, line);
  const ghostLeft = Math.max(0, line.ghostUntil - state.time);
  const margin = c.headRadius + 4;
  let x = line.x;
  let y = line.y;
  let angle = line.angle;
  for (let t = STEP; t <= horizon + 1e-9; t += STEP) {
    if (t <= holdFor) angle += turn * c.turnRate * STEP;
    x += Math.cos(angle) * speed * STEP;
    y += Math.sin(angle) * speed * STEP;
    if (x < margin || y < margin || x > c.width - margin || y > c.height - margin) return t;
    if (state.obstacles.length && blocked(state.obstacles, x, y, margin)) return t;
    // La estela propia recién hecha no cuenta (igual que en los choques).
    const since = state.time - c.selfIgnoreSeconds;
    if (t > ghostLeft && trailNear(state, x, y, c.headRadius + c.trailWidth / 2 + 3, line.id, since)) return t;
    for (const other of state.lines.values()) {
      if (other === line || !other.alive) continue;
      // La otra cabeza, adelantada lo mismo en línea recta.
      const ox = other.x + Math.cos(other.angle) * lineSpeed(state, other) * t;
      const oy = other.y + Math.sin(other.angle) * lineSpeed(state, other) * t;
      if (Math.hypot(ox - x, oy - y) < c.headRadius * 3) return t;
    }
  }
  return horizon + 0.1;
}

/** Cuánto acerca este giro a un orbe (0 a 0,3): solo cuenta si está cerca y por delante. */
function orbPull(state: EstelaState, line: Line, turn: number): number {
  if (isGhost(state, line)) return 0;
  let pull = 0;
  for (const orb of state.orbs) {
    const dx = orb.x - line.x;
    const dy = orb.y - line.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 420) continue;
    let off = Math.atan2(dy, dx) - line.angle;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    // ¿Este giro reduce el ángulo hacia el orbe?
    const wants = Math.abs(off) < 0.12 ? 0 : Math.sign(off);
    if (wants === turn) pull = Math.max(pull, 0.3 * (1 - dist / 420));
  }
  return pull;
}
