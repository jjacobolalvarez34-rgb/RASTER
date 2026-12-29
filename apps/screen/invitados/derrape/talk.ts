// DAKART: quienes narran la transmisión. Miran la carrera y dicen lo que pasa; las frases están en script.ts y las voces en
// narrator.ts, así que lo escrito es siempre lo que se oye. Las reglas (docs/juegos/DAKART-VOCES.md):
// una noticia corta el comentario y la charla, y todo se vuelve a revisar justo antes de decirlo, para no hablar de lo que ya
// no es verdad. En una carrera no se repite nada.

import { carById } from '../../../../packages/games/derrape/cars.ts';
import { countryById } from '../../../../packages/games/derrape/flags.ts';
import { along, rank, running, type Race, type RaceEvent } from '../../../../packages/games/derrape/race.ts';
import { airtime } from '../../../../packages/games/derrape/rally.ts';
import { storm } from '../../../../packages/games/derrape/tale.ts';
import { rng } from '../../../../packages/games/derrape/util.ts';
import type { Aside, Cam } from './broadcast.ts';
import { CLIPS, take, type Clip } from './narrator.ts';
import { ABOUT, carName, common, HERS, LAND, LIVE, PLACE, PODIUM, WET } from './script.ts';

/** Los dos de la cabina y, en el rally, Doña Berta. */
export const HOSTS = ['Chucho Ibáñez', 'Marisol Duarte', 'Doña Berta'] as const;
export interface Line { who: 0 | 1 | 2; text: string; clips?: readonly Clip[]; /** De quién se habla, y si se grita. Se dice solo si hace rato no se nombra. */ tag?: string; loud?: boolean; /** Está contando los puestos: la tabla se muestra en grande. */ board?: boolean }
/** Una frase, con su grabación si la hay. */
export function line(who: 0 | 1 | 2, ...parts: readonly string[]): Line {
  const clips = parts.map((p) => take(who, p)).filter((c) => !!c);
  return { who, text: parts.join(' '), ...(clips.length === parts.length ? { clips } : {}) };
}

/** La frase con el nombre puesto: adelante o, si `after`, al final. */
function call(l: Line, after: boolean): Line {
  const name = l.loud ? `¡${l.tag}!` : `${l.tag}.`, clip = take(l.who, name), text = after ? `${l.text} ${name}` : `${name} ${l.text}`;
  return { who: l.who, text, ...(clip && l.clips ? { clips: after ? [...l.clips, clip] : [clip, ...l.clips] } : {}) };
}

/** Lo que hay que mostrar ya: a quién y por qué. */
export interface Hot { who: number; why: 'golpe' | 'fuera' | 'adelanta' | 'hito' }

/** Lo que se quiere decir. 0: noticia. 1: comentario. 2: charla. Nadie corta a nadie: se espera el turno. */
interface Turn {
  kind: 0 | 1 | 2;
  lines: Line[];
  until: number;
  /** ¿Sigue siendo verdad? Se pregunta justo antes de cada frase. */
  ok?: () => boolean;
  /** De quién se habla: se espera un momento a que la cámara lo muestre. */
  car?: number;
  /** Si no alcanza a verse, no se dice. */
  must?: boolean;
  /** La salida, la meta o alguien que queda fuera: lo único que interrumpe. */
  big?: boolean;
  since: number;
}
/** Cuántas veces se ha dicho cada frase desde que se abrió el juego: entre carreras, primero las menos oídas. */
const heard = new Map<string, number>();
/** Lo que pasa cada tanto y se puede volver a contar: a los cuántos segundos. */
const AGAIN = 100;
/** Cada cuántos segundos hace falta volver a decir el nombre de quien se viene hablando. */
const NAMED = 16;

