// La web ya compilada (dist/landing), sin servidor: que /jugar/ abra, que cada juego del catálogo
// arranque, se mueva y deje volver, y que nada falle por el camino. Correr con `pnpm test:web`.
import { expect, test, type Locator, type Page } from '@playwright/test';

const HOME = 'http://localhost:4180';
const GAMES = ['derrape', 'pulso', 'estela', 'trazo', 'oruga', 'apagon', 'paseo-de-noche', 'risco'] as const;
const OWN: readonly string[] = ['estela', 'trazo', 'oruga'];
/** Esto solo lo da el programa instalado; el juego pregunta y sigue sin él. */
const OPTIONAL = [/\/youtube\/estado$/, /\/espacio$/, /localhost:4180\/sala\/abiertas$/];

function watch(page: Page): string[] {
  const bad: string[] = [];
  page.on('pageerror', (e) => bad.push(`error: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400 && !OPTIONAL.some((o) => o.test(r.url()))) bad.push(`${r.status()} ${r.url()}`);
  });
  return bad;
}

async function openCatalog(page: Page): Promise<void> {
  await page.goto(`${HOME}/jugar/`);
  await expect(page.getByTestId('home')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('home-consola').evaluate((el: HTMLElement) => el.click());
  await expect(page.getByTestId('console')).toBeVisible();
}

/** Una captura rápida y chica (la de Playwright espera a que la página se quede quieta). */
async function shot(page: Page): Promise<string> {
  const cdp = await page.context().newCDPSession(page);
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 40, clip: { x: 200, y: 100, width: 960, height: 560, scale: 0.4 } });
  await cdp.detach();
  return data;
}

test.use({ viewport: { width: 1366, height: 768 } });

/** Los avisos (D-181) salen de la nube: aquí se ponen a mano, para no depender de lo que haya publicado. */
const setNotices = (page: Page, rows: object[]): Promise<void> => page.route('**/rest/v1/app_notices*', (r) => r.fulfill({ json: rows, headers: { 'access-control-allow-origin': '*' } }));
const NOTICE = { id: 'a1', kind: 'aviso', app: 'raster', place: 'todas', title: 'Este sábado hay copa', body: 'A las 8 en DAKART.', link: 'https://rastermamut.pages.dev/', up_to: '', ends_at: null };
test.beforeEach(async ({ page }) => {
  await page.route('**/pulso/nube.json', (r) => r.fulfill({ json: { url: 'https://nube.example', key: 'publica' } }));
  await setNotices(page, []);
});

test('los avisos: se leen una vez, y un cierre no deja entrar hasta que lo retiran (D-181)', async ({ page }) => {
  const box = page.getByTestId('notice');
  await setNotices(page, [NOTICE, { ...NOTICE, id: 'viejos', kind: 'cierre', title: 'Actualiza', up_to: '9.9.9' }]);
  await page.goto(`${HOME}/jugar/`);
  await expect(box).toBeVisible({ timeout: 20_000 });
  await expect(box).toContainText('Este sábado hay copa');
  await expect(box).toContainText('A las 8 en DAKART.');
  await page.screenshot({ path: '.tmp/aviso.png' });
  await page.keyboard.press('Enter');
  await expect(box).toBeHidden();
  await page.reload();
  await expect(page.getByTestId('home-consola')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1500);
  await expect(box).toBeHidden(); // ya se leyó, y el de versiones viejas no es para la web

  // Un solo juego cerrado: los demás siguen.
  await setNotices(page, [{ ...NOTICE, id: 'b2', kind: 'cierre', app: 'derrape', title: 'DAKART está en arreglos', link: '' }]);
  await page.reload();
  await page.getByTestId('home-consola').click({ timeout: 20_000 });
  await page.locator('#console-games li[data-id="derrape"]').click();
  await expect(box).toContainText('DAKART está en arreglos');
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await page.locator('#console-games li[data-id="estela"]').click();
  await expect(box).toBeHidden();

  // Todo cerrado: ni Escape ni un clic lo saltan; se abre al retirarlo.
  await setNotices(page, [{ ...NOTICE, id: 'c3', kind: 'cierre', title: 'RASTER está en arreglos', link: '' }]);
  await page.reload();
  await expect(box).toContainText('RASTER está en arreglos', { timeout: 20_000 });
  await page.keyboard.press('Escape');
  await expect(box).toBeVisible();
  await page.screenshot({ path: '.tmp/cierre.png' });
  await page.getByTestId('home-consola').evaluate((el: HTMLElement) => el.click());
  await expect(page.getByTestId('console')).toBeHidden();
  await setNotices(page, []);
  await box.getByText('Revisar otra vez').click();
  await expect(box).toBeHidden();
});

test('el catálogo de la web trae sus juegos y no ofrece lo que ahí no hay', async ({ page }) => {
  const bad = watch(page);
  await openCatalog(page);
  await expect(page.locator('#console-games li')).toHaveCount(GAMES.length);
  const ids = await page.locator('#console-games li').evaluateAll((l) => l.map((x) => (x as HTMLElement).dataset.id));
  expect(ids).toEqual([...GAMES]);
  // DAKART a lo grande y con "Nuevo"; los demás, en producción.
  await expect(page.locator('#console-games li.is-lead')).toContainText('Nuevo');
  await expect(page.locator('#console-games li', { hasText: 'En producción' })).toHaveCount(GAMES.length - 1);
  await expect(page.locator('#console-games li.is-sel')).toHaveAttribute('data-id', 'derrape');
  // La barra para bajar está desde que se entra, y al final vuelve arriba.
  const more = page.getByTestId('console-more');
  await expect(more).toBeVisible();
  await expect(more).toContainText('Más juegos');
  await more.click();
  await expect(more).toContainText('Volver arriba');
  await more.click();
  await expect(more).toContainText('Más juegos');
  // Cada tarjeta con su dibujo, no con la letra de relleno.
  await expect(page.locator('#console-games .game-cover.has-art')).toHaveCount(GAMES.length);
  await expect(page.getByTestId('console-store')).toBeHidden();
  await expect(page.locator('.console-hint')).not.toContainText('Tienda');
  await page.screenshot({ path: '.tmp/web-catalogo.png' });
  expect(bad).toEqual([]);
});

test('Con amigos separa jugar en línea de jugar en este dispositivo', async ({ page }) => {
  const bad = watch(page);
  await page.goto(`${HOME}/jugar/`);
  await page.getByTestId('home-amigos').click({ timeout: 30_000 });
  await expect(page.getByTestId('amigos-linea')).toContainText('Con internet');
  await expect(page.getByTestId('amigos-aqui')).toContainText('Sin internet');
  await expect(page.getByTestId('amigos-vpn')).toBeHidden();
  // Sin internet: solo los que se juegan entre varios aquí mismo.
  await page.getByTestId('amigos-aqui').click();
  await expect(page.locator('#console-title')).toHaveText('En este dispositivo');
  const ids = await page.locator('#console-games li').evaluateAll((l) => l.map((x) => (x as HTMLElement).dataset.id));
  expect(ids).toEqual(['derrape', 'estela', 'trazo', 'oruga']);
  await page.keyboard.press('Escape');
  // Por "Jugar" vuelven todos.
  await page.getByTestId('home-consola').click();
  await expect(page.locator('#console-games li')).toHaveCount(GAMES.length);
  await page.keyboard.press('Escape');
  // En línea: DAKART abre directo en sus salas, no en la portada.
  await page.getByTestId('home-amigos').click();
  await page.getByTestId('amigos-linea').click();
  await expect(page.frameLocator('#guest').locator('#menu')).toContainText('Multijugador', { timeout: 30_000 });
  await expect(page.frameLocator('#guest').locator('#menu')).toContainText('Crear sala');
  expect(bad).toEqual([]);
});

for (const id of GAMES) {
  test(`${id}: arranca, se mueve y deja volver al catálogo`, async ({ page }) => {
    const bad = watch(page);
    await openCatalog(page);
    await page.locator(`#console-games li[data-id="${id}"]`).evaluate((el: HTMLElement) => el.click());
    // Los propios preguntan quién juega (y algunos, el modo o los bots): Enter hasta entrar.
    if (OWN.includes(id)) {
      await expect
        .poll(
          async () => {
            await page.keyboard.press('Enter');
            await page.waitForTimeout(400);
            return page.getByTestId('console').isVisible();
          },
          { timeout: 15_000 },
        )
        .toBe(false);
    } else {
      await expect(page.getByTestId('console')).toBeHidden({ timeout: 10_000 });
      await page.waitForTimeout(1200);
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(1500);
    const first = await shot(page);
    // Con margen: el cartel del título (3 s en STICKBRAWL) puede quedarse quieto.
    await expect.poll(async () => (await shot(page)) !== first, { message: 'la pantalla no se mueve', timeout: 6_000, intervals: [700] }).toBe(true);

    await page.keyboard.down('Escape');
    await page.waitForTimeout(1200);
    await page.keyboard.up('Escape');
    await expect(page.getByTestId('console')).toBeVisible({ timeout: 8_000 });
    expect(bad).toEqual([]);
  });
}

test('las demás páginas abren sin nada roto', async ({ page }) => {
  const bad = watch(page);
  for (const path of ['/', '/dakart/', '/apagon/', '/descargas/', '/comunidad/', '/pulso/']) {
    await page.goto(HOME + path, { waitUntil: 'load' });
    await expect(page.locator('h1').first()).toBeVisible();
  }
  expect(bad).toEqual([]);
});

test('se puede instalar, y lo que ya se abrió abre sin internet (D-180)', async ({ page, context }) => {
  await page.goto(`${HOME}/jugar/`);
  await expect(page.getByTestId('home')).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  const cdp = await context.newCDPSession(page);
  expect((await cdp.send('Page.getAppManifest')).errors).toEqual([]);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // Una ventana de prueba siempre cuenta como privada: eso no es falta de la página.
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([]);
  // Los juegos se guardan al abrirlos: DAKART con internet una vez, y después sin nada.
  const play = async (): Promise<void> => {
    await page.getByTestId('home-consola').evaluate((el: HTMLElement) => el.click());
    await page.locator('#console-games li[data-id="derrape"]').evaluate((el: HTMLElement) => el.click());
    await expect(page.frameLocator('#guest').locator('#menu .row').first()).toBeVisible({ timeout: 20_000 });
  };
  await page.reload();
  await expect(page.getByTestId('home-consola')).toBeVisible({ timeout: 20_000 });
  await play();
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('home-consola')).toBeVisible({ timeout: 20_000 });
  await play();
});

