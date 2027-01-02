// Etapa 0: pantalla + 4 controles simulados. Revisa entrar, moverse a la vez,
// reconectar, y mide la latencia del toque a la pantalla.

import { readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';

declare global {
  interface Window {
    __keys: string[];
  }
}
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';

// Cada prueba cierra sus pantallas y celulares al terminar: si no, se acumulan conexiones
// vivas durante la corrida y todo se vuelve lento e inestable.
const openContexts: BrowserContext[] = [];
async function newCtx(browser: Browser, opts?: Parameters<Browser['newContext']>[0]): Promise<BrowserContext> {
  const ctx = await browser.newContext(opts);
  openContexts.push(ctx);
  return ctx;
}
test.afterEach(async () => {
  await Promise.all(openContexts.splice(0).map((c) => c.close().catch(() => {})));
});
import { decodePack, DOT_SPEED, encodePack, type Action, type RoomSnapshot } from '@raster/shared';
import { io as ioClient } from 'socket.io-client';

const SCREEN = 'http://localhost:5173';
const CONTROLLER = 'http://localhost:5174';
const PHONE = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const PHONE_PORTRAIT = { ...PHONE, viewport: { width: 390, height: 844 } };

interface ScreenDebug {
  roomCode: string;
  snapshot: RoomSnapshot | null;
  velocityChanges: { playerId: string; vx: number; vy: number; at: number }[];
}
interface ControllerDebug {
  playerId: string;
  pingMs: number | null;
  inputs: { action: Action; pressed: boolean; at: number }[];
  awake: 'off' | 'lock' | 'video';
}

async function openScreen(browser: Browser): Promise<{ page: Page; code: string }> {
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=fiesta`);
  // Con otra pantalla abierta, cargar tarda hasta ~13 s en un PC lento: el navegador de las
  // pruebas dibuja sin tarjeta de video y cada pantalla abierta se come el procesador.
  await expect(page.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/, { timeout: 25_000 });
  const code = (await page.getByTestId('room-code').textContent())!;
  return { page, code };
}

/** Mueve la selección del catálogo hasta un juego: el orden cambia según lo que esté bajado. */
async function seek(sel: Locator, id: string, next: () => Promise<unknown>): Promise<void> {
  for (let k = 0; k < 8; k++) {
    const now = await sel.getAttribute('data-id');
    if (now === id) return;
    await next();
    await expect(sel).not.toHaveAttribute('data-id', now ?? '');
  }
  await expect(sel).toHaveAttribute('data-id', id);
}

/** ¿Está PULSO bajado? Se pregunta por el socket de una pantalla abierta. */
function pulsoInstalled(page: Page): Promise<boolean> {
  return page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        type Ack = (err: unknown, res: { installed: { id: string }[] }) => void;
        type Sock = { timeout(ms: number): { emit(ev: string, v: unknown, ack: Ack): void } };
        const sock = (window as unknown as { __rasterSocket: () => Sock | null }).__rasterSocket();
        if (!sock) return resolve(false);
        sock.timeout(10_000).emit('store:list', { refresh: false }, (err, res) => resolve(!err && res.installed.some((g) => g.id === 'pulso')));
      }),
  );
}

/** Emite un evento por el socket de la pantalla. */
function screenEmit(page: Page, ev: string, value: unknown): Promise<void> {
  return page.evaluate(
    ([e, v]) => (window as unknown as { __rasterSocket: () => { emit(ev: string, v: unknown): void } }).__rasterSocket().emit(e as string, v),
    [ev, value],
  );
}

/** PULSO ya no viene incluido (D-032): las pruebas que lo usan lo bajan de la tienda local. */
async function ensurePulso(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready), { timeout: 20_000 }).toBe(true);
  if (await pulsoInstalled(page)) return;
  await screenEmit(page, 'store:install', 'pulso');
  await expect.poll(() => pulsoInstalled(page), { timeout: 20_000 }).toBe(true);
}

async function openController(browser: Browser, code: string, name: string): Promise<Page> {
  const ctx = await newCtx(browser, PHONE);
  const page = await ctx.newPage();
  await page.goto(`${CONTROLLER}/?sala=${code}`);
  await joinAs(page, name);
  return page;
}

async function joinAs(page: Page, name: string): Promise<void> {
  await page.getByLabel('Tu nombre').fill(name);
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByRole('group', { name: 'Flechas' })).toBeVisible();
}

const screenDebug = (page: Page) => page.evaluate(() => (window as unknown as { __raster: ScreenDebug }).__raster);
const controllerDebug = (page: Page) =>
  page.evaluate(() => (window as unknown as { __raster: ControllerDebug }).__raster);

async function players(screen: Page) {
  return (await screenDebug(screen)).snapshot?.players ?? [];
}

test('el celular no se apaga: sin wakeLock (red local por HTTP) reproduce el video mudo en bucle', async ({ browser }) => {
  const { code } = await openScreen(browser);
  const ctx = await newCtx(browser, PHONE);
  // En la red local no hay HTTPS, así que el navegador no ofrece wakeLock.
  await ctx.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'wakeLock', { get: () => undefined, configurable: true });
  });
  const pad = await ctx.newPage();
  await pad.goto(`${CONTROLLER}/?sala=${code}`);
  expect(await controllerDebug(pad)).toMatchObject({ awake: 'off' });
  await joinAs(pad, 'Despierto');
  await expect.poll(async () => (await controllerDebug(pad)).awake).toBe('video');
  const video = pad.getByTestId('keep-awake');
  await expect(video).toHaveJSProperty('paused', false);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  await expect(pad.getByRole('group', { name: 'Flechas' })).toBeVisible();
});

test('4 controles entran, se mueven a la vez, se reconectan y la latencia es baja', async ({ browser }) => {
  const { page: screen, code } = await openScreen(browser);
  await expect(screen.getByTestId('qr').locator('svg')).toBeVisible();
  await expect(screen.getByTestId('controller-url')).toHaveText(/:5174$/);

  // ─── Entran 4 ───
  const pads: Page[] = [];
  for (let i = 1; i <= 4; i++) pads.push(await openController(browser, code, `Mesa ${i}`));
  await expect.poll(async () => (await players(screen)).length).toBe(4);
  const list = await players(screen);
  expect(list.map((p) => p.name)).toEqual(['Mesa 1', 'Mesa 2', 'Mesa 3', 'Mesa 4']);
  expect(new Set(list.map((p) => p.look.color)).size).toBe(4);
  expect(new Set(list.map((p) => p.look.shape)).size).toBe(4);
  await expect(screen.locator('#field-empty')).toBeHidden();

  // El control muestra quién eres y el ping.
  await expect(pads[0]!.getByText('Eres el círculo rojo')).toBeVisible();
  await expect.poll(async () => (await controllerDebug(pads[0]!)).pingMs, { timeout: 5000 }).not.toBeNull();

  // ─── Los 4 se mueven a la derecha a la vez (3 con teclado, 1 tocando el botón) ───
  const before = new Map((await players(screen)).map((p) => [p.name, p.x]));
  const right = pads[3]!.getByRole('button', { name: 'Derecha' });
  const box = (await right.boundingBox())!;
  await Promise.all([
    ...pads.slice(0, 3).map((p) => p.keyboard.down('ArrowRight')),
    pads[3]!.mouse.move(box.x + box.width / 2, box.y + box.height / 2).then(() => pads[3]!.mouse.down()),
  ]);
  await screen.waitForTimeout(400);
  await Promise.all([
    ...pads.slice(0, 3).map((p) => p.keyboard.up('ArrowRight')),
    pads[3]!.mouse.up(),
  ]);
  await expect.poll(async () => (await players(screen)).every((p) => p.vx === 0)).toBe(true);
  // Cuánto estuvo apretado de verdad: lo que el control mandó, no lo que se le pidió a Playwright
  // (con 5 navegadores en un PC sin tarjeta de video, Playwright suelta la tecla tarde).
  const held = new Map<string, number>();
  for (const [i, pad] of pads.entries()) {
    const sent = (await controllerDebug(pad)).inputs.filter((x) => x.action === 'right');
    const down = sent.findLast((x) => x.pressed)!, up = sent.findLast((x) => !x.pressed)!;
    held.set(`Mesa ${i + 1}`, (up.at - down.at) / 1000);
  }
  for (const p of await players(screen)) {
    const moved = p.x - before.get(p.name)!;
    expect(moved, `${p.name} se movió`).toBeGreaterThan(DOT_SPEED * 0.25);
    // Se detiene al soltar: a lo sumo lo apretado más 150 ms de viaje.
    expect(moved, `${p.name} no se pasó (apretado ${held.get(p.name)} s)`).toBeLessThan(DOT_SPEED * (held.get(p.name)! + 0.15));
  }

  // ─── Latencia: del toque (control) a la foto recibida en la pantalla ───
  // Se mide como en partida: con el fondo LED quieto (en partida se queda quieto solo). Animado, en este
  // equipo se dibuja con el procesador en 5 navegadores sin tarjeta gráfica a la vez y la medición sale
  // de la carga de la prueba, no de RASTER (2026-12-04: animado p95 106 ms; quieto p95 3 ms; el servidor solo, 2 ms).
  await screen.evaluate(() => document.body.classList.add('fx-off'));
  const pad = pads[0]!;
  const id = (await controllerDebug(pad)).playerId;
  const samples: number[] = [];
  for (let i = 0; i < 25; i++) {
    const key = i % 2 ? 'ArrowLeft' : 'ArrowRight';
    await pad.keyboard.down(key);
    const sent = (await controllerDebug(pad)).inputs.at(-1)!.at;
    await expect
      .poll(async () => (await screenDebug(screen)).velocityChanges.some((c) => c.playerId === id && c.vx !== 0 && c.at >= sent))
      .toBe(true);
    const change = (await screenDebug(screen)).velocityChanges.find((c) => c.playerId === id && c.vx !== 0 && c.at >= sent)!;
    samples.push(change.at - sent);
    await pad.keyboard.up(key);
    await expect.poll(async () => (await players(screen)).find((p) => p.id === id)!.vx).toBe(0);
  }
  samples.sort((a, b) => a - b);
  const pct = (q: number) => samples[Math.min(samples.length - 1, Math.floor(q * samples.length))]!;
  const report = `latencia toque→pantalla: mediana ${pct(0.5)} ms, p95 ${pct(0.95)} ms, máx ${samples.at(-1)} ms (${samples.length} muestras)`;
  console.log(report);
  test.info().annotations.push({ type: 'latencia', description: report });
  // Con 5 navegadores dibujando con el procesador a la vez, unos pocos picos de 150 a 300 ms son de
  // la prueba, no de RASTER (2026-12-15: con el código de antes también; una pantalla sola da p95 12 ms).
  // Aquí se vigila que no empeore de verdad; la meta de 100 ms la revisa "latencia de RASTER".
  expect(pct(0.5)).toBeLessThan(50);
  expect(pct(0.95)).toBeLessThan(300);

  // ─── Reconexión: recargar el control recupera el mismo jugador ───
  const reloaded = pads[1]!;
  const { playerId: oldId } = await controllerDebug(reloaded);
  await reloaded.reload();
  await expect(reloaded.getByRole('group', { name: 'Flechas' })).toBeVisible();
  expect((await controllerDebug(reloaded)).playerId).toBe(oldId);
  await expect(reloaded.getByText('Eres el cuadrado verde')).toBeVisible();
  await expect.poll(async () => (await players(screen)).length).toBe(4);
  await expect.poll(async () => (await players(screen)).every((p) => p.connected)).toBe(true);

  // ─── Si un celular se va, su punto queda apagado (no desaparece) ───
  await pads[2]!.context().close();
  await expect.poll(async () => (await players(screen)).find((p) => p.name === 'Mesa 3')?.connected).toBe(false);
  expect((await players(screen)).length).toBe(4);
});

test('varias pestañas del mismo navegador son jugadores distintos', async ({ browser }) => {
  const { page: screen, code } = await openScreen(browser);
  const ctx = await newCtx(browser, PHONE);
  const a = await ctx.newPage();
  await a.goto(`${CONTROLLER}/?sala=${code}`);
  await joinAs(a, 'Pestaña A');
  const b = await ctx.newPage();
  await b.goto(`${CONTROLLER}/?sala=${code}`);
  await joinAs(b, 'Pestaña B');
  await expect.poll(async () => (await players(screen)).length).toBe(2);
  expect((await controllerDebug(a)).playerId).not.toBe((await controllerDebug(b)).playerId);
});

test('código equivocado muestra un aviso claro', async ({ browser }) => {
  const ctx = await newCtx(browser, PHONE);
  const page = await ctx.newPage();
  await page.goto(`${CONTROLLER}/?sala=ZZZZ`);
  await page.getByLabel('Tu nombre').fill('Ana');
  await page.getByRole('button', { name: 'Jugar' }).click();
  await expect(page.getByRole('alert')).toHaveText('No encontramos esa sala. Revisa el código en la pared.');
  await expect(page.getByLabel('Código de la sala')).toBeVisible();
});

test('en vertical pide girar el celular, y se puede seguir vertical', async ({ browser }) => {
  const { code } = await openScreen(browser);
  const ctx = await newCtx(browser, PHONE_PORTRAIT);
  const page = await ctx.newPage();
  await page.goto(`${CONTROLLER}/?sala=${code}`);
  await joinAs(page, 'Vertical');
  const rotate = page.getByRole('dialog', { name: 'Gira el celular' });
  await expect(rotate).toBeVisible();
  await page.getByRole('button', { name: 'Seguir vertical' }).click();
  await expect(rotate).toBeHidden();
  await expect(page.getByRole('button', { name: 'Derecha' })).toBeVisible();
});

test('en horizontal no aparece el aviso de girar', async ({ browser }) => {
  const { code } = await openScreen(browser);
  const page = await openController(browser, code, 'Horizontal');
  await expect(page.getByRole('dialog', { name: 'Gira el celular' })).toBeHidden();
});

// ─── Etapa 1: Estela ────────────────────────────────────────────────────────

interface EstelaDebug {
  estela: { phase: string; round: number; scores: { id: string; score: number }[]; matchWinner: string | null } | null;
  estelaEvents: string[];
}
const estelaDebug = (page: Page) => page.evaluate(() => (window as unknown as { __raster: EstelaDebug }).__raster);

test('Estela: se empieza con la barra espaciadora, se juega una ronda y se vuelve a la sala', async ({ browser }) => {
  test.setTimeout(90_000);
  const { page: screen, code } = await openScreen(browser);
  const a = await openController(browser, code, 'Mesa Uno');
  const b = await openController(browser, code, 'Mesa Dos');
  await expect(screen.locator('#hint')).toBeVisible();

  await screen.keyboard.press('Space');

  // Control: solo izquierda y derecha, y el estado.
  for (const pad of [a, b]) {
    await expect(pad.getByTestId('pad-state')).toHaveText('¡A jugar!');
    await expect(pad.getByRole('button', { name: 'Izquierda' })).toBeVisible();
    await expect(pad.getByRole('button', { name: 'Arriba' })).toBeHidden();
  }
  // Pantalla: marcador con las dos mesas y cuenta regresiva.
  await expect(screen.locator('#scoreboard .score')).toHaveCount(2);
  await expect(screen.getByTestId('message')).toContainText('Ronda 1 de 5');
  await expect(screen.getByTestId('qr')).toBeHidden();

  // Arranca, alguien choca y termina la ronda.
  await expect.poll(async () => (await estelaDebug(screen)).estela?.phase, { timeout: 10_000 }).toBe('playing');
  await a.keyboard.down('ArrowLeft'); // a gira: así no es siempre el mismo choque
  await expect.poll(async () => (await estelaDebug(screen)).estela?.phase, { timeout: 30_000 }).toBe('roundOver');
  await a.keyboard.up('ArrowLeft');
  const dbg = await estelaDebug(screen);
  expect(dbg.estelaEvents).toEqual(expect.arrayContaining(['roundStart', 'go', 'crash', 'roundWin']));
  await expect(screen.getByTestId('message')).toContainText(/¡Ganó|¡Empate!/);

  // Siguiente ronda por sí sola.
  await expect.poll(async () => (await estelaDebug(screen)).estela?.round, { timeout: 10_000 }).toBe(2);

  // Esc: vuelta a la sala con QR y cruceta completa.
  await screen.keyboard.press('Escape');
  await expect(screen.getByTestId('qr')).toBeVisible();
  await expect(a.getByRole('button', { name: 'Arriba' })).toBeVisible();
});

// ─── Etapa 2: panel del operador ────────────────────────────────────────────


const operatorKey = () => readFileSync('.raster/operator-key', 'utf8').trim();

/** Borra del Estudio (por el panel del operador) los artes con ese nombre y sus imágenes: las pruebas no dejan restos. */
async function removeStudioArts(name: string): Promise<void> {
  const sock = ioClient('http://localhost:3001', { transports: ['websocket'] });
  try {
    await new Promise<void>((ok, fail) => {
      const t = setTimeout(() => fail(new Error('sin respuesta del servidor')), 10_000);
      sock.on('studio:state', (st: { arts: { id: string; name: string; asset: string | null }[] }) => {
        clearTimeout(t);
        for (const a of st.arts.filter((x) => x.name === name)) sock.emit('studio:delete', a.asset ? { kind: 'imagen', id: a.asset } : { kind: 'arte', id: a.id });
        ok();
      });
      sock.emit('operator:hello', { key: operatorKey() }, () => undefined);
    });
    await new Promise((r) => setTimeout(r, 300));
  } finally {
    sock.close();
  }
}


async function openOperator(browser: Browser, key: string): Promise<Page> {
  const ctx = await newCtx(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${CONTROLLER}/operador/?key=${key}`);
  return page;
}

test('operador: con clave equivocada no entra', async ({ browser }) => {
  const op = await openOperator(browser, 'NOESLA');
  // En desarrollo, Vite tarda unos segundos en cargar el panel antes de conectar.
  await expect(op.getByRole('alert')).toContainText('Esa clave no es', { timeout: 15_000 });
  await expect(op.getByLabel('Clave')).toBeVisible();
});

test('operador: juega, pausa, saca a alguien y vuelve a la sala', async ({ browser }) => {
  test.setTimeout(120_000); // en la corrida completa hay muchas pantallas abiertas de otras pruebas
  const { page: screen, code } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await expect(op.getByTestId('op-title')).toHaveText('Sala de espera');
  // El arranque del computador (D-081) solo se ofrece dentro de la app de computador.
  await expect(op.getByTestId('op-startup')).toBeHidden();
  // Si hay varias salas (pantallas de otras pruebas), se elige en el selector.
  if (await op.locator('#room-select').isVisible()) await op.locator('#room-select').selectOption(code);
  else await expect(op.getByTestId('op-room')).toHaveText(code);

  // Con 1 jugador no se puede jugar.
  const a = await openController(browser, code, 'Mesa Uno');
  await expect(op.getByTestId('op-play')).toBeDisabled();
  const b = await openController(browser, code, 'Mesa Dos');
  await expect(op.getByTestId('op-players').locator('li')).toHaveCount(2);

  // Jugar desde el panel.
  await op.getByTestId('op-play').click();
  await expect(a.getByTestId('pad-state')).toHaveText('¡A jugar!');
  await expect(op.getByText('Marcador')).toBeVisible();

  // Pausar y seguir.
  await op.getByRole('button', { name: 'Pausar' }).click();
  await expect(op.getByTestId('op-title')).toHaveText('En pausa');
  await expect(screen.getByTestId('message')).toContainText('Pausa');
  await expect(a.getByTestId('pad-state')).toHaveText('En pausa');
  await op.getByRole('button', { name: 'Seguir' }).click();
  await expect(op.getByTestId('op-title')).not.toHaveText('En pausa');

  // Sacar a alguien (con confirmación).
  await op.getByRole('button', { name: 'Sacar a Mesa Dos' }).click();
  await expect(op.getByRole('dialog')).toContainText('¿Sacar a Mesa Dos?');
  await op.getByRole('dialog').getByRole('button', { name: 'Sacar' }).click();
  await expect(b.getByRole('alert')).toContainText('El operador te sacó');
  await expect(op.getByTestId('op-players').locator('li')).toHaveCount(1);

  // Volver a la sala (pide confirmación porque la partida sigue).
  await op.getByRole('button', { name: 'Volver a la sala' }).click();
  await op.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click();
  await expect(op.getByTestId('op-title')).toHaveText('Sala de espera');
  await expect(screen.getByTestId('qr')).toBeVisible();
});

test('simulador de proyección: V cambia la luz y Mayús+V lo muestra desde lejos', async ({ browser }) => {
  const { page } = await openScreen(browser);
  const tag = page.getByTestId('sim-tag');
  await expect(tag).toBeHidden();
  await page.keyboard.press('KeyV');
  await expect(tag).toHaveText('Simulador · Bar oscuro · pared pintada');
  await expect(page.locator('body')).toHaveClass(/sim-on/);
  await page.keyboard.press('Shift+KeyV');
  await expect(tag).toContainText('desde lejos');
  await expect(page.locator('html')).toHaveClass(/sim-far/);
  await page.keyboard.press('KeyV');
  await page.keyboard.press('KeyV');
  await expect(tag).toContainText('Con luz de día');
  await page.keyboard.press('KeyV'); // después de la última luz, se apaga
  await expect(tag).toBeHidden();
  await expect(page.locator('body')).not.toHaveClass(/sim-on/);
  await expect(page.locator('html')).not.toHaveClass(/sim-far/);
});

// Las pruebas usan el mismo servidor que el uso real: al terminar, se limpia la tabla de la noche.
test.afterAll(async ({ browser }) => {
  const op = await openOperator(browser, operatorKey());
  const reset = op.getByRole('button', { name: 'Reiniciar tabla' });
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  if (await reset.isVisible()) {
    await reset.click();
    await op.getByRole('dialog').getByRole('button', { name: 'Reiniciar' }).click();
    await expect(reset).toBeHidden();
  }
});

test('modos de Estela desde el panel: en Pareja cada celular tiene un solo lado y la línea lleva los dos nombres', async ({ browser }) => {
  test.setTimeout(120_000);
  const { page: screen, code } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  if (await op.locator('#room-select').isVisible()) await op.locator('#room-select').selectOption(code);
  const a = await openController(browser, code, 'Ana');
  const b = await openController(browser, code, 'Beto');
  const c = await openController(browser, code, 'Caro');
  await expect(op.getByTestId('op-players').locator('li')).toHaveCount(3);

  await op.getByTestId('op-mode-pareja').click();
  await expect(op.getByTestId('op-mode-pareja')).toHaveAttribute('aria-pressed', 'true');
  await expect(op.locator('#mode-help')).toContainText('dos celulares por línea');
  await op.getByTestId('op-play').click();

  // Ana gira a la izquierda, Beto a la derecha; Caro (sobra) maneja sola con los dos.
  await expect(a.getByTestId('pad-state')).toHaveText('En pareja con Beto: tú giras a la izquierda');
  await expect(a.getByRole('button', { name: 'Izquierda' })).toBeVisible();
  await expect(a.getByRole('button', { name: 'Derecha' })).toBeHidden();
  await expect(b.getByRole('button', { name: 'Derecha' })).toBeVisible();
  await expect(b.getByRole('button', { name: 'Izquierda' })).toBeHidden();
  await expect(c.getByRole('button', { name: 'Izquierda' })).toBeVisible();
  await expect(c.getByRole('button', { name: 'Derecha' })).toBeVisible();
  await expect(screen.locator('#scoreboard')).toContainText('Ana + Beto');

  // Volver a Normal para las demás pruebas (el modo queda guardado en la sala).
  await op.getByRole('button', { name: 'Volver a la sala' }).click();
  await op.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click();
  await expect(op.getByTestId('op-title')).toHaveText('Sala de espera');
  await op.locator('#estela-modes [data-mode="normal"]').click();
  await expect(op.locator('#estela-modes [data-mode="normal"]')).toHaveAttribute('aria-pressed', 'true');
});

test('torneo: armar, jugar una llave, ganar por ausencia y coronar campeón', async ({ browser }) => {
  test.setTimeout(150_000);
  const { page: screen, code } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  if (await op.locator('#room-select').isVisible()) await op.locator('#room-select').selectOption(code);
  const pads = new Map<string, Page>();
  for (const name of ['Mesa 1', 'Mesa 2', 'Mesa 3']) pads.set(name, await openController(browser, code, name));

  // Armar (con confirmación): 3 mesas → semifinal + final, una pasa directo.
  await op.getByTestId('op-tour-create').click();
  await op.getByRole('dialog').getByRole('button', { name: 'Armar' }).click();
  await expect(op.getByTestId('op-tour')).toContainText('Semifinal');
  await expect(screen.getByTestId('bracket')).toBeVisible();
  await expect(screen.getByTestId('bracket')).toContainText('Siguiente:');

  // La llave: solo esas dos mesas juegan; la que pasó directo espera rival.
  const play = op.getByTestId('op-play');
  await expect(play).toHaveText(/^Jugar llave: Mesa \d vs Mesa \d$/);
  const [, first, second] = (await play.textContent())!.match(/(Mesa \d) vs (Mesa \d)/)!;
  const bye = [...pads.keys()].find((n) => n !== first && n !== second)!;
  await play.click();
  await expect(screen.locator('#scoreboard .score')).toHaveCount(2);
  await expect(screen.getByTestId('message')).toContainText('Semifinal');
  await expect(pads.get(bye)!.getByTestId('pad-state')).toHaveText('Final · esperando rival');
  await expect(pads.get(first!)!.getByTestId('pad-state')).toHaveText(`Semifinal contra ${second}`);

  // Cortar la llave: no cuenta y se vuelve al cuadro.
  await op.getByRole('button', { name: 'Volver a la sala' }).click();
  await op.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click();
  await expect(screen.getByTestId('bracket')).toBeVisible();

  // Una mesa se va: el panel ofrece dar la llave por ganada a la otra.
  await pads.get(second!)!.context().close();
  await op.getByRole('button', { name: `Gana ${first} (por ausencia)` }).click();
  await expect(play).toHaveText(new RegExp(`Jugar llave: (${first} vs ${bye}|${bye} vs ${first})`));

  // Final: se va la que pasó directo, gana la otra por ausencia → campeón.
  await pads.get(bye)!.context().close();
  await op.getByRole('button', { name: `Gana ${first} (por ausencia)` }).click();
  await expect(op.getByTestId('op-tour')).toContainText(`¡Campeón: ${first}!`);
  await expect(screen.getByTestId('bracket')).toContainText(`¡Campeón: ${first}!`);
  await expect(pads.get(first!)!.getByTestId('pad-state')).toHaveText('¡Campeones del torneo!');

  await op.getByRole('button', { name: 'Cerrar torneo' }).click();
  await expect(screen.getByTestId('bracket')).toBeHidden();
});

