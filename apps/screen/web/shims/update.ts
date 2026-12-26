// En la web no hay nada que actualizar (D-119): la página siempre es la última.
import type { UpdateState } from '@raster/shared';

/** El servidor la usa para la tienda; tiene que existir aquí o la versión web no compila. */
export const REPO = 'jjacobolalvarez34-rgb/RASTER';
export const UPDATE_EVENT = 'raster:update';
export const isUpdateKind = (_: unknown): _ is never => false;
export class Updater {
  private readonly current: string;
  constructor(o: { current: string }) {
    this.current = o.current;
  }
  view(): UpdateState {
    return { current: this.current, version: null, phase: 'nada', pct: 0, mb: 0, how: 'abre' };
  }
  ready(): null {
    return null;
  }
  start(): void {}
  async download(): Promise<void> {}
}
