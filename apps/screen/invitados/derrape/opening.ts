// DAKART: la apertura de la etapa, como en un programa de rally. Por escenas: el logo, la tierra que se va a correr, la
// cabina con la lista de equipos, las carpas y la carta con las rutas. Todo se graba en vivo dentro del juego; lo único
// hecho de antemano es la animación del logo (intro.mp4). Cada escena se salta sola y después viene la largada.

import { adBreak, adHtml, markVideo, nextAd } from './ads.ts';
import { dakartLogo } from './logo.ts';
import { carById } from '../../../../packages/games/derrape/cars.ts';
import { countryById, flagSvg } from '../../../../packages/games/derrape/flags.ts';
import type { Race } from '../../../../packages/games/derrape/race.ts';
import { gridHeight, place, type Track } from '../../../../packages/games/derrape/track.ts';
import { clamp, lerp, smooth } from '../../../../packages/games/derrape/util.ts';
import { booth, clear, type Tv } from './broadcast.ts';
import { BOOTH } from './crew.ts';
import type { V3 } from './gl.ts';
import { airtime } from '../../../../packages/games/derrape/rally.ts';
import type { Say } from '../../../../packages/games/derrape/tale.ts';
import type { Say as Talk } from './script.ts';
import { countOf, round, span, type Pre } from './preshow.ts';
import { common, HERS, LIVE } from './script.ts';
import { HOSTS, line, type Line } from './talk.ts';
import { CLIPS, take, told } from './narrator.ts';

export type Scene = 'marca' | 'pauta' | 'logo' | 'tierra' | 'cabina' | 'equipos' | 'mapa' | 'apoyo';
/** Los cortes de la apertura, en orden. `shot`: qué toma de la escena es. */
export interface Cut { scene: Scene; shot: number; seconds: number; /** Lo que se conversa, en orden (previa de un evento). */ lines?: Line[] }
const FLIGHTS = 3;
/** Salen todos los equipos. Cuantos más son, más rápido pasa cada uno. */
export const parade = (n: number): Cut[] => Array.from({ length: n }, (_, shot) => ({ scene: 'equipos' as const, shot, seconds: clamp(17 / n, 1.25, 2.3) }));
/** En qué parte de la ruta vuela cada toma de la tierra, y de qué lado. */
const FLY: readonly [at: number, side: number, up: number][] = [[0.2, 1, 26], [0.52, -1, 14], [0.8, 1, 34]];
const OVER: (typeof FLY)[number] = [0.38, -1, 48];

/** La presentación de una etapa del rally: qué se dice y si ya se puede saltar. */
export interface Chapter { open: readonly Say[]; first: boolean; /** La primera vez se ve entera. */ locked: boolean; /** Con amigos: sin el logo ni los equipos, que ya se vieron en la sala. */ short?: boolean }
const hostOf = ([who, text]: Say): Line => { const c = told(who, text); return { who: who === 'marisol' ? 1 : who === 'berta' ? 2 : 0, text, ...(c ? { clips: [c] } : {}) }; };
/** La de una etapa del rally: la tierra, los equipos y la carta, cada una lo que toma leer lo que se dice. El logo, solo en la primera. */
export function chapter(r: Race, k: Chapter): Cut[] {
  if (!r.track.world) return [];
  const [land, ...rest] = k.open, cuts: Cut[] = k.first ? [{ scene: 'logo', shot: 0, seconds: 6.2 }] : [], fly = Math.max(3, (long(hostOf(land!)) + 0.6) / FLIGHTS);
  for (let i = 0; i < FLIGHTS; i++) cuts.push({ scene: 'tierra', shot: i, seconds: fly });
  if (!k.short) cuts.push(...parade(r.racers.length));
  cuts.push({ scene: 'mapa', shot: 0, seconds: rest.reduce((n, v) => n + long(hostOf(v)), 1.2) });
  return cuts;
}

