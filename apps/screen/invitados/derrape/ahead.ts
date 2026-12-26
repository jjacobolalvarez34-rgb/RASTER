// DAKART: arma la tierra de la próxima etapa en otro hilo mientras se está en el campamento (D-153). Así la salida no
// espera los segundos que toma tallar ocho kilómetros. Si el equipo no deja abrir otro hilo, se arma al salir, como siempre.

import type { Track } from '../../../../packages/games/derrape/track.ts';

let busy: { id: string; worker: Worker } | null = null;
export function prepare(id: string, done: (id: string, t: Track) => void): void {
  if (busy?.id === id) return;
  stop();
  try {
    const worker = new Worker(new URL('./ahead-worker.ts', import.meta.url), { type: 'module' });
    busy = { id, worker };
    worker.onmessage = (e: MessageEvent<Track>) => { stop(); done(id, e.data); };
    worker.onerror = () => stop();
    worker.postMessage(id);
  } catch { busy = null; }
}
export function stop(): void { busy?.worker.terminate(); busy = null; }