export class Talk {
  private turn: Turn | null = null;
  private line: Line | null = null;
  private hold = 0;
  private spoken = 0;
  private quiet = 0;
  private breath = 2;
  /** Lo que se demora en contestar quien sigue: a veces casi encima, a veces lo piensa. */
  private beat = 0.1;
  private called: { name: string; at: number } = { name: '', at: -99 };
  private wait: Turn[] = [];
  private readonly met = new Set<number>();
  private readonly told = new Map<string, number>();
  /** Cuándo se dijo cada frase en esta carrera. */
  private readonly used = new Map<string, number>();
  private readonly dice: () => number;
  private clock = 0;
  /** El orden que ya se contó, el que parece haber cambiado y desde cuándo. */
  private order: number[] = [];
  private maybe: { key: string; since: number } = { key: '', since: 0 };
  /** Distancia de cada carro al de adelante hace un rato, para saber quién le recorta a quién. */
  private gaps: number[] = [];
  private gapT = -99;
  private still: number[] = [];
  /** Cómo estaba cada quien la última vez que se miró. */
  private past: { finish: boolean; out: boolean; passed: number; fix: boolean; air: number }[] = [];
  private away: { far: number; since: number } = { far: 1e9, since: 0 };
  private rain = false;
  private tags: { key: string; names: string[] } = { key: '', names: [] };
  private seeing = 0;
  private cam: Cam = 'helicoptero';
  private aside: Aside | undefined;
  private bye = false;
  /** Noticia para la cámara. Quien la lee la borra. */
  hot: Hot | null = null;
  /** Habla alguien del rally por el radio: la cabina espera, y lo que estuviera diciendo queda ahí. */
  hush = false;
  /** Hay grabación y se puede oír. */
  voiced = false;
  constructor(seed: number) { this.dice = rng(seed + 77); }
  get now(): Line | null { return this.hold > 0 ? this.line : null; }
  /** Lo que se va a contestar, para tenerlo listo. */
  get next(): Line | null { return this.turn?.lines[1] ?? null; }

  // ---- Cómo se llama cada quien ----
  /** Con voz: el nombre grabado, el nombre común que traiga el apodo, el país o, si dos coinciden, el carro. Sin voz, el apodo. */
  name(r: Race, n: number): string {
    const key = `${this.voiced}${r.racers.map((a) => a.name + a.land + a.car.spec.id).join()}`;
    if (this.tags.key !== key) {
      const names: string[] = [];
      for (const a of r.racers) {
        const own = CLIPS[`nombre:${a.name}`] ? a.name : null, land = countryById(a.land).name;
        const list = this.voiced ? [own, common(a.name), land, carName(carById(a.car.spec.id).name)] : [a.name === 'Tú' ? land : a.name];
        names.push(list.find((x): x is string => !!x && !names.includes(x)) ?? list.find((x) => !!x)!);
      }
      this.tags = { key, names };
    }
    return this.tags.names[n]!;
  }