// ─── Etapa 3a: calibración de 4 esquinas ────────────────────────────────────

test('calibración: arrastrar una esquina deforma la imagen, se guarda y se puede volver a cero', async ({ browser }) => {
  const { page: screen } = await openScreen(browser);
  const stage = screen.locator('#stage');
  // El modo calibrar es del lugar (compartido): partir con él apagado.
  await screen.waitForTimeout(500);
  if (await screen.locator('.calib-overlay').isVisible()) await screen.keyboard.press('Enter');
  await expect(screen.locator('.calib-overlay')).toBeHidden();
  // C: modo calibrar → manijas y patrón de prueba.
  await screen.keyboard.press('KeyC');
  const handle = screen.getByRole('button', { name: /^Esquina 2/ });
  await expect(handle).toBeVisible();
  await expect(screen.locator('.calib-pattern')).toBeVisible();

  // Arrastrar la esquina 2 (arriba a la derecha) hacia adentro.
  const box = await handle.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await screen.mouse.move(box.x, box.y);
  await screen.mouse.down();
  await screen.mouse.move(box.x - 200, box.y + 120, { steps: 8 });
  await screen.mouse.up();
  await expect.poll(async () => stage.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^matrix3d\(/);

  // Ajuste fino con las flechas: la transformación cambia.
  const before = await stage.evaluate((el) => el.style.transform);
  await screen.keyboard.press('Shift+ArrowLeft');
  await expect.poll(async () => stage.evaluate((el) => el.style.transform)).not.toBe(before);

  // Se guardó en el servidor: una pantalla nueva del mismo lugar la recibe.
  const { page: other } = await openScreen(browser);
  await expect.poll(async () => other.locator('#stage').evaluate((el) => getComputedStyle(el).transform)).toMatch(/^matrix3d\(/);

  // R: volver a cero (sin perspectiva). Enter: salir.
  await screen.keyboard.press('KeyR');
  await screen.keyboard.press('Enter');
  await expect(handle).toBeHidden();
  await expect(screen.locator('.calib-pattern')).toBeHidden();
  const m = await stage.evaluate((el) => getComputedStyle(el).transform);
  // Sin calibrar, la transformación no tiene perspectiva (los términos 4 y 8 de matrix3d son 0).
  if (m.startsWith('matrix3d(')) {
    const v = m.slice(9, -1).split(',').map(Number);
    expect(Math.abs(v[3]!) + Math.abs(v[7]!)).toBeLessThan(1e-9);
  }
});

test('calibración desde el panel: arrastrar con el dedo deforma la pantalla y se puede volver a cero', async ({ browser }) => {
  test.setTimeout(90_000);
  const { page: screen } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  const stage = screen.locator('#stage');

  // El modo calibrar es del lugar (compartido): partir con él apagado.
  await expect(op.getByTestId('op-calib-edit')).toHaveText(/Calibrar|Listo/);
  if ((await op.getByTestId('op-calib-edit').textContent()) === 'Listo') await op.getByTestId('op-calib-edit').click();
  await expect(op.getByTestId('op-calib-edit')).toHaveText('Calibrar');

  // Calibrar desde el panel: la pantalla muestra sus manijas y el patrón.
  await op.getByTestId('op-calib-edit').click();
  await expect(screen.getByRole('button', { name: /^Esquina 1/ })).toBeVisible();
  await expect(screen.locator('.calib-pattern')).toBeVisible();

  // Arrastrar la esquina 1 del recuadro del panel hacia adentro.
  const dot = op.getByTestId('op-calib-pad').getByRole('button', { name: 'Esquina 1' });
  await dot.scrollIntoViewIfNeeded();
  const p = await dot.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await op.mouse.move(p.x, p.y);
  await op.mouse.down();
  await op.mouse.move(p.x + 40, p.y + 30, { steps: 6 });
  await op.mouse.up();
  await expect.poll(async () => stage.evaluate((el) => getComputedStyle(el).transform)).toMatch(/^matrix3d\(/);
  await expect(op.locator('#calib-status')).toContainText('Calibrada');

  // Ajuste fino: la flecha mueve la esquina elegida.
  const before = await stage.evaluate((el) => el.style.transform);
  await op.getByRole('button', { name: 'Derecha' }).click();
  await expect.poll(async () => stage.evaluate((el) => el.style.transform)).not.toBe(before);

  // Volver a cero (con confirmación) y terminar.
  await op.getByRole('button', { name: 'Volver a cero' }).click();
  await op.getByRole('dialog').getByRole('button', { name: 'Volver a cero' }).click();
  await expect(op.locator('#calib-status')).toContainText('Sin calibrar');
  await op.getByTestId('op-calib-edit').click();
  await expect(screen.locator('.calib-pattern')).toBeHidden();
});

// ─── Juegos invitados (D-016) ───────────────────────────────────────────────

test('juego invitado: el panel lo lanza, la pantalla lo muestra y el celular aprieta sus teclas', async ({ browser }) => {
  test.setTimeout(90_000);
  const { page: screen, code } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  if (await op.locator('#room-select').isVisible()) await op.locator('#room-select').selectOption(code);
  const pad = await openController(browser, code, 'Mesa 1');

  await op.getByRole('button', { name: 'Jugar Salto (demo)' }).click();
  await expect(op.getByTestId('op-title')).toHaveText('Salto (demo)');

  // La pantalla muestra el juego; el celular, solo sus botones con sus nombres.
  const frame = screen.frameLocator('#guest');
  await expect(frame.getByText('SALTO')).toBeVisible({ timeout: 15_000 });
  await expect(pad.getByRole('button', { name: 'Saltar' })).toBeVisible();
  await expect(pad.getByRole('button', { name: 'Arriba' })).toBeHidden();

  // Apretar "Saltar" en el celular = tecla Espacio dentro del juego.
  await pad.keyboard.press('Space');
  const keys = () => screen.locator('#guest').evaluate((el) => (el as HTMLIFrameElement).contentWindow!.__keys as string[]);
  await expect.poll(keys).toEqual(expect.arrayContaining(['down:Space', 'up:Space']));

  // Volver a la sala: el juego desaparece y el celular recupera sus flechas.
  await op.getByRole('button', { name: 'Volver a la sala' }).click();
  await expect(screen.locator('#guest')).toBeHidden();
  await expect(pad.getByRole('button', { name: 'Arriba' })).toBeVisible();
});

test('RISCO beta: el panel la lanza y el celular juega (saltar empieza, la flecha camina)', async ({ browser }) => {
  test.setTimeout(90_000);
  const { page: screen, code } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  if (await op.locator('#room-select').isVisible()) await op.locator('#room-select').selectOption(code);
  const pad = await openController(browser, code, 'Mesa 1');

  await op.getByRole('button', { name: 'Jugar RISCO (beta)' }).click();
  const frame = screen.frameLocator('#guest');
  await expect(frame.getByRole('heading', { name: 'RISCO' })).toBeVisible({ timeout: 15_000 });
  await expect(pad.getByRole('button', { name: 'Saltar' })).toBeVisible();

  const state = () => screen.locator('#guest').evaluate((el) => {
    const r = (el as HTMLIFrameElement).contentWindow!.__risco as { mode: string; run: { body: { x: number } } } | undefined;
    return { mode: r?.mode ?? '', x: r?.run.body.x ?? 0 };
  });
  // Un toque más largo que un cuadro de RISCO; con el PC cargado (sin gráfica) se puede perder: hasta 3 intentos.
  for (let i = 0; i < 3 && (await state()).mode !== 'play'; i++) {
    await pad.keyboard.press('Space', { delay: 150 });
    await expect.poll(async () => (await state()).mode, { timeout: 4000 }).toBe('play').catch(() => {});
  }
  await expect.poll(async () => (await state()).mode).toBe('play');
  const x0 = (await state()).x;
  await pad.keyboard.down('ArrowRight');
  await expect.poll(async () => (await state()).x).toBeGreaterThan(x0 + 20);
  await pad.keyboard.up('ArrowRight');
  await op.getByRole('button', { name: 'Volver a la sala' }).click();
  await expect(screen.locator('#guest')).toBeHidden();
});

test('DAKART beta: con el celular se entra a la carrera, se acelera y la pausa la detiene', async ({ browser }) => {
  test.setTimeout(150_000); // dibuja en 3D: sin tarjeta de video arranca lento
  const { page: screen, code } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  if (await op.locator('#room-select').isVisible()) await op.locator('#room-select').selectOption(code);
  const pad = await openController(browser, code, 'Mesa 1');

  await op.getByRole('button', { name: 'Jugar DAKART (beta)' }).click();
  await expect(screen.frameLocator('#guest').getByRole('heading', { name: 'DAKART' })).toBeVisible({ timeout: 30_000 });
  await expect(pad.getByRole('button', { name: 'Acelerar' })).toBeVisible();
  await expect(pad.getByRole('button', { name: 'Nitro' })).toBeVisible();

  type Api = { mode: string; screen: string; setPreset(p: string): void; step(dt: number, n?: number): void; race: { time: number; racers: { car: { s: number } }[] } | null };
  const state = () => screen.locator('#guest').evaluate((el) => {
    const d = (el as HTMLIFrameElement).contentWindow!.__derrape as Api;
    return { mode: d.mode, screen: d.screen, time: d.race?.time ?? -9, s: d.race?.racers[0]!.car.s ?? 0 };
  });
  // El título ya se ve mientras carga: se espera a que el juego esté listo de verdad.
  await expect.poll(() => screen.locator('#guest').evaluate((el) => !!(el as HTMLIFrameElement).contentWindow!.__derrape), { timeout: 40_000 }).toBe(true);
  await screen.locator('#guest').evaluate((el) => ((el as HTMLIFrameElement).contentWindow!.__derrape as Api).setPreset('minima'));
  // Inicio, mapa, carro... el botón del celular entra a lo que esté elegido hasta que arranca la carrera.
  for (let i = 0; i < 12 && (await state()).mode !== 'race'; i++) {
    await pad.keyboard.press('Space', { delay: 200 });
    await screen.waitForTimeout(900);
  }
  expect((await state()).mode).toBe('race');
  // El botón entra al rally, y la primera vez su presentación (42 s) no se salta: aquí se pasa en cámara rápida.
  await expect.poll(() => screen.locator('#guest').evaluate((el) => {
    const d = (el as HTMLIFrameElement).contentWindow!.__derrape as Api;
    for (let i = 0; i < 12 && d.race!.time < -3; i++) d.step(0.1, 5);
    return d.race!.time;
  }), { timeout: 60_000 }).toBeGreaterThanOrEqual(-3);
  await expect.poll(async () => (await state()).time, { timeout: 40_000 }).toBeGreaterThan(0);
  const s0 = (await state()).s;
  await pad.keyboard.down('Space');
  await expect.poll(async () => (await state()).s, { timeout: 30_000 }).toBeGreaterThan(s0 + 6);
  await pad.keyboard.up('Space');

  await screen.locator('#guest').evaluate((el) => (el as HTMLIFrameElement).contentWindow!.dispatchEvent(new CustomEvent('raster-pause', { detail: { paused: true } })));
  const quiet = (await state()).time;
  await screen.waitForTimeout(800);
  expect((await state()).time).toBe(quiet);
  await op.getByRole('button', { name: 'Volver a la sala' }).click();
  await expect(screen.locator('#guest')).toBeHidden();
});

// ─── Etapa 3b: máscaras ─────────────────────────────────────────────────────

test('máscaras: se dibujan con el mouse, tapan en negro, se guardan y el panel las borra', async ({ browser }) => {
  test.setTimeout(150_000); // abre dos pantallas: sin tarjeta de video es lento
  const { page: screen } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });

  // El modo calibrar es del lugar (compartido): partir siempre con él apagado y sin máscaras.
  await screen.waitForTimeout(500);
  if (await screen.locator('.calib-pattern').isVisible()) await screen.keyboard.press('Enter');
  await expect(screen.locator('.calib-pattern')).toBeHidden();
  if (await op.getByRole('button', { name: 'Borrar máscaras' }).isVisible()) {
    await op.getByRole('button', { name: 'Borrar máscaras' }).click();
    await op.getByRole('dialog').getByRole('button', { name: 'Borrar' }).click();
  }

  // Esc sale de calibrar SIN guardar: la máscara recién dibujada desaparece.
  await screen.keyboard.press('KeyC');
  await expect(screen.locator('.calib-pattern')).toBeVisible();
  await screen.keyboard.press('KeyM');
  for (const [x, y] of [[300, 300], [600, 300], [600, 700]]) await screen.mouse.click(x, y);
  await screen.keyboard.press('Enter');
  await expect(screen.locator('.calib-masks .mask')).toHaveCount(1);
  await screen.keyboard.press('Escape');
  await expect(screen.getByTestId('calib-discard')).toContainText('Se pierde 1 cambio');
  await screen.keyboard.press('Escape');
  await expect(screen.locator('.calib-pattern')).toBeHidden();
  await expect(screen.locator('.calib-masks .mask')).toHaveCount(0);

  // Calibrar + M: dibujar un rectángulo (una "puerta") con 4 clics y cerrarlo con Enter.
  await screen.keyboard.press('KeyC');
  await expect(screen.locator('.calib-pattern')).toBeVisible();
  await screen.keyboard.press('KeyM');
  for (const [x, y] of [[1300, 300], [1600, 300], [1600, 1000], [1300, 1000]]) await screen.mouse.click(x, y);
  await expect(screen.locator('.calib-outline .ce-dot')).toHaveCount(4);
  await screen.keyboard.press('Enter');
  await expect(screen.locator('.calib-masks .mask')).toHaveCount(1);
  await expect(op.locator('#mask-status')).toContainText('1 máscara');

  // Al salir de calibrar la máscara sigue tapando (en negro, sin contorno).
  await screen.keyboard.press('Enter');
  await expect(screen.locator('.calib-pattern')).toBeHidden();
  await expect(screen.locator('.calib-masks .mask')).toHaveCount(1);
  await expect(screen.locator('.calib-masks .mask.is-editing')).toHaveCount(0);

  // Una pantalla nueva del mismo lugar la recibe (se guardó).
  const { page: other } = await openScreen(browser);
  await expect(other.locator('.calib-masks .mask')).toHaveCount(1);

  // El panel las borra (con confirmación).
  await op.getByRole('button', { name: 'Borrar máscaras' }).click();
  await op.getByRole('dialog').getByRole('button', { name: 'Borrar' }).click();
  await expect(screen.locator('.calib-masks .mask')).toHaveCount(0);
});

test('caras (Etapa 3b): agregar una cara, pegar su esquina a la pared, quedar en negro y quitarla desde el panel', async ({ browser }) => {
  test.setTimeout(150_000); // abre dos pantallas: sin tarjeta de video es lento
  const { page: screen } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });

  // Partir sin calibrar (la calibración es del lugar y otras pruebas la tocan).
  await screen.waitForTimeout(500);
  if (await screen.locator('.calib-pattern').first().isVisible()) await screen.keyboard.press('Enter');
  await op.getByRole('button', { name: 'Calibrar' }).click();
  await op.getByRole('button', { name: 'Volver a cero' }).click();
  await op.getByRole('dialog').getByRole('button', { name: 'Volver a cero' }).click();

  // N: cara nueva con sus 4 manijas, su patrón y su nombre en el panel.
  await expect(screen.getByRole('button', { name: /^Esquina 1/ })).toBeVisible();
  await screen.keyboard.press('KeyN');
  const corner = screen.getByRole('button', { name: /^Cara 1, esquina 1/ });
  await expect(corner).toBeVisible();
  await expect(screen.locator('.calib-face-pattern')).toHaveCount(1);
  await expect(op.getByTestId('op-calib-planes').getByRole('button', { name: 'A · Cara 1' })).toBeVisible();

  // Arrastrar su esquina 1 cerca de la esquina 1 de la pared: se pega exacto.
  // La esquina real de la pared (la manija se ve corrida hacia adentro si está en el borde).
  const [wx, wy] = (await screen.locator('.calib-outline polygon').first().getAttribute('points'))!.split(' ')[0]!.split(',').map(Number);
  const wall = { x: wx!, y: wy! };
  const from = await corner.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await screen.mouse.move(from.x, from.y);
  await screen.mouse.down();
  await screen.mouse.move(wall.x + 8, wall.y + 6, { steps: 10 });
  await screen.mouse.up();
  await expect
    .poll(async () => {
      const [a, b] = await Promise.all([
        screen.locator('.calib-outline polygon').nth(0).getAttribute('points'),
        screen.locator('.calib-outline polygon').nth(1).getAttribute('points'),
      ]);
      return a?.split(' ')[0] === b?.split(' ')[0];
    })
    .toBe(true);

  // Al salir de calibrar, la cara queda en negro (la pared no se ve encima de la caja).
  await screen.keyboard.press('Enter');
  await expect(screen.locator('.calib-masks .face-fill')).toHaveCount(1);
  // Se guardó: otra pantalla del mismo lugar la recibe.
  const { page: other } = await openScreen(browser);
  await expect(other.locator('.calib-masks .face-fill')).toHaveCount(1);

  // El panel la quita (con confirmación).
  await op.getByRole('button', { name: 'Calibrar' }).click();
  await op.getByTestId('op-calib-planes').getByRole('button', { name: 'A · Cara 1' }).click();
  await op.getByRole('button', { name: 'Quitar esta cara' }).click();
  await op.getByRole('dialog').getByRole('button', { name: 'Quitar' }).click();
  await expect(screen.locator('.calib-face-pattern')).toHaveCount(0);
  await op.getByRole('button', { name: 'Volver a cero' }).click();
  await op.getByRole('dialog').getByRole('button', { name: 'Volver a cero' }).click();
  await op.getByRole('button', { name: 'Listo' }).click();
  await expect(screen.locator('.calib-masks .face-fill')).toHaveCount(0);
});

test('editor de superficies (D-029): objetos, papel, deshacer, transformar, montajes y mando', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  const screen = await ctx.newPage();
  // Mando falso (la API de gamepad no se puede conectar desde Playwright).
  await screen.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    const w = window as unknown as { __pad: { on: boolean; set(i: number, v: boolean): void; axis(i: number, v: number): void } };
    w.__pad = { on: false, set: (i, v) => void (buttons[i]!.pressed = v), axis: (i, v) => void (pad.axes[i] = v) };
    navigator.getGamepads = () => [w.__pad.on ? (pad as unknown as Gamepad) : null, null, null, null];
  });
  type FakePad = { __pad: { set(i: number, v: boolean): void; axis(i: number, v: number): void } };
  const setPad = (i: number, on: boolean) => screen.evaluate(([b, v]) => (window as unknown as FakePad).__pad.set(b as number, v as boolean), [i, on]);
  const setAxis = (i: number, v: number) => screen.evaluate(([a, x]) => (window as unknown as FakePad).__pad.axis(a!, x!), [i, v]);
  const tapPad = async (i: number) => {
    await setPad(i, true);
    await screen.waitForTimeout(120);
    await setPad(i, false);
    await screen.waitForTimeout(120);
  };
  await screen.goto(`${SCREEN}/?modo=fiesta`);
  await expect(screen.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/, { timeout: 25_000 });
  const overlay = screen.locator('.calib-overlay');
  await screen.waitForTimeout(500);
  if (await overlay.isVisible()) await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();

  await screen.keyboard.press('KeyC');
  await expect(overlay).toBeVisible();
  await expect(screen.getByTestId('calib-save')).toBeVisible();
  const objs = screen.locator('.calib-outline .obj');
  const start = await objs.count();

  // O: objeto como rectángulo, arrastrando sobre la pared. Queda como plataforma.
  await screen.keyboard.press('KeyO');
  await screen.mouse.move(900, 500);
  await screen.mouse.down();
  await screen.mouse.move(1200, 600, { steps: 6 });
  await screen.mouse.up();
  await expect(objs).toHaveCount(start + 1);
  const row = screen.locator('.ce-list li.is-sel');
  await expect(row).toContainText('Plataforma');

  // Cambiar el papel a muro; deshacer dos veces (papel y objeto) y rehacer.
  await screen.locator('.ce-layers select[name="role"]').selectOption('muro');
  await expect(screen.locator('.ce-list li.is-sel')).toContainText('Muro');
  await screen.mouse.move(1500, 900);
  await screen.keyboard.press('Control+KeyZ');
  await expect(screen.locator('.ce-list li.is-sel')).toContainText('Plataforma');
  await screen.keyboard.press('Control+KeyZ');
  await expect(objs).toHaveCount(start);
  await screen.keyboard.press('Control+KeyY');
  await expect(objs).toHaveCount(start + 1);

  // Q: transformar (caja con 8 manijas y la de girar). Arrastrar por dentro mueve la forma.
  await screen.mouse.click(1050, 550);
  await screen.keyboard.press('KeyQ');
  await expect(screen.locator('.calib-outline .ce-knob')).toHaveCount(8);
  await expect(screen.locator('.calib-outline .ce-rot')).toHaveCount(1);
  const before = await objs.last().getAttribute('points');
  await screen.mouse.move(1050, 550);
  await screen.mouse.down();
  await screen.mouse.move(1100, 520, { steps: 5 });
  await screen.mouse.up();
  await expect.poll(() => objs.last().getAttribute('points')).not.toBe(before);
  await screen.keyboard.press('KeyQ');

  // Montajes: uno nuevo empieza vacío; al volver al primero está el objeto.
  const montaje = screen.getByTestId('calib-montaje');
  const first = await montaje.inputValue();
  // En relativo: si una corrida anterior dejó un montaje de prueba, esta no se cae por eso.
  const had = await montaje.locator('option').count();
  await screen.getByRole('button', { name: 'Nuevo', exact: true }).click();
  await expect(montaje.locator('option')).toHaveCount(had + 1);
  await expect(objs).toHaveCount(0);
  const second = await montaje.inputValue();
  expect(second).not.toBe(first);
  await montaje.selectOption(first);
  await expect(objs).toHaveCount(start + 1);
  // Borrar el montaje de prueba (pide confirmar).
  await montaje.selectOption(second);
  await expect(objs).toHaveCount(0);
  await screen.locator('.ce-layers [data-act="m-del"]').click();
  await screen.getByRole('button', { name: '¿Seguro?' }).click();
  await expect(montaje.locator('option')).toHaveCount(had);
  await expect(objs).toHaveCount(start + 1);

  // Elegir en la lista hace parpadear la superficie en la pared.
  await screen.locator('.ce-list li', { hasText: 'Objeto' }).last().click();
  await expect(screen.locator('.calib-outline .is-blink')).toHaveCount(1);

  // Mando: el stick mueve el cursor.
  await screen.evaluate(() => {
    (window as unknown as { __pad: { on: boolean } }).__pad.on = true;
    window.dispatchEvent(new Event('gamepadconnected'));
  });
  const cursor = screen.locator('.ce-cursor');
  await setAxis(0, 1); // stick a la derecha
  await expect(cursor).toBeVisible();
  const c1 = await cursor.getAttribute('style');
  await screen.waitForTimeout(300);
  await setAxis(0, 0);
  await expect.poll(() => cursor.getAttribute('style')).not.toBe(c1);

  // La cruz mueve el punto elegido de a 1 px y muestra la mira.
  const p1 = await objs.last().getAttribute('points');
  await tapPad(15); // cruz derecha
  await expect.poll(() => objs.last().getAttribute('points')).not.toBe(p1);
  await expect(screen.locator('.calib-outline .ce-guide')).toHaveCount(2);

  // Y abre el menú circular de herramientas; la cruz elige y A acepta.
  await tapPad(3);
  const radial = screen.locator('.ce-radial');
  await expect(radial).toBeVisible();
  await expect(radial.locator('.ce-radial-item')).toHaveCount(8);
  await expect(radial.locator('.ce-radial-item.is-on')).toContainText('Mover');
  await tapPad(13); // abajo: la herramienta de abajo del círculo
  await expect(radial.locator('.ce-radial-item.is-on')).toContainText('Objeto libre');
  await tapPad(1); // B: cierra sin cambiar
  await expect(radial).toBeHidden();
  await expect(screen.locator('.ce-bar [aria-pressed="true"]')).toContainText('Mover');

  // Dejar el lugar como estaba: borrar el objeto (Supr) y guardar con Start.
  await screen.locator('.ce-list li', { hasText: 'Objeto' }).last().click();
  await screen.keyboard.press('Delete');
  await expect(objs).toHaveCount(start);
  await setPad(9, true);
  await screen.waitForTimeout(150);
  await setPad(9, false);
  await expect(overlay).toBeHidden();
});