/** Lo que se va a ver. Un equipo solo no necesita presentación de rivales, y una pista cerrada no tiene cabina ni carta. */
export function script(r: Race): Cut[] {
  if (!r.track.world) return [];
  const cuts: Cut[] = [{ scene: 'logo', shot: 0, seconds: 6.2 }];
  // Cada escena dura lo que se conversa en ella.
  const say = lines(r), sum = (l: readonly Line[]): number => l.reduce((t, v) => t + long(v), 0.4);
  for (let i = 0; i < FLIGHTS; i++) cuts.push({ scene: 'tierra', shot: i, seconds: Math.max(3, sum(say.tierra) / FLIGHTS) });
  if (booth(r)) cuts.push({ scene: 'cabina', shot: 0, seconds: Math.max(7, sum(say.cabina)) });
  cuts.push(...parade(r.racers.length));
  cuts.push({ scene: 'mapa', shot: 0, seconds: Math.max(8, sum(say.mapa)) });
  return cuts;
}
/** A quién se ve en cada toma de las carpas: los rivales y, de último, quien juega. */
export const teamAt = (r: Race, shot: number): number => (shot + 1) % r.racers.length;

const ground = (t: Track, x: number, z: number): number => Math.max(gridHeight(t, x, z), t.waterY);
/** Dónde está la cámara a los `s` segundos de un corte. */
export function shoot(r: Race, c: Cut, s: number): Tv {
  const t = r.track, k = clamp(s / c.seconds, 0, 1);
  if (c.scene === 'cabina') {
    const b = booth(r)!, cos = Math.cos(b.rot), sin = Math.sin(b.rot), slide = 0.45 - k * 0.7, put = (q: V3, dx = 0, dz = 0): V3 => [b.x + cos * (q[0] + dx) + sin * (q[2] + dz), b.y + q[1], b.z - sin * (q[0] + dx) + cos * (q[2] + dz)];
    // Apunta un poco a la derecha: la mesa queda a la izquierda y la lista de equipos no tapa a nadie.
    return { cam: 'estudio', who: 0, eye: put(BOOTH.eye, slide, -k * 0.35), look: put(BOOTH.look, 0.95), fov: 0.84 };
  }
  if (c.scene === 'equipos') {
    // A la altura de la cintura, por el lado donde espera el piloto, con su carpa detrás.
    const who = teamAt(r, c.shot), a = r.racers[who]!.car, h = r.camp[0]!.rot, turn = c.shot % 2 ? lerp(0.62, 0.34, k) : lerp(0.3, 0.58, k), far = 6.4 + (c.shot % 3) * 0.35 - k * 0.7, x = a.x + Math.sin(h + turn) * far, z = a.z + Math.cos(h + turn) * far;
    return { cam: 'bajo', who, eye: [x, ground(t, x, z) + 0.75 + k * 0.45, z], look: [a.x - Math.sin(h) * 1.4, a.y + 0.55, a.z - Math.cos(h) * 1.4], fov: 0.86 };
  }
  // Un vuelo de dron siguiendo la ruta. El logo va encima de la primera toma, y la carta sobre uno más alto y más lento.
  const [at, side, up] = c.scene === 'mapa' ? OVER : FLY[c.scene === 'tierra' ? c.shot : 0]!, from = t.length * at, go = from + s * (c.scene === 'mapa' ? 20 : 34), p = place(t, go, side * 34), q = place(t, go + 190, 0);
  let y = 0;
  // La altura mira hacia adelante: así pasa las lomas sin dar brincos.
  for (let i = 0; i <= 6; i++) { const g = place(t, go + i * 22, side * 34); y = Math.max(y, ground(t, g.x, g.z) + up * (1 - i * 0.08)); }
  const eye: V3 = [p.x, y, p.z], look: V3 = [q.x, ground(t, q.x, q.z) + 4, q.z];
  // Si una loma tapa lo que se mira, sube hasta verlo.
  for (let i = 0; i < 8 && !clear(t, eye, look); i++) eye[1] += 9;
  // Detrás de la carta se mira casi al horizonte: ahí está el paisaje.
  if (c.scene === 'mapa') look[1] = Math.max(look[1], eye[1] - 22);
  return { cam: 'dron', who: 0, eye, look, fov: 0.95 };
}

