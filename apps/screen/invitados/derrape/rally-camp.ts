// DAKART: el campamento entre etapas del rally: salir, reparar, la carrera extra, conversar y la tabla general.

import type { Row } from './menu.ts';
import { carById } from '../../../../packages/games/derrape/cars.ts';
import { broken, done, mend, newCareer, standing, swap, table, type Career, type Outcome } from '../../../../packages/games/derrape/career.ts';
import { mapById } from '../../../../packages/games/derrape/maps.ts';
import { PARTS } from '../../../../packages/games/derrape/race.ts';
import { campOf, extraOf, RALLIES, stageOf, talksOf, voiceOf, type Rally } from '../../../../packages/games/derrape/rally.ts';
import { prizeOf } from '../../../../packages/games/derrape/story.ts';

export interface Desk {
  career: () => Career | null;
  /** El rally que se escogió en el menú. */
  rally: () => Rally;
  keep: (c: Career) => void;
  car: () => string;
  /** Los carros que ya se ganaron, y el que acaba de entregar la última etapa. */
  cars: () => string[];
  gift: () => string | null;
  show: (id: string, at?: number) => void;
  /** Dónde está el cursor del menú. */
  row: () => number;
  race: (kind: 'rally' | 'extra', map: string) => void;
  level: () => Row;
  esc: (s: string) => string;
  clock: (s: number) => string;
  /** La puesta a punto: abrirla para una etapa, cuál lleva y cuál conviene. */
  bench: (map: string) => void; setup: () => string; advice: (map: string) => string;
  /** Ver otra vez la etapa que se acaba de correr. */
  film: () => Row[];
  /** La premiación, otra vez. */
  gala: () => void;
  garage: () => void; back: (to: string) => void;
  /** Vuelve a decir la conversación en la que está el cursor. */
  hear: () => void;
  outcome: () => Outcome | { place: number; won: number } | null;
}
const CAMP = 'En el campamento';
export const stateOf = (c: Career): string => (c.body.health > 85 && c.body.parts.every((v) => v < 0.12) ? 'entero' : c.body.health > 50 ? 'golpeado' : 'muy dañado');
export const kitText = (n: number): string => (n === 1 ? '1 repuesto' : `${n} repuestos`);
const behind = (s: number): string => { const t = Math.round(s); return `+${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

export function rallyScreens(d: Desk): Record<string, { title: string | (() => string); sub: () => string; rows: () => Row[]; info: () => string; back: string }> {
  const now = (): Career => d.career()!, back: Row = { name: 'Volver al campamento', as: 'atras', go: () => d.back('rally') };
  const board = (c: Career): string => `<ol class="table">${table(c).map((q, i) => `<li${q.name === 'yo' ? ' class="me"' : ''}><b>${i + 1}</b><span>${q.name === 'yo' ? 'Tú' : d.esc(q.name)}</span><i>${i ? behind(q.gap) : d.clock(q.time)}</i></li>`).join('')}</ol>`;
  const state = stateOf;
  /** Lo que entrega la etapa que sigue, si todavía no se tiene. */
  const prize = (c: Career): string => { const p = prizeOf(c.stage + 1); return p && !d.cars().includes(p.id) ? `Al pasarla ganas el <b>${p.name}</b>.` : ''; };
  let wipe = false;
  return {
    rally: {
      title: () => (d.career() ? campOf(now()).camp : d.rally().name), back: 'carreras',
      sub: () => (d.career() ? campOf(now()).brief : `${d.rally().about} Corres contra siete rivales. Las etapas te van entregando carros, y los golpes de una siguen ahí en la próxima.`),
      rows: () => {
        const c = d.career();
        if (!c) return [{ name: 'Empezar el rally', as: 'corre', go: () => { d.keep(newCareer(d.car(), d.rally().year)); d.show('rally'); } }, { name: 'Carro', tip: 'Con el que sales. En cada campamento lo puedes cambiar por otro de los que ganes.', value: () => carById(d.car()).name, go: () => d.garage() }, { name: 'Volver', as: 'atras', go: () => d.back('carreras') }];
        const s = stageOf(c), x = extraOf(c), talks = talksOf(c), far = !!s?.alone;
        const was = wipe; wipe = false;
        return [
          ...(s ? [{ name: `Correr la etapa ${c.stage + 1}`, as: 'corre' as const, tip: prize(c), go: () => d.race('rally', s.map) }, d.level()] : [{ name: 'Ver la premiación', as: 'corre' as const, go: () => d.gala() }]),
          ...(d.cars().length > 1 && !far ? [{ name: 'Carro', group: CAMP, tip: 'Cada uno conserva sus golpes. El que no has usado sale entero.', value: () => carById(c.car).name, turn: (k: 1 | -1) => { const l = d.cars(), i = l.indexOf(c.car); swap(c, l[(i + k + l.length) % l.length]!); d.keep(c); d.show('rally', d.row()); } }] : []),
          far ? { name: 'Taller', group: CAMP, tip: 'El camión de Doña Berta no llega hasta aquí. Sales como llegaste, y los repuestos que lleves sirven en los hitos.', value: () => 'no hay', off: () => true } : { name: 'Taller', group: CAMP, value: () => `carro ${state(c)}, ${kitText(c.kits)}`, go: () => d.show('rally-taller') },
          ...(s && !far ? [{ name: 'Puesta a punto', group: CAMP, tip: `Llantas, suspensión y caja. Para esta etapa conviene: <b>${d.advice(s.map)}</b>.`, value: d.setup, go: () => d.bench(s.map) }] : []),
          ...(x ? [{ name: 'Carrera extra', group: CAMP, value: () => mapById(x.map).name, go: () => d.show('rally-extra') }] : []),
          ...(talks.length ? [{ name: 'Conversar', group: CAMP, value: () => String(talks.length), go: () => d.show('rally-gente') }] : []),
          { as: 'menor', name: was ? 'Borrar este rally y empezar otro' : 'Empezar de nuevo', go: () => { if (was) { d.keep(newCareer(d.car(), c.year)); d.show('rally'); } else { wipe = true; d.show('rally', d.row()); } } },
          { name: 'Volver', as: 'atras', go: () => d.back('carreras') },
        ];
      },
      info: () => { const c = d.career(); if (!c) return ''; return `<p>${c.stage ? `Tabla general después de ${c.stage === 1 ? 'la etapa 1' : `${c.stage} etapas`}. Vas de <b>${standing(c)}.º</b>.` : 'La tabla general arranca en ceros.'}</p>${board(c)}`; },
    },
    'rally-taller': {
      title: 'Taller', back: 'rally',
      sub: () => `Tienes ${kitText(now().kits)}. Cada arreglo gasta uno. Los que sobren van contigo: sirven para reparar en un hito, o para ayudar a alguien.`,
      rows: () => {
        const c = now(), hurt = PARTS.map((name, i) => ({ name, i, v: c.body.parts[i]! })).filter((p) => p.v > 0.01).sort((a, b) => b.v - a.v);
        return [...hurt.map((p): Row => ({ name: p.name, value: () => `${Math.max(1, Math.round(p.v * 100))} % de daño`, off: () => c.kits < 1, go: () => { if (mend(c, p.i)) d.keep(c); d.show('rally-taller', d.row()); } })), back];
      },
      info: () => { const c = now(); return `<p>${d.esc(carById(c.car).name)}: ${Math.round(c.body.health)} % de aguante. ${broken(c) ? 'Doña Berta arreglaría primero el motor y la dirección.' : 'No hay nada que arreglar.'}</p>`; },
    },
    'rally-extra': {
      title: () => mapById(extraOf(now())?.map ?? 'costa').name, back: 'rally', sub: () => extraOf(now())?.why ?? '',
      rows: () => { const x = extraOf(now()); return [...(x ? [{ name: 'Correr', as: 'corre' as const, go: () => d.race('extra', x.map) }] : []), back]; },
      info: () => '<p>Se corre una sola vez y no cuenta para la tabla. El primero gana 5 repuestos, el segundo y el tercero 3, el cuarto y el quinto 1.</p><p class="dim">Sales con el carro como está, y los golpes se quedan. Si quedas fuera, no ganas nada y vuelves remolcado.</p>',
    },
    'rally-gente': {
      title: () => { const t = talksOf(now())[d.row()]; return t ? voiceOf(t.who).name : 'Campamento'; }, back: 'rally', sub: () => '',
      rows: () => [...talksOf(now()).map((t): Row => ({ name: voiceOf(t.who).name, go: () => d.hear() })), back],
      info: () => (talksOf(now())[d.row()]?.lines ?? []).map((l) => `<p class="said">${d.esc(l)}</p>`).join(''),
    },
    'rally-fin': {
      title: () => { const o = d.outcome(), n = done(now()) ? standing(now()) : 0, r = RALLIES[now().year].name; return n ? (n === 1 ? `Ganaste el ${r}` : `${n}.º en el ${r}`) : !o ? 'Fuera de carrera' : o.place === 1 ? 'Ganaste' : `${o.place}.º puesto`; }, back: 'rally',
      sub: () => { const o = d.outcome(), c = now(); return done(c) ? campOf(c).brief : !o ? 'No llegaste. La etapa se repite, y el carro vuelve a quedar como estaba al salir.' : 'time' in o ? `Etapa ${c.stage} completa en ${d.clock(o.time)}. ${o.now < o.was ? `Subes del ${o.was}.º al ${o.now}.º en la general.` : o.now > o.was && c.stage > 1 ? `Bajas del ${o.was}.º al ${o.now}.º en la general.` : `Vas de ${o.now}.º en la general.`}` : o.won ? 'El carro vuelve como quedó.' : 'Esta vez no hubo premio. El carro vuelve como quedó.'; },
      rows: () => { const c = now(), s = stageOf(c); const g = d.gift(); return [...(!d.outcome() && s ? [{ name: 'Repetir la etapa', as: 'corre' as const, go: () => d.race('rally', s.map) }] : []), ...(g && g !== c.car && s ? [{ name: `Seguir con el ${carById(g).name}`, tip: 'Sale entero. El otro queda guardado como está.', go: () => { swap(c, g); d.keep(c); d.show('rally'); } }] : []), ...(s ? [] : [{ name: 'Ver la premiación otra vez', go: () => d.gala() }]), { name: s ? 'Al campamento' : 'A la última playa', tip: s ? '' : 'Todavía hay con quién hablar.', go: () => d.show('rally') }, ...d.film()]; },
      info: () => { const o = d.outcome(), c = now(), g = d.gift(); return `${g ? `<p class="prize"><span>Carro nuevo</span><b>${carById(g).name}</b>${carById(g).line}</p>` : ''}${o?.won ? `<p>Ganaste <b>${kitText(o.won)}</b>. Quedas con ${c.kits}.</p>` : ''}${(o && 'time' in o) || done(c) ? board(c) : ''}`; },
    },
  };
}
