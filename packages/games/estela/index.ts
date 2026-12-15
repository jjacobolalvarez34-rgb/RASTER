export * from './logic.ts';
export * from './bot.ts';
export * from './obstacles.ts';

/** Ficha del juego (ARQUITECTURA.md: interfaz de un juego). */
export const meta = {
  id: 'estela',
  name: 'SLATER.IO',
  minPlayers: 2,
  maxPlayers: 6,
  /** Minutos aproximados de una partida. */
  minutes: [3, 5] as const,
  /** Submarca: RASTER PLAY. */
  color: 'red' as const,
};

/** Botones que muestra el celular: solo izquierda y derecha (mantener = curvar). */
export const controllerLayout = ['left', 'right'] as const;
