// Foto del control en un celular (para la web): node scripts/trailer/control-shot.mjs [carpeta].
// Necesita `node dist/raster/server.mjs` en el 3001 (el control vive en /c/).
import { chromium } from '@playwright/test';
const out = process.argv[2] ?? 'dist/capturas';
const b = await chromium.launch();
const screen = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
await screen.goto('http://localhost:3001/?modo=fiesta&host=192.168.0.20');
await screen.waitForFunction(() => /^[A-Z0-9]{4}$/.test(document.getElementById('room-code')?.textContent?.trim() ?? ''));
const code = (await screen.locator('#room-code').textContent()).trim();
const phone = await (
  await b.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 })
).newPage();
await phone.goto(`http://localhost:3001/c/?sala=${code}`);
await phone.waitForTimeout(3500); // la intro
await phone.getByLabel('Tu nombre').fill('Mesa 3');
await phone.getByRole('button', { name: 'Jugar' }).click();
await phone.getByRole('group', { name: 'Flechas' }).waitFor();
await phone.waitForTimeout(1500);
await phone.screenshot({ path: `${out}/control-celular.png` });
await screen.waitForTimeout(1200);
await screen.screenshot({ path: `${out}/sala-con-jugador.png` });
await b.close();
