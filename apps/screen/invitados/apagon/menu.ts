// APAGÓN: portada, partida nueva, ajustes, pausa y final.
import type { Difficulty, Mode, World } from './rules.ts';
import { ERAS, MATCH_MONTHS, PEOPLE, dateOf, growLesson, indexOf, makeWorld, monthOf, step, widen } from './rules.ts';
import type { Engine } from './engine.ts';
import { Intro, MARK_MAKES, O_LOT, markWorld, rest, theWindow } from './intro.ts';
import CITY from './ciudad.json';
import { CHAPTERS, learned } from './guide.ts';
import { markSvg } from './mark.ts';
import { Session, host, options, past, saveOptions } from './session.ts';
import type { Sound } from './sound.ts';
import { chosen, readRecap, recap } from './recap.ts';
import { entrance, invites, places, remember, room, whoami } from './lobby.ts';
import { CODE_SIZE, Link, cleanCode, lastRoom, localDoors, type Calls, type Door, type Lobby, type Where } from './net.ts';
import { OnlineSession } from './online.ts';
interface Hooks { play: (w: World) => void; begin: (s: Session) => void; leave: () => void }
const LEVELS: [Difficulty, string, string][] = [['aprendiz', 'Aprendiz', 'Las otras tres se equivocan seguido'], ['normal', 'Normal', 'Juegan bien, se equivocan a ratos y atacan si te descuidas'], ['dificil', 'Difícil', 'Casi no se equivocan y no perdonan'], ['brutal', 'Brutal', 'No se equivocan y producen 12 % más. Suerte']];
const HOME_VIEW = { x: -17, y: 14, z: 0, dist: 214, yaw: 0.03, pitch: 0.07, fov: 0.62 };
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export class Menu {
  private view: 'none' | 'home' | 'new' | 'set' | 'help' | 'pause' | 'end' | 'intro' | 'gate' | 'past' | 'learn' | 'wait' | 'friends' | 'room' = 'none'; private demo: World | null = null; private night: World | null = null; private film: Intro | null = null; private rolling = false; private t = 0; private resume: (() => void) | null = null; private ses: Session | null = null;
  private pick: { name: string; level: Difficulty; mode: Mode } = { name: 'Vela', level: 'normal', mode: 'partida' };
  /** La sala a la que se está conectado, y la partida que lleva. */
  private link: Link | null = null; private game: OnlineSession | null = null; private who = whoami(); private code = ''; private doors: Door[] | null = null; private asked = false; private where: Where = 'linea'; private trouble = ''; private copied = false;
  constructor(private readonly el: HTMLElement, private readonly eng: Engine, private readonly snd: Sound, private readonly go: Hooks) {
    el.addEventListener('click', (e) => { if (this.view === 'intro') { this.snd.wake(); return; } const b = (e.target as Element).closest<HTMLElement>('[data-m]'); if (b) { this.snd.wake(); this.snd.sfx('click'); this.act(b.dataset.m!, b.dataset.v ?? ''); } });
    el.addEventListener('keydown', (e) => { this.enter(e); });
    el.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.name === 'name') this.pick.name = t.value; if (t.name === 'who' || t.name === 'town') { this.who[t.name === 'who' ? 'name' : 'city'] = t.value; remember(this.who); } if (t.name === 'code') { const v = cleanCode(t.value); if (v !== t.value) t.value = v; this.code = v; } if (t.name === 'music' || t.name === 'sfx') { options[t.name] = Number(t.value) / 100; t.style.setProperty('--v', `${t.value}%`); this.snd.volumes(); saveOptions(); } });
  }
  /** Enter en el código entra a la sala. */
  private enter(e: KeyboardEvent): void { if (e.key === 'Enter' && (e.target as HTMLInputElement).name === 'code') { e.preventDefault(); this.act('join', ''); } else if (e.key === 'Escape' && (e.target as HTMLElement).tagName === 'INPUT') (e.target as HTMLElement).blur(); }
  skip(): void { this.view = 'none'; this.el.hidden = true; }
  /** Arma el escenario del nombre. */
  private scene(): void { this.demo ??= widen(structuredClone(CITY) as unknown as World); const e = this.eng; e.select = e.hover = -1; e.ghost = null; e.overlay(null); if (!e.staged) { this.night ??= markWorld(this.demo); e.stage(this.night, MARK_MAKES, theWindow, O_LOT); } e.mood = e.moodTo = 0.9; e.cold = e.coldTo = 0; }
  intro(direct = false): void { if (direct || options.calm) { this.home(); return; } this.go.leave(); this.scene(); this.film = new Intro(this.eng, this.snd); if (this.snd.awake) { this.roll(); return; }
    // El navegador no deja sonar hasta que alguien toque: por eso la puerta.
    this.show('gate', `<button data-m="enter"><span class="mark">${markSvg('#5a5955', 1)}</span><span>Entrar</span></button>`); }
  /** Si está corriendo la película de la entrada. */
  get playing(): boolean { return this.rolling && !!this.film; }
  /** Si la entrada está puesta, aunque todavía espere a que alguien toque. */
  get opening(): boolean { return !!this.film; }
  private roll(): void { this.show('intro', ''); this.rolling = true; this.eng.cine(true); this.snd.scene('entrada'); }
  private show(v: Menu['view'], html: string): void { this.view = v; this.el.hidden = false; this.el.className = v === 'home' ? 'front' : v === 'intro' ? 'bare' : v === 'gate' ? 'gate' : v === 'end' ? 'end' : v === 'pause' ? '' : 'set'; this.el.innerHTML = html; this.el.querySelector<HTMLElement>('nav button, .form button.on, [data-m=enter]')?.focus({ preventScroll: true }); }
  private back(): void { if (this.link && !this.ses) { this.lobby(); return; } if (this.ses) this.pause(this.ses, this.resume ?? (() => undefined)); else this.home(); }
  home(): void {
    this.go.leave(); this.part(); const s = Session.saved(), last = lastRoom();
    this.scene(); rest(this.eng); if (this.playing) this.eng.cine(false); this.film = null; this.rolling = false; this.eng.cam.jump(HOME_VIEW); this.eng.moving(); this.snd.scene('menu');
    this.show('home', `<div class="mark"><p class="sub">Siempre hay una ventana prendida.</p></div><nav>${last ? '<button data-m="return">Volver con tus amigos<small>La partida sigue</small></button>' : ''}${s ? `<button data-m="continue">Continuar<small>${esc(s.cities[0]!.name)}, ${ERAS[s.cities[0]!.era - 1]!.name}, ${dateOf(s)}</small></button>` : ''}<button data-m="new">Partida nueva</button><button data-m="friends">Con amigos</button><button data-m="learn">Aprender jugando</button><div class="less">${past().length ? '<button data-m="past">Tus ciudades</button>' : ''}<button data-m="help">Cómo se juega</button><button data-m="set">Ajustes</button>${host.on ? '<button data-m="raster">Volver a RASTER</button>' : ''}</div></nav>`);
  }
  // ---------- con amigos ----------
  /** Suelta la sala, si hay una. */
  private part(): void { this.ses = null; this.game = null; this.link?.leave(); this.link = null; }
  /** La entrada: nombre, código o abrir una sala. `code`: el del enlace que mandaron. */
  friends(code = this.code, trouble = ''): void {
    this.go.leave(); this.part(); this.code = cleanCode(code); this.trouble = trouble; this.scene(); rest(this.eng); if (this.playing) this.eng.cine(false); this.film = null; this.rolling = false; this.eng.cam.jump(HOME_VIEW); this.eng.moving(); this.snd.scene('menu'); this.door();
    if (!this.asked) void localDoors().then((d) => { this.asked = true; this.doors = d; this.where = places(d)[0] ?? 'linea'; if (this.view === 'friends') this.door(); });
  }
  private door(busy = false): void { const e = document.activeElement as HTMLInputElement | null, n = e && this.el.contains(e) ? e.name : ''; this.show('friends', entrance(this.who, this.code, this.doors, this.where, this.trouble, busy)); const f = this.el.querySelector<HTMLInputElement>(`input[name=${n || (this.who.name ? 'code' : 'who')}]`); if (f) { f.focus({ preventScroll: true }); f.setSelectionRange(f.value.length, f.value.length); } }
  private readonly calls: Calls = {
    sala: (now: Lobby, before) => {
      if (now.phase === 'espera') { this.game = null; if (this.ses) { if (this.view === 'end') this.exits(); } else this.lobby(); if (before && now.crew.length > before.crew.length) this.snd.sfx('open'); }
      else if (this.view === 'end') this.exits();
    },
    mundo: (m) => { if (this.game) { this.game.reset(m); return; } this.game = new OnlineSession(this.link!, m); this.ses = null; this.skip(); this.snd.sfx('era'); this.go.begin(this.game); },
    paso: (m) => { this.game?.step(m); }, hecho: (m) => { this.game?.done(m); }, dijo: (s) => { this.game?.onSay(s, false); },
    red: () => { if (this.view === 'room') this.lobby(); },
    fin: (why) => { this.link = null; if (this.view === 'end') { this.exits(); return; } this.friends(this.code, why); },
  };
  private join(ways: Where[], code: string, key?: string): void { this.trouble = ''; remember(this.who); this.link = new Link(ways, code, false, this.who, this.calls, key); if (this.view === 'friends') this.door(true); else this.show('wait', '<div class="mark"><p class="sub">Volviendo a la partida</p></div>'); }
  private lobby(): void {
    if (!this.link?.lobby) return; const a = document.activeElement as HTMLElement | null, was = this.view === 'room' && a && this.el.contains(a) ? `[data-m="${a.dataset.m ?? ''}"]${a.dataset.v ? `[data-v="${a.dataset.v}"]` : ''}` : '';
    this.show('room', room(this.link, LEVELS, this.doors, this.copied)); this.el.querySelector<HTMLElement>(was || '.acts .main:not([disabled])')?.focus({ preventScroll: true });
  }
  /** Los botones del final cuando se jugó con amigos. */
  private exits(): void {
    const nav = this.el.querySelector('nav'); if (!nav) return; const l = this.link?.lobby, name = esc(l ? this.link!.name(l.host) : '');
    nav.innerHTML = `${!l ? '<button data-m="friends">Con amigos<small>La sala se cerró</small></button>' : l.phase === 'espera' ? '<button data-m="lobby">Volver a la sala</button>' : l.phase === 'partida' ? '<button disabled>Volver a la sala<small>Los demás siguen jugando</small></button>' : this.link!.host ? '<button data-m="again">Otra con la misma sala</button>' : `<button disabled>Volver a la sala<small>Cuando ${name} abra otra</small></button>`}<button data-m="home">Portada</button>`;
  }

  /** Los capítulos del tutorial. Se puede entrar por cualquiera. */
  learn(): void {
    this.go.leave(); this.part(); this.scene(); rest(this.eng); this.eng.cam.jump(HOME_VIEW); this.snd.scene('menu'); const ok = learned(), first = CHAPTERS.findIndex((_, i) => !ok.includes(i + 1)) + 1;
    this.show('learn', `<div class="form learn"><h2 style="font-size:2.5rem;line-height:2.625rem;font-weight:800">Aprender jugando</h2><p>Una partida guiada de cinco capítulos. Entra por el que quieras: cada uno trae su ciudad lista, y tu partida guardada no se toca.</p><div class="caps">${CHAPTERS.map((c, i) => `<button class="${i + 1 === first ? 'on' : ''}" data-m="lesson" data-v="${i + 1}"><span class="n">${i + 1}</span><span><b>${c.name}</b><span class="k">${c.says}</span></span><span class="k">${ok.includes(i + 1) ? 'Hecho' : ''}</span></button>`).join('')}</div><div class="acts"><button class="btn" data-m="home">Volver</button></div></div>`);
    this.el.querySelector<HTMLElement>('.caps .on, .caps button')?.focus({ preventScroll: true });
  }
  /** Hace crecer la ciudad del capítulo de a poquitos, para que la pantalla no se congele, y entra. */
  lesson(n: number): void {
    this.go.leave(); this.ses = null; this.scene(); this.show('wait', `<div class="mark"><p class="sub">${n > 1 ? 'Pasan los meses en Vela' : 'Vela'}</p></div>`); const grow = growLesson(n, step), sub = this.el.querySelector('.sub')!;
    const some = (): void => { if (this.view !== 'wait') return; const end = performance.now() + 24; for (;;) { const r = grow.next(); if (r.done) { this.skip(); this.go.play(r.value); return; } if (performance.now() > end) { const d = dateOf(r.value); sub.textContent = d.charAt(0).toUpperCase() + d.slice(1); break; } } setTimeout(some, 0); }; setTimeout(some, 30);
  }
  found(): void { this.go.leave(); this.ses = null; this.scene(); rest(this.eng); this.eng.cam.jump(HOME_VIEW); this.snd.scene('menu'); this.fresh(); }
  /** Las partidas terminadas: con quién, hasta dónde y cómo acabó. */
  private old(): void {
    const l = past(), won = l.filter((q) => q.won).length, MODE = { partida: 'Diez años', rondas: 'Por rondas', infinito: 'Sin final' }, HOW: Record<string, string> = { hegemonia: 'moviendo el dinero de la región', acreedor: 'comprando deudas', liga: 'desde la Liga', vela: 'con la Gran Vela', indice: 'por índice', rondas: 'por puntos' };
    const end = (q: (typeof l)[number]): string => (q.how === 'caida' ? 'La ciudad dejó de creerte' : q.how === 'quiebra' ? 'Se la quedó la Liga' : `${q.won ? 'Ganaste' : `Ganó ${esc(q.by)}`} ${HOW[q.how] ?? ''}`);
    this.show('past', `<div class="form" style="max-width:56rem"><h2 style="font-size:2.5rem;line-height:2.625rem;font-weight:800">Tus ciudades</h2><p>${l.length === 1 ? 'Una partida' : `${l.length} partidas`}, ${won === 1 ? 'una ganada' : `${won || 'ninguna'} ${won ? 'ganadas' : 'ganada'}`}.</p><table class="past"><thead><tr><th>Ciudad</th><th>Partida</th><th>Cómo acabó</th><th>Gente</th><th>Duró</th><th>Puntos</th></tr></thead><tbody>${l.map((q) => `<tr class="${q.won ? 'me' : ''}"><td>${esc(q.city)}</td><td>${MODE[q.mode] ?? ''}, ${LEVELS.find((x) => x[0] === q.level)?.[1].toLowerCase() ?? ''}</td><td>${end(q)}</td><td>${(q.people * PEOPLE).toLocaleString('es-CO')}</td><td>${q.month} ${q.month === 1 ? 'mes' : 'meses'}</td><td>${q.score}</td></tr>`).join('')}</tbody></table><div class="acts"><button class="btn main" data-m="back">Volver</button></div></div>`);
  }
  private fresh(): void {
    const p = this.pick, was = Session.saved(); this.show('new', `<div class="form"><h2 style="font-size:2.5rem;line-height:2.625rem;font-weight:800">Partida nueva</h2><label><span class="k">Nombre de la ciudad</span><input type="text" name="name" maxlength="16" value="${esc(p.name)}" autocomplete="off" spellcheck="false"></label><div><span class="k">Las otras tres ciudades</span><div class="opts" style="margin-top:.375rem">${LEVELS.map(([id, n, t]) => `<button class="${p.level === id ? 'on' : ''}" data-m="level" data-v="${id}"><b>${n}</b><span class="k">${t}</span></button>`).join('')}</div></div><div><span class="k">Hasta cuándo</span><div class="opts" style="margin-top:.375rem;grid-template-columns:repeat(3,1fr)"><button class="${p.mode === 'partida' ? 'on' : ''}" data-m="mode" data-v="partida"><b>Diez años</b><span class="k">Unos 40 minutos a velocidad normal. Cinco formas de ganar</span></button><button class="${p.mode === 'rondas' ? 'on' : ''}" data-m="mode" data-v="rondas"><b>Por rondas</b><span class="k">Ocho metas en unos 25 minutos. Gana quien sume más puntos</span></button><button class="${p.mode === 'infinito' ? 'on' : ''}" data-m="mode" data-v="infinito"><b>Sin final</b><span class="k">Nadie gana. Sigue hasta que caiga tu ciudad</span></button></div></div><div class="acts"><button class="btn main" data-m="start">Fundar ${esc(p.name || 'la ciudad')}</button><button class="btn" data-m="back">Volver</button></div>${was ? `<p class="k">Se guarda una sola partida: esta reemplaza a ${esc(was.cities[0]!.name)}, ${dateOf(was)}.</p>` : ''}</div>`);
  }
  private settings(): void {
    const r = (n: 'music' | 'sfx', t: string): string => { const v = Math.round(options[n] * 100); return `<label><span>${t}</span><input type="range" name="${n}" min="0" max="100" value="${v}" style="--v:${v}%"></label>`; }, sw = (k: 'tips' | 'calm' | 'council' | 'crisp' | 'blur', t: string, s: string): string => `<div style="display:flex;justify-content:space-between;gap:1rem;align-items:center"><div><b>${t}</b><div class="k">${s}</div></div><div class="seg"><button class="${options[k] ? '' : 'on'}" data-m="opt" data-v="${k}:0">No</button><button class="${options[k] ? 'on' : ''}" data-m="opt" data-v="${k}:1">Sí</button></div></div>`;
    this.show('set', `<div class="form"><h2 style="font-size:2.5rem;line-height:2.625rem;font-weight:800">Ajustes</h2>${r('music', 'Música')}${r('sfx', 'Sonidos')}${sw('tips', 'Primeros pasos', 'Ayudas en el primer año')}${sw('council', 'Consejeros', 'Una sugerencia al mes, con su cifra')}${sw('calm', 'Menos movimiento', 'Sin humo, carros ni paneos')}${sw('crisp', 'Siempre nítida', 'Toda la resolución. En un PC lento se mueve a saltos')}${sw('blur', 'Desenfoque de fondo', 'Lo lejano sale suave, como en una foto')}<div class="acts"><button class="btn main" data-m="back">Listo</button><button class="btn" data-m="full">Pantalla completa</button></div></div>`);
  }
  private help(): void {
    const row = (a: string, b: string): string => `<div><span>${a}</span><span>${b}</span></div>`;
    this.show('help', `<div class="form help" style="max-width:56rem"><h2 style="font-size:2.5rem;line-height:2.625rem;font-weight:800">Cómo se juega</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:2rem"><div style="display:grid;gap:.75rem;align-content:start"><p>Tienes un caserío y diez años. Hay otras tres ciudades con el mismo plan que tú.</p><p>Todo está enchufado: la gente necesita techo, agua, comida y luz; los edificios necesitan gente, energía y material. Si algo falla, lo que depende de eso falla después.</p><p>Las plantas de energía se disparan. Una red a más de 90\u00a0% de carga, o sin mantenimiento, cae más fácil, y la que cae puede llevarse a otras. Guarda margen.</p><p>Pasa por cuatro etapas: Barrio, Industria, Concreto y Neón. Cada una abre edificios más grandes y problemas más caros.</p><p>Lo que te falte se compra afuera. Lo que te sobre se vende. Por eso mismo te pueden bloquear, y tú a ellas.</p><p>La confianza es tu vida: si pasa seis meses por debajo de 20, pierdes la ciudad.</p></div><div style="display:grid;gap:.75rem;align-content:start"><p>Cada tanto la ciudad te pide decidir, o una rival te escribe. Ninguna salida es gratis, y algunas vuelven meses después.</p><p>Por rondas hay ocho metas, una tras otra. Cada una da puntos a las cuatro y al cerrar escoges una ayuda para la que sigue.</p><div class="rows">${row('Mover el mapa', 'Arrastrar o W A S D')}${row('Girar', 'Clic derecho o Q E')}${row('Acercar', 'Rueda')}${row('Abrir edificios', '1 a 0')}${row('Seguir poniendo del mismo', 'Shift y clic')}${row('Mejorar lo escogido', 'U')}${row('Economía, Gente, Región, Diario', 'F G R N')}${row('Cambiar de capa', 'L')}${row('Abrir o cerrar avisos y noticias', 'V')}${row('Pausa', 'Espacio')}${row('Velocidad', 'Coma y punto')}${row('Esconder la interfaz', 'H')}</div></div></div><div class="acts"><button class="btn main" data-m="back">Volver</button></div></div>`);
  }
  pause(s: Session, resume: () => void): void { this.ses = s; this.resume = resume; this.show('pause', `<div class="mark" style="width:22rem">${markSvg()}<p class="sub">${esc(s.me.name)}, ${dateOf(s.world)}. ${s.live ? 'La partida sigue mientras miras esto' : s.world.lesson ? `Capítulo ${s.world.lesson} de ${CHAPTERS.length}` : 'Guardada'}.</p></div><nav><button data-m="resume">Seguir</button><button data-m="help">Cómo se juega</button><button data-m="set">Ajustes</button>${s.world.lesson ? '<button data-m="learn">Capítulos</button>' : ''}<button data-m="home">${s.live ? 'Salir de la partida<small>La máquina cuida tu ciudad. Tienes cinco minutos para volver</small>' : 'Salir a la portada'}</button></nav>`); }
  end(s: Session): void {
    if (this.view === 'end') return; s.save(); Session.remember(s.world); const w = s.world, o = w.over!, win = o.winner === 0, who = w.cities[o.winner]!, me = s.me;
    const how = { hegemonia: 'moviendo casi la mitad del dinero de la región', acreedor: 'comprando las deudas de las demás', liga: 'desde la silla de la Liga', vela: 'con la Gran Vela prendida un año entero', indice: 'con el índice más alto a los diez años', rondas: `con ${w.round?.points[o.winner] ?? 0} puntos en ocho rondas${(w.round?.points ?? []).filter((p) => p === w.round?.points[o.winner]).length > 1 ? '. Hubo empate y decidió el índice' : ''}`, caida: '', quiebra: '' }[o.how];
    const title = o.how === 'caida' ? `${me.name} se quedó sin nadie que le creyera` : o.how === 'quiebra' ? `La Liga se queda con ${me.name}` : win ? `Ganó ${me.name}` : `Ganó ${who.name}${who.by ? `, de ${who.by}` : ''}`;
    const score = (c: (typeof w.cities)[number]): number => (w.round ? w.round.points[c.id] ?? 0 : indexOf(w, c));
    const row = (a: string, b: string): string => `<div><span>${a}</span><span>${b}</span></div>`; this.snd.scene(win ? 'gana' : 'pierde');
    this.show('end', `<div class="mark"><h2>${esc(title)}</h2><p class="sub">${win ? `Lo lograste ${how}${o.how === 'indice' || o.how === 'rondas' ? '' : `, en ${monthOf(w)} meses`}.` : how ? `Lo hizo ${how}.` : o.how === 'caida' ? 'Seis meses con la confianza por el piso. Se fue hasta el que barría la plaza.' : 'Tres intervenciones. Ya no quedaba qué perdonar.'}</p><div class="sum"><div><div class="rows">${[...w.cities].sort((a, b) => score(b) - score(a) || indexOf(w, b) - indexOf(w, a)).map((c) => row(`${esc(c.name)}${c.by ? `, de ${esc(c.by)}` : ''}, ${(c.people * PEOPLE).toLocaleString('es-CO', { maximumFractionDigits: 0 })} habitantes`, `${score(c)} puntos`)).join('')}${row('Obras terminadas', String(me.tally.built))}${row('Meses con apagones', String(me.tally.blackouts))}</div>${chosen(w)}</div>${recap(w)}</div></div><nav>${win && monthOf(w) < MATCH_MONTHS + 1 ? '<button data-m="on">Seguir con esta ciudad<small>Sin final</small></button>' : ''}<button data-m="new">Otra partida</button><button data-m="home">Portada</button></nav>`); this.ses = s; readRecap(this.el, w); if (s.live) this.exits();
  }
  private act(m: string, v: string): void {
    const p = this.pick;
    switch (m) {
      case 'raster': window.parent.postMessage({ raster: 'salir' }, '*'); break;
      case 'enter': this.snd.wake(); this.roll(); break;
      case 'continue': { const w = Session.saved(); if (w) { this.skip(); this.go.play(w); } break; } case 'new': this.go.leave(); this.part(); this.fresh(); break; case 'level': p.level = v as Difficulty; this.fresh(); break; case 'mode': p.mode = v as Mode; this.fresh(); break;
      case 'start': this.skip(); this.ses = null; { const w = makeWorld({ seed: Math.floor(Math.random() * 1e6), name: p.name, difficulty: p.level, mode: p.mode }); step(w); this.go.play(w); } break;
      case 'friends': this.friends(); break; case 'where': this.where = v as Where; this.door(); break; case 'lobby': this.go.leave(); this.ses = null; this.scene(); rest(this.eng); this.eng.cam.jump(HOME_VIEW); this.eng.moving(); this.snd.scene('menu'); this.lobby(); break;
      case 'host': remember(this.who); this.trouble = ''; this.link = Link.open(this.where, this.who, this.calls); this.door(true); break;
      case 'join': if (this.code.length !== CODE_SIZE) { this.trouble = `El código tiene ${CODE_SIZE} letras.`; this.door(); } else if (!this.link) this.join([...places(this.doors)].reverse(), this.code); break;
      case 'return': { const q = lastRoom(); if (q) this.join([q.where], q.code, q.key); else this.home(); break; }
      case 'netmode': case 'netlevel': { const l = this.link?.lobby; if (l) this.link!.send({ t: 'reglas', mode: m === 'netmode' ? (v as Lobby['mode']) : l.mode, level: m === 'netlevel' ? (v as Difficulty) : l.level }); break; }
      case 'kick': this.link?.send({ t: 'saca', id: Number(v) }); break; case 'begin': this.link?.send({ t: 'empieza' }); break; case 'again': this.link?.send({ t: 'otra' }); this.act('lobby', ''); break;
      case 'copy': { const u = this.link ? invites(this.link, this.doors)[0] : ''; if (u) void navigator.clipboard?.writeText(u).then(() => { this.copied = true; this.lobby(); setTimeout(() => { this.copied = false; if (this.view === 'room') this.lobby(); }, 1600); }).catch(() => undefined); break; }
      case 'learn': this.learn(); break; case 'lesson': this.lesson(Number(v)); break; case 'set': this.settings(); break; case 'help': this.help(); break; case 'past': this.old(); break; case 'back': this.back(); break; case 'home': this.home(); break; case 'resume': this.skip(); this.resume?.(); break;
      case 'on': { const w = this.ses!.world; w.over = null; w.mode = 'infinito'; delete w.round; delete w.doneEvents.recordada; this.skip(); this.go.play(w); break; } case 'opt': { const [k, b] = v.split(':') as ['tips' | 'calm' | 'council' | 'crisp' | 'blur', string]; options[k] = b === '1'; saveOptions(); this.settings(); break; } case 'full': if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); break; default:
    }
  }
  key(e: KeyboardEvent): boolean { if (this.view === 'none') return false; if (this.view === 'intro') return true; if (this.view === 'gate') { if (e.key === 'Enter' || e.key === ' ') { this.act('enter', ''); e.preventDefault(); } return true; } if (e.key === 'Escape') { if (this.view === 'pause') this.act('resume', ''); else if (this.view !== 'home' && this.view !== 'end') this.back(); } const on = e.key === 'ArrowDown' || e.key === 'ArrowRight'; if (on || e.key === 'ArrowUp' || e.key === 'ArrowLeft') { const b = [...this.el.querySelectorAll<HTMLElement>('button:not(:disabled), input')], i = b.indexOf(document.activeElement as HTMLElement); b[(i + (on ? 1 : -1) + b.length) % b.length]?.focus(); e.preventDefault(); } return true; }
  frame(dt: number): void { if (this.film) { const a = this.snd.state; if (this.rolling && !this.eng.pending && !this.film.frame(dt + (a.song === 'entrada' && a.t > 0.1 ? Math.max(-dt * 0.5, Math.min(0.03, (a.t - this.film.t) * 0.08)) : 0))) this.home(); return; } if (this.view === 'none' || this.ses || options.calm) return; this.t += dt; const c = this.eng.cam; if (this.t > 4) { c.goal.yaw = 0.03 + 0.10 * Math.sin((this.t - 4) * 0.08); c.now.yaw += (c.goal.yaw - c.now.yaw) * Math.min(1, dt); } }
}
