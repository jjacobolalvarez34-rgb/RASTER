// DAKART: vuelve a escribir en docs/juegos/DAKART-RALLY.md y DAKART-RALLY-2027.md los textos de cada etapa, a partir del
// guion del juego, y cuenta lo que hay que grabar.
// Uso: node --experimental-strip-types --no-warnings scripts/dakart-guion.ts
// Lo escrito a mano va antes de "## Etapa 1"; de ahí para abajo lo pone este script.
import { readFileSync, writeFileSync } from 'node:fs';
import { mapById, type Year } from '../packages/games/derrape/maps.ts';
import { landById } from '../packages/games/derrape/rally-lands.ts';
import { rallies, voiceOf, type Talk } from '../packages/games/derrape/rally.ts';
import type { Act, When } from '../packages/games/derrape/tale.ts';

const FILES: Record<Year, string> = { 2026: 'docs/juegos/DAKART-RALLY.md', 2027: 'docs/juegos/DAKART-RALLY-2027.md' };
let out: string[] = [];
const you = (f: string): string => f.replace('ayudó', 'ayudaste a').replace('vio a', 'viste a').replace('llegó con', 'llegaste con').replace('va primero', 'vas primero en la tabla').replace(/^ganó la/, 'ganaste la').replace('a mano con', 'quedaste a mano con').replace(/^el farol/, 'prendiste el farol');
const when = (w: When): string => 'time' in w ? 'Al salir' : 'passed' in w ? `${w.passed} pasa el hito ${w.mark}` : 'mark' in w ? `Marcas el hito ${w.mark}` : 'far' in w ? `Llevas el ${Math.round(w.far * 100)} % de la ruta`
  : 'near' in w ? `Tienes cerca a ${w.near}` : 'aid' in w ? `Ayudaste a ${w.aid}` : 'flag' in w ? (w.flag.startsWith('varado') ? w.flag.replace('varado', 'Se vara') : you(w.flag).replace(/^./, (c) => c.toUpperCase())) : 'hurt' in w ? 'Carro muy golpeado' : 'Llegas';
const not = (f: string): string => `no ${you(f)}`.replace('no las Gemelas marcaron', 'Las Gemelas no marcaron').replace(/^no Kilo /, 'Kilo no ');
const only = (f?: string): string => f ? ` *(solo si ${f.startsWith('!') ? not(f.slice(1)) : you(f)})*` : '';
const act = (a: Act): string => 'sky' in a ? (a.sky < 0.3 ? 'Se abre el cielo' : a.rain ? `Llega una tormenta de ${a.rain}` : 'Se cierra la niebla') : 'chart' in a ? (a.chart ? 'Vuelve la señal' : 'Se van la brújula y la carta') : 'quake' in a ? 'Tiembla el suelo' : 'kits' in a ? (a.kits > 0 ? 'Ganas un repuesto' : 'Pierdes un repuesto') : 'stuck' in a ? `${a.stuck} se vara más adelante` : '';
const talk = (t: Talk): void => { out.push(`- **${voiceOf(t.who).name}**${only(t.only)}: ${t.lines.join(' ')}`); };

for (const { year, stages, end } of rallies()) {
  out = [];
  stages.forEach((s, i) => {
    const land = landById(s.map);
    out.push(`## Etapa ${i + 1}: ${land.name}`, '', `**Hitos:** ${land.stops!.slice(1).map((q) => q.name).join(', ')}.`, '', `**En el campamento (${s.camp}).** ${s.brief}${s.alone ? ' *Etapa maratón: aquí no hay taller, ni puesta a punto, ni se cambia de carro.*' : ''}`, '');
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
  out.push(`## ${end.camp}, después de la etapa ${stages.length}`, '');
  end.talks.forEach(talk);
  const doc = readFileSync(FILES[year], 'utf8'), cut = doc.indexOf('## Etapa 1');
  if (cut < 0) throw new Error('No está "## Etapa 1" en el documento');
  writeFileSync(FILES[year], `${doc.slice(0, cut)}${out.join('\n')}\n`);
  // Cuánto habla cada quien, para saber cuántos créditos cuesta grabarlo.
  const said = new Map<string, Set<string>>(), add = (who: string, text: string): void => { said.set(who, (said.get(who) ?? new Set()).add(text)); };
  for (const s of stages) { for (const [who, text] of [...s.open, ...s.cues.flatMap((c) => c.say ?? [])]) add(who, text); }
  for (const t of [...stages.flatMap((s) => s.talks), ...end.talks]) for (const l of t.lines) add(t.who, l);
  const rows = [...said].map(([who, q]) => ({ who, name: voiceOf(who).name, lines: q.size, letters: [...q].reduce((n, l) => n + l.length, 0) })).sort((a, b) => b.letters - a.letters);
  console.log(`Rally ${year}: ${stages.length} etapas, ${rows.reduce((n, q) => n + q.lines, 0)} frases, ${rows.reduce((n, q) => n + q.letters, 0)} letras`);
  for (const q of rows) console.log(`| ${q.name} | ${q.lines} | ${q.letters} |`);
}
