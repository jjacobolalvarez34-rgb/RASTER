// APAGÓN: la partida contada en una gráfica, al final. Una línea por ciudad, la tuya es la única con luz.
import { ERAS, ROUNDS, dateAt, eventOf, goalOf, type World } from './rules.ts';
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Por rondas se cuentan puntos, no el índice: empieza en cero y suma lo de cada ronda. */
const line = (w: World, i: number): number[] => { if (!w.round) return w.cities[i]?.hist.index ?? []; let t = 0; return [0, ...w.round.log.map((q) => (t += q.rows.find((x) => x.city === i)?.points ?? 0))]; };
const when = (w: World, m: number): string => { const q = w.round?.log[m - 1]; return !w.round ? dateAt(m) : q ? `Ronda ${m}: ${goalOf(q.goal).name}` : 'Al empezar'; };

/** Lo que pasó, en una frase: quién pasó a quién y cuándo. */
export function story(w: World): string {
  const me = line(w, 0), n = me.length; if (n < 6) return '';
  if (w.round) { const mine = w.round.log.filter((q) => (q.rows.find((x) => x.city === 0)?.points ?? 0) === q.rows[0]!.points).map((q) => goalOf(q.goal).name); return mine.length ? `Ganaste ${mine.length} de ${ROUNDS} rondas: ${mine.join(', ')}.` : 'No ganaste ninguna ronda. Los segundos puestos también suman.'; }
  const best = (m: number): number => Math.max(...[1, 2, 3].map((i) => line(w, i)[m] ?? 0)), up = (m: number): boolean => (me[m] ?? 0) >= best(m);
  const lead = Array.from({ length: n }, (_, m) => m).filter(up).length; let since = n - 1; const now = up(n - 1); while (since > 0 && up(since - 1) === now) since--;
  const last = [1, 2, 3].sort((a, b) => (line(w, b)[n - 1] ?? 0) - (line(w, a)[n - 1] ?? 0))[0]!, name = w.cities[last]!.name;
  if (now) return since === 0 ? 'Fuiste adelante en el índice de principio a fin.' : `Tomaste la punta del índice en ${dateAt(since)} y no la soltaste.`;
  if (lead === 0) return `Nunca fuiste adelante en el índice. ${name} terminó arriba.`;
  // Quién iba primero justo cuando se perdió la punta.
  const who = [1, 2, 3].sort((a, b) => (line(w, b)[since] ?? 0) - (line(w, a)[since] ?? 0))[0]!;
  return `${w.cities[who]!.name} te quitó la punta del índice en ${dateAt(since)}.`;
}
/** Cuatro decisiones de la partida: primero las que volvieron, después las cartas y después las más recientes. */
export function chosen(w: World): string {
  const all = (w.chose ?? []).flatMap(([m, id, i]) => { const e = eventOf(id), c = e?.choices[i]; return e && c ? [{ m, title: e.title, label: c.label, weight: e.tag === 'Lo que decidiste' ? 2 : e.by ? 1 : 0 }] : []; });
  const top = all.sort((a, b) => b.weight - a.weight || b.m - a.m).slice(0, 4).sort((a, b) => a.m - b.m); if (top.length < 2) return '';
  return `<div class="chosen"><h3>Lo que decidiste</h3>${top.map((q) => `<div><span class="k">${dateAt(q.m).replace(/^./, (x) => x.toUpperCase())}. ${esc(q.title)}</span><b>${esc(q.label)}</b></div>`).join('')}</div>`;
}
export function recap(w: World): string {
  const all = w.cities.map((_, i) => line(w, i)), n = Math.max(...all.map((h) => h.length)); if (n < 6) return '';
  const grain = w.round ? 10 : 100, top = Math.max(grain, Math.ceil(Math.max(...all.flat()) / grain) * grain), X = (m: number): number => (m / (n - 1)) * 100, Y = (v: number): number => 100 - (Math.max(0, v) / top) * 100;
  const path = (h: number[]): string => `M${h.map((v, m) => `${X(m).toFixed(2)} ${Y(v).toFixed(2)}`).join('L')}`;
  const ends = all.map((h, i) => ({ i, y: Y(h[h.length - 1] ?? 0) })).sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) ends[i]!.y = Math.max(ends[i]!.y, ends[i - 1]!.y + 9); const over = (ends[ends.length - 1]?.y ?? 0) - 100; if (over > 0) for (const e of ends) e.y -= over;
  const era = w.round ? [] : w.cities[0]!.hist.era ?? [], marks = ERAS.filter((e) => e.era > 1).map((e) => ({ e, m: era.findIndex((x) => x >= e.era) })).filter((q) => q.m > 0);
  const at = (y: number): number => (w.round ? y + 1 : Math.max(0, y * 12 - 2)), years = w.round ? w.round.log.map((_, i) => i) : Array.from({ length: Math.floor((n + 1) / 12) + 1 }, (_, i) => i).filter((i) => n < 90 || i % 2 === 0);
  return `<div class="recap"><h3>${w.round ? 'Puntos, ronda por ronda' : 'Índice de cada ciudad, mes a mes'}</h3><div class="plot big" data-recap><svg class="chart" viewBox="0 0 100 100" preserveAspectRatio="none">${[0, 0.5, 1].map((f) => `<line x1="0" x2="100" y1="${f * 100}" y2="${f * 100}"/>`).join('')}${marks.map((q) => `<line class="era" x1="${X(q.m).toFixed(2)}" x2="${X(q.m).toFixed(2)}" y1="0" y2="100"/>`).join('')}${[1, 2, 3, 0].map((i) => ((all[i]?.length ?? 0) > 1 ? `<path class="${i ? '' : 'me'}" d="${path(all[i]!)}"/>` : '')).join('')}<line class="cross" x1="0" x2="0" y1="0" y2="100" hidden/></svg><div class="in">${marks.map((q, i) => `<i class="mk" style="left:${X(q.m).toFixed(1)}%${i === 0 && X(marks[1]?.m ?? 1e3) - X(q.m) < 16 ? ';transform:translateX(-100%)' : X(q.m) - X(marks[i - 1]?.m ?? -1e3) < 30 ? ';transform:translateX(.25rem)' : ''}">${q.e.name}</i>`).join('')}${years.map((y) => `<em style="left:${X(at(y)).toFixed(1)}%${w.round && y === years.length - 1 ? ';transform:translateX(-100%)' : ''}">${w.round ? (n > 1 ? y + 1 : '') : `Año ${y + 1}`}</em>`).join('')}<div class="read" hidden></div></div>${ends.map((e) => `<span class="${e.i ? '' : 'me'}" style="top:${e.y.toFixed(1)}%">${esc(w.cities[e.i]!.name)}</span>`).join('')}<b class="ax" style="top:0">${top}</b><b class="ax" style="top:50%">${top / 2}</b></div><p class="sub">${esc(story(w))}</p></div>`;
}
/** La lectura al pasar el mouse: el mes y los puntos de las cuatro, de mayor a menor. */
export function readRecap(root: HTMLElement, w: World): void {
  const box = root.querySelector<HTMLElement>('[data-recap]'), cross = box?.querySelector<SVGLineElement>('.cross'), read = box?.querySelector<HTMLElement>('.read'); if (!box || !cross || !read) return; const n = line(w, 0).length;
  box.addEventListener('pointermove', (e) => {
    const r = box.querySelector('svg')!.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), m = Math.round(f * (n - 1)), x = String((m / (n - 1)) * 100);
    cross.setAttribute('x1', x); cross.setAttribute('x2', x); cross.removeAttribute('hidden'); read.hidden = false; read.style.left = f > 0.6 ? 'auto' : `calc(${x}% + .75rem)`; read.style.right = f > 0.6 ? `calc(${String(100 - Number(x))}% + .75rem)` : 'auto';
    read.innerHTML = `<div class="k">${when(w, m)}</div>${w.cities.map((c, i) => ({ c, i, v: line(w, i)[m] ?? 0 })).sort((a, b) => b.v - a.v).map((q) => `<div class="${q.i ? '' : 'lit'}"><span>${esc(q.c.name)}</span><span>${q.v}</span></div>`).join('')}`;
  });
  box.addEventListener('pointerleave', () => { cross.setAttribute('hidden', ''); read.hidden = true; });
}
