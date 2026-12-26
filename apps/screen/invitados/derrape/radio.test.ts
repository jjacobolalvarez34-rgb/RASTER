// La radio del carro (D-150): qué suena, cuándo se calla y qué pasa si un archivo no abre.
import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { Radio, SONGS, turn, type Player } from './radio.ts';

function set(at = 0): { radio: Radio; p: Player; heard: string[]; plays: () => number } {
  const heard: string[] = [], play = vi.fn(() => { (p as { paused: boolean }).paused = false; return Promise.resolve(); });
  const p: Player = { src: '', paused: true, currentTime: 9, play, pause: () => { (p as { paused: boolean }).paused = true; }, onended: null, onerror: null };
  const gain = { gain: { setTargetAtTime: vi.fn() } } as unknown as GainNode;
  return { radio: new Radio(gain, () => p, at, (s) => heard.push(s.name)), p, heard, plays: () => play.mock.calls.length };
}
const end = (p: Player): void => { (p as { paused: boolean }).paused = true; (p.onended as unknown as () => void)(); };
const fail = (p: Player): void => { (p as { paused: boolean }).paused = true; (p.onerror as unknown as () => void)(); };

describe('la radio de DAKART', () => {
  it('todas las canciones vienen con el juego', () => {
    for (const s of SONGS) expect(existsSync(new URL(`../../public/invitados/derrape/${s.file}`, import.meta.url)), s.file).toBe(true);
  });
  it('apagada no abre ningún archivo', () => {
    const { radio, p, heard } = set();
    expect(radio.step(0, 0, 0.1)).toBe(false);
    expect([p.src, heard.length]).toEqual(['', 0]);
  });
  it('al callarla se pausa después de bajar, y al volver sigue la misma por donde iba', () => {
    const { radio, p, heard } = set(2);
    expect(radio.step(0.2, 0, 0.1)).toBe(true);
    for (let i = 0; i < 3; i++) radio.step(0, 1, 0.1);
    expect(p.paused).toBe(false);
    for (let i = 0; i < 4; i++) radio.step(0, 1, 0.1);
    expect(p.paused).toBe(true);
    radio.step(0.2, 2, 0.1);
    expect([p.paused, p.currentTime, heard]).toEqual([false, 9, [SONGS[2]!.name]]);
  });
  it('las cortas suenan dos veces, y después de la última vuelve la primera', () => {
    const { radio, p, heard } = set(1);
    radio.step(0.2, 0, 0.1);
    end(p);
    expect([radio.at, p.currentTime]).toEqual([1, 0]);
    end(p);
    expect(radio.at).toBe(2);
    for (let i = 0; i < 4; i++) end(p);
    expect([radio.at, heard.length]).toEqual([0, 6]);
  });
  it('un archivo dañado se salta, y si fallan todos se rinde sin insistir', () => {
    const { radio, p, plays } = set();
    radio.step(0.2, 0, 0.1);
    fail(p);
    expect([radio.at, radio.step(0.2, 0, 0.1)]).toEqual([1, true]);
    for (let i = 1; i < SONGS.length; i++) fail(p);
    const n = plays();
    expect([radio.dead, radio.step(0.2, 0, 0.1), plays()]).toEqual([true, false, n]);
  });
  it('el botón recorre todas, la apaga y vuelve a empezar', () => {
    let s = { at: 0, on: true };
    const seen: (number | null)[] = [];
    for (let i = 0; i <= SONGS.length; i++) { s = turn(s.at, s.on); seen.push(s.on ? s.at : null); }
    expect(seen).toEqual([1, 2, 3, 4, 5, null, 0]);
  });
});
