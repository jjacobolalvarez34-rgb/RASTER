import { describe, expect, it } from 'vitest';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, ROOM_IDLE_MS } from '@raster/shared';
import { generateRoomCode, normalizeRoomCode } from './codes.ts';
import { RoomRegistry } from './registry.ts';
import { disconnectPlayer, joinPlayer } from './room.ts';

describe('códigos de sala', () => {
  it('tienen el largo justo y solo letras fáciles de leer', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateRoomCode();
      expect(code).toHaveLength(ROOM_CODE_LENGTH);
      for (const ch of code) expect(ROOM_CODE_ALPHABET).toContain(ch);
    }
    expect(ROOM_CODE_ALPHABET).not.toMatch(/[01OIL]/);
  });

  it('se normalizan al escribirlos', () => {
    expect(normalizeRoomCode(' k7 q2 ')).toBe('K7Q2');
    expect(normalizeRoomCode(undefined)).toBe('');
  });
});

describe('registro de salas', () => {
  it('no repite códigos', () => {
    // Un "azar" que repite la misma secuencia dos veces y luego cambia.
    const seq = [0, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5];
    let i = 0;
    const reg = new RoomRegistry(() => seq[i++ % seq.length]!);
    const a = reg.create();
    const b = reg.create();
    expect(a.code).not.toBe(b.code);
  });

  it('si el servidor se reinicia, la pantalla recrea la sala con el mismo código', () => {
    const reg = new RoomRegistry();
    expect(reg.create('K7Q2').code).toBe('K7Q2');
    expect(reg.create('K7Q2').code).not.toBe('K7Q2'); // ya ocupado: otro código
    expect(reg.create('0O1I').code).not.toBe('0O1I'); // letras no válidas: otro código
  });

  it('cierra la sala que lleva mucho tiempo sin pantalla ni jugadores', () => {
    const reg = new RoomRegistry();
    const room = reg.create();
    reg.screenAttached(room.code);
    expect(reg.sweep(0)).toEqual([]);
    expect(reg.sweep(ROOM_IDLE_MS * 2)).toEqual([]); // con pantalla no se cierra

    reg.screenDetached(room.code);
    const res = joinPlayer(room, { name: 'A', newId: () => 'p1', now: 0 });
    expect(res.ok).toBe(true);
    expect(reg.sweep(ROOM_IDLE_MS * 3)).toEqual([]); // con un jugador conectado tampoco

    disconnectPlayer(room, 'p1', 0);
    expect(reg.sweep(ROOM_IDLE_MS * 4)).toEqual([]); // empieza a contar
    expect(reg.sweep(ROOM_IDLE_MS * 5 + 1)).toEqual([room.code]);
    expect(reg.get(room.code)).toBeUndefined();
  });
});
