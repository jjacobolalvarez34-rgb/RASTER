import { describe, expect, it } from 'vitest';
import { act, makeWorld, monthOf, step, think, type Cmd, type World } from './index.ts';
import { Room, CARE } from './room.ts';
import { diff, patch, real, shown, viewFor, type Patch } from './view.ts';
import { edgeOf } from './frontier.ts';
import { atDesk } from './world.ts';
import { ANSWER, PICK, REST, VERSION, cleanCode, newCode, readCmd, type FromRoom, type Lobby, type ToRoom } from './wire.ts';

/** Una persona de mentira: arma su copia del mundo con lo que le llega, como el juego. */
class Guy {
  id = 0; w: World | null = null; lobby!: Lobby; why = ''; said: string[] = []; done: Extract<FromRoom, { t: 'hecho' }>[] = []; closed = false; bytes = 0; full = 0; n = 0; most = 0;
  peer = { send: (raw: string): void => { this.got(raw); }, close: (): void => { this.closed = true; } };
  constructor(private room: Room, private key: string, private city: string, create = false) { this.in(create); }
  in(create = false, v = VERSION): void { this.closed = false; this.why = ''; this.peer = { ...this.peer }; this.id = this.room.enter(this.peer, JSON.stringify({ t: 'hola', v, key: this.key.padEnd(10, '0'), name: this.key, city: this.city }), create) ?? 0; }
  private got(raw: string): void {
    const m = JSON.parse(raw) as FromRoom;
    if (m.t === 'mundo') { this.w = m.w; this.full = raw.length; } else if (m.t === 'paso') { this.w = patch(this.w, (m.d || undefined) as Patch | undefined) as World; this.bytes += raw.length; this.most = Math.max(this.most, raw.length); }
    else if (m.t === 'sala') this.lobby = m; else if (m.t === 'error') this.why = m.why; else if (m.t === 'dijo') this.said.push(m.s); else if (m.t === 'hecho') this.done.push(m);
  }
  say(m: ToRoom): void { this.room.message(this.id, JSON.stringify(m)); }
  do(c: Cmd): Extract<FromRoom, { t: 'hecho' }>['r'] { this.say({ t: 'orden', n: ++this.n, c }); return this.done.at(-1)!.r; }
  drop(bye = false): void { this.room.leave(this.id, this.peer, bye); }
}
const party = (n: number, mode: 'partida' | 'rondas' = 'partida'): { room: Room; all: Guy[]; run: (s: number) => void; at: () => number } => {
  let now = 1e6; let dice = 5; const room = new Room('BCDFG', () => now, () => { dice = (dice * 16807) % 2147483647; return dice / 2147483647; });
  const all = ['Ana', 'Beto', 'Caro', 'Dani'].slice(0, n).map((k, i) => new Guy(room, k, `Ciudad ${k}`, i === 0));
  all[0]!.say({ t: 'reglas', mode, level: 'normal' }); all[0]!.say({ t: 'empieza' });
  return { room, all, at: () => now, run: (s) => { for (let t = 0; t < s * 4; t++) { now += 250; room.tick(); } } };
};
const world = (room: Room): World => room.world!;

