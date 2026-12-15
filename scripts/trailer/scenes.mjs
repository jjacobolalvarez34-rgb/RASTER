// Escenas del tráiler (borrador): node scripts/trailer/scenes.mjs [escena,escena]. Necesita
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
  fiesta: async (p, mark) => {
    await p.goto(S + '/?modo=fiesta');
    await wait(p, 1500);
    mark('on'); await wait(p, 6000);
  },
};
for (const [name, fn] of Object.entries(scenes)) if (!only || only.split(',').includes(name)) await rec(b, name, fn);
await b.close();
