// APAGÓN: las señales que flotan encima de los edificios. Dicen qué le pasa a cada uno sin tener que tocarlo.
import { RES, RES_NAME, TICKS, canUpgrade, edgeOf, inward, kind, lostAt, nextTier, type Building, type City, type Res, type Stock, type World } from './rules.ts';
import { lotX, lotZ, type Engine } from './engine.ts';
import { icon } from './icons.ts';

/** `tone`: bad arde o falla, warn hay que mirarlo, work en obra, off apagado, good se puede mejorar. */
export interface Sign { lot: number; tone: 'bad' | 'warn' | 'work' | 'off' | 'good'; icon: string; says: string; /** De 0 a 1, cuánto va la obra. */ part?: number; /** Meses que faltan. */ left?: number; rank: number; /** Letrero con texto, el de una vecina: al tocarlo se abre Región. */ label?: string; city?: number; /** Una escena de la calle: dónde queda y cuál es. */ spot?: [number, number]; scene?: string }
const MOST = 14, MOST_UP = 3;

const lacks = (c: City, b: Building): Res | undefined => { const u = kind(b.kind).uses ?? {}; return RES.find((r) => r !== 'energy' && u[r] && (c.rep.flow[r].short > 0.2 || c.stock[r as Stock] < 1)); };
/** Lo que amerita señal en esta ciudad, lo más grave primero. */
export function signsOf(w: World, c: City): Sign[] {
  const out: Sign[] = [], ups: Sign[] = [], add = (b: Building, rank: number, tone: Sign['tone'], ic: string, says: string, more: Partial<Sign> = {}): void => { out.push({ lot: b.lot, rank, tone, icon: ic, says, ...more }); };
  for (const b of c.buildings) {
    const kd = kind(b.kind), lack = lacks(c, b);
    if (b.work > 0) { const all = kind(b.next ?? b.kind).months * TICKS, left = Math.ceil(b.work / TICKS); add(b, 2, 'work', 'wrench', `${b.next ? `Pasa a ${kind(b.next).name}` : 'En obra'}: ${left} ${left === 1 ? 'mes' : 'meses'}`, { part: 1 - b.work / Math.max(1, all), left }); }
    else if (lostAt(c, b.lot)) { const by = w.cities.find((o) => o !== c && (c.lost?.[edgeOf(c, o.id)] ?? 0) > 0 && inward(c, b.lot, edgeOf(c, o.id)) < 0); add(b, 0, 'bad', 'push', `Lo tiene ${by?.name ?? 'una vecina'}: se recupera empujando de vuelta`); }
    else if (b.hurt > 0) { const left = Math.ceil(b.hurt / TICKS); add(b, 0, 'bad', 'fire', `Dañado: vuelve en ${left} ${left === 1 ? 'mes' : 'meses'}`); }
    else if (b.idle) add(b, 6, 'off', 'off', 'Lo apagaste');
    else if (!b.lit) add(b, 1, 'bad', 'energy', 'Sin energía');
    else if (lack && b.eff < 0.75) add(b, 3, 'warn', lack, `Le falta ${RES_NAME[lack].toLowerCase()}`);
    else if (b.wear > 0.45) add(b, 4, 'warn', 'wear', 'Muy desgastado: hay que repararlo');
    else if (kd.jobs && b.eff < 0.55 && c.rep.jobs > c.rep.workers * 1.03) add(b, 5, 'warn', 'people', 'Le falta gente para trabajar');
    else if (ups.length < MOST_UP && nextTier(b.kind) && canUpgrade(w, c, b.lot).ok) ups.push({ lot: b.lot, rank: 7, tone: 'good', icon: 'up', says: `Se puede mejorar a ${nextTier(b.kind)!.name}` });
  }
  return [...out, ...ups].sort((a, b) => a.rank - b.rank).slice(0, MOST);
}

