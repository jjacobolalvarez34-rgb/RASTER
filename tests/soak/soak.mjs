// Prueba larga de la Etapa 2: una noche entera simulada contra `pnpm dev`.
//
//   pnpm test:soak                      → 4 horas (la prueba de cierre)
//   SOAK_MINUTES=5 pnpm test:soak       → versión corta, para revisar que todo anda
//
// Simula: 1 pantalla, el panel del operador y SOAK_PLAYERS celulares (6) que juegan
// como personas (aprietan y sueltan izquierda/derecha). Partidas de Estela seguidas,
// un torneo cada 4 partidas, y cada 2 minutos un celular se desconecta y vuelve.
// Cada 30 s mide la memoria del servidor (/salud) y la guarda en .tmp/soak/.
// Pasa si: el servidor nunca deja de responder, la pantalla nunca se queda sin fotos
// más de 3 s en plena partida, y la memoria no crece más de 40 MB tras calentar.

import { io } from 'socket.io-client';
import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';

const MINUTES = Number(process.env.SOAK_MINUTES ?? 240);
const PLAYERS = Number(process.env.SOAK_PLAYERS ?? 6);
const SERVER = process.env.SOAK_SERVER ?? 'http://localhost:3001';
const END = Date.now() + MINUTES * 60_000;
const OUT = '.tmp/soak';
mkdirSync(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const csv = `${OUT}/salud-${stamp}.csv`;
writeFileSync(csv, 'minuto,rssMB,heapUsedMB,salas,conexiones\n');

const stats = { matches: 0, tournaments: 0, llaves: 0, reconnects: 0, stalls: 0, maxGapMs: 0, healthFails: 0, errors: [] };
const health = [];
const log = (...a) => console.log(`[${((Date.now() - (END - MINUTES * 60_000)) / 60_000).toFixed(1)} min]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const connect = () => io(SERVER, { transports: ['websocket'], reconnectionDelay: 500 });

// ─── Pantalla ───
const screen = connect();
const code = await new Promise((resolve) => {
  screen.on('connect', () => screen.emit('screen:hello', {}, (res) => resolve(res.roomCode)));
});
let frame = null;
let lastFrameAt = 0;
screen.on('estela:frame', (f) => {
  const now = Date.now();
  if (frame && f.phase === 'playing' && frame.phase === 'playing' && !f.paused && lastFrameAt) {
    const gap = now - lastFrameAt;
    stats.maxGapMs = Math.max(stats.maxGapMs, gap);
    if (gap > 3000) {
      stats.stalls++;
      log(`⚠ la pantalla estuvo ${gap} ms sin fotos en plena partida`);
    }
  }
  frame = f;
  lastFrameAt = now;
});
let snapshot = null;
screen.on('room:snapshot', (s) => (snapshot = s));
log(`Sala ${code}. ${PLAYERS} celulares, ${MINUTES} minutos.`);

// ─── Operador ───
const op = connect();
let opState = null;
op.on('operator:state', (s) => (opState = s));
await new Promise((resolve, reject) => {
  op.on('connect', () =>
    op.emit('operator:hello', { key: readFileSync('.raster/operator-key', 'utf8').trim() }, (r) =>
      r.ok ? resolve() : reject(new Error('Clave del operador rechazada')),
    ),
  );
});
const room = () => opState?.rooms.find((r) => r.code === code);

// ─── Celulares bot ───
class Bot {
  constructor(name) {
    this.name = name;
    this.id = undefined;
    this.buttons = ['up', 'down', 'left', 'right'];
    this.held = new Set();
    this.socket = null;
    this.start();
  }
  start() {
    this.socket = connect();
    this.socket.on('connect', () => this.join(this.id !== undefined));
    this.socket.on('player:status', (s) => (this.buttons = s.buttons));
    this.socket.on('connect_error', (e) => stats.errors.push(`${this.name}: ${e.message}`));
  }
  join(sameTab) {
    this.socket.emit('player:join', { roomCode: code, name: this.name, playerId: this.id, sameTab }, (res) => {
      if (res.ok) this.id = res.playerId;
      else stats.errors.push(`${this.name} no pudo entrar: ${res.error}`);
    });
  }
  /** Como una persona: a ratos mantiene un botón, a ratos suelta. */
  tick() {
    if (!this.socket.connected || !this.id) return;
    for (const a of [...this.held]) {
      if (Math.random() < 0.5) {
        this.held.delete(a);
        this.socket.emit('player:input', { action: a, pressed: false });
      }
    }
    if (Math.random() < 0.45) {
      const a = this.buttons[Math.floor(Math.random() * this.buttons.length)];
      if (!this.held.has(a)) {
        this.held.add(a);
        this.socket.emit('player:input', { action: a, pressed: true });
      }
    }
  }
  /** Se le cae la conexión y vuelve (como un celular que se bloquea). */
  async bounce() {
    this.held.clear();
    this.socket.disconnect();
    await sleep(2000 + Math.random() * 4000);
    this.socket.connect();
    stats.reconnects++;
  }
}
const bots = Array.from({ length: PLAYERS }, (_, i) => new Bot(`Bot ${i + 1}`));
const inputTimer = setInterval(() => bots.forEach((b) => b.tick()), 300);
const bounceTimer = setInterval(() => void bots[Math.floor(Math.random() * bots.length)].bounce(), 120_000);

// ─── Salud del servidor cada 30 s ───
async function checkHealth() {
  try {
    const h = await (await fetch(`${SERVER}/salud`, { signal: AbortSignal.timeout(5000) })).json();
    const minute = +((Date.now() - (END - MINUTES * 60_000)) / 60_000).toFixed(1);
    health.push({ minute, ...h });
    appendFileSync(csv, `${minute},${h.rssMB},${h.heapUsedMB},${h.rooms},${h.sockets}\n`);
  } catch (e) {
    stats.healthFails++;
    log(`⚠ el servidor no respondió a /salud: ${e.message}`);
  }
}
const healthTimer = setInterval(checkHealth, 30_000);
await checkHealth();
const reportTimer = setInterval(() => {
  const h = health.at(-1);
  log(`partidas ${stats.matches}, torneos ${stats.tournaments}, reconexiones ${stats.reconnects}, heap ${h?.heapUsedMB} MB, rss ${h?.rssMB} MB`);
}, 300_000);

// ─── La noche: partidas seguidas y un torneo cada 4 ───
async function waitFor(cond, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (cond()) return true;
    await sleep(250);
  }
  return false;
}

async function playMatch() {
  op.emit('operator:start', { room: code, game: 'estela' });
  if (!(await waitFor(() => frame && frame.phase !== 'matchOver' && room()?.game, 10_000))) return false;
  const done = await waitFor(() => frame?.phase === 'matchOver', 6 * 60_000);
  if (done) stats.matches++;
  else log('⚠ una partida no terminó en 6 minutos');
  await sleep(3000);
  op.emit('operator:lobby', { room: code });
  await waitFor(() => !room()?.game, 5000);
  return done;
}

async function playTournament() {
  op.emit('operator:tournament', { room: code, action: 'create' });
  if (!(await waitFor(() => room()?.tournament, 5000))) return;
  stats.tournaments++;
  while (Date.now() < END) {
    const t = room()?.tournament;
    if (!t || t.champion) break;
    const next = t.rounds.flatMap((r) => r.matches).find((m) => m.id === t.next);
    if (!next) break;
    const connected = (id) => room()?.players.find((p) => p.id === id)?.connected;
    if (!connected(next.a) || !connected(next.b)) {
      // Una mesa no está: el operador da la llave por ganada a la otra.
      op.emit('operator:walkover', { room: code, matchId: next.id, winner: connected(next.a) ? next.a : next.b });
      await sleep(1000);
      continue;
    }
    op.emit('operator:tournament', { room: code, action: 'play' });
    await waitFor(() => room()?.tournament?.current, 5000);
    const done = await waitFor(() => !room()?.tournament?.current, 8 * 60_000);
    if (done) stats.llaves++;
    await waitFor(() => !room()?.game, 10_000); // vuelve sola al cuadro a los 6 s
  }
  op.emit('operator:tournament', { room: code, action: 'cancel' });
  await sleep(2000);
}

await waitFor(() => (snapshot?.players.filter((p) => p.connected).length ?? 0) >= 2, 15_000);
let n = 0;
while (Date.now() < END) {
  if (++n % 4 === 0) await playTournament();
  else await playMatch();
}

// ─── Resultado ───
clearInterval(inputTimer);
clearInterval(bounceTimer);
clearInterval(healthTimer);
clearInterval(reportTimer);
await checkHealth();
for (const b of bots) b.socket.disconnect();
op.disconnect();
screen.disconnect();

const warm = health.filter((h) => h.minute >= Math.min(10, MINUTES / 3));
const firstHeap = warm.slice(0, Math.max(1, Math.ceil(warm.length / 10))).map((h) => h.heapUsedMB);
const lastHeap = warm.slice(-Math.max(1, Math.ceil(warm.length / 10))).map((h) => h.heapUsedMB);
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
const growth = +(median(lastHeap) - median(firstHeap)).toFixed(1);
const maxHeap = Math.max(...health.map((h) => h.heapUsedMB));
const ok = stats.healthFails === 0 && stats.stalls === 0 && growth < 40 && stats.matches + stats.llaves > 0;

const summary = [
  `RASTER · prueba larga · ${MINUTES} min · ${PLAYERS} celulares`,
  `Partidas: ${stats.matches} · Torneos: ${stats.tournaments} (${stats.llaves} llaves) · Reconexiones: ${stats.reconnects}`,
  `Memoria (heap): máx ${maxHeap} MB, crecimiento tras calentar ${growth} MB (límite 40)`,
  `Pantalla: mayor espera entre fotos en partida ${stats.maxGapMs} ms, cortes de más de 3 s: ${stats.stalls}`,
  `Servidor sin responder: ${stats.healthFails} veces · Errores de conexión: ${stats.errors.length}`,
  ok ? 'RESULTADO: PASÓ ✔' : 'RESULTADO: NO PASÓ ✘',
].join('\n');
console.log(`\n${summary}\nDetalle de memoria: ${csv}`);
writeFileSync(`${OUT}/resultado-${stamp}.txt`, `${summary}\n${stats.errors.slice(0, 50).join('\n')}\n`);
process.exit(ok ? 0 : 1);
