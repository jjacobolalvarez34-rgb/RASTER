import { describe, expect, it } from 'vitest';
import { statusFor } from '../rooms/game.ts';
import { createRoom, disconnectPlayer, joinPlayer, type Room } from '../rooms/room.ts';
import {
  cancelTournament,
  createTournament,
  finishCurrentMatch,
  playNextMatch,
  tournamentNote,
  tournamentView,
  walkover,
} from './tournament.ts';

function roomWith(names: string[]): Room {
  const room = createRoom('ABCD');
  names.forEach((name, i) => joinPlayer(room, { name, newId: () => `p${i + 1}`, now: 0 }));
  return room;
}
const inOrder = () => 0.999; // sorteo que deja el orden de entrada
const nameOf = (room: Room, id: string | null) => (id ? room.tournament!.players[id]!.name : null);

/** Simula que la llave en juego terminó y la ganó `winner`. */
function win(room: Room, winner: string) {
  room.game!.state.phase = 'matchOver';
  room.game!.state.matchWinner = winner;
  expect(finishCurrentMatch(room)).toBe(true);
}

describe('torneo en la sala', () => {
  it('hacen falta al menos 3 mesas conectadas', () => {
    const room = roomWith(['A', 'B', 'C']);
    disconnectPlayer(room, 'p3', 0);
    expect(createTournament(room, inOrder)).toBeNull();
    expect(room.tournament).toBeNull();
  });

  it('cada llave es Estela solo entre esas dos mesas; la primera al mejor de 3', () => {
    const room = roomWith(['Mesa 1', 'Mesa 2', 'Mesa 3', 'Mesa 4']);
    createTournament(room, inOrder);
    const res = playNextMatch(room, 1);
    expect(res.ok).toBe(true);
    expect(room.game!.ids).toHaveLength(2);
    expect(room.game!.state.config.rounds).toBe(3);
    const playing = room.game!.ids;
    const waiting = ['p1', 'p2', 'p3', 'p4'].find((id) => !playing.includes(id))!;
    expect(statusFor(room, waiting).state).toBe('waiting');
    expect(tournamentNote(room, playing[0]!)).toMatch(/^Semifinal contra /);
    expect(tournamentNote(room, waiting)).toMatch(/^Tu llave: Semifinal contra /);
    // No se puede jugar otra llave mientras esta sigue.
    expect(playNextMatch(room, 2)).toEqual({ ok: false, reason: 'busy' });
  });

  it('el ganador avanza, el perdedor queda eliminado, y la final es al mejor de 5', () => {
    const room = roomWith(['Mesa 1', 'Mesa 2', 'Mesa 3', 'Mesa 4']);
    createTournament(room, inOrder);
    playNextMatch(room, 1);
    const [a, b] = room.game!.ids as [string, string];
    win(room, a);
    expect(tournamentNote(room, b)).toBe('Eliminado del torneo');
    playNextMatch(room, 2);
    const [c] = room.game!.ids as [string, string];
    win(room, c);
    playNextMatch(room, 3);
    expect(room.game!.state.config.rounds).toBe(5);
    expect(tournamentNote(room, a)).toMatch(/^Final contra /);
    win(room, a);
    const view = tournamentView(room.tournament!);
    expect(view.champion).toBe(a);
    expect(tournamentNote(room, a)).toBe('¡Campeones del torneo!');
    expect(tournamentNote(room, c)).toBe(`Torneo terminado · Campeón: ${nameOf(room, a)}`);
    expect(playNextMatch(room, 4)).toEqual({ ok: false, reason: 'finished' });
  });

  it('con 3 mesas, una pasa directo y espera rival', () => {
    const room = roomWith(['Mesa 1', 'Mesa 2', 'Mesa 3']);
    createTournament(room, inOrder);
    const view = tournamentView(room.tournament!);
    expect(view.rounds.map((r) => r.name)).toEqual(['Semifinal', 'Final']);
    const bye = view.rounds[0]!.matches.find((m) => m.winner)!.winner!;
    expect(tournamentNote(room, bye)).toBe('Final · esperando rival');
  });

  it('si falta una mesa, la llave no arranca y el operador puede darla por ganada', () => {
    const room = roomWith(['Mesa 1', 'Mesa 2', 'Mesa 3', 'Mesa 4']);
    createTournament(room, inOrder);
    const first = tournamentView(room.tournament!).rounds[0]!.matches[0]!;
    disconnectPlayer(room, first.b!, 0);
    expect(playNextMatch(room, 1)).toEqual({ ok: false, reason: 'missing', missing: [first.b] });
    expect(walkover(room, first.id, first.a!)).toBe(true);
    expect(tournamentView(room.tournament!).rounds[1]!.matches[0]!.a).toBe(first.a);
    expect(walkover(room, first.id, first.b!)).toBe(false); // ya tenía ganador
  });

  it('cancelar borra el torneo', () => {
    const room = roomWith(['Mesa 1', 'Mesa 2', 'Mesa 3']);
    createTournament(room, inOrder);
    cancelTournament(room);
    expect(room.tournament).toBeNull();
    expect(tournamentNote(room, 'p1')).toBeUndefined();
  });
});
