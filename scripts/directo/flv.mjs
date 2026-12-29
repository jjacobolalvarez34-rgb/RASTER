// Arma el paquete FLV, que es lo que entiende YouTube: imagen H.264 y sonido AAC ya comprimidos, cada pedazo con su hora.

/** Va una vez, al principio: hay imagen y sonido. */
export const HEAD = Buffer.from([0x46, 0x4c, 0x56, 1, 5, 0, 0, 0, 9, 0, 0, 0, 0]);
/** AAC sencillo, 48 kHz, dos canales. */
export const AAC = Buffer.from([0x11, 0x90]);

function tag(type, ms, lead, data) {
  const size = lead.length + data.length, b = Buffer.alloc(11 + size + 4), t = Math.max(0, Math.round(ms));
  b[0] = type;
  b.writeUIntBE(size, 1, 3);
  b.writeUIntBE(t & 0xffffff, 4, 3);
  b[7] = (t >>> 24) & 0x7f;
  b.set(lead, 11);
  b.set(data, 11 + lead.length);
  b.writeUInt32BE(11 + size, 11 + size);
  return b;
}
/** `setup`: lo que necesita quien va a leer el video antes del primer cuadro. */
export const image = (ms, data, key, setup = false) => tag(9, ms, [key || setup ? 0x17 : 0x27, setup ? 0 : 1, 0, 0, 0], data);
export const sound = (ms, data, setup = false) => tag(8, ms, [0xaf, setup ? 0 : 1], data);
