// DAKART: lo que la transmisión escribe encima de la imagen: quién va, cómo va la carrera y lo que dicen los narradores.

import { carById } from '../../../../packages/games/derrape/cars.ts';
import { countryById, flagSvg } from '../../../../packages/games/derrape/flags.ts';
import { along, rank, type Race } from '../../../../packages/games/derrape/race.ts';
import { CAMS, COVER, type Director, WIPE } from './broadcast.ts';
import { dakartLogo } from './logo.ts';
import { byRank, HOSTS, type Line } from './talk.ts';

export interface TvState { line: Line | null; clock: string; help: string; live: boolean; speed: string; side: Side; /** Quién lleva las cámaras. */ by?: string }
/** Con qué se llena el recuadro de la cabina. */
export interface Side { /** Una foto de donde se corre; cambia con cada visita. */ photo(n: number): string; map(c: HTMLCanvasElement): void }
/** Las tres dunas de la transición, con los colores del logo: sol, arcilla y noche. Miden una pantalla y media. */
const WAVES = [
  ['#f5a623', 'M0 18C34 2 70 0 98 12S140 22 160 8V136C128 150 100 146 70 136S24 132 0 142Z'],
  ['#e4572e', 'M0 8C30 22 58 22 86 10S136 0 160 16V142C132 130 106 134 74 144S26 148 0 134Z'],
  ['#1a1210', 'M0 20C40 4 78 2 104 14S144 20 160 10V134C130 146 104 150 72 138S22 130 0 144Z'],
] as const;
/** Los letreros de la televisión. Se arman solos la primera vez, dentro de la página del juego. */
export class TvPanel {
  private readonly box = document.createElement('div');
  private readonly el: Record<'live' | 'cam' | 'clock' | 'list' | 'card' | 'place' | 'flag' | 'name' | 'sub' | 'talk' | 'host' | 'text' | 'help' | 'logo', HTMLElement>;
  private rows: { box: HTMLElement; n: HTMLElement; flag: HTMLElement; name: HTMLElement; gap: HTMLElement }[] = [];
  private readonly was = new Map<HTMLElement, string>();
  private cut = -1;
  private lines: number[] = [];
  private tick = 0;
  private bare = false;
  /** El marco de la pantallita, para saber dónde pegar la imagen. */
  readonly frame: HTMLElement;
  private readonly wipe = document.createElement('div');
  /** El recuadro de la cabina, y dentro el marco donde se pega la carrera. */
  private readonly side = document.createElement('div');
  readonly window = document.createElement('div');
  private readonly note = document.createElement('p');
  private readonly board = document.createElement('div');
  private readonly chart = document.createElement('canvas');
  private readonly image = document.createElement('img');
  constructor() {
    const b = this.box;
    b.id = 'tv';
    b.hidden = true;
    b.dataset.testid = 'derrape-tv';
    b.innerHTML = '<div class="tv-top"><b data-k="live"></b><span data-k="cam"></span></div><div class="tv-right"><i data-k="logo"></i><span data-k="clock"></span></div><ol data-k="list"></ol><div class="tv-card" data-k="card"><b data-k="place"></b><i data-k="flag"></i><p><strong data-k="name"></strong><span data-k="sub"></span></p></div><div class="tv-talk" data-k="talk" role="status"><b data-k="host"></b><span data-k="text"></span></div><div class="tv-help" data-k="help"></div><div class="tv-frame"></div>';
    this.el = Object.fromEntries([...b.querySelectorAll<HTMLElement>('[data-k]')].map((e) => [e.dataset.k!, e])) as TvPanel['el'];
    this.frame = b.querySelector('.tv-frame')!;
    // Tres dunas y el logo. La última tapa todo; las otras asoman antes al subir y se van después.
    this.wipe.className = 'tv-wipe'; this.wipe.hidden = true;
    this.wipe.innerHTML = `${WAVES.map(([c, d]) => `<svg viewBox="0 0 160 150" preserveAspectRatio="none"><path fill="${c}" d="${d}"/></svg>`).join('')}<div>${dakartLogo()}</div>`;
    this.side.className = 'tv-side'; this.side.hidden = true;
    this.window.className = 'tv-window'; this.board.className = 'tv-board'; this.image.alt = '';
    this.chart.width = this.chart.height = 900;
    this.side.append(this.window, this.board, this.chart, this.image, this.note);
    b.append(this.side, this.wipe);
    this.el.logo.innerHTML = dakartLogo();
    document.getElementById('hud')!.before(b);
  }
  private put(e: HTMLElement, v: string): void { if (this.was.get(e) !== v) { this.was.set(e, v); e.textContent = v; } }
  /** En pequeño, en una esquina, mientras se maneja. */
  set mini(on: boolean) { this.box.classList.toggle('mini', on); }
  /** Todavía no hay imagen. */
  set tuning(on: boolean) { this.box.classList.toggle('tuning', on); }
  /** Ya hay imagen de la carrera para el recuadro. */
  set feed(on: boolean) { this.window.classList.toggle('on', on); }
  get on(): boolean { return !this.box.hidden; }
  /** Deja la imagen limpia, sin un solo letrero. */
  set clean(on: boolean) { this.bare = on; this.box.classList.toggle('bare', on); }
  get clean(): boolean { return this.bare; }
  show(r: Race | null): void {
    this.box.hidden = !r;
    if (!r) return;
    this.cut = -1; this.tick = 0;
    this.was.clear();
    this.rows = r.racers.map(() => {
      const box = document.createElement('li'), [n, flag, name, gap] = ['b', 'i', 'span', 'em'].map((t) => document.createElement(t)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
      box.append(n, flag, name, gap);
      return { box, n, flag, name, gap };
    });
    this.el.list.replaceChildren(...this.rows.map((q) => q.box));
    this.el.list.hidden = r.racers.length < 2;
  }
  /** Pone al lado de la mesa lo que toque: la carrera, la tabla, una foto o la carta. */
  private beside(r: Race, d: Director, o: TvState, fresh: boolean): void {
    const a = d.tv.aside, s = this.side;
    this.box.classList.toggle('beside', !!a);
    if (s.hidden !== !a) s.hidden = !a;
    if (!a) return;
    if (fresh) {
      s.dataset.what = a;
      if (a === 'foto') this.image.src = o.side.photo(d.cuts);
      s.classList.remove('in'); void s.offsetWidth; s.classList.add('in');
    }
    this.put(this.note, a === 'tabla' ? 'Así va la carrera' : a === 'carta' ? 'La ruta, y por dónde va cada quien' : a === 'foto' ? r.track.map.name : 'La carrera, en vivo');
    if (!fresh && this.tick % 20) return;
    if (a === 'carta') o.side.map(this.chart);
    if (a !== 'tabla') return;
    const order = byRank(r), first = along(r, r.racers[order[0]!]!);
    this.board.replaceChildren(...order.map((n, i) => {
      const b = r.racers[n]!, li = document.createElement('div'), [p, f, name, car, gap] = ['b', 'i', 'strong', 'span', 'em'].map((t) => document.createElement(t)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
      p.textContent = String(i + 1); f.innerHTML = flagSvg(countryById(b.land)); name.textContent = b.name; car.textContent = carById(b.car.spec.id).name; gap.textContent = this.gap(r, n, i, first - along(r, b)) || 'adelante';
      li.append(p, f, name, car, gap);
      return li;
    }));
    this.board.classList.toggle('many', order.length > 10);
  }
  /** Cómo va cada quien respecto al primero. */
  private gap(r: Race, n: number, i: number, gap: number): string {
    const b = r.racers[n]!;
    return b.out ? 'fuera' : b.sos ? 'varado' : b.finish ? 'meta' : i && r.time > 3 ? `+${gap < 995 ? `${Math.max(0, Math.round(gap / 5) * 5)} m` : `${(gap / 1000).toFixed(1).replace('.', ',')} km`}` : '';
  }
  /** Sube las dunas y las deja seguir de largo. `s`: segundos desde que empezó; -1 si no hay. */
  private sweep(s: number): void {
    const w = this.wipe;
    if (w.hidden !== s < 0) w.hidden = s < 0;
    if (s < 0) return;
    const ease = (v: number): number => { const k = Math.min(1, Math.max(0, v)); return 1 - (1 - k) ** 3; }, away = COVER + 0.14;
    for (let i = 0; i < 3; i++) {
      const up = ease((s - i * 0.06) / (COVER - 0.13)), out = Math.min(1, Math.max(0, (s - away - (2 - i) * 0.05) / (WIPE - away - 0.1))) ** 2;
      (w.children[i] as SVGElement).style.transform = `translateY(${(100 - up * 124 - out * 128).toFixed(2)}cqh)`;
    }
    const logo = w.lastElementChild as HTMLElement, inn = ease((s - 0.26) / 0.26), end = Math.min(1, Math.max(0, (s - away) / 0.24));
    logo.style.opacity = (inn * (1 - end)).toFixed(3);
    logo.style.transform = `translate(-50%, ${(-50 + (1 - inn) * 26 - end * 60).toFixed(1)}%)`;
  }
  draw(r: Race, d: Director, o: TvState): void {
    const tv = d.tv, a = r.racers[tv.who]!, e = this.el, studio = tv.cam === 'estudio';
    this.sweep(d.veil);
    this.beside(r, d, o, this.cut !== d.cuts);
    this.box.classList.toggle('told', !!o.line?.board);
    this.put(e.live, o.live ? 'EN VIVO' : 'REPETICIÓN');
    e.live.classList.toggle('tape', !o.live);
    this.put(e.cam, CAMS[tv.cam] + (d.led && o.by ? ` · cámaras de ${o.by}` : d.cam ? ' (fija)' : ''));
    this.put(e.clock, o.clock);
    this.put(e.help, o.help);
    e.help.hidden = !o.help;
    if (this.cut !== d.cuts) {
      this.cut = d.cuts;
      const flag = flagSvg(countryById(a.land));
      if (this.was.get(e.flag) !== flag) { this.was.set(e.flag, flag); e.flag.innerHTML = flag; e.card.classList.remove('in'); void e.card.offsetWidth; e.card.classList.add('in'); }
      this.put(e.name, a.name);
    }
    e.card.hidden = studio;
    const v = Math.round(Math.hypot(a.car.vx, a.car.vz) * 3.6);
    this.put(e.sub, `${countryById(a.land).name} · ${carById(a.car.spec.id).name} · ${a.out ? 'fuera de carrera' : a.sos ? 'esperando ayuda' : a.finish ? 'en la meta' : `${v} km/h`}${o.speed ? ` · ${o.speed}` : ''}`);
    this.put(e.place, r.racers.length > 1 ? `${rank(r, tv.who)}` : '');
    e.talk.hidden = !o.line;
    if (o.line) { this.put(e.host, HOSTS[o.line.who]); this.put(e.text, o.line.text); e.talk.dataset.who = String(o.line.who); }
    // La tabla cambia despacio: tres veces por segundo alcanza.
    this.lines.forEach((n, i) => this.rows[i]!.box.classList.toggle('now', n === tv.who && !studio));
    if (this.tick++ % 20 || r.racers.length < 2) return;
    const order = (this.lines = byRank(r)), first = along(r, r.racers[order[0]!]!);
    order.forEach((n, i) => {
      const q = this.rows[i]!, b = r.racers[n]!, gap = first - along(r, b), flag = flagSvg(countryById(b.land));
      this.put(q.n, String(i + 1)); this.put(q.name, b.name);
      if (this.was.get(q.flag) !== flag) { this.was.set(q.flag, flag); q.flag.innerHTML = flag; }
      this.put(q.gap, this.gap(r, n, i, gap));
      q.box.classList.toggle('now', n === tv.who && !studio);
    });
  }
}
