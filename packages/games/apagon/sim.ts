// Partidas enteras sin pantalla, para medir si el juego está parejo. No va en el juego.
import { choose, eventOf, makeWorld, monthOf, step, think, takePerk, type Difficulty, type Mode, type World } from './index.ts';
export type Bot = (w: World) => void;
export function play(seed: number, difficulty: Difficulty, skill: number, each?: (w: World) => void, extra?: Bot, mode: Mode = 'partida'): World {
  const w = makeWorld({ seed, difficulty, mode });
  let last = -1;
  while (!w.over && w.tick < 4000) {
    const m = monthOf(w);
    if (m !== last) { last = m; if (skill >= 0) think(w, w.cities[0]!, skill); extra?.(w); each?.(w); }
    if (w.pending) { const e = eventOf(w.pending.event); let i = 0; while (i < (e?.choices.length ?? 0) && choose(w, i) === null) i++; if (w.pending) w.pending = null; }
    if (w.recess) takePerk(w, w.recess.perks[w.tick % 3]!);
    step(w);
  }
  return w;
}
