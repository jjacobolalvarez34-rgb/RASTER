// APAGÓN: el gabinete en pantalla. Habla una persona a la vez, como mucho una vez al mes, y se puede apagar.
import { CABINET, PART_NAME, PEOPLE, REST, adviceOf, gapOf, markAdvice, monthOf, pickAdvice, type Advice, type City, type Cmd, type Seat, type Shortcut, type WhatIf, type World } from './rules.ts';
import { face } from './faces.ts';
import { icon } from './icons.ts';
import type { Ask, Told } from './whatif.worker.ts';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const n0 = (v: number): string => Math.round(Math.abs(v)).toLocaleString('es-CO');
const plus = (v: number): string => `${v > 0 ? '+' : '−'}${n0(v)}`;
const who = (s: Seat): (typeof CABINET)[number] => CABINET.find((q) => q.id === s)!;
/** Lo que se puede calcular de antemano. Un espía o un regalo sirven para otra cosa. */
const COUNTS = new Set<Cmd['t']>(['build', 'upgrade', 'demolish', 'idle', 'repair', 'tax', 'care', 'ration', 'spot', 'loan', 'repay', 'crew', 'bid', 'advance']);
/** Meses que una tarjeta espera a que le hagan caso. */
const WAIT = 4;

export class Cabinet {
  /** Lo que se está oyendo. */
  now: Advice | null = null; all = false; shut = innerHeight <= 500 || innerWidth <= 640;
  private since = 0; private month = -1; private world: World | null = null; private list: Advice[] = [];
  private worker: Worker | null = null; private n = 0; private readonly sims = new Map<string, WhatIf | null | 'wait'>(); private asked = new Map<number, string>(); private best: Shortcut | null | 'wait' | undefined; private bestAt = -1;
  constructor(private readonly wake: () => void) {}

  /** Una vez al mes se vuelven a mirar las cuentas. */
  private look(w: World, c: City): void {
    const m = monthOf(w); if (this.world !== w) { this.world = w; this.now = null; this.month = -1; this.since = m; this.sims.clear(); this.best = undefined; }
    if (m === this.month) return; this.month = m; this.list = adviceOf(w, c);
    for (const [k, v] of this.sims) if (v !== 'wait') this.sims.delete(k);
    if (this.now) { const same = this.list.find((a) => a.key === this.now!.key && a.cmd); if (same && m - this.since < WAIT) { this.now = same; return; } if (same) markAdvice(w, c, same, REST.said); this.now = null; }
    this.now = pickAdvice(w, c, this.list); this.since = m; this.all = false;
  }
  /** Se cierra. `done`: le hicieron caso. No vuelve a hablar nadie hasta el otro mes. */
  close(w: World, c: City, done: boolean): void { if (this.now) markAdvice(w, c, this.now, done ? REST.said : REST.refused); this.now = null; this.all = false; }
  /** Oír a otra persona del gabinete. */
  hear(s: Seat): void { const a = this.of(s); if (a) { this.now = a; this.since = this.month; this.all = false; } }
  private of(s: Seat): Advice | undefined { return this.list.find((a) => a.by === s && a.cmd) ?? this.list.find((a) => a.by === s); }

