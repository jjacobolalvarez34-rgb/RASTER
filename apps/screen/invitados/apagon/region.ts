// APAGÓN: la región. Al alejarse se ven las otras ciudades con los edificios que tienen, en su sitio, y se puede ir hasta ellas.
import { ERAS, PEOPLE, SIDE, VOTES, at, clashOf, edgeOf, indexOf, kind, pact, shareOf, type City, type World } from './rules.ts';
import { MAKES } from './builds.ts';
import { Kit, type Built, type Cube } from './kit.ts';
import { icon } from './icons.ts';

const P = 34, MID = (SIDE - 1) / 2;
/** A cuánto queda una ciudad de otra, desde dónde se está mirando la región y hasta dónde se puede alejar. */
export const APART = 800, WIDE = 900, MOST = 2750, NEARBY = 620;
/** Dónde empieza el mar, al sur. */
export const COAST = 1330;
export interface Spot { id: number; x: number; z: number }
/** Para armar una escena con las ciudades en otro sitio. El juego no lo usa: solo la guerra de prueba. */
export const staged: { at: ((w: World, view: number) => Spot[]) | null } = { at: null };

const riverX = (c: City, row: number): number => { let s = 0, n = 0; for (let x = 0; x < SIDE; x++) if (c.terrain[row * SIDE + x] === 'river') { s += (x - MID) * P; n++; } return n ? s / n : 0; };
/** Dónde queda cada ciudad vista desde `view`. El mapa se arma desde la del jugador, así que siempre es el mismo. */
export function layout(w: World, view: number): Spot[] {
  if (staged.at) return staged.at(w, view);
  const home = w.cities[0]!, all = w.cities.map((o): Spot => {
    if (o === home) return { id: 0, x: 0, z: 0 }; const e = edgeOf(home, o.id);
    // Las del norte y el sur se corren para que el río pase también por ellas.
    return e === 0 || e === 2 ? { id: o.id, x: riverX(home, e ? SIDE - 1 : 0) - riverX(o, MID), z: e ? APART : -APART } : { id: o.id, x: e === 1 ? APART : -APART, z: -70 };
  }), v = all[view]!;
  return all.map((s) => ({ id: s.id, x: s.x - v.x, z: s.z - v.z }));
}

