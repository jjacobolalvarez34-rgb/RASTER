// La versión web no recibe conexiones de otros equipos: las salas de DERRAPE van por internet (apps/sala).
export interface Doors { address: string; kind: string }
export class DerrapeRooms {
  readonly size = 0;
  attach(): void { /* nada que atender */ }
  answer(): boolean { return false; }
  close(): void { /* nada que cerrar */ }
}
