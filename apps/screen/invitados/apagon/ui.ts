// APAGÓN: la interfaz. Solo pregunta y ordena; quien decide si se puede son las reglas.
import {
  BLOCS, BLOC_NAME, CALM_MONTHS, DOCTRINES, PERKS, ROUNDS, ERAS, FAMILIES, FAMILY_NAME, GRID_NAME, HEGEMONY, KINDS, LOAD_LIMIT, LOTS, MATCH_MONTHS, MAX_HIRED, OPS, PEOPLE, RES, RES_NAME, TICKS, VOTES, WORKING,
  EDGE_NAME, edgeOf, frontsOf, holdOf, inBand, lineOf, lostAt, opensAt, pushOf, goalOf, roundLeft, standing, around, at, balanceOf, isOpen, roadPrice, spillOf, bankDebt, busy, canBuild, canOp, canPlace, canUpgrade, CANDLE_GIFT, candleSteps, caughtChance, creditOf, creditorOf, crewPrice, crewWage, crews, dateOf, debtOf, eraNeeds, eventOf, feeOf, giftPrice, cash, indexOf, kind, loadOf, NEAR, rankOf, waysOf, monthOf, nextTier, nextVote,
  opPrice, pact, pactMood, persona, planOf, priceOf, rateOf, repairPrice, riskOf, shareOf, siegeOn, siteOf, smokeAt, spareOf, topUp, upkeepOf, votesOf, wants, wayOut, winners, weights,
  type Advice, type Bloc, type City, type Cmd, type Edge, type Family, type Goal, type Grid, type Kind, type Op, type Res, type Stock, type TradeMode, type World,
} from './rules.ts';
import type { Engine } from './engine.ts';
import { lotX, lotZ } from './engine.ts';
import { HUE, MiniMap } from './minimap.ts';
import { Cabinet } from './cabinet.ts';
import { face } from './faces.ts';
import { bars, causes, flows, folk, plot, reading } from './charts.ts';
import { NEARBY, RegionCards, WIDE } from './region.ts';
import { Signs, signsOf, type Sign } from './signs.ts';
import { icon } from './icons.ts';
import { options, saveOptions, type Session } from './session.ts';
import type { NearBy, Sfx, Sound } from './sound.ts';
import { onThumbs, thumb } from './thumb.ts';