describe('APAGÓN en línea: la copia de cada persona', () => {
  it('los números van y vuelven', () => { for (let me = 0; me < 4; me++) for (let id = -1; id < 4; id++) expect(real(me, shown(me, id))).toBe(id); });
  it('los cambios reconstruyen la copia exacta', () => {
    const w = makeWorld({ seed: 4, people: [{ city: 'Uno', by: 'Ana' }, { city: 'Dos', by: 'Beto' }] }); let a = JSON.parse(JSON.stringify(viewFor(w, 1))) as World;
    for (let i = 0; i < 160; i++) { if (i % 4 === 0) for (const c of w.cities.slice(0, 2)) think(w, c, 0.9); step(w); const b = viewFor(w, 1), d = JSON.parse(JSON.stringify(diff(a, b) ?? 0)) as Patch; a = patch(a, d || undefined) as World; expect(a).toEqual(JSON.parse(JSON.stringify(b))); }
  }, 30000);
  it('cada quien es la primera ciudad, y el mapa sigue apuntando al mismo lado', () => {
    const w = makeWorld({ seed: 8, people: [{ city: 'Uno', by: 'Ana' }, { city: 'Dos', by: 'Beto' }, { city: 'Tres', by: 'Caro' }] }); step(w);
    for (const me of [0, 1, 2]) { const v = viewFor(w, me); expect(v.cities.map((c) => c.id)).toEqual([0, 1, 2, 3]); expect(v.cities[0]!.name).toBe(['Uno', 'Dos', 'Tres'][me]); expect(v.cities.map((c) => c.human)).toEqual([true, false, false, false]);
      for (const c of v.cities) for (const o of v.cities) if (c !== o) expect(edgeOf(c, o.id)).toBe(edgeOf(w.cities[real(me, c.id)]!, real(me, o.id))); }
  });
  it('lo secreto no viaja: ni la caja ajena, ni el azar, ni lo que espera respuesta en otra ciudad', () => {
    const w = makeWorld({ seed: 8, people: [{ city: 'Uno', by: 'Ana' }, { city: 'Dos', by: 'Beto' }] }); for (let i = 0; i < 12; i++) step(w);
    w.cities[1]!.money = 777123; w.cities[1]!.told.bid = 41; w.desks![1]!.pending = { event: 'huelga', data: {}, until: 99 };
    const raw = JSON.stringify(viewFor(w, 0)); expect(raw).not.toContain('777123'); expect(raw).not.toContain('huelga'); expect(raw).not.toContain('desks'); expect(raw).not.toContain(String(w.rng.s));
    expect(viewFor(w, 0).cities[1]!.told).toEqual({}); expect(viewFor(w, 1).pending?.event).toBe('huelga');
    w.seen.push({ by: 0, of: 1, until: 999 }); expect(viewFor(w, 0).cities[1]!.money).toBe(777123); expect(viewFor(w, 2).cities[2]!.money).toBe(0);
  });
  it('las noticias de una persona no le salen a otra', () => {
    const w = makeWorld({ seed: 8, people: [{ city: 'Uno', by: 'Ana' }, { city: 'Dos', by: 'Beto' }] }); for (const c of w.cities) { c.era = 4; c.influence = 300; c.money = 1e5; } step(w);
    expect(act(w, 0, { t: 'op', op: 'push', to: 1 }).ok).toBe(true); const body = (me: number): string => viewFor(w, me).news.at(-1)!.body;
    expect(body(1)).toContain('Pon barricadas'); expect(body(0)).toContain('antorchas'); expect(body(2)).toContain('antorchas');
  });
});

describe('APAGÓN en línea: las órdenes', () => {
  it('lo que no es una orden de verdad no pasa', () => {
    for (const x of [null, 4, 'build', {}, { t: 'build', id: 'castillo', lot: 3 }, { t: 'build', id: 'huerta', lot: 1e9 }, { t: 'build', id: 'huerta', lot: 2.5 }, { t: 'trade', res: '__proto__', v: 'auto' }, { t: 'loan', n: Infinity }, { t: 'loan', n: -50 }, { t: 'repay', n: -50 }, { t: 'tax', v: 'x' }, { t: 'order', v: ['homes'] }, { t: 'op', op: 'spy', to: 9 }, { t: 'op', op: 'siege', to: 1, res: 'oro' }, { t: 'crew', n: 5 }, { t: 'gift', to: -1 }, { t: 'money', n: 5 }]) expect(readCmd(x), JSON.stringify(x)).toBeNull();
    expect(readCmd({ t: 'build', id: 'huerta', lot: 3, money: 9 })).toEqual({ t: 'build', id: 'huerta', lot: 3 }); expect(readCmd({ t: 'op', op: 'siege', to: 1, res: 'food' })).toEqual({ t: 'op', op: 'siege', to: 1, res: 'food' });
  });
  it('los códigos se dictan y se limpian', () => { const c = newCode(() => 0.4); expect(cleanCode(` ${c.toLowerCase()}-`)).toBe(c); });
});

