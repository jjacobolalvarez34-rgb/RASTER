// ORUGA: cómo se ve el tanque de cada jugador (pedido del dueño, 2026-12-14). Solo se ve: no cambia
// el juego (todos los cascos pesan y miden lo mismo, todos los cañones disparan igual). El color es
// el de su mesa, para que se sepa quién es quién en la pared. Lo elige cada uno en su celular o, en
// la consola, con su mando o su mitad del teclado.

export interface TankStyle {
  hull: number;
  cannon: number;
  tracks: number;
  decal: number;
}

/** Las partes y sus opciones, en el orden en que se eligen. */
export const TANK_PARTS: { key: keyof TankStyle; label: string; options: string[] }[] = [
  { key: 'hull', label: 'Casco', options: ['Clásico', 'Cuña', 'Cúpula', 'Caja'] },
  { key: 'cannon', label: 'Cañón', options: ['Recto', 'Largo', 'Doble', 'Mortero'] },
  { key: 'tracks', label: 'Orugas', options: ['Ruedas', 'Dientes', 'Lisas'] },
  { key: 'decal', label: 'Calcomanía', options: ['Nada', 'Estrella', 'Rayo', 'Ojo', 'Franjas', 'Diana'] },
];

export const DEFAULT_TANK: TankStyle = { hull: 0, cannon: 0, tracks: 0, decal: 0 };

/** Lo que llega de un celular se revisa: números enteros dentro de cada lista. */
export function sanitizeTank(raw: unknown): TankStyle {
  const r = (raw ?? {}) as Record<string, unknown>;
  const out = { ...DEFAULT_TANK };
  for (const part of TANK_PARTS) {
    const v = r[part.key];
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < part.options.length) out[part.key] = v;
  }
  return out;
}

/** Pasar a la opción de al lado (da la vuelta). */
export function cycleTank(style: TankStyle, key: keyof TankStyle, delta: number): TankStyle {
  const n = TANK_PARTS.find((p) => p.key === key)!.options.length;
  return { ...style, [key]: (style[key] + delta + n * 4) % n };
}