/** Un .glb de prueba: un cubo de 1 m con escala (como lo exportaría Blender), para el Objeto 3D. */
function cubeGlb(scale: [number, number, number]): Buffer {
  const faces = [
    [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
  ];
  const bin = Buffer.alloc(24 * 12 + 36 * 2);
  faces.flat().forEach((v, i) => v.forEach((c, k) => bin.writeFloatLE(c, i * 12 + k * 4)));
  faces.forEach((_, f) => [0, 1, 2, 0, 2, 3].forEach((c, k) => bin.writeUInt16LE(f * 4 + c, 288 + (f * 6 + k) * 2)));
  let json = JSON.stringify({
    asset: { version: '2.0' },
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, scale }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteLength: 288 }, { buffer: 0, byteOffset: 288, byteLength: 72 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 24, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: 36, type: 'SCALAR' },
    ],
  });
  while (json.length % 4) json += ' ';
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + json.length + 8 + bin.length, 8);
  head.writeUInt32LE(json.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(bin.length, 0);
  binHead.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, Buffer.from(json), binHead, bin]);
}

test('Objeto 3D (Etapa 7): D abre el asistente, marca las esquinas de una caja y crea sus caras', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  const screen = await ctx.newPage();
  await screen.goto(`${SCREEN}/?modo=fiesta`);
  await expect(screen.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/, { timeout: 25_000 });
  const overlay = screen.locator('.calib-overlay');
  await screen.waitForTimeout(500);
  if (await overlay.isVisible()) await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();

  await screen.keyboard.press('KeyC');
  await expect(overlay).toBeVisible();
  // Un montaje de prueba, vacío, para no tocar la calibración de verdad.
  const montaje = screen.getByTestId('calib-montaje');
  const first = await montaje.inputValue();
  await screen.getByRole('button', { name: 'Nuevo', exact: true }).click();
  await expect.poll(() => montaje.inputValue()).not.toBe(first);

  // D: el asistente. Ya viene con la caja de partida resuelta (8 marcas, 3 caras).
  await screen.keyboard.press('KeyD');
  const o3d = screen.getByTestId('o3d');
  await expect(o3d).toBeVisible();
  await expect(o3d.locator('.o3d-mark')).toHaveCount(8);
  const status = o3d.locator('.o3d-status');
  await expect(status).toContainText('3 caras');
  await expect(o3d.locator('.o3d-edge')).toHaveCount(12);

  // Etapa 8: cargar el modelo de Blender (.glb) toma sus medidas y su nombre y dibuja su forma encima.
  await o3d.getByTestId('o3d-model').setInputFiles({ name: 'Mesa.glb', mimeType: 'model/gltf-binary', buffer: cubeGlb([0.8, 0.5, 0.4]) });
  await expect(o3d.locator('input[name="w"]')).toHaveValue('80');
  await expect(o3d.locator('input[name="h"]')).toHaveValue('50');
  await expect(o3d.locator('input[name="d"]')).toHaveValue('40');
  await expect(o3d.locator('input[name="name"]')).toHaveValue('Mesa');
  await expect(status).toContainText('Modelo cargado');
  await expect(o3d.locator('path.o3d-model')).toHaveAttribute('d', /^M[\d.]+ [\d.]+L/);
  // Un archivo que no es un modelo: aviso, y el modelo de antes sigue.
  await o3d.getByTestId('o3d-model').setInputFiles({ name: 'nota.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('hola') });
  await expect(status).toContainText('No se pudo leer');
  await o3d.locator('[data-act="unmodel"]').click();
  await expect(o3d.locator('path.o3d-model')).toHaveCount(0);

  // Medidas y nombre.
  await o3d.locator('input[name="name"]').fill('Barra');
  await o3d.locator('input[name="w"]').fill('120');

  // Arrastrar una marca cambia el alambre; quitar 3 esquinas deja 5 y pide al menos 6.
  const mark = o3d.locator('.o3d-mark').nth(1);
  const box = (await mark.boundingBox())!;
  const before = await o3d.locator('.o3d-edge').first().getAttribute('x2');
  await screen.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await screen.mouse.down();
  await screen.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 10, { steps: 5 });
  await screen.mouse.up();
  await expect.poll(() => o3d.locator('.o3d-edge').first().getAttribute('x2')).not.toBe(before);
  for (const i of [5, 6, 7]) await o3d.locator(`input[name="use"][value="${i}"]`).click();
  await expect(status).toContainText('al menos 6');
  await screen.locator('body').press('Enter');
  await expect(o3d).toBeVisible(); // con 5 no crea nada
  for (const i of [5, 6]) await o3d.locator(`input[name="use"][value="${i}"]`).click();
  await expect(status).toContainText('caras');

  // Enter: crea las caras que se ven y cierra.
  await o3d.getByTestId('o3d-create').click();
  await expect(o3d).toBeHidden();
  const list = screen.locator('.ce-list li');
  await expect(list.filter({ hasText: 'Barra · Frente' })).toHaveCount(1);
  await expect(list.filter({ hasText: 'Barra · Arriba' })).toHaveCount(1);
  // Una esquina que comparten dos caras es una sola manija, y al arrastrarla se mueven las dos
  // (antes la de la otra cara se quedaba atrás con su número y la caja se desarmaba).
  const handles = () =>
    screen.locator('.ce-handles .calib-handle.is-cara').evaluateAll((els) => els.map((e) => ({ label: e.textContent, hidden: (e as HTMLElement).hidden, at: (e as HTMLElement).style.transform })));
  const shared = (await handles()).find((h) => h.hidden)!;
  expect(shared).toBeTruthy();
  const twin = (await handles()).find((h) => !h.hidden && h.at === shared.at)!;
  const twinBox = (await screen.locator('.ce-handles .calib-handle.is-cara', { hasText: twin.label! }).boundingBox())!;
  await screen.mouse.move(twinBox.x + twinBox.width / 2, twinBox.y + twinBox.height / 2);
  await screen.mouse.down();
  // Hacia adentro de la caja (hacia afuera, la cara angosta del costado queda cruzada y se deshace).
  await screen.mouse.move(twinBox.x + twinBox.width / 2 - 30, twinBox.y + twinBox.height / 2 - 20, { steps: 5 });
  await screen.mouse.up();
  await expect.poll(async () => (await handles()).find((h) => h.label === twin.label)!.at).not.toBe(shared.at);
  const after = await handles();
  expect(after.find((h) => h.label === shared.label)!.at).toBe(after.find((h) => h.label === twin.label)!.at);
  // Otra vez: el nombre se numera para no repetir.
  await screen.keyboard.press('KeyD');
  await o3d.getByTestId('o3d-create').click();
  await expect(list.filter({ hasText: 'Barra 2 · Frente' })).toHaveCount(1);
  // Ya no caben más (6 caras): avisa y no abre.
  await screen.keyboard.press('KeyD');
  await expect(o3d).toBeHidden();

  // Guardar y prender las visuales: la luz que gira echa la sombra de las cajas en la pared (D-048).
  await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();
  await screen.keyboard.press('KeyI');
  await expect(screen.getByTestId('visual')).toBeVisible();
  const shadow = screen.getByTestId('face-shadow');
  await expect.poll(async () => Number(await shadow.getAttribute('data-cells')), { timeout: 15_000 }).toBeGreaterThan(50);
  await screen.keyboard.press('KeyI');
  await expect(screen.getByTestId('visual')).toBeHidden();
  await screen.keyboard.press('KeyC');
  await expect(overlay).toBeVisible();

  // Dejar todo como estaba: borrar el montaje de prueba.
  await screen.locator('.ce-layers [data-act="m-del"]').click();
  await screen.getByRole('button', { name: '¿Seguro?' }).click();
  await expect.poll(() => montaje.inputValue()).toBe(first);
  await screen.keyboard.press('Escape');
  await screen.keyboard.press('Escape');
  await expect(overlay).toBeHidden();
});

/** Un .glb de prueba con la malla que se dé (en metros), sin escala. */
function meshGlb(vertices: [number, number, number][], indices: number[]): Buffer {
  const vb = vertices.length * 12;
  const bin = Buffer.alloc(vb + indices.length * 2 + ((indices.length * 2) % 4));
  vertices.forEach((v, i) => v.forEach((c, k) => bin.writeFloatLE(c, i * 12 + k * 4)));
  indices.forEach((c, k) => bin.writeUInt16LE(c, vb + k * 2));
  let json = JSON.stringify({
    asset: { version: '2.0' },
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteLength: vb }, { buffer: 0, byteOffset: vb, byteLength: indices.length * 2 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: vertices.length, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: indices.length, type: 'SCALAR' },
    ],
  });
  while (json.length % 4) json += ' ';
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + json.length + 8 + bin.length, 8);
  head.writeUInt32LE(json.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(bin.length, 0);
  binHead.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, Buffer.from(json), binHead, bin]);
}

/** Una casita de 1 m de ancho, paredes de 0,6 m, techo a dos aguas hasta 1 m y 0,4 m de fondo. */
function houseGlb(): Buffer {
  const vertices: [number, number, number][] = [];
  const indices: number[] = [];
  const poly = (pts: [number, number, number][]) => {
    const base = vertices.length;
    vertices.push(...pts);
    for (let i = 1; i + 1 < pts.length; i++) indices.push(base, base + i, base + i + 1);
  };
  const D = -0.4;
  poly([[0, 0, 0], [1, 0, 0], [1, 0.6, 0], [0.5, 1, 0], [0, 0.6, 0]]);
  poly([[0, 0, D], [0, 0.6, D], [0.5, 1, D], [1, 0.6, D], [1, 0, D]]);
  poly([[1, 0, 0], [1, 0, D], [1, 0.6, D], [1, 0.6, 0]]);
  poly([[0, 0, D], [0, 0, 0], [0, 0.6, 0], [0, 0.6, D]]);
  poly([[1, 0.6, 0], [1, 0.6, D], [0.5, 1, D], [0.5, 1, 0]]);
  poly([[0, 0.6, D], [0, 0.6, 0], [0.5, 1, 0], [0.5, 1, D]]);
  poly([[0, 0, D], [1, 0, D], [1, 0, 0], [0, 0, 0]]);
  return meshGlb(vertices, indices);
}

test('Objeto 3D con forma propia (D-087): una casita de Blender se mapea con sus caras reales', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  const screen = await ctx.newPage();
  await screen.goto(`${SCREEN}/?modo=fiesta`);
  await expect(screen.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/, { timeout: 25_000 });
  const overlay = screen.locator('.calib-overlay');
  await screen.waitForTimeout(500);
  if (await overlay.isVisible()) await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();
  await screen.keyboard.press('KeyC');
  await expect(overlay).toBeVisible();
  const montaje = screen.getByTestId('calib-montaje');
  const first = await montaje.inputValue();
  await screen.getByRole('button', { name: 'Nuevo', exact: true }).click();
  await expect.poll(() => montaje.inputValue()).not.toBe(first);

  await screen.keyboard.press('KeyD');
  const o3d = screen.getByTestId('o3d');
  await expect(o3d).toBeVisible();
  await o3d.getByTestId('o3d-model').setInputFiles({ name: 'Casita.glb', mimeType: 'model/gltf-binary', buffer: houseGlb() });
  const status = o3d.locator('.o3d-status');
  await expect(status).toContainText('con su forma');
  await expect(o3d.locator('input[name="h"]')).toHaveValue('100');
  // Las marcas van a las puntas de la casita (los aleros, no el aire de su caja) y ya calzan.
  await expect(o3d.locator('.o3d-mark')).toHaveCount(8);
  await expect(o3d.getByTestId('o3d-boxmode')).toHaveText('Usar su caja');
  await expect(status).toContainText('Cara 1', { timeout: 6000 });
  await expect(o3d.locator('.o3d-help')).toContainText('Forma real');
  // Con su caja vuelve lo de siempre (Frente, Derecha, Arriba), y se puede volver a la forma.
  await o3d.getByTestId('o3d-boxmode').click();
  await expect(status).toContainText('Frente');
  await o3d.getByTestId('o3d-boxmode').click();
  await expect(status).toContainText('Cara 1');
  const faces = Number((await status.textContent())!.match(/(\d) caras?/)![1]);
  expect(faces).toBeGreaterThanOrEqual(3);

  await o3d.getByTestId('o3d-create').click();
  await expect(o3d).toBeHidden();
  const list = screen.locator('.ce-list li');
  await expect(list.filter({ hasText: 'Casita · Cara 1' })).toHaveCount(1);
  await expect(list.filter({ hasText: 'Casita · Cara' })).toHaveCount(faces);

  // Guardar y prender las visuales: el frente de la casita se recorta con su forma (pentágono) y la
  // sombra en la pared sale de su envolvente.
  await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();
  await screen.keyboard.press('KeyI');
  await expect(screen.getByTestId('visual')).toBeVisible();
  await expect.poll(() => screen.locator('canvas.face-light').evaluateAll((els) => els.filter((e) => /polygon\(/.test((e as HTMLElement).style.clipPath)).length)).toBeGreaterThanOrEqual(1);
  const shadow = screen.getByTestId('face-shadow');
  await expect.poll(async () => Number(await shadow.getAttribute('data-cells')), { timeout: 15_000 }).toBeGreaterThan(20);
  await screen.keyboard.press('KeyI');
  await expect(screen.getByTestId('visual')).toBeHidden();

  // Dejar todo como estaba.
  await screen.keyboard.press('KeyC');
  await expect(overlay).toBeVisible();
  await screen.locator('.ce-layers [data-act="m-del"]').click();
  await screen.getByRole('button', { name: '¿Seguro?' }).click();
  await expect.poll(() => montaje.inputValue()).toBe(first);
  await screen.keyboard.press('Escape');
  await screen.keyboard.press('Escape');
  await expect(overlay).toBeHidden();
});

test('malla curva (Etapa 3c): K la crea, arrastrar un punto curva todo, se guarda y se quita', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  const screen = await ctx.newPage();
  await screen.goto(`${SCREEN}/?modo=fiesta`);
  await expect(screen.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/, { timeout: 25_000 });
  const overlay = screen.locator('.calib-overlay');
  const stage = screen.locator('#stage');
  await screen.waitForTimeout(500);
  if (await overlay.isVisible()) await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();

  await screen.keyboard.press('KeyC');
  await expect(overlay).toBeVisible();
  // K: malla plana (todavía no curva nada).
  await screen.keyboard.press('KeyK');
  await expect(screen.locator('.ce-list li', { hasText: 'Malla curva' })).toHaveCount(1);
  const knobs = screen.locator('.calib-handle.is-malla');
  await expect(knobs).toHaveCount(64);
  await expect(stage).toHaveCSS('filter', 'none');
  await expect(screen.locator('.calib-outline .ce-mesh')).toHaveCount(16);

  // Arrastrar el punto (fila 4, columna 4) hacia afuera: el escenario se curva.
  const knob = knobs.nth(3 * 8 + 3);
  const box = (await knob.boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await screen.mouse.move(cx, cy);
  await screen.mouse.down();
  await screen.mouse.move(cx - 90, cy - 60, { steps: 6 });
  await screen.mouse.up();
  await expect(stage).toHaveCSS('filter', /url/);
  const moved = (await knob.boundingBox())!;
  expect(Math.hypot(moved.x - box.x, moved.y - box.y)).toBeGreaterThan(60);

  // No se puede llevar un punto más lejos que el límite (15 % de la pared).
  await screen.mouse.move(moved.x + 11, moved.y + 11);
  await screen.mouse.down();
  await screen.mouse.move(moved.x - 900, moved.y - 700, { steps: 6 });
  await screen.mouse.up();
  const far = (await knob.boundingBox())!;
  expect(cx - (far.x + far.width / 2)).toBeLessThan(0.15 * 1920 + 4);

  // Guardar: queda curvado al volver a entrar.
  await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();
  await expect(stage).toHaveCSS('filter', /url/);
  await screen.keyboard.press('KeyC');
  await expect(overlay).toBeVisible();
  await screen.locator('.ce-list li', { hasText: 'Malla curva' }).click();
  // R: aplanar; Supr: quitar. Enter guarda sin malla.
  await screen.keyboard.press('KeyR');
  await expect(stage).toHaveCSS('filter', 'none');
  await expect(screen.locator('.ce-list li', { hasText: 'Malla curva' })).toHaveCount(1);
  await screen.keyboard.press('Delete');
  await expect(screen.locator('.ce-list li', { hasText: 'Malla curva' })).toHaveCount(0);
  await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();
  await expect(stage).toHaveCSS('filter', 'none');
});

test('panel del operador (D-029): montajes y objetos desde el celular', async ({ browser }) => {
  test.setTimeout(150_000); // abre pantalla y panel: sin tarjeta de video es lento
  const { page: screen } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  const overlay = screen.locator('.calib-overlay');
  await screen.waitForTimeout(500);
  if (await overlay.isVisible()) await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();

  // El panel muestra el montaje activo.
  const montaje = op.getByTestId('op-calib-montaje');
  await expect(montaje.locator('option')).not.toHaveCount(0);

  // En la pantalla se traza un objeto; el panel lo lista como plataforma.
  await screen.keyboard.press('KeyC');
  await expect(overlay).toBeVisible();
  const objs = screen.locator('.calib-outline .obj');
  const start = await objs.count();
  await screen.keyboard.press('KeyO');
  await screen.mouse.move(800, 760);
  await screen.mouse.down();
  await screen.mouse.move(1100, 820, { steps: 5 });
  await screen.mouse.up();
  await expect(objs).toHaveCount(start + 1);
  const rows = op.getByTestId('op-calib-objects').locator('li.calib-object');
  await expect(rows).toHaveCount(start + 1 + (await screen.locator('.calib-masks .mask').count()));
  const row = rows.nth(start);
  await expect(row.locator('select')).toHaveValue('plataforma');

  // Cambiar el papel desde el celular: la pantalla lo ve.
  await row.locator('select').selectOption('muro');
  await expect(screen.locator('.ce-list li', { hasText: 'Muro' })).not.toHaveCount(0);

  // Quitarlo desde el celular (con confirmación).
  await row.getByRole('button', { name: 'Quitar' }).click();
  await op.getByRole('dialog').getByRole('button', { name: 'Quitar' }).click();
  await expect(objs).toHaveCount(start);

  // Montaje nuevo desde el celular: la pantalla cambia a él (vacío) y se vuelve al de antes.
  const first = await montaje.inputValue();
  await op.locator('#montaje-new').click();
  await expect(screen.getByTestId('calib-montaje').locator('option')).toHaveCount((await montaje.locator('option').count()));
  await expect.poll(() => montaje.inputValue()).not.toBe(first);
  const nuevo = await montaje.inputValue();
  await montaje.selectOption(first);
  await expect(screen.getByTestId('calib-montaje')).toHaveValue(first);
  // Borrar el montaje de prueba desde la pantalla.
  await screen.getByTestId('calib-montaje').selectOption(nuevo);
  await screen.locator('.ce-layers [data-act="m-del"]').click();
  await screen.getByRole('button', { name: '¿Seguro?' }).click();
  await expect(montaje).toHaveValue(first);
  await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();
});