describe('APAGÓN en línea: la sala', () => {
  it('entran, no se repiten las ciudades, y solo quien manda empieza', () => {
    const room = new Room('BCDFG'), a = new Guy(room, 'Ana', 'Vela', true), b = new Guy(room, 'Beto', 'Vela'); expect(a.lobby.crew.map((m) => m.city)).toEqual(['Vela', 'Vela 2']);
    b.say({ t: 'empieza' }); expect(room.phase).toBe('espera'); expect(new Guy(room, 'Caro', 'Cénit').id).toBe(3); expect(a.lobby.crew[2]!.city).toBe('Cénit 2'); new Guy(room, 'Dani', 'D');
    expect(new Guy(room, 'Eva', 'E').why).toBe('llena'); a.say({ t: 'saca', id: 3 }); expect(new Guy(room, 'Caro', 'C').why).toBe('expulsado'); a.say({ t: 'empieza' }); expect(room.phase).toBe('partida'); expect(new Guy(room, 'Eva', 'E').why).toBe('empezada');
    expect(new Guy(new Room('BCDFG'), 'Ana', 'V').why).toBe('no-existe'); expect(b.w!.cities[0]!.name).toBe('Vela 2'); expect(b.w!.cities.map((c) => c.by ?? '')).toEqual(['Beto', 'Ana', 'Dani', '']);
  });
  it('construir se ve al momento, y a quien le falta plata se le dice', () => {
    const { all: [a, b], run, room } = party(2); const c = a!.w!.cities[0]!, lot = c.lots.findIndex((id, l) => !id && c.terrain[l] === 'plain' && Math.abs((l % 21) - 10) < 4 && Math.abs(Math.floor(l / 21) - 10) < 4);
    expect(a!.do({ t: 'build', id: 'huerta', lot }).ok).toBe(true); run(0.25); expect(a!.w!.cities[0]!.lots[lot]).toBeGreaterThan(0); expect(world(room).cities[0]!.lots[lot]).toBeGreaterThan(0);
    expect(a!.do({ t: 'build', id: 'huerta', lot }).ok).toBe(false); expect(b!.do({ t: 'tax', v: 30 }).ok).toBe(true); expect(world(room).cities[1]!.policy.tax).toBe(30); expect(world(room).cities[0]!.policy.tax).toBe(20);
  });
  it('la velocidad es la que pida quien va más lento, y las pausas se acaban', () => {
    const { all: [a, b], run, room } = party(2); const t0 = world(room).tick; a!.say({ t: 'ritmo', v: 4 }); run(20); expect(world(room).tick - t0).toBe(4); b!.say({ t: 'ritmo', v: 4 }); run(20); expect(world(room).tick - t0).toBe(20);
    a!.say({ t: 'pausa', on: true }); const t1 = world(room).tick; run(30); expect(world(room).tick).toBe(t1); b!.say({ t: 'pausa', on: false }); expect(a!.lobby.pause).not.toBeNull(); run(REST); expect(a!.lobby.pause).toBeNull(); expect(world(room).tick).toBeGreaterThan(t1);
    for (let i = 0; i < 2; i++) { a!.say({ t: 'pausa', on: true }); a!.say({ t: 'pausa', on: false }); } a!.say({ t: 'pausa', on: true }); expect(a!.lobby.pause).toBeNull(); expect(a!.lobby.crew[0]!.pauses).toBe(0);
  });
  it('si alguien se cae, la máquina cuida su ciudad y al volver sigue donde iba', () => {
    const { all: [a, b], run, room } = party(2); run(30); b!.drop(); run(CARE + 1); expect(world(room).cities[1]!.away).toBe(true); const built = world(room).cities[1]!.tally.built; run(400); expect(world(room).cities[1]!.tally.built).toBeGreaterThan(built); expect(a!.lobby.crew[1]!.on).toBe(false);
    b!.in(); expect(b!.id).toBe(2); expect(world(room).cities[1]!.away).toBeUndefined(); expect(b!.w).toEqual(JSON.parse(JSON.stringify(viewFor(world(room), 1)))); run(20); expect(b!.w!.tick).toBe(world(room).tick);
  });
  it('un suceso sin contestar se resuelve solo, y cada quien contesta el suyo', () => {
    const { all: [a, b], run, room } = party(2), w = world(room); w.desks![0]!.pending = { event: 'corrupcion', data: {}, until: 9 }; w.desks![1]!.pending = { event: 'sequia', data: {}, until: 9 }; run(5);
    expect(a!.w!.pending?.event).toBe('corrupcion'); expect(b!.w!.pending?.body).toContain('río'); a!.say({ t: 'responde', e: 'sequia', i: 0 }); expect(w.desks![0]!.pending).not.toBeNull();
    b!.say({ t: 'responde', e: 'sequia', i: 0 }); expect(b!.said).toHaveLength(1); expect(w.cities[1]!.mods.some((m) => m.id === 'sequia')).toBe(true); expect(w.cities[0]!.mods.some((m) => m.id === 'sequia')).toBe(false);
    run(ANSWER); expect(w.desks![0]!.pending?.event).not.toBe('corrupcion'); expect(w.desks![0]!.chose).toHaveLength(1);
  });
  it('un trato entre personas lo contesta la otra', () => {
    const { all: [a, b], run, room } = party(2), w = world(room); w.cities[1]!.influence = 50; const r = b!.do({ t: 'pact', kind: 'comercio', to: 1 }); expect(r).toMatchObject({ ok: true }); run(6);
    expect(a!.w!.pending).toMatchObject({ event: 'trato', by: 1 }); a!.say({ t: 'responde', e: 'trato', i: 0 }); run(1); expect(w.pacts).toHaveLength(1); expect(b!.w!.pacts[0]).toMatchObject({ kind: 'comercio', a: 1, b: 0 }); expect(b!.w!.news.at(-1)!.title).toBe('Ciudad Ana firmó');
  });
  it('por rondas, el tiempo espera a que escojan todos o se acabe el plazo', () => {
    const { all: [a, b], run, room } = party(2, 'rondas'); a!.say({ t: 'ritmo', v: 4 }); b!.say({ t: 'ritmo', v: 4 }); run(45); expect(a!.w!.recess).toBeTruthy(); const t = world(room).tick;
    a!.say({ t: 'ayuda', id: a!.w!.recess!.perks[0]! }); run(5); expect(a!.w!.recess).toBeNull(); expect(b!.w!.recess).toBeTruthy(); expect(world(room).tick).toBe(t); expect(a!.lobby.crew.map((m) => m.due)).toEqual([false, true]); expect(world(room).round!.n).toBe(1);
    run(PICK); expect(world(room).round!.n).toBe(2); expect(world(room).tick).toBeGreaterThan(t);
  });
  it('quien pierde la ciudad sale, y los demás siguen', () => {
    const { all: [a, b], run, room } = party(2); world(room).cities[0]!.bailouts = 3; run(25); expect(a!.w!.over).toMatchObject({ how: 'quiebra' }); expect(a!.lobby.crew[0]!.out).toBe(true); expect(b!.w!.over).toBeNull(); expect(room.phase).toBe('partida'); expect(b!.w!.news.some((n) => n.title === 'Ana perdió Ciudad Ana')).toBe(true);
  });
  it('guardada y vuelta a abrir, la partida sigue igual', () => {
    const { all: [, b], run, room, at } = party(2); run(60); const again = new Room('BCDFG', at, Math.random, JSON.parse(JSON.stringify(room.saved)) as never); const q = new Guy(again, 'Beto', 'x'); expect(q.id).toBe(2); expect(q.w!.tick).toBe(b!.w!.tick); expect(q.w!.cities[0]!.name).toBe('Ciudad Beto');
  });
  it('una partida entera por rondas entre cuatro: termina, las copias no se dañan y pesa poco', () => {
    const { all, run, room } = party(4, 'rondas'); for (const g of all) g.say({ t: 'ritmo', v: 4 }); let month = -1;
    for (let i = 0; i < 2000 && room.phase === 'partida'; i++) { const w = world(room); if (monthOf(w) !== month) { month = monthOf(w); for (const c of w.cities) think(w, c, 0.8); }
      for (const g of all) { if (g.w?.pending) g.say({ t: 'responde', e: g.w.pending.event, i: 0 }); if (g.w?.recess) g.say({ t: 'ayuda', id: g.w.recess.perks[0]! }); } run(1); }
    expect(room.phase).toBe('final'); for (const g of all) { expect(g.w!.over?.how).toBe('rondas'); expect(g.w!.cities[0]!.human).toBe(true); } const sure = all.map((g) => real(all.indexOf(g), g.w!.over!.winner)); expect(new Set(sure).size).toBe(1);
    const g = all[0]!; expect(g.full).toBeLessThan(1e5); expect(g.bytes).toBeLessThan(25e6); expect(g.most).toBeLessThan(3e5);
    all[0]!.say({ t: 'otra' }); expect(room.phase).toBe('espera');
  }, 60000);
  it('con una sola persona no cambia nada de lo de antes', () => { const w = makeWorld({ seed: 3 }); expect(w.desks).toBeUndefined(); expect(atDesk(w, w.cities[0]!, () => w.nextEvent)).toBe(5); });
});