/** Lo que se dice en cada escena. Cambia con la semilla de la carrera, para no abrir siempre igual. */
export function lines(r: Race): Record<'tierra' | 'cabina' | 'mapa', Line[]> {
  const pick = <T>(l: readonly T[]): T => l[r.seed % l.length]!;
  return { tierra: talk(pick(LIVE.abre!)), cabina: talk(pick(LIVE.mesa!)), mapa: [line(1, pick(HERS.mapa!)), line(1, pick(HERS.dato!))] };
}
/** Una conversación del guion, frase por frase. */
export const talk = (c: Talk): Line[] => c.flatMap((t, i) => (t ? [line(i === 1 ? 1 : 0, t)] : []));
/** Cuál frase va a los `t` segundos. */
function at(l: readonly Line[], t: number): Line { let i = 0; while (i < l.length - 1 && t > long(l[i]!)) t -= long(l[i++]!); return l[i]!; }
/** Cuánto se queda una frase: lo grabado, lo que dure; lo que sale en letras, lo que toma leerlo. */
const long = (l: Line): number => (l.clips ? span(l) : airtime(['', l.text]));

export interface Host {
  /** Dibuja la carta con las rutas hasta `k` (de 0 a 1). */
  map(canvas: HTMLCanvasElement, k: number): void;
  say(l: Line | null): void;
  /** Con qué se está jugando, para decir qué botón salta. */
  keys(): string;
  muted(): boolean;
  /** No hay jugador: ningún equipo se resalta como propio. */
  nobody?: boolean;
  end(): void;
}
export class Opening {
  tv: Tv;
  private cuts: Cut[];
  private readonly words: ReturnType<typeof lines>;
  private readonly box = document.createElement('div');
  private readonly video = document.createElement('video');
  /** La cortinilla de Mamut Herd. */
  private readonly mark = document.createElement('video');
  private readonly el: Record<'black' | 'title' | 'place' | 'sub' | 'list' | 'card' | 'flag' | 'name' | 'car' | 'map' | 'route' | 'talk' | 'host' | 'text' | 'skip' | 'live' | 'event' | 'count' | 'crowd' | 'by' | 'names' | 'ad', HTMLElement>;
  private n = 0;
  private age = 0;
  private said: Line | null = null;
  private over = false;
  private lap = 0;
  /** Se vio completa. */
  whole = false;