test('tienda (D-032): bajar PULSO, jugarlo desde los datos de RASTER y quitarlo', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola`);
  const games = page.getByTestId('console-games');
  await expect(games).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready), { timeout: 20_000 }).toBe(true);
  // Se empieza sin PULSO: ya no viene con RASTER.
  if (await pulsoInstalled(page)) {
    await screenEmit(page, 'store:remove', 'pulso');
    await expect.poll(() => pulsoInstalled(page)).toBe(false);
  }
  await expect(games).not.toContainText('PULSO');

  // La tarjeta "Tienda" va al final del catálogo y abre la lista.
  await expect(games.locator('li').last()).toContainText('Tienda');
  await games.locator('li', { hasText: 'Tienda' }).click();
  const store = page.getByTestId('store');
  await expect(store).toBeVisible();
  await expect(page.getByTestId('store-item-pulso')).toContainText('PULSO');
  await expect(page.getByTestId('store-item-pulso')).toContainText('de feps345');
  const main = page.getByTestId('store-main-pulso');
  await expect(main).toHaveText(/Descargar · [\d.,]+ (KB|MB)/);

  // Mouse: bajar. Al terminar dice "Jugar" y PULSO aparece en el catálogo.
  await main.click();
  await expect(main).toHaveText('Jugar', { timeout: 20_000 });
  await expect(games).toContainText('PULSO');

  // Quitar pide confirmar; después vuelve a "Descargar" y sale del catálogo.
  const remove = page.getByTestId('store-remove-pulso');
  await remove.click();
  await expect(remove).toHaveText('¿Quitar? otra vez');
  await remove.click();
  await expect(main).toHaveText(/Descargar/);
  await expect(games).not.toContainText('PULSO');

  // Teclado: Enter baja y Enter otra vez juega. El juego sale de /juegos/ (los datos de RASTER).
  await page.keyboard.press('Enter');
  await expect(main).toHaveText('Jugar', { timeout: 20_000 });
  await page.keyboard.press('Enter');
  await expect(store).toBeHidden();
  const guest = page.locator('#guest');
  await expect(guest).toBeVisible();
  await expect(guest).toHaveAttribute('src', /(^|\/)juegos\/pulso\/index\.html/);
  await expect.poll(() => guest.evaluate((el) => !!(el as HTMLIFrameElement).contentDocument?.getElementById('scene')), { timeout: 30_000 }).toBe(true);

  // Mientras se juega no se puede quitar.
  const errors: string[] = [];
  await page.exposeFunction('__storeErr', (e: string) => errors.push(e));
  await page.evaluate(() => {
    const sock = (window as unknown as { __rasterSocket: () => { on(ev: string, fn: (p: { state: string; error?: string }) => void): void } }).__rasterSocket();
    sock.on('store:progress', (p) => p.state === 'error' && (window as unknown as { __storeErr: (e: string) => void }).__storeErr(p.error ?? ''));
  });
  await screenEmit(page, 'store:remove', 'pulso');
  await expect.poll(() => errors).toEqual([expect.stringContaining('Se está jugando')]);
  expect(await pulsoInstalled(page)).toBe(true);
});

test('modos (D-019): inicio, catálogo, teclado, mando, mouse y juego invitado', async ({ browser }) => {
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  // Mando falso: la API de gamepad no se puede conectar desde Playwright.
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    const w = window as unknown as { __pad: { on: boolean; set(i: number, v: boolean): void } };
    w.__pad = { on: false, set: (i, v) => void (buttons[i]!.pressed = v) };
    navigator.getGamepads = () => [w.__pad.on ? (pad as unknown as Gamepad) : null, null, null, null];
  });
  const tap = async (button: number) => {
    for (const v of [true, false]) {
      await page.evaluate(([i, on]) => (window as unknown as { __pad: { set(i: number, v: boolean): void } }).__pad.set(i as number, on as boolean), [button, v]);
      // Los mandos se leen una vez por cuadro: con el equipo ocupado, 120 ms pueden no alcanzar.
      await page.evaluate(() => new Promise<void>((ok) => { let n = 3; const f = () => void (n-- ? requestAnimationFrame(f) : ok()); f(); }));
      await page.waitForTimeout(120);
    }
  };

  // Sin ?modo: arranca en el inicio, no en la sala del bar.
  await page.goto(SCREEN);
  await expect(page.getByTestId('home')).toBeVisible();
  await expect(page.getByTestId('room-code')).toBeHidden();

  await ensurePulso(page);

  // Teclado: Enter sobre "Jugar" abre el catálogo.
  await page.keyboard.press('Enter');
  const games = page.getByTestId('console-games');
  await expect(page.getByTestId('console')).toBeVisible();
  await expect(games.locator('li').first()).toContainText('DAKART');
  await expect(games).toContainText('PULSO');

  // Moverse por el menú con el teclado no vuelve a nadie jugador (antes quedaba un "Flechas" fantasma).
  const players = page.getByTestId('console-players');
  await page.keyboard.press('ArrowRight');
  await expect(games.locator('li.is-sel')).not.toContainText('SLATER.IO');
  await expect(players).toContainText('Nadie todavía');

  // Se conecta un mando: navega el catálogo, pero tampoco entra solo.
  await page.evaluate(() => {
    (window as unknown as { __pad: { on: boolean } }).__pad.on = true;
    window.dispatchEvent(new Event('gamepadconnected')); // lo que hace el navegador al apretar un botón
  });
  // Cruz derecha hasta Estela: PULSO, si está bajado, va antes.
  await seek(games.locator('li.is-sel'), 'estela', () => tap(15));
  await expect(games.locator('li.is-sel')).toContainText('SLATER.IO');
  await expect(players).not.toContainText('Xbox');

  // A: "¿Quién juega?". El mando que eligió ya entró; el teclado entra con Enter y sale con Retroceso.
  await tap(0);
  const lineup = page.getByTestId('lineup');
  await expect(lineup).toBeVisible();
  await expect(page.getByTestId('lineup-pad-0')).toHaveClass(/is-in/);
  await expect(page.getByTestId('lineup-kb-0')).not.toHaveClass(/is-in/);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('lineup-kb-0')).toHaveClass(/is-in/);
  await expect(players).toContainText('Flechas');
  await page.keyboard.press('Backspace');
  await expect(page.getByTestId('lineup-kb-0')).not.toHaveClass(/is-in/);
  await expect(players).not.toContainText('Flechas');
  // B saca al mando; otra vez B (ya afuera) vuelve al catálogo.
  await tap(1);
  await expect(page.getByTestId('lineup-pad-0')).not.toHaveClass(/is-in/);
  await expect(page.getByTestId('lineup-start')).toBeDisabled();
  await tap(1);
  await expect(lineup).toBeHidden();
  await expect(page.getByTestId('console')).toBeVisible();
  // A, y A otra vez (ya adentro): a jugar.
  await tap(0);
  await expect(page.getByTestId('lineup-pad-0')).toHaveClass(/is-in/);
  await expect(players).toContainText('Xbox 1');
  await tap(0);
  await expect(lineup).toBeHidden();
  await expect(page.locator('#layout')).toHaveClass(/is-game/);
  await expect(page.getByTestId('console')).toBeHidden();
  await tap(8); // Select: volver al catálogo
  await expect(page.getByTestId('console')).toBeVisible();

  // Mouse: clic en PULSO abre el juego invitado; mantener Esc vuelve al catálogo.
  await games.locator('li', { hasText: 'PULSO' }).click();
  await expect(page.locator('#guest')).toBeVisible();
  await page.waitForTimeout(800);
  await page.keyboard.down('Escape');
  // Como lo haría una persona: se mantiene hasta que sale (PULSO puede estar cargando todavía).
  await expect(page.locator('#guest')).toBeHidden();
  await page.keyboard.up('Escape');
  await expect(page.getByTestId('console')).toBeVisible();

  // Atrás de Android (window.__rasterBack): juego → catálogo → inicio → la app decide.
  const back = () => page.evaluate(() => (window as unknown as { __rasterBack: () => boolean }).__rasterBack());
  // En Chrome, Esc con algo cargando corta las conexiones (en la app no): esperar la reconexión.
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
  await games.locator('li', { hasText: 'PULSO' }).click();
  await expect(page.locator('#guest')).toBeVisible();
  await expect(page.locator('#guest')).toHaveClass(/is-full/); // pantalla completa real, fuera del escenario
  // "Catálogo" es una pestaña angosta en el borde, a media altura: no tapa el menú del juego.
  const pulso = page.frameLocator('#guest');
  await expect(pulso.locator('#portada')).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1000); // el juego ya escucha
  await page.keyboard.press('Enter'); // salta la intro
  await page.keyboard.press('Enter');
  await expect(pulso.locator('#portada')).toHaveAttribute('data-st', /o|abierta/, { timeout: 15_000 });
  await page.mouse.move(700, 300);
  await page.mouse.move(720, 320);
  await expect(page.locator('#guest-back')).toBeVisible();
  const tab = (await page.locator('#guest-back').boundingBox())!;
  expect(tab.width).toBeLessThan(48);
  const profile = (await pulso.locator('#profile').boundingBox())!;
  expect(profile.y + profile.height).toBeLessThan(tab.y);
  await page.screenshot({ path: '.tmp/pulso-en-raster.png' });
  expect(await back()).toBe(true);
  await expect(page.getByTestId('console')).toBeVisible();
  expect(await back()).toBe(true);
  await expect(page.getByTestId('home')).toBeVisible();
  expect(await back()).toBe(false);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('console')).toBeVisible();

  // B en el catálogo: de vuelta al inicio. Y de ahí, "Modo Fiesta" (local) con el mouse.
  await tap(1);
  await expect(page.getByTestId('home')).toBeVisible();
  await page.getByTestId('home-fiesta').click();
  await expect(page.getByTestId('fiesta-online')).toBeVisible(); // elegir local u online
  await page.getByTestId('fiesta-local').click();
  await expect(page.getByTestId('room-code')).toBeVisible();
  await expect(page.getByTestId('home')).toBeHidden();
});

test('paridad: RISCO pide la pausa de RASTER, se detiene, muestra sus controles y el sonido se cambia', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect(page.getByTestId('console')).toBeVisible();
  await page.getByTestId('console-games').locator('li', { hasText: 'RISCO' }).click();
  await expect(page.locator('#guest')).toBeVisible();
  const frame = page.frameLocator('#guest');
  await expect(frame.getByRole('heading', { name: 'RISCO' })).toBeVisible({ timeout: 15_000 });
  const risco = () => page.locator('#guest').evaluate((el) => {
    // Recién cargado, el juego puede no haber publicado su estado todavía.
    const r = (el as HTMLIFrameElement).contentWindow!.__risco as { mode: string; paused: boolean } | undefined;
    return { mode: r?.mode ?? '', paused: r?.paused ?? false };
  });
  // El juego lee el teclado en cada paso: la tecla tiene que quedar apretada al menos un paso. En un
  // PC lento (sin tarjeta de video) un toque puede perderse mientras carga: se reintenta.
  for (let i = 0; i < 3 && (await risco()).mode !== 'play'; i++) {
    await frame.locator('body').press('Space', { delay: 150 });
    await page.waitForTimeout(400);
  }
  await expect.poll(async () => (await risco()).mode).toBe('play');

  // P dentro del juego abre la pausa de RISCO; desde ella se llega a la de RASTER, que muestra cómo se juega (D-172).
  const askMenu = async () => {
    await expect(frame.locator('#paused')).toBeVisible();
    await frame.getByRole('menuitem', { name: 'Configuración RASTER' }).click();
    await expect(page.getByTestId('pause')).toBeVisible();
  };
  await frame.locator('body').press('KeyP');
  await askMenu();
  await expect.poll(async () => (await risco()).paused).toBe(true);
  await expect(page.getByTestId('pause-controls')).toContainText('dash');
  await expect(page.getByTestId('pause-otra')).toBeVisible();

  // Sonido: la opción cambia en el sitio, sin cerrar el menú.
  await page.getByTestId('pause-ajustes').click();
  const label = page.getByTestId('pause-sonido').locator('b');
  const before = await label.innerText();
  await label.click();
  await expect(label).not.toHaveText(before);
  await label.click();
  await expect(label).toHaveText(before);

  // Volver de los ajustes a la pausa, y de ahí a la del juego: la partida sigue desde la suya.
  await page.getByTestId('pause-atras').click();
  await expect(page.getByTestId('pause-ajustes')).toHaveClass(/is-sel/);
  await page.getByTestId('pause-seguir').click();
  await expect(page.getByTestId('pause')).toBeHidden();
  await expect(frame.locator('#paused')).toBeVisible();

  // Ajustar proyección: el juego queda quieto y escondido mientras se calibra; al salir vuelve el menú.
  await askMenu();
  await page.getByTestId('pause-ajustes').click();
  await page.getByTestId('pause-proyeccion').click();
  const overlay = page.locator('.calib-overlay');
  await expect(overlay).toBeVisible();
  await expect(page.locator('#guest')).toHaveCSS('visibility', 'hidden');
  expect((await risco()).paused).toBe(true);
  // Un solo Escape (salir sin guardar): el cierre pasa por el servidor; uno más cerraría el menú que vuelve.
  await page.keyboard.press('Escape');
  await expect(overlay).toBeHidden();
  await expect(page.getByTestId('pause')).toBeVisible();
  await expect(page.locator('#guest')).toHaveCSS('visibility', 'visible');
  expect((await risco()).paused).toBe(true);
  await page.getByTestId('pause-seguir').click();
  await frame.getByRole('menuitem', { name: 'Seguir' }).click();
  await expect.poll(async () => (await risco()).paused).toBe(false);

  // Volver a empezar: cualquier invitado se carga de nuevo (RISCO vuelve a su portada).
  await frame.locator('body').press('KeyP');
  await askMenu();
  await page.getByTestId('pause-otra').click();
  await expect(page.getByTestId('pause')).toBeHidden();
  await expect(frame.getByRole('heading', { name: 'RISCO' })).toBeVisible({ timeout: 15_000 });
  await expect.poll(async () => (await risco()).mode).toBe('title');
});

test('modo liviano con ?liviano: sin adornos y el campo a menor resolución', async ({ browser }) => {
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=fiesta&liviano`);
  await expect(page.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/, { timeout: 25_000 });
  await expect(page.locator('body')).toHaveClass(/\blite\b/);
  await expect(page.locator('.fx-bg')).toBeHidden();
  const full = await ctx.newPage();
  await full.goto(`${SCREEN}/?modo=fiesta`);
  await expect(full.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/, { timeout: 25_000 });
  await expect(full.locator('body')).not.toHaveClass(/\blite\b/);
  // El lienzo del campo: menos pixeles que el completo, para la misma pantalla.
  // El campo de los juegos se dibuja a menor resolución que el completo, para la misma pantalla.
  const res = (p: Page) => p.evaluate(() => (window as unknown as { __lite: { res(): number } }).__lite.res());
  expect(await res(page)).toBeLessThan(await res(full));
});

test('comunidad (D-102, D-103): Paredes y Preguntas se leen en la pared y el moderador las aprueba ahí', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('raster.sesion', JSON.stringify({ accessToken: 'A', refreshToken: 'R', expiresAt: 4_000_000_000, userId: 'u1', email: 'bar@prueba.co' }));
  });
  const UID = '11111111-2222-4333-8444-555555555555';
  const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const wall = { id: '0f0e0d0c-0b0a-4908-8706-050403020100', kind: 'pared', author: 'Bar La Esquina', title: 'Así quedó STICKBRAWL en la barra', body: 'Proyector de 3000 lúmenes sobre ladrillo.', photos: [`${UID}/paredes/a.jpg`], game: 'STICKBRAWL', comments: 2, published_at: '2026-12-18T22:00:00Z' };
  const question = { id: '0f0e0d0c-0b0a-4908-8706-050403020101', kind: 'pregunta', author: 'Juli', title: '¿Cómo calzo el proyector con una columna?', body: 'Tengo una columna en medio.', photos: [], game: '', comments: 0, published_at: '2026-12-19T10:00:00Z' };
  const pending = { ...wall, id: '0f0e0d0c-0b0a-4908-8706-050403020102', title: 'Mi barra con TANKS TANKS', comments: 0, published_at: null };
  let reviewed: { url: string; body: Record<string, unknown> } | null = null;
  await ctx.route('**/rest/v1/profiles**', (r) => r.fulfill({ json: r.request().url().includes('moderador') ? [{ moderador: true }] : [] }));
  await ctx.route('**/rest/v1/community_items**', (r) => r.fulfill({ json: [] }));
  await ctx.route('**/rest/v1/community_posts**', (r) => {
    const req = r.request(), url = req.url();
    if (req.method() === 'PATCH') {
      reviewed = { url, body: req.postDataJSON() };
      return r.fulfill({ status: 204, body: '' });
    }
    if (url.includes('status=eq.revision')) return r.fulfill({ json: reviewed ? [] : [pending] });
    return r.fulfill({ json: url.includes('kind=eq.pared') ? [wall] : [question] });
  });
  await ctx.route('**/storage/v1/object/**', (r) => {
    const req = r.request(), url = req.url();
    if (url.includes('?token=')) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG1 });
    if (url.includes('/object/sign/')) {
      const paths = (req.postDataJSON() as { paths: string[] }).paths;
      return r.fulfill({ json: paths.map((p) => ({ path: p, signedURL: `/object/sign/comunidad/${p}?token=t`, error: null })) });
    }
    return r.fulfill({ status: 404, json: {} });
  });
  const page = await ctx.newPage();
  try {
    await page.goto(`${SCREEN}/`);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready), { timeout: 20_000 }).toBe(true);
    await page.getByTestId('home-comunidad').click();
    await page.getByTestId('community-tab-paredes').click();
    const post = page.getByTestId('community-post');
    await expect(post).toHaveCount(1);
    await expect(post).toContainText('Así quedó STICKBRAWL en la barra');
    await expect(post).toContainText('2 comentarios');
    await expect(post.locator('img')).toBeVisible();
    // Con dominio configurado sale un QR; sin él, lo dice en texto. Los dos dicen qué publicar.
    await expect(page.getByTestId(/^community-post-(hint|qr)$/)).toContainText('foto de tu pared');
    // Se abre, se lee y Esc vuelve a la lista con el foco en la misma entrada.
    await post.click();
    const detail = page.getByTestId('community-post-detail');
    await expect(detail).toContainText('3000 lúmenes');
    await expect(detail.locator('img')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(detail).toBeHidden();
    await expect(post).toBeFocused();
    // Preguntas.
    await page.getByTestId('community-tab-preguntas').click();
    await expect(page.getByTestId('community-post')).toContainText('columna');
    await expect(page.getByTestId(/^community-post-(hint|qr)$/)).toContainText('una pregunta');
    // Moderación (D-103): la pared por revisar se lee entera y se aprueba desde la pared.
    await page.getByTestId('community-tab-revisar').click();
    const row = page.getByTestId('community-pending-post');
    await expect(row).toContainText('Mi barra con TANKS TANKS');
    await expect(row).toContainText('Pared, 1 foto');
    await expect(row.locator('img')).toBeVisible();
    await row.getByRole('button', { name: 'Aprobar', exact: true }).click();
    await expect.poll(() => reviewed?.body.status).toBe('publicado');
    expect(reviewed!.url).toContain(`id=eq.${pending.id}`);
    await expect(page.getByText('Nada por revisar.')).toBeVisible();
  } finally {
    await ctx.close();
  }
});

test('comunidad: el detalle muestra la creación de verdad y se ve en grande (sin contar bajada)', async ({ browser }) => {
  const ctx = await newCtx(browser, { viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('raster.sesion', JSON.stringify({ accessToken: 'A', refreshToken: 'R', expiresAt: 4_000_000_000, userId: 'u1', email: 'bar@prueba.co' }));
  });
  const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const pack = Buffer.from(encodePack({ kind: 'arte', name: 'Ramo', author: 'Ana', created: '2026-12-21T00:00:00Z', data: {}, files: [PNG1] }));
  const item = { id: 'c9', owner: 'u2', title: 'Ramo', description: '', author: 'Ana', media: 'imagen', license: 'cc-by', file_path: 'u2/c9.raster', preview_path: 'u2/c9.jpg', bytes: pack.length, status: 'publicado', review_note: '', downloads: 1, created_at: '2026-12-21T00:00:00Z' };
  let counted = 0;
  await ctx.route('**/rest/v1/profiles**', (r) => r.fulfill({ json: r.request().url().includes('moderador') ? [{ moderador: false }] : [{ plan: 'pro', account_type: 'lugar' }] }));
  await ctx.route('**/rest/v1/rpc/comunidad_bajada', (r) => {
    counted++;
    return r.fulfill({ status: 204, body: '' });
  });
  await ctx.route('**/rest/v1/community_posts**', (r) => r.fulfill({ json: [] }));
  await ctx.route('**/rest/v1/community_items**', (r) => r.fulfill({ json: [item] }));
  await ctx.route('**/storage/v1/object/**', (r) => {
    const req = r.request(), url = req.url();
    if (url.includes('?token=')) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG1 });
    if (url.includes('/object/sign/')) {
      const paths = (req.postDataJSON() as { paths: string[] }).paths;
      return r.fulfill({ json: paths.map((p) => ({ path: p, signedURL: `/object/sign/comunidad/${p}?token=t`, error: null })) });
    }
    if (url.includes('/object/authenticated/comunidad/u2/c9.raster')) return r.fulfill({ status: 200, contentType: 'application/x-raster', body: pack });
    return r.fulfill({ status: 404, json: {} });
  });
  const page = await ctx.newPage();
  try {
    await page.goto(`${SCREEN}/`);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready), { timeout: 20_000 }).toBe(true);
    await page.getByTestId('home-comunidad').click();
    await page.getByTestId('community-card').click();
    await expect(page.getByTestId('community-detail-full')).toBeVisible();
    await page.getByTestId('community-view-full').click();
    const viewer = page.getByTestId('community-viewer');
    await expect(viewer).toBeVisible();
    const box = await viewer.boundingBox();
    expect(box?.width).toBe(1366);
    expect(box?.height).toBe(768);
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(page.getByTestId('community-detail')).toBeVisible();
    expect(counted).toBe(0);
  } finally {
    await ctx.close();
  }
});

test('comunidad (D-063): explorar, traer, publicar, revisar y archivos .raster', async ({ browser }) => {
  test.setTimeout(90_000);
  const NAME = 'Prueba e2e comunidad';
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  // Sesión abierta y una Supabase de mentira (nada sale a internet): Pro y moderador.
  await ctx.addInitScript(() => {
    localStorage.setItem('raster.sesion', JSON.stringify({ accessToken: 'A', refreshToken: 'R', expiresAt: 4_000_000_000, userId: 'u1', email: 'bar@prueba.co' }));
  });
  const pack = Buffer.from(encodePack({ kind: 'arte', name: NAME, author: 'Bar Dos', created: '2026-12-14T00:00:00Z', data: { name: NAME, texto: 'HOY 2X1', effect: 'pulso', color: 'azul', size: 55, intensity: 60, fondo: 'negro', cuenta: null }, files: [] }));
  const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const shared = { id: 'c1', owner: 'u2', title: NAME, description: 'Para noches de promo', author: 'Bar Dos', media: 'cartel', license: 'cc-by', file_path: 'u2/c1.raster', preview_path: 'u2/c1.jpg', bytes: pack.length, status: 'publicado', review_note: '', downloads: 4, created_at: '2026-12-14T00:00:00Z' };
  const uploads: { path: string; type: string }[] = [];
  let inserted: Record<string, unknown> | null = null;
  let reviewed: Record<string, unknown> | null = null;
  await ctx.route('**/rest/v1/profiles**', (r) => r.fulfill({ json: r.request().url().includes('moderador') ? [{ moderador: true }] : [{ plan: 'pro', account_type: 'lugar' }] }));
  await ctx.route('**/rest/v1/rpc/comunidad_bajada', (r) => r.fulfill({ status: 204, body: '' }));
  await ctx.route('**/rest/v1/community_posts**', (r) => r.fulfill({ json: [] }));
  await ctx.route('**/rest/v1/community_items**', (r) => {
    const req = r.request(), url = req.url();
    if (req.method() === 'POST') {
      inserted = req.postDataJSON();
      return r.fulfill({ status: 201, body: '' });
    }
    if (req.method() === 'PATCH') {
      reviewed = req.postDataJSON();
      return r.fulfill({ status: 204, body: '' });
    }
    if (url.includes('status=eq.revision')) return r.fulfill({ json: inserted ? [{ ...inserted, id: 'c2', status: 'revision', review_note: '', downloads: 0, created_at: '2026-12-14T01:00:00Z' }] : [] });
    if (url.includes('owner=eq.u1')) return r.fulfill({ json: inserted ? [{ ...inserted, id: 'c2', status: 'revision', review_note: '', downloads: 0, created_at: '2026-12-14T01:00:00Z' }] : [] });
    return r.fulfill({ json: [shared] });
  });
  await ctx.route('**/storage/v1/object/**', (r) => {
    const req = r.request(), url = req.url();
    if (url.includes('?token=')) return r.fulfill({ status: 200, contentType: 'image/png', body: PNG1 });
    if (url.includes('/object/sign/')) {
      const paths = (req.postDataJSON() as { paths: string[] }).paths;
      return r.fulfill({ json: paths.map((p) => ({ path: p, signedURL: `/object/sign/comunidad/${p}?token=t`, error: null })) });
    }
    if (url.includes('/object/authenticated/comunidad/u2/c1.raster')) return r.fulfill({ status: 200, contentType: 'application/x-raster', body: pack });
    if (req.method() === 'POST') {
      uploads.push({ path: url.split('/object/comunidad/')[1]!, type: req.headers()['content-type'] ?? '' });
      return r.fulfill({ json: { Key: 'x' } });
    }
    return r.fulfill({ status: 404, json: {} });
  });
  const page = await ctx.newPage();
  try {
    await page.goto(`${SCREEN}/`);
    await expect(page.getByTestId('home')).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready), { timeout: 20_000 }).toBe(true);
    await page.getByTestId('home-comunidad').click();
    const cm = page.getByTestId('community');
    await expect(cm).toBeVisible();
    // Explorar: la tarjeta con su vista previa y sus datos.
    const card = page.getByTestId('community-card');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(NAME);
    await expect(card).toContainText('Cartel');
    await expect(card).toContainText('4 bajadas');
    await expect(card.locator('img')).toBeVisible();
    // Traer: baja el .raster y queda en el Estudio de este equipo.
    await card.click();
    await expect(page.getByTestId('community-detail')).toContainText('Libre, citando al autor');
    await page.getByRole('button', { name: 'Traer a mi RASTER' }).click();
    await expect(page.getByTestId('community-note')).toContainText('ya está en el Estudio');
    // Publicar: el arte traído aparece, con vista previa de muro LED, y se publica en revisión.
    await page.getByTestId('community-publish').click();
    const arts = page.getByTestId('community-arts');
    await arts.getByRole('button', { name: new RegExp(NAME) }).click();
    await expect(page.getByTestId('community-preview').locator('img')).toBeVisible({ timeout: 15_000 });
    const form = page.getByTestId('community-form');
    await form.getByLabel('Firma').fill('Bar Uno');
    await form.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByTestId('community-note')).toContainText('Marca que es tuyo');
    await form.getByText('Es mío, o tengo permiso para compartirlo').click();
    await form.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByTestId('community-note')).toContainText('quedó en revisión', { timeout: 15_000 });
    expect(uploads.map((u) => u.type)).toEqual(['application/x-raster', 'image/jpeg']);
    expect(uploads.every((u) => u.path.startsWith('u1/'))).toBe(true);
    expect(inserted).toMatchObject({ owner: 'u1', kind: 'arte', title: NAME, author: 'Bar Uno', media: 'cartel', license: 'cc-by' });
    // Lo mío: en revisión.
    await expect(page.getByTestId('community-mine')).toContainText('En revisión');
    // Por revisar (es moderador): aprobar.
    await page.getByTestId('community-tab-revisar').click();
    await page.getByTestId('community-pending').getByRole('button', { name: 'Aprobar', exact: true }).click();
    await expect(page.getByTestId('community-note')).toContainText('ya está en la comunidad');
    expect(reviewed).toMatchObject({ status: 'publicado' });
    // Archivo: el lugar se guarda como .raster de verdad.
    await page.getByTestId('community-tab-archivo').click();
    const href = await page.getByTestId('community-save-venue').getAttribute('href');
    const venue = decodePack(new Uint8Array(await (await page.request.get(href!)).body()));
    expect(venue).toMatchObject({ kind: 'lugar' });
    // Esc cierra.
    await page.keyboard.press('Escape');
    await expect(cm).toBeHidden();
  } finally {
    await removeStudioArts(NAME);
    await ctx.close();
  }
});

