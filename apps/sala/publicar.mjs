// Publica el servidor de salas en la cuenta de Cloudflare de quien lo corre (la primera vez abre el navegador para entrar).
// Le pasa de dónde leer los eventos: la dirección y la clave pública de Supabase, que están en .env.local y no en el repo.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url)), file = fileURLToPath(new URL('../../.env.local', import.meta.url));
if (existsSync(file)) process.loadEnvFile(file);
const url = (process.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, ''), key = (process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim(), vars = [];
if (/^https:\/\/[\w.-]+$/.test(url) && /^[\w.-]+$/.test(key)) vars.push('--var', `EVENTOS_URL:${url}`, '--var', `EVENTOS_KEY:${key}`);
else console.log('Sin los datos de Supabase en .env.local: las salas quedan sin eventos.');
process.exit(spawnSync('npx', ['--yes', 'wrangler@4', 'deploy', ...vars], { cwd: here, stdio: 'inherit', shell: process.platform === 'win32' }).status ?? 1);
