// Cuadro de llaves (eliminación directa, 1 contra 1). Puro y determinista: sin red ni reloj.

export interface BracketMatch {
  id: string;
  /** Ronda del cuadro (0 = primera). */
  round: number;
  a: string | null;
  b: string | null;
  winner: string | null;
}

export interface Bracket {
  /** rounds[r] = llaves de la ronda r. La última ronda es la final (una llave). */
  rounds: BracketMatch[][];
}

export const MIN_TOURNAMENT_PLAYERS = 3;

/**
 * Arma el cuadro. `ids` ya viene en orden de sorteo. El cuadro tiene 2^k lugares;
 * los que sobran son pases directos (nunca dos pases en la misma llave).
 */
export function createBracket(ids: string[]): Bracket {
  if (ids.length < 2) throw new Error('Hacen falta al menos 2 jugadores');
  let size = 2;
  while (size < ids.length) size *= 2;
  const first = size / 2;
  const roundsCount = Math.log2(size);
  const rounds: BracketMatch[][] = [];
  for (let r = 0; r < roundsCount; r++) {
    const count = size / 2 ** (r + 1);
    rounds.push(Array.from({ length: count }, (_, i) => ({ id: `r${r}m${i}`, round: r, a: null, b: null, winner: null })));
  }
  // Primero un jugador en cada llave (lado a); los que siguen, al lado b.
  ids.forEach((id, i) => {
    const match = rounds[0]![i % first]!;
    if (i < first) match.a = id;
    else match.b = id;
  });
  // Pases directos: quien no tiene rival avanza solo.
  for (const m of rounds[0]!) if (m.a && !m.b) advance({ rounds }, m, m.a);
  return { rounds };
}

function advance(bracket: Bracket, match: BracketMatch, winner: string): void {
  match.winner = winner;
  const next = bracket.rounds[match.round + 1];
  if (!next) return;
  const index = Number(match.id.split('m')[1]);
  const target = next[Math.floor(index / 2)]!;
  if (index % 2 === 0) target.a = winner;
  else target.b = winner;
}

export function findMatch(bracket: Bracket, id: string): BracketMatch | undefined {
  for (const round of bracket.rounds) for (const m of round) if (m.id === id) return m;
  return undefined;
}

/** La próxima llave que se puede jugar (los dos rivales listos y sin ganador), de la ronda más temprana. */
export function nextMatch(bracket: Bracket): BracketMatch | null {
  for (const round of bracket.rounds) for (const m of round) if (m.a && m.b && !m.winner) return m;
  return null;
}

/** Anota el ganador de una llave y lo pasa a la siguiente. */
export function reportWinner(bracket: Bracket, matchId: string, winner: string): boolean {
  const m = findMatch(bracket, matchId);
  if (!m || m.winner || (winner !== m.a && winner !== m.b)) return false;
  advance(bracket, m, winner);
  return true;
}

export function champion(bracket: Bracket): string | null {
  return bracket.rounds.at(-1)![0]!.winner;
}

/** Nombre de cada ronda contando desde la final hacia atrás. */
export function roundName(round: number, total: number): string {
  const fromEnd = total - 1 - round;
  return ['Final', 'Semifinal', 'Cuartos de final', 'Octavos de final'][fromEnd] ?? `Ronda ${round + 1}`;
}

/** Rondas de Estela para ganar una llave: al mejor de 3 (la final, al mejor de 5). */
export function roundsFor(match: BracketMatch, bracket: Bracket): number {
  return match.round === bracket.rounds.length - 1 ? 5 : 3;
}

/** Barajar con un azar dado (Fisher-Yates), para sortear el cuadro. */
export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