test('lugar en la nube (D-060): con Pro se guarda el lugar y se vuelve a traer', async ({ browser }) => {
  test.setTimeout(60_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  // Una sesión ya abierta y una base de mentira (nada sale a internet): Pro, y la tabla de lugares.
  await ctx.addInitScript(() => {
    localStorage.setItem('raster.sesion', JSON.stringify({ accessToken: 'A', refreshToken: 'R', expiresAt: 4_000_000_000, userId: 'u1', email: 'bar@prueba.co' }));
  });
  let saved: { owner: string; name: string; data: unknown } | null = null;
  await ctx.route('**/rest/v1/profiles**', (r) => r.fulfill({ json: [{ plan: 'pro', account_type: 'lugar' }] }));
  await ctx.route('**/rest/v1/match_results**', (r) =>
    r.fulfill({ json: [{ venue: 'principal', game: 'estela', played_at: '2026-12-14T03:00:00Z', players: [{ name: 'Mesa 3', points: 21, roundWins: 3, won: true }, { name: 'Mesa 1', points: 8, roundWins: 0, won: false }] }] }),
  );
  await ctx.route('**/rest/v1/venues**', async (r) => {
    const req = r.request();
    if (req.method() === 'POST') {
      saved = req.postDataJSON();
      return r.fulfill({ status: 201, body: '' });
    }
    if (req.url().includes('select=name')) return r.fulfill({ json: saved ? [{ name: saved.name, updated_at: '2026-12-14T03:00:00Z' }] : [] });
    return r.fulfill({ json: saved ? [{ data: saved.data }] : [] });
  });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/`);
  await expect(page.getByTestId('home')).toBeVisible();
  await page.waitForTimeout(800); // que conecte con el servidor
  await page.getByTestId('home-cuenta').click();
  const cloud = page.getByTestId('account-cloud');
  await expect(cloud).toBeVisible({ timeout: 10_000 });
  const note = page.getByTestId('account-cloud-note');
  // Guardar: sube el lugar entero de este equipo (con su nombre y sus montajes).
  await cloud.getByRole('button', { name: 'Guardar este lugar' }).click();
  await expect(note).toContainText('Guardado en la nube');
  expect(saved).not.toBeNull();
  expect(saved!.owner).toBe('u1');
  expect(Array.isArray((saved!.data as { montajes?: unknown }).montajes)).toBe(true);
  // Traer: la lista, confirmar y queda en este equipo (lo mismo que había: no cambia nada real).
  await cloud.getByRole('button', { name: 'Traer de la nube' }).click();
  const item = page.getByTestId('account-venues').locator('li');
  await expect(item).toHaveCount(1);
  await item.getByRole('button', { name: 'Traer' }).click();
  await expect(item.getByRole('button')).toHaveText('¿Reemplazar lo de este equipo?');
  await item.getByRole('button').click();
  await expect(note).toContainText('quedó en este equipo');
  // Récords en la nube (D-061): los mejores puntajes, de mayor a menor.
  await cloud.getByRole('button', { name: 'Ver récords' }).click();
  const best = page.getByTestId('account-best').locator('li');
  await expect(best).toHaveCount(2);
  await expect(best.first()).toContainText('Mesa 3 · SLATER.IO');
  await expect(best.first()).toContainText('21');
});

test('teclado en pantalla: con el mando se escribe en la cuenta (letras, mayúscula, borrar, siguiente)', async ({ browser }) => {
  test.setTimeout(60_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Controller (XBOX 360 For Windows)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    const w = window as unknown as { __pad: { set(i: number, v: boolean): void } };
    w.__pad = { set: (i, v) => void ((buttons[i]!.pressed = v), (buttons[i]!.value = v ? 1 : 0)) };
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
  });
  const tap = async (button: number) => {
    for (const v of [true, false]) {
      await page.evaluate(([i, on]) => (window as unknown as { __pad: { set(i: number, v: boolean): void } }).__pad.set(i as number, on as boolean), [button, v]);
      await page.waitForTimeout(120);
    }
  };
  await page.goto(`${SCREEN}/`);
  await expect(page.getByTestId('home')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
  // Abajo tres veces (Jugar, Con amigos, Fiesta, Cuenta), A: "Cuenta". El correo recibe el foco y, como se
  // viene usando el mando, sale el teclado.
  await tap(13);
  await tap(13);
  await tap(13);
  await expect(page.getByTestId('home-cuenta')).toHaveClass(/is-sel/);
  await tap(0);
  const osk = page.getByTestId('osk');
  await expect(osk).toBeVisible();
  const preview = page.getByTestId('osk-preview');
  await tap(0); // A: "q" (arranca en la fila de las letras)
  await tap(3); // Y: mayúscula para una letra
  await tap(15); // derecha: "w"
  await tap(0); // A: "W"
  await expect(preview).toHaveText('qW');
  await tap(1); // B: borra
  await tap(14); // izquierda: vuelve a la "q"
  await tap(0);
  await expect(preview).toHaveText('qq');
  const email = page.locator('input[name="email"]');
  await expect(email).toHaveValue('qq');
  // Start: "Siguiente" pasa a la contraseña, que se ve con puntos.
  await tap(9);
  await expect(page.locator('input[name="password"]')).toBeFocused();
  await tap(0);
  await expect(preview).toHaveText('•');
  // Select cierra el teclado.
  await tap(8);
  await expect(osk).toBeHidden();
});

test('teclado en pantalla en PULSO: se escribe en su buscador y B borra sin cerrarle el panel', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Controller (XBOX 360 For Windows)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    const w = window as unknown as { __pad: { set(i: number, v: boolean): void } };
    w.__pad = { set: (i, v) => void ((buttons[i]!.pressed = v), (buttons[i]!.value = v ? 1 : 0)) };
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
  });
  const tap = async (button: number) => {
    for (const v of [true, false]) {
      await page.evaluate(([i, on]) => (window as unknown as { __pad: { set(i: number, v: boolean): void } }).__pad.set(i as number, on as boolean), [button, v]);
      // Dos cuadros de verdad: con PULSO cargado y sin gráfica, un cuadro puede pasar de 120 ms.
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    }
  };
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect(page.getByTestId('console')).toBeVisible();
  await ensurePulso(page);
  await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
  await page.getByTestId('console-games').locator('li', { hasText: 'PULSO' }).click();
  await expect(page.locator('#guest')).toBeVisible();
  const frame = page.frameLocator('#guest');
  // "Tu canción" (lo último de la lista) abre el panel con el buscador.
  // Antes está la portada (D-113): la primera tecla corta la espera o la intro y deja el logo; la otra abre las opciones.
  await page.waitForTimeout(400);
  await frame.locator('body').press('Enter');
  await expect(async () => {
    if (!(await frame.locator('[data-go=play]').isVisible())) await frame.locator('body').press('Enter');
    await expect(frame.locator('[data-go=play]')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await frame.locator('[data-go=play]').click();
  await frame.locator('#list li').last().click();
  await expect(frame.locator('#import')).toHaveClass(/\bon\b/);
  // Se viene usando el mando: al enfocar el buscador sale el teclado de RASTER.
  await tap(15);
  await frame.locator('#ytQ').focus(); // con un clic no: quien usa el mouse no quiere el teclado del mando
  const osk = page.getByTestId('osk');
  await expect(osk).toBeVisible();
  await tap(0); // A: una letra
  await tap(0);
  await expect.poll(() => frame.locator('#ytQ').inputValue()).toHaveLength(2);
  await tap(1); // B: borra una, y PULSO no se entera (su panel sigue abierto)
  await expect.poll(() => frame.locator('#ytQ').inputValue()).toHaveLength(1);
  await expect(frame.locator('#import')).toHaveClass(/\bon\b/);
  await tap(8); // Select: cierra el teclado
  await expect(osk).toBeHidden();
  await expect(frame.locator('#import')).toHaveClass(/\bon\b/);
});

test('pausa con Start (Estela) y mando completo en PULSO (gatillos con raster-pad)', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Controller (XBOX 360 For Windows)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    const w = window as unknown as { __pad: { set(i: number, v: boolean): void } };
    w.__pad = { set: (i, v) => void ((buttons[i]!.pressed = v), (buttons[i]!.value = v ? 1 : 0)) };
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
  });
  const tap = async (button: number) => {
    for (const v of [true, false]) {
      await page.evaluate(([i, on]) => (window as unknown as { __pad: { set(i: number, v: boolean): void } }).__pad.set(i as number, on as boolean), [button, v]);
      await page.waitForTimeout(120);
    }
  };
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect(page.getByTestId('console')).toBeVisible();
  await ensurePulso(page);
  await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
  const paused = () => page.evaluate(() => (window as unknown as { __raster: { estela: { paused: boolean } | null } }).__raster.estela?.paused ?? null);

  // Hasta Estela y A ("¿Quién juega?" con el mando adentro; A otra vez empieza). Start: pausa y se detiene.
  const picked = page.locator('.game-card.is-sel');
  for (let k = 0; k < 8 && (await picked.getAttribute('data-id')) !== 'estela'; k++) await tap(15);
  await tap(0);
  await expect(page.getByTestId('lineup-pad-0')).toHaveClass(/is-in/);
  await tap(0);
  await expect(page.locator('#layout')).toHaveClass(/is-game/);
  await expect.poll(paused, { timeout: 10_000 }).toBe(false);
  await tap(9);
  await expect(page.getByTestId('pause')).toBeVisible();
  await expect.poll(paused).toBe(true);
  await expect(page.getByTestId('pause-seguir')).toHaveClass(/is-sel/);
  // Abajo mueve; B sigue jugando.
  await tap(13);
  await expect(page.getByTestId('pause-otra')).toHaveClass(/is-sel/);
  await tap(1);
  await expect(page.getByTestId('pause')).toBeHidden();
  await expect.poll(paused).toBe(false);
  // Teclado: P abre la pausa; "Catálogo de juegos" con el mouse vuelve al catálogo.
  await page.keyboard.press('KeyP');
  await expect(page.getByTestId('pause')).toBeVisible();
  // Modo liviano (equipos lentos): se prende y se apaga desde la pausa, y queda guardado en el equipo.
  await page.getByTestId('pause-ajustes').click();
  const liviano = page.getByTestId('pause-liviano');
  await expect(liviano).toContainText('Modo liviano: apagado');
  await liviano.click();
  await expect(liviano).toContainText('Modo liviano: prendido');
  await expect(page.locator('body')).toHaveClass(/\blite\b/);
  expect(await page.evaluate(() => localStorage.getItem('raster-liviano'))).toBe('si');
  await liviano.click();
  await expect(page.locator('body')).not.toHaveClass(/\blite\b/);
  await page.keyboard.press('Escape'); // de los ajustes a la pausa, no al juego
  await page.getByTestId('pause-catalogo').click();
  await expect(page.getByTestId('console')).toBeVisible();
  await expect(page.getByTestId('pause')).toBeHidden();

  // PULSO lee el mando por su cuenta: le llegan los botones tal cual (RT, LB, Start).
  await page.getByTestId('console-games').locator('li', { hasText: 'PULSO' }).click();
  await expect(page.locator('#guest')).toBeVisible();
  const frame = page.frameLocator('#guest');
  await frame.locator('body').waitFor();
  const guest = page.frames().find((f) => f.url().includes('/juegos/pulso/'))!;
  await guest.evaluate(() => {
    const w = window as unknown as { __got: string[] };
    w.__got = [];
    addEventListener('raster-pad', (e) => w.__got.push(`${(e as CustomEvent).detail.button}:${(e as CustomEvent).detail.pressed}`));
  });
  // Un respiro para que el juego termine de arrancar: el primer botón a veces se perdía con el PC cargado.
  await page.waitForTimeout(400);
  await tap(7); // RT
  await tap(4); // LB
  await tap(9); // Start: la pausa de PULSO, no la de RASTER
  await expect.poll(() => guest.evaluate(() => (window as unknown as { __got: string[] }).__got)).toEqual(['rt:true', 'rt:false', 'lb:true', 'lb:false', 'start:true', 'start:false']);
  await expect(page.getByTestId('pause')).toBeHidden();
  // Select sigue siendo de RASTER: vuelve al catálogo.
  await tap(8);
  await expect(page.getByTestId('console')).toBeVisible();
});

test('modo solitario: una persona con el teclado juega Estela contra dos bots', async ({ browser }) => {
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect(page.getByTestId('console')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
  await seek(page.locator('.game-card.is-sel'), 'estela', () => page.keyboard.press('ArrowRight'));
  // Enter sin elegir mando: las flechas entran en "¿Quién juega?", y Enter otra vez empieza
  // (la partida espera a que el servidor tenga al jugador recién entrado).
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('lineup-kb-0')).toHaveClass(/is-in/);
  await page.keyboard.press('Enter');
  const lines = () => page.evaluate(() => (window as unknown as { __raster: { estela: { scores: { id: string }[] } | null } }).__raster.estela?.scores.map((s) => s.id) ?? []);
  await expect.poll(lines, { timeout: 8000 }).toHaveLength(3);
  const ids = await lines();
  expect(ids.filter((id) => id.startsWith('bot-'))).toHaveLength(2);
  // Los bots juegan solos: al rato hay rondas y puntos sin que nadie más toque nada.
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __raster: { estela: { round: number; scores: { score: number }[] } | null } }).__raster.estela), { timeout: 30_000 })
    .toMatchObject({ round: expect.any(Number) });
  await expect
    .poll(async () => (await page.evaluate(() => (window as unknown as { __raster: { estela: { scores: { score: number }[] } } }).__raster.estela.scores.reduce((a, s) => a + s.score, 0))), { timeout: 30_000 })
    .toBeGreaterThan(0);
  await ctx.close();
});

test('Estela con objetos reales (D-023): un muro trazado en la pared es obstáculo en el campo', async ({ browser }) => {
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect(page.getByTestId('console')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
  type Sock = { __rasterSocket: () => { emit(ev: string, v: unknown): void } };
  const layout = (objects: unknown[]) =>
    page.evaluate((o) => (window as unknown as Sock).__rasterSocket().emit('calibration:layout', { corners: null, faces: [], masks: [], objects: o, mesh: null }), objects);
  const muro = { id: 'o1', name: 'Cuadro', role: 'muro', shape: 'rect', points: [{ x: 0.42, y: 0.45 }, { x: 0.58, y: 0.45 }, { x: 0.58, y: 0.6 }, { x: 0.42, y: 0.6 }] };
  const rebote = { id: 'o2', name: 'Resorte', role: 'rebote', shape: 'rect', points: [{ x: 0.1, y: 0.8 }, { x: 0.2, y: 0.8 }, { x: 0.2, y: 0.85 }, { x: 0.1, y: 0.85 }] };
  const deco = { id: 'o3', name: 'Planta', role: 'decorativo', shape: 'rect', points: [{ x: 0.8, y: 0.2 }, { x: 0.9, y: 0.2 }, { x: 0.9, y: 0.3 }, { x: 0.8, y: 0.3 }] };
  await layout([muro, rebote, deco]);
  try {
    await seek(page.locator('.game-card.is-sel'), 'estela', () => page.keyboard.press('ArrowRight'));
    await page.keyboard.press('Enter'); // Estela: las flechas entran
    await page.keyboard.press('Enter'); // y empieza, contra bots
    type Obs = { role: string; points: { x: number; y: number }[] }[];
    const obstacles = () => page.evaluate(() => (window as unknown as { __raster: { obstacles: Obs } }).__raster.obstacles);
    await expect.poll(async () => (await obstacles()).length, { timeout: 15_000 }).toBe(2);
    const list = await obstacles();
    expect(list.map((o) => o.role).sort()).toEqual(['rebote', 'solido']);
    // El cuadro cae cerca del centro del campo (1600×900), no fuera.
    const wall = list.find((o) => o.role === 'solido')!;
    const cx = wall.points.reduce((a, p) => a + p.x, 0) / 4;
    const cy = wall.points.reduce((a, p) => a + p.y, 0) / 4;
    expect(cx).toBeGreaterThan(650);
    expect(cx).toBeLessThan(950);
    expect(cy).toBeGreaterThan(350);
    expect(cy).toBeLessThan(750);
  } finally {
    await layout([]);
    await ctx.close();
  }
});

test('Estela: la pantalla de ganador muestra el logo, el ganador en grande y el podio de tres', async ({ browser }) => {
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=fiesta&silencio`);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
  // Una foto de fin de partida inventada, pasada directo al manejador de la pantalla.
  await page.evaluate(() => {
    type Handler = (f: unknown) => void;
    const sock = (window as unknown as { __rasterSocket: () => { listeners: (e: string) => Handler[] } }).__rasterSocket();
    const mk = (id: string, name: string, color: string, shape: string) => ({ id, name, look: { color, shape }, x: 100, y: 100, angle: 0, alive: false, inGap: false });
    const frame = {
      phase: 'matchOver', paused: false, time: 1, round: 5, rounds: 5, countdown: 3, speed: 0, width: 1920, height: 1080, trailWidth: 8,
      lines: [mk('a', 'Mesa del fondo', 'green', 'square'), mk('b', 'Juli', 'red', 'circle'), mk('c', 'Barra', 'blue', 'triangle'), mk('d', 'Pipe', 'amber', 'diamond')],
      orbs: [], segmentStart: 0, segments: [],
      scores: [{ id: 'a', score: 412, wins: 3 }, { id: 'b', score: 380, wins: 1 }, { id: 'c', score: 250, wins: 1 }, { id: 'd', score: 90, wins: 0 }],
      roundWinner: 'a', matchWinner: 'a', events: [],
    };
    // Perfil (paso 3): "Mesa del fondo" armó su tarjeta; los demás no.
    const avatar = '0'.repeat(60) + '1'.repeat(24) + '0'.repeat(60);
    for (const h of sock.listeners('room:cards')) h({ a: { avatar, frame: 'doble', font: 'plex', banner: 'liso', entrance: 'barrido', badges: [] } });
    for (const h of sock.listeners('estela:frame')) h(frame);
  });
  const message = page.getByTestId('message');
  await expect(message.locator('.winner-logo')).toBeVisible();
  await expect(message.locator('.podium-step.place-1 .podium-avatar')).toBeVisible();
  await expect(message.locator('.podium-avatar')).toHaveCount(1);
  await expect(message.locator('.winner-name')).toHaveText('Mesa del fondo');
  await expect(message.locator('.podium-step')).toHaveCount(3);
  await expect(message.locator('.podium-step.place-1 .podium-name')).toHaveText('Mesa del fondo');
  await expect(message.locator('.podium-step.place-3 .podium-score')).toHaveText('1 ronda · 250 pts');
  await ctx.close();
});