test.describe('en un celular', () => {
  test.use({ viewport: { width: 800, height: 360 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36' });
  test('la página no se corre, y DAKART trae sus controles y su salida (D-179)', async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto(`${HOME}/jugar/`);
    await expect(page.getByTestId('home')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('home-install')).toBeVisible();
    const still = (): Promise<number[]> => page.evaluate(() => [scrollX, scrollY, document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]);
    expect(await still()).toEqual([0, 0, 0, 0]);
    await page.getByTestId('home-consola').tap();
    await page.locator('#console-games li[data-id="derrape"]').tap();
    const game = page.frameLocator('#guest');
    await expect(game.locator('#menu .row').first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('touch-dpad')).toBeHidden();
    expect(await still()).toEqual([0, 0, 0, 0]);
    // El código de una sala se escribe con el teclado del celular, sin que se cuele ninguna letra al tocarlo.
    const row = (name: string): Locator => game.locator('#menu .row', { hasText: name }).first();
    // Con los dedos, "Volver" es la flecha de arriba.
    const back = game.locator('[data-tap="back"]');
    await row('MULTIJUGADOR').tap();
    await row('Entrar con código').tap();
    await row('Código').tap();
    await page.keyboard.type('CDF');
    await expect(row('Código').locator('.val')).toHaveText('C D F _ ·');
    await back.tap();
    await expect(row('Entrar con código')).toBeVisible();
    await back.tap();
    // Al correr no puede quedar la foto del menú encima de la pista (Paso 221).
    await row('Solo').tap();
    await row('Carrera libre').tap();
    await expect(game.locator('#scene')).toBeVisible();
    await row('Correr').tap();
    await expect(game.locator('body')).toHaveClass(/racing/, { timeout: 60_000 });
    await expect(game.locator('#scene')).toBeHidden();
    await game.locator('[data-tap="pause"]').tap();
    await row('Dejar la carrera').tap();
    await back.tap();
    await back.tap();
    await expect(row('Solo')).toBeVisible();
    await back.tap();
    await expect(page.getByTestId('console')).toBeVisible();
  });
});

test('DAKART y APAGÓN tienen su página, se llega desde la barra y su botón abre el juego', async ({ page }) => {
  for (const [name, path, game] of [['DAKART', '/dakart/', 'derrape'], ['APAGÓN', '/apagon/', 'apagon']] as const) {
    await page.goto(`${HOME}/`);
    await page.locator('.top-nav').getByRole('link', { name }).click();
    await expect(page).toHaveURL(HOME + path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.getByTestId('game-play').click();
    await expect(page).toHaveURL(new RegExp(`/jugar/invitados/${game}/$`));
  }
});

test('una dirección que no existe da la página de error, también desde adentro', async ({ page }) => {
  const r = await page.goto(`${HOME}/no/existe/`);
  expect(r?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aquí no hay nada proyectado');
  await expect(page.locator('.top-brand img')).toHaveJSProperty('complete', true);
  expect(await page.locator('.top-brand img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});