  /** Con `pre` es la previa de un evento: da vueltas hasta que la sala dé la salida. */
  constructor(private r: Race, private readonly host: Host, private readonly pre: Pre | null = null, private readonly part: Chapter | null = null) {
    this.cuts = pre ? round(r, pre, 0) : part ? chapter(r, part) : r.track.world ? [...adBreak(), ...script(r)] : script(r);
    this.words = part ? { tierra: [hostOf(part.open[0]!)], cabina: [], mapa: part.open.slice(1).map(hostOf) } : lines(r);
    this.tv = shoot(r, this.cuts[0]!, 0);
    const b = this.box;
    b.id = 'opening';
    b.dataset.testid = 'derrape-apertura';
    b.innerHTML = '<div class="op-title" data-k="title" hidden><b data-k="place"></b><span data-k="sub"></span></div><ol data-k="list" hidden></ol><div class="op-card" data-k="card" hidden><i data-k="flag"></i><p><strong data-k="name"></strong><span data-k="car"></span></p></div><div class="op-map" data-k="map" hidden><canvas width="1000" height="1000"></canvas><ol data-k="route"></ol></div><div class="op-talk" data-k="talk" hidden><b data-k="host"></b><span data-k="text"></span></div><div class="op-by" data-k="by" hidden><span>Con el apoyo de</span><p data-k="names"></p></div><div class="op-live" data-k="live" hidden><i>En vivo</i><b data-k="event"></b><strong data-k="count"></strong><span data-k="crowd"></span></div><div class="op-ad" data-k="ad" hidden></div><div class="op-black" data-k="black"></div><span class="op-skip" data-k="skip"></span>';
    this.el = Object.fromEntries([...b.querySelectorAll<HTMLElement>('[data-k]')].map((e) => [e.dataset.k!, e])) as Opening['el'];
    const v = this.video;
    v.src = new URL('intro.mp4', location.href).href;
    v.playsInline = true; v.preload = 'auto'; v.muted = host.muted();
    // Si este navegador no puede con el video, se sigue con lo demás.
    v.onended = v.onerror = () => { if (this.now?.scene === 'logo') this.skip(); };
    b.insertBefore(v, this.el.black);
    const m = this.mark;
    m.className = 'op-mark'; m.playsInline = m.muted = true; m.preload = 'auto'; m.hidden = true;
    if (this.cuts[0]?.scene === 'marca') m.src = markVideo();
    m.onerror = () => { if (this.now?.scene === 'marca') this.skip(); };
    b.insertBefore(m, this.el.black);
    const w = r.track.world;
    this.team(r.racers.map((a, i) => ({ name: a.name, car: a.car.spec.id, land: a.land, me: !i && !host.nobody })));
    if (w) this.el.route.replaceChildren(...['Salida', ...w.hitos.map((h) => h.name)].map((name, i) => { const li = document.createElement('li'); li.textContent = name; li.style.setProperty('--i', String(i)); return li; }));
    if (pre) { b.classList.add('pre'); this.el.live.hidden = false; this.el.names.replaceChildren(...pre.event.sponsors.map((v) => { const n = document.createElement('b'); n.textContent = v; return n; })); }
    document.body.append(b);
    document.body.classList.add('opening');
    this.enter();
  }
  get now(): Cut | undefined { return this.cuts[this.n]; }