test('TRAZO: con el teclado se elige en el catálogo, se camina y salen sombras; Esc vuelve', async ({ browser }) => {
  test.setTimeout(60_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect(page.getByTestId('console')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
  type Dbg = { frames: number; planes: number; heroes: { plane: number; x: number }[]; foes: number; phase: string };
  const dbg = () => page.evaluate(() => (window as unknown as { __trazo: Dbg }).__trazo);
  // Flecha derecha hasta TRAZO (antes van DAKART, PULSO si está bajado, y Estela). Enter: las flechas entran; Enter: empezar.
  await seek(page.locator('.game-card.is-sel'), 'trazo', () => page.keyboard.press('ArrowRight'));
  await expect(page.locator('.game-card.is-sel')).toHaveAttribute('data-id', 'trazo');
  // Identidad (D-075): el dibujo en la tarjeta y arriba de "¿Quién juega?", con su frase.
  await expect(page.locator('.game-card[data-id="trazo"] .game-art')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('lineup-kb-0')).toHaveClass(/is-in/);
  await expect(page.getByTestId('lineup-hero')).toContainText('Tiza contra sombras');
  await page.keyboard.press('Enter');
  // Juego de volumen: primero "¿Sobre qué montaje?" (el de ahora marcado, pared vacía o uno nuevo).
  const pick = page.getByTestId('montaje-pick');
  await expect(pick).toBeVisible();
  await expect(pick.getByTestId('pause-vacia')).toBeVisible();
  await expect(pick.getByTestId('pause-nuevo')).toBeVisible();
  await expect(pick.locator('li.is-sel')).toContainText('El de ahora');
  await page.keyboard.press('Escape');
  await expect(pick).toBeHidden();
  await page.keyboard.press('Enter'); // otra vez: las flechas siguen adentro
  await expect(page.getByTestId('lineup-kb-0')).toHaveClass(/is-in/);
  await page.keyboard.press('Enter');
  await expect(pick).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(pick).toBeHidden();
  // "¿Cómo juegan?" sale siempre; con uno solo, "Todos contra todos" queda apagado y no se puede.
  const modes = page.getByTestId('mode-cards');
  await expect(modes).toBeVisible();
  await expect(modes.getByTestId('mode-modo:vs')).toHaveClass(/is-locked/);
  await expect(modes.getByTestId('mode-modo:vs')).toContainText('Hace falta otro jugador');
  await expect(modes.locator('.mode-card.is-sel')).toContainText('Juntos contra las sombras');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter'); // apagado: no pasa nada
  await expect(modes).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(modes).toBeHidden();
  await expect.poll(async () => (await dbg()).frames, { timeout: 8000 }).toBeGreaterThan(0);
  // El escenario normal se esconde; se ve un lienzo por superficie.
  await expect(page.locator('.trazo-plane').first()).toBeVisible();
  expect(await page.locator('.trazo-plane').count()).toBe((await dbg()).planes);
  const x0 = (await dbg()).heroes[0]!.x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowRight');
  await expect.poll(async () => (await dbg()).heroes[0]!.x !== x0).toBe(true);
  // Atacar (Enter) suena: el corte de la espada.
  const played = () => page.evaluate(() => (window as unknown as { __sfx: { played: string[] } }).__sfx.played);
  await page.keyboard.press('Enter');
  await expect.poll(played).toContain('swordSwing');
  // Tras la presentación empieza la oleada 1 y salen sombras.
  await expect.poll(async () => (await dbg()).foes, { timeout: 10_000 }).toBeGreaterThan(0);
  // Suena la oleada al empezar.
  expect(await played()).toContain('wave');
  await page.keyboard.press('Escape');
  await expect(page.locator('.trazo')).toBeHidden();
  await expect(page.locator('.game-card.is-sel')).toBeVisible();
  await ctx.close();
});

test('TRAZO todos contra todos: con dos jugadores se elige el modo y empieza la ronda 1 sin sombras', async ({ browser }) => {
  test.setTimeout(60_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect(page.getByTestId('console')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
  type Dbg = { frames: number; heroes: { x: number }[]; foes: number; phase: string; wave: number; mode: string };
  const dbg = () => page.evaluate(() => (window as unknown as { __trazo: Dbg }).__trazo);
  await seek(page.locator('.game-card.is-sel'), 'trazo', () => page.keyboard.press('ArrowRight'));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('lineup-kb-0')).toHaveClass(/is-in/);
  // La otra mitad del teclado entra con Espacio.
  await page.keyboard.press('Space');
  await expect(page.getByTestId('lineup-kb-1')).toHaveClass(/is-in/);
  await page.keyboard.press('Enter');
  const pick = page.getByTestId('montaje-pick');
  await expect(pick).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(pick).toBeHidden();
  // Segundo paso: "¿Cómo juegan?" en tarjetas grandes (juntos contra las sombras viene marcado).
  const modes = page.getByTestId('mode-cards');
  await expect(modes).toContainText('¿Cómo juegan?');
  await expect(modes.locator('.mode-card.is-sel')).toContainText('Juntos contra las sombras');
  await page.keyboard.press('ArrowRight');
  await expect(modes.locator('.mode-card.is-sel')).toContainText('Todos contra todos');
  await page.keyboard.press('Enter');
  await expect(modes).toBeHidden();
  await expect.poll(async () => (await dbg()).mode, { timeout: 8000 }).toBe('vs');
  expect((await dbg()).heroes).toHaveLength(2);
  await expect.poll(async () => (await dbg()).phase, { timeout: 8000 }).toBe('wave');
  await page.waitForTimeout(2500);
  expect((await dbg()).foes).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.trazo')).toBeHidden();
  await ctx.close();
});

test('ORUGA con dos mitades del teclado: los tanques andan, cargan, disparan y la bala hace un cráter', async ({ browser }) => {
  test.setTimeout(60_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect(page.getByTestId('console')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
  type Dbg = { frames: number; phase: string; round: number; tanks: { id: string; x: number; hp: number }[]; craters: number; shots: number };
  const dbg = () => page.evaluate(() => (window as unknown as { __oruga: Dbg }).__oruga);
  await seek(page.locator('.game-card.is-sel'), 'oruga', () => page.keyboard.press('ArrowRight'));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('lineup-kb-0')).toHaveClass(/is-in/);
  await page.keyboard.press('Space');
  await expect(page.getByTestId('lineup-kb-1')).toHaveClass(/is-in/);
  await page.keyboard.press('Enter');
  // "¿Cómo juegan?": todos contra todos o juntos contra la máquina; el primero.
  await expect(page.getByTestId('mode-cards')).toContainText('Juntos contra la máquina');
  await page.keyboard.press('Enter');
  await expect(page.locator('.oruga')).toBeVisible();
  await expect.poll(async () => (await dbg()).tanks.length, { timeout: 8000 }).toBe(2);
  await expect.poll(async () => (await dbg()).phase, { timeout: 8000 }).toBe('play');
  // Flechas: el primer tanque anda a la derecha.
  const x0 = (await dbg()).tanks[0]!.x;
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowRight');
  await expect.poll(async () => (await dbg()).tanks[0]!.x).toBeGreaterThan(x0 + 30);
  // X: mantener carga la fuerza, soltar dispara; la bala cae y muerde la tierra.
  await page.keyboard.down('KeyX');
  await page.waitForTimeout(350);
  await page.keyboard.up('KeyX');
  await expect.poll(async () => (await dbg()).shots, { timeout: 3000 }).toBeGreaterThanOrEqual(1);
  await expect.poll(async () => (await dbg()).craters, { timeout: 5000 }).toBeGreaterThanOrEqual(1);
  // El mouse apunta el cañón del que juega con el teclado: arriba a la izquierda del tanque, el tanque
  // se da vuelta y sube el cañón (2026-12-14: apuntar aparte de andar).
  const plane = await page.locator('.oruga canvas').boundingBox();
  const t0 = (await dbg()).tanks[0]!;
  const px = (x: number) => plane!.x + (x / 1477) * plane!.width;
  const py = (y: number) => plane!.y + (y / 831) * plane!.height;
  await page.mouse.move(px(t0.x - 200), py(t0.y - 400), { steps: 4 });
  await expect.poll(async () => (await dbg()).tanks[0]!.face).toBe(-1);
  await expect.poll(async () => (await dbg()).tanks[0]!.aim).toBeGreaterThan(0.9);
  await page.keyboard.press('Escape');
  await expect(page.locator('.oruga')).toBeHidden();
  await ctx.close();
});

test('TRAZO desde el panel: el celular muestra Saltar (B), Atacar (A) y las flechas, y mueve a su stickman', async ({ browser }) => {
  test.setTimeout(90_000);
  const { page: screen, code } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  if (await op.locator('#room-select').isVisible()) await op.locator('#room-select').selectOption(code);
  const pad = await openController(browser, code, 'Mesa 1');

  // El panel elige el modo de TRAZO y tiene ORUGA. Con un solo celular, "todos contra todos" avisa
  // que falta otro y la partida es contra las sombras.
  await expect(op.getByTestId('op-oruga')).toBeVisible();
  await op.getByTestId('op-trazo-vs').click();
  await expect(op.getByTestId('op-trazo-vs')).toHaveAttribute('aria-pressed', 'true');
  await expect(op.locator('#trazo-help')).toContainText('al menos 2');
  // ORUGA también elige su modo en el panel.
  await op.getByTestId('op-oruga-equipos').click();
  await expect(op.getByTestId('op-oruga-equipos')).toHaveAttribute('aria-pressed', 'true');
  await expect(op.locator('#oruga-help')).toContainText('bots');
  await op.getByTestId('op-trazo').click();
  await expect(op.getByTestId('op-title')).toHaveText(/Presentación|Oleada/);
  await expect(pad.getByRole('button', { name: 'Atacar' })).toBeVisible();
  await expect(pad.getByRole('button', { name: 'Saltar' })).toBeVisible();
  // Arriba y abajo quedan para apuntar (2026-12-14): sin nombre, como flechas.
  await expect(pad.getByRole('button', { name: 'Arriba' })).toBeVisible();
  await expect(pad.getByRole('button', { name: 'Abajo' })).toBeVisible();

  type Dbg = { frames: number; heroes: { x: number }[] };
  const hx = () => screen.evaluate(() => (window as unknown as { __trazo: Dbg }).__trazo.heroes[0]?.x ?? -1);
  await expect.poll(hx).toBeGreaterThan(0);
  const x0 = await hx();
  await pad.keyboard.down('ArrowRight');
  await screen.waitForTimeout(600);
  await pad.keyboard.up('ArrowRight');
  await expect.poll(async () => (await hx()) > x0 + 50).toBe(true);

  await op.getByRole('button', { name: 'Volver a la sala' }).click();
  await expect(screen.locator('.trazo')).toBeHidden();
  await expect(pad.getByRole('button', { name: 'Atacar' })).toBeHidden();
});

test('gestos: con PULSO el celular es una zona táctil (tocar salta, deslizar es impulso)', async ({ browser }) => {
  test.setTimeout(150_000); // con PULSO cargado en Chrome sin ventana tarda 55 s, a veces más de 90
  const { page: screen, code } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  if (await op.locator('#room-select').isVisible()) await op.locator('#room-select').selectOption(code);
  const pad = await openController(browser, code, 'Mesa 1');
  await ensurePulso(screen);

  await op.getByRole('button', { name: 'Jugar PULSO' }).click();
  await expect(pad.getByTestId('gesture')).toBeVisible({ timeout: 15_000 });
  await expect(pad.getByTestId('gesture')).toContainText('Impulso');
  const guest = screen.locator('#guest');
  await expect(guest).toBeVisible();
  await expect.poll(() => guest.evaluate((el) => !!(el as HTMLIFrameElement).contentDocument?.getElementById('scene'))).toBe(true);
  // El perfil de PULSO es la tarjeta de RASTER de quien trae el celular (D-113).
  const inside = screen.frameLocator('#guest');
  await expect(inside.locator('#pfN')).toHaveText('Mesa 1', { timeout: 20_000 });
  await guest.evaluate((el) => {
    const w = (el as HTMLIFrameElement).contentWindow! as Window & { __k: string[] };
    w.__k = [];
    w.addEventListener('keydown', (e) => w.__k.push(`down:${e.code}`), true);
    w.addEventListener('keyup', (e) => w.__k.push(`up:${e.code}`), true);
  });
  const keys = () => guest.evaluate((el) => ((el as HTMLIFrameElement).contentWindow as Window & { __k: string[] }).__k);

  // Tocar = Saltar (Espacio dentro del juego).
  const area = pad.locator('#gesture-area');
  const box = (await area.boundingBox())!;
  await pad.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await pad.mouse.down();
  await pad.mouse.up();
  await expect.poll(keys).toEqual(expect.arrayContaining(['down:Space', 'up:Space']));

  // Deslizar a la derecha = Impulso (X).
  await pad.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2);
  await pad.mouse.down();
  await pad.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 3 });
  await pad.mouse.up();
  await expect.poll(keys, { timeout: 20_000 }).toEqual(expect.arrayContaining(['down:KeyX', 'up:KeyX']));

  await screen.screenshot({ path: '.tmp/pulso-perfil-raster.png' });
  // Se puede volver a los botones (y queda guardado).
  await pad.getByRole('button', { name: 'Usar botones' }).click();
  await expect(pad.getByRole('button', { name: 'Impulso' })).toBeVisible();
  await pad.getByRole('button', { name: 'Usar gestos' }).click();
  await expect(pad.getByTestId('gesture')).toBeVisible();
  await op.getByRole('button', { name: 'Volver a la sala' }).click();
  await expect(pad.getByTestId('gesture')).toBeHidden();
});

test('RASTER VISUAL (Etapa 4): el panel las prende, elige escena y la tecla I las apaga', async ({ browser }) => {
  const { page: screen } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  const visual = screen.getByTestId('visual');
  const toggle = op.getByTestId('op-visual-toggle');
  // Esperar a que el panel sepa el estado (si quedaron prendidas de otra corrida, se apagan primero).
  await expect(op.locator('#visual-scenes button')).toHaveCount(3);
  if ((await toggle.getAttribute('aria-pressed')) === 'true') await toggle.click();
  await expect(visual).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(visual).toBeVisible();
  // Sin micrófono en el navegador de pruebas: ritmo de muestra, y la pared igual se mueve.
  await expect(visual.locator('.visual-label')).toContainText('RASTER');
  await op.locator('#visual-scenes button[data-scene="marea"]').click();
  await expect(visual).toHaveAttribute('data-scene', 'marea');
  await expect(op.locator('#visual-scenes button[data-scene="marea"]')).toHaveAttribute('aria-pressed', 'true');
  const lit = () =>
    screen.evaluate(() => {
      const c = document.querySelector<HTMLCanvasElement>('.visual-canvas')!;
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
      return n;
    });
  await expect.poll(lit, { timeout: 10_000 }).toBeGreaterThan(500);
  // La tecla I en la pantalla las apaga, y el panel se entera.
  await screen.keyboard.press('KeyI');
  await expect(visual).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await screen.context().close();
  await op.context().close();
});

test('Estudio (Etapa 8): sube un logo, un video y una animación desde el panel, los ve en la vista previa y los proyecta', async ({ browser }) => {
  test.setTimeout(120_000);
  const { page: screen } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  const studio = op.getByTestId('op-studio');
  await expect(studio).toBeVisible({ timeout: 15_000 });
  // Un logo de prueba hecho en el navegador: un círculo y una barra sobre fondo transparente.
  const png = await op.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 240;
    c.height = 120;
    const x = c.getContext('2d')!;
    x.fillStyle = '#ff2d55';
    x.beginPath();
    x.arc(60, 60, 50, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#2e6bff';
    x.fillRect(130, 30, 100, 60);
    return c.toDataURL('image/png').split(',')[1]!;
  });
  const input = op.getByTestId('op-studio-file');
  // Lo que no es imagen no entra (aunque diga .png).
  await input.setInputFiles({ name: 'truco.png', mimeType: 'image/png', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>') });
  await expect(op.locator('#studio-msg')).toContainText('Solo se aceptan');
  await input.setInputFiles({ name: 'logo-bar.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  const editor = op.getByTestId('op-studio-editor');
  await expect(editor).toBeVisible();
  await expect(op.locator('#studio-name')).toHaveValue('logo-bar');
  // La vista previa se mueve con un ritmo de muestra.
  const preview = op.getByTestId('op-studio-preview');
  await expect.poll(async () => Number(await preview.getAttribute('data-cells')), { timeout: 10_000 }).toBeGreaterThan(100);
  await editor.locator('#studio-effects button[data-value="glitch"]').click();
  await expect(editor.locator('#studio-effects button[data-value="glitch"]')).toHaveAttribute('aria-pressed', 'true');
  const arts = op.getByTestId('op-studio-arts');
  await expect(arts.locator('li')).toHaveCount(1);
  // Proyectar: la pantalla muestra el logo como muro de LED.
  await op.getByTestId('op-studio-project').click();
  const visual = screen.getByTestId('visual');
  await expect(visual).toBeVisible();
  await expect(visual).toHaveAttribute('data-art', /^[a-z0-9]{8}$/);
  await expect(visual.locator('.visual-label')).toContainText('logo-bar');
  await expect.poll(async () => Number(await visual.getAttribute('data-cells')), { timeout: 10_000 }).toBeGreaterThan(100);
  await expect(op.getByTestId('op-studio-project')).toHaveText('En la pared');
  await expect(arts.locator('li')).toContainText('en la pared');
  // Borrar: el arte y su imagen se van, y la pared vuelve a las escenas.
  await editor.locator('#studio-delete').click();
  await expect(arts.locator('li')).toHaveCount(0);
  await expect(visual).not.toHaveAttribute('data-art', /./);
  // Un cartel sin imagen: solo texto.
  await op.getByTestId('op-studio-new-text').click();
  await expect(editor).toBeVisible();
  await op.getByTestId('op-studio-text').fill('2x1 hasta las 12');
  await expect.poll(async () => Number(await preview.getAttribute('data-cells')), { timeout: 10_000 }).toBeGreaterThan(100);
  // Vista previa sobre la pared calibrada (con lo tapado y la luz del lugar), y de vuelta al arte.
  await op.getByTestId('op-studio-view-wall').click();
  await expect(preview).toHaveAttribute('data-view', 'pared');
  await expect.poll(async () => Number(await preview.getAttribute('data-wall-lit')), { timeout: 10_000 }).toBeGreaterThan(100);
  await editor.locator('#studio-view button[data-view="arte"]').click();
  await expect(preview).toHaveAttribute('data-view', 'arte');
  // Horario: la lista avisa a qué hora sale.
  await op.getByTestId('op-studio-desde').fill('23:30');
  await op.getByTestId('op-studio-desde').dispatchEvent('change');
  await expect(arts.locator('li')).toContainText('sale a las 23:30');
  await op.getByTestId('op-studio-project').click();
  await expect(visual).toHaveAttribute('data-art', /^[a-z0-9]{8}$/);
  await expect(visual.locator('.visual-label')).toContainText('Cartel');
  await expect.poll(async () => Number(await visual.getAttribute('data-cells')), { timeout: 10_000 }).toBeGreaterThan(100);
  await editor.locator('#studio-delete').click();
  await expect(arts.locator('li')).toHaveCount(0);
  await expect(visual).not.toHaveAttribute('data-art', /./);
  // Una plantilla: la hora feliz trae su texto y su cuenta regresiva, lista para ajustar.
  await op.getByTestId('op-studio-template').selectOption('hora-feliz');
  await expect(op.getByTestId('op-studio-text')).toHaveValue('HORA FELIZ EN');
  await expect(op.locator('#studio-cuenta')).toHaveValue('18:00');
  await expect(arts.locator('li')).toHaveCount(1);
  await expect.poll(async () => Number(await preview.getAttribute('data-cells')), { timeout: 10_000 }).toBeGreaterThan(100);
  await editor.locator('#studio-delete').click();
  await expect(arts.locator('li')).toHaveCount(0);
  // Un video corto (tests/e2e/fixtures/loop.webm: un círculo y un cuadrado que se mueven). En la pared se ve cuadro a cuadro.
  await input.setInputFiles('tests/e2e/fixtures/loop.webm');
  await expect(op.locator('#studio-name')).toHaveValue('loop');
  await expect.poll(async () => Number(await preview.getAttribute('data-cells')), { timeout: 10_000 }).toBeGreaterThan(50);
  await op.getByTestId('op-studio-project').click();
  await expect(visual.locator('.visual-label')).toContainText('loop');
  const frameNow = async () => Number((await visual.getAttribute('data-frame')) ?? 0);
  await expect.poll(frameNow, { timeout: 10_000 }).toBeGreaterThan(0);
  const f0 = await frameNow();
  await expect.poll(frameNow, { timeout: 10_000 }).toBeGreaterThan(f0 + 5); // cambia de cuadro: se mueve
  await editor.locator('#studio-delete').click();
  await expect(arts.locator('li')).toHaveCount(0);
  // Una animación Lottie (After Effects): avisa lo que no dibuja (una máscara) y se mueve en la pared.
  await input.setInputFiles('tests/e2e/fixtures/logo-animado.json');
  await expect(op.locator('#studio-name')).toHaveValue('logo-animado');
  await expect(op.locator('#studio-msg')).toContainText('máscaras', { timeout: 10_000 });
  await expect.poll(async () => Number(await preview.getAttribute('data-cells')), { timeout: 10_000 }).toBeGreaterThan(100);
  await op.getByTestId('op-studio-project').click();
  await expect(visual.locator('.visual-label')).toContainText('logo-animado');
  await expect.poll(frameNow, { timeout: 10_000 }).toBeGreaterThan(0);
  const l0 = await frameNow();
  await expect.poll(frameNow, { timeout: 10_000 }).toBeGreaterThan(l0 + 5);
  await editor.locator('#studio-delete').click();
  await expect(arts.locator('li')).toHaveCount(0);
  await expect(visual).not.toHaveAttribute('data-art', /./);
  await op.getByTestId('op-visual-toggle').click();
  await expect(visual).toBeHidden();
  await screen.context().close();
  await op.context().close();
});

test('Arte (D-065): desde el inicio de la pantalla sube una imagen, la borra, hace un cartel y lo proyecta sin celular', async ({ browser }) => {
  test.setTimeout(180_000);
  // Proyectar enciende el Visual: al final vuelve como estaba.
  const wasOn = (JSON.parse(readFileSync('.raster/visual.json', 'utf8')) as { on: boolean }).on;
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  try {
    await page.goto(`${SCREEN}/`);
    await expect(page.getByTestId('home')).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready), { timeout: 20_000 }).toBe(true);
    await page.getByTestId('home-arte').click();
    const arte = page.getByTestId('arte');
    await expect(arte).toBeVisible();
    const items = page.getByTestId('arte-item');
    const before = await items.count();
    // Una imagen hecha en el navegador; la pantalla la sube con su propio permiso (sin la clave del operador).
    const png = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 200;
      c.height = 120;
      const x = c.getContext('2d')!;
      x.fillStyle = '#00ff85';
      x.fillRect(20, 20, 160, 80);
      return c.toDataURL('image/png').split(',')[1]!;
    });
    await page.getByTestId('arte-file').setInputFiles({ name: 'arte-e2e.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await expect(page.getByTestId('arte-editor').locator('input[name="nombre"]')).toHaveValue('arte-e2e', { timeout: 15_000 });
    await expect(items).toHaveCount(before + 1);
    const preview = page.getByTestId('arte-preview');
    await expect.poll(async () => Number(await preview.getAttribute('data-cells')), { timeout: 10_000 }).toBeGreaterThan(100);
    // Borrar pide confirmación: el primer toque solo pregunta.
    await page.getByTestId('arte-borrar').click();
    await expect(items).toHaveCount(before + 1);
    await page.getByTestId('arte-borrar').click();
    await expect(items).toHaveCount(before);
    // Plantillas: cada una con su vista previa; una arma el arte con su texto, efecto y color.
    await page.getByTestId('arte-plantillas').click();
    await expect(page.getByTestId('arte-plantilla')).toHaveCount(8);
    await page.getByTestId('arte-plantilla').filter({ hasText: 'Cumpleaños' }).click();
    await expect(page.getByTestId('arte-texto')).toHaveValue('FELIZ CUMPLE');
    await expect(page.getByTestId('arte-editor').locator('[data-act="effect:particulas"]')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('arte-editor').locator('input[name="nombre"]').fill('arte-e2e-plantilla');
    await expect(items).toHaveCount(before + 1);
    await expect.poll(async () => Number(await preview.getAttribute('data-cells')), { timeout: 10_000 }).toBeGreaterThan(100);
    await page.getByTestId('arte-borrar').click();
    await page.getByTestId('arte-borrar').click();
    await expect(items).toHaveCount(before);
    // Un cartel de texto, y a la pared.
    await page.getByTestId('arte-cartel').click();
    await page.getByTestId('arte-editor').locator('input[name="nombre"]').fill('arte-e2e-cartel');
    await page.getByTestId('arte-texto').fill('HOLA PARED');
    await expect.poll(async () => Number(await preview.getAttribute('data-cells')), { timeout: 10_000 }).toBeGreaterThan(100);
    await page.getByTestId('arte-proyectar').click();
    await expect(arte).toBeHidden();
    await expect(page.locator('body')).toHaveClass(/mode-fiesta/);
    const visual = page.getByTestId('visual');
    await expect(visual).toHaveAttribute('data-art', /^[a-z0-9]{8}$/);
    await expect(visual.locator('.visual-label')).toContainText('arte-e2e-cartel');
    // El arte tapa la sala de espera: un aviso dice cómo volver, y Esc lo apaga y se ve la sala (QR).
    await expect(visual).toBeVisible();
    await expect(page.getByTestId('visual-hint')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(visual).toBeHidden();
    await expect(page.getByTestId('visual-hint')).toBeHidden();
    await expect(page.getByTestId('room-code')).toBeVisible();
  } finally {
    await removeStudioArts('arte-e2e');
    await removeStudioArts('arte-e2e-cartel');
    await removeStudioArts('arte-e2e-plantilla');
    const sock = ioClient('http://localhost:3001', { transports: ['websocket'] });
    await new Promise<void>((ok) => sock.emit('operator:hello', { key: operatorKey() }, () => ok()));
    sock.emit('visual:set', { on: wasOn });
    await new Promise((r) => setTimeout(r, 300));
    sock.close();
    await ctx.close();
  }
});

test('escaneo (Etapa 9): marcas, foto, lo que hay en la pared y agregarlo al montaje', async ({ browser }) => {
  test.setTimeout(150_000);
  const { page: screen } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  const scan = op.getByTestId('op-scan');
  await expect(scan).toBeVisible({ timeout: 15_000 });
  // Un montaje de prueba, vacío, para no tocar la calibración de verdad.
  const montaje = op.getByTestId('op-calib-montaje');
  await expect(montaje.locator('option')).not.toHaveCount(0);
  const first = await montaje.inputValue();
  await op.locator('#montaje-new').click();
  await expect.poll(() => montaje.inputValue()).not.toBe(first);
  const nuevo = await montaje.inputValue();
  await op.getByTestId('op-scan-markers').click();
  const markers = screen.getByTestId('scan-markers');
  await expect(markers).toBeVisible();
  await expect(op.getByTestId('op-scan-markers')).toHaveAttribute('aria-pressed', 'true');
  // Una foto que no muestra las marcas: dice qué hacer.
  const blank = await op.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 300;
    const x = c.getContext('2d')!;
    x.fillStyle = '#8a8070';
    x.fillRect(0, 0, 400, 300);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]!;
  });
  await op.getByTestId('op-scan-photo').setInputFiles({ name: 'pared.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(blank, 'base64') });
  await expect(op.locator('#scan-msg')).toContainText('No veo las marcas');
  // La "foto": lo que muestra la pantalla, girado e inclinado, sumado como luz sobre una pared gris.
  const shot = (await screen.screenshot({ type: 'png' })).toString('base64');
  const photo = await op.evaluate(async (png) => {
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 900;
    const x = c.getContext('2d')!;
    // La pared, con un cuadro oscuro y una repisa de madera.
    x.fillStyle = '#5a5248';
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#1e1a2a';
    x.fillRect(420, 300, 220, 150);
    x.fillStyle = '#8a5a30';
    x.fillRect(260, 560, 460, 20);
    x.globalCompositeOperation = 'lighter';
    x.setTransform(0.5, 0.06, -0.04, 0.55, 140, 120);
    x.drawImage(img, 0, 0);
    return c.toDataURL('image/jpeg', 0.85).split(',')[1]!;
  }, shot);
  await op.getByTestId('op-scan-photo').setInputFiles({ name: 'pared.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(photo, 'base64') });
  const result = op.getByTestId('op-scan-result');
  await expect(result).toBeVisible();
  await expect(result).toHaveAttribute('data-found', '4');
  await expect(op.locator('#scan-msg')).toContainText('así ve tu pared el proyector');
  // Con la foto lista, las marcas se apagan solas.
  await expect(markers).toBeHidden();
  await expect(op.getByTestId('op-scan-markers')).toHaveAttribute('aria-pressed', 'false');
  // Lo que encontró: el cuadro y la repisa. Se corrige uno y se agregan al montaje.
  const found = op.getByTestId('op-scan-found').locator('li');
  await expect(found).toHaveCount(2);
  const clases = await found.locator('select').evaluateAll((sel) => (sel as HTMLSelectElement[]).map((x) => x.value).sort());
  expect(clases).toEqual(['cuadro', 'repisa']);
  await op.getByTestId('op-scan-add').click();
  await expect(op.locator('#scan-msg')).toContainText('Agregué 2 al montaje');
  const objs = op.getByTestId('op-calib-objects').locator('li.calib-object');
  await expect(objs).toHaveCount(2);
  await expect(op.getByTestId('op-calib-objects')).toContainText('Repisa 1');
  await expect(op.getByTestId('op-calib-objects')).toContainText('Cuadro 1');
  // Dejar todo como estaba: volver al montaje de antes y borrar el de prueba (desde la pantalla).
  const overlay = screen.locator('.calib-overlay');
  if (!(await overlay.isVisible())) await op.getByTestId('op-calib-edit').click();
  await expect(overlay).toBeVisible();
  await montaje.selectOption(first);
  await expect(screen.getByTestId('calib-montaje')).toHaveValue(first);
  await screen.getByTestId('calib-montaje').selectOption(nuevo);
  await screen.locator('.ce-layers [data-act="m-del"]').click();
  await screen.getByRole('button', { name: '¿Seguro?' }).click();
  await expect(montaje).toHaveValue(first);
  await screen.keyboard.press('Enter');
  await expect(overlay).toBeHidden();
  await screen.context().close();
  await op.context().close();
});

test('escaneo con webcam (Etapa 9): la pantalla saca la foto con su webcam y el panel la recibe enderezada', async ({ browser }) => {
  test.setTimeout(120_000);
  // Una webcam de mentira en la pantalla: mira una pared gris con un cuadro, una repisa y las 4
  // marcas verdes (donde las pone el proyector), un poco girada. Sin webcam hasta que se diga.
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  await ctx.addInitScript(() => {
    const w = window as unknown as { __fakeCam: boolean };
    w.__fakeCam = false;
    const md = navigator.mediaDevices;
    md.getUserMedia = async () => {
      if (!w.__fakeCam) throw new DOMException('sin cámara', 'NotFoundError');
      const c = document.createElement('canvas');
      c.width = 1280;
      c.height = 720;
      const x = c.getContext('2d')!;
      const draw = () => {
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.fillStyle = '#5a5248';
        x.fillRect(0, 0, 1280, 720);
        x.setTransform(0.8, 0.05, -0.03, 0.82, 150, 70);
        x.fillStyle = '#1e1a2a';
        x.fillRect(420, 220, 240, 170);
        x.fillStyle = '#8a5a30';
        x.fillRect(260, 520, 520, 22);
        x.fillStyle = '#00FF85';
        const s = 0.09 * 720;
        for (const [mx, my] of [[0.08, 0.1], [0.92, 0.1], [0.92, 0.9], [0.08, 0.9]]) x.fillRect(mx! * 1280 - s / 2, my! * 720 - s / 2, s, s);
      };
      draw();
      setInterval(draw, 100);
      return c.captureStream(10);
    };
    md.enumerateDevices = async () => (w.__fakeCam ? [{ kind: 'videoinput', deviceId: 'cam1', groupId: '', label: 'USB', toJSON: () => ({}) } as MediaDeviceInfo] : []);
  });
  const screen = await ctx.newPage();
  await screen.goto(`${SCREEN}/?modo=fiesta`);
  await expect(screen.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/, { timeout: 25_000 });
  const op = await openOperator(browser, operatorKey());
  const btn = op.getByTestId('op-scan-webcam');
  await expect(btn).toBeVisible({ timeout: 15_000 });
  const msg = op.locator('#scan-msg');
  // Sin webcam: lo dice, y las marcas se apagan.
  await btn.click();
  await expect(msg).toContainText('No hay ninguna webcam', { timeout: 15_000 });
  await expect(screen.getByTestId('scan-markers')).toBeHidden();
  await expect(btn).toBeEnabled();
  // Con webcam: las marcas salen, la pantalla saca la foto y el panel la muestra enderezada.
  await screen.evaluate(() => ((window as unknown as { __fakeCam: boolean }).__fakeCam = true));
  await btn.click();
  await expect(screen.getByTestId('scan-markers')).toBeVisible();
  const result = op.getByTestId('op-scan-result');
  await expect(result).toBeVisible({ timeout: 20_000 });
  await expect(result).toHaveAttribute('data-found', '4');
  await expect(msg).toContainText('con la webcam');
  await expect(screen.getByTestId('scan-markers')).toBeHidden();
  // Lo de la pared se encuentra igual que con la foto del celular.
  await expect(op.getByTestId('op-scan-found').locator('li.calib-object')).not.toHaveCount(0);
});

test('para imprimir (Etapa 5): tarjetas con QR al control sin código de sala y guía del personal', async ({ browser }) => {
  const op = await openOperator(browser, operatorKey());
  const [print] = await Promise.all([op.context().waitForEvent('page'), op.getByTestId('op-print').click()]);
  await print.waitForLoadState();
  await expect(print.locator('#pages')).toHaveAttribute('data-url', /^http:\/\/[\d.]+:\d+\/(c\/)?$/);
  await expect(print.locator('.card')).toHaveCount(12);
  await expect(print.locator('.guide')).toHaveCount(1);
  await print.locator('#sheets').selectOption('1');
  await expect(print.locator('.card')).toHaveCount(6);
  await op.context().close();
});

test('tienda desde el panel (D-032): lista los juegos y baja PULSO', async ({ browser }) => {
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-store-open').click();
  const row = op.locator('#store-list li[data-game="pulso"]');
  await expect(row).toBeVisible({ timeout: 20_000 });
  const get = row.getByRole('button', { name: /^(Bajar|Actualizar) PULSO$/ });
  if (await get.count()) await get.click();
  await expect(row.locator('.player-state')).toContainText('instalado', { timeout: 30_000 });
  await expect(row.getByRole('button', { name: 'Quitar PULSO' })).toBeVisible();
  await op.context().close();
});

test('Mapear (D-053): 3 capas, deformar, recortar, guardar y recargar desde el celular', async ({ browser }) => {
  test.setTimeout(150_000);
  const { page: screen } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  // Un montaje de prueba, para no tocar el del lugar.
  const montaje = op.getByTestId('op-calib-montaje');
  await expect(montaje.locator('option')).not.toHaveCount(0);
  const first = await montaje.inputValue();
  await op.locator('#montaje-new').click();
  await expect.poll(() => montaje.inputValue()).not.toBe(first);
  const nuevo = await montaje.inputValue();

  // Abrir Mapear: la pared muestra las guías.
  await op.getByTestId('op-map-open').click();
  await expect(op.getByTestId('op-map')).toBeVisible();
  await expect(screen.getByTestId('calib-guides')).toBeVisible();
  await expect(op.getByTestId('op-map-where')).toContainText('–');

  // Tres capas con formas distintas.
  for (const forma of ['Rectángulo', 'Círculo', 'Triángulo']) {
    await op.getByTestId('op-map-add-layer').click();
    await op.getByTestId('op-map-shapes').getByRole('button', { name: forma }).click();
  }
  const items = op.getByTestId('op-map-items').locator('button');
  await expect(items).toHaveCount(4); // pared y 3 capas
  await expect(op.getByTestId('op-map-shape')).toHaveValue('triangulo');

  // Deformar el triángulo: la esquina 3, con el dedo.
  const dot = op.locator('#map-svg circle.m-dot').nth(2);
  const b = (await dot.boundingBox())!;
  await op.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await op.mouse.down();
  await op.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2 + 20, { steps: 6 });
  await op.mouse.up();
  await expect(op.getByTestId('op-map-undo')).toBeEnabled();

  // La segunda capa muestra visuales.
  await items.nth(2).click();
  await op.getByTestId('op-map-content').selectOption('visuales');

  // Un recorte en rombo: la pared lo tapa.
  await op.getByTestId('op-map-add-cut').click();
  await op.getByTestId('op-map-shapes').getByRole('button', { name: 'Rombo' }).click();
  await expect(items).toHaveCount(5);
  await expect(screen.locator('.calib-cuts polygon')).not.toHaveCount(0);

  // Trazar un objeto real (una repisa) con el dedo: queda en la lista del panel, de plataforma.
  await op.getByTestId('op-map-add-object').click();
  await expect(op.getByTestId('op-map-hint')).toContainText('borde del objeto');
  const st = (await op.getByTestId('op-map-stage').boundingBox())!;
  for (const [fx, fy] of [[0.12, 0.78], [0.32, 0.78], [0.32, 0.86], [0.12, 0.86]] as const) {
    await op.mouse.click(st.x + st.width * fx, st.y + st.height * fy);
  }
  await op.getByTestId('op-map-draw-close').click();
  await expect(op.getByTestId('op-map-obj')).toHaveCount(1);
  await expect(items).toHaveCount(5); // un objeto no es capa: la lista de capas no cambia

  // Lo que se ve en el celular, para comparar después de recargar.
  const shapes = () => op.locator('#map-svg .m-layer, #map-svg .m-cut').evaluateAll((els) => els.map((e) => e.getAttribute('points')));
  await op.getByTestId('op-map-items').locator('button').first().click(); // la pared elegida: las capas sin resaltar
  await op.waitForTimeout(300);
  const before = await shapes();
  expect(before).toHaveLength(4);
  await op.getByTestId('op-map-done').click();
  await expect(op.getByTestId('op-calib-objects')).toContainText('Objeto 1');
  await expect(screen.getByTestId('calib-guides')).toBeHidden();

  // Recargar el celular y la pantalla: todo vuelve igual.
  await op.reload();
  await op.getByTestId('op-title').waitFor({ timeout: 20_000 });
  await expect(montaje).toHaveValue(nuevo);
  await op.getByTestId('op-map-open').click();
  await expect(op.getByTestId('op-map-items').locator('button')).toHaveCount(5);
  await op.waitForTimeout(300);
  expect(await shapes()).toEqual(before);
  await op.getByTestId('op-map-items').locator('button').nth(2).click();
  await expect(op.getByTestId('op-map-content')).toHaveValue('visuales');
  await expect(op.getByTestId('op-map-shape')).toHaveValue('circulo');
  await op.getByTestId('op-map-done').click();
  await screen.reload();
  await expect(screen.locator('.calib-cuts polygon')).not.toHaveCount(0, { timeout: 20_000 });

  // Limpieza: volver al montaje de antes y borrar el de prueba.
  await screenEmit(screen, 'calibration:montaje', { action: 'select', id: first });
  await expect(montaje).toHaveValue(first);
  await screenEmit(screen, 'calibration:montaje', { action: 'delete', id: nuevo });
  await expect(montaje.locator(`option[value="${nuevo}"]`)).toHaveCount(0);
});

test('RISCO mundo abierto (D-066): empieza en Tu pared, cruza a la espesura y prende la vista 2.5D', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect(page.getByTestId('console')).toBeVisible();
  await page.getByTestId('console-games').locator('li', { hasText: 'RISCO' }).click();
  const frame = page.frameLocator('#guest');
  await expect(frame.getByRole('heading', { name: 'RISCO' })).toBeVisible({ timeout: 15_000 });
  type R = { mode: string; game: string; scene: string; depth: boolean };
  const risco = () =>
    page.locator('#guest').evaluate((el): R => {
      const r = (el as HTMLIFrameElement).contentWindow!.__risco as
        | { mode: string; game: string; run: { scene?: number }; world: { scenes: { id: string }[] }; depth: { on: boolean } }
        | undefined;
      return { mode: r?.mode ?? '', game: r?.game ?? '', scene: r ? (r.world.scenes[r.run.scene ?? 0]?.id ?? '') : '', depth: !!r?.depth.on };
    });
  await expect.poll(async () => (await risco()).game).toBe('mundo');
  await expect(frame.locator('#pick-mundo')).toHaveClass(/is-on/);
  for (let i = 0; i < 3 && (await risco()).mode !== 'play'; i++) {
    await frame.locator('body').press('Space', { delay: 150 });
    await page.waitForTimeout(400);
  }
  await expect.poll(async () => (await risco()).mode).toBe('play');
  expect((await risco()).scene).toBe('pared');
  await expect(frame.locator('#map i')).toHaveCount(9);
  // Caminar a la izquierda: sale por el borde y entra a la espesura (selva).
  await frame.locator('body').press('ArrowLeft', { delay: 1600 });
  await expect.poll(async () => (await risco()).scene, { timeout: 10_000 }).toBe('espesura');
  // V: la vista 2.5D.
  const was = (await risco()).depth;
  await frame.locator('body').press('KeyV');
  await expect.poll(async () => (await risco()).depth).toBe(!was);
  await ctx.close();
});

test('todo el recorrido solo con mando: inicio, catálogo, tienda, juego, pausa, Arte, Modo Fiesta, Cuenta y Comunidad', async ({ browser }) => {
  // Pedido del dueño (2026-12-14): todo lo que hay en la pantalla se tiene que poder hacer con un
  // mando, sin teclado ni mouse. Cada paso tiene nombre: si uno falla, el informe dice cuál.
  test.setTimeout(180_000);
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    const w = window as unknown as { __pad: { set(i: number, v: boolean): void } };
    w.__pad = { set: (i, v) => void ((buttons[i]!.pressed = v), (buttons[i]!.value = v ? 1 : 0)) };
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
  });
  const PAD = { a: 0, b: 1, select: 8, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;
  const tap = async (name: keyof typeof PAD, times = 1) => {
    for (let k = 0; k < times; k++) {
      for (const v of [true, false]) {
        await page.evaluate(([i, on]) => (window as unknown as { __pad: { set(i: number, v: boolean): void } }).__pad.set(i as number, on as boolean), [PAD[name], v]);
        // Dos cuadros de verdad (el mando se lee una vez por cuadro) y un respiro.
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        await page.waitForTimeout(60);
      }
    }
  };
  const home = page.getByTestId('home');
  const sel = (id: string) => expect(page.getByTestId(id)).toHaveClass(/is-sel/);
  /** Avanza con la cruz hasta la opción del inicio (el orden ya se probó en el primer paso). */
  const goTo = async (id: string) => {
    for (let k = 0; k < 8 && !(await page.getByTestId(id).getAttribute('class'))?.includes('is-sel'); k++) await tap('right');
    await sel(id);
  };

  await test.step('inicio: el mando se conecta y la cruz recorre todo el menú, en orden y dando la vuelta', async () => {
    await page.goto(SCREEN);
    await expect(home).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event('gamepadconnected')));
    await sel('home-consola');
    // A la derecha, una por una; en el navegador no está "Salir": al final vuelve a Jugar.
    for (const id of ['home-amigos', 'home-fiesta', 'home-arte', 'home-cuenta', 'home-comunidad', 'home-consola']) {
      await tap('right');
      await sel(id);
    }
    await tap('left');
    await sel('home-comunidad');
    // Arriba y abajo, por filas.
    for (const id of ['home-arte', 'home-amigos', 'home-consola']) {
      await tap('up');
      await sel(id);
    }
    for (const id of ['home-amigos', 'home-fiesta', 'home-cuenta', 'home-consola']) {
      await tap('down');
      await sel(id);
    }
  });

  await test.step('Con amigos: los dos caminos; "En este dispositivo" solo trae los de varios', async () => {
    await goTo('home-amigos');
    await tap('a');
    await sel('amigos-linea');
    await tap('b');
    await sel('home-amigos');
    await tap('a');
    await tap('right');
    await sel('amigos-aqui');
    await tap('a');
    await expect(page.getByTestId('console')).toContainText('En este dispositivo');
    await expect(page.getByTestId('console-games')).toContainText('SLATER.IO');
    await expect(page.getByTestId('console-games')).not.toContainText('Tienda');
    await tap('b');
    await expect(home).toBeVisible();
    await goTo('home-consola');
  });

  const games = page.getByTestId('console-games');
  await test.step('Jugar: A abre el catálogo y la cruz recorre los juegos', async () => {
    await tap('a');
    await expect(page.getByTestId('console')).toBeVisible();
    await expect(games.locator('li.is-sel')).toContainText('DAKART');
    await tap('right'); // PULSO si está bajado; si no, Estela
    await expect(games.locator('li.is-sel')).toContainText(/PULSO|SLATER\.IO/);
    await tap('up'); // DAKART ocupa toda la fila de arriba
    await expect(games.locator('li.is-sel')).toContainText('DAKART');
  });

  await test.step('Tienda: se llega con la cruz, A la abre y B la cierra', async () => {
    for (let k = 0; k < 15 && !((await games.locator('li.is-sel').textContent()) ?? '').includes('Tienda'); k++) await tap('right');
    await expect(games.locator('li.is-sel')).toContainText('Tienda');
    await tap('a');
    await expect(page.getByTestId('store')).toBeVisible();
    await tap('down');
    await tap('b');
    await expect(page.getByTestId('store')).toBeHidden();
    await expect(page.getByTestId('console')).toBeVisible();
  });

  await test.step('juego: A elige Estela, A entra a jugar, Start pausa, B sigue, Select vuelve al catálogo', async () => {
    for (let k = 0; k < 15 && !((await games.locator('li.is-sel').textContent()) ?? '').includes('SLATER.IO'); k++) await tap('left');
    await expect(games.locator('li.is-sel')).toContainText('SLATER.IO');
    await tap('a');
    await expect(page.getByTestId('lineup')).toBeVisible();
    await expect(page.getByTestId('lineup-pad-0')).toHaveClass(/is-in/);
    await tap('a');
    await expect(page.getByTestId('lineup')).toBeHidden();
    await expect(page.locator('#layout')).toHaveClass(/is-game/);
    await tap('start');
    await expect(page.getByTestId('pause')).toBeVisible();
    await tap('down');
    await tap('b');
    await expect(page.getByTestId('pause')).toBeHidden();
    await tap('select');
    await expect(page.getByTestId('console')).toBeVisible();
  });

  await test.step('del catálogo al inicio con B', async () => {
    await tap('b');
    await expect(home).toBeVisible();
    await sel('home-consola');
  });

  await test.step('Arte: A abre el Estudio, la cruz se mueve adentro y B lo cierra', async () => {
    await goTo('home-arte');
    await tap('a');
    const arte = page.getByTestId('arte');
    await expect(arte).toBeVisible();
    await tap('down');
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-testid="arte"]'))).toBe(true);
    await tap('b');
    await expect(arte).toBeHidden();
    await expect(home).toBeVisible();
  });

  await test.step('Modo Fiesta: A abre su menú, "Volver" regresa; "Local" abre la sala y Select vuelve al inicio', async () => {
    await goTo('home-fiesta');
    await tap('a');
    await expect(page.getByTestId('fiesta-local')).toBeVisible();
    await sel('fiesta-local');
    await tap('down', 2);
    await tap('a'); // Volver
    await expect(page.getByTestId('home-consola')).toBeVisible();
    await goTo('home-fiesta');
    await tap('a');
    await sel('fiesta-local');
    await tap('a');
    await expect(page.getByTestId('room-code')).toBeVisible();
    await expect(home).toBeHidden();
    await tap('select');
    await expect(home).toBeVisible();
  });

  await test.step('Cuenta: A la abre con el teclado en pantalla, Select cierra el teclado y B cierra la cuenta', async () => {
    await goTo('home-cuenta');
    await tap('a');
    const account = page.getByTestId('account');
    await expect(account).toBeVisible();
    await expect(page.getByTestId('osk')).toBeVisible();
    await tap('select');
    await expect(page.getByTestId('osk')).toBeHidden();
    // La cruz pasa a la contraseña sin abrir el teclado (si no, no se podría salir); A lo abre.
    await tap('down');
    await expect(page.locator('input[name="password"]')).toBeFocused();
    await expect(page.getByTestId('osk')).toBeHidden();
    await tap('a');
    await expect(page.getByTestId('osk')).toBeVisible();
    await tap('select');
    await expect(page.getByTestId('osk')).toBeHidden();
    await tap('b');
    await expect(account).toBeHidden();
    await expect(home).toBeVisible();
  });

  await test.step('Comunidad: A la abre, la cruz se mueve adentro y B la cierra', async () => {
    await goTo('home-comunidad');
    await tap('a');
    const community = page.getByTestId('community');
    await expect(community).toBeVisible();
    await tap('right');
    await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('[data-testid="community"]'))).toBe(true);
    await tap('b');
    await expect(community).toBeHidden();
    await expect(home).toBeVisible();
    await sel('home-comunidad');
  });
});

