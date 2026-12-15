import { describe, expect, it, vi } from 'vitest';
import { KeepAwake, type AwakeEnv } from './keep-awake';

const flush = () => new Promise((r) => setTimeout(r, 0));

function fakeVideo(ok = true) {
  return { play: vi.fn(() => (ok ? Promise.resolve() : Promise.reject(new Error('sin toque')))), pause: vi.fn() };
}

describe('KeepAwake (que el celular no se apague)', () => {
  it('sin HTTPS usa el video mudo en bucle, y lo crea una sola vez', async () => {
    const video = fakeVideo();
    const env: AwakeEnv = { wakeLock: null, makeVideo: vi.fn(() => video) };
    const awake = new KeepAwake(env);
    awake.start();
    awake.start();
    await flush();
    expect(awake.how).toBe('video');
    expect(env.makeVideo).toHaveBeenCalledTimes(1);
    expect(video.play).toHaveBeenCalledTimes(1);
    awake.stop();
    expect(video.pause).toHaveBeenCalled();
    expect(awake.how).toBe('off');
  });

  it('con wakeLock usa el bloqueo y lo suelta al parar', async () => {
    const lock = { release: vi.fn(() => Promise.resolve()) };
    const env: AwakeEnv = { wakeLock: { request: vi.fn(() => Promise.resolve(lock)) }, makeVideo: vi.fn(() => fakeVideo()) };
    const awake = new KeepAwake(env);
    awake.start();
    await flush();
    expect(awake.how).toBe('lock');
    expect(env.makeVideo).not.toHaveBeenCalled();
    awake.stop();
    expect(lock.release).toHaveBeenCalled();
  });

  it('si el navegador niega el bloqueo, cae al video', async () => {
    const video = fakeVideo();
    const env: AwakeEnv = { wakeLock: { request: () => Promise.reject(new Error('no')) }, makeVideo: () => video };
    const awake = new KeepAwake(env);
    awake.start();
    await flush();
    expect(awake.how).toBe('video');
    expect(video.play).toHaveBeenCalled();
  });

  it('si el video no arranca (fuera de un toque), el próximo toque lo intenta de nuevo', async () => {
    let ok = false;
    const video = { play: vi.fn(() => (ok ? Promise.resolve() : Promise.reject(new Error('sin toque')))), pause: vi.fn() };
    const awake = new KeepAwake({ wakeLock: null, makeVideo: () => video });
    awake.start();
    await flush();
    expect(awake.how).toBe('off');
    ok = true;
    awake.start();
    await flush();
    expect(awake.how).toBe('video');
    expect(video.play).toHaveBeenCalledTimes(2);
  });

  it('al volver a la pestaña pide el bloqueo otra vez, pero solo si estaba prendido', async () => {
    const request = vi.fn(() => Promise.resolve({ release: () => Promise.resolve() }));
    const awake = new KeepAwake({ wakeLock: { request }, makeVideo: () => fakeVideo() });
    awake.resume();
    expect(request).not.toHaveBeenCalled();
    awake.start();
    await flush();
    awake.resume();
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
    expect(awake.how).toBe('lock');
  });
});