  private enter(): void {
    const c = this.now;
    if (!c) {
      if (!this.pre) { this.whole = true; return this.close(); }
      // Los que llegaron mientras tanto ya tienen su carpa en la vuelta que sigue.
      this.r = this.pre.gather() ?? this.r;
      this.cuts = round(this.r, this.pre, ++this.lap);
      this.n = 0;
      return this.enter();
    }
    const { el, r, video, mark } = this, was = this.cuts[this.n - 1]?.scene, fresh = was !== c.scene;
    this.age = 0;
    this.box.dataset.scene = c.scene;
    video.hidden = c.scene !== 'logo';
    if (c.scene === 'logo') void video.play().catch(() => { video.muted = true; return video.play(); }).catch(() => { if (this.now?.scene === 'logo') this.skip(); }); else video.pause();
    mark.hidden = c.scene !== 'marca';
    if (c.scene === 'marca') void mark.play().catch(() => { if (this.now?.scene === 'marca') this.skip(); }); else mark.pause();
    el.ad.hidden = c.scene !== 'pauta';
    if (c.scene === 'pauta') el.ad.innerHTML = adHtml(nextAd()); else el.ad.replaceChildren();
    el.title.hidden = c.scene !== 'tierra'; el.list.hidden = c.scene !== 'cabina'; el.card.hidden = c.scene !== 'equipos'; el.map.hidden = c.scene !== 'mapa'; el.by.hidden = c.scene !== 'apoyo';
    if (this.pre && c.scene === 'cabina') this.roll();
    if (c.scene === 'tierra') {
      const next = r.track.world!.hitos.find((h) => h.s > r.track.length * FLY[c.shot]![0]);
      el.place.textContent = r.track.map.name;
      el.sub.textContent = c.shot || !r.track.map.place ? `Camino a ${next?.name ?? 'la meta'}` : r.track.map.place;
    }
    if (c.scene === 'equipos') {
      const a = r.racers[teamAt(r, c.shot)]!;
      el.flag.innerHTML = flagSvg(countryById(a.land)); el.name.textContent = a.name; el.car.textContent = `${countryById(a.land).name} · ${carById(a.car.spec.id).name}`;
      const said = [CLIPS[`calma:${a.name}`] ? a.name : null, common(a.name), countryById(a.land).name].find((x) => x && take(0, `${x}.`));
      this.talk(said ? line(0, `${said}.`) : null, false);
    }
    // El corte: un parpadeo a negro entre escenas, y seco entre tomas de la misma.
    if (fresh) { el.black.classList.remove('in'); void el.black.offsetWidth; el.black.classList.add('in'); }
    if (fresh && (c.scene === 'logo' || c.scene === 'pauta' || c.scene === 'apoyo' || (this.pre && c.scene === 'tierra'))) this.talk(null);
    this.step(0);
  }
  /** El letrero de la previa: qué evento es, cuánto falta y cuánta gente hay. */
  private onAir(p: Pre): void {
    const put = (e: HTMLElement, v: string): void => { if (e.textContent !== v) e.textContent = v; }, n = p.crew().length, eyes = p.eyes();
    put(this.el.event, p.event.name);
    put(this.el.count, countOf(p.left()));
    put(this.el.crowd, `${n === 1 ? '1 equipo' : `${n} equipos`}${eyes ? ` · ${eyes === 1 ? '1 persona' : `${eyes} personas`} mirando` : ''}`);
  }
  /** La lista de la cabina, con los que hayan llegado hasta ahora. */
  private roll(): void {
    const crew = this.pre!.crew();
    this.team(crew.map((m) => ({ name: m.name, car: m.car, land: m.land, me: m.id === this.pre!.me })));
    this.el.list.hidden = !crew.length;
  }
  private team(all: { name: string; car: string; land: string; me: boolean }[]): void {
    this.el.list.replaceChildren(...all.map((a, i) => { const li = document.createElement('li'), f = document.createElement('i'), name = document.createElement('b'), car = document.createElement('span'); f.innerHTML = flagSvg(countryById(a.land)); name.textContent = a.name; car.textContent = carById(a.car).name; li.append(f, name, car); li.style.setProperty('--i', String(i)); if (a.me) li.className = 'me'; return li; }));
    this.el.list.classList.toggle('many', all.length > 10);
  }
  private talk(l: Line | null, show = true): void {
    if (l === this.said) return;
    this.said = l;
    this.host.say(l);
    const e = this.el;
    e.talk.hidden = !l || !show;
    if (l) { e.host.textContent = HOSTS[l.who]; e.text.textContent = l.text; e.talk.dataset.who = String(l.who); }
  }
  /** Quién habla ahora en la cabina: 0 o 1, o -1 si nadie. */
  get speaker(): number { return this.said ? this.said.who : -1; }