test('el QR del catálogo entra sin mesas, y Modo Fiesta desde el inicio muestra la sala aunque haya un arte prendido', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  const wasOn = (JSON.parse(readFileSync('.raster/visual.json', 'utf8')) as { on: boolean }).on;
  const sock = ioClient('http://localhost:3001', { transports: ['websocket'] });
  await new Promise<void>((ok) => sock.emit('operator:hello', { key: operatorKey() }, () => ok()));
  try {
    // 1. Catálogo: el QR lleva "casa=1" y el celular pide solo el nombre (las mesas son del bar).
    const screen = await ctx.newPage();
    await screen.goto(`${SCREEN}/?modo=consola`);
    await expect(screen.getByTestId('console')).toBeVisible();
    await expect(screen.locator('#console-qr')).toHaveAttribute('data-url', /[?&]sala=[A-Z0-9]{4}&casa=1$/);
    const code = (await screen.getByTestId('console-code').textContent())!.trim();
    const phone = await ctx.newPage();
    await phone.goto(`${CONTROLLER}/?sala=${code}&casa=1`);
    await expect(phone.locator('#name')).toBeVisible();
    await expect(phone.locator('.tables')).toBeHidden();
    await expect(phone.locator('#name')).toHaveAttribute('placeholder', 'Tu nombre');
    // El QR del Modo Fiesta (sin "casa") sí pregunta la mesa.
    await phone.goto(`${CONTROLLER}/?sala=${code}`);
    await expect(phone.locator('.tables')).toBeVisible();
    await phone.close();
    await screen.close();

    // 2. Con un arte o visual prendido, entrar a Modo Fiesta desde el inicio muestra la sala de espera.
    sock.emit('visual:set', { on: true });
    await expect.poll(() => (JSON.parse(readFileSync('.raster/visual.json', 'utf8')) as { on: boolean }).on).toBe(true);
    const page = await ctx.newPage();
    await page.goto(SCREEN);
    await expect(page.getByTestId('home')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByTestId('home-fiesta')).toHaveClass(/is-sel/);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('fiesta-local')).toHaveClass(/is-sel/);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('room-code')).toBeVisible();
    await expect(page.getByTestId('visual')).toBeHidden();
    await expect.poll(() => (JSON.parse(readFileSync('.raster/visual.json', 'utf8')) as { on: boolean }).on).toBe(false);
  } finally {
    sock.emit('visual:set', { on: wasOn });
    await new Promise((r) => setTimeout(r, 300));
    sock.close();
    await ctx.close();
  }
});

test('modo consola: el celular mueve el catálogo, abre "¿Quién juega?" y empieza la partida', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  try {
    const screen = await ctx.newPage();
    await screen.goto(`${SCREEN}/?modo=consola`);
    await expect(screen.getByTestId('console')).toBeVisible();
    await expect(screen.locator('#console-qr')).toHaveAttribute('data-url', /[?&]sala=[A-Z0-9]{4}&casa=1$/);
    const code = (await screen.getByTestId('console-code').textContent())!.trim();
    const games = screen.getByTestId('console-games');
    await expect(games.locator('li.is-sel')).toContainText('DAKART');
    const phone = await (await newCtx(browser, PHONE)).newPage();
    await phone.goto(`${CONTROLLER}/?sala=${code}&casa=1`);
    await joinAs(phone, 'Cel');
    // En casa el control trae A ("Elegir") para los menús de la pantalla.
    await expect(phone.getByRole('button', { name: 'Elegir' })).toBeVisible();
    // Derecha en el celular mueve la selección: de DAKART hasta Estela.
    await seek(games.locator('li.is-sel'), 'estela', () => phone.keyboard.press('ArrowRight'));
    await expect(games.locator('li.is-sel')).toContainText('SLATER.IO');
    // A: "¿Quién juega?" con el celular adentro; A otra vez: a jugar.
    await phone.keyboard.press('Space');
    const lineup = screen.getByTestId('lineup');
    await expect(lineup).toBeVisible();
    await expect(lineup).toContainText('Cel');
    await phone.keyboard.press('Space');
    await expect(lineup).toBeHidden();
    await expect(screen.locator('#layout')).toHaveClass(/is-game/);
    await phone.context().close();
  } finally {
    await ctx.close();
  }
});

test('tecla O (D-080): la clave del panel nunca llega a la página de la pantalla', async ({ browser }) => {
  const ctx = await newCtx(browser, { viewport: { width: 1366, height: 768 } });
  const screen = await ctx.newPage();
  await screen.goto(`${SCREEN}/`);
  await expect(screen.getByTestId('home')).toBeVisible();
  await screen.waitForFunction(() => (window as unknown as { __raster?: { ready?: boolean } }).__raster?.ready === true);
  // Fuera de la app de computador la O solo avisa dónde está la clave; la tarjeta la abre la app.
  await screen.keyboard.press('KeyO');
  await expect(screen.locator('#console-toast')).toContainText('Clave del panel');
  const html = await screen.content();
  expect(html).not.toContain(operatorKey());
  // El servidor ya no tiene un evento que entregue la clave a una pantalla (un juego invitado podía pedirla).
  const sock = ioClient('http://localhost:3001', { transports: ['websocket'] });
  try {
    const answer = await new Promise<unknown>((ok) => {
      const t = setTimeout(() => ok('sin respuesta'), 1500);
      sock.emit('screen:operatorInfo' as never, (info: unknown) => {
        clearTimeout(t);
        ok(info);
      });
    });
    expect(answer).toBe('sin respuesta');
  } finally {
    sock.close();
    await ctx.close();
  }
});

test('seguridad: una pantalla que no es la de este equipo no ajusta nada ni recibe la ficha de paquetes', async () => {
  type Hello = { roomCode: string; packToken: string };
  const lan = Object.values(networkInterfaces())
    .flat()
    .find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
  const probe = async (url: string, origin?: string) => {
    const sock = ioClient(url, { transports: ['websocket'], ...(origin ? { extraHeaders: { origin } } : {}) });
    try {
      const hello = await new Promise<Hello>((ok) => sock.emit('screen:hello', {}, (res: Hello) => ok(res)));
      // La tienda contesta solo a la pantalla local o al panel: a las demás, nada.
      const shop = await new Promise<string>((ok) => {
        const t = setTimeout(() => ok('sin respuesta'), 1500);
        sock.emit('store:list', {}, () => {
          clearTimeout(t);
          ok('contestó');
        });
      });
      return { room: hello.roomCode, token: hello.packToken, shop };
    } finally {
      sock.close();
    }
  };
  // Un programa en este equipo (sin Origin) es la pantalla local: recibe todo.
  const local = await probe('http://localhost:3001');
  expect(local.token).toMatch(/^[0-9a-f]{32}$/);
  expect(local.shop).toBe('contestó');
  // Una página web cualquiera abierta en este computador: sin ficha y sin tienda, aunque venga de 127.0.0.1.
  const web = await probe('http://localhost:3001', 'https://ejemplo.com');
  expect(web.room).toMatch(/^[A-Z0-9]{4}$/);
  expect(web.token).toBe('');
  expect(web.shop).toBe('sin respuesta');
  // Y no se mete en la sala de este equipo sin que la acepten (D-085): queda esperando.
  const owner = ioClient('http://localhost:3001', { transports: ['websocket'] });
  const intruder = ioClient('http://localhost:3001', { transports: ['websocket'], extraHeaders: { origin: 'https://ejemplo.com' } });
  try {
    const mine = await new Promise<Hello>((ok) => owner.emit('screen:hello', {}, (res: Hello) => ok(res)));
    const knocked = new Promise<{ from: string }>((ok) => owner.once('screen:knock', ok));
    const res = await new Promise<Hello & { pending?: boolean }>((ok) => intruder.emit('screen:hello', { roomCode: mine.roomCode }, ok));
    expect(res.pending).toBe(true);
    expect((await knocked).from).toBe('127.0.0.1');
    // Mientras espera, empezar un juego en esa sala no hace nada.
    intruder.emit('screen:start', 'estela', { bots: 2 });
    await new Promise((r) => setTimeout(r, 600));
    const snap = await new Promise<{ mode: string }>((ok) => {
      owner.once('room:snapshot', ok);
      owner.emit('screen:hello', { roomCode: mine.roomCode }, () => undefined);
    });
    expect(snap.mode).toBe('lobby');
  } finally {
    owner.close();
    intruder.close();
  }
  // Desde la red (la IP del wifi): igual, puede ver la sala pero no ajusta nada.
  if (lan) {
    const net = await probe(`http://${lan}:3001`);
    expect(net.token).toBe('');
    expect(net.shop).toBe('sin respuesta');
  }
});

test('latencia de RASTER: del jugador a la pantalla, p95 menor a 100 ms', async ({ browser }) => {
  // Sin otros navegadores compitiendo por el procesador: una pantalla de verdad y un jugador por socket
  // (lo mismo que manda el control). Mide servidor + red local + la pantalla dibujando.
  const { page: screen, code } = await openScreen(browser);
  await screen.evaluate(() => document.body.classList.add('fx-off'));
  const sock = ioClient('http://localhost:3001', { transports: ['websocket'] });
  try {
    const join = await new Promise<{ ok: boolean; playerId: string }>((ok) => sock.emit('player:join', { roomCode: code, name: 'Sonda' }, ok));
    expect(join.ok).toBe(true);
    await screen.waitForTimeout(1000);
    const samples: number[] = [];
    for (let i = 0; i < 30; i++) {
      const action = i % 2 ? 'left' : 'right';
      const sent = Date.now();
      sock.emit('player:input', { action, pressed: true });
      await expect
        .poll(async () => (await screenDebug(screen)).velocityChanges.some((c) => c.playerId === join.playerId && c.vx !== 0 && c.at >= sent), { intervals: [10] })
        .toBe(true);
      const change = (await screenDebug(screen)).velocityChanges.find((c) => c.playerId === join.playerId && c.vx !== 0 && c.at >= sent)!;
      samples.push(change.at - sent);
      sock.emit('player:input', { action, pressed: false });
      await screen.waitForTimeout(200);
    }
    samples.sort((a, b) => a - b);
    const p95 = samples[Math.floor(samples.length * 0.95)]!;
    const report = `latencia de RASTER: mediana ${samples[samples.length >> 1]} ms, p95 ${p95} ms, máx ${samples.at(-1)} ms`;
    console.log(report);
    test.info().annotations.push({ type: 'latencia', description: report });
    expect(p95).toBeLessThan(100);
  } finally {
    sock.close();
    await screen.context().close();
  }
});

test('Unirme (D-086): el celular busca otro RASTER del wifi y entra a su sala sin QR', async ({ browser }) => {
  const { code } = await openScreen(browser);
  // /buscar solo contesta a la pantalla de este equipo; una página ajena no lo puede usar.
  const ajena = await fetch('http://localhost:3001/buscar', { headers: { origin: 'https://ejemplo.com' } });
  expect(ajena.status).toBe(403);
  const ctx = await newCtx(browser, { viewport: { width: 1366, height: 768 } });
  const phone = await ctx.newPage();
  // En esta red no hay otro RASTER: se simula uno que tiene abierta la sala de la otra pantalla.
  await phone.route('**/buscar', (r) =>
    r.fulfill({ json: [{ host: '192.168.1.99', rooms: [code], joins: [{ room: code, url: `${CONTROLLER}/?sala=${code}` }] }] }),
  );
  await phone.goto(`${SCREEN}/?unirse`);
  await expect(phone.getByTestId('home')).toBeVisible();
  // La fila chica del Inicio sigue cabiendo con Unirme.
  const join = phone.getByTestId('home-join');
  await expect(join).toBeVisible();
  const box = (await join.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(1366);
  expect(box.y + box.height).toBeLessThanOrEqual(768);
  await join.click();
  const pick = phone.getByTestId('join-pick');
  await expect(pick).toContainText('¿A qué sala entras?');
  await expect(pick).toContainText(`Sala ${code}`);
  await expect(pick).toContainText('192.168.1.99');
  await phone.keyboard.press('Enter');
  await expect(phone).toHaveURL(`${CONTROLLER}/?sala=${code}`);
  await joinAs(phone, 'Sin QR');
  await ctx.close();
});

test('prueba de retraso desde el panel del operador (Modo Fiesta)', async ({ browser }) => {
  test.setTimeout(90_000);
  const { page: screen, code } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  await expect(op.getByTestId('op-title')).toHaveText('Sala de espera');
  if (await op.locator('#room-select').isVisible()) await op.locator('#room-select').selectOption(code);
  else await expect(op.getByTestId('op-room')).toHaveText(code);
  const a = await openController(browser, code, 'Mesa Uno');
  await op.getByTestId('op-lag-test').click();
  await expect(op.getByTestId('op-lag-test')).toHaveAttribute('aria-pressed', 'true');
  const lag = screen.getByTestId('lagtest');
  await expect(lag).toBeVisible();
  await a.keyboard.press('ArrowRight');
  await expect(screen.getByTestId('lagtest-count')).toHaveText('1');
  await expect(lag).toContainText('Mesa Uno');
  await op.getByTestId('op-lag-test').click();
  await expect(lag).toBeHidden();
});

test('prueba de retraso: el cuadro salta con el celular y con el teclado, y mide lo de RASTER', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await newCtx(browser, { viewport: { width: 1920, height: 1080 } });
  try {
    const screen = await ctx.newPage();
    await screen.goto(`${SCREEN}/?modo=consola&retraso`);
    const lag = screen.getByTestId('lagtest');
    await expect(lag).toBeVisible();
    await expect(screen.locator('#console-qr')).toHaveAttribute('data-url', /[?&]sala=[A-Z0-9]{4}&casa=1$/);
    const code = (await screen.getByTestId('console-code').textContent())!.trim();
    const phone = await (await newCtx(browser, PHONE)).newPage();
    await phone.goto(`${CONTROLLER}/?sala=${code}&casa=1`);
    await joinAs(phone, 'Cel');
    const box = screen.getByTestId('lagtest-box');
    await phone.keyboard.press('ArrowRight');
    await expect(screen.getByTestId('lagtest-count')).toHaveText('1');
    await expect(box).toHaveClass(/is-right/);
    await expect(lag).toContainText('Celular de Cel');
    await screen.keyboard.press('KeyZ');
    await expect(screen.getByTestId('lagtest-count')).toHaveText('2');
    await expect(box).not.toHaveClass(/is-right/);
    // Lo que mide RASTER por su lado: cuadros por segundo y la ida y vuelta con el servidor.
    await expect(lag).toContainText('cuadros/s');
    await expect(lag).toContainText(/\d+ ms/);
    await screen.keyboard.press('Escape');
    await expect(lag).toBeHidden();
    await expect(screen.getByTestId('console')).toBeVisible();
  } finally {
    await ctx.close();
  }
});

