// La web ya compilada (dist/landing), sin servidor: que /jugar/ abra, que cada juego del catálogo
// arranque, se mueva y deje volver, y que nada falle por el camino. Correr con `pnpm test:web`.
import { expect, test, type Page } from '@playwright/test';

const HOME = 'http://localhost:4180';
const GAMES = ['estela', 'trazo', 'oruga', 'derrape', 'paseo-de-noche', 'pulso', 'risco'] as const;
const OWN: readonly string[] = ['estela', 'trazo', 'oruga'];
/** Esto solo lo da el programa instalado; el juego pregunta y sigue sin él. */
const OPTIONAL = [/\/youtube\/estado$/, /\/espacio$/];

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

test('el catálogo de la web trae sus juegos y no ofrece lo que ahí no hay', async ({ page }) => {
  const bad = watch(page);
  await openCatalog(page);
  await expect(page.locator('#console-games li')).toHaveCount(GAMES.length);
  const ids = await page.locator('#console-games li').evaluateAll((l) => l.map((x) => (x as HTMLElement).dataset.id));
  expect(ids).toEqual([...GAMES]);
  // Cada tarjeta con su dibujo, no con la letra de relleno.
  await expect(page.locator('#console-games .game-cover.has-art')).toHaveCount(GAMES.length);
  await expect(page.getByTestId('console-store')).toBeHidden();
  await expect(page.locator('.console-hint')).not.toContainText('Tienda');
  await page.screenshot({ path: '.tmp/web-catalogo.png' });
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
  for (const path of ['/', '/descargas/', '/comunidad/', '/pulso/']) {
    await page.goto(HOME + path, { waitUntil: 'load' });
    await expect(page.locator('h1').first()).toBeVisible();
  }
  expect(bad).toEqual([]);
});