  step(dt: number): void {
    const c = this.now;
    if (!c || this.over) return;
    this.age += dt;
    // El video lleva su propio reloj; si se quedó pegado cargando, no se espera para siempre.
    if (c.scene === 'logo' ? this.age > c.seconds + 3 : this.age > c.seconds) return this.skip();
    this.tv = shoot(this.r, c, c.scene === 'logo' ? 0 : this.age);
    if (this.pre) this.onAir(this.pre);
    if (c.lines) this.talk(at(c.lines, this.age));
    // La tierra son varias tomas y una sola conversación: el tiempo se cuenta desde la primera.
    else if (c.scene === 'tierra') { if (!this.lap) this.talk(at(this.words.tierra, this.age + this.cuts.slice(0, this.n).reduce((t, v) => t + (v.scene === 'tierra' ? v.seconds : 0), 0))); }
    else if (c.scene === 'cabina') this.talk(at(this.words.cabina, this.age));
    else if (c.scene === 'mapa') { this.talk(at(this.words.mapa, this.age)); this.host.map(this.el.map.querySelector('canvas')!, smooth(0.5, 6, this.age)); }
    const keys = this.locked ? '' : this.host.keys();
    this.el.skip.hidden = !keys;
    if (this.el.skip.textContent !== keys) this.el.skip.textContent = keys;
  }
  /** La primera vez que se ve una etapa del rally no se puede saltar. */
  get locked(): boolean { return !!this.part?.locked; }
  /** Piden pasar: la escena o, con `all`, toda la presentación. Dice si se pudo. */
  ask(all: boolean): boolean { if (this.locked) return false; if (all) this.close(); else this.skip(); return true; }
  pause(on: boolean): void { const v = this.now?.scene === 'logo' ? this.video : this.now?.scene === 'marca' ? this.mark : null; if (v) { if (on) v.pause(); else void v.play().catch(() => {}); } this.box.classList.toggle('quieta', on); }
  mute(on: boolean): void { this.video.muted = on; }
  /** A la escena que sigue. Las tomas de una misma escena se saltan juntas. */
  skip(): void {
    const c = this.now;
    if (!c || this.over) return;
    const full = this.age >= c.seconds;
    do this.n++; while (!full && this.now?.scene === c.scene);
    this.enter();
  }
  /** Se acabó: de aquí a la largada. */
  close(): void {
    if (this.over) return;
    this.over = true;
    this.talk(null);
    this.video.pause(); this.video.removeAttribute('src'); this.video.load(); this.mark.removeAttribute('src'); this.mark.load();
    this.box.remove();
    document.body.classList.remove('opening');
    this.host.end();
  }
}

/**
 * La animación del logo al abrir el juego. Los navegadores no dejan sonar nada antes del primer toque: donde no dejan, primero
 * sale el logo quieto y se pide un toque, y mientras tanto el video se va bajando. Devuelve lo que hace cualquier botón:
 * empezar y, si ya está andando, saltar.
 */
export function splash(muted: boolean, done: () => void): () => void {
  const box = document.getElementById('splash')!, v = document.createElement('video'), gate = document.createElement('div');
  let state: 'pide' | 'anda' | 'fin' = 'anda', patience = 0;
  const end = (): void => { if (state === 'fin') return; state = 'fin'; clearTimeout(patience); v.pause(); box.classList.add('out'); setTimeout(() => { box.remove(); v.removeAttribute('src'); v.load(); }, 450); done(); };
  const run = (): void => {
    state = 'anda'; gate.className = 'gate'; v.muted = muted;
    // Con mala señal se espera un rato, con el logo a la vista; un toque lo salta.
    clearTimeout(patience); patience = window.setTimeout(() => { if (v.currentTime < 0.05) end(); }, 8000);
    // Un mando no cuenta como toque: ahí va sin sonido.
    v.play().catch((e: Error) => { if (state !== 'anda' || e.name !== 'NotAllowedError') throw e; v.muted = true; return v.play(); }).catch(end);
  };
  gate.className = 'gate';
  gate.innerHTML = `${dakartLogo()}<p>${matchMedia('(pointer: coarse)').matches ? 'Toca para empezar' : 'Aprieta cualquier tecla'}</p>`;
  v.playsInline = true; v.preload = 'auto'; v.muted = muted;
  v.src = new URL('intro.mp4', location.href).href;
  v.onended = v.onerror = () => { if (state === 'anda') end(); };
  v.onplaying = () => { gate.remove(); setTimeout(end, 9000); };
  box.append(v, gate);
  const press = (): void => { if (state === 'pide') run(); else end(); };
  box.addEventListener('click', press);
  patience = window.setTimeout(() => { if (v.currentTime < 0.05) end(); }, 8000);
  v.play().catch((e: Error) => { if (state !== 'anda') return; if (e.name !== 'NotAllowedError') return end(); clearTimeout(patience); state = 'pide'; gate.classList.add('ask'); });
  return press;
}
