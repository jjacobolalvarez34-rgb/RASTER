// Escenas del tráiler: node scripts/trailer/scenes.mjs [escena,escena]. Necesita
// `node dist/raster/server.mjs` en el 3001 y la landing compilada servida en el 5191. Graba en .tmp/trailer/raw.
import { launch, rec, S } from './rec.mjs';
const only = process.argv[2];
const b = await launch();
const wait = (p, ms) => p.waitForTimeout(ms);
const ready = (p) => p.waitForFunction(() => window.__raster?.ready === true, null, { timeout: 20000 });
async function catalogTo(p, rights) {
  await p.goto(S + '/?modo=consola');
  await ready(p);
  await wait(p, 800);
  for (let i = 0; i < rights; i++) { await p.keyboard.press('ArrowRight'); await wait(p, 350); }
}
async function hold(p, key, ms) { await p.keyboard.down(key); await wait(p, ms); await p.keyboard.up(key); }

const scenes = {
  landing: async (p, mark) => {
    await p.goto('http://localhost:5191/');
    mark('go'); await wait(p, 7000);
  },
  home: async (p, mark) => {
    await p.goto(S + '/');
    await p.getByTestId('home').waitFor();
    mark('home'); await wait(p, 2000);
    await p.keyboard.press('Enter');
    await p.getByTestId('console').waitFor();
    mark('catalogo'); await wait(p, 1200);
    for (let i = 0; i < 3; i++) { await p.keyboard.press('ArrowRight'); await wait(p, 1000); }
    mark('fin');
  },
  oruga: async (p, mark) => {
    await catalogTo(p, 2);
    await p.keyboard.press('Enter');
    mark('lineup'); await wait(p, 2800);
    await p.keyboard.press('Enter'); await wait(p, 1500);
    await p.keyboard.press('Enter');
    await p.locator('.oruga').waitFor({ timeout: 15000 });
    mark('juego');
    for (let i = 0; i < 6; i++) {
      await hold(p, i % 2 ? 'ArrowLeft' : 'ArrowRight', 700);
      await hold(p, 'ArrowUp', 250);
      await hold(p, 'KeyX', 700);
      await wait(p, 900);
    }
    mark('fin');
  },
  trazo: async (p, mark) => {
    await catalogTo(p, 1);
    await p.keyboard.press('Enter');
    mark('lineup'); await wait(p, 2800);
    for (let i = 0; i < 4 && !(await p.locator('.trazo').isVisible().catch(() => false)); i++) { await p.keyboard.press('Enter'); await wait(p, 1500); }
    mark('juego');
    for (let i = 0; i < 8; i++) {
      await p.keyboard.down(i % 3 === 2 ? 'ArrowLeft' : 'ArrowRight');
      await wait(p, 300); await p.keyboard.press('KeyZ'); await wait(p, 300);
      await p.keyboard.press('KeyX'); await wait(p, 300); await p.keyboard.press('KeyX');
      await p.keyboard.up(i % 3 === 2 ? 'ArrowLeft' : 'ArrowRight');
      await wait(p, 300);
    }
    mark('fin');
  },
  estela: async (p, mark) => {
    await catalogTo(p, 0);
    await p.keyboard.press('Enter');
    mark('lineup'); await wait(p, 2800);
    await p.keyboard.press('Enter');
    mark('juego'); await wait(p, 4000);
    for (let i = 0; i < 10; i++) { await hold(p, i % 2 ? 'ArrowLeft' : 'ArrowRight', 350); await wait(p, 700); }
    mark('fin');
  },
  risco: async (p, mark) => {
    await catalogTo(p, 3);
    await p.keyboard.press('Enter');
    const f = p.frameLocator('#guest');
    await f.getByRole('heading', { name: 'RISCO' }).waitFor({ timeout: 20000 });
    mark('titulo'); await wait(p, 2000);
    await p.locator('#guest').evaluate((el) => el.contentWindow.__risco.pickGame('subida'));
    await wait(p, 1200);
    await p.locator('#guest').evaluate((el) => el.contentWindow.__risco.goto(1));
    // El juego invitado lee el teclado en su propia ventana: hay que darle el foco.
    await p.locator('#guest').evaluate((el) => el.contentWindow.focus());
    await p.locator('#guest').focus();
    mark('juego');
    await wait(p, 3500);
    for (let i = 0; i < 8; i++) {
      const dir = i % 4 === 3 ? 'ArrowLeft' : 'ArrowRight';
      await p.keyboard.down(dir);
      await p.keyboard.down('KeyZ'); await wait(p, 260); await p.keyboard.up('KeyZ');
      await wait(p, 200);
      await p.keyboard.down('KeyZ'); await wait(p, 200); await p.keyboard.up('KeyZ');
      if (i % 2) { await p.keyboard.down('ArrowUp'); await p.keyboard.press('KeyX'); await p.keyboard.up('ArrowUp'); }
      await wait(p, 300);
      await p.keyboard.up(dir);
    }
    mark('fin');
  },
  // RISCO, mundo abierto: la fragua (fogatas y brasas) y la avenida (letreros y bordes de luz), D-092.
  mundo: async (p, mark) => {
    await catalogTo(p, 3);
    await p.keyboard.press('Enter');
    const f = p.frameLocator('#guest');
    await f.getByRole('heading', { name: 'RISCO' }).waitFor({ timeout: 20000 });
    const guest = p.locator('#guest');
    await guest.evaluate((el) => el.contentWindow.__risco.pickGame('mundo'));
    await wait(p, 1200);
    for (const [id, label] of [['fragua', 'brasa'], ['avenida', 'neon']]) {
      await guest.evaluate((el, s) => el.contentWindow.__risco.goto(s), id);
      await guest.evaluate((el) => el.contentWindow.focus());
      await guest.focus();
      mark(label);
      // Quieto: se luce el escenario (fogatas, brasas, letreros); un salto en el lugar.
      await wait(p, 3000);
      await p.keyboard.down('KeyZ'); await wait(p, 240); await p.keyboard.up('KeyZ');
      await wait(p, 2500);
    }
    mark('fin');
  },
  // Estudio: una plantilla para bares, a la pared (D-093).
  estudio: async (p, mark) => {
    await p.goto(S + '/');
    await ready(p);
    await p.getByTestId('home-arte').click();
    await p.getByTestId('arte-plantillas').click();
    mark('plantillas'); await wait(p, 2600);
    await p.getByTestId('arte-plantilla').filter({ hasText: 'Karaoke' }).click();
    mark('editor'); await wait(p, 2200);
    await p.getByTestId('arte-proyectar').click();
    mark('pared'); await wait(p, 6000);
    // Apagar el arte y borrarlo, para que la próxima grabación empiece igual.
    await p.keyboard.press('Escape'); await wait(p, 500);
    await p.getByTestId('home-arte').click().catch(() => undefined);
    await p.getByTestId('arte-item').filter({ hasText: 'Karaoke' }).first().click().catch(() => undefined);
    await p.getByTestId('arte-borrar').click().catch(() => undefined);
    await p.getByTestId('arte-borrar').click().catch(() => undefined);
  },
  // Mi tarjeta (D-091): se arma en el celular y la pared la anuncia al entrar.
  tarjeta: async (p, mark) => {
    await p.goto(S + '/?modo=fiesta');
    await p.waitForFunction(() => /^[A-Z0-9]{4}$/.test(document.getElementById('room-code')?.textContent?.trim() ?? ''));
    const code = (await p.locator('#room-code').textContent()).trim();
    mark('sala'); await wait(p, 1500);
    const ctx = await p.context().browser().newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    for (const [name, avatar, frame] of [['Ana', 'gato', 'escalera'], ['Leo', 'robot', 'doble'], ['Sol', 'corona', 'esquinas']]) {
      const phone = await ctx.newPage();
      await phone.goto(`${S}/c/?sala=${code}`);
      await phone.getByTestId('card-open-join').click();
      await phone.getByTestId(`card-sample-${avatar}`).click();
      await phone.getByTestId('card-tab-estilo').click();
      await phone.getByTestId(`card-frame-${frame}`).click();
      await phone.getByTestId('card-done').click();
      await phone.getByLabel('Tu nombre').fill(name);
      await phone.getByRole('button', { name: 'Jugar' }).click();
      mark(name); await wait(p, 4200);
    }
    mark('fin'); await wait(p, 1500);
    await ctx.close();
  },
  fiesta: async (p, mark) => {
    await p.goto(S + '/?modo=fiesta');
    await wait(p, 1500);
    mark('on'); await wait(p, 6000);
  },
};
for (const [name, fn] of Object.entries(scenes)) if (!only || only.split(',').includes(name)) await rec(b, name, fn);
await b.close();