  // ---- Qué frase ----
  /** Una frase que no se haya dicho en esta carrera; si `again`, sirve la que se dijo hace rato. */
  private one(list: readonly string[], again = false): string | null {
    const fresh = list.filter((t) => !this.used.has(t)), left = fresh.length ? fresh : again ? list.filter((t) => this.clock - this.used.get(t)! > AGAIN) : [];
    if (!left.length) return null;
    const least = Math.min(...left.map((t) => heard.get(t) ?? 0)), bag = left.filter((t) => (heard.get(t) ?? 0) === least), text = bag[Math.floor(this.dice() * bag.length)]!;
    this.used.set(text, this.clock);
    heard.set(text, (heard.get(text) ?? 0) + 1);
    return text;
  }
  /** Una conversación: lo que relata Chucho, lo que Marisol le contesta a eso y, si lo hay, el remate. `name` va delante, con `more` pegado. */
  private lines(key: string, o: { name?: string; loud?: boolean; more?: string | undefined; reply?: number; again?: boolean } = {}): Line[] {
    const list: readonly (readonly (string | undefined)[])[] = LIVE[key] ?? (CLIPS[key] ?? []).map((c) => [c[0]]), his = this.one(list.map((c) => c[0]!), o.again), out: Line[] = [];
    if (!his) return out;
    out.push({ ...line(0, ...(o.more ? [o.more] : []), his), ...(o.name ? { tag: o.name, loud: !!o.loud } : {}) });
    if (this.dice() >= (o.reply ?? 0.9)) return out;
    const [, answer, last] = list.find((c) => c[0] === his)!, hers = answer && this.one([answer], true);
    if (hers) { out.push(line(1, hers)); if (last) out.push(line(0, last)); }
    return out;
  }
  private add(kind: Turn['kind'], lines: Line[], keep: number, o: Pick<Turn, 'ok' | 'car' | 'must' | 'big'> = {}): boolean {
    if (!lines.length) return false;
    this.wait.push({ kind, lines, until: this.clock + keep, since: this.clock, ...o });
    return true;
  }
  private hers(key: string): Line[] { const t = this.one(HERS[key]!); return t ? [line(1, t)] : []; }
  /** Para no hablar de lo mismo a cada rato. */
  private due(key: string, gap: number): boolean {
    if (this.clock - (this.told.get(key) ?? -1e9) < gap) return false;
    this.told.set(key, this.clock);
    return true;
  }
  private readonly runs = (r: Race, n: number): boolean => { const a = r.racers[n]!; return !a.out && !a.finish; };
  /** Qué tanto lleva el de adelante, de 0 a 1. */
  private far(r: Race): number { return Math.max(...r.racers.map((a) => (a.finish ? r.finishS : a.out ? 0 : along(r, a)))) / Math.max(1, r.finishS); }

