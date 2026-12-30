// APAGÓN: las gráficas de los despachos. Todo sale como texto HTML, con el mismo concreto y la misma cal del resto.
// El valor siempre va escrito al lado de la barra: el color ayuda, pero nunca es lo único que dice algo.
import { PEOPLE } from './rules.ts';

const esc = (t: string): string => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const part = (v: number, top: number): string => `${Math.max(0, Math.min(100, (v / Math.max(1e-6, top)) * 100)).toFixed(1)}%`;
export const short = (v: number): string => (Math.abs(v) >= 9999.5 ? `${(v / 1000).toLocaleString('es-CO', { maximumFractionDigits: 0 })} mil` : Math.round(v).toLocaleString('es-CO'));

export interface Bar { label: string; v: number; says: string; cls?: string; to?: string }
/** Barras acostadas que arrancan del mismo borde: sirven para comparar tamaños. */
export function bars(list: Bar[], top = Math.max(...list.map((b) => Math.abs(b.v)), 1e-6)): string {
  return `<div class="bars">${list.map((b) => { const tag = b.to ? 'button' : 'div'; return `<${tag} class="${b.cls ?? ''}"${b.to ? ` data-do="${b.to}"` : ''}><span>${esc(b.label)}</span><i><u style="width:${part(Math.abs(b.v), top)}"></u></i><b>${esc(b.says)}</b></${tag}>`; }).join('')}</div>`;
}
/** Causas que suben o bajan: a la derecha del centro lo que ayuda, a la izquierda lo que estorba. */
export function causes(list: { label: string; value: number }[], top: number, says: (v: number) => string): string {
  return `<div class="causes">${list.map((l) => `<div class="${l.value < 0 ? 'less' : 'more'}"><span>${esc(l.label)}</span><b>${says(l.value)}</b><i><u style="width:${(Math.min(1, Math.abs(l.value) / Math.max(1e-6, top)) * 50).toFixed(1)}%"></u></i></div>`).join('')}</div>`;
}
/** Lo que entra arriba y lo que sale abajo, con la misma escala, partido en pedazos. */
export function flows(rows: { v: number; cls: string }[][], top: number): string {
  return `<div class="flows">${rows.map((r) => `<i>${r.filter((q) => q.v >= 0.5).map((q) => `<u class="${q.cls}" style="width:${part(q.v, top)}"></u>`).join('')}</i>`).join('')}</div>`;
}

export interface Serie { name: string; h: readonly number[]; me?: boolean }
interface Drawn { series: Serie[]; n: number; end: number; says: (v: number) => string }
const drawn = new Map<string, Drawn>();
/** Una línea por serie, un solo eje, y el nombre al final de cada línea. `end` es el mes de hoy; `low`, la raya de peligro. */
export function plot(id: string, series: Serie[], o: { end: number; n?: number; says?: (v: number) => string; top?: number; low?: { v: number; says: string }; tall?: boolean }): string {
  const cut = series.map((s) => ({ ...s, h: s.h.slice(-(o.n ?? 60)) })), n = Math.max(...cut.map((s) => s.h.length)), says = o.says ?? short;
  if (n < 2) return '<p class="k">La línea empieza a verse en dos meses.</p>';
  const most = Math.max(1, ...cut.flatMap((s) => s.h)), least = Math.min(0, ...cut.flatMap((s) => s.h)), top = o.top ?? most * 1.06, span = top - least, y = (v: number): number => ((top - v) / span) * 100, x = (i: number, len: number): number => ((n - len + i) / (n - 1)) * 100;
  drawn.set(id, { series: cut, n, end: o.end, says });
  const ends = cut.map((s) => ({ s, y: y(s.h[s.h.length - 1] ?? 0) })).sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) ends[i]!.y = Math.max(ends[i]!.y, ends[i - 1]!.y + 14); const over = Math.max(0, (ends[ends.length - 1]?.y ?? 0) - 100); if (over) for (let i = ends.length - 1; i >= 0; i--) ends[i]!.y = Math.min(ends[i]!.y, 100 - (ends.length - 1 - i) * 14);
  // Una raya por enero, con su año.
  const years: string[] = [], marks: string[] = []; for (let i = 0; i < n; i++) { const m = o.end - (n - 1 - i); if (m > 0 && (m + 2) % 12 === 0) { const at = x(i, n); years.push(`<line x1="${at.toFixed(2)}" x2="${at.toFixed(2)}" y1="0" y2="100"/>`); if (at < 94) marks.push(`<em style="left:${at.toFixed(1)}%">año ${(m + 2) / 12 + 1}</em>`); } }
  const zero = y(0);
  return `<div class="plot ${o.tall ? 'tall' : ''}"><div class="area" data-plot="${id}" data-tip=""><svg viewBox="0 0 100 100" preserveAspectRatio="none">${years.join('')}<line class="base" x1="0" x2="100" y1="${zero.toFixed(2)}" y2="${zero.toFixed(2)}"/>${o.low ? `<line class="low" x1="0" x2="100" y1="${y(o.low.v).toFixed(2)}" y2="${y(o.low.v).toFixed(2)}"/>` : ''}${[...cut].sort((a, b) => Number(a.me ?? false) - Number(b.me ?? false)).map((s) => (s.h.length > 1 ? `<path class="${s.me ? 'me' : ''}" d="M${s.h.map((v, i) => `${x(i, s.h.length).toFixed(2)} ${y(v).toFixed(2)}`).join('L')}"/>` : '')).join('')}</svg><i class="cross" hidden></i>${o.low ? `<small class="low" style="top:${y(o.low.v).toFixed(1)}%">${esc(o.low.says)}</small>` : ''}</div>${ends.map((e) => `<span class="${e.s.me ? 'me' : ''}" style="--y:${e.y.toFixed(1)}"><b>${says(e.s.h[e.s.h.length - 1] ?? 0)}</b>${series.length > 1 ? ` ${esc(e.s.name)}` : ''}</span>`).join('')}<div class="years">${marks.join('')}</div></div>`;
}
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** Lo que valía cada línea en el mes que se está señalando. `u` va de 0 a 1 a lo ancho. */
export function reading(id: string, u: number): { at: number; rows: string } | null {
  const d = drawn.get(id); if (!d) return null; const i = Math.max(0, Math.min(d.n - 1, Math.round(u * (d.n - 1)))), m = Math.max(0, d.end - (d.n - 1 - i));
  const rows = d.series.map((s) => ({ s, v: s.h[i - (d.n - s.h.length)] })).filter((q) => q.v !== undefined).sort((a, b) => b.v! - a.v!).map((q) => `${q.s.name}|${d.says(q.v!)}`);
  return { at: i / (d.n - 1), rows: [`${MONTHS[(m + 2) % 12]!}, año ${Math.floor((m + 2) / 12) + 1}`, ...rows].join('\n') };
}
export const folk = (v: number): string => short(v * PEOPLE);
