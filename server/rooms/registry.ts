import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, ROOM_IDLE_MS } from '@raster/shared';
import { generateRoomCode } from './codes.ts';
import { connectedCount, createRoom, type Room } from './room.ts';

interface Entry {
  room: Room;
  screens: number;
  /** Desde cuándo la sala no tiene pantalla ni jugadores conectados. */
  idleSince: number | null;
}

/** Todas las salas abiertas en este servidor. */
export class RoomRegistry {
  private entries = new Map<string, Entry>();

  constructor(private random: () => number = Math.random) {}

  /**
   * Crea una sala. Con `preferred` (el código que traía la pantalla) la recrea con el
   * mismo código si está libre: así, si el servidor se reinicia, los celulares no
   * tienen que volver a escanear.
   */
  create(preferred?: string): Room {
    const valid = (c: string) =>
      c.length === ROOM_CODE_LENGTH && [...c].every((ch) => ROOM_CODE_ALPHABET.includes(ch));
    let code = preferred && valid(preferred) && !this.entries.has(preferred) ? preferred : generateRoomCode(this.random);
    while (this.entries.has(code)) code = generateRoomCode(this.random);
    const room = createRoom(code);
    this.entries.set(code, { room, screens: 0, idleSince: null });
    return room;
  }

  get(code: string): Room | undefined {
    return this.entries.get(code)?.room;
  }

  rooms(): Room[] {
    return [...this.entries.values()].map((e) => e.room);
  }

  screenAttached(code: string): void {
    const e = this.entries.get(code);
    if (e) e.screens++;
  }

  screenDetached(code: string): void {
    const e = this.entries.get(code);
    if (e) e.screens = Math.max(0, e.screens - 1);
  }

  hasScreen(code: string): boolean {
    return (this.entries.get(code)?.screens ?? 0) > 0;
  }

  /** Borra las salas que llevan ROOM_IDLE_MS sin pantalla ni jugadores. Devuelve los códigos borrados. */
  sweep(now: number): string[] {
    const removed: string[] = [];
    for (const [code, e] of this.entries) {
      const idle = e.screens === 0 && connectedCount(e.room) === 0;
      if (!idle) {
        e.idleSince = null;
        continue;
      }
      e.idleSince ??= now;
      if (now - e.idleSince > ROOM_IDLE_MS) {
        this.entries.delete(code);
        removed.push(code);
      }
    }
    return removed;
  }
}