/** Pone cada señal encima de su edificio y la mueve con la cámara. */
export class Signs {
  private readonly at = new Map<number, { el: HTMLElement; key: string; spot: string; side?: boolean; wide?: number; pos?: [number, number] }>();
  private readonly tag: HTMLElement; private tagSpot = '';
  /** Lote que se está señalando con el ratón. */
  over = -1; name = '';
  constructor(private readonly root: HTMLElement, private readonly eng: Engine) { this.tag = document.createElement('div'); this.tag.className = 'name'; this.tag.hidden = true; root.append(this.tag); }
  set(list: Sign[]): void {
    const keep = new Set(list.map((s) => s.lot)); for (const [l, q] of this.at) if (!keep.has(l)) { q.el.remove(); this.at.delete(l); }
    for (const s of list) {
      let q = this.at.get(s.lot); if (!q) { const el = document.createElement('button'); el.dataset.do = 'sign'; el.dataset.v = String(s.lot); this.root.append(el); q = { el, key: '', spot: '' }; this.at.set(s.lot, q); }
      const key = `${s.tone}${s.icon}${s.says}${s.label ?? ''}${s.part?.toFixed(2) ?? ''}${s.spot?.join() ?? ''}`; if (key === q.key) continue; q.key = key; q.side = !!s.label && !s.spot; if (s.spot) q.pos = s.spot; else delete q.pos; if (s.scene) { q.el.dataset.do = 'scene'; q.el.dataset.v = s.scene; } q.wide = 0; q.el.className = `sign ${s.tone}${s.scene ? ' side scene' : s.label ? ' side' : ''}`; if (s.city) q.el.dataset.city = String(s.city); else delete q.el.dataset.city; q.el.dataset.tip = s.says; q.el.setAttribute('aria-label', s.says);
      q.el.innerHTML = s.label ? `${icon(s.icon)}<b>${s.label}</b>` : `${icon(s.icon)}${s.left ? `<b>${s.left}</b><i style="width:${(100 * (s.part ?? 0)).toFixed(0)}%"></i>` : ''}`;
    }
  }
  /** Cada cuadro. */
  place(): void {
    const far = this.eng.cam.now.dist > 290; this.root.classList.toggle('far', far);
    for (const [l, q] of this.at) { const s = q.side ? this.rim(l, q) : q.pos ? this.event(q.pos, q) : this.spot(l); if (s !== q.spot) { q.spot = s; q.el.style.transform = s; } }
    const on = this.over >= 0 && this.name !== ''; if (this.tag.hidden === on) this.tag.hidden = !on; if (!on) return;
    if (this.tag.textContent !== this.name) this.tag.textContent = this.name; this.tag.classList.toggle('up', this.at.has(this.over)); const s = this.spot(this.over); if (s !== this.tagSpot) { this.tagSpot = s; this.tag.style.transform = s; }
  }
  /** El letrero de una vecina no se sale de la pantalla: si su lado no se ve, se queda en el borde, hacia allá. */
  private rim(l: number, q: { el: HTMLElement; wide?: number }): string {
    const p = this.eng.project(lotX(l), 6, lotZ(l)); if (!p) return 'translate(-99rem,0)'; q.wide ||= q.el.offsetWidth; const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), small = innerWidth < 860;
    const lo = small ? 0.75 : 17.5, hi = innerWidth / rem - q.wide / rem - (this.root.parentElement!.classList.contains('lesson') && !small ? 20.5 : 1), x = Math.max(lo, Math.min(hi, p[0] * innerWidth / rem)), low = innerHeight / rem - (x < 39.5 ? 20.5 : 13.75), y = Math.max(6.5, Math.min(low, p[1] * innerHeight / rem));
    return `translate(${(x * rem).toFixed(1)}px,${(y * rem).toFixed(1)}px)`;
  }
  /** El letrero de una escena no se mete debajo de los avisos: se corre al lado. */
  private event(at: [number, number], q: { el: HTMLElement; wide?: number }): string {
    const p = this.eng.project(at[0], 9, at[1]); if (!p) return 'translate(-99rem,0)'; q.wide ||= q.el.offsetWidth; let x = p[0] * innerWidth; const y = p[1] * innerHeight, box = innerWidth < 860 ? null : this.root.parentElement!.querySelector('#advice')?.getBoundingClientRect();
    if (box?.width && y > box.top && y < box.bottom + 36 && x + q.wide > box.left && x < box.right + 24) x = box.right + 24; return `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
  private spot(l: number): string { return this.point(lotX(l), Math.max(5, this.eng.topOf(l)) + 3, lotZ(l)); }
  private point(x: number, y: number, z: number): string { const p = this.eng.project(x, y, z); return p ? `translate(${(p[0] * innerWidth).toFixed(1)}px,${(p[1] * innerHeight).toFixed(1)}px)` : 'translate(-99rem,0)'; }
}
