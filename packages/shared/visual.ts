// RASTER VISUAL v0 (Etapa 4): cuando no se juega, la pared se vuelve arte que reacciona a la
// música del lugar (micrófono del aparato que proyecta). El servidor guarda si está prendido, qué
// escena va y el horario; la pantalla escucha y dibuja.

/** Escenas de la v0 (las tres en el lenguaje del muro de LED, el estilo aprobado). */
export type VisualScene = 'latido' | 'ecualizador' | 'marea';
export const VISUAL_SCENES: readonly VisualScene[] = ['latido', 'ecualizador', 'marea'];
export const VISUAL_SCENE_NAME: Record<VisualScene, string> = {
  latido: 'Latido',
  ecualizador: 'Ecualizador',
  marea: 'Marea',
};

/**
 * Horario de la noche: desde `visualDesde` la pared pasa a visuales y desde `juegosDesde` vuelve a
 * los juegos (ej. juegos hasta las 23:00 y visuales después). "HH:MM" en la hora del aparato; null =
 * sin cambio automático a esa hora.
 */
export interface VisualSchedule {
  visualDesde: string | null;
  juegosDesde: string | null;
}

export interface VisualState {
  on: boolean;
  scene: VisualScene;
  /** Arte del Estudio que se proyecta en vez de la escena (Etapa 8, D-049). null = la escena. */
  art: string | null;
  /** Cambiar de escena sola cada `rotateMin` minutos. */
  rotate: boolean;
  rotateMin: number;
  schedule: VisualSchedule;
}

export const DEFAULT_VISUAL: VisualState = {
  on: false,
  scene: 'latido',
  art: null,
  rotate: true,
  rotateMin: 4,
  schedule: { visualDesde: null, juegosDesde: null },
};

/** Lo que se puede pedir (todo opcional: se cambia solo lo que viene). */
export type VisualRequest = Partial<Pick<VisualState, 'on' | 'scene' | 'art' | 'rotate' | 'rotateMin'>> & { schedule?: Partial<VisualSchedule> };

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** "23:30" → 1410 minutos del día; null si no es una hora válida. */
export function parseHHMM(s: unknown): number | null {
  if (typeof s !== 'string') return null;
  const m = HHMM.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** ¿Se pasó por el minuto `at` al ir de `prev` a `now` (minutos del día, con vuelta a medianoche)? */
export function crossed(prev: number, now: number, at: number): boolean {
  if (prev === now) return false;
  if (prev < now) return at > prev && at <= now;
  // Pasó la medianoche.
  return at > prev || at <= now;
}

/**
 * Qué toca a esta hora según el horario: 'visual', 'juegos' o null (sin horario).
 * Con las dos horas puestas, la franja de visuales va de `visualDesde` a `juegosDesde`
 * (puede cruzar la medianoche: de 23:00 a 03:00).
 */
export function scheduleWants(s: VisualSchedule, minute: number): 'visual' | 'juegos' | null {
  const v = parseHHMM(s.visualDesde), g = parseHHMM(s.juegosDesde);
  if (v === null || g === null || v === g) return null;
  const inVisual = v < g ? minute >= v && minute < g : minute >= v || minute < g;
  return inVisual ? 'visual' : 'juegos';
}

/** Valida y aplica un pedido sobre un estado; devuelve el nuevo estado o null si algo no sirve. */
export function applyVisualRequest(cur: VisualState, req: unknown): VisualState | null {
  if (!req || typeof req !== 'object') return null;
  const r = req as Record<string, unknown>;
  const next: VisualState = { ...cur, schedule: { ...cur.schedule } };
  if (r.on !== undefined) {
    if (typeof r.on !== 'boolean') return null;
    next.on = r.on;
  }
  if (r.scene !== undefined) {
    if (!VISUAL_SCENES.includes(r.scene as VisualScene)) return null;
    next.scene = r.scene as VisualScene;
    // Elegir una escena deja de mostrar el arte (salvo que el pedido traiga uno).
    if (r.art === undefined) next.art = null;
  }
  if (r.art !== undefined) {
    if (r.art !== null && (typeof r.art !== 'string' || !/^[a-z0-9]{4,16}$/.test(r.art))) return null;
    next.art = r.art;
  }
  if (r.rotate !== undefined) {
    if (typeof r.rotate !== 'boolean') return null;
    next.rotate = r.rotate;
  }
  if (r.rotateMin !== undefined) {
    if (typeof r.rotateMin !== 'number' || !Number.isInteger(r.rotateMin) || r.rotateMin < 1 || r.rotateMin > 60) return null;
    next.rotateMin = r.rotateMin;
  }
  if (r.schedule !== undefined) {
    if (!r.schedule || typeof r.schedule !== 'object') return null;
    const s = r.schedule as Record<string, unknown>;
    for (const k of ['visualDesde', 'juegosDesde'] as const) {
      if (s[k] === undefined) continue;
      if (s[k] !== null && parseHHMM(s[k]) === null) return null;
      next.schedule[k] = s[k] as string | null;
    }
  }
  return next;
}

/** Escena que toca ahora si rota sola: avanza una cada `rotateMin` minutos desde que se prendió. */
export function rotatedScene(start: VisualScene, minutesOn: number, rotateMin: number): VisualScene {
  const i = VISUAL_SCENES.indexOf(start);
  const steps = Math.floor(Math.max(0, minutesOn) / Math.max(1, rotateMin));
  return VISUAL_SCENES[(i + steps) % VISUAL_SCENES.length]!;
}