const shapes = new Map<string, Cube[]>();
/** Lo grande de un edificio: lo que se alcanza a ver desde lejos. */
function shape(id: string, seed: number): Cube[] {
  const v = seed % 3, key = `${id}${v}`; let q = shapes.get(key);
  if (!q) { const k = new Kit(v * 977 + 13, 0.15, kind(id).era); MAKES[id]?.(k); q = [...k.out.cubes].filter((c) => c.h > 1.2 || c.w * c.d > 90).sort((a, b) => b.w * b.h * b.d - a.w * a.h * a.d).slice(0, 9); shapes.set(key, q); }
  return q;
}
export const townKey = (c: City): string => `${c.era}.${c.buildings.length}.${c.buildings.reduce((a, b) => a + b.lot * 3 + b.id + (b.work > 0 ? 1 : 0), 0)}`;
/** Una ciudad vista de lejos: sus lotes de verdad. `wet`: si ahí pasa el río que se está dibujando. */
export function town(c: City, wet: (x: number, z: number) => boolean): Built {
  const k = new Kit(c.id + 5, 0, c.era);
  for (const b of c.buildings) {
    if (b.kind === 'puente' || !at(c, b.lot)) continue; const x = ((b.lot % SIDE) - MID) * P, z = (Math.floor(b.lot / SIDE) - MID) * P; if (wet(x, z)) continue;
    k.add(x, 0, z, P + 7, 0.7, P + 7, c.era < 2 ? '#3a342a' : '#303336'); k.add(x, 0, z, 25, 1.3, 25, c.era < 2 ? '#3b4024' : '#4a4943');
    if (b.work > 0 && !b.next) { k.add(x, 1, z, 14, 9, 14, '#574a33'); continue; }
    const turn = [0, 0, 1, -1][b.seed % 4]!; for (const q of shape(b.kind, b.seed)) k.out.cubes.push(turn ? { ...q, x: x - q.z * turn, z: z + q.x * turn, w: q.d, d: q.w } : { ...q, x: x + q.x, z: z + q.z });
  }
  k.out.top = 130; return k.out;
}
/** Lo que hay entre las ciudades: caminos, sembrados, bosque, lomas, la cordillera y la costa. */
export function land(w: World): Built {
  const home = w.cities[0]!, spots = layout(w, 0), up = riverX(home, 0), down = riverX(home, SIDE - 1), riverAt = (z: number): number => (z < -330 ? up : z > 330 ? down : (up + down) / 2);
  const k = new Kit(w.seed + 11, 1, 1), edge = MID * P + 40;
  const free = (x: number, z: number, r: number): boolean => spots.every((s) => Math.max(Math.abs(x - s.x), Math.abs(z - s.z)) > edge + r) && Math.abs(x - riverAt(z)) > 34 + r && z < COAST - 70 - r;
  // Un cerro son varios bloques montados unos en otros: abajo monte, arriba piedra y nieve.
  const heap = (x: number, z: number, r: number, h: number): void => {
    const n = Math.min(26, Math.round(8 + r / 9)); for (let i = 0; i < n; i++) { const a = k.rr(0, 6.283), q = Math.sqrt(k.r()) * r, up = 1 - q / r, w = k.rr(0.3, 0.5) * r * (1.25 - up * 0.6), top = h * (0.22 + 0.78 * up ** 1.3) * k.rr(0.8, 1.05); k.add(x + Math.cos(a) * q, -3, z + Math.sin(a) * q, w, top, w * k.rr(0.75, 1.15), top > 165 ? '#b9b9b4' : top > 80 ? k.el(['#5d5a52', '#6a665b']) : k.el(['#38442a', '#424b30', '#4b4f35'])); }
  };
  // Las carreteras salen del borde de tu ciudad, y las otras se unen por las esquinas.
  const road = (x0: number, z0: number, x1: number, z1: number): void => { k.add((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.abs(x1 - x0) + 10, 1.2, Math.abs(z1 - z0) + 10, '#4d463a'); };
  const [, ...rest] = spots, side = rest.find((s) => Math.abs(s.x) > Math.abs(s.z)), reach = 215;
  for (const s of rest) if (s === side) road(Math.sign(s.x) * edge, s.z, s.x - Math.sign(s.x) * reach, s.z); else { road(s.x, Math.sign(s.z) * edge, s.x, s.z - Math.sign(s.z) * reach); if (side) { const dx = Math.sign(side.x), dz = Math.sign(s.z); road(s.x + dx * reach, s.z, side.x, s.z); road(side.x, s.z, side.x, side.z + dz * reach); } }
  // Sembrados, en cuadros alrededor de cada ciudad.
  for (const s of spots) for (let i = 0; i < 90; i++) { const a = k.rr(0, 6.283), q = edge - 60 + k.rr(0, 230), x = Math.round((s.x + Math.cos(a) * q) / 44) * 44, z = Math.round((s.z + Math.sin(a) * q) / 34) * 34; if (free(x, z, 22) || (s.id && spots.every((o) => Math.max(Math.abs(x - o.x), Math.abs(z - o.z)) > (o.id ? 262 : edge + 22)) && Math.abs(x - riverAt(z)) > 60)) { const tone = k.el(['#55532a', '#465226', '#655a30', '#3a4a26', '#5c4c2c']); k.add(x, 0, z, 41, k.rr(0.9, 1.4), 31, tone); for (let j = 0; j < 4; j++) k.add(x, 1, z - 11 + j * 7.4, 39, 1.1, 2.4, '#33401f'); } }
  const wood = ['#1f3322', '#243b27', '#28422b', '#2f4a30'];
  for (let i = 0; i < 120; i++) { const X = k.rr(-1750, 1750), Z = k.rr(-1650, COAST), n = k.ri(9, 24); for (let j = 0; j < n; j++) { const x = X + k.rr(-60, 60), z = Z + k.rr(-60, 60), wd = k.rr(9, 17); if (free(x, z, wd / 2)) k.add(x, 0, z, wd, k.rr(8, 17), wd * k.rr(0.8, 1.2), k.el(wood)); } }
  for (let i = 0; i < 46; i++) { const x = k.rr(-1600, 1600), z = k.rr(-1500, COAST - 100), rr = k.rr(40, 95); if (free(x, z, rr + 70)) heap(x, z, rr, k.rr(18, 60)); }
  // La cordillera, por todos los lados menos el mar.
  for (let i = 0; i < 64; i++) { const a = k.rr(2.75, 6.68), q = k.rr(1330, 2300), x = Math.cos(a) * q, z = Math.sin(a) * q * 0.95, rr = k.rr(110, 210); if (z < COAST - 260 && free(x, z, rr)) heap(x, z, rr, k.rr(80, 230) * (0.6 + (q - 1330) / 1400)); }
  k.out.top = 260; return k.out;
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), num = (n: number): string => Math.round(n).toLocaleString('es-CO').replace(/ /g, '.');
/** Lo más importante que está haciendo una ciudad, a la vista de cualquiera. */
export function doing(w: World, q: City): { says: string; tone: '' | 'bad' | 'lit' } {
  const best = [...w.cities].sort((a, b) => indexOf(w, b) - indexOf(w, a))[0];
  if (q.dead) return { says: 'Se apagó', tone: 'bad' };
  if (w.mode === 'partida') {
    if (q.candle > 0) return { says: `Gran Vela: gana en ${12 - q.candle} meses`, tone: q.human ? 'lit' : 'bad' };
    if (q.reign > 0) return { says: `Domina: gana en ${6 - q.reign} meses`, tone: q.human ? 'lit' : 'bad' };
    if (q.presidencies >= VOTES - 1) return { says: 'Le falta una votación', tone: q.human ? 'lit' : 'bad' };
  }
  if (!q.human && clashOf(w, q.id, 0)?.by === q.id) return { says: 'Viene por tu frontera', tone: 'bad' };
  if (!q.human && pact(w, 0, q.id, 'paz')) return { says: 'En paz contigo', tone: '' };
  if (!q.human && pact(w, 0, q.id, 'comercio')) return { says: 'Comercia contigo', tone: '' };
  if (q.eraWork) return { says: `Pasa a ${ERAS[q.era]?.name ?? ''}`, tone: '' };
  return best === q ? { says: 'Va de primera', tone: 'lit' } : { says: `Mueve ${Math.round(shareOf(w, q) * 100)} % de la región`, tone: '' };
}

/** Las fichas que flotan sobre cada ciudad cuando se mira la región. */
export class RegionCards {
  private readonly cards = new Map<number, { el: HTMLElement; was: string; side: number }>();
  constructor(private readonly root: HTMLElement) {}
  set(w: World, view: number): void {
    const most = Math.max(...w.cities.map((q) => shareOf(w, q)), 0.01), order = [...w.cities].sort((a, b) => indexOf(w, b) - indexOf(w, a));
    for (const q of w.cities) {
      let c = this.cards.get(q.id); if (!c) { const el = document.createElement('div'); el.className = 'city'; this.root.append(el); c = { el, was: '', side: 0 }; this.cards.set(q.id, c); }
      const d = doing(w, q), seen = q.id === 0 || w.seen.some((s) => s.by === 0 && s.of === q.id), html = `<b><i>${order.indexOf(q) + 1}</i>${esc(q.name)}</b><span class="k">${ERAS[q.era - 1]!.name} · ${num(q.people * PEOPLE)} hab.</span><span class="bar"><i style="width:${((shareOf(w, q) / most) * 100).toFixed(0)}%"></i></span><span class="now ${d.tone}">${esc(d.says)}</span><span class="acts">${seen ? `<button class="btn" data-do="go" data-v="${q.id}">${icon('eye')}${q.id === view ? 'Acercarse' : 'Ir'}</button>` : `<button class="btn" data-do="rival" data-v="${q.id}">${icon('spy')}Espiar para entrar</button>`}${q.id && seen ? `<button class="btn" data-do="rival" data-v="${q.id}">${icon('region')}Tratos</button>` : ''}</span>`;
      if (html !== c.was) { c.was = html; c.el.innerHTML = html; c.el.classList.toggle('mine', q.id === 0); c.el.dataset.do = seen ? 'go' : 'rival'; c.el.dataset.v = String(q.id); }
    }
  }
  /** Cada ficha va al lado de su ciudad, donde no tape a ninguna ni a otra ficha: arriba, a un lado o abajo. */
  place(spots: Spot[], project: (x: number, y: number, z: number) => [number, number] | null): void {
    type Rect = [number, number, number, number]; const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), top = (document.getElementById('bar')?.offsetHeight ?? 56) + 8, W = innerWidth, H = innerHeight, hide = 'translate(-99rem,0)';
    const seen = spots.flatMap((s) => { const p = [[-1, -1], [1, 1], [1, -1], [-1, 1]].map(([a, b]) => project(s.x + a! * 185, 0, s.z + b! * 185)); if (p.some((q) => !q)) return []; const x = p.map((q) => q![0] * W), y = p.map((q) => q![1] * H); return [{ s, r: [Math.min(...x), Math.min(...y) - 14, Math.max(...x), Math.max(...y)] as Rect }]; });
    const busy: Rect[] = [[0, H - 5 * rem, 15 * rem, H]], over = (a: Rect, b: Rect): number => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    for (const [id, c] of this.cards) {
      const q = seen.find((o) => o.s.id === id); if (!q || q.r[2] < 0 || q.r[0] > W || q.r[3] < 0 || q.r[1] > H) { c.el.style.transform = hide; continue; }
      const w = c.el.offsetWidth, h = c.el.offsetHeight, [l, t, r, b] = q.r, cx = (l + r) / 2 - w / 2, cy = (t + b) / 2 - h / 2; let best: Rect = [0, 0, 0, 0], low = 1e12;
      for (const [i, [x, y]] of ([[cx, t - h - 4], [r + 4, cy], [l - w - 4, cy], [cx, b + 4]] as const).entries()) {
        const px = Math.max(8, Math.min(W - w - 8, x)), py = Math.max(top, Math.min(H - h - 8, y)), a: Rect = [px, py, px + w, py + h], cost = (Math.abs(px - x) + Math.abs(py - y)) * 60 + i * 400 + (i === c.side ? 0 : 900) + busy.reduce((n, o) => n + over(a, o) * 3, 0) + seen.reduce((n, o) => n + over(a, o.r), 0);
        if (cost < low) { low = cost; best = a; c.side = i; }
      }
      busy.push(best); c.el.style.transform = `translate(${best[0].toFixed(1)}px,${best[1].toFixed(1)}px)`;
    }
  }
}
