export * from './geometry.ts';
export * from './logic.ts';

/** Ficha del juego (ARQUITECTURA.md: interfaz de un juego). */
export const meta = {
  id: 'trazo',
  name: 'STICKBRAWL',
  minPlayers: 1,
  maxPlayers: 4,
  /** Minutos aproximados de una partida. */
  minutes: [5, 8] as const,
  /** Submarca: RASTER PLAY. */
  color: 'red' as const,
};

/** Botones que muestra el celular: flechas (caminar, apuntar, bajar), A (atacar) y B (saltar). */
export const controllerLayout = ['up', 'down', 'left', 'right', 'a', 'b'] as const;