// ─── Con un amigo por VPN (D-074): una segunda pantalla entra a la sala por otra red ───

/** Proxy TCP que atrasa cada sentido `ms` (simula la VPN entre dos casas). Devuelve su puerto. */
async function laggyProxy(ms: number): Promise<{ port: number; close: () => void }> {
  const net = await import('node:net');
  const sockets = new Set<import('node:net').Socket>();
  const server = net.createServer((client) => {
    const up = net.connect(3001, '127.0.0.1');
    sockets.add(client).add(up);
    const pipe = (from: import('node:net').Socket, to: import('node:net').Socket) => {
      from.on('data', (chunk) => setTimeout(() => to.writable && to.write(chunk), ms));
      from.on('close', () => setTimeout(() => to.destroy(), ms));
      from.on('error', () => to.destroy());
    };
    pipe(client, up);
    pipe(up, client);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const port = (server.address() as import('node:net').AddressInfo).port;
  return {
    port,
    close: () => {
      for (const s of sockets) s.destroy();
      server.close();
    },
  };
}

test('con un amigo por VPN: su pantalla entra a la sala con 60 ms de atraso, mide la red y su teclado juega TRAZO', async ({ browser }) => {
  test.setTimeout(120_000);
  const { page: host, code } = await openScreen(browser);
  const proxy = await laggyProxy(60);
  try {
    const ctx = await newCtx(browser, { viewport: { width: 1366, height: 768 } });
    const guest = await ctx.newPage();
    // Una sala que no existe: avisa y no crea otra.
    await guest.goto(`${SCREEN}/?modo=consola&servidor=127.0.0.1:${proxy.port}&sala=ZZZZ`);
    await expect(guest.locator('#status')).toContainText('No está la sala ZZZZ', { timeout: 25_000 });
    // La sala del anfitrión: espera a que el anfitrión la deje entrar (D-085).
    await guest.goto(`${SCREEN}/?modo=consola&servidor=127.0.0.1:${proxy.port}&sala=${code}`);
    await expect(guest.locator('#status')).toContainText('Esperando que el anfitrión', { timeout: 25_000 });
    const knock = host.getByTestId('knock');
    await expect(knock).toBeVisible();
    await expect(host.getByTestId('knock-from')).toHaveText('127.0.0.1');
    await host.keyboard.press('Enter');
    await expect(knock).toBeHidden();
    // Entra, y el letrero dice a quién y cuánto tarda (ida y vuelta, unos 120 ms).
    const roomOf = (p: Page) => p.evaluate(() => (window as unknown as { __raster: { ready: boolean; roomCode: string } }).__raster.roomCode);
    await expect.poll(() => roomOf(guest), { timeout: 25_000 }).toBe(code);
    // Si se recarga (o se corta la VPN), vuelve a entrar sola: el anfitrión no tiene que aceptarla otra vez.
    await guest.reload();
    await expect.poll(() => roomOf(guest), { timeout: 25_000 }).toBe(code);
    await expect(knock).toBeHidden();
    const badge = guest.getByTestId('net-badge');
    await expect(badge).toContainText('Conectado a 127.0.0.1');
    await expect.poll(async () => Number((await badge.textContent())?.match(/(\d+) ms/)?.[1] ?? 0), { timeout: 10_000 }).toBeGreaterThanOrEqual(100);
    // La remota no ofrece "Con un amigo" (ya es la de un amigo).
    await expect(guest.locator('.game-card[data-id="amigo"]')).toHaveCount(0);

    // Su teclado entra y empieza TRAZO en la sala del anfitrión.
    await seek(guest.locator('.game-card.is-sel'), 'trazo', () => guest.keyboard.press('ArrowRight'));
    await guest.keyboard.press('Enter');
    await expect(guest.getByTestId('lineup-kb-0')).toHaveClass(/is-in/, { timeout: 10_000 });
    await guest.keyboard.press('Enter');
    await expect(guest.getByTestId('montaje-pick')).toBeVisible();
    await guest.keyboard.press('Enter');
    await expect(guest.getByTestId('mode-cards')).toBeVisible();
    await guest.keyboard.press('Enter');
    type Dbg = { frames: number; heroes: { x: number }[] };
    const dbg = (p: Page) => p.evaluate(() => (window as unknown as { __trazo: Dbg }).__trazo);
    await expect.poll(async () => (await dbg(guest)).frames, { timeout: 15_000 }).toBeGreaterThan(0);
    // La misma partida en las dos pantallas: el anfitrión también la dibuja.
    await expect.poll(async () => (await dbg(host)).frames, { timeout: 15_000 }).toBeGreaterThan(0);
    const x0 = (await dbg(host)).heroes[0]!.x;
    await guest.keyboard.down('ArrowRight');
    await guest.waitForTimeout(900);
    await guest.keyboard.up('ArrowRight');
    // El monito del amigo camina en la pared del anfitrión.
    await expect.poll(async () => (await dbg(host)).heroes[0]!.x > x0 + 40, { timeout: 8000 }).toBe(true);
    await ctx.close();
  } finally {
    proxy.close();
  }
});

test('con un amigo por VPN: la tarjeta del catálogo muestra cómo entrar y el formulario arma la dirección', async ({ browser }) => {
  const ctx = await newCtx(browser, { viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready), { timeout: 25_000 }).toBe(true);
  await page.locator('.game-card[data-id="amigo"]').click();
  const panel = page.getByTestId('vpn-panel');
  await expect(panel).toBeVisible();
  // Este equipo no tiene VPN en las pruebas: explica qué instalar. (Si la tiene, sale la dirección.)
  await expect(panel.getByTestId('vpn-host')).toContainText(/Tailscale|sala/);
  await panel.getByTestId('vpn-server').fill('100.101.5.9');
  await panel.getByTestId('vpn-room').fill('ab');
  await panel.getByRole('button', { name: 'Entrar' }).click();
  await expect(panel.getByTestId('vpn-error')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await ctx.close();
});

test('Mi tarjeta (D-067): se arma en el celular antes de entrar, la pared la anuncia y la sala la usa', async ({ browser }) => {
  test.setTimeout(90_000);
  const { page: screen, code } = await openScreen(browser);
  const ctx = await newCtx(browser, PHONE);
  const pad = await ctx.newPage();
  await pad.goto(`${CONTROLLER}/?sala=${code}`);
  // Antes de entrar: avatar de muestra y marco.
  await pad.getByTestId('card-open-join').click();
  const panel = pad.getByTestId('card-panel');
  await expect(panel).toBeVisible();
  await panel.getByTestId('card-sample-robot').click();
  await panel.getByTestId('card-tab-estilo').click();
  await panel.getByTestId('card-frame-escalera').click();
  await expect(panel.getByTestId('card-frame-escalera')).toHaveAttribute('aria-pressed', 'true');
  await panel.getByTestId('card-done').click();
  await expect(panel).toBeHidden();
  await joinAs(pad, 'Ana');
  // La pared la anuncia al entrar y la tiene validada.
  await expect(screen.getByTestId('card-announce')).toBeVisible({ timeout: 10_000 });
  type Cards = Record<string, { avatar: string; frame: string; font: string }>;
  const cards = () => screen.evaluate(() => (window as unknown as { __raster: { cards: Cards } }).__raster.cards);
  await expect.poll(async () => Object.values(await cards()).map((c) => c.frame), { timeout: 10_000 }).toEqual(['escalera']);
  const robot = Object.values(await cards())[0]!.avatar;
  expect(robot).toMatch(/^[0-4]{144}$/);
  // En la sala: cambiar la letra y pintar una celda. La pared se entera.
  await pad.getByTestId('card-open').click();
  await panel.getByTestId('card-tab-estilo').click();
  await panel.getByTestId('card-font-pixel').click();
  await panel.getByTestId('card-tab-avatar').click();
  const grid = panel.getByTestId('card-grid');
  const box = (await grid.boundingBox())!;
  await pad.mouse.click(box.x + 3, box.y + 3); // celda (0, 0), vacía en el robot: se pinta
  await panel.getByTestId('card-done').click();
  await expect.poll(async () => Object.values(await cards())[0]!.font, { timeout: 10_000 }).toBe('pixel');
  await expect.poll(async () => Object.values(await cards())[0]!.avatar[0], { timeout: 10_000 }).toBe('1');
  // El anuncio se va solo y no vuelve por cambiar la tarjeta.
  await expect(screen.getByTestId('card-announce')).toBeHidden({ timeout: 10_000 });
  await ctx.close();
});

test('Insignias (D-099): el celular guarda su llave, recibe la insignia nueva, la pone a la vista y la pared solo muestra lo que dio el servidor', async ({ browser }) => {
  test.setTimeout(90_000);
  const { page: screen, code } = await openScreen(browser);
  const ctx = await newCtx(browser, PHONE);
  const pad = await ctx.newPage();
  await pad.goto(`${CONTROLLER}/?sala=${code}`);
  await joinAs(pad, 'Ana');
  // Al entrar ya tiene su llave de 32 hexadecimales.
  await expect.poll(() => pad.evaluate(() => localStorage.getItem('raster.badgeKey'))).toMatch(/^[a-f0-9]{32}$/);
  // El servidor le avisa que ganó "Juntos contra la máquina" (se finge la llegada del aviso).
  await pad.evaluate(() => {
    type Handler = (b: unknown) => void;
    const sock = (window as unknown as { __rasterSocket: () => { listeners: (e: string) => Handler[] } }).__rasterSocket();
    for (const h of sock.listeners('player:badges')) h({ owned: ['juntos'], earned: 'juntos' });
  });
  await expect(pad.getByTestId('badge-toast')).toContainText('Juntos contra la máquina');
  // En "Mi tarjeta" la tiene y la pone a la vista.
  await pad.getByTestId('card-open').click();
  const panel = pad.getByTestId('card-panel');
  await panel.getByTestId('card-tab-insignias').click();
  const badge = panel.getByTestId('card-badge-juntos');
  await expect(badge).toContainText('La tienes');
  await expect(panel.getByTestId('card-badge-cumbre')).not.toHaveAttribute('role', 'button');
  await badge.click();
  await expect(badge).toHaveAttribute('aria-pressed', 'true');
  await panel.getByTestId('card-done').click();
  // La pared no la muestra: este RASTER no se la dio de verdad (el servidor manda).
  type Cards = Record<string, { badges: string[] }>;
  const cards = () => screen.evaluate(() => (window as unknown as { __raster: { cards: Cards } }).__raster.cards);
  await expect.poll(async () => Object.values(await cards()).length, { timeout: 10_000 }).toBe(1);
  expect(Object.values(await cards())[0]!.badges).toEqual([]);
  await ctx.close();
});

test('ORUGA: cada uno arma su tanque (celular en la sala, teclado en "¿Quién juega?") y la pantalla lo dibuja así', async ({ browser }) => {
  test.setTimeout(120_000);
  const { page: screen, code } = await openScreen(browser);
  const pad = await openController(browser, code, 'Mesa 1');
  // En la sala, el celular tiene "Tu tanque": casco siguiente (Cuña).
  await pad.getByTestId('tank-open').click();
  await expect(pad.getByTestId('tank-panel')).toBeVisible();
  await expect(pad.getByTestId('tank-value-hull')).toHaveText('Clásico');
  await pad.getByTestId('tank-next-hull').click();
  await expect(pad.getByTestId('tank-value-hull')).toHaveText('Cuña');
  await pad.getByRole('button', { name: 'Listo' }).click();
  await expect(pad.getByTestId('tank-panel')).toBeHidden();

  // Un jugador con el teclado en la consola: en "¿Quién juega?" de ORUGA la cruz arma su tanque.
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const local = await ctx.newPage();
  await local.goto(`${SCREEN}/?modo=consola`);
  await expect.poll(() => local.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready), { timeout: 25_000 }).toBe(true);
  const picked = local.locator('.game-card.is-sel');
  for (let k = 0; k < 8 && (await picked.getAttribute('data-id')) !== 'oruga'; k++) await local.keyboard.press('ArrowRight');
  await expect(picked).toHaveAttribute('data-id', 'oruga');
  await local.keyboard.press('Enter');
  const card = local.getByTestId('lineup-kb-0');
  await expect(card).toHaveClass(/is-in/);
  await expect(card.getByTestId('lineup-tank-part')).toContainText('Casco: Clásico');
  await local.keyboard.press('ArrowRight');
  await local.keyboard.press('ArrowRight');
  await expect(card.getByTestId('lineup-tank-part')).toContainText('Casco: Cúpula');
  await local.keyboard.press('ArrowDown');
  await expect(card.getByTestId('lineup-tank-part')).toContainText('Cañón: Recto');
  await local.keyboard.press('Enter');
  await expect(local.getByTestId('mode-cards')).toBeVisible();
  await local.keyboard.press('Enter'); // "¿Cómo juegan?": el primero
  await expect(local.getByRole('dialog', { name: '¿Qué tan difíciles los bots?' })).toBeVisible();
  await local.keyboard.press('Enter'); // Normal, que viene elegido

  type Dbg = { frames: number; tanks: { id: string; hull: number }[] };
  const dbg = () => local.evaluate(() => (window as unknown as { __oruga: Dbg }).__oruga);
  await expect.poll(async () => (await dbg()).tanks.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
  // El del teclado sale con cúpula (2).
  await expect.poll(async () => (await dbg()).tanks.map((t) => t.hull).sort(), { timeout: 10_000 }).toContain(2);
  await ctx.close();
  void screen;
});

test('celular en "Jugar": el mando táctil elige TRAZO, entra, camina y Salir vuelve al catálogo', async ({ browser }) => {
  test.setTimeout(60_000);
  const ctx = await newCtx(browser, { viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola&tactil=1`);
  await expect(page.getByTestId('console')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
  // En el catálogo se toca la tarjeta (el mando no tapa nada); aparece en "¿Quién juega?".
  const pad = page.getByTestId('touch-pad');
  await expect(pad).toBeHidden();
  // Un dedo: apretar (y soltar) en un punto de la cruz o en un botón.
  const dpad = page.getByTestId('touch-dpad');
  type Target = ReturnType<typeof page.locator>;
  // Se suelta en el mismo punto aunque el botón ya se haya escondido (Salir vuelve al catálogo).
  const finger = async (target: Target, dx: number, dy: number, down: boolean) => {
    const box = (await target.boundingBox())!;
    const at = { clientX: box.x + box.width / 2 + dx * box.width, clientY: box.y + box.height / 2 + dy * box.height };
    await target.dispatchEvent(down ? 'pointerdown' : 'pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, ...at });
  };
  const tap = (target: Target) =>
    target.evaluate((el) => {
      const init = { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true };
      el.dispatchEvent(new PointerEvent('pointerdown', init));
      el.dispatchEvent(new PointerEvent('pointerup', init));
    });
  await page.locator('.game-card[data-id="trazo"]').tap();
  // Quien toca es quien juega: si está solo no se le pregunta quién juega (D-190), y los menús se tocan sin el mando encima (D-179).
  await expect(page.getByTestId('mode-cards')).toBeVisible();
  await expect(page.getByTestId('lineup-start')).toBeHidden();
  await expect(dpad).toBeHidden();
  await expect(page.getByTestId('touch-back')).toBeVisible();
  await page.locator('.mode-card').first().tap(); // juntos contra las sombras
  await expect(page.getByTestId('mode-cards')).toBeHidden();
  await expect(dpad).toBeVisible();
  type Dbg = { frames: number; heroes: { x: number }[] };
  const dbg = () => page.evaluate(() => (window as unknown as { __trazo: Dbg }).__trazo);
  await expect.poll(async () => (await dbg()).frames, { timeout: 8000 }).toBeGreaterThan(0);
  await expect(page.getByTestId('touch-a')).toContainText('saltar');
  const x0 = (await dbg()).heroes[0]!.x;
  await finger(dpad, 0.4, 0, true); // mantener la derecha
  await expect.poll(async () => (await dbg()).heroes[0]!.x !== x0).toBe(true);
  await finger(dpad, 0.4, 0, false);
  await tap(page.locator('.touch-small[data-btn="select"]'));
  await expect(page.locator('.trazo')).toBeHidden();
  await expect(page.locator('.game-card.is-sel')).toBeVisible();
  await expect(pad).toBeHidden();
  // En vertical pide girar el celular; "Seguir así" lo deja.
  await page.setViewportSize({ width: 412, height: 915 });
  await expect(page.getByTestId('touch-turn')).toBeVisible();
  await page.getByTestId('touch-turn-skip').tap();
  await expect(page.getByTestId('touch-turn')).toBeHidden();
  await ctx.close();
});

test('ORUGA solo: entran dos bots que apuntan y disparan sin que nadie los toque', async ({ browser }) => {
  test.setTimeout(60_000);
  const ctx = await newCtx(browser, { viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola`);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
  type Dbg = { phase: string; tanks: { id: string }[]; shots: number };
  const dbg = () => page.evaluate(() => (window as unknown as { __oruga: Dbg }).__oruga);
  await seek(page.locator('.game-card.is-sel'), 'oruga', () => page.keyboard.press('ArrowRight'));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('lineup-hero')).toContainText('TANKS TANKS');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('mode-cards')).toContainText('Contra dos bots');
  await page.keyboard.press('Enter'); // "¿Cómo juegan?": contra dos bots
  await expect(page.getByRole('dialog', { name: '¿Qué tan difíciles los bots?' })).toBeVisible();
  await page.keyboard.press('Enter'); // Normal, que viene elegido
  await expect(page.locator('.oruga')).toBeVisible();
  await expect.poll(async () => (await dbg()).tanks.length, { timeout: 8000 }).toBe(3);
  expect((await dbg()).tanks.filter((t) => t.id.startsWith('bot-'))).toHaveLength(2);
  // Nadie toca nada: igual hay disparos (los de los bots).
  await expect.poll(async () => (await dbg()).shots, { timeout: 15_000 }).toBeGreaterThan(0);
  await ctx.close();
});

test('Tu lugar en números: el panel cuenta los celulares que entran, sin nombres', async ({ browser }) => {
  test.setTimeout(120_000);
  const { page: screen, code } = await openScreen(browser);
  const op = await openOperator(browser, operatorKey());
  const venue = op.getByTestId('op-venue');
  await expect(venue).toBeVisible({ timeout: 15_000 });
  const people = async () => {
    await op.getByTestId('op-venue-refresh').click();
    const txt = (await op.getByTestId('op-venue-totals').textContent().catch(() => '')) ?? '';
    return Number(/Personas(\d+)/.exec(txt)?.[1] ?? 0);
  };
  const before = await people();
  const ctx = await newCtx(browser, PHONE);
  const pad = await ctx.newPage();
  await pad.goto(`${CONTROLLER}/?sala=${code}`);
  await joinAs(pad, 'Numeros');
  await expect.poll(people, { timeout: 10_000 }).toBe(before + 1);
  // 30 noches también responde, y el archivo no guarda el nombre.
  await op.getByTestId('op-venue-30').click();
  await expect(op.getByTestId('op-venue-30')).toHaveAttribute('aria-pressed', 'true');
  await expect(op.getByTestId('op-venue-totals')).toContainText('Personas');
  expect(readFileSync('.raster/estadisticas.json', 'utf8')).not.toContain('Numeros');
  await ctx.close();
  await op.context().close();
  await screen.context().close();
});

test('Música (D-108): F2 abre el panel, se busca, suena, y el operador la maneja desde su celular', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await newCtx(browser, { viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola&silencio`);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready), { timeout: 20_000 }).toBe(true);
  // Sin abrir la música, Sonora ni arranca.
  await expect(page.getByTestId('music-frame')).toHaveCount(0);
  await page.keyboard.press('F2');
  const panel = page.getByTestId('music-panel');
  await expect(panel).toBeVisible();
  await expect(page.getByTestId('music-title')).toHaveText('Nada sonando', { timeout: 15_000 });
  // Lo que se escribe no le llega al catálogo (la T abría la Tienda).
  await page.getByTestId('music-q').click();
  await page.keyboard.type('tonta');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('store')).toBeHidden();
  const songs = page.getByTestId('music-songs').locator('button');
  await expect(songs).toHaveCount(3);
  await expect(songs.first()).toBeFocused();
  await page.screenshot({ path: '.tmp/musica-lista.png' });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('music-title')).toHaveText('tonta 2');
  await expect(page.getByTestId('music-play')).toHaveAttribute('aria-label', 'Pausa');
  // Sin internet lo dice, y lo que suena sigue.
  await page.getByTestId('music-q').fill('falla');
  await page.getByTestId('music-go').click();
  await expect(panel).toContainText('Revisa que haya internet');
  await expect(page.getByTestId('music-title')).toHaveText('tonta 2');
  // Sonora entera, y de vuelta.
  await page.getByTestId('music-show').click();
  await expect(page.frameLocator('[data-testid="music-frame"]').getByRole('heading')).toBeVisible();
  await expect(panel).toBeHidden();
  await page.getByTestId('music-back').click();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.getByTestId('console')).toBeVisible(); // Esc cerró la música, no el catálogo

  const op = await openOperator(browser, operatorKey());
  await expect(op.getByTestId('op-music')).toBeVisible({ timeout: 15_000 });
  if (await op.getByTestId('op-music-open').isVisible()) await op.getByTestId('op-music-open').click();
  await expect(op.getByTestId('op-music-now')).toHaveText('tonta 2 · Artista 2', { timeout: 15_000 });
  await op.getByTestId('op-music-play').click();
  await expect(op.getByTestId('op-music-play')).toHaveText('Seguir');
  await op.getByTestId('op-music-q').fill('salsa');
  await op.getByTestId('op-music-put').click();
  await expect(op.getByTestId('op-music-now')).toHaveText('salsa 1 · Artista 1');
  // Con el panel cerrado, en la pared sale el aviso de la canción nueva.
  await expect(page.getByTestId('music-toast')).toContainText('salsa 1');
  await op.context().close();
  await ctx.close();
});

test('Música desde el operador sin haberla abierto en la pantalla: la enciende él', async ({ browser }) => {
  test.setTimeout(60_000);
  const ctx = await newCtx(browser, { viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola&silencio`);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready), { timeout: 20_000 }).toBe(true);
  const op = await openOperator(browser, operatorKey());
  await expect(op.getByTestId('op-music-status')).toContainText('viene con RASTER', { timeout: 15_000 });
  await op.getByTestId('op-music-open').click();
  await expect(op.getByTestId('op-music-status')).toContainText('Nada sonando', { timeout: 20_000 });
  await expect(page.getByTestId('music-panel')).toBeHidden(); // la pared sigue limpia
  await op.context().close();
  await ctx.close();
});

test('Tienda a la vista: botón arriba del Catálogo, Y en el mando y T en el teclado', async ({ browser }) => {
  const ctx = await newCtx(browser, { viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  try {
    await page.goto(`${SCREEN}/?modo=consola&silencio`);
    await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
    const store = page.getByTestId('store');
    // El botón se ve sin bajar, aunque la tarjeta de la Tienda quede abajo.
    const btn = page.getByTestId('console-store');
    await expect(btn).toBeInViewport();
    await btn.click();
    await expect(store).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(store).toBeHidden();
    // T en el teclado.
    await page.keyboard.press('KeyT');
    await expect(store).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(store).toBeHidden();
    await expect(page.getByTestId('console')).toContainText('Y o T: Tienda');
  } finally {
    await ctx.close();
  }
});

test('Tienda (D-097): Sonora sale como app que viene con RASTER y "Abrir" lleva a la música', async ({ browser }) => {
  const ctx = await newCtx(browser, { viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  await page.goto(`${SCREEN}/?modo=consola&silencio`);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __raster: { ready: boolean } }).__raster.ready)).toBe(true);
  const games = page.getByTestId('console-games');
  await games.locator('li', { hasText: 'Tienda' }).click();
  const store = page.getByTestId('store');
  await expect(store).toBeVisible();
  // Sonora web viene dentro de RASTER (D-108): "Abrir" cierra la tienda y abre el panel.
  const row = page.getByTestId('store-item-sonora');
  await expect(row).toContainText('Sonora');
  await expect(row).toContainText('viene con RASTER');
  await expect(page.getByTestId('store-main-sonora')).toHaveText('Abrir');
  await page.getByTestId('store-main-sonora').click();
  await expect(store).toBeHidden();
  await expect(page.getByTestId('music-panel')).toBeVisible();
  await ctx.close();
});
