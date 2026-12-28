import { describe, expect, it, vi } from 'vitest';
import { asMedia, onGesture, revive } from './unlock.ts';

describe('prender el sonido en un celular', () => {
  it('sirve levantar el dedo, aunque el botón se quede con el evento', () => {
    const on = vi.fn();
    onGesture(on, { addEventListener: on } as unknown as EventTarget);
    const names = on.mock.calls.map((c) => c[0]);
    expect(names).toEqual(expect.arrayContaining(['touchend', 'click', 'pointerup']));
    expect(on.mock.calls.every((c) => c[2].capture)).toBe(true);
  });
  it('sigue lo suspendido y lo que el iPhone interrumpe; lo que suena o se cerró, no se toca', () => {
    for (const [state, times] of [['suspended', 1], ['interrupted', 1], ['running', 0], ['closed', 0]] as const) {
      const resume = vi.fn(() => Promise.resolve());
      revive({ state: state as AudioContextState, resume });
      expect(resume).toHaveBeenCalledTimes(times);
    }
    revive(null);
  });
  it('se declara como algo para escuchar donde el navegador lo permite', () => {
    const audioSession = { type: 'auto' };
    asMedia({ audioSession } as unknown as Navigator);
    expect(audioSession.type).toBe('playback');
    asMedia({} as Navigator);
  });
});
