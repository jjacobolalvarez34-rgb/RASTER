// APAGÓN: deja lista la ciudad que se ve en la portada, para no calcular diez años cada vez que se abre.
// Correrlo si cambian las reglas o el catálogo: node --experimental-strip-types scripts/apagon/ciudad.mjs [semilla] [meses]
import { writeFileSync } from 'node:fs';
import { kind, makeWorld, step, think } from '../../packages/games/apagon/index.ts';

const seed = Number(process.argv[2] ?? 5), months = Number(process.argv[3] ?? 120);
const w = makeWorld({ seed, difficulty: 'aprendiz' });
for (let i = 0; i < months * 4; i++) { think(w, w.cities[0], 0.9); step(w); w.pending = null; w.over = null; }
w.news = []; w.seen = []; w.sieges = [];
for (const r of Object.keys(w.market.hist)) w.market.hist[r] = w.market.hist[r].slice(-1);
const c = w.cities[0], file = 'apps/screen/invitados/apagon/ciudad.json';
const text = JSON.stringify(w, (_k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
writeFileSync(file, `${text}\n`);
console.log(`${file}: ${(text.length / 1024).toFixed(0)} KB, etapa ${c.era}, ${c.buildings.length} edificios, ${c.buildings.filter((b) => kind(b.kind).era === 4).length} de Neón`);
