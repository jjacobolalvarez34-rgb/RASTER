// Arranque de RASTER en el computador (modo kiosco, Etapa 6, D-081): abrir solo al prender el
// equipo y entrar directo al Modo Fiesta. Lo elige el operador desde su panel; se guarda en
// <datos>/arranque.json. Lo aplica la app de escritorio (apps/desktop/main.mjs), que corre este
// servidor en su mismo proceso y escucha el evento `raster:startup`.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { StartupSettings } from '@raster/shared';

export const DEFAULT_STARTUP: StartupSettings = { atLogin: false, fiesta: false };
export const STARTUP_EVENT = 'raster:startup';

/** Solo acepta booleanos conocidos; lo demás queda como estaba. */
export function applyStartupRequest(cur: StartupSettings, req: unknown): StartupSettings | null {
  if (!req || typeof req !== 'object') return null;
  const r = req as Record<string, unknown>;
  const next = { ...cur };
  let changed = false;
  for (const k of ['atLogin', 'fiesta'] as const) {
    if (r[k] === undefined) continue;
    if (typeof r[k] !== 'boolean') return null;
    next[k] = r[k];
    changed = true;
  }
  return changed ? next : null;
}

export class StartupStore {
  private state: StartupSettings = { ...DEFAULT_STARTUP };

  constructor(private readonly dir: string | null) {
    const file = this.file();
    if (!file || !existsSync(file)) return;
    try {
      this.state = applyStartupRequest(DEFAULT_STARTUP, JSON.parse(readFileSync(file, 'utf8'))) ?? { ...DEFAULT_STARTUP };
    } catch {
      /* archivo dañado: valores de fábrica */
    }
  }

  view(): StartupSettings {
    return { ...this.state };
  }

  /** Devuelve el estado nuevo si cambió algo (y lo guarda), o null si el pedido no sirve. */
  set(req: unknown): StartupSettings | null {
    const next = applyStartupRequest(this.state, req);
    if (!next) return null;
    this.state = next;
    const file = this.file();
    if (file) {
      mkdirSync(this.dir!, { recursive: true });
      writeFileSync(file, JSON.stringify(this.state, null, 2));
    }
    return this.view();
  }

  private file(): string | null {
    return this.dir ? join(this.dir, 'arranque.json') : null;
  }
}
