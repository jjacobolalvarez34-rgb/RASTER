// Cuánta red usa una pantalla en cada juego (D-074): para saber si una VPN entre dos casas aguanta.
// Se conecta como pantalla a un servidor que ya está corriendo, mete 4 jugadores, empieza cada juego
// y cuenta lo que le llega a la pantalla durante unos segundos (mensajes por segundo y kB/s).
//
//   node scripts/medir-red.mjs [http://localhost:3001] [segundos]
//
// Lo contado es el contenido de los mensajes (JSON); socket.io suma unos pocos bytes por mensaje.

import { deflateRawSync } from 'node:zlib';
import { io } from 'socket.io-client';

const url = process.argv[2] ?? 'http://localhost:3001';
const seconds = Number(process.argv[3] ?? 8);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const screen = io(url, { transports: ['websocket'], forceNew: true });
const hello = await new Promise((resolve, reject) => {
  screen.on('connect_error', reject);
  screen.on('connect', () => screen.emit('screen:hello', {}, resolve));
});
const code = hello.roomCode;

const players = [];
for (let i = 0; i < 4; i++) {
  const p = io(url, { transports: ['websocket'], forceNew: true });
  await new Promise((resolve) => p.on('connect', () => p.emit('player:join', { roomCode: code, name: `Medir ${i + 1}` }, resolve)));
  players.push(p);
}

let bytes = 0;
let zipped = 0;
let messages = 0;
let biggest = 0;
const perEvent = new Map();
screen.onAny((event, ...args) => {
  const json = JSON.stringify(args);
  const size = json.length;
  bytes += size;
  // Cuánto quedaría comprimido (permessage-deflate de socket.io, solo los de más de 1 kB).
  zipped += size > 1024 ? deflateRawSync(json).length : size;
  messages++;
  biggest = Math.max(biggest, size);
  perEvent.set(event, (perEvent.get(event) ?? 0) + size);
});

/** Los jugadores se mueven y disparan, para que pase algo. */
function play(on) {
  players.forEach((p, i) => {
    p.emit('player:input', { action: i % 2 ? 'left' : 'right', pressed: on });
    p.emit('player:input', { action: 'a', pressed: on });
  });
}

const rows = [];
for (const [game, opts] of [
  ['estela', {}],
  ['trazo', { vs: false }],
  ['trazo', { vs: true }],
  ['oruga', {}],
]) {
  screen.emit('screen:lobby');
  await wait(800);
  screen.emit('screen:start', game, opts);
  await wait(4000); // presentación y cuenta regresiva
  bytes = zipped = messages = biggest = 0;
  perEvent.clear();
  const t0 = Date.now();
  const timer = setInterval(() => {
    play(true);
    setTimeout(() => play(false), 300);
  }, 700);
  await wait(seconds * 1000);
  clearInterval(timer);
  const s = (Date.now() - t0) / 1000;
  const top = [...perEvent.entries()].sort((a, b) => b[1] - a[1])[0];
  rows.push({
    juego: game + (opts.vs ? ' (VS)' : ''),
    'mensajes/s': Math.round(messages / s),
    'kB/s': Math.round(bytes / s / 102.4) / 10,
    'kbit/s': Math.round((bytes * 8) / s / 1000),
    'comprimido kbit/s': Math.round((zipped * 8) / s / 1000),
    'mayor (kB)': Math.round(biggest / 102.4) / 10,
    'más pesado': top ? top[0] : '-',
  });
}
console.table(rows);
screen.emit('screen:lobby');
for (const p of players) p.disconnect();
screen.disconnect();
process.exit(0);