  // ---- Lo que pasa ----
  open(r: Race): void {
    this.order = byRank(r);
    this.past = r.racers.map((a, n) => ({ finish: a.finish > 0, out: !!a.out, passed: n ? a.passed : (r.trek?.next ?? 0), fix: a.fix > 0.3, air: 0 }));
    this.rain = this.wet(r) > 0.45;
    if (r.time < -5) this.add(1, this.lines('abre', { reply: 1 }), 9);
    else if (r.time < 0) this.add(1, this.lines('previa', { reply: r.time < -4 ? 1 : 0 }), 2);
    else if (running(r) || this.runs(r, 0)) this.add(1, this.lines(r.racers.length === 1 ? 'solo' : 'entra', { reply: 1 }), 9);
  }
  /** Entró un plano nuevo: se cuenta quién es, si no se ha dicho. */
  cut(r: Race, cam: Cam, who: number, aside?: Aside): void {
    this.cam = cam; this.seeing = who; this.aside = aside;
    // En la cabina se conversa. Lo de la carrera que no era urgente ya no viene al caso.
    if (cam === 'estudio') { if (r.time > 5) { this.wait = this.wait.filter((t) => !t.kind); if (!this.beside(r, aside)) this.chat(8); else if (this.turn && !this.turn.big) this.turn.lines.length = Math.min(1, this.turn.lines.length); } return; }
    if (!this.runs(r, who) || this.met.has(who) || r.time < 4 || (this.still[who] ?? 0) > 3) return;
    this.met.add(who);
    const lines = this.lines('quien', { name: this.name(r, who), reply: 0 }), car = ABOUT[r.racers[who]!.car.spec.id], hers = car && this.one([car]);
    if (hers) lines.push(line(1, hers));
    this.add(1, lines, 4, { ok: () => this.runs(r, who), car: who, must: true });
  }
  /** En la cabina se habla de lo que se está mostrando al lado. */
  private beside(r: Race, aside?: Aside): boolean {
    // Si ya quitaron el recuadro, no viene al caso.
    const ok = (): boolean => this.aside === aside;
    if (aside === 'tabla') { this.told.set('orden', this.clock); return this.places(r, 8, ok); }
    if (aside === 'carta') return this.add(2, this.hers('mapa'), 8, { ok });
    const land = LAND[r.track.map.id];
    return aside === 'foto' && !!land && this.add(2, this.lines(land, { reply: 1 }), 8, { ok });
  }
  /** Los tres primeros, mientras sigan corriendo y en ese orden. */
  private places(r: Race, keep: number, also = (): boolean => true): boolean {
    const by = byRank(r).slice(0, 3), t = this.one(CLIPS.orden!.map((c) => c[0]), true);
    return by.every((n) => this.runs(r, n)) && this.podium(r, by, keep, () => also() && byRank(r).slice(0, 3).join() === by.join(), t ? [t] : []);
  }
  private chat(keep: number): boolean { return this.add(2, this.lines('mesa', { reply: 1 }), keep); }
  on(e: RaceEvent, r: Race): void {
    if (e.type === 'cuenta') { if (!e.n) this.start(r); return; }
    // En el rally hay una conversación grabada aparte: la cabina se calla mientras dura.
    if (e.type === 'voz') { this.hold = 0; this.turn = null; this.quiet = -e.lines.reduce((t, l) => t + airtime(l), 0); return; }
    if (e.type === 'choque') {
      const n = e.who, a = r.racers[n];
      if (!a || !this.runs(r, n)) return;
      if (e.hard > 6.5 && a.down <= 0 && this.due(`choque${n}`, 10) && this.due('choque', 3.5)) {
        // La cámara va siempre; se comenta si no se acaba de hablar de otro golpe.
        this.hot = { who: n, why: 'golpe' };
        if (this.due('porrazo', 8)) this.add(0, this.lines('golpe', { name: this.name(r, n), loud: true, again: true }), 4.5, { car: n });
      } else if (e.hard > 3.5 && e.hard <= 6.5 && n === this.seeing && this.due('roza', 25)) this.add(0, this.lines('roza', { reply: 0.7 }), 1.2, { car: n, must: true });
      return;
    }
    if (e.type === 'quema') { if (e.who === this.seeing && this.runs(r, e.who) && this.due('lava', 40)) this.add(0, this.lines('lava', { reply: 1 }), 1.5, { car: e.who, must: true }); return; }
    if (e.type === 'vuelve') { if (this.runs(r, e.who) && this.due('vuelve', 20)) this.add(1, this.lines('vuelve', { name: this.name(r, e.who), loud: true }), 4, { ok: () => this.runs(r, e.who), car: e.who }); return; }
    // De aquí en adelante solo le pasa a quien juega en este equipo.
    if (!this.runs(r, 0)) return;
    const mine = { ok: () => this.runs(r, 0), car: 0, must: true }, name = this.name(r, 0);
    if (e.type === 'derrape') { if (e.meters > 45 && this.due('derrape', 25)) this.add(0, this.lines('derrape', { reply: 0.75 }), 1.5, mine); }
    else if (e.type === 'peligro' || e.type === 'roce') { if (this.due('peligro', 30)) this.add(0, this.lines('peligro', { reply: 0.7 }), 1.2, mine); }
    else if (e.type === 'pincha') this.add(0, this.lines('pincha', { name, loud: true, again: true }), 4, { ...mine, must: false });
    else if (e.type === 'moja') { if (this.due('agua', 40)) this.add(0, this.lines('agua', { reply: 0.8 }), 1.5, mine); }
    else if (e.type === 'gasolina') { if (this.due('gasolina', 40)) this.add(1, this.lines('gasolina', { name, reply: 1 }), 6, { ...mine, must: false }); }
  }
  /** La salida. Si se acaba de abrir la señal ya se dijo algo: esto lo corta. */
  private start(r: Race): void { this.wait = []; if (this.due('salen', 1e9)) this.add(0, this.lines(r.racers.length === 1 ? 'solo' : 'salen', { reply: 1 }), 3, { big: true }); }
  /** Lo que cambió en la carrera. Se mira el estado y no los avisos: así con amigos por internet se cuenta igual. */
  private look(r: Race): void {
    const time = (n: number): number => r.racers[n]!.finish;
    r.racers.forEach((a, n) => {
      const w = this.past[n] ??= { finish: false, out: false, passed: 0, fix: false, air: 0 }, name = this.name(r, n), ok = (): boolean => this.runs(r, n), car = { ok, car: n };
      if (a.out && !w.out) { this.hot = { who: n, why: 'fuera' }; this.forget(n); this.add(0, this.lines('fuera', { name, loud: true, again: true, reply: 0.9 }), 6, { big: true }); }
      if (a.finish && !w.finish) {
        const done = r.racers.map((_, i) => i).filter((i) => time(i) > 0).sort((x, y) => time(x) - time(y)), p = done.indexOf(n), solo = r.racers.length === 1;
        this.hot = { who: n, why: 'hito' }; this.forget(n);
        if (!p) this.add(0, this.lines(solo ? 'reloj' : 'gana', { name, loud: true, again: true, reply: 1 }), 9, { big: true });
        else {
          if (time(n) - time(done[p - 1]!) < 1.5) this.add(0, this.lines('juntos', { reply: 1 }), 4);
          else if (!r.racers.some((_, i) => i !== n && this.runs(r, i))) this.add(0, this.lines('cierra', { name, loud: true, reply: 1 }), 6);
          else this.add(0, this.lines('llega', { name, loud: true, reply: 0.8 }), 5);
          if (p === 2) this.podium(r, done, 14);
        }
      }
      if (ok()) {
        const passed = n ? a.passed : (r.trek?.next ?? 0), left = (r.track.world?.hitos.length ?? 0) - passed;
        if (passed > w.passed && r.track.world && left > 0) {
          const near = n === this.seeing || n === this.order[0];
          if (near && this.due('hito', 7)) { this.hot = { who: n, why: 'hito' }; this.add(left < 3 ? 0 : 1, this.lines(left === 1 ? 'hito0' : left === 2 ? 'hito1' : 'hito', { name, loud: true, again: true, reply: 0.7 }), 3, car); }
        }
        w.passed = Math.max(w.passed, passed);
        const fix = a.fix > 0.3;
        if (fix !== w.fix && (n === this.seeing || !n)) this.add(1, this.lines(fix ? 'taller' : 'nuevo', { name, loud: true }), 4, car);
        w.fix = fix;
        // Un salto se cuenta en el aire. Un carro volcado no está saltando.
        const c = a.car, v = Math.hypot(c.vx, c.vz);
        if (c.air > 0.75 && w.air <= 0.75 && v > 10 && n === this.seeing && this.due('salto', 14)) this.add(0, this.lines('salto', { name, loud: true, reply: 0.75 }), 1, { ...car, must: true });
        w.air = c.air;
      }
      w.finish = a.finish > 0; w.out = !!a.out;
    });
    const wet = this.wet(r);
    if (!this.rain && wet > 0.45) { this.rain = true; if (r.time > 3) this.add(1, this.lines({ lluvia: 'llueve', polvo: 'viento' }[this.sky(r)] ?? 'niebla', { reply: 1 }), 8); }
    else if (this.rain && wet < 0.25) { this.rain = false; this.add(1, this.lines('escampa', { reply: 1 }), 8); }
  }
  private readonly sky = (r: Race): string => r.tale?.sky.rain ?? 'lluvia';
  private readonly wet = (r: Race): number => (r.tale ? storm(r.tale, r.time) : 0);
  /** Ya no corre: lo que estaba por decirse de ese carro no va. */
  private forget(n: number): void { this.wait = this.wait.filter((t) => t.car !== n); }
  /** Los de adelante, por su nombre. */
  private podium(r: Race, by: readonly number[], keep: number, ok?: () => boolean, first: readonly string[] = []): boolean {
    return this.add(first.length ? 1 : 0, [{ ...line(0, ...first, ...by.slice(0, 3).flatMap((n, i) => [PODIUM[i]!, `${this.name(r, n)}.`])), board: true }], keep, ok ? { ok } : {});
  }
  /** Mira quién adelantó a quién. Un cambio cuenta cuando se sostiene un momento. */
  private watch(r: Race): void {
    const by = byRank(r), key = by.join();
    if (r.time < 6 || this.order.length !== by.length) { this.order = by; return; }
    if (key === this.order.join()) { this.maybe.key = ''; return; }
    if (this.maybe.key !== key) { this.maybe = { key, since: this.clock }; return; }
    if (this.clock - this.maybe.since < 1.3) return;
    const was = this.order, up = by.find((n, i) => i < was.indexOf(n) && this.runs(r, n) && this.runs(r, was[i]!)), past = up === undefined ? undefined : by[by.indexOf(up) + 1];
    this.order = by;
    if (up === undefined || past === undefined || !this.runs(r, past) || !this.due('pasa', 9)) return;
    const p = by.indexOf(up), ok = (): boolean => this.runs(r, up) && rank(r, up) === p + 1;
    this.hot = { who: up, why: 'adelanta' };
    if (!p) this.add(0, this.lines('lider', { name: this.name(r, up), loud: true, again: true }), 6, { ok, car: up });
    else {
      const place = this.dice() < 0.55 ? PLACE[p - 1] : undefined, lines = this.lines('pasa', { name: this.name(r, up), loud: true, more: place });
      // Si ya se gastaron las frases, queda el puesto.
      this.add(0, lines.length || !PLACE[p - 1] ? lines : [{ ...line(0, PLACE[p - 1]!), tag: this.name(r, up), loud: true }], 4, { ok, car: up });
    }
  }

