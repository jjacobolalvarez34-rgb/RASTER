// DAKART: vuelve a escribir en docs/juegos/DAKART-RALLY.md los textos de las catorce etapas, a partir del guion del juego.
// Uso: node --experimental-strip-types --no-warnings scripts/dakart-guion.ts
// Lo escrito a mano va antes de "## Etapa 1"; de ahí para abajo lo pone este script.
import { readFileSync, writeFileSync } from 'node:fs';
import { mapById } from '../packages/games/derrape/maps.ts';
import { END } from '../packages/games/derrape/rally-acts.ts';
import { landById } from '../packages/games/derrape/rally-lands.ts';
import { STAGES, voiceOf, type Talk } from '../packages/games/derrape/rally.ts';
import type { Act, When } from '../packages/games/derrape/tale.ts';

const FILE = 'docs/juegos/DAKART-RALLY.md', out: string[] = [];
const you = (f: string): string => f.replace('ayudó', 'ayudaste a').replace('vio a', 'viste a').replace('llegó con', 'llegaste con').replace('va primero', 'vas primero en la tabla').replace(/^ganó la/, 'ganaste la').replace('a mano con', 'quedaste a mano con').replace(/^el farol/, 'prendiste el farol');
const when = (w: When): string => 'time' in w ? 'Al salir' : 'passed' in w ? `${w.passed} pasa el hito ${w.mark}` : 'mark' in w ? `Marcas el hito ${w.mark}` : 'far' in w ? `Llevas el ${Math.round(w.far * 100)} % de la ruta`
  : 'near' in w ? `Tienes cerca a ${w.near}` : 'aid' in w ? `Ayudaste a ${w.aid}` : 'flag' in w ? (w.flag.startsWith('varado') ? w.flag.replace('varado', 'Se vara') : you(w.flag).replace(/^./, (c) => c.toUpperCase())) : 'hurt' in w ? 'Carro muy golpeado' : 'Llegas';
const not = (f: string): string => `no ${you(f)}`.replace('no las Gemelas marcaron', 'Las Gemelas no marcaron').replace(/^no Kilo /, 'Kilo no ');
const only = (f?: string): string => f ? ` *(solo si ${f.startsWith('!') ? not(f.slice(1)) : you(f)})*` : '';
const act = (a: Act): string => 'sky' in a ? (a.sky < 0.3 ? 'Se abre el cielo' : a.rain ? `Llega una tormenta de ${a.rain}` : 'Se cierra la niebla') : 'chart' in a ? (a.chart ? 'Vuelve la señal' : 'Se van la brújula y la carta') : 'quake' in a ? 'Tiembla el suelo' : 'kits' in a ? (a.kits > 0 ? 'Ganas un repuesto' : 'Pierdes un repuesto') : 'stuck' in a ? `${a.stuck} se vara más adelante` : '';
const talk = (t: Talk): void => { out.push(`- **${voiceOf(t.who).name}**${only(t.only)}: ${t.lines.join(' ')}`); };

STAGES.forEach((s, i) => {
  const land = landById(s.map);
  out.push(`## Etapa ${i + 1}: ${land.name}`, '', `**Hitos:** ${land.stops!.slice(1).map((q) => q.name).join(', ')}.`, '', `**En el campamento (${s.camp}).** ${s.brief}`, '');
  s.talks.forEach(talk);
  if (s.extra) out.push('', `**Carrera extra:** ${mapById(s.extra.map).name}. ${s.extra.why}`);
  out.push('', '**Presentación**', '', ...s.open.map(([who, text]) => `- **${voiceOf(who).name}**: ${text}`), '', '**En carrera**', '', '| Cuándo | Quién | Qué dice o qué pasa |', '|---|---|---|');
  for (const c of s.cues) {
    const does = (c.acts ?? []).map(act).filter(Boolean), at = when(c.when) + only(c.only);
    if (does.length) out.push(`| ${at} | | *${does.join('. ')}.* |`);
    (c.say ?? []).forEach(([who, text], j) => out.push(`| ${j || does.length ? '' : at} | ${voiceOf(who).name} | ${text} |`));
  }
  out.push('');
});
out.push(`## ${END.camp}, después de la etapa 14`, '');
END.talks.forEach(talk);
const doc = readFileSync(FILE, 'utf8'), cut = doc.indexOf('## Etapa 1');
if (cut < 0) throw new Error('No está "## Etapa 1" en el documento');
writeFileSync(FILE, `${doc.slice(0, cut)}${out.join('\n')}\n`);
console.log(`${STAGES.length} etapas, ${out.length} líneas`);
