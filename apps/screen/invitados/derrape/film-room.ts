// DAKART: la sala de repetición (D-194). La carrera arriba y, abajo, la línea de tiempo con los momentos marcados, el trozo
// que se va a guardar y los botones. Sirve con teclado, control, mouse o dedo; pedir otros cortes, con el control no.

import type { Race, RaceEvent } from '../../../../packages/games/derrape/race.ts';
import type { Reel } from '../../../../packages/games/derrape/replay.ts';
import type { PadButton } from '../../input/pads.ts';
import type { Tv } from './broadcast.ts';
import { canFilm, SHAPES, shoot, type Shape } from './clip.ts';
import { around, lensName, LENSES, Take, trim, type Look, type Moment, type Moments, type Range } from './film.ts';
import { canSave, fileName, logoOf } from './photo.ts';
import { Sound } from './sound.ts';
import type { Stage } from './stage.ts';

type Act = 'play' | 'prev' | 'next' | 'lens' | 'who' | 'takes' | 'speed' | 'in' | 'out' | 'shape' | 'music' | 'save' | 'close';
interface Button { act: Act; key: string; codes: readonly string[]; pad?: PadButton; name: string; value?: () => string }
/** Lo que presta el juego. */
export interface Stand {
  stage: Stage;
  canvas: HTMLCanvasElement;
  sound: () => Sound | null;
  /** Cómo se llama en pantalla cada botón del control, y con qué se está jugando. */
  glyph: (b: PadButton) => string;
  device: () => 'mando' | 'dedos' | 'teclado';
  /** La carrera que hay que mostrar: cambia cada vez que se salta en el tiempo. */
  show: (r: Race) => void;
  /** Dibuja un cuadro de ese tamaño. */
  draw: (r: Race, tv: Tv | null, dt: number, w: number, h: number) => void;
  size: () => [number, number];
  /** Mientras se guarda, la calidad del video; al terminar, la de siempre. */
  rich: (on: boolean) => void;
  /** Los avisos que solo le sirven a quien maneja no suenan aquí. */
  mute: ReadonlySet<RaceEvent['type']>;
  /** Con qué suena esta tierra. */
  look: string;
  close: () => void;
}
const SPEEDS = [1, 0.5, 0.25, 2] as const;
const clock = (t: number): string => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`;
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export class FilmRoom {
  readonly el = document.createElement('section');
  /** Se está guardando un video: el juego no dibuja nada más. */
  busy = false;
  playing = true;
  range: Range;
  look: Look = { lens: 'auto', who: 0, take: 0 };
  readonly take: Take;
  private speed = 0;
  private shape: Shape = 'ancho';
  private music = true;
  /** El trozo se repite hasta que se pida otra cosa. */
  private loop = true;
  private stop = false;
  private note = '';
  private noteT = 0;
  private now: Moment | null;
  /** A dónde se quiere ir, con el dedo en la línea: se salta unas pocas veces por segundo, porque devolverse cuesta. */
  private goal: number | null = null;
  private wait = 0;
  private hold: { by: number; t: number } | null = null;
  private readonly seen = new Map<string, string>();
  private readonly acts: Button[];

  constructor(readonly reel: Reel, readonly moments: Moments, private readonly s: Stand) {
    this.now = moments.best;
    this.range = around(this.now, reel.seconds);
    this.look.who = this.now?.who ?? 0;
    this.take = new Take(reel, this.range.from, this.look, s.stage.heli);
    const names = reel.race.racers.map((a) => a.name);
    this.acts = [
      { act: 'prev', key: 'Q', codes: ['KeyQ'], pad: 'lb', name: 'Momento anterior' },
      { act: 'play', key: 'Espacio', codes: ['Space', 'KeyP'], pad: 'a', name: 'Reproducir' },
      { act: 'next', key: 'E', codes: ['KeyE'], pad: 'rb', name: 'Momento siguiente' },
      { act: 'speed', key: 'X', codes: ['KeyX'], pad: 'up', name: 'Velocidad', value: () => (this.rate === 1 ? 'Normal' : this.rate > 1 ? 'Doble' : this.rate === 0.5 ? 'Lenta' : 'Muy lenta') },
      { act: 'lens', key: 'C', codes: ['KeyC'], pad: 'x', name: 'Cámara', value: () => lensName(this.look.lens) },
      { act: 'who', key: 'V', codes: ['KeyV'], pad: 'y', name: 'Carro', value: () => (this.look.who === null ? 'Todos' : this.look.who ? names[this.look.who]! : 'El tuyo') },
      { act: 'takes', key: 'T', codes: ['KeyT'], name: 'Otros cortes' },
      { act: 'in', key: 'I', codes: ['KeyI'], pad: 'lt', name: 'Empieza aquí' },
      { act: 'out', key: 'O', codes: ['KeyO'], pad: 'rt', name: 'Termina aquí' },
      { act: 'shape', key: 'F', codes: ['KeyF'], pad: 'down', name: 'Forma', value: () => SHAPES[this.shape].name },
      { act: 'music', key: 'N', codes: ['KeyN'], pad: 'select', name: 'Música', value: () => (this.music ? 'Sí' : 'No') },
      { act: 'save', key: 'Enter', codes: ['Enter', 'NumpadEnter', 'KeyG'], pad: 'start', name: 'Guardar video' },
      { act: 'close', key: 'Esc', codes: ['Escape', 'Backspace', 'KeyB'], pad: 'b', name: 'Volver' },
    ];
    this.build();
    s.stage.reset();
    s.show(this.take.race);
  }
  private get rate(): number { return SPEEDS[this.speed]!; }
  private get saves(): boolean { return canFilm() && canSave(); }

  private build(): void {
    const r = this.reel, pc = (t: number): string => `${((t / r.seconds) * 100).toFixed(2)}%`, map = r.race.track.map;
    this.el.id = 'film';
    this.el.setAttribute('aria-label', 'Repetición');
    this.el.dataset.testid = 'derrape-repeticion';
    this.el.innerHTML = `<div class="crop"></div><header><b>Repetición</b><span>${esc(map.name)}</span></header>
      <div class="desk"><p class="say" role="status"><b></b><span></span><time></time></p>
      <div class="line" role="slider" aria-label="Momento de la carrera" aria-valuemin="0" aria-valuemax="${Math.round(r.seconds)}" aria-valuenow="0"><u></u>${this.moments.list.map((m, n) => `<button type="button" tabindex="-1" data-m="${n}" style="left:${pc(m.at)}" aria-label="${esc(m.name)}" title="${esc(m.name)}"></button>`).join('')}<i></i></div>
      <div class="keys">${this.acts.map((a) => `<button type="button" tabindex="-1" data-act="${a.act}"><kbd></kbd><span></span></button>`).join('')}</div></div>
      <div class="work" hidden role="status"><b>Guardando el video</b><div><i></i></div><span></span><button type="button" tabindex="-1" data-act="close">Cancelar</button></div>`;
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-act]')) b.addEventListener('click', () => this.act(b.dataset.act as Act));
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-m]')) { b.addEventListener('pointerdown', (e) => e.stopPropagation()); b.addEventListener('click', () => this.go(this.moments.list[Number(b.dataset.m)]!)); }
    const line = this.el.querySelector<HTMLElement>('.line')!;
    let drag: 'from' | 'to' | 'at' | null = null;
    const move = (e: PointerEvent): void => {
      const q = line.getBoundingClientRect(), at = Math.max(0, Math.min(1, (e.clientX - q.left) / q.width)) * r.seconds, near = (t: number): boolean => Math.abs((t / r.seconds) * q.width - (e.clientX - q.left)) < 11;
      drag ??= near(this.range.to) ? 'to' : near(this.range.from) ? 'from' : 'at';
      if (drag === 'at') { this.loop = false; this.goal = at; } else this.cut(drag, at);
    };
    line.addEventListener('pointerdown', (e) => { drag = null; line.setPointerCapture(e.pointerId); move(e); });
    line.addEventListener('pointermove', (e) => { if (drag) move(e); });
    for (const n of ['pointerup', 'pointercancel'] as const) line.addEventListener(n, () => { drag = null; });
    this.paint();
  }
  /** Pinta los botones: con el nombre de la tecla o del botón que se tenga en la mano. */
  paint(): void {
    const dev = this.s.device(), box = (act: Act): HTMLElement => this.el.querySelector(`.keys [data-act=${act}]`)!;
    this.el.dataset.shape = this.shape;
    this.el.dataset.by = dev;
    for (const a of this.acts) {
      const b = box(a.act), hint = dev === 'mando' ? (a.pad ? this.s.glyph(a.pad) : '') : dev === 'dedos' ? '' : a.key;
      b.querySelector('kbd')!.textContent = hint;
      b.querySelector('kbd')!.hidden = !hint;
      b.querySelector('span')!.innerHTML = a.act === 'play' ? (this.playing ? 'Pausar' : 'Reproducir') : `${a.name}${a.value ? `<em>${esc(a.value())}</em>` : ''}`;
      b.hidden = (a.act === 'save' || a.act === 'shape' || a.act === 'music' || a.act === 'in' || a.act === 'out') && !this.saves;
    }
    const u = this.el.querySelector<HTMLElement>('.line u')!, all = this.reel.seconds;
    u.style.left = `${(this.range.from / all) * 100}%`;
    u.style.width = `${((this.range.to - this.range.from) / all) * 100}%`;
    u.hidden = !this.saves;
    for (const m of this.el.querySelectorAll<HTMLElement>('[data-m]')) m.classList.toggle('on', this.moments.list[Number(m.dataset.m)] === this.now);
  }
  private put(sel: string, text: string): void { if (this.seen.get(sel) !== text) { this.seen.set(sel, text); this.el.querySelector(sel)!.textContent = text; } }
  private tell(text: string): void { this.note = text; this.noteT = 5; }

  key(code: string, repeat = false): boolean {
    if (this.busy) { if (code === 'Escape' && !repeat) this.stop = true; return true; }
    const by = code === 'ArrowLeft' ? -1 : code === 'ArrowRight' ? 1 : 0;
    if (by) { this.nudge(by); return true; }
    const a = this.acts.find((q) => q.codes.includes(code));
    if (!a) return false;
    if (!repeat) this.act(a.act);
    return true;
  }
  pad(b: PadButton, down: boolean): void {
    if (b === 'left' || b === 'right') { this.hold = down && !this.busy ? { by: b === 'left' ? -1 : 1, t: 0.35 } : null; if (this.hold) this.nudge(this.hold.by); return; }
    if (!down) return;
    if (this.busy) { if (b === 'b') this.stop = true; return; }
    const a = this.acts.find((q) => q.pad === b);
    if (a) this.act(a.act);
  }
  private nudge(by: number): void { this.loop = false; this.goal = Math.max(0, Math.min(this.reel.seconds - 0.1, (this.goal ?? this.take.seconds) + by * 2)); }
  act(a: Act): void {
    if (this.busy) { if (a === 'close') this.stop = true; return; }
    if (a === 'close') return this.s.close();
    this.s.sound()?.tick(a === 'save' ? 'entra' : 'mueve');
    if (a === 'save') { this.job = this.save(); return; }
    if (a === 'play') { if (!this.playing && this.take.end) this.seek(this.range.from); this.playing = !this.playing; }
    else if (a === 'prev' || a === 'next') { const m = this.moments.beside(this.now?.at ?? this.take.seconds, a === 'next' ? 1 : -1); if (m) this.go(m); else this.tell(a === 'next' ? 'No hay más momentos adelante' : 'No hay más momentos atrás'); }
    else if (a === 'speed') this.speed = (this.speed + 1) % SPEEDS.length;
    else if (a === 'music') this.music = !this.music;
    else if (a === 'shape') this.shape = this.shape === 'ancho' ? 'alto' : 'ancho';
    else if (a === 'in' || a === 'out') this.cut(a === 'in' ? 'from' : 'to', this.take.seconds);
    else {
      const l = this.look, n = this.reel.race.racers.length;
      if (a === 'lens') { l.lens = LENSES[(LENSES.indexOf(l.lens) + 1) % LENSES.length]!; if (l.lens === 'piloto') l.who = 0; }
      else if (a === 'takes') { l.take++; l.lens = 'auto'; }
      else { l.who = l.who === null ? 0 : l.who + 1 < n ? l.who + 1 : null; if (l.who && l.lens === 'piloto') l.lens = 'auto'; }
      this.take.aim(l);
    }
    this.paint();
  }
  private cut(side: 'from' | 'to', at: number): void { this.range = trim(this.range, side, at, this.reel.seconds); this.loop = true; this.paint(); }
  private go(m: Moment): void {
    this.now = m;
    this.look.who = m.who;
    if (m.who && this.look.lens === 'piloto') this.look.lens = 'auto';
    this.range = around(m, this.reel.seconds);
    this.loop = this.playing = true;
    this.goal = null;
    this.take.aim(this.look);
    this.seek(this.range.from);
    this.paint();
  }
  private seek(t: number): void {
    this.take.seek(t);
    this.s.stage.reset();
    this.s.show(this.take.race);
  }

  advance(dt: number): void {
    if (this.busy) return;
    const { sound, stage } = this.s, live = sound(), at = live ? live.ctx.currentTime + 0.01 : 0;
    this.wait -= dt;
    if (this.el.dataset.by !== this.s.device()) this.paint();
    if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.note = '';
    if (this.hold && (this.hold.t -= dt) <= 0) { this.hold.t = 0.14; this.nudge(this.hold.by); }
    if (this.goal !== null && this.wait <= 0) { this.seek(this.goal); this.goal = null; this.wait = 0.14; }
    else if (this.playing) {
      const was = this.take.seconds, events = this.take.step(dt * this.rate);
      if (live) place(live, this.take, stage);
      for (const e of events) { stage.on(e, this.take.race); if (!this.s.mute.has(e.type)) live?.on(e, this.take.race, at); }
      if (this.loop && was < this.range.to && this.take.seconds >= this.range.to) this.seek(this.range.from);
      else if (this.take.end) { this.playing = false; this.paint(); }
    }
    live?.update(this.playing ? this.take.race : null, at, this.playing);
    if (live && this.music && this.playing) live.play(live.ctx.currentTime + 0.18);
    const t = this.take.seconds, m = this.moments.list.filter((q) => q.at <= t + 1.2 && t < q.at + 3).at(-1), v = this.take.race.racers[this.take.who]!;
    this.put('.say b', this.note || (m?.name ?? v.name));
    this.put('.say span', this.note ? '' : `${lensName(this.take.tv ? (this.take.tv.cam as Look['lens']) : 'piloto')} · ${v.name} · ${Math.round(Math.abs(v.car.speed) * 3.6)} km/h`);
    this.put('.say time', `${clock(t)} de ${clock(this.reel.seconds)}${this.saves ? ` · trozo de ${Math.round((this.range.to - this.range.from) / this.rate)} s` : ''}`);
    this.el.querySelector<HTMLElement>('.line > i')!.style.left = `${((this.goal ?? t) / this.reel.seconds) * 100}%`;
  }
  render(dt: number): void {
    if (this.busy) return;
    this.s.draw(this.take.race, fit(this.take.tv, this.shape), this.playing ? dt * this.rate : 0, ...this.s.size());
  }

  /** Guarda el trozo. La sala queda quieta mientras tanto, y al final vuelve a donde estaba. */
  /** Hay que irse ya: empieza otra carrera. Si se guardaba un video, se corta. */
  async leave(): Promise<void> {
    this.stop = this.gone = true;
    await this.job;
    this.s.close();
  }
  private gone = false;
  private job: Promise<void> | null = null;
  private async save(): Promise<void> {
    if (!this.saves) return this.tell('Este equipo no puede guardar videos');
    const { stage, canvas, sound } = this.s, from = performance.now(), work = this.el.querySelector<HTMLElement>('.work')!, map = this.reel.race.track.map.id;
    this.busy = true; this.stop = this.gone;
    this.el.classList.add('working');
    work.hidden = false;
    sound()?.update(null, sound()!.ctx.currentTime, false);
    const tell = (v: number): boolean => {
      const spent = (performance.now() - from) / 1000, left = v > 0.08 ? (spent / v) * (1 - v) : 0;
      work.querySelector<HTMLElement>('i')!.style.width = `${(v * 100).toFixed(1)}%`;
      this.put('.work span', `${Math.round(v * 100)} %${left ? ` · falta${left < 1.5 ? '' : 'n'} ${left < 90 ? `${Math.max(1, Math.round(left))} s` : `${Math.round(left / 60)} min`}` : ''}`);
      return !this.stop;
    };
    tell(0);
    let said: string;
    try {
      const logo = await logoOf('claro');
      this.s.rich(true);
      stage.reset();
      const blob = await shoot({ reel: this.reel, range: this.range, look: { ...this.look }, speed: this.rate, shape: this.shape }, {
        heli: stage.heli, tell,
        sound: async (ctx, race) => {
          const s = new Sound(ctx), live = sound();
          if (live) s.share(live);
          s.tune(this.s.look, race.seed); s.music(this.music ? 0.34 : 0, 0);
          await s.load(race.racers.map((a) => a.car.spec.id), this.s.look, () => new Promise((ok) => setTimeout(ok, 0)));
          return (take, events, at) => { place(s, take, stage); for (const e of events) if (!this.s.mute.has(e.type)) s.on(e, take.race, at); s.update(take.race, at, true); if (this.music) s.play(at + 0.18); };
        },
        events: (take, events) => { for (const e of events) stage.on(e, take.race); },
        draw: (race, tv, dt, [w, h]) => { this.s.draw(race, fit(tv, this.shape), dt, w, h); return canvas; },
        stamp: (g, w, h) => { const wide = Math.min(w, h) * 0.24, tall = wide * (346 / 1144), pad = Math.min(w, h) * 0.045; g.shadowColor = '#000a'; g.shadowBlur = wide * 0.05; g.drawImage(logo, w - wide - pad, pad, wide, tall); g.shadowBlur = 0; },
      });
      if (blob) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = fileName().replace(/\.png$/, '.mp4');
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 120_000);
        this.last = blob;
        said = `Video guardado en Descargas (${(blob.size / 1e6).toFixed(1).replace('.', ',')} MB)`;
      } else said = 'No se guardó el video';
    } catch (e) { console.error(`[dakart] video de ${map}:`, e); said = 'No se pudo hacer el video en este equipo'; }
    this.s.rich(false);
    this.busy = false;
    this.el.classList.remove('working');
    work.hidden = true;
    if (this.gone) return;
    this.seek(this.range.from);
    this.tell(said);
    this.paint();
  }
  /** El último video, para las pruebas. */
  last: Blob | null = null;
}
/** En vertical cabe un tercio de lo ancho: se abre el lente para que el carro quepa. Se ve igual al mirar que en el video. */
const fit = (tv: Tv | null, shape: Shape): Tv | null => (tv && shape === 'alto' ? { ...tv, fov: Math.min(1.75, 2 * Math.atan(Math.tan(tv.fov / 2) * 1.65)) } : tv);
/** Desde dónde se oye: donde esté la cámara, o en el carro si es la del piloto. */
function place(s: Sound, take: Take, stage: Stage): void {
  const tv = take.tv, c = take.race.racers[0]!.car, h = stage.heli.p;
  s.look = null;
  if (tv) { const [e, q] = [tv.eye, tv.look], far = Math.hypot(q[0] - e[0], q[2] - e[2]) || 1; s.ear = { x: e[0], y: e[1], z: e[2], fx: (q[0] - e[0]) / far, fz: (q[2] - e[2]) / far }; } else s.ear = null;
  s.chopper = h; s.rain = stage.pouring;
  s.heli = tv ? Math.hypot(h[0] - tv.eye[0], h[1] - tv.eye[1], h[2] - tv.eye[2]) : Math.hypot(h[0] - c.x, h[1] - c.y, h[2] - c.z);
}