  // ---- Lo que se comenta cuando no hay noticia ----
  /** Cómo va contra el de adelante, comparado con hace unos segundos. */
  private gap(r: Race, who: number): boolean {
    const by = byRank(r).filter((n) => this.runs(r, n)), p = by.indexOf(who);
    if (by.length < 2 || p < 0 || !this.due(`dif${who}`, 22)) return false;
    const far = (n: number): number => along(r, r.racers[n]!), name = this.name(r, who), first = p === 0 && rank(r, who) === 1, ahead = first ? who : by[p - 1], g = first ? far(who) - far(by[1]!) : ahead === undefined ? 1e9 : far(ahead) - far(who), was = this.gaps[who];
    const near = (): boolean => { if (!this.runs(r, who)) return false; const l = byRank(r).filter((n) => this.runs(r, n)); return l.indexOf(who) === p; }, close = g < 45;
    const key = first ? (close ? 'punta0' : 'punta1') : was !== undefined && was - g > 25 ? 'recorta' : was !== undefined && g - was > 25 ? 'escapa' : close ? 'pegado' : p === by.length - 1 && r.racers.length > 2 ? 'ultimo' : 'lejos';
    return this.add(1, this.lines(key, { name, loud: key === 'recorta' || key === 'pegado' }), 3, { ok: near, car: who, must: true });
  }
  private stopped(r: Race, who: number): boolean {
    const a = r.racers[who]!, home = r.camp[who], start = !!home && Math.hypot(a.car.x - home.x, a.car.z - home.z) < 60;
    if (a.fix > 0.3 || !this.due(`quieto${who}`, 25)) return false;
    return this.add(1, this.lines(start ? 'nosale' : 'quieto', { name: this.name(r, who) }), 3, { ok: () => this.runs(r, who) && (this.still[who] ?? 0) > 1, car: who, must: true });
  }
  /** Va para el otro lado: lleva rato alejándose del hito que le toca. */
  private lost(r: Race, who: number): boolean {
    const a = r.racers[who]!, h = r.track.world?.hitos[who ? a.passed : (r.trek?.next ?? 0)], far = h ? Math.hypot(h.x - a.car.x, h.z - a.car.z) : 0;
    if (!h || far < this.away.far) { this.away = { far: h ? far : 1e9, since: this.clock }; return false; }
    return far - this.away.far > 160 && this.clock - this.away.since > 9 && this.due(`perdido${who}`, 60);
  }
  /** Si hace rato nadie dice nada, se cuenta cómo va la carrera. */
  private fill(r: Race): void {
    const who = this.seeing, a = r.racers[who]!, runs = this.runs(r, who), far = this.far(r), racing = r.racers.some((_, n) => this.runs(r, n));
    if (r.time < 4) return;
    if (!racing) { if (!this.bye) { this.bye = true; this.add(1, this.lines('chao', { reply: 1 }), 12); } return; }
    const ok = (): boolean => this.runs(r, who), on = { ok, car: who, must: true };
    if (runs && (this.still[who] ?? 0) > 3 && this.stopped(r, who)) return;
    if (runs && a.health < 45 && this.due(`mal${who}`, 45) && this.add(1, this.lines('mal', { name: this.name(r, who) }), 3, on)) return;
    if (runs && this.lost(r, who) && this.add(1, this.lines('perdido', { name: this.name(r, who), reply: 1 }), 3, on)) return;
    if (far > 0.9 && !r.racers.some((q) => q.finish) && this.due('final', 1e9) && this.add(1, this.lines('final', { reply: 1 }), 6, { ok: () => !r.racers.some((q) => q.finish) })) return;
    if (far > 0.48 && far < 0.62 && this.due('mitad', 1e9) && this.add(1, this.lines('mitad', { reply: 1 }), 6)) return;
    const land = LAND[r.track.map.id], trek = !!r.track.world, sky = this.rain || WET.has(r.track.map.id) ? ({ lluvia: 'lluvia', polvo: 'viento' }[this.sky(r)] ?? 'niebla') : '';
    const bag: [number, () => boolean][] = [
      [5, () => runs && this.gap(r, who)],
      [runs && Math.hypot(a.car.vx, a.car.vz) > 38 ? 4 : 0, () => this.due('rapido', 30) && this.add(1, this.lines('rapido', { name: this.name(r, who), loud: true }), 2, on)],
      [r.racers.length > 2 && far < 0.7 && !r.racers.some((q) => q.finish) ? 2.5 : 0, () => {
        return this.due('orden', 110) && this.places(r, 3);
      }],
      [land ? 2.5 : 0, () => this.due('tierra', 22) && this.add(1, this.lines(land!), 5)],
      [sky ? 2.5 : 0, () => this.due('clima', 45) && this.add(1, this.lines(sky, { reply: 1 }), 5)],
      [this.cam === 'helicoptero' ? 2 : 0, () => this.due('heli', 40) && this.add(1, this.hers('heli'), 2, { ok: () => this.cam === 'helicoptero' })],
      [this.cam === 'abordo' ? 5 : 0, () => this.due('abordo', 30) && this.add(1, this.hers('abordo'), 1.5, { ok: () => this.cam === 'abordo' })],
      [2, () => this.due('dato', 22) && this.add(1, this.hers(trek ? (this.dice() < 0.4 ? 'mapa' : 'dato') : this.dice() < 0.4 ? 'curvas' : 'dato'), 5)],
      [1.6, () => this.due('charla', 40) && this.chat(4)],
    ];
    while (bag.length) {
      let q = this.dice() * bag.reduce((t, b) => t + b[0], 0), i = 0;
      while (i < bag.length - 1 && (q -= bag[i]![0]) > 0) i++;
      const [w, go] = bag.splice(i, 1)[0]!;
      if (w && go()) return;
    }
  }