/** Una cifra no se separa de su signo ni de su unidad al partir el renglón. */
const tied = (s: string): string => s.replace(/ (?=%|[+−]\d|\d+ meses)/g, '\u00a0');
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const num = (v: number): string => (Math.abs(v) >= 100000 ? `${(v / 1000).toLocaleString('es-CO', { maximumFractionDigits: 0 })} mil` : Math.round(v).toLocaleString('es-CO'));
const sign = (v: number, d = 0): string => { const r = d ? Math.round(v * 10) / 10 : Math.round(v); return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r).toLocaleString('es-CO')}`; };
/** Una cifra con un decimal, como la fuerza de una frontera. */
const n1 = (v: number): string => v.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const mes = (n: number): string => `${n} ${n === 1 ? 'mes' : 'meses'}`;
const pct = (v: number): string => `${Math.round(v * 100)} %`;
/** El número de una meta de ronda, con su signo si es lo que cambió. */
const mark = (g: Goal, v: number): string => (g.how === 'cambio' ? sign(v) || '0' : v.toLocaleString('es-CO', { minimumFractionDigits: g.digits ?? 0, maximumFractionDigits: g.digits ?? 0 }));
const PLACE = ['Primera', 'Segunda', 'Tercera', 'Cuarta'] as const;
const heads = (v: number): string => num(v * PEOPLE);
/** Texto de ayuda en renglones: `rótulo|valor`. */
/** Si se maneja con el dedo: cambia lo que se explica. */
export const TOUCH = matchMedia('(pointer: coarse)').matches;
const tip = (...rows: string[]): string => ` data-tip="${esc(rows.filter(Boolean).join('\n'))}"`;
const meter = (v: number, cls = '', mark?: number): string => `<div class="meter ${cls}"><i style="width:${Math.max(0, Math.min(100, v * 100)).toFixed(1)}%"></i>${mark === undefined ? '' : `<b style="left:${(mark * 100).toFixed(1)}%"></b>`}</div>`;
const RICON: Record<Res | 'money', string> = { money: 'money', energy: 'energy', water: 'water', food: 'food', material: 'material', goods: 'goods' };
const TRADES: [TradeMode, string, string][] = [['auto', 'Todo', 'Vende lo que sobra y compra lo que falta'], ['compra', 'Compra', 'Compra lo que falta y guarda lo que sobra'], ['vende', 'Vende', 'Vende lo que sobra y aguanta lo que falta'], ['solo', 'Nada', 'No pasa por el comercio']];
const CARE = ['Abandono', 'Normal', 'A fondo'] as const;
export type Desk = 'economy' | 'people' | 'region' | 'news';
const DESKS: [Desk, string, string, string][] = [['economy', 'Economía', 'economy', 'F'], ['people', 'Gente', 'bloc', 'G'], ['region', 'Región', 'region', 'R'], ['news', 'Diario', 'news', 'N']];
type Layer = 'none' | 'front' | 'reach' | 'energy' | 'smoke' | 'wear' | 'eff' | 'terrain';
const LAYERS: [Layer, string, string, string][] = [['none', 'Ciudad', 'eye', 'Cada color es una familia de edificios'], ['front', 'Fronteras', 'push', 'Quién queda de cada lado y con cuánta fuerza'], ['reach', 'Reparto', 'trade', 'Hasta dónde llega lo que se reparte'], ['energy', 'Energía', 'energy', 'Quién da luz, quién la gasta y quién está a oscuras'], ['smoke', 'Humo', 'smoke', 'A quién le llega'], ['wear', 'Desgaste', 'wear', 'Qué está por dañarse'], ['eff', 'Rinde', 'eff', 'Cuánto rinde cada edificio'], ['terrain', 'Suelo', 'terrain', 'Tierra fértil, vetas y río']];
const LUZ = [255, 170, 84], RED = [255, 78, 46], CAL = [190, 184, 172], BLUE = [110, 178, 206];

/** Lo que se oye con algunas noticias y escenas. */
const NOISE: Record<string, Sfx> = { incendio: 'siren', ladrones: 'siren', corrupcion: 'siren', espia: 'siren', robos: 'siren', huelga: 'crowd', protesta: 'crowd', moneda: 'crowd', ninos: 'crowd', hambre: 'crowd', sed: 'crowd', festival: 'cheer', grado: 'cheer', mural: 'cheer', invento: 'cheer' };
/** Botones que ya suenan a lo que hacen: no llevan el toque de siempre. */
const OWN = new Set(['card', 'fam', 'desk', 'crew', 'upgrade', 'repair', 'idle', 'spot', 'loan', 'repay', 'pact', 'gift', 'op', 'doctrine', 'perk', 'answer', 'advance', 'pause', 'speed', 'layer', 'visit', 'go', 'home', 'atlas', 'straight', 'hints', 'steps', 'feed', 'rank']);
/** Mes en que se pregunta qué clase de ciudad va a ser. */
const FIRST_CHOICE = 4;
const TIPS: { id: string; title: string; text: string; done: (u: Ui) => boolean }[] = [
  { id: 'mover', title: 'Mira alrededor', text: TOUCH ? 'Arrastra con un dedo para mover el mapa. Junta o separa dos dedos para alejarte o acercarte.' : 'Arrastra para mover el mapa, rueda para acercarte y clic derecho para girar. También sirven W A S D y Q E.', done: (u) => u.seenCam > 3 },
  { id: 'casa', title: 'Tu primera obra', text: 'Abre Vivienda en la cuadrícula, escoge Caserío y ponlo al lado de lo que ya hay. Sin casas nadie llega, sin gente nadie trabaja.', done: (u) => u.me.tally.built > 0 || u.me.buildings.some((b) => b.work > 0) },
  { id: 'consejo', title: 'Lo urgente está en Avisos', text: 'Dice qué está fallando. Toca uno y te abre lo que sirve para arreglarlo. Si estorban, se cierran con un toque.', done: (u) => u.usedAdvice },
  { id: 'energia', title: 'Todo se enchufa', text: 'Arriba, cada número trae lo que entra y lo que sale al mes. Cada obra gasta energía: si queda en negativo hay apagones. Ten otro molino antes de que falte. Lejos de otros edificios rinde 50 % más.', done: (u) => u.me.buildings.filter((b) => kind(b.kind).family === 'energy').length > 1 },
  { id: 'comercio', title: 'Nadie vive solo', text: 'Lo que sobra se vende y lo que falta se compra, hasta donde aguante tu cupo de comercio. Un mercado lo sube. Mira Economía.', done: (u) => u.seenDesk.has('economy') },
  { id: 'etapa', title: 'La siguiente etapa', text: 'Toca el nombre de tu ciudad, arriba a la izquierda: ahí está lo que falta para pasar a Industria y cómo se gana.', done: (u) => u.seenEra },
];

export class Ui {
  fam: Family | null = null; placing: string | null = null; sel = -1; desk: Desk | 'gap' | null = null; layer: Layer = 'none'; viewing = 0; rival = 1; eraOpen = false; cine = false;
  readonly cabinet = new Cabinet(() => { this.refresh(); }); /** Lo que un consejero señala en el despacho abierto. */ private shown: Advice | null = null; private aimed = '';
  private outWas = 0; seenCam = 0; usedAdvice = false; seenEra = false; seenDesk = new Set<Desk>();
  onMenu: () => void = () => undefined; onEnd: () => void = () => undefined; onEra: (era: number) => void = () => undefined;
  private readonly el: Record<string, HTMLElement> = {}; private readonly was = new Map<HTMLElement, string>(); private down = false; private queued = false;
  /** El número de la última noticia que ya se mostró. */ private newsAt = 0; private netAt = 0; private evWas = ''; private hoverLot = -1; private mouse = { x: 0, y: 0 }; private tipFor: Element | null = null; private sayTimer = 0; private seed = 1; private eraWas = 1; private roundWas = 0; private peek = ''; /** La carta se guarda un momento para mirar la ciudad. */ private away = false; private readonly sawScene = new Map<string, number>(); private unread = 0; private signs!: Signs; private towns!: RegionCards; /** A dónde se va viajando. */ private flight = -1; /** Mirando la región entera. */ wide = false; private mini!: MiniMap; private vals: Record<string, number> = {}; private readonly beats = new Map<string, { d: number; at: number }>(); private ordering: Grid | null = null;
  private readonly gone = new AbortController();
  /** Suelta la pantalla. Sin esto, la partida anterior sigue oyendo los clics de la nueva y abre su propio final. */
  close(): void { this.gone.abort(); clearTimeout(this.sayTimer); }
  constructor(readonly root: HTMLElement, readonly eng: Engine, readonly ses: Session, readonly snd: Sound) {
    const { signal } = this.gone;
    root.innerHTML = ['signs', 'towns', 'bar', 'advice', 'toasts', 'legend', 'cards', 'info', 'pick', 'desk', 'banner', 'net', 'place', 'dock', 'map', 'modal', 'say', 'tipbox'].map((id) => `<div id="${id}"${id === 'desk' ? ' class="slab desk"' : id === 'pick' ? ' class="slab"' : ''} hidden></div>`).join('');
    for (const e of Array.from(root.children) as HTMLElement[]) this.el[e.id] = e;
    onThumbs(() => { this.refresh(); });
    this.el.toasts!.hidden = this.el.signs!.hidden = false; this.el.toasts!.innerHTML = '<div class="rank"></div><button class="fold feed" data-do="feed"></button><div class="list"></div>'; this.el.map!.innerHTML = `<canvas aria-label="Mapa" data-tip=""></canvas><button class="north" data-do="straight" hidden${tip('Volver a la vista de siempre|C')} aria-label="Volver a la vista de siempre">${icon('up')}</button><div class="modes"></div>`; this.mini = new MiniMap(this.el.map!.querySelector('canvas')!, eng); this.signs = new Signs(this.el.signs!, eng); this.towns = new RegionCards(this.el.towns!);
    root.addEventListener('pointerdown', () => { this.down = true; }, { signal }); const up = (): void => { setTimeout(() => { this.down = false; if (this.queued) { this.queued = false; this.refresh(); } }, 0); };
    // Al deslizar con el dedo el navegador se queda con el gesto y no llega pointerup: sin touchend la interfaz se congela.
    addEventListener('pointerup', up, { signal }); addEventListener('touchend', up, { signal }); addEventListener('touchcancel', up, { signal });
    root.addEventListener('click', (e) => { this.click(e); }, { signal }); root.addEventListener('input', (e) => { this.input(e.target as HTMLInputElement); }, { signal });
    root.addEventListener('pointerover', (e) => { const t = (e.target as Element).closest('button'); if (t && !(t as HTMLButtonElement).disabled && t !== (e.relatedTarget as Element | null)?.closest?.('button')) this.snd.sfx('over'); this.showTip((e.target as Element).closest('[data-tip]')); this.look((e.target as Element).closest<HTMLElement>('#cards [data-do=card]')?.dataset.v ?? ''); }, { signal });
    root.addEventListener('focusin', (e) => { this.look((e.target as Element).closest<HTMLElement>('#cards [data-do=card]')?.dataset.v ?? ''); }, { signal });
    root.addEventListener('pointerleave', () => { this.showTip(null); this.look(''); }, { signal });
    this.el.map!.querySelector('canvas')!.addEventListener('click', (e) => { const r = (e.target as HTMLElement).getBoundingClientRect(); this.eng.cam.go(this.mini.toCity((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)); });
    this.el.map!.querySelector('canvas')!.addEventListener('pointermove', (e) => { this.point(e); }); this.el.desk!.addEventListener('pointermove', (e) => { this.trace(e); });
    this.newsAt = ses.world.news.at(-1)?.n ?? 0; ses.onSay = (t, bad) => { this.say(t, bad, 'pact'); }; this.eraWas = ses.me.era;
  }
  get w(): World { return this.ses.world; } get me(): City { return this.ses.me; }

  private put(id: string, html: string): void { const e = this.el[id]!; const show = html !== ''; if (e.hidden === show) e.hidden = !show; if (this.was.get(e) === html) return; this.was.set(e, html); const body = e.querySelector('.body'), top = body?.scrollTop ?? 0; e.innerHTML = html; const b2 = e.querySelector('.body'); if (b2 && top) b2.scrollTop = top; if (this.tipFor && !this.tipFor.isConnected) this.showTip(null); }
  /** Vuelve a pintar todo lo que cambió. */
  refresh(): void {
    if (this.gone.signal.aborted) return; if (this.down) { this.queued = true; return; }
    const c = this.me; this.root.classList.toggle('cine', this.cine);
    if (c.era !== this.eraWas) { this.eraWas = c.era; this.onEra(c.era); }
    const out = c.rep.dark / Math.max(1, c.buildings.length); if (out > this.outWas + 0.1) { this.snd.sfx('dark'); this.outWas = out; } else if (this.outWas > 0.1 && out < 0.04) { this.snd.sfx('power'); this.outWas = 0; } else this.outWas = Math.min(this.outWas, out);
    this.put('bar', this.bar(c)); this.beat(c); this.put('advice', this.advice(c)); this.put('dock', this.dock(c)); this.put('cards', this.fam && !this.desk && !this.viewing ? this.cards(c) : ''); this.look(this.peek); if (this.wide) this.towns.set(this.w, this.viewing); this.signs.set(this.desk || this.wide ? [] : [...(this.viewing ? [] : this.layer === 'front' && !this.placing ? this.neighbours(c) : signsOf(this.w, c)), ...this.scenes()]); this.root.classList.toggle('desking', !!this.desk); this.put('pick', this.picked()); this.put('desk', this.desk ? this.deskOf(this.desk) : ''); this.aim();
    const v = this.viewing ? this.w.cities[this.viewing] : null; this.put('banner', this.wide ? `<span>La región</span><button class="btn" data-do="go" data-v="${this.viewing}">Volver a ${esc((v ?? c).name)}</button>` : v ? `<span>Estás viendo ${esc(v.name)}</span><button class="btn" data-do="home">Volver a ${esc(c.name)}</button>` : '');
    this.modal(); this.paintLayer(); this.minimap(); this.rank(); this.news(); this.watch(); this.finished(c);
  }
  /** Señala en el despacho la cifra de la que habla un consejero. */
  private aim(): void {
    if (!this.desk || this.desk === 'gap') { this.shown = null; this.aimed = ''; return; } const l = this.shown?.look; if (!l || !('desk' in l) || l.desk !== this.desk) return;
    const e = this.el.desk!.querySelector<HTMLElement>(`[data-mark="${l.mark}"]`); if (!e) return; e.classList.add('marked'); const key = `${this.desk}:${l.mark}`; if (this.aimed !== key) { this.aimed = key; e.scrollIntoView({ block: 'center' }); }
  }
  tick(): void { this.signs.place(); this.roam(); this.listen(); const b = this.el.bar!.querySelector<HTMLElement>('.when i'); if (b) b.style.setProperty('--m', this.ses.part.toFixed(3)); this.together(); }
  /** Con amigos: qué tiene quieta la partida y cuánto queda para contestar. */
  private together(): void {
    const l = this.ses.live, t = performance.now(); if (!l || t - this.netAt < 300) return; this.netAt = t; const q = l.notice;
    this.put('net', q ? `<span class="${q.kind}">${icon(q.kind === 'red' ? 'alert' : 'pause')}${esc(q.text)}</span>` : ''); const e = this.el.modal!.querySelector<HTMLElement>('.left'); if (e) { const s = `${l.left} s`; if (e.textContent !== s) e.textContent = s; e.classList.toggle('bad', l.left <= 15); }
  }

  /** Suena cuando una cuadrilla entrega una obra. */
  private works = new Set<number>();
  private finished(c: City): void {
    const now = new Set(c.buildings.filter((b) => b.work > 0).map((b) => b.id)), alive = new Set(c.buildings.map((b) => b.id)); if ([...this.works].some((id) => !now.has(id) && alive.has(id)) && !this.w.pending) this.snd.sfx('done'); this.works = now;
  }
  private heard = 0;
  /** Le cuenta al sonido qué hay cerca de la cámara: el río, las obras, la gente, las fábricas y el fuego. */
  private listen(): void {
    const t = performance.now(); if (t - this.heard < 350) return; this.heard = t;
    const { x, z, dist, yaw } = this.eng.cam.now, c = this.w.cities[this.viewing]!, close = Math.max(0, Math.min(1, (340 - dist) / 250)), slow = this.ses.paused ? 0.35 : 1, best: Record<NearBy, { v: number; pan: number }> = { rio: { v: 0, pan: 0 }, obra: { v: 0, pan: 0 }, gente: { v: 0, pan: 0 }, fabrica: { v: 0, pan: 0 }, fuego: { v: 0, pan: 0 } };
    const at1 = (id: NearBy, sx: number, sz: number, k: number): void => { const d = Math.hypot(sx - x, sz - z) / (dist * 0.5 + 16), v = (k * close) / (1 + d * d * d), side = ((sx - x) * Math.cos(yaw) - (sz - z) * Math.sin(yaw)) / dist; if (v > best[id].v) best[id] = { v, pan: Math.max(-0.7, Math.min(0.7, side)) }; };
    if (close > 0 && !this.wide) {
      at1('rio', this.eng.riverAt(z), z, 0.7);
      for (const b of c.buildings) { const f = kind(b.kind).family, bx = lotX(b.lot), bz = lotZ(b.lot); if (b.work > 0) at1('obra', bx, bz, 0.9 * slow); else if (b.hurt > 0) at1('fuego', bx, bz, 0.6); else if (b.lit && !b.idle && (f === 'material' || f === 'goods' || f === 'energy')) at1('fabrica', bx, bz, 0.5 * slow); else if (f === 'trade') at1('gente', bx, bz, 0.45); else if (f === 'homes' || f === 'money') at1('gente', bx, bz, 0.16); }
      if (!this.viewing) for (const s of this.eng.now) at1(s.id === 'incendio' || s.id === 'precio' ? 'fuego' : 'gente', s.x, s.z, 1);
    }
    this.snd.hear(best);
  }

  // ---------- barra ----------
  private bar(c: City): string {
    const r = c.rep, f = r.flow, w = this.w, net = r.money.reduce((a, l) => a + l.value, 0), needs = eraNeeds(c), ready = c.era < 4 && !c.eraWork && needs.every((n) => n.ok);
    const cell = (id: string, name: string, big: string, small: string, cls: string, t: string, way = 0, full = -1): string => `<div class="cell ${cls} c-${id}"${t}>${icon(id)}<b>${big}</b><span class="k ${way > 0 ? 'gana' : way < 0 ? 'pierde' : ''}">${small}</span>${full < 0 ? '' : `<div class="gauge"><i style="width:${(Math.max(0, Math.min(1, full)) * 100).toFixed(0)}%"></i></div>`}<span hidden>${name}</span></div>`;
    const stock = (x: Stock): string => {
      const q = f[x], d = q.made + q.bought - q.used - q.sold, months = q.need > 0.5 ? c.stock[x] / q.need : 99, siege = siegeOn(w, c, x);
      return cell(RICON[x], RES_NAME[x], num(c.stock[x]), siege ? 'bloqueo' : sign(d) || '0', q.short > 0.5 || siege ? 'bad' : months < 1 && d < 0 ? 'warn' : '', tip(`${RES_NAME[x]}|${num(c.stock[x])}`, `Se produce|${sign(q.made)}`, `Se compra|${sign(q.bought)}`, `Se gasta|${sign(-q.used)}`, `Se vende|${sign(-q.sold)}`, q.short > 0.5 ? `Falta|${num(q.short)}` : '', q.need > 0.5 ? `Alcanza para|${months > 24 ? 'más de 2 años' : `${(Math.round(months * 10) / 10).toLocaleString('es-CO')} meses`}` : ''), siege ? -1 : Math.round(d), months / 6);
    };
    const e = f.energy, bal = e.made - e.need;
    const live = this.ses.live, speeds = ([[1, 'play', 'Normal'], [2, 'fast', 'Rápido'], [4, 'faster', 'Muy rápido']] as const).map(([v, i, n]) => `<button class="sq ${!this.ses.paused && this.ses.speed === v ? 'on' : live?.want === v ? 'ask' : ''}" data-do="speed" data-v="${v}" aria-label="${n}"${tip(`${n}|×${v}`, live ? 'Todos van a la velocidad más baja que alguien pida' : '', live?.want === v && live.slowest ? `Lo frena|${live.slowest}` : '')}>${icon(i)}</button>`).join('');
    return `<button class="town ${ready ? 'go' : ''}" data-do="era"${tip('Etapa, metas y cómo se gana')}><b>${esc(c.name)}</b><span class="k">${c.eraWork ? `Obra mayor: ${mes(Math.ceil(c.eraWork / TICKS))}` : ready ? `Lista para ${ERAS[c.era]!.name}` : `${ERAS[c.era - 1]!.name} · ${needs.length ? `${needs.filter((n) => n.ok).length} de ${needs.length}` : 'última etapa'}`}</span></button><div class="cells"><div class="grp core">${[
      cell('money', 'Dinero', num(c.money), sign(net) || '0', c.money < 40 ? 'bad' : net < 0 ? 'warn' : '', tip(`Dinero|${num(c.money)}`, ...r.money.filter((l) => Math.abs(l.value) >= 0.5).map((l) => `${l.label}|${sign(l.value)}`), `Queda al mes|${sign(net)}`), Math.round(net)),
      cell('energy', 'Energía', `${sign(bal)}`, e.made + e.need > 1998 ? `usa ${pct(loadOf(c))}` : `${num(e.made)}/${num(e.need)}`, r.dark ? 'bad' : loadOf(c) > LOAD_LIMIT ? 'warn' : '', tip(`Se genera|${num(e.made)}`, `Se necesita|${num(e.need)}`, `Carga de la red|${pct(loadOf(c))}`, `Si falla la planta mayor|${spareOf(c) >= 1 ? 'aguanta' : `cubres ${pct(Math.max(0, spareOf(c)))}`}`, e.bought > 0.5 ? `Se compra|${num(e.bought)}` : '', e.sold > 0.5 ? `Se vende|${num(e.sold)}` : '', r.store ? `Baterías|${num(c.charge)} de ${num(r.store)}` : '', r.dark ? `A oscuras|${r.dark} edificios` : '', r.fuel < 90 ? `Combustible para|${r.fuel > 24 ? 'más de 2 años' : `${(Math.round(r.fuel * 10) / 10).toLocaleString('es-CO')} meses`}` : ''), 0, loadOf(c)),
    ].join('')}</div><div class="grp stocks">${[stock('water'), stock('food'), stock('material'), stock('goods')].join('')}</div><div class="grp folk">${[
      cell('people', 'Gente', heads(c.people), `de ${heads(r.homes)}`, '', tip(`Habitantes|${heads(c.people)}`, `Viviendas para|${heads(r.homes)}`, `En edad de trabajar|${heads(c.people * WORKING)}`, `Empleos|${heads(r.jobs)}`, `Servicios para|${heads(r.serves)}`), 0, c.people / Math.max(1, r.homes)),
      cell('confidence', 'Confianza', `${Math.round(c.confidence)}`, 'de 100', c.confidence < 30 ? 'bad' : c.confidence < 45 ? 'warn' : '', tip('Confianza de la ciudad, de 0 a 100', ...BLOCS.filter((b) => weights(c)[b] > 0).map((b) => `${BLOC_NAME[b]} (pesa ${pct(weights(c)[b])})|${Math.round(c.blocs[b])}`), 'Por debajo de 20 durante 6 meses, pierdes'), 0, c.confidence / 100),
      cell('influence', 'Influencia', num(c.influence), sign(r.influence, 1), '', tip('Influencia', 'Sirve para espiar, pactar, atacar y votar en la Liga', `Entra al mes|${sign(r.influence, 1)}`), r.influence),
    ].join('')}</div></div><div class="clock"><div class="when"${tip(w.round ? `Ronda ${w.round.n} de ${ROUNDS}|quedan ${mes(roundLeft(w))}` : w.mode === 'infinito' ? `Mes|${monthOf(w) + 1}` : `Mes|${monthOf(w) + 1} de ${MATCH_MONTHS}`, `Próxima votación de la Liga|en ${mes(nextVote(monthOf(w)) - monthOf(w))}`)}><b>${dateOf(w)}</b><i></i></div><button class="sq ${this.ses.paused ? 'on' : ''}" data-do="pause" aria-label="Pausa"${tip('Pausa|Espacio', live ? `Para el reloj de todos, hasta minuto y medio. Te quedan|${live.pauses}` : '')}>${icon('pause')}</button>${speeds}<button class="sq" data-do="menu" aria-label="Menú">${icon('menu')}</button></div>`;
  }

  // ---------- consejero ----------
  private threats(c: City): string[] {
    const w = this.w, out: string[] = [], add = (i: string, t: string, s: string, to: string): void => { out.push(`<button class="hot" data-do="${to}">${icon(i)}<b>${esc(t)}</b><span class="k">${esc(s)}</span></button>`); };
    if (c.fear > 0) add('alert', `Pierdes la ciudad en ${mes(6 - c.fear)}`, 'Confianza por debajo de 20', 'desk:people');
    for (const f of frontsOf(w, c)) {
      const o = w.cities[f.other]!, side = EDGE_NAME[f.edge];
      if (f.dir > 0) { const mine = holdOf(c, f.edge), hers = pushOf(o), ok = mine >= hers + 0.5; out.push(`<button class="${ok ? '' : 'hot'}" data-do="front:${f.edge}"${tip(`${o.name} corre la cerca por el ${side}`, `Su fuerza|${n1(hers)}`, `Tu defensa de ese lado|${n1(mine)}`, 'Cada barricada suma 1,1 y cada cuartel 0,4')}>${icon('push')}<b>${esc(o.name)} viene por el ${side}</b><span class="k">${f.months ? `Llega en ${mes(f.months)}` : 'Está golpeando'}. ${ok ? 'Alcanza la defensa' : `Defensa ${n1(mine)} contra ${n1(hers)}`}</span></button>`); }
      else if (f.lost && !f.dir) add('push', `${o.name} te tiene ${f.lost === 1 ? 'una franja' : `${f.lost} franjas`}`, `Por el ${side}. Se recupera desde Región`, `rival:${o.id}`);
    }
    if (w.mode === 'partida') for (const o of w.cities) if (o !== c && !o.dead) { const q = waysOf(w, o)[0]!; if (q.v >= 0.7 || o.candle || o.reign) add({ hegemonia: 'economy', acreedor: 'money', liga: 'region', vela: 'power' }[q.id], `${o.name} está por ganar`, `${q.name}: ${q.says}. Toca para frenarla`, `rival:${o.id}`); }
    for (const s of w.sieges) if (s.to === 0) add('siege', `Bloqueo de ${RES_NAME[s.res].toLowerCase()}`, `Fue ${w.cities[s.by]!.name}. Quedan ${mes(Math.ceil((s.until - w.tick) / TICKS))}`, `rival:${s.by}`);
    for (const b of c.buildings) if (b.hurt > 0 && kind(b.kind).gives?.energy) { add('energy', `${kind(b.kind).name} por fuera`, 'Se disparó. Repararla la adelanta', `lot:${b.lot}`); break; }
    const net = c.rep.money.reduce((a, l) => a + l.value, 0); if (net < -4 && c.money < -net * 5) { const x = wayOut(w, c); add('money', `Se gasta más de lo que entra: ${sign(net)}`, x.says, x.to === 'economy' ? 'desk:economy' : `fam:${x.to}`); }
    if ((c.hired ?? 0) < MAX_HIRED && busy(c) >= crews(c) && c.money > crewPrice(c) * 1.6) out.push(`<button data-do="desk:economy">${icon('up')}<b>Hay dinero y faltan cuadrillas</b><span class="k">Contratar otra: ${num(crewPrice(c))}</span></button>`);
    if (c.expelled > w.tick) add('region', 'Fuera de la Liga', `Sin comercio ${mes(Math.ceil((c.expelled - w.tick) / TICKS))}`, 'desk:region');
    return out;
  }
  /** Con casi todo listo para la etapa siguiente, dice qué falta y cómo se consigue. */
  private missing(c: City): string {
    const next = ERAS[c.era], needs = eraNeeds(c), lack = needs.filter((n) => !n.ok), x = lack[0]; if (!next || c.eraWork > 0 || !x || lack.length > 2 || c.people < next.people * 0.75) return '';
    const worst = BLOCS.flatMap((b) => c.rep.blocs[b]).reduce((a, l) => (l.value < a.value ? l : a), { label: '', value: 0 });
    const how = { Habitantes: 'Más vivienda y gente contenta', 'Tipos de edificio': 'Construye algo que no tengas', Confianza: `Lo que más molesta: ${worst.label.toLowerCase()}`, Dinero: 'Frena las obras un par de meses', Material: 'Se está comprando. Frena las obras' }[x.label] ?? '';
    return `<button data-do="${x.label === 'Confianza' ? 'desk:people' : 'era'}">${icon('up')}<b>Para ${esc(next.name)} ${/s$/.test(x.label) || x.label.startsWith('Tipos') ? 'faltan' : 'falta'} ${x.label.toLowerCase()}</b><span class="k">${num(x.have)} de ${num(x.want)}. ${esc(how)}</span></button>`;
  }
  private advice(c: City): string {
    if (this.desk || this.viewing) return ''; const out: string[] = [], byRound = !!this.w.round; let tight = byRound ? 1 : 0; if (byRound) out.push(this.round());
    if (options.tips && !this.w.lesson && monthOf(this.w) < 30 && this.w.mode !== 'infinito') { const past = TIPS.reduce((n, t, k) => (t.done(this) ? k : n), -1); TIPS.forEach((t, k) => { if (k <= past) this.w.doneEvents[`tip:${t.id}`] = 1; }); const i = TIPS.findIndex((t) => !this.w.doneEvents[`tip:${t.id}`]), t = TIPS[i]; if (t) { out.push(options.steps ? `<div class="tip"><button class="fold" data-do="steps" aria-expanded="true">Primeros pasos, ${i + 1} de ${TIPS.length}${icon('fold')}</button><b>${t.title}</b><p>${t.text}</p><button class="never" data-do="tips-off">No mostrar más</button></div>` : `<button class="tip shut" data-do="steps" aria-expanded="false"${tip(t.title, t.text)}><b>Paso ${i + 1}: ${t.title}</b>${icon('fold')}</button>`); if (byRound) tight = 2; } }
    // El gabinete habla después de los primeros pasos, nunca encima de ellos, y le quita sitio a los avisos.
    const talk = options.council && !this.w.lesson && monthOf(this.w) >= 3 && !out.some((s) => s.startsWith('<div class="tip"')) ? this.cabinet.card(this.w, c, !options.hints) : ''; if (talk) { out.push(talk); if (talk.startsWith('<div')) tight = Math.min(2, tight + 1); }
    const first = out.length; out.push(...this.threats(c).slice(0, 3 - tight)); const go = this.missing(c); if (go) out.push(go);
    const seen = new Set<string>();
    for (const x of wants(this.w, c)) { if (seen.has(x.why) || (talk && this.cabinet.now?.same === x.why) || seen.size >= (go ? 2 : 3) - tight) continue; seen.add(x.why); const hot = x.weight > 4; out.push(`<button class="${hot ? 'hot' : ''}" data-do="advice" data-v="${x.id ? 'power' : x.family}" data-id="${x.id ?? ''}"${tip(`${esc(x.why)}|${hot ? 'Urgente' : ''}`, `Se arregla en|${x.id ? kind(x.id).name : FAMILY_NAME[x.family]}`)}>${icon(x.id ? 'power' : x.family)}<b>${esc(x.why)}</b></button>`); }
    const n = out.length - first, hot = out.slice(first).filter((s) => s.startsWith('<button class="hot"')).length; if (!n) return out.join('');
    out.splice(first, 0, `<button class="fold ${hot ? 'hot' : ''}" data-do="hints" aria-expanded="${options.hints}"${tip(options.hints ? 'Cerrar los avisos|V' : 'Abrir los avisos|V')}>${icon('alert')}<b>${n === 1 ? '1 aviso' : `${n} avisos`}</b>${icon('fold')}</button>`);
    return options.hints ? out.join('') : `${out.slice(0, first + 1).join('')}<div class="chips">${out.slice(first + 1).join('')}</div>`;
  }

  /** La meta de la ronda y cómo van las cuatro. */
  private round(): string {
    const w = this.w, r = w.round!, g = goalOf(r.goal), n = roundLeft(w);
    return `<div class="round"${tip(g.says, `Cómo se cuenta|${{ cambio: 'lo que sumes en la ronda', suma: 'mes por mes, sumado', promedio: 'promedio de los meses', final: 'como quede al cerrar' }[g.how]}`, `Puntos por puesto|${r.n >= ROUNDS ? '8, 4, 2 y 0' : '4, 2, 1 y 0'}`)}><span class="k">Ronda ${r.n} de ${ROUNDS}, ${w.recess ? 'cerrada' : n === 1 ? 'queda 1 mes' : `quedan ${n} meses`}</span><b>${g.name}</b><p>${g.says}${r.n >= ROUNDS ? ' Vale doble.' : ''}</p><table>${standing(w).map((q) => `<tr class="${q.city ? '' : 'me'}"><td>${esc(w.cities[q.city]!.name)}</td><td>${mark(g, q.value)}</td><td>${r.points[q.city] ?? 0} pts</td></tr>`).join('')}</table></div>`;
  }
  /** Entre ronda y ronda: cómo quedó, qué sigue y una ayuda para eso. */
  private recess(): string {
    const w = this.w, r = w.round!, q = w.recess!, g = goalOf(q.log.goal), next = goalOf(q.next), mine = q.log.rows.findIndex((x) => x.city === 0), top = winners(w, q.log), many = q.log.rows.filter((x) => x.points === q.log.rows[0]!.points).length, won = mine < many;
    const rows = q.log.rows.map((x) => `<tr class="${x.city ? '' : 'me'}"><td>${esc(w.cities[x.city]!.name)}</td><td>${mark(g, x.value)}</td><td>${sign(x.points) || '0'}</td><td>${r.points[x.city] ?? 0}</td></tr>`).join('');
    return `<div class="slab recess"><span class="k">Se cerró la ronda ${r.n} de ${ROUNDS}: ${g.name}</span><h2>${many > 1 ? 'Empataron' : 'Ganó'} ${esc(top)}${won ? '' : `. Quedaste de ${PLACE[mine]!.toLowerCase()}`}</h2><table class="board"><thead><tr><th>Ciudad</th><th>${g.unit}</th><th>Puntos</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><div class="next"><span class="k">Sigue la ronda ${r.n + 1}${r.n + 1 === ROUNDS ? ', la última. Vale doble' : ''}</span><h3>${next.name}</h3><p>${next.says}</p></div><span class="k">${this.ses.live ? 'Escoge una ayuda. Si no, se escoge sola en <b class="left"></b>' : 'Escoge una ayuda para empezar'}</span><div class="choices">${q.perks.map((id) => { const p = PERKS.find((x) => x.id === id)!; return `<button class="choice" data-do="perk" data-v="${id}"><b>${p.name}</b><p>${p.says}</p></button>`; }).join('')}</div></div>`;
  }

  // ---------- abajo ----------
  private dock(c: City): string {
    const ask = wants(this.w, c).slice(0, 3), need = new Map(ask.map((x) => [x.id ? 'power' : x.family, x.weight > 4 ? 'want' : 'nudge'] as const).reverse());
    const fams = FAMILIES.map((f, i) => `<button class="tab ${this.fam === f ? 'on' : ''} ${need.get(f) ?? ''}" data-do="fam" data-v="${f}" style="--hue:${HUE[f]}"><kbd>${(i + 1) % 10}</kbd>${icon(f)}<span>${FAMILY_NAME[f]}</span></button>`).join('');
    const free = Math.max(0, crews(c) - busy(c));
    const desks = DESKS.map(([d, n, i, k]) => `<button class="tab ${this.desk === d ? 'on' : ''}" data-do="desk" data-v="${d}"><kbd>${k}</kbd>${icon(i)}<span>${n}</span></button>`).join('');
    const crew = `<button class="tab crew ${free > 0 ? '' : 'none'}" data-do="desk:economy"${tip(free > 0 ? 'Cuadrillas libres|' + free : 'Todas las cuadrillas están ocupadas', 'Se contratan en Economía')}>${icon('wrench')}<span>${free === 1 ? '1 cuadrilla libre' : free ? `${free} cuadrillas libres` : 'Sin cuadrillas libres'}</span></button>`;
    this.crewText = free > 0 ? `${free} de ${crews(c)} cuadrillas libres` : 'Todas las cuadrillas ocupadas';
    return `<div class="head"><b>Construir</b>${crew}</div><div class="fams">${fams}</div><div class="desks">${desks}</div>`;
  }
  private crewText = '';
  private io(kd: Kind, mult = 1): string {
    const q = (i: string, v: string, cls = 'plus'): string => `<span class="${cls}">${icon(i)}${v}</span>`; const out: string[] = [];
    if (kd.homes) out.push(q('homes', `${heads(kd.homes)} personas`)); if (kd.serves) out.push(q('services', `para ${heads(kd.serves)}`)); if (kd.money) out.push(q('money', `+${num(kd.money * mult)}`)); if (kd.quota) out.push(q('trade', `cupo +${num(kd.quota * mult)}`));
    if (kd.influence) out.push(q('influence', `+${String(kd.influence).replace('.', ',')}`)); if (kd.security) out.push(q('lock', `seguridad ${kd.security > 0 ? '+' : '−'}${String(Math.abs(kd.security)).replace('.', ',')}`, kd.security > 0 ? 'plus' : 'minus')); if (kd.store) out.push(q('energy', `guarda ${kd.store}`));
    for (const [r, v] of Object.entries(kd.gives ?? {})) out.push(q(RICON[r as Res], `+${num(v * mult)}`)); for (const [r, v] of Object.entries(kd.uses ?? {})) out.push(q(RICON[r as Res], `−${String(v).replace('.', ',')}`, 'minus'));
    if (kd.jobs) out.push(q('people', `${heads(kd.jobs)} empleos`, 'minus')); if (kd.smoke) out.push(kd.smoke > 0 ? q('smoke', 'humo', 'minus') : q('smoke', 'limpia el aire')); if (kd.cold) out.push(q('alert', `invierno −${String(Math.round(kd.cold * 100))} %`, 'minus')); if (kd.teaches !== undefined) out.push(q('people', kd.teaches ? `técnicos ×${kd.teaches}` : 'sin técnicos', kd.teaches ? 'plus' : 'minus')); return `<div class="io">${out.join('')}</div>`;
  }
  /** Las fichas de una familia, por etapa. Lo que está a dos etapas todavía no se muestra, y caben ocho: salen las más viejas. */
  /** Por rondas mandan los puntos: la Gran Vela no alcanza a servir. */
  private fits(k: Kind): boolean { return k.id !== 'vela' || this.w.mode !== 'rondas'; }
  private kindsOf(f: Family): Kind[] { const e = this.me.era + 1; return KINDS.filter((k) => k.family === f && k.era <= e && this.fits(k)).sort((a, b) => a.era - b.era).slice(-8); }
  /** Lo que faltaría con esa obra terminada, contando las que ya van en camino. Vacío si alcanza. `old`: lo que se reforma. */
  private lack(c: City, kd: Kind, old?: Kind): string {
    const f = c.rep.flow, on = c.buildings.filter((b) => b.work > 0).map((b) => ({ a: kind(b.next ?? b.kind), z: b.next ? kind(b.kind) : undefined, k: 0.5 })); on.push({ a: kd, z: old, k: 1 });
    const net = (r: 'energy' | 'water'): number => on.reduce((n, q) => n + (q.a.gives?.[r] ?? 0) - (q.a.uses?.[r] ?? 0) - ((q.z?.gives?.[r] ?? 0) - (q.z?.uses?.[r] ?? 0)) * q.k, f[r].made - f[r].need);
    const e = net('energy'), a = net('water'), free = c.rep.workers - c.rep.jobs - on.reduce((n, q) => n + q.a.jobs - (q.z?.jobs ?? 0), 0);
    if (kd.uses?.energy && !kd.gives?.energy && e < 0) return `Quedarías ${num(-e)} corto de energía`;
    if (kd.uses?.water && !kd.gives?.water && a < 0) return `Quedarías ${num(-a)} corto de agua al mes`;
    // Solo si es esta obra la que lo causa: si ya falta gente, repetirlo en cada ficha no dice nada.
    const room = -0.06 * c.rep.workers; if (free < room && free + kd.jobs - (old?.jobs ?? 0) >= room) return `Faltarían ${heads(-free)} trabajadores`;
    return '';
  }
  /** La cuadrícula de edificios: retrato, nombre y precio. Lo demás sale en la ficha al pasar por encima. */
  private cards(c: City): string {
    const list = this.kindsOf(this.fam!), cell = list.map((kd) => {
      const p = priceOf(this.w, c, kd), can = canBuild(this.w, c, kd.id), locked = kd.era > c.era;
      return `<button class="kind ${can.ok ? '' : 'no'} ${locked ? 'locked' : ''} ${this.placing === kd.id ? 'on' : ''}" data-do="card" data-v="${kd.id}" aria-label="${kd.name}, ${num(p.money)}"><img src="${thumb(kd.id)}" alt=""><b>${kd.name}</b><span class="${!locked && c.money < p.money ? 'bad' : ''}">${icon(locked ? 'lock' : 'money')}${locked ? ERAS[kd.era - 1]!.name : num(p.money)}</span></button>`;
    });
    while (cell.length < 4 || (cell.length > 4 && cell.length < 8)) cell.push('<i></i>'); return cell.join('');
  }
  /** La ficha del edificio que se está mirando en la cuadrícula. */
  private look(id: string): void {
    this.peek = id; const c = this.me; if (!id || this.placing || !this.fam || this.desk || this.viewing) { this.put('info', ''); return; }
    this.put('info', [kind(id)].map((kd) => {
      const p = priceOf(this.w, c, kd), can = canBuild(this.w, c, kd.id), extra = topUp(this.w, c, p), locked = kd.era > c.era, lack = can.ok ? this.lack(c, kd) : '';
      return `<div class="slab card ${can.ok ? '' : 'no'} ${locked ? 'locked' : ''}"><div class="top"><img src="${thumb(kd.id)}" alt=""><div><h3>${kd.name}</h3><div class="cost"><span class="${!locked && c.money < p.money ? 'bad' : ''}">${icon('money')}${num(p.money)}</span>${p.mat ? `<span class="${!locked && extra ? 'lit' : ''}">${icon('material')}${num(p.mat)}</span>` : ''}</div></div></div><p>${kd.says}${kd.side ? ' No se reforma.' : ''}</p>${this.io(kd)}<div class="rows"><div><span>Mantenerlo al mes</span><span>${sign(-kd.upkeep) || '0'}</span></div><div><span>Obra</span><span>${mes(kd.months)}</span></div>${kd.reach ? `<div><span>Reparte a</span><span>${kd.reach} lotes a la redonda</span></div>` : ''}</div>${kd.site ? `<div class="hint">${kd.site.hint}</div>` : ''}${can.ok ? (lack ? `<div class="why soft">${icon('alert')}${lack}</div>` : '') : `<div class="why">${icon(locked ? 'lock' : 'alert')}${esc(can.why)}</div>`}</div>`;
    }).join(''));
  }
  private picked(): string {
    if (this.sel < 0 || this.desk || this.placing) return ''; const c = this.w.cities[this.viewing]!, mine = this.viewing === 0, b = at(c, this.sel), x = `<button class="sq x" data-do="unpick" aria-label="Cerrar">${icon('close')}</button>`;
    if (!b) {
      if (!mine) return ''; const t = c.terrain[this.sel]!, name = { plain: 'Lote plano', fertile: 'Tierra fértil', ore: 'Veta de piedra', wood: 'Bosque', river: 'El río' }[t], says = { plain: 'Sirve para lo que quieras.', fertile: 'Huertas y granjas rinden más aquí.', ore: 'Canteras y hornos rinden más aquí.', wood: 'Al construir encima quedan 5 de material.', river: 'Puertos y pesca van al lado. Encima solo va un puente, que abre la otra orilla.' }[t];
      const sm = smokeAt(c, this.sel), ok = canPlace(c, c.terrain[this.sel] === 'river' && c.era > 1 ? 'puente' : 'plaza', this.sel), road = ok.ok ? roadPrice(c, this.sel) : 0, lost = ok.ok ? spillOf(c, this.sel) : 0;
      const best = ok.ok ? KINDS.filter((k) => k.era <= c.era && !k.unique && canPlace(c, k.id, this.sel).ok).map((k) => { const s = siteOf(c, this.sel, k.id); return { k, s, v: s.mult + (k.site?.else !== undefined && s.mult >= 1 ? 0.3 : 0) }; }).filter((q) => q.v > 1.05).sort((p, q) => q.v - p.v || q.k.era - p.k.era).slice(0, 3) : [];
      return `${x}<h3>${name}</h3><p>${ok.ok || t === 'river' ? says : esc(ok.why)}</p>${sm > 0.3 ? `<div class="rows"><div><span>Humo que llega</span><span class="${sm > 2 ? 'bad' : ''}">${sm > 2 ? 'Mucho' : sm > 1 ? 'Algo' : 'Poco'}</span></div></div>` : ''}${road || lost ? `<div class="rows">${road ? `<div><span>Abrir el camino</span><span>${num(road)}</span></div>` : ''}${lost ? `<div><span>Se pierde en el viaje</span><span class="bad">${pct(lost)}</span></div>` : ''}</div>` : ''}${best.length ? `<div class="k">Buen lugar para</div><div class="acts">${best.map((q) => `<button class="btn" data-do="card" data-v="${q.k.id}">${q.k.name}${q.s.mult > 1.05 ? ` ${sign((q.s.mult - 1) * 100)} %` : ''}</button>`).join('')}</div>` : ''}`;
    }
    const kd = kind(b.kind), n = nextTier(b.kind), site = siteOf(c, b.lot, b.kind), rows: string[] = [], row = (a: string, v: string, cls = ''): void => { rows.push(`<div><span>${a}</span><span class="${cls}">${v}</span></div>`); };
    if (b.work > 0) row(b.next ? `Se convierte en ${kind(b.next).name}` : 'En obra', `${Math.ceil(b.work / TICKS)} ${Math.ceil(b.work / TICKS) === 1 ? 'mes' : 'meses'}`);
    if (!b.work || b.next) { row('Rinde', b.idle ? 'Apagado' : pct(b.eff), !b.idle && b.eff < 0.6 ? 'bad' : ''); if (!b.lit && !b.idle) row('Sin energía', 'A oscuras', 'bad'); if (b.eff < 0.9 && !b.idle && b.lit) { const lack = (Object.keys(kd.uses ?? {}) as Res[]).filter((r) => c.rep.flow[r].short > 0.2 || (r !== 'energy' && c.stock[r as Stock] < 1)); if (lack.length) row('Le falta', lack.map((r) => RES_NAME[r].toLowerCase()).join(' y '), 'bad'); if (kd.jobs && c.rep.jobs > c.rep.workers * 1.03) row('Falta gente', `${heads(c.rep.jobs - c.rep.workers)} empleos vacíos`, 'bad'); if (kd.family === 'money' && c.rep.clients < 0.95) row('Faltan clientes', pct(c.rep.clients), 'bad'); } if (b.hurt) row('Dañado', `${mes(Math.ceil(b.hurt / TICKS))}`, 'bad'); row('Desgaste', b.wear < 0.1 ? 'Poco' : pct(b.wear), b.wear > 0.45 ? 'bad' : ''); if (kd.homes || kd.family === 'services') { const sm = smokeAt(c, b.lot); row('Humo que llega', sm > 2 ? 'Mucho' : sm > 1 ? 'Algo' : 'Nada', sm > 2 ? 'bad' : ''); } { const v = balanceOf(this.w, c, b), left = v.gives - v.costs; row('Mantenerlo al mes', num(upkeepOf(this.w, c, b))); if (v.gives > 0.5) row('Deja al mes, ya pagado todo', sign(left) || '0', left < 0 ? 'bad' : ''); } }
    if (kd.gives?.energy && !b.work && !b.idle && monthOf(this.w) >= CALM_MONTHS - 2) { if (b.hurt) row('Se disparó', `${Math.ceil(b.hurt / TICKS)} ${b.hurt > TICKS ? 'meses' : 'mes'} por fuera`, 'bad'); else { const risk = riskOf(c, b); row('Riesgo de falla', `${(risk * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })} % al mes`, risk > 0.02 ? 'bad' : ''); } }
    let acts = '', ifs = '';
    if (mine) {
      const fix = repairPrice(this.w, c, b.lot);
      if (n) { const p = priceOf(this.w, c, n, true), can = canUpgrade(this.w, c, b.lot); acts += `<button class="btn main wide" data-do="upgrade" ${can.ok ? '' : 'disabled'}${tip(`${kd.name} pasa a ${n.name}`, n.says, can.ok ? `Obra|${mes(n.months)}` : can.why)}>${icon('up')}${n.name}: ${num(p.money)} y ${num(p.mat)} de material</button>`; const lack = can.ok ? this.lack(c, n, kd) : ''; if (!can.ok || lack) acts += `<p class="${can.ok ? 'lit' : 'bad'}">${esc(can.ok ? lack : can.why)}</p>`; }
      if (!b.work || b.next) { if (b.wear > 0.05 || b.hurt) acts += `<button class="btn" data-do="repair" ${c.money < fix ? 'disabled' : ''}>${icon('wrench')}Reparar: ${num(fix)}</button>`; acts += `<button class="btn" data-do="idle"${tip(b.idle ? 'Vuelve a trabajar y a gastar' : 'Deja de gastar y de producir. La gente se queda sin ese empleo')}>${icon('off')}${b.idle ? 'Prender' : 'Apagar'}</button>`; }
      acts += `<button class="btn hot" data-do="demolish"${tip('Queda el lote libre y vuelve un tercio del material')}>${icon('demolish')}${this.sure === b.id ? '¿Seguro?' : 'Demoler'}</button>`; if (!b.work) { const say = (v: string, t: string): string => `<button class="btn" data-do="if" data-v="${v}">${t}</button>`; ifs = `<div class="ifs"><span class="k">¿Y si…?</span><div class="acts">${n && canUpgrade(this.w, c, b.lot).ok ? say('upgrade', 'lo mejoro') : ''}${say('idle', b.idle ? 'lo prendo' : 'lo apago')}${say('demolish', 'lo tumbo')}</div>${this.iffy.startsWith(`${b.id}:`) ? this.cabinet.sim(this.iffy) : ''}</div>`; }
    }
    return `${x}<div class="top"><img src="${thumb(kd.id)}" alt=""><div><h3>${kd.name}</h3><p>${kd.says}</p></div></div>${this.io(kd, site.mult)}${site.notes.length ? `<p class="${site.mult < 1 ? 'bad' : 'lit'}">${site.notes.map(esc).join('. ')}</p>` : ''}<div class="rows">${rows.join('')}</div>${acts ? `<div class="acts">${acts}</div>` : ''}${ifs}`;
  }
  private sure = 0; /** Lo último que se preguntó de un edificio: su número y la orden. */ private iffy = '';

  // ---------- despachos ----------
  private deskOf(d: Desk | 'gap'): string {
    if (d === 'gap') { const r = rankOf(this.w), first = r[0] === this.me; return `<header><h2>${first ? `Cómo seguir de primera` : `Cómo alcanzar a ${esc(r[0]!.name)}`}</h2><span class="k">El índice, parte por parte</span><button class="sq" data-do="gab" data-v="gap" aria-label="Cerrar">${icon('close')}</button></header>${this.cabinet.gap(this.w, this.me)}`; }
    const l = this.shown?.look, note = this.shown && l && 'desk' in l && l.desk === d ? `<div class="note">${face(this.shown.by)}<p><b>${esc(this.shown.title)}.</b> ${esc(this.shown.why)}</p><span class="k">Mira lo señalado</span></div>` : '';
    const [, name] = DESKS.find((x) => x[0] === d)!, sub = { economy: 'De dónde sale y a dónde va', people: 'Quién te aguanta y por qué', region: 'Las otras tres y la Liga', news: 'Lo que se supo' }[d];
    return `<header><h2>${name}</h2><span class="k">${sub}</span><div class="seg">${DESKS.map(([k, n]) => `<button class="${k === d ? 'on' : ''}" data-do="${k === d ? 'stay' : 'desk'}" data-v="${k}">${n}</button>`).join('')}</div><button class="sq" data-do="desk" data-v="${d}" aria-label="Cerrar">${icon('close')}</button></header>${note}${{ economy: () => this.economy(), people: () => this.people(), region: () => this.region(), news: () => this.paper() }[d]()}`;
  }
  private range(id: string, v: number, a: number, b: number, st = 1): string { return `<input type="range" data-in="${id}" min="${a}" max="${b}" step="${st}" value="${v}" style="--v:${(((v - a) / Math.max(1e-6, b - a)) * 100).toFixed(1)}%" aria-label="${id}">`; }
  private line(h: number[], n = 24): string { const a = h.slice(-n); if (a.length < 2) return ''; const lo = Math.min(...a), hi = Math.max(...a), k = hi - lo || 1; return `<svg class="sparkline" viewBox="0 0 96 24" preserveAspectRatio="none"><path d="M${a.map((v, i) => `${((i / (a.length - 1)) * 96).toFixed(1)} ${(22 - ((v - lo) / k) * 20).toFixed(1)}`).join('L')}"/></svg>`; }
  private crewBox(c: City): string {
    const n = c.hired ?? 0, p = crewPrice(c), full = n >= MAX_HIRED;
    return `<section data-mark="crew"><h3>Cuadrillas: ${busy(c)} de ${crews(c)} en obra</h3><p class="k">Cada obra ocupa una. Contratar otra cuesta ${num(p)} ahora y ${num(crewWage(c))} al mes.</p><div class="acts"><button class="btn" data-do="crew" data-v="1" ${full || c.money < p ? 'disabled' : ''}>${full ? 'No hay más gente' : `Contratar: ${num(p)}`}</button>${n ? `<button class="btn" data-do="crew" data-v="-1" ${busy(c) >= crews(c) ? 'disabled' : ''}>Despedir una</button>` : ''}</div></section>`;
  }
  /** Los que más se comen, juntos por tipo. Toca y te lleva al que peor va. */
  private costly(c: City): string {
    const by = new Map<string, { left: number; list: { lot: number; eff: number }[] }>();
    for (const b of c.buildings) { if ((b.work && !b.next) || kind(b.kind).homes) continue; const v = balanceOf(this.w, c, b), q = by.get(b.kind) ?? { left: 0, list: [] }; q.left += v.gives - v.costs; q.list.push({ lot: b.lot, eff: b.idle ? 9 : b.eff }); by.set(b.kind, q); }
    const top = [...by].filter(([, q]) => q.left < -1).sort((a, b) => a[1].left - b[1].left).slice(0, 5); if (!top.length) return '';
    return `<section data-mark="eat"><h3>Los que más se comen</h3><p class="k">Lo que cuestan menos lo que dejan. Toca uno para verlo: se puede apagar, mejorar o demoler.</p><div class="rows eat">${top.map(([id, q]) => `<button data-do="lot" data-v="${q.list.sort((a, b) => a.eff - b.eff)[0]!.lot}"${tip(kind(id).says)}><span>${kind(id).name}${q.list.length > 1 ? ` (${q.list.length})` : ''}</span><b>${sign(q.left)}</b></button>`).join('')}</div></section>`;
  }
  private economy(): string {
    const c = this.me, w = this.w, r = c.rep, net = r.money.reduce((a, l) => a + l.value, 0), debt = debtOf(c), cred = creditOf(c), fee = feeOf(w, c), room = Math.max(0, c.rep.quota * 1.5 - (c.told.spot ?? 0));
    const lines = r.money.filter((l) => Math.abs(l.value) >= 0.5), top = Math.max(1, ...lines.map((l) => Math.abs(l.value))), side = (way: number, cls: string): string => { const own = lines.filter((l) => l.value * way > 0).sort((a, b) => Math.abs(b.value) - Math.abs(a.value)); return `<div class="side"><h4><span>${way > 0 ? 'Entra' : 'Sale'}</span><b>${num(own.reduce((a, l) => a + Math.abs(l.value), 0))}</b></h4>${bars(own.map((l) => ({ label: l.label, v: l.value, says: num(Math.abs(l.value)), cls })), top)}</div>`; };
    const res = RES.map((x) => {
      const f = r.flow[x], p = w.market.price[x], h = w.market.hist[x], was = h[Math.max(0, h.length - 13)] ?? p, ch = p / Math.max(0.01, was) - 1, st = x === 'energy' ? null : (x as Stock), siege = siegeOn(w, c, x), months = st && f.need > 0.5 ? c.stock[st] / f.need : 99, load = loadOf(c), most = Math.max(1, f.made + f.bought, f.used + f.sold + f.short), left = f.made + f.bought - f.used - f.sold;
      const cash1 = (v: number): string => v.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      return `<div data-mark="res:${x}" class="res ${f.short > 0.5 || siege ? 'bad' : ''}"><div class="who">${icon(RICON[x])}<div><b>${RES_NAME[x]}</b><span class="k">${siege ? 'Bloqueo' : f.short > 0.5 ? `Faltan ${num(f.short)}` : st ? (months > 24 ? 'Hay de sobra' : `Alcanza ${mes(Math.max(0, Math.round(months)))}`) : `Red al ${pct(load)}`}</span></div></div><div class="have"><b>${st ? num(c.stock[st]) : sign(f.made - f.need) || '0'}</b>${st ? meter(months / 6, months < 1 && left < 0 ? 'bad' : '') : meter(load, r.dark ? 'bad' : load > LOAD_LIMIT ? 'lit' : '', LOAD_LIMIT)}</div><div class="way"${tip(`${RES_NAME[x]}, este mes`, `Se produce|${sign(f.made)}`, `Se compra|${sign(f.bought)}`, `Se gasta|${sign(-f.used)}`, `Se vende|${sign(-f.sold)}`, f.short > 0.5 ? `Falta|${num(f.short)}` : '', `Queda|${sign(left)}`)}>${flows([[{ v: f.made, cls: 'made' }, { v: f.bought, cls: 'deal' }], [{ v: f.used, cls: 'used' }, { v: f.sold, cls: 'deal' }, { v: f.short, cls: 'gap' }]], most)}<span><b>${sign(f.made + f.bought) || '0'}</b><b>${sign(-f.used - f.sold) || '0'}</b></span></div><div class="cost"${tip(`Precio de ${RES_NAME[x].toLowerCase()}, dos años`, `Más bajo|${cash1(Math.min(...h.slice(-24)))}`, `Más alto|${cash1(Math.max(...h.slice(-24)))}`)}>${this.line(h)}<div><b>${cash1(p)}</b><span class="k">${Math.abs(ch) < 0.015 ? 'igual' : `${sign(ch * 100)} %`}</span></div></div></div>`;
    }).join('');
    const rules = RES.map((x) => { const st = x === 'energy' ? null : (x as Stock), n = 25 * c.era * c.era; return `<div style="display:grid;grid-template-columns:5.5rem auto 1fr auto;gap:.75rem;align-items:center"><b>${RES_NAME[x]}</b><div class="seg">${TRADES.map(([m, l, t]) => `<button class="${c.policy.trade[x] === m ? 'on' : ''}" data-do="trade" data-v="${m}" data-id="${x}"${tip(t)}>${l}</button>`).join('')}</div>${st ? `<div${tip('Cuántos meses de reserva quieres antes de vender')} style="display:grid;grid-template-columns:1fr 4.75rem;gap:.5rem;align-items:center">${this.range(`keep:${st}`, c.policy.keep[st], 0, 8)}<span class="k">${mes(c.policy.keep[st])}</span></div>` : '<span></span>'}${st ? `<div class="acts" style="flex-wrap:nowrap"><button class="btn" data-do="spot" data-v="${n}" data-id="${st}" ${room < 1 ? 'disabled' : ''}${tip(`Comprar ${n} ya mismo|${num(-n * w.market.price[st] * (1 + fee + 0.04))}`)}>+${n}</button><button class="btn" data-do="spot" data-v="-${n}" data-id="${st}" ${room < 1 || c.stock[st] < n ? 'disabled' : ''}${tip(`Vender ${n} ya mismo|+${num(n * w.market.price[st] * (1 - fee - 0.04))}`)}>−${n}</button></div>` : '<span></span>'}</div>`; }).join('');
    const step = Math.max(50, Math.round((cred * 0.2) / 50) * 50);
    return `<div class="body two money"><div class="stack"><section data-mark="net"><h3 class="sum1"><span>${net < 0 ? 'Se pierde al mes' : 'Queda al mes'}</span><b class="${net < 0 ? 'bad' : ''}">${sign(net) || '0'}</b></h3>${side(1, 'in')}${side(-1, 'out')}</section><section data-mark="tax"><h3>Impuesto: ${c.policy.tax} %</h3>${this.range('tax', c.policy.tax, 5, 45)}<p class="k">Más impuesto, más dinero y menos confianza. Desde 20 % se empieza a sentir.</p></section>${this.costly(c)}${this.crewBox(c)}<section data-mark="debt"><h3>Deuda</h3><div class="rows"><div><span>Debes</span><span class="${debt > cred * 0.8 ? 'bad' : ''}">${num(debt)}</span></div><div><span>Te prestan hasta</span><span>${num(cred)}</span></div><div><span>Interés al mes</span><span>${(rateOf(c) * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %</span></div>${c.debts.filter((q) => q.owner >= 0).map((q) => `<div><span>De eso, a ${esc(w.cities[q.owner]!.name)}</span><span class="bad">${num(q.left)}</span></div>`).join('')}${c.bailouts ? `<div><span>Veces que te intervino la Liga</span><span class="bad">${c.bailouts} de 3</span></div>` : ''}</div><div class="acts" style="margin-top:.5rem"><button class="btn" data-do="loan" data-v="${step}" ${cred - debt < 20 ? 'disabled' : ''}>Pedir ${num(Math.min(step, Math.max(0, cred - debt)))}</button><button class="btn" data-do="repay" data-v="${step}" ${debt < 1 || c.money < 1 ? 'disabled' : ''}>Pagar ${num(Math.min(step, debt))}</button></div></section></div><div class="stack"><section><h3>Dinero guardado, últimos tres años</h3>${plot('money', [{ name: 'Dinero', h: c.hist.money, me: true }], { end: monthOf(w), n: 36 })}</section><section><div class="title"><h3>Lo que entra y lo que sale cada mes</h3><div class="legend"><span><i class="made"></i>Se produce</span><span><i class="used"></i>Se gasta</span><span><i class="deal"></i>Comercio</span><span><i class="gap"></i>Falta</span></div></div>${res}</section><section><h3>Comercio</h3><p class="k" style="margin-bottom:.5rem">Cupo usado ${num(r.quotaUsed)} de ${num(r.quota)}. Cada compra paga ${pct(fee)} de peaje: baja con pactos y con mejores puertos.</p>${meter(r.quotaUsed / Math.max(1, r.quota), r.quotaUsed > r.quota * 0.95 ? 'bad' : '')}<div style="display:grid;gap:.5rem;margin-top:.875rem">${rules}</div></section></div></div>`;
  }
  private people(): string {
    const c = this.me, w8 = weights(c), r = c.rep;
    const why = BLOCS.map((b) => [...r.blocs[b]].filter((l) => Math.abs(l.value) >= 0.5).sort((p, q) => Math.abs(q.value) - Math.abs(p.value)).slice(0, 6)), top = Math.max(1, ...why.flat().map((l) => Math.abs(l.value)));
    const bl = BLOCS.map((b, i) => { const on = w8[b] > 0, v = c.blocs[b]; return `<section data-mark="bloc:${b}" class="bloc ${on ? '' : 'later'}"><div class="face"><h3>${BLOC_NAME[b]}</h3><span class="big ${on && v < 34 ? 'bad' : ''}">${on ? Math.round(v) : '·'}</span></div>${on ? meter(v / 100, v < 34 ? 'bad' : v > 60 ? 'lit' : '') : ''}<span class="k">${on ? `Pesan ${pct(w8[b])} de la confianza` : 'Llegan en la etapa Industria'}</span>${on ? causes(why[i]!, top, (x) => sign(x)) : ''}</section>`; }).join('');
    const m = (n: string, a: number, b: number, t: string): string => `<div data-mark="${{ Techo: 'homes', Empleo: 'jobs', Servicios: 'serves' }[n] ?? ''}"${tip(t)}><div style="display:flex;justify-content:space-between"><span>${n}</span><b>${heads(a)} de ${heads(b)}</b></div>${meter(a / Math.max(1, b), a / Math.max(1, b) < 0.8 ? 'bad' : '')}</div>`;
    const end = monthOf(this.w), past = `<section class="stack"><div><h3>Confianza</h3>${plot('trust', [{ name: 'Confianza', h: c.hist.confidence, me: true }], { end, n: 36, top: 100, low: { v: 20, says: 'Con menos de 20 la pierdes' } })}</div><div data-mark="folk"><h3>Habitantes</h3>${plot('folk', [{ name: 'Habitantes', h: c.hist.people, me: true }], { end, n: 36, says: folk })}</div></section>`;
    return `<div class="body four">${bl}</div><div class="body three" style="flex:none;border-top:1px solid var(--junta);padding-top:1rem">${past}<section style="display:grid;gap:.75rem;align-content:start">${m('Techo', r.homes, c.people, 'Viviendas contra habitantes. Si no hay techo, dejan de llegar')}${m('Empleo', r.jobs, c.people * WORKING, 'Empleos contra gente en edad de trabajar')}${m('Servicios', r.serves, c.people, 'Salud y escuela contra habitantes')}<div data-mark="care" style="display:flex;justify-content:space-between;align-items:center"><span${tip('Cuánto se le mete a mantener los edificios. A fondo cuesta más, pero se dañan menos')}>Mantenimiento</span><div class="seg">${CARE.map((n, i) => `<button class="${c.policy.care === i ? 'on' : ''}" data-do="care" data-v="${i}">${n}</button>`).join('')}</div></div><div data-mark="ration" style="display:flex;justify-content:space-between;align-items:center"><span${tip('Se gasta 28 % menos comida y 25 % menos agua. A nadie le gusta')}>Racionar comida y agua</span><div class="seg"><button class="${c.policy.ration ? '' : 'on'}" data-do="ration" data-v="0">No</button><button class="${c.policy.ration ? 'on' : ''}" data-do="ration" data-v="1">Sí</button></div></div></section><section><h3>Si falta energía, se corta de abajo hacia arriba</h3><div class="rows" style="margin-top:.375rem">${c.policy.order.map((g, i) => `<div style="align-items:center"><span>${i + 1}. ${GRID_NAME[g]}</span><span style="display:flex"><button class="sq" style="height:1.75rem" data-do="order" data-v="${g}" data-id="-1" ${i ? '' : 'disabled'} aria-label="Subir">${icon('up')}</button><button class="sq" style="height:1.75rem" data-do="order" data-v="${g}" data-id="1" ${i < 4 ? '' : 'disabled'} aria-label="Bajar">${icon('down')}</button></span></div>`).join('')}</div></section></div>`;
  }
  /** La Gran Vela paso a paso, para que se sepa qué falta sin adivinar. Por rondas no se construye, y en Sin final da un premio cada año; eso también se dice. */
  private candle(): string {
    const w = this.w, c = this.me; if (w.mode === 'rondas') return '<p class="k">La Gran Vela no se construye por rondas: aquí ganan los puntos.</p>';
    const list = candleSteps(w, c), now = list.find((s) => !s.ok)?.id, v = c.buildings.find((b) => b.kind === 'vela'), ready = !v && list.slice(0, 3).every((s) => s.ok);
    const go = v ? `<button class="btn" data-do="lot" data-v="${v.lot}">${icon('eye')}Verla</button>` : c.era < 4 ? `<button class="btn" data-do="era">${icon('up')}Cómo llegar a Neón</button>` : `<button class="btn ${ready ? 'main' : ''}" data-do="advice" data-v="power" data-id="vela">${icon('power')}${ready ? 'Construirla' : 'Ver la ficha'}</button>`;
    return `<section data-mark="vela" class="vela"><div><h3>La Gran Vela, paso a paso</h3><p class="k">${w.mode === 'partida' ? 'Una torre que gana la partida si pasa doce meses prendida.' : `Cada doce meses prendida, sube la confianza y da ${CANDLE_GIFT.influence} de influencia.${c.told.velas ? ` Ya lo hizo ${c.told.velas === 1 ? 'una vez' : `${c.told.velas} veces`}.` : ''}`} Un mes apagada le resta uno.</p>${go}</div><ol>${list.map((s) => `<li class="${s.ok ? 'ok' : s.id === now ? 'now' : ''}"><b>${s.ok ? icon('ok') : ''}${esc(s.name)}</b>${meter(s.have / Math.max(1, s.want), s.ok ? 'lit' : '')}<span class="k">${esc(s.says)}</span></li>`).join('')}</ol></section>`;
  }
  private region(): string {
    const w = this.w, c = this.me, o = w.cities[this.rival] ?? w.cities[1]!, m = monthOf(w), all = w.cities;
    const seen = w.seen.some((s) => s.by === 0 && s.of === o.id), like = Math.round(o.likes[0] ?? 0), feel = like > 35 ? 'Te aprecian' : like > 8 ? 'Te ven bien' : like > -10 ? 'Les da igual' : like > -38 ? 'Te miran mal' : 'Te odian';
    const tabs = all.slice(1).map((q) => `<button class="${q === o ? 'on' : ''}" data-do="rival" data-v="${q.id}"><b>${esc(q.name)}</b><span class="k">${q.by ? `${esc(q.by)} · ` : ''}${ERAS[q.era - 1]!.name} · ${heads(q.people)} hab.</span>${meter(shareOf(w, q) / 0.6)}<span class="k">Mueve ${pct(shareOf(w, q))} de la región</span></button>`).join('');
    // Las cinco formas de ganar y cómo va cada una de las cuatro. Siempre en el mismo orden: así se sigue a una ciudad con el ojo.
    const who = (q: City): string => (q === c ? 'Tú' : q.name), near = new Map(all.map((q) => [q, new Set(waysOf(w, q).filter((x) => x.v >= NEAR).map((x) => x.name))]));
    const score = (q: City): number => (w.round ? w.round.points[q.id] ?? 0 : indexOf(w, q)), most = Math.max(1, ...all.map(score));
    const lane = (n: string, goal: string, h: string, f: (q: City) => number, t: (q: City) => string): string => `<div${tip(h)}><b>${n}</b><span class="k">${goal}</span>${bars(all.map((q) => ({ label: who(q), v: f(q), says: t(q), cls: q === c ? 'me' : near.get(q)!.has(n) ? 'near' : '' })), 1)}</div>`;
    const race = w.mode !== 'partida' ? lane(w.round ? 'Puntos de las rondas' : 'Índice', w.round ? 'Gana quien sume más' : 'Plata, gente y confianza', 'Cómo va cada ciudad', (q) => score(q) / most, (q) => String(score(q))) : [
      lane('Hegemonía', 'Mover 42 % por 6 meses', 'Mover 42 % del dinero de la región durante 6 meses, desde la etapa Neón', (q) => shareOf(w, q) / HEGEMONY, (q) => (q.reign ? `${q.reign} de 6` : pct(shareOf(w, q)))),
      lane('Acreedor', 'Que te deban 2 ciudades', 'Que dos ciudades te deban más de la mitad de su deuda', (q) => creditorOf(w, q).length / 2, (q) => String(creditorOf(w, q).length)),
      lane('Liga', `Presidir ${VOTES} veces`, 'Ganar cuatro votaciones de la Liga. Hay una al año desde el cuarto', (q) => q.presidencies / VOTES, (q) => String(q.presidencies)),
      lane('Gran Vela', '12 meses prendida', 'Construir la Gran Vela y que no se apague en 12 meses', (q) => q.candle / 12, (q) => String(q.candle)),
      lane('Índice', 'El más alto en el año 10', 'Si se acaban los diez años, gana el índice más alto', (q) => indexOf(w, q) / 1000, (q) => String(indexOf(w, q))),
    ].join('');
    const val = (t: string, v: string, cls = ''): string => `<div><span>${t}</span><span class="${cls}">${v}</span></div>`, tr = pact(w, 0, o.id, 'comercio'), pz = pact(w, 0, o.id, 'paz');
    const info = seen ? `${val('Dinero', num(o.money))}${val('Confianza', String(Math.round(o.confidence)), o.confidence < 35 ? 'bad' : '')}${val('Energía que le sobra', sign(o.rep.flow.energy.made - o.rep.flow.energy.need))}${val('Comida guardada', num(o.stock.food))}${val('Deuda', num(debtOf(o)))}${val('Seguridad', String(Math.round(o.rep.security)))}` : `${val('Dinero, energía y reservas', 'Hay que espiar')}${val('Confianza', o.confidence > 60 ? 'Se ve bien' : o.confidence > 38 ? 'Hay quejas' : 'Hay protestas')}`;
    const front = frontsOf(w, c).find((f) => f.other === o.id), side = EDGE_NAME[edgeOf(c, o.id)], strips = (k: number): string => (k === 1 ? '1 franja' : `${k} franjas`), line = !front ? `Al ${side}. Aún no se tocan` : front.dir > 0 ? `Viene por el ${side}` : front.dir < 0 ? `Vas por el ${side}` : front.lost ? `Te tiene ${strips(front.lost)} al ${side}` : front.won ? `Le tienes ${strips(front.won)}` : `Tranquila, al ${side}`;
    const ops = OPS.map((q) => { const can = canOp(w, c, q.op, o.id), p = opPrice(c, q, o), risk = q.op === 'push' ? `Tu fuerza ${n1(pushOf(c))} contra ${seen ? `${n1(holdOf(o, edgeOf(o, 0)))} de defensa` : 'una defensa que no conoces: espíala'}` : q.op === 'dump' || q.op === 'debt' || q.op === 'lure' ? '' : `Te descubren: ${pct(caughtChance(o) * (seen ? 0.5 : 1))}`; return `<button class="op" data-do="op" data-v="${q.op}" ${can.ok ? '' : 'disabled'}>${icon(q.op)}<b>${q.name}<span class="k">${num(p.money)} y ${q.influence} infl.</span></b><p>${q.says}</p>${can.ok ? `<span class="k">${risk}</span>` : `<span class="why">${esc(can.why)}</span>`}</button>`; }).join('');
    const bid = Math.min(c.told.bid ?? 0, Math.floor(c.influence)), votes = all.map((q) => ({ q, v: votesOf(w, q, q === c ? bid : Math.floor(q.influence * 0.55)) })).sort((a, b) => b.v - a.v), gift = giftPrice(c);
    const chart = plot('gdp', all.map((q) => ({ name: q === c ? 'Tú' : q.name, h: q.hist.gdp, me: q === c })), { end: m, tall: true });
    return `<div class="body" style="grid-template-columns:1fr;gap:1rem"><div data-mark="race" class="race"${w.mode === 'partida' ? '' : ' style="grid-template-columns:1fr"'}>${race}</div>${this.candle()}<div class="cities"><div class="cityTabs">${tabs}</div><div data-mark="rival" style="display:grid;gap:.875rem;align-content:start"><div style="display:flex;justify-content:space-between;gap:1rem;align-items:start"><div><h3 style="font-size:1.25rem">${esc(o.name)}</h3><p class="k">${esc(o.by ? (o.away ? `La maneja ${o.by}, que se desconectó: por ahora la cuida la máquina` : `La maneja ${o.by}`) : persona(o.persona)?.says ?? '')}</p></div><div class="acts" style="justify-content:flex-end;flex:none">${seen ? `<button class="btn" data-do="visit" data-v="${o.id}">${icon('eye')}Ver su ciudad</button>` : ''}<button class="btn" data-do="border" data-v="${o.id}"${tip('Cierra esto y te muestra ese lado del mapa')}>${icon('push')}Ver la frontera</button><button class="btn" data-do="pact" data-v="comercio" ${tr || c.influence < 8 ? 'disabled' : ''}${tip(tr ? `Vence en ${mes(Math.ceil((tr.until - w.tick) / TICKS))}` : 'Dos años de peaje más bajo para las dos. Cuesta 8 de influencia', tr ? '' : `Dirán que sí|${pactMood(w, c, o, 'comercio') > 12 ? 'seguro' : pactMood(w, c, o, 'comercio') > -4 ? 'puede ser' : 'difícil'}`)}>${tr ? 'Hay pacto comercial' : 'Pacto comercial'}</button><button class="btn" data-do="pact" data-v="paz" ${pz || c.influence < 12 ? 'disabled' : ''}${tip(pz ? `Vence en ${mes(Math.ceil((pz.until - w.tick) / TICKS))}` : 'Año y medio sin atacarse. Cuesta 12 de influencia', pz ? '' : `Dirán que sí|${pactMood(w, c, o, 'paz') > 22 ? 'seguro' : pactMood(w, c, o, 'paz') > 6 ? 'puede ser' : 'difícil'}`)}>${pz ? 'Hay paz' : 'Pacto de paz'}</button><button class="btn" data-do="gift" ${c.money < gift ? 'disabled' : ''}${tip('Les caes mejor: +14')}>Regalar ${num(gift)}</button></div></div><div class="half" style="display:grid;gap:0 1.25rem"><div class="rows">${val('Cómo te ven', `${feel} (${sign(like)})`, like < -20 ? 'bad' : '')}${val('Le debe al banco', num(bankDebt(o)))}${val('Frontera', line, front?.lost || (front?.dir ?? 0) > 0 ? 'bad' : front?.won ? 'lit' : '')}</div><div class="rows">${info}</div></div>${seen ? `<p>${esc(planOf(w, o))}</p>` : ''}<div class="ops">${ops}</div></div></div><div class="half" style="display:grid;gap:1.25rem 1.75rem;border-top:1px solid var(--junta);padding-top:1rem"><section><h3>Lo que mueve cada una al mes, últimos cinco años</h3>${chart}</section><section data-mark="vote"><h3>La Liga vota en ${mes(nextVote(m) - m)}</h3><p class="k">Preside quien más votos junte. Pon influencia: es a ciegas y se gasta.</p>${this.range('bid', bid, 0, Math.max(1, Math.floor(c.influence)))}<div class="rows"><div><span>Pones</span><span>${bid} de ${Math.floor(c.influence)}</span></div>${votes.map((v) => `<div><span>${v.q === c ? 'Tú' : esc(v.q.name)}${v.q.presidencies ? `, ${v.q.presidencies} ${w.mode === 'partida' ? `de ${VOTES}` : v.q.presidencies === 1 ? 'vez' : 'veces'}` : ''}</span><span>${v.q === c ? '' : 'cerca de '}${Math.round(v.v)}</span></div>`).join('')}</div></section></div></div>`;
  }
  private paper(): string {
    const list = [...this.w.news].reverse().slice(0, 40), when = (m: number): string => { const k = monthOf(this.w) - m; return k <= 0 ? 'Este mes' : k === 1 ? 'Hace un mes' : k < 24 ? `Hace ${k} meses` : `Hace ${Math.floor(k / 12)} años`; };
    return list.length ? `<div class="body paper">${list.map((n, i) => `<article class="${n.tone} ${i ? '' : 'top'}"><span class="k">${when(n.month)}</span><b>${esc(n.title)}</b><p>${esc(n.body)}</p></article>`).join('')}</div>` : '<p class="k">Todavía no pasa nada que valga la tinta.</p>';
  }

  // ---------- lo que se ve en la calle ----------
  /** Un letrero encima de cada escena, para encontrarla. */
  private scenes(): Sign[] { return this.placing ? [] : this.eng.now.map((s, i) => ({ lot: 9000 + i, tone: s.tone === 'ask' ? 'work' : s.tone, icon: s.icon, says: `${s.title}. ${s.says}`, rank: 0, label: s.title, spot: [s.x, s.z], scene: s.id })); }
  /** Lleva la cámara hasta la escena. */
  private toScene(id: string): void {
    const s = this.eng.now.find((q) => q.id === id); if (!s) return; this.desk = null; this.fam = null; this.sel = -1; this.eng.select = -1; if (this.w.pending) this.away = true;
    this.eng.cam.go({ x: s.wide ? this.eng.riverAt(s.z) : s.x, y: 3, z: s.z, dist: s.wide ? 150 : 88, pitch: 0.62 });
  }
  /** Avisa de lo que empieza a verse mal, con el camino para ir a mirarlo. */
  private watch(): void {
    if (this.viewing || this.w.lesson) return; const m = monthOf(this.w);
    for (const s of this.eng.now) {
      const was = this.sawScene.get(s.id); this.sawScene.set(s.id, m); if (s.tone === 'ask' || s.tone === 'good' || (was !== undefined && m - was < 6) || this.desk === 'news' || !options.feed) continue;
      const e = document.createElement('div'), t = this.el.toasts!.querySelector('.list')!; e.className = 'mal'; e.innerHTML = `<button data-do="scene" data-v="${s.id}" class="open"><b>${esc(s.title)}</b><p>${esc(s.says)}</p><span class="see">${icon('eye')}Ir a ver</span></button><button class="x" data-do="drop" aria-label="Quitar">${icon('close')}</button>`; t.append(e); while (t.children.length > 3) t.firstElementChild!.remove();
      setTimeout(() => { e.classList.add('out'); setTimeout(() => { e.remove(); }, 380); }, 11000); if (NOISE[s.id]) this.snd.sfx(NOISE[s.id]!);
    }
  }

  // ---------- decisiones ----------
  private modal(): void {
    const c = this.me, w = this.w; let h = '';
    const opens = (era: number, thin = false): string => `<div><span class="k">Se abre para construir</span><div class="opens${thin ? ' thin' : ''}">${KINDS.filter((k) => k.era === era && this.fits(k)).map((k) => `<div${tip(thin ? `${k.name}. ${k.says}` : k.says)}><img src="${thumb(k.id)}" alt="${thin ? k.name : ''}">${thin ? '' : `<span>${k.name}</span>`}</div>`).join('')}</div></div>`;
    const ev = w.pending ? eventOf(w.pending.event) : null, live = this.ses.live, left = live ? ' <span class="limit">Si no contestas, se decide sin ti en <b class="left"></b></span>' : '';
    if (w.over) { this.ses.hold('modal', true); this.put('modal', ''); this.onEnd(); return; }
    // La primera espera unos meses: nadie escoge bien antes de saber de qué se trata.
    if (w.recess) { if (this.roundWas !== w.round!.n) { this.roundWas = w.round!.n; this.snd.sfx('era'); } h = this.recess(); }
    else if (c.needsDoctrine && (c.needsDoctrine > 1 || monthOf(w) >= FIRST_CHOICE)) { const e = ERAS[c.needsDoctrine - 1]!; h = `<div class="slab"><span class="k">Etapa ${e.name}. Se escoge una vez y no se cambia</span><h2>${c.needsDoctrine === 1 ? `¿Qué clase de ciudad va a ser ${esc(c.name)}?` : `${e.says}`}</h2><div class="choices">${DOCTRINES.filter((d) => d.era === c.needsDoctrine).map((d) => `<button class="choice" data-do="doctrine" data-v="${d.id}"><b>${d.name}</b><p>${tied(d.good)}</p><p class="minus">${tied(d.bad)}</p></button>`).join('')}</div>${e.era > 1 ? opens(e.era) : ''}</div>`; }
    else if (ev) { const p = w.pending!, who = p.by === undefined ? ev.by?.(w, c) : w.cities[p.by], body = p.body ?? ev.body(w, c), sign = who ? (who.by ? `${who.by}, ${who.name}` : who.name) : '', key = `${ev.id}${w.doneEvents[ev.id] ?? 0}`; if (this.evWas !== key) { this.evWas = key; this.snd.sfx(who ? 'letter' : NOISE[ev.id] ?? 'news'); }
      h = `<div class="slab"><div class="head"><span class="k">${who ? `Carta de ${esc(sign)}` : ev.tag}.${left}</span>${this.eng.now.some((s) => s.id === ev.id) ? `<button class="btn" data-do="scene" data-v="${ev.id}">${icon('eye')}Ver en la ciudad</button>` : ''}</div><h2>${esc(ev.title)}</h2>${who ? `<blockquote class="letter"><p>${esc(body)}</p><footer>${esc(sign)}</footer></blockquote>` : `<p class="lead">${esc(body)}</p>`}<div class="choices">${ev.choices.map((q, i) => { const no = q.can?.(w, c) ?? null; return `<button class="choice" data-do="answer" data-v="${i}" ${no ? 'disabled' : ''}><b>${esc(q.label)}</b>${q.can?.n ? `<p class="cost">${icon('money')}${num(cash(c, q.can.n))}</p>` : ''}<p>${esc(tied(q.hint))}</p>${no ? `<p class="minus">${esc(no)}</p>` : ''}</button>`; }).join('')}</div></div>`; }
    else if (this.eraOpen) {
      const n = eraNeeds(c), e = ERAS[c.era], ok = n.every((q) => q.ok) && !c.eraWork, eta = c.eraWork ? `Las obras terminan en ${mes(Math.ceil(c.eraWork / TICKS))}.` : '';
      h = `<div class="slab"><span class="k">${esc(c.name)}, etapa ${ERAS[c.era - 1]!.name}${c.doctrines.length ? `. ${c.doctrines.map((d) => DOCTRINES.find((q) => q.id === d)!.name).join(', ')}` : ''}</span>${e ? `<h2>Para pasar a ${e.name}</h2><p class="lead">${e.says} ${eta}</p><div style="display:grid;grid-template-columns:repeat(${n.length},1fr);gap:1rem">${n.map((q) => `<div><span class="k">${q.label}</span><div class="n">${num(q.have)} de ${num(q.want)}</div>${meter(q.have / q.want, q.ok ? 'lit' : '')}</div>`).join('')}</div><p class="k">El dinero y el material se gastan al empezar. Lo demás solo hay que tenerlo.</p><div class="acts"><button class="btn main" data-do="advance" ${ok ? '' : 'disabled'}>${icon('up')}Empezar la obra mayor: ${mes(e.months)}</button></div>${opens(e.era, true)}` : `<h2>Ya llegaste a Neón</h2><p class="lead">No hay más etapas.${w.mode === 'infinito' ? '' : ' Lo que sigue es ganar.'}</p>`}<div class="rows">${w.mode !== 'partida' ? `<div><b>${w.round ? `Gana quien sume más puntos en ${ROUNDS} rondas` : 'Sin final: nadie gana. Así va el índice'}</b><span></span></div>${[...w.cities].sort((a, b) => (w.round ? (w.round.points[b.id] ?? 0) - (w.round.points[a.id] ?? 0) : 0) || indexOf(w, b) - indexOf(w, a)).map((q) => `<div><span>${esc(q.name)}</span><span>${w.round ? w.round.points[q.id] ?? 0 : indexOf(w, q)} puntos</span></div>`).join('')}` : `<div><b>Cinco formas de ganar</b><span></span></div><div><span>Hegemonía: mover 42 % del dinero de la región durante 6 meses, ya en Neón</span><span>${pct(shareOf(w, c))}</span></div><div><span>Acreedor: que dos ciudades te deban más de la mitad de su deuda</span><span>${creditorOf(w, c).length} de 2</span></div><div><span>Liga: ganar cuatro votaciones</span><span>${c.presidencies} de ${VOTES}</span></div><div><span>Gran Vela: construirla y que no se apague en 12 meses</span><span>${c.candle} de 12</span></div><div><span>Índice: tener el más alto cuando se cumplan diez años</span><span>${indexOf(w, c)} puntos</span></div>`}</div><div class="acts"><button class="btn" data-do="era">Seguir jugando</button></div></div>`;
    }
    if (!ev || w.over || w.recess) this.away = false; const slim = this.away && !!ev && h !== '';
    if (slim) h = `<div class="slab slim"><span><b>${esc(ev.title)}</b><span class="k">${live ? 'Se decide sin ti en <b class="left"></b>' : 'El juego espera tu respuesta'}</span></span><button class="btn main" data-do="letter">Decidir</button></div>`;
    this.el.modal!.classList.toggle('away', slim); this.ses.hold('modal', h !== ''); this.put('modal', h);
  }

  // ---------- mapa y capas ----------
  /** Un letrero en cada lado del mapa: qué ciudad queda ahí y qué está pasando. */
  private neighbours(c: City): Sign[] {
    const w = this.w, list = frontsOf(w, c); return w.cities.filter((o) => o !== c).flatMap((o) => {
      const e = edgeOf(c, o.id), line = lineOf(c, e), lot = line[line.length >> 1], f = list.find((q) => q.other === o.id); if (lot === undefined) return [];
      const says = !f ? 'aún lejos' : f.dir > 0 ? (f.months ? `llega en ${mes(f.months)}` : 'está golpeando') : f.dir < 0 ? 'vas para allá' : f.lost ? `te tiene ${f.lost === 1 ? 'una franja' : `${f.lost} franjas`}` : 'tranquila';
      return [{ lot, rank: 0, tone: f && (f.dir > 0 || f.lost) ? 'bad' as const : 'off' as const, icon: 'push', label: `${o.name}, ${says}`, says: `${o.name}, al ${EDGE_NAME[e]}`, city: o.id }];
    });
  }
  /** Lleva la cámara a un lado del mapa. */
  toEdge(e: Edge, dist = 230): void {
    const line = lineOf(this.me, e), l = line[line.length >> 1], now = this.eng.cam.now.yaw, near = (a: number): number => a + Math.round((now - a) / (2 * Math.PI)) * 2 * Math.PI; if (l !== undefined) this.eng.cam.go({ x: lotX(l), z: lotZ(l), dist, yaw: near([0, -Math.PI / 2, Math.PI, Math.PI / 2][e]!) });
  }
  minimap(): void {
    this.el.map!.hidden = false; const s = this.w.cities[this.viewing]!, come = frontsOf(this.w, s).filter((f) => f.dir > 0);
    this.mini.draw(s, { hot: come.map((f) => f.edge), tint: this.tint, key: this.layerKey, only: this.placing ? null : this.fam, near: this.w.cities.filter((o) => o !== s).map((o) => ({ name: o.name, edge: edgeOf(s, o.id), hot: come.some((f) => f.other === o.id) })), marks: this.viewing ? [] : this.eng.now });
    const h = `<button class="zoomout" data-do="atlas"${tip('Alejarse hasta ver las otras ciudades|M')}>${icon('region')}<span>Alejarse</span></button>` + LAYERS.map(([id, n, i, says]) => `<button class="${this.layer === id ? 'on' : ''}" data-do="layer" data-v="${id}" aria-label="${n}"${tip(`${n}|L`, says)}>${icon(i)}<span>${n}</span></button>`).join(''), m = this.el.map!.querySelector('.modes')!; if (this.was.get(m as HTMLElement) !== h) { this.was.set(m as HTMLElement, h); m.innerHTML = h; }
  }
  /** Qué hay debajo del cursor en el mapa pequeño. */
  private point(e: PointerEvent): void {
    const cv = e.currentTarget as HTMLElement, r = cv.getBoundingClientRect(), p = this.mini.toCity((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height), c = this.w.cities[this.viewing]!, l = this.mini.lotAt(p.x, p.z), b = l < 0 ? undefined : at(c, l);
    const land = l < 0 ? 'Afuera' : c.lots[l] || isOpen(c, l) ? { plain: 'Lote plano', fertile: 'Tierra fértil', ore: 'Veta de piedra', wood: 'Bosque', river: 'El río' }[c.terrain[l]!] : lostAt(c, l) ? 'Te lo quitaron' : 'Todavía no es tuyo';
    const says = b ? [kind(b.kind).name, `${FAMILY_NAME[kind(b.kind).family]}|${b.work > 0 ? 'en obra' : b.hurt > 0 ? 'por fuera' : b.idle ? 'apagado' : !b.lit ? 'a oscuras' : `rinde ${pct(b.eff)}`}`] : [land]; cv.dataset.tip = [...says, 'Clic para ir'].join('\n'); this.showTip(cv);
  }
  /** Lo que valían las líneas en el mes que se señala. */
  private trace(e: PointerEvent): void {
    const a = (e.target as Element).closest<HTMLElement>('[data-plot]'); if (!a) return; const r = a.getBoundingClientRect(), q = reading(a.dataset.plot!, (e.clientX - r.left) / r.width); if (!q) return;
    const x = a.querySelector<HTMLElement>('.cross')!; for (const o of this.el.desk!.querySelectorAll<HTMLElement>('.cross')) o.hidden = o !== x; x.style.left = `${(q.at * 100).toFixed(2)}%`; a.dataset.tip = q.rows; this.showTip(a);
  }
  /** Cómo van las cuatro, siempre a la vista. En las rondas ya lo dice la tarjeta de la ronda. */
  private rank(): void {
    const w = this.w, c = this.me, e = this.el.toasts!.querySelector<HTMLElement>('.rank')!; let h = '';
    if (!w.round && w.mode !== 'rondas' && !w.lesson) {
      const r = rankOf(w), i = r.indexOf(c), old = [...w.cities].sort((a, b) => (b.hist.index?.at(-13) ?? 0) - (a.hist.index?.at(-13) ?? 0)), past = (c.hist.index?.length ?? 0) > 12;
      const near = r.filter((q) => q !== c && w.mode === 'partida' && !q.dead).map((q) => ({ q, way: waysOf(w, q)[0]! })).filter((x) => x.way.v >= NEAR), mine = w.mode === 'partida' ? waysOf(w, c)[0]! : null;
      const row = (q: City, n: number): string => {
        const pts = indexOf(w, q), move = past ? old.indexOf(q) - n : 0, way = q === c ? (mine && mine.v >= NEAR ? mine : null) : near.find((x) => x.q === q)?.way ?? null;
        return `<button class="${q === c ? 'me' : ''} ${way && q !== c ? 'near' : ''}" data-do="${q === c ? 'desk:region' : `rival:${q.id}`}"${tip(`${q.name}|${pts} puntos`, `Mueve de la región|${pct(shareOf(w, q))}`, `Gente|${heads(q.people)}`, `Etapa|${ERAS[q.era - 1]!.name}`, ...(w.mode === 'partida' ? waysOf(w, q).map((x) => `${x.name}|${x.says}`) : []))}><em>${n + 1}</em><span>${esc(q.name)}</span>${move ? icon(move > 0 ? 'up' : 'down', move > 0 ? 'rose' : 'fell') : '<s></s>'}<b>${pts}</b><i><u style="width:${(pts / 10).toFixed(0)}%"></u></i>${way ? `<small>${way.name}: ${way.says}</small>` : ''}</button>`;
      };
      h = `<button class="fold ${near.length ? 'hot' : ''}" data-do="rank" aria-expanded="${options.rank}"${tip('Cómo van las cuatro ciudades', 'Si se acaban los diez años gana la que tenga más puntos')}>${icon('region')}<b>${near.length ? `${esc([...near].sort((a, b) => b.way.v - a.way.v)[0]!.q.name)} puede ganar` : `Vas ${['de primera', 'de segunda', 'de tercera', 'de última'][i]!}`}</b>${icon('fold')}</button>${options.rank ? `<div class="table">${r.map(row).join('')}</div><button class="catch" data-do="gab" data-v="gap">${i ? `¿Cómo alcanzo a ${esc(r[0]!.name)}?` : '¿Cómo sigo de primera?'}</button>` : ''}`;
    }
    if (this.was.get(e) !== h) { this.was.set(e, h); e.innerHTML = h; if (this.tipFor && !this.tipFor.isConnected) this.showTip(null); }
  }
  private tint: Uint8Array | null = null; private layerKey = '';
  private paintLayer(): void {
    const c = this.w.cities[this.viewing]!, d = new Uint8Array(LOTS * 4), set = (l: number, q: number[], a: number): void => { d.set([q[0]!, q[1]!, q[2]!, Math.round(255 * Math.max(0, Math.min(1, a)))], l * 4); }; let any = false, leg = '', front = '';
    const key = (q: number[], t: string): string => `<span><i style="background:rgb(${q.join()})"></i>${t}</span>`;
    if (this.placing) {
      any = true; let good = 0, half = false;
      for (let l = 0; l < LOTS; l++) if (canPlace(c, this.placing, l).ok) { const m = this.placing === 'barricada' ? 1 : siteOf(c, l, this.placing).mult; if (m > 1.02) { set(l, LUZ, 0.75); good++; } else if (m < 0.98) { set(l, RED, 0.4); half = true; } else set(l, CAL, 0.28); }
      // La barricada solo sirve del lado por donde vienen.
      if (this.placing === 'barricada') { const come = frontsOf(this.w, c).filter((f) => f.dir > 0); if (come.length) for (let l = 0; l < LOTS; l++) if (canPlace(c, 'barricada', l).ok && come.some((f) => inBand(c, l, f.edge))) { set(l, LUZ, 0.75); good++; } }
      leg = `<b>${kind(this.placing).name}</b>${good ? key(LUZ, this.placing === 'barricada' ? 'Por ahí vienen' : 'Rinde más') : ''}${key(CAL, 'Se puede')}${half ? key(RED, 'Rinde menos') : ''}<span class="k">${TOUCH ? 'Toca un lote para poner; toca la ficha otra vez para soltar' : 'Clic para poner, Shift para seguir, Esc para soltar'}</span>`;
    } else if (this.layer !== 'none') {
      any = true;
      for (const b of c.buildings) { const kd = kind(b.kind); if (this.layer === 'energy') { const g = kd.gives?.energy ?? 0, u = kd.uses?.energy ?? 0; if (g) set(b.lot, LUZ, 1); else if (!b.lit && !b.idle) set(b.lot, RED, 1); else if (u) set(b.lot, CAL, 0.35 + Math.min(0.6, u / 40)); } else if (this.layer === 'wear') set(b.lot, b.hurt || b.wear > 0.45 ? RED : CAL, b.hurt ? 1 : 0.15 + b.wear * 1.2); else if (this.layer === 'eff') set(b.lot, b.idle || b.eff < 0.6 ? RED : b.eff > 1.05 ? LUZ : CAL, b.idle ? 0.4 : b.eff < 0.6 ? 0.9 : b.eff > 1.05 ? 0.9 : 0.4); }
      if (this.layer === 'reach') for (let l = 0; l < LOTS; l++) if (isOpen(c, l) && c.terrain[l] !== 'river') { const s = spillOf(c, l), b = at(c, l); if (b && kind(b.kind).reach) set(l, LUZ, 1); else if (s > 0) set(l, RED, 0.12 + s * 1.3); else set(l, LUZ, 0.42); }
      if (this.layer === 'front') {
        const list = frontsOf(this.w, c), sides = this.w.cities.filter((o) => o !== c).map((o) => ({ o, e: edgeOf(c, o.id), f: list.find((q) => q.other === o.id) }));
        for (let l = 0; l < LOTS; l++) if (c.terrain[l] !== 'river' && opensAt(l) <= c.era) { if (lostAt(c, l)) { set(l, RED, 0.6); continue; } const s = sides.find((q) => inBand(c, l, q.e)); if (s) set(l, s.f && s.f.dir > 0 ? RED : CAL, s.f ? (s.f.dir > 0 ? 0.4 : 0.34) : 0.14); }
        for (const b of c.buildings) if (b.kind === 'barricada' || b.kind === 'cuartel') set(b.lot, LUZ, 1);
        front = `<b>Fronteras</b>${sides.map(({ o, e, f }) => `<span class="${f && f.dir > 0 ? 'bad' : ''}">${esc(o.name)}, ${EDGE_NAME[e]}: ${f ? `empuja con ${n1(pushOf(o))}, aguantas ${n1(holdOf(c, e))}` : `no se tocan hasta ${ERAS[1]!.name}`}</span>`).join('')}${key(LUZ, 'Barricadas y cuarteles')}${key(RED, 'Te atacan o te lo quitaron')}`;
      }
      if (this.layer === 'smoke') for (let l = 0; l < LOTS; l++) { const s = smokeAt(c, l); if (s > 0.25) set(l, RED, 0.12 + s * 0.2); } if (this.layer === 'terrain') for (let l = 0; l < LOTS; l++) { const t = c.terrain[l]; if (t === 'fertile') set(l, [150, 176, 78], 0.8); else if (t === 'ore') set(l, CAL, 0.85); else if (t === 'river' || around(l).some((m) => c.terrain[m] === 'river')) set(l, BLUE, t === 'river' ? 0.9 : 0.45); }
      const bad = (list: { lot: number; v: number }[]): string => { const x = list.sort((p, q) => q.v - p.v)[0]; return x && !this.viewing ? `<button data-do="lot" data-v="${x.lot}">${icon('eye')}Ir al peor</button>` : ''; }, fact = (n: number, one: string, many: string): string => `<strong class="${n ? 'bad' : ''}">${n === 1 ? `1 ${one}` : `${n} ${many}`}</strong>`;
      const all = c.buildings.filter((b) => b.work <= 0), dark = all.filter((b) => !b.lit && !b.idle).map((b) => ({ lot: b.lot, v: 1 })), worn = all.filter((b) => b.hurt > 0 || b.wear > 0.45).map((b) => ({ lot: b.lot, v: b.hurt > 0 ? 2 : b.wear })), slow = all.filter((b) => !b.idle && b.eff < 0.6).map((b) => ({ lot: b.lot, v: 1 - b.eff })), choke = all.filter((b) => kind(b.kind).homes).map((b) => ({ lot: b.lot, v: smokeAt(c, b.lot) })).filter((q) => q.v > 0.5), lost = all.map((b) => ({ lot: b.lot, v: spillOf(c, b.lot) })).filter((q) => q.v > 0.05), f = c.rep.flow.energy;
      leg = { front, reach: `<b>Reparto</b>${fact(lost.length, 'edificio queda lejos', 'edificios quedan lejos')}${key(LUZ, 'Llega completo')}${key(RED, 'Se pierde en el camino')}${bad(lost)}<span class="k">Reparten el centro, los mercados, las estaciones y los puertos</span>`, energy: `<b>Energía</b><strong>Da ${num(f.made)} y gasta ${num(f.need)}</strong>${fact(dark.length, 'edificio a oscuras', 'edificios a oscuras')}${key(LUZ, 'Genera')}${key(CAL, 'Gasta')}${key(RED, 'A oscuras')}${bad(dark)}`, smoke: `<b>Humo</b>${fact(choke.length, 'vivienda con humo', 'viviendas con humo')}${key(RED, 'Entre más fuerte, peor para vivir')}${bad(choke)}`, wear: `<b>Desgaste</b>${fact(worn.length, 'por dañarse', 'por dañarse')}${key(CAL, 'Gastado')}${key(RED, 'Por dañarse')}${bad(worn)}`, eff: `<b>Rendimiento</b>${fact(slow.length, 'rinde poco', 'rinden poco')}${key(LUZ, 'Rinde de más')}${key(CAL, 'Normal')}${key(RED, 'Rinde poco')}${bad(slow)}`, terrain: `<b>Suelo</b>${key([150, 176, 78], 'Fértil: huertas y granjas')}${key(CAL, 'Veta: canteras y hornos')}${key(BLUE, 'Agua cerca: puertos y pesca')}`, none: '' }[this.layer];
    }
    if (!any && c.lost?.some((n) => n > 0)) { any = true; for (let l = 0; l < LOTS; l++) if (lostAt(c, l) && opensAt(l) <= c.era && c.terrain[l] !== 'river') set(l, RED, 0.32); }
    const k = any ? `${this.viewing}${d.join('')}` : ''; if (k !== this.layerKey) { this.layerKey = k; this.eng.overlay(any ? d : null); } this.tint = any && !this.placing && this.layer !== 'none' ? d : null; this.put('legend', this.desk || (this.fam && !this.placing) ? '' : leg);
  }

  // ---------- avisos ----------
  private news(): void {
    const n = this.w.news, t = this.el.toasts!.querySelector('.list')!, fresh = n.filter((q) => (q.n ?? 0) > this.newsAt); this.newsAt = n.at(-1)?.n ?? this.newsAt; if (this.desk === 'news') this.unread = 0;
    let loud: Sfx | '' = ''; const rate = (s: Sfx): number => ['news', 'cheer', 'vote', 'bad', 'push'].indexOf(s);
    for (const a of fresh.slice(-3)) {
      if (this.desk === 'news' || (a.tone === 'rival' && Math.random() < 0.4)) continue; const s: Sfx = a.title.includes('va a correr la cerca') && a.tone === 'grave' ? 'push' : a.title.includes('preside la Liga') ? 'vote' : a.tone === 'grave' ? 'bad' : a.title.startsWith('Ya somos') || a.title.includes('vas de primera') ? 'cheer' : 'news'; if (!loud || rate(s) > rate(loud)) loud = s; if (!options.feed) { this.unread++; continue; }
      const e = document.createElement('div'); e.className = a.tone; e.innerHTML = `<button data-do="open" class="${a.tone === 'grave' ? 'open' : ''}"><b>${esc(a.title)}</b><p>${esc(a.body)}</p></button><button class="x" data-do="drop" aria-label="Quitar">${icon('close')}</button>`; t.append(e); while (t.children.length > 3) t.firstElementChild!.remove();
      // Se va sola, salvo que la persona la haya abierto para leerla.
      setTimeout(() => { if (a.tone !== 'grave' && e.querySelector('.open')) return; e.classList.add('out'); setTimeout(() => { e.remove(); }, 380); }, a.tone === 'grave' ? 13000 : 9000);
    }
    if (loud) this.snd.sfx(loud);
    const f = this.el.toasts!.querySelector<HTMLElement>('.feed')!, h = `${icon('news')}<b>Noticias</b>${this.unread ? `<em>${Math.min(99, this.unread)}</em>` : ''}${icon('fold')}`; f.setAttribute('aria-expanded', String(options.feed)); if (this.was.get(f) !== h) { this.was.set(f, h); f.innerHTML = h; }
  }
  /** Abre o cierra un panel y lo recuerda para la próxima vez. */
  private flip(k: string): void { if (k === 'hints' || k === 'steps' || k === 'feed' || k === 'rank') options[k] = !options[k]; if (options.feed) this.unread = 0; else this.el.toasts!.querySelector('.list')!.replaceChildren(); saveOptions(); this.snd.sfx(options.hints || options.feed ? 'open' : 'close'); this.refresh(); }
  /** Los números de arriba: verde cuando suben, rojo cuando bajan. */
  private beat(c: City): void {
    const e = c.rep.flow.energy, now: Record<string, number> = { money: c.money, energy: e.made - e.need, water: c.stock.water, food: c.stock.food, material: c.stock.material, goods: c.stock.goods, people: c.people * PEOPLE, confidence: c.confidence, influence: c.influence }, t = performance.now();
    for (const [k, v] of Object.entries(now)) {
      const r = Math.round(v), was = this.vals[k]; this.vals[k] = r; if (was !== undefined && was !== r) this.beats.set(k, { d: r - was, at: t });
      const b = this.beats.get(k); if (!b || t - b.at > 1600) continue; const q = this.el.bar!.querySelector<HTMLElement>(`.c-${k}`); if (!q || q.dataset.at === String(b.at)) continue;
      // La barra se vuelve a pintar entera: el destello sigue desde donde iba, no arranca otra vez.
      q.dataset.at = String(b.at); q.classList.remove('sube', 'baja'); void q.offsetWidth; q.style.setProperty('--since', `${Math.round(b.at - t)}ms`); q.classList.add(b.d > 0 ? 'sube' : 'baja'); if (k === 'money') q.dataset.d = sign(b.d);
    }
  }
  say(text: string, bad = false, s: Sfx = 'coin'): void { const e = this.el.say!; e.textContent = text; e.className = bad ? 'no' : ''; e.hidden = false; clearTimeout(this.sayTimer); this.sayTimer = window.setTimeout(() => { e.hidden = true; }, 2600); this.snd.sfx(bad ? 'no' : s); }
  private showTip(t: Element | null): void {
    this.tipFor = t; const b = this.el.tipbox!; if (!t?.getAttribute('data-tip')) { b.hidden = true; return; }
    b.innerHTML = (t.getAttribute('data-tip') ?? '').split('\n').map((l) => { const [a, v] = l.split('|'); return `<div class="r"><span>${esc(a!)}</span>${v === undefined ? '' : `<b>${esc(v)}</b>`}</div>`; }).join(''); b.hidden = false;
    const r = t.getBoundingClientRect(), q = b.getBoundingClientRect(); b.style.left = `${Math.max(8, Math.min(innerWidth - q.width - 8, r.left + r.width / 2 - q.width / 2))}px`; b.style.top = `${r.bottom + q.height + 10 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - q.height - 6)}px`;
  }

  // ---------- manos ----------
  /** Lleva la cámara a ese lado y deja lista una barricada. */
  private toFront(e: Edge): void {
    this.toEdge(e); this.desk = null; this.sel = -1; this.openFam('power', true); this.choose('barricada');
  }
  private order(cmd: Cmd, s: Sfx = 'coin'): boolean { const r = this.ses.do(cmd); if (!r.ok) this.say(r.why, true); else if (r.note) this.say(r.note, false, r.note.includes('dijo que no') ? 'no' : s); else if (s !== 'coin') this.snd.sfx(s); this.after(); return r.ok; }
  after(): void { this.eng.sync(this.w, this.w.cities[this.viewing]!); this.down = false; this.refresh(); }
  private click(e: Event): void {
    const b = (e.target as Element).closest<HTMLElement>('[data-do]'); if (!b || (b as HTMLButtonElement).disabled) return; const [d, arg] = b.dataset.do!.split(':'), v = b.dataset.v ?? arg ?? '', id = b.dataset.id ?? ''; this.down = false; this.showTip(null);
    if (d !== 'demolish') this.sure = 0; if (!OWN.has(d!)) this.snd.sfx('click');
    switch (d) {
      case 'gab': this.council(v, id); return;
      case 'if': { const x = at(this.me, this.sel); if (!x) return; this.iffy = `${x.id}:${v}`; this.cabinet.ask(this.w, this.iffy, { t: v as 'upgrade' | 'idle' | 'demolish', lot: x.lot }); break; }
      case 'crew': this.order({ t: 'crew', n: v === '1' ? 1 : -1 }, 'pay'); return;
      case 'lot': this.sel = Number(v); this.eng.select = this.sel; this.fam = null; this.desk = null; this.eng.cam.go({ x: lotX(this.sel), z: lotZ(this.sel), dist: Math.min(this.eng.cam.goal.dist, 170) }); break;
      case 'speed': this.ses.speed = Number(v); if (!this.ses.live) this.ses.paused = false; this.snd.sfx('go'); break; case 'pause': this.ses.paused = !this.ses.paused; this.snd.sfx(this.ses.paused ? 'pause' : 'go'); break; case 'menu': this.onMenu(); return;
      case 'era': this.eraOpen = !this.eraOpen; this.seenEra = true; break; case 'fam': this.openFam(v as Family); return; case 'card': this.choose(v); return;
      case 'advice': this.usedAdvice = true; this.openFam(v as Family, true); if (id && kind(id).era <= this.me.era) this.choose(id); return; case 'desk': this.openDesk(v as Desk); return; case 'rival': this.rival = Number(v); this.desk = 'region'; this.fam = null; break;
      case 'scene': this.toScene(v); break; case 'letter': this.away = false; break;
      case 'border': this.desk = null; this.fam = null; this.sel = -1; this.eng.select = -1; this.layer = 'front'; this.toEdge(edgeOf(this.me, Number(v)), 260); break;
      case 'front': this.toFront(Number(v) as Edge); return;
      case 'unpick': this.sel = -1; break; case 'sign': if (b.dataset.city) { this.rival = Number(b.dataset.city); this.openDesk('region'); return; } this.sel = Number(v); this.eng.select = this.sel; this.fam = null; break; case 'hints': case 'steps': case 'feed': case 'rank': this.flip(d); return; case 'open': b.classList.toggle('open'); return; case 'drop': b.parentElement?.remove(); return; case 'upgrade': this.order({ t: 'upgrade', lot: this.sel }, 'upgrade'); return; case 'repair': this.order({ t: 'repair', lot: this.sel }, 'repair'); return; case 'idle': this.order({ t: 'idle', lot: this.sel }, 'switch'); return;
      case 'demolish': { const x = at(this.me, this.sel); if (!x) return; if (this.sure !== x.id) { this.sure = x.id; break; } this.sure = 0; this.sel = -1; this.order({ t: 'demolish', lot: x.lot }, 'demolish'); return; }
      case 'trade': this.order({ t: 'trade', res: id as Res, v: v as TradeMode }); return; case 'spot': this.order({ t: 'spot', res: id as Stock, n: Number(v) }, 'pay'); return; case 'loan': this.order({ t: 'loan', n: Number(v) }, 'pay'); return; case 'repay': this.order({ t: 'repay', n: Number(v) }, 'pay'); return;
      case 'care': this.order({ t: 'care', v: Number(v) }); return; case 'ration': this.order({ t: 'ration', v: v === '1' }); return;
      case 'order': { const o = [...this.me.policy.order], i = o.indexOf(v as Grid), j = i + Number(id); if (j < 0 || j > 4) return; [o[i], o[j]] = [o[j]!, o[i]!]; this.order({ t: 'order', v: o }); return; }
      case 'op': this.launch(v as Op); return; case 'pact': this.order({ t: 'pact', kind: v as 'comercio' | 'paz', to: this.rival }, 'pact'); return; case 'gift': this.order({ t: 'gift', to: this.rival }, 'pay'); return;
      case 'visit': case 'go': this.travel(Number(v)); return; case 'home': this.travel(0); return; case 'atlas': this.atlas(); return; case 'straight': this.straight(); return; case 'layer': this.layer = v as Layer; this.snd.sfx('layer'); break;
      case 'doctrine': this.order({ t: 'doctrine', id: v }, 'pact'); return; case 'advance': if (this.order({ t: 'advance' })) { this.eraOpen = false; this.snd.sfx('era'); this.after(); } return;
      case 'perk': { const s = this.ses.perk(v); if (s) this.say(s, false, 'pact'); this.after(); return; }
      case 'answer': { const s = this.ses.answer(Number(v)); if (s) { this.newsAt = this.w.news.at(-1)?.n ?? this.newsAt; this.say(s, false, 'pact'); } this.after(); return; } case 'tips-off': options.tips = false; saveOptions(); break;
      default: return;
    }
    this.refresh();
  }
  /** Lo que se hace con la tarjeta de un consejero. */
  private council(v: string, id: string): void {
    const g = this.cabinet, a = g.now, c = this.me;
    if (v === 'gap') { if (this.viewing) this.visit(0); this.stop(); this.fam = null; this.desk = this.desk === 'gap' ? null : 'gap'; this.snd.sfx(this.desk ? 'open' : 'close'); this.refresh(); return; }
    if (v === 'best') { g.takeBest(); options.hints = true; this.desk = null; this.refresh(); return; }
    if (v === 'open') { g.shut = false; options.hints = true; this.refresh(); return; } if (v === 'hear') { g.hear(id as Advice['by']); this.refresh(); return; } if (v === 'all') { g.all = !g.all; this.refresh(); return; }
    if (!a) return; if (v === 'no') { g.close(this.w, c, false); this.snd.sfx('close'); this.refresh(); return; }
    if (v === 'if') { if (a.cmd) g.ask(this.w, a.key, a.cmd); this.refresh(); return; }
    const l = a.look; if (innerWidth <= 640) g.shut = true;
    if (v === 'show' || (v === 'do' && a.cmd?.t === 'op')) { this.shown = a; this.aimed = ''; if ('rival' in l && l.rival) this.rival = l.rival; if ('desk' in l) { this.desk = null; this.openDesk(l.desk); } else { this.layer = l.layer; if (l.lot !== undefined) this.center(l.lot); this.snd.sfx('layer'); this.refresh(); } return; }
    if (v !== 'do' || !a.cmd) return;
    // Una obra se pone con la mano: se deja lista en el mejor lote.
    if (a.cmd.t === 'build') { const { id: k, lot } = a.cmd; this.openFam(kind(k).family, true); if (this.placing !== k) this.choose(k); if (this.placing === k) { this.center(lot); g.close(this.w, c, true); this.refresh(); } return; }
    if (this.order(a.cmd, a.cmd.t === 'upgrade' ? 'upgrade' : a.cmd.t === 'pact' ? 'pact' : 'pay')) { g.close(this.w, c, true); this.refresh(); }
  }
  /** Sabotear, bloquear y demás: si hace falta escoger algo, se escoge lo que más duele. */
  private launch(op: Op): void {
    const t = this.w.cities[this.rival]!, f = t.rep.flow; let res: Res | undefined, bloc: Bloc | undefined;
    if (op === 'siege') res = [...RES].sort((a, b) => f[b].bought * this.w.market.price[b] - f[a].bought * this.w.market.price[a])[0]; if (op === 'dump') res = (['water', 'food', 'material', 'goods'] as Stock[]).sort((a, b) => this.me.stock[b] * this.w.market.price[b] - this.me.stock[a] * this.w.market.price[a])[0]; if (op === 'propaganda') bloc = [...BLOCS].sort((a, b) => t.blocs[a] - t.blocs[b])[0];
    if (this.ses.live && !this.sees(this.rival) && op !== 'dump') res = bloc = undefined;
    this.order({ t: 'op', op, to: this.rival, ...(res ? { res } : {}), ...(bloc ? { bloc } : {}) }, op === 'spy' ? 'spy' : op === 'push' ? 'push' : 'dark');
  }
  private input(t: HTMLInputElement): void {
    const id = t.dataset.in; if (!id) return; const v = Number(t.value); if (id === 'tax') this.ses.do({ t: 'tax', v }); else if (id === 'bid') this.ses.do({ t: 'bid', n: v }); else if (id.startsWith('keep:')) this.ses.do({ t: 'keep', res: id.slice(5) as Stock, v });
    t.style.setProperty('--v', `${((v - Number(t.min)) / Math.max(1, Number(t.max) - Number(t.min))) * 100}%`); this.snd.sfx('slide'); this.queued = true;
  }
  /** Mira en cada cuadro si ya se está en la región, o si al acercarse se llegó a otra ciudad. */
  private roam(): void {
    const turned = this.crooked(), off = Math.abs(turned) > 0.12 || (this.eng.cam.goal.dist < WIDE && Math.abs(this.eng.cam.goal.pitch - 0.62) > 0.2), nor = this.el.map!.querySelector<HTMLElement>('.north')!; if (nor.hidden === off) nor.hidden = !off; if (off) nor.style.setProperty('--turn', `${turned.toFixed(2)}rad`);
    const cam = this.eng.cam, wide = cam.now.dist > WIDE; if (wide !== this.wide) { this.wide = wide; this.root.classList.toggle('regional', wide); this.el.towns!.hidden = !wide; if (wide) { this.stop(); this.fam = null; this.sel = -1; this.eng.select = -1; } this.refresh(); }
    if (wide) this.towns.place(this.eng.spots, (x, y, z) => this.eng.project(x, y, z));
    if (this.flight >= 0) { const s = this.eng.spots.find((q) => q.id === this.flight); if (!s || Math.hypot(cam.now.x - s.x, cam.now.z - s.z) + Math.abs(cam.now.dist - cam.goal.dist) < 60) { const id = this.flight; this.flight = -1; cam.free = false; cam.speed = 1; if (s) this.enter(id, 300); } return; }
    if (cam.goal.dist > 780 || cam.goal.dist < NEARBY - 200) return; const s = this.eng.spots.find((q) => q.id !== this.viewing && Math.hypot(cam.goal.x - q.x, cam.goal.z - q.z) < 430); if (!s) return;
    if (this.sees(s.id)) this.enter(s.id); else { cam.goal.dist = 800; this.say(`Para entrar a ${this.w.cities[s.id]!.name} hay que espiarla`, true); }
  }
  private sees(id: number): boolean { return id === 0 || this.w.seen.some((s) => s.by === 0 && s.of === id); }
  /** Va volando hasta otra ciudad. */
  travel(id: number): void {
    const cam = this.eng.cam; this.desk = null; this.fam = null; this.sel = -1; this.eng.select = -1; this.stop(); this.snd.sfx('fly'); if (id === this.viewing) { cam.go({ x: 0, z: 0, dist: 300, pitch: 0.62 }); this.refresh(); return; }
    const s = this.eng.spots.find((q) => q.id === id); if (!s || options.calm) { this.visit(id); return; } this.flight = id; cam.free = true; cam.speed = 0.3; cam.go({ x: s.x, z: s.z, dist: 700, pitch: 0.7 }); this.refresh();
  }
  /** Cambia de ciudad sin mover la vista: la nueva pasa a ser el centro. */
  private enter(id: number, dist = 0): void {
    const s = this.eng.spots.find((q) => q.id === id); if (!s) return; const cam = this.eng.cam; for (const v of [cam.now, cam.goal]) { v.x -= s.x; v.z -= s.z; }
    this.viewing = id; this.sel = -1; this.fam = null; this.stop(); this.desk = null; this.layerKey = '-'; this.eng.select = -1; this.after(); this.eng.touch(true); if (dist) cam.go({ x: 0, z: 0, dist, pitch: 0.62 });
  }
  /** Cuánto se torció la vista de como abre el juego, por el camino más corto. */
  private crooked(): number { const d = this.eng.cam.goal.yaw - Math.PI / 4; return d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI; }
  /** Endereza la cámara sin moverla del sitio: la esquina, la inclinación y una distancia cómoda. */
  private straight(): void { const cam = this.eng.cam, g = cam.goal, wide = g.dist > WIDE; this.snd.sfx('fly'); cam.go({ yaw: g.yaw - this.crooked(), ...(wide ? {} : { pitch: 0.62, dist: Math.max(110, Math.min(300, g.dist)) }) }); }
  /** Se aleja hasta ver toda la región, o vuelve. */
  private atlas(): void {
    if (this.w.lesson) return; const cam = this.eng.cam; if (cam.goal.dist > cam.most * 0.8) { this.travel(this.viewing); return; } const q = this.eng.spots, co = Math.cos(cam.goal.yaw), si = Math.sin(cam.goal.yaw), mid = (f: (s: { x: number; z: number }) => number): number => (Math.min(...q.map(f)) + Math.max(...q.map(f))) / 2, side = mid((s) => s.x * co - s.z * si), deep = mid((s) => s.x * si + s.z * co);
    this.snd.sfx('fly'); this.desk = null; this.fam = null; cam.goal.dist = cam.most; cam.go({ x: side * co + deep * si, z: deep * co - side * si, dist: cam.most, pitch: 0.84 }); this.refresh();
  }
  visit(id: number): void { this.viewing = id; this.sel = -1; this.fam = null; this.stop(); this.desk = null; this.layerKey = '-'; this.eng.select = -1; this.eng.cam.go({ x: 0, z: 0, dist: 260 }); this.after(); }
  openFam(f: Family, keep = false): void { if (this.viewing) this.visit(0); this.stop(); this.desk = null; this.sel = -1; this.eng.select = -1; this.fam = this.fam === f && !keep ? null : f; this.snd.sfx(this.fam ? 'open' : 'close'); this.refresh(); }
  openDesk(d: Desk): void { if (this.viewing) this.visit(0); this.stop(); this.fam = null; this.desk = this.desk === d ? null : d; this.seenDesk.add(d); this.snd.sfx(this.desk ? 'open' : 'close'); this.refresh(); }
  choose(id: string): void {
    const kd = kind(id); if (this.placing === id) { this.stop(); this.refresh(); return; } this.fam = kd.family; const can = canBuild(this.w, this.me, id); if (!can.ok) { this.say(can.why, true); this.refresh(); return; }
    this.placing = id; this.sel = -1; this.eng.select = -1; this.seed++; this.snd.sfx('pick'); this.hover(this.mouse.x, this.mouse.y); this.refresh();
  }
  stop(): void { this.placing = null; this.eng.ghost = null; this.el.place!.hidden = true; }
  /** El ratón sobre la ciudad. */
  hover(x: number, y: number): void {
    this.signs.over = -1; if (this.wide) { this.eng.hover = -1; return; }
    this.mouse = { x, y }; const l = this.eng.pick(x / innerWidth, y / innerHeight, this.placing !== null); this.hoverLot = l; const e = this.eng, c = this.me, box = this.el.place!;
    if (this.placing) {
      const can = canPlace(c, this.placing, l); e.hover = l; e.hoverBad = !can.ok; e.ghost = l >= 0 && !c.lots[l] ? { kind: this.placing, lot: l, ok: can.ok, seed: this.seed } : null;
      const s = l >= 0 && can.ok ? siteOf(c, l, this.placing) : null, kd = kind(this.placing), sm = s && (kd.homes || kd.family === 'services') ? smokeAt(c, l) : 0, road = s ? roadPrice(c, l) : 0;
      box.innerHTML = l < 0 ? '' : can.ok && s ? `<b>${kd.name}${s.mult === 1 ? '' : `: ${sign((s.mult - 1) * 100)} %`}</b>${s.notes.map((n) => `<span class="${s.mult < 1 ? 'bad' : 'lit'}">${esc(n)}</span>`).join('<br>')}${sm > 1 ? `<span class="bad">${sm > 2 ? 'Mucho humo aquí' : 'Llega humo'}</span>` : ''}${road ? `<span>Más ${num(road)} por abrir el camino</span>` : ''}` : `<span class="bad">${esc(can.ok ? '' : can.why)}</span>`; box.hidden = l < 0; box.style.left = `${Math.min(x, innerWidth - 290)}px`; box.style.top = `${Math.min(y, innerHeight - 160)}px`;
      if (this.placing === 'barricada' && l >= 0 && can.ok) { const f = frontsOf(this.w, c).find((q) => inBand(c, l, q.edge)); if (f) box.innerHTML = `<b>Barricada por el ${EDGE_NAME[f.edge]}</b><span>Defensa ${n1(holdOf(c, f.edge))}, queda en ${n1(holdOf(c, f.edge) + 1.1)}</span><br><span class="${f.dir > 0 ? 'bad' : ''}">${esc(this.w.cities[f.other]!.name)} empuja con ${n1(pushOf(this.w.cities[f.other]!))}</span>`; }
    } else { const shown = this.w.cities[this.viewing]!, q = l >= 0 && !this.desk ? at(shown, l) : undefined; this.signs.over = q ? l : -1; this.signs.name = q ? `${kind(q.kind).name}${q.work || q.idle || q.hurt ? '' : `, ${pct(q.eff)}`}` : ''; e.hover = l; e.hoverBad = false; box.hidden = true; }
  }
  leave(): void { this.signs.over = -1; this.eng.hover = -1; this.eng.ghost = null; this.el.place!.hidden = true; }
  /** Clic sobre la ciudad. `more`: seguir poniendo del mismo. */
  tap(x: number, y: number, more: boolean): void {
    if (this.wide) { const g = this.eng.ground(x / innerWidth, y / innerHeight), s = g && this.eng.spots.find((q) => Math.hypot(g.x - q.x, g.z - q.z) < 420); if (this.desk) { this.desk = null; this.refresh(); } else if (s) { if (this.sees(s.id)) this.travel(s.id); else { this.rival = s.id; this.openDesk('region'); } } return; }
    this.hover(x, y); const l = this.hoverLot;
    if (this.placing) { const id = this.placing, r = this.ses.do({ t: 'build', id, lot: l }); if (!r.ok) { this.say(r.why, true); return; } this.snd.sfx('build'); this.seed++; if (!more || !canBuild(this.w, this.me, id).ok) this.stop(); this.after(); this.hover(x, y); return; }
    if (this.desk) { this.desk = null; this.refresh(); return; }
    this.sel = l === this.sel ? -1 : l; this.eng.select = this.sel; if (this.sel >= 0) { this.fam = null; this.snd.sfx('open'); } this.refresh();
  }
  /** Vuelve un paso atrás. Devuelve si había algo que cerrar. */
  back(): boolean { if (this.cine) this.cine = false; else if (this.placing) this.stop(); else if (this.eraOpen) this.eraOpen = false; else if (this.desk) this.desk = null; else if (this.sel >= 0) { this.sel = -1; this.eng.select = -1; } else if (this.fam) this.fam = null; else if (this.wide) this.travel(this.viewing); else if (this.viewing) { this.travel(0); return true; } else return false; this.snd.sfx('close'); this.refresh(); return true; }
  key(k: string): boolean {
    const i = '1234567890'.indexOf(k); if (i >= 0) { const f = FAMILIES[i]!; if (this.fam === f) { const list = this.kindsOf(f).filter((q) => canBuild(this.w, this.me, q.id).ok); if (list.length) { const at0 = list.findIndex((q) => q.id === this.placing); this.placing = null; this.choose(list[(at0 + 1) % list.length]!.id); return true; } } else this.openFam(f); return true; }
    const d = DESKS.find((q) => q[3].toLowerCase() === k); if (d) { this.openDesk(d[0]); return true; }
    if (k === 'm') { this.atlas(); return true; } if (k === 'c') { this.straight(); return true; }
    if (k === 'v') { const on = !options.hints; options.hints = options.steps = options.feed = options.rank = on; this.flip(''); return true; }
    if (k === 'l') { this.layer = LAYERS[(LAYERS.findIndex((q) => q[0] === this.layer) + 1) % LAYERS.length]![0]; this.snd.sfx('layer'); this.refresh(); return true; } if (k === 'u' && this.sel >= 0) { this.order({ t: 'upgrade', lot: this.sel }, 'upgrade'); return true; } if (k === 'h') { this.cine = !this.cine; this.refresh(); if (this.cine) this.say('Interfaz escondida. H o Escape la devuelve'); return true; }
    return false;
  }
  center(l: number): void { this.eng.cam.go({ x: lotX(l), z: lotZ(l) }); }
}
