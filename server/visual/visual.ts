// RASTER VISUAL (Etapa 4): el servidor decide si la pared muestra visuales, cuál escena y cuándo
// cambia sola (horario de la noche y rotación). Se guarda en .raster/visual.json.
//
// El horario actúa solo al pasar por la hora (a las 23:00 prende, a las 03:00 apaga): si el
// operador lo cambia a mano en medio, se respeta hasta el próximo cambio de horario.
// Si a la hora de las visuales hay una partida, la pantalla la sigue mostrando: las visuales
// aparecen solas al volver a la sala de espera.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyVisualRequest, artScheduleAction, crossed, DEFAULT_VISUAL, parseHHMM, rotatedScene, type StudioArt, type VisualState } from '@raster/shared';

const minuteOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

export class VisualControl {
  private state: VisualState = structuredClone(DEFAULT_VISUAL);
  /** Desde cuándo va la escena elegida (para rotar). */
  private since = Date.now();
  private lastMinute: number | null = null;
  private lastView = '';

  /** `dir`: carpeta de datos (null = solo en memoria, para pruebas). */
  constructor(private readonly dir: string | null) {
    this.load();
  }

  private file(): string | null {
    return this.dir ? join(this.dir, 'visual.json') : null;
  }

  private load(): void {
    const file = this.file();
    if (!file || !existsSync(file)) return;
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8')) as unknown;
      // Se valida igual que un pedido: lo que no sirva queda como viene de fábrica.
      const next = applyVisualRequest(structuredClone(DEFAULT_VISUAL), saved);
      if (next) this.state = next;
    } catch {
      /* archivo dañado: valores de fábrica */
    }
  }

  private save(): void {
    const file = this.file();
    if (!file) return;
    mkdirSync(this.dir!, { recursive: true });
    writeFileSync(file, JSON.stringify(this.state, null, 2));
  }

  /** Lo que ven la pantalla y el panel (con la escena que toca si rota sola). */
  view(now = Date.now()): VisualState {
    const s = structuredClone(this.state);
    if (s.on && s.rotate && !s.art) s.scene = rotatedScene(this.state.scene, (now - this.since) / 60000, s.rotateMin);
    return s;
  }

  /** Si se muestra un arte que ya no existe (se borró), vuelve a la escena. Devuelve true si cambió. */
  dropArt(exists: (id: string) => boolean): boolean {
    if (!this.state.art || exists(this.state.art)) return false;
    return this.set({ art: null });
  }

  /** Cambia lo que venga en el pedido. Devuelve false si algo no es válido (y no cambia nada). */
  set(req: unknown, now = Date.now()): boolean {
    const next = applyVisualRequest(this.state, req);
    if (!next) return false;
    const r = req as Record<string, unknown>;
    // Prender, elegir escena o cambiar la rotación vuelve a contar desde ahora.
    if (r.scene !== undefined || r.rotate !== undefined || r.rotateMin !== undefined || (r.on === true && !this.state.on)) this.since = now;
    this.state = next;
    this.save();
    this.lastView = JSON.stringify(this.view(now));
    return true;
  }

  /**
   * Se llama seguido (cada pocos segundos). Aplica el horario al pasar por sus horas y avisa si
   * cambió lo que hay que mostrar (también por la rotación). Devuelve true si hay que mandarlo.
   */
  tick(date: Date = new Date(), arts: readonly Pick<StudioArt, 'id' | 'desde' | 'hasta'>[] = []): boolean {
    const now = date.getTime();
    const minute = minuteOf(date);
    const before = this.lastView;
    if (this.lastMinute !== null && this.lastMinute !== minute) {
      const v = parseHHMM(this.state.schedule.visualDesde), g = parseHHMM(this.state.schedule.juegosDesde);
      if (v !== null && crossed(this.lastMinute, minute, v) && !this.state.on) this.set({ on: true }, now);
      else if (g !== null && crossed(this.lastMinute, minute, g) && this.state.on) this.set({ on: false }, now);
      // Horario de los artes del Estudio (Etapa 8).
      const act = artScheduleAction(arts, this.lastMinute, minute, this.state.art);
      if (act) this.set(act, now);
    }
    this.lastMinute = minute;
    const view = JSON.stringify(this.view(now));
    this.lastView = view;
    return view !== before;
  }
}
