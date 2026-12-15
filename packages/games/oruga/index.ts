export * from './logic.ts';

/** Ficha del juego (ARQUITECTURA.md: interfaz de un juego). Nombre provisorio (D-072). */
export const meta = {
  id: 'oruga',
  name: 'TANKS TANKS',
  minPlayers: 1,
  maxPlayers: 4,
  minutes: [4, 6] as const,
  color: 'green' as const,
};