  ask(w: World, key: string, cmd: Cmd): void { if (this.sims.has(key)) return; this.sims.set(key, 'wait'); this.send(w, key, cmd); }
  private send(w: World, key: string, cmd: Cmd | null): void {
    if (!this.worker) {
      this.worker = new Worker(new URL('./whatif.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<Told>) => { const k = this.asked.get(e.data.n); if (k === undefined) return; this.asked.delete(e.data.n); if (k === '') this.best = e.data.best; else this.sims.set(k, e.data.q); this.wake(); };
      this.worker.onerror = () => { for (const k of this.asked.values()) if (k === '') this.best = null; else this.sims.set(k, null); this.asked.clear(); this.wake(); };
    }
    this.asked.set(++this.n, key); this.worker.postMessage({ n: this.n, w: { ...w, news: [] }, cmd } satisfies Ask);
  }
  /** Lo que cambiaría, con y sin la orden. Vacío si nadie ha preguntado. */
  sim(key: string): string {
    const q = this.sims.get(key); if (q === undefined) return ''; if (q === 'wait') return '<p class="sim k">Haciendo cuentas…</p>'; if (!q) return '<p class="sim k">Hoy no se puede hacer.</p>';
    const row = (name: string, d: number, k = 1): string => { const v = Math.round(d * k); return v === 0 ? '' : `<div><span>${name}</span><b class="${v > 0 ? 'gana' : 'bad'}">${plus(v)}</b></div>`; }, d = (k: keyof WhatIf['with']): number => q.with[k] - q.without[k];
    const all = [row('Dinero al mes', d('net')), row('Confianza', d('confidence')), row('Habitantes', d('people'), PEOPLE), row('Energía libre', d('energy')), row('Puntos', d('index'))].filter(Boolean);
    return `<div class="sim"><span class="k">En ${q.months} meses, frente a no hacerlo</span>${all.length ? `<div class="rows">${all.join('')}</div>` : '<p>Casi nada cambia.</p>'}<span class="k">${all.length && all.length < 5 ? 'Lo demás sigue igual. ' : ''}Es un estimado, sin sucesos.</span></div>`;
  }

  /** La tarjeta. `quiet`: los avisos están cerrados y solo cabe un renglón. */
  card(w: World, c: City, quiet: boolean): string {
    this.look(w, c); const a = this.now; if (!a) return ''; const q = who(a.by);
    if (quiet || this.shut) return `<button class="says shut" data-do="gab" data-v="open" aria-expanded="false">${face(a.by)}<span><b>${esc(a.title)}</b><span class="k">${q.role}</span></span></button>`;
    const go = !a.cmd ? '' : a.cmd.t === 'op' ? 'Abrir Región' : a.cmd.t === 'build' ? 'Escoger lote' : 'Hacerlo';
    const rest = CABINET.filter((x) => x.id !== a.by).map((x) => { const o = this.of(x.id); return `<button data-do="gab" data-v="hear" data-id="${x.id}" ${o ? '' : 'disabled'}>${face(x.id)}<span><b>${o ? esc(o.title) : 'Sin novedad'}</b><span class="k">${x.name}, ${x.role}</span></span></button>`; }).join('');
    return `<div class="says"><div class="who">${face(a.by)}<div><b>${q.name}</b><span class="k">${q.role}</span></div><button class="sq" data-do="gab" data-v="no" aria-label="Ahora no" data-tip="Ahora no">${icon('close')}</button></div><h3>${esc(a.title)}</h3>${this.all ? '' : `<p>${esc(a.why)}</p>${this.sim(a.key)}<div class="acts">${go ? `<button class="btn main" data-do="gab" data-v="do">${go}</button>` : ''}<button class="btn" data-do="gab" data-v="show">Muéstrame</button>${a.cmd && COUNTS.has(a.cmd.t) && !this.sims.has(a.key) ? '<button class="btn" data-do="gab" data-v="if">¿Y si lo hago?</button>' : ''}</div>`}<button class="more" data-do="gab" data-v="all" aria-expanded="${this.all}">${this.all ? 'Cerrar' : 'Oír a los demás'}</button>${this.all ? `<div class="rest">${rest}</div>` : ''}</div>`;
  }

  /** ¿Cómo alcanzo a la primera? La diferencia partida en lo que cuenta el índice, y lo que más puntos da hoy. */
  gap(w: World, c: City): string {
    const g = gapOf(w, c), top = Math.max(1, ...g.parts.flatMap((q) => [Math.abs(q.mine), Math.abs(q.hers)])), m = monthOf(w), d = Math.round(g.total);
    if (this.bestAt !== m && this.best !== 'wait') { this.best = 'wait'; this.bestAt = m; this.send(w, '', null); }
    const bar = (v: number, cls: string, name: string): string => `<div class="${cls}"><span>${esc(name)}</span><i><u style="width:${((Math.abs(v) / top) * 100).toFixed(1)}%"></u></i><b>${v < 0 ? '−' : ''}${n0(v)}</b></div>`;
    const far = g.parts.reduce((a, q) => (q.gap > a.gap ? q : a), g.parts[0]!), rows = g.parts.map((q) => { const v = Math.round(q.gap); return `<section class="${q === far && v > 0 ? 'far' : ''}"><h4><span>${q.name}</span><b class="${v > 0 ? 'bad' : v < 0 ? 'gana' : ''}">${v > 0 ? `te faltan ${n0(v)}` : v < 0 ? `le sacas ${n0(v)}` : 'iguales'}</b></h4><div class="bars">${bar(q.mine, 'me', 'Tú')}${bar(q.hers, '', g.rival.name)}</div><p>${esc(q.says)}</p></section>`; }).join('');
    const b = this.best, cheap = b === 'wait' ? '<p class="k">El gabinete está probando qué da más puntos…</p>' : !b ? '<p>Hoy nada de lo que puedes pagar da puntos de más. Junta dinero o mira la parte más larga de arriba.</p>' : `<div class="who">${face(b.advice.by)}<div><b>${esc(b.advice.title)}</b><p>${esc(b.advice.why)} Daría ${Math.round(b.gain) === 1 ? '1 punto' : `unos ${n0(b.gain)} puntos`} en ${b.months} meses, sobre todo en ${PART_NAME[b.part].toLowerCase()}. Es un estimado.</p></div><button class="btn main" data-do="gab" data-v="best">Ver el consejo</button></div>`;
    return `<div class="body lag"><p class="lead">${g.ahead ? `Vas de primera. Le llevas ${n0(d)} puntos a ${esc(g.rival.name)}.` : `${esc(g.rival.name)} te lleva ${n0(d)} puntos. Así se reparten:`}</p><div class="cols">${rows}</div><section class="cheap"><h3>${g.ahead ? 'Lo que más puntos da hoy' : 'Lo más barato para acortarla'}</h3>${cheap}</section></div>`;
  }
  /** Pasa el atajo a la tarjeta. */
  takeBest(): void { if (this.best && this.best !== 'wait') { this.now = this.best.advice; this.since = this.month; this.shut = false; } }
}
