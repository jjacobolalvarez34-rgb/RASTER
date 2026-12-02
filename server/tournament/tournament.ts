// Torneo por llaves en una sala (Etapa 2). Usa el cuadro puro (bracket.ts) y Estela.

import type { Look, TournamentView } from '@raster/shared';
import { startEstela } from '../rooms/game.ts';
import type { Room } from '../rooms/room.ts';
import {
  MIN_TOURNAMENT_PLAYERS,
  champion,
  createBracket,
  findMatch,
  nextMatch,
  reportWinner,
  roundName,
  roundsFor,
  shuffle,
  type Bracket,
  type BracketMatch,
} from './bracket.ts';

export interface Tournament {
  bracket: Bracket;
  /** Nombre y look de cada mesa al armar el torneo (por si después se va). */
  players: Record<string, { name: string; look: Look }>;
  /** Llave que se está jugando. */
  current: string | null;
}

/** Arma el torneo con las mesas conectadas, en orden de sorteo. null si no alcanzan. */
export function createTournament(room: Room, random: () => number = Math.random): Tournament | null {
  const players = [...room.players.values()].filter((p) => p.connected).sort((a, b) => a.lookIndex - b.lookIndex);
  if (players.length < MIN_TOURNAMENT_PLAYERS) return null;
  const tournament: Tournament = {
    bracket: createBracket(shuffle(players.map((p) => p.id), random)),
    players: Object.fromEntries(players.map((p) => [p.id, { name: p.name, look: p.look }])),
    current: null,
  };
  room.tournament = tournament;
  room.dirty = true;
  return tournament;
}

export function cancelTournament(room: Room): void {
  room.tournament = null;
  room.dirty = true;
}

export type PlayResult =
  | { ok: true; match: BracketMatch }
  | { ok: false; reason: 'no-tournament' | 'busy' | 'finished' | 'missing'; missing?: string[] };

/** Juega la próxima llave: Estela solo entre esas dos mesas, al mejor de 3 (la final, de 5). */
export function playNextMatch(room: Room, seed: number): PlayResult {
  const t = room.tournament;
  if (!t) return { ok: false, reason: 'no-tournament' };
  if (room.game && room.game.state.phase !== 'matchOver') return { ok: false, reason: 'busy' };
  const match = nextMatch(t.bracket);
  if (!match) return { ok: false, reason: 'finished' };
  const ids = [match.a!, match.b!];
  const missing = ids.filter((id) => !room.players.get(id)?.connected);
  if (missing.length) return { ok: false, reason: 'missing', missing };
  if (!startEstela(room, seed, { only: ids, rounds: roundsFor(match, t.bracket) })) {
    return { ok: false, reason: 'missing', missing: ids };
  }
  t.current = match.id;
  room.dirty = true;
  return { ok: true, match };
}

/** Terminó la partida de la llave en curso: su ganador pasa a la siguiente. */
export function finishCurrentMatch(room: Room): boolean {
  const t = room.tournament;
  const winner = room.game?.state.matchWinner;
  if (!t?.current || !winner) return false;
  const ok = reportWinner(t.bracket, t.current, winner);
  t.current = null;
  room.dirty = true;
  return ok;
}

/** El operador da una llave por ganada (la otra mesa no está). No vale para la llave en juego. */
export function walkover(room: Room, matchId: string, winner: string): boolean {
  const t = room.tournament;
  if (!t || t.current === matchId) return false;
  const ok = reportWinner(t.bracket, matchId, winner);
  if (ok) room.dirty = true;
  return ok;
}

export function tournamentView(t: Tournament): TournamentView {
  const total = t.bracket.rounds.length;
  return {
    rounds: t.bracket.rounds.map((matches, r) => ({
      name: roundName(r, total),
      bestOf: r === total - 1 ? 5 : 3,
      matches: matches.map(({ id, a, b, winner }) => ({ id, a, b, winner })),
    })),
    players: t.players,
    current: t.current,
    next: nextMatch(t.bracket)?.id ?? null,
    champion: champion(t.bracket),
  };
}

/** Texto para el celular de una mesa: su llave, si espera rival, si quedó eliminada o si ganó. */
export function tournamentNote(room: Room, playerId: string): string | undefined {
  const t = room.tournament;
  if (!t || !t.players[playerId]) return undefined;
  const name = (id: string | null) => (id ? (t.players[id]?.name ?? '—') : '—');
  const total = t.bracket.rounds.length;
  const champ = champion(t.bracket);
  if (champ) return champ === playerId ? '¡Campeones del torneo!' : `Torneo terminado · Campeón: ${name(champ)}`;

  const mine = t.bracket.rounds.flat().filter((m) => m.a === playerId || m.b === playerId);
  if (mine.some((m) => m.winner && m.winner !== playerId)) return 'Eliminado del torneo';
  const pending = mine.find((m) => !m.winner);
  if (!pending) return undefined;
  const round = roundName(pending.round, total);
  const rival = pending.a === playerId ? pending.b : pending.a;
  if (t.current === pending.id) return `${round} contra ${name(rival)}`;
  if (!rival) return `${round} · esperando rival`;
  return `Tu llave: ${round} contra ${name(rival)}`;
}

export { findMatch };
