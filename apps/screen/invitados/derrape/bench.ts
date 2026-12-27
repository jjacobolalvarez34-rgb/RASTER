// DAKART: la puesta a punto del carro (D-160). Tres pantallas: lo general, con ajustes ya listos para quien no sabe;
// la suspensión por partes; y llantas, frenos y fuerza.

import { carById, type CarSpec } from '../../../../packages/games/derrape/cars.ts';
import { rideHeight } from '../../../../packages/games/derrape/physics.ts';
import { ADVICE, FACTORY, READY, readyOf, sameTune, TIRES, tuned, WINGS, wingOf, type Preset, type Tire, type Tune } from '../../../../packages/games/derrape/setup.ts';
import type { Surface } from '../../../../packages/games/derrape/maps.ts';
import { DESIGNS } from './car-designs.ts';

interface Row { name: string; tip?: string | (() => string); value?: () => string; turn?: (d: 1 | -1) => void; go?: () => void; off?: () => boolean }
export interface Bench {
  /** El carro que está en el taller, sus ajustes y para dónde va. */
  car: () => string;
  tune: () => Tune;
  keep: (t: Tune) => void;
  aim: () => { id: string; name: string } | null;
  show: (id: string) => void;
  back: (to: string) => void;
}
type Num = Exclude<keyof Tune, 'tire'>;
const wrap = (v: number, n: number): number => ((v % n) + n) % n;
/** Los números van y vuelven entre -3 y 3: así también se puede con solo clics. */
const spin = (v: number, d: number): number => wrap(v + 3 + d, 7) - 3;
const sign = (v: number, unit: string): string => (v ? `${v > 0 ? '+' : '−'}${Math.abs(v)} ${unit}` : 'de fábrica');
const cm = (v: number): string => sign(v * 2, 'cm');
/** Cuánto más duro que de fábrica. */
const pct = (k: number) => (v: number): string => sign(Math.round((k ** v - 1) * 100), '%');
export const readyName = (t: Tune): string => { const k = readyOf(t); return k ? READY[k].name.toLowerCase() : 'a tu medida'; };
/** Con qué ajuste conviene salir en un mapa. */
export const adviceFor = (map: string): string => READY[ADVICE[map] ?? 'fabrica'].name;

const FLOORS: [string, Surface][] = [['Asfalto', 'asfalto'], ['Grava', 'grava'], ['Arena', 'arena'], ['Barro', 'barro'], ['Nieve', 'nieve'], ['Hielo', 'hielo']];
/** Lo que cambió frente al carro de fábrica, medido y no contado. */
function sheet(base: CarSpec, t: Tune): string {
  const c = tuned(base, t), line = (name: string, v: number, text: string, good: number): string => `<span>${name}</span><i style="--v:${Math.round(Math.min(1, Math.max(0.06, v)) * 100)}%"></i><b${good ? ` class="${good > 0 ? 'more' : 'less'}"` : ''}>${text}</b>`;
  const grip = FLOORS.map(([name, s]) => { const k = c.set?.grip[s] ?? 1, p = Math.round((k - 1) * 100); return line(name, (k - 0.55) / 0.95, p ? `${p > 0 ? '+' : '−'}${Math.abs(p)} %` : 'igual', p); }).join('');
  const free = (q: CarSpec): number => Math.round((rideHeight(q) - q.cg * 0.42) * 100), top = Math.round(c.top);
  return `<p>Agarre frente al de fábrica:</p><div class="specs three">${grip}${line('Punta', (top - 150) / 200, `${top} km/h`, Math.sign(top - Math.round(base.top)))}${line('Libre al piso', free(c) / 60, `${free(c)} cm`, 0)}</div>`;
}

