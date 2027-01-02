// La versión web no recibe conexiones de otros equipos: las salas de APAGÓN van por internet (apps/sala).
export class CityRooms {
  readonly size = 0;
  attach(): void { /* nada que atender */ }
  answer(): boolean { return false; }
  close(): void { /* nada que cerrar */ }
}