  // ---- Quién habla ahora ----
  private speak(raw: Line): void {
    let l = raw;
    if (l.tag) {
      // El nombre no se repite en cada frase: si se viene hablando del mismo, sobra. Y a veces queda mejor al final.
      if (this.called.name !== l.tag || this.clock - this.called.at > NAMED) l = call(l, !!l.loud && this.dice() < 0.35);
      this.called = { name: raw.tag!, at: this.clock };
    }
    this.line = l; this.spoken = 0; this.quiet = 0;
    this.beat = this.dice() < 0.3 ? 0 : 0.05 + this.dice() * 0.25;
    // Lo que dura la grabación o, si solo sale escrito, lo que se demora en leerse con calma.
    this.hold = this.voiced && l.clips ? l.clips.reduce((s, c) => s + c[2] + 0.06, -0.03) : 1.2 + l.text.length * 0.056;
  }
  private take(): Turn | null {
    this.wait = this.wait.filter((t) => t.until > this.clock && (!t.ok || t.ok()));
    // Primero lo grande, después la noticia, y entre iguales, en orden.
    const can = this.wait.filter((t) => t.car === undefined || t.car === this.seeing && this.cam !== 'estudio' || (!t.must && this.clock - t.since > 1)), best = can.sort((a, b) => +!!b.big - +!!a.big || a.kind - b.kind || a.since - b.since)[0];
    if (!best || this.quiet < (best.big ? 0.05 : [0.45, 0.8, 0.8][best.kind]!)) return null;
    this.wait.splice(this.wait.indexOf(best), 1);
    return best;
  }
  /** `who`: a quién se está viendo. */
  step(r: Race, who: number, dt: number): void {
    this.clock += dt; this.seeing = who;
    r.racers.forEach((a, n) => { this.still[n] = Math.hypot(a.car.vx, a.car.vz) < 1.5 ? (this.still[n] ?? 0) + dt : 0; });
    this.look(r);
    this.watch(r);
    if (this.clock - this.gapT > 12) { this.gapT = this.clock; const by = byRank(r); by.forEach((n, i) => { if (i) this.gaps[n] = along(r, r.racers[by[i - 1]!]!) - along(r, r.racers[n]!); }); }
    if (this.hush) { if (this.hold > 0) { this.hold = 0; this.turn?.lines.shift(); } this.quiet = 0; return; }
    if (this.hold > 0) {
      this.hold -= dt; this.spoken += dt;
      // Quien empezó termina su frase. Solo se le habla encima por algo grande, y si ya se entendió por dónde iba.
      if (this.hold > 0 && !(!this.turn?.big && this.spoken > 1 && this.hold > 0.8 && this.wait.some((t) => t.big && t.until > this.clock))) return;
      this.hold = 0; this.quiet = 0;
      this.turn?.lines.shift();
    }
    this.quiet += dt;
    // La respuesta va siempre: así es una conversación. Solo la quita algo grande. El remate de Chucho, en cambio, le deja el turno a una noticia.
    if (this.turn?.lines.length) {
      if (this.wait.some((t) => t.big || (!t.kind && !this.turn!.lines[0]!.who && (t.car === undefined || t.car === who))) || (this.turn.ok && !this.turn.ok())) this.turn = null;
      else { if (this.quiet > this.beat) this.speak(this.turn.lines[0]!); return; }
    }
    this.turn = this.take();
    if (this.turn) { this.breath = 1.4 + this.dice() * 2; return this.speak(this.turn.lines[0]!); }
    if (!this.wait.length && this.quiet > this.breath) this.fill(r);
  }
}
/** Los carros, del primero al último. */
export const byRank = (r: Race): number[] => r.racers.map((_, n) => n).sort((a, b) => rank(r, a) - rank(r, b) || a - b);

/** Voces del equipo en español, solo las que funcionan sin internet. */
function voices(): SpeechSynthesisVoice[] {
  try { return speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith('es')); } catch { return []; }
}
export function speak(l: Line): void {
  const list = voices();
  if (!list.length) return;
  const u = new SpeechSynthesisUtterance(l.text), other = list.find((v) => v.name !== list[0]!.name);
  u.voice = l.who && other ? other : list[0]!;
  u.lang = u.voice.lang;
  u.rate = l.who ? 1.12 : 1.25;
  u.pitch = l.who ? (other ? 0.95 : 0.7) : 1.08;
  u.volume = 0.95;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
/** Detiene la voz del equipo, o la suelta donde iba. */
export function wait(on: boolean): void { try { if (on) speechSynthesis.pause(); else speechSynthesis.resume(); } catch { /* este navegador no tiene voz */ } }
export function hush(): void { try { speechSynthesis.cancel(); } catch { /* este navegador no tiene voz */ } }