export function benchScreens(d: Bench): Record<string, { title: string | (() => string); sub: () => string; rows: () => Row[]; info: () => string; back: string }> {
  const spec = (): CarSpec => carById(d.car()), set = (t: Partial<Tune>): void => d.keep({ ...d.tune(), ...t });
  const num = (name: string, key: Num, text: (v: number) => string, tip: string): Row => ({ name, tip, value: () => text(d.tune()[key]), turn: (q) => set({ [key]: spin(d.tune()[key], q) }) });
  /** Mueve los dos ejes a la vez. Si están distintos, se arregla por partes. */
  const pair = (name: string, keys: [Num, Num, ...Num[]], text: (v: number) => string, tip: string): Row => ({
    name, tip, value: () => { const t = d.tune(); return t[keys[0]] === t[keys[1]] ? text(t[keys[0]]) : 'por partes'; },
    turn: (q) => { const v = spin(d.tune()[keys[0]], q); set(Object.fromEntries(keys.map((k) => [k, v]))); },
  });
  const gear = num('Caja', 'gear', (v) => `${v < 0 ? 'corta' : v > 0 ? 'larga' : 'de fábrica'}, ${Math.round(tuned(spec(), d.tune()).top)} km/h`, 'Corta sale más fuerte de las curvas. Larga corre más en las rectas.');
  const info = (): string => sheet(spec(), d.tune()), back = (to: string): Row => ({ name: 'Volver', go: () => d.back(to) });
  return {
    puesta: {
      title: 'Puesta a punto', back: 'garaje',
      sub: () => { const a = d.aim(); return `${spec().name}. ${a ? `Para ${a.name} conviene: ${adviceFor(a.id)}.` : 'Cada carro guarda la suya. Los rivales salen de fábrica.'}`; },
      rows: () => [
        { name: 'Listo para', tip: () => { const k = readyOf(d.tune()); return k ? READY[k].line : 'Lo armaste tú. Si escoges uno listo, reemplaza lo que moviste.'; }, value: () => readyName(d.tune()), turn: (q) => { const l = Object.keys(READY) as Preset[], k = readyOf(d.tune()), n = k ? wrap(l.indexOf(k) + q, l.length) : q > 0 ? 0 : l.length - 1; d.keep({ ...READY[l[n]!].tune, wing: d.tune().wing }); } },
        { name: 'Llantas', tip: () => TIRES[d.tune().tire].line, value: () => TIRES[d.tune().tire].name, turn: (q) => { const l = Object.keys(TIRES) as Tire[]; set({ tire: l[wrap(l.indexOf(d.tune().tire) + q, l.length)]! }); } },
        { name: 'Tamaño de llanta', tip: 'Grande pasa mejor sobre lo suelto y levanta el carro, pero pesa más. Pequeña agarra mejor en piso duro.', value: () => ['pequeña', 'de fábrica', 'grande'][d.tune().size + 1]!, turn: (q) => set({ size: wrap(d.tune().size + 1 + q, 3) - 1 }) },
        ...(DESIGNS[spec().id]?.tail ? [{ name: 'Alerón', tip: 'Más alerón pega el carro al piso cuando va rápido, y le quita punta.', value: () => `${WINGS[wingOf(spec(), d.tune())].name}${wingOf(spec(), d.tune()) === spec().wing ? ', de fábrica' : ''}`, turn: (q: 1 | -1) => { const w = wrap(wingOf(spec(), d.tune()) + q, WINGS.length); set({ wing: w === spec().wing ? -1 : w }); } }] : []),
        pair('Altura', ['hF', 'hR'], cm, 'Alto libra piedras y cae mejor de los saltos. Bajo se ladea menos, pero toca fondo antes.'),
        pair('Dureza', ['sF', 'sR', 'dF', 'dR'], pct(1.12), 'Dura no se ladea, pero brinca en piso roto. Blanda copia el piso y se mece en las curvas.'),
        gear,
        { name: 'Suspensión por partes', tip: 'Cada eje por aparte: altura, resortes, amortiguadores y barras.', go: () => d.show('partes') },
        { name: 'Manejo', tip: 'Aire de las llantas, frenos, reparto de la fuerza y volante.', go: () => d.show('manejo') },
        { name: 'Volver a fábrica', off: () => sameTune(d.tune(), FACTORY), go: () => { if (!sameTune(d.tune(), FACTORY)) { d.keep({ ...FACTORY }); d.show('puesta'); } } },
        back('garaje'),
      ],
      info,
    },
    partes: {
      title: 'Suspensión', back: 'puesta', sub: () => 'La trompa y la cola, cada una con lo suyo.',
      rows: () => [
        num('Altura adelante', 'hF', cm, 'Una trompa más alta aguanta mejor las caídas de los saltos.'),
        num('Altura atrás', 'hR', cm, 'Una cola más alta echa el peso hacia la trompa.'),
        num('Resortes adelante', 'sF', pct(1.12), 'Más duros: la trompa se clava menos al frenar.'),
        num('Resortes atrás', 'sR', pct(1.12), 'Más duros: la cola se sienta menos al acelerar y se suelta antes.'),
        num('Amortiguador adelante', 'dF', pct(1.16), 'Frena el rebote. Blando sigue moviéndose después del hueco; duro lo corta de una vez.'),
        num('Amortiguador atrás', 'dR', pct(1.16), 'Duro ayuda a que la cola no rebote al caer de un salto.'),
        num('Barra adelante', 'bF', pct(1.28), 'Dura: el carro se ladea menos y la cola se queda en su sitio.'),
        num('Barra atrás', 'bR', pct(1.28), 'Dura: el carro se ladea menos y la cola se va más fácil.'),
        back('puesta'),
      ],
      info,
    },
    manejo: {
      title: 'Manejo', back: 'puesta', sub: () => 'Lo que se siente en las manos y en el pie.',
      rows: () => [
        num('Aire de las llantas', 'press', (v) => `${26 + v * 3} psi`, 'Con poco aire flotan en arena, barro y nieve, pero en piso duro frenan y con la lava se calientan antes.'),
        num('Freno', 'bias', (v) => `${Math.round(62 + v * 3.5)} % adelante`, 'Más adelante frena derecho. Más atrás ayuda a cruzar el carro.'),
        ...(spec().drive === '4x4' ? [num('Fuerza', 'split', (v) => `${Math.round(45 + v * 7)} % adelante`, 'Más adelante jala derecho. Más atrás empuja la cola hacia afuera.')] : []),
        num('Volante', 'lock', () => `${Math.round(tuned(spec(), d.tune()).steer * 57.3)}°`, 'Cuánto giran las llantas. Más ángulo cierra mejor las curvas lentas y perdona derrapes largos.'),
        gear,
        back('puesta'),
      ],
      info,
    },
  };
}
