// APAGÓN: portada, partida nueva, ajustes, pausa y final.
import type { Difficulty, Mode, World } from './rules.ts';
import { ERAS, MATCH_MONTHS, PEOPLE, dateOf, indexOf, makeWorld, monthOf, step } from './rules.ts';
import type { Engine } from './engine.ts';
import { Intro, MARK_MAKES, O_LOT, markWorld, rest, theWindow } from './intro.ts';
import CITY from './ciudad.json';
import { markSvg } from './mark.ts';
import { Session, options, saveOptions } from './session.ts';
import type { Sound } from './sound.ts';
import { readRecap, recap } from './recap.ts';
interface Hooks { play: (w: World) => void; leave: () => void }
const LEVELS: [Difficulty, string, string][] = [['aprendiz', 'Aprendiz', 'Las otras tres se equivocan seguido'], ['normal', 'Normal', 'Juegan bien y atacan si te descuidas'], ['dificil', 'Difícil', 'Producen 6 % más y no perdonan'], ['brutal', 'Brutal', 'Producen 15 % más. Suerte']];
const HOME_VIEW = { x: -17, y: 14, z: 0, dist: 214, yaw: 0.03, pitch: 0.07, fov: 0.62 };
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export class Menu {
  private view: 'none' | 'home' | 'new' | 'set' | 'help' | 'pause' | 'end' | 'intro' | 'gate' = 'none'; private demo: World | null = null; private night: World | null = null; private film: Intro | null = null; private rolling = false; private t = 0; private resume: (() => void) | null = null; private ses: Session | null = null;
  private pick: { name: string; level: Difficulty; mode: Mode } = { name: 'Vela', level: 'normal', mode: 'partida' };
  constructor(private readonly el: HTMLElement, private readonly eng: Engine, private readonly snd: Sound, private readonly go: Hooks) {
    el.addEventListener('click', (e) => { if (this.view === 'intro') { this.snd.wake(); this.home(); return; } const b = (e.target as Element).closest<HTMLElement>('[data-m]'); if (b) { this.snd.wake(); this.snd.sfx('click'); this.act(b.dataset.m!, b.dataset.v ?? ''); } });
    el.addEventListener('input', (e) => { const t = e.target as HTMLInputElement; if (t.name === 'name') this.pick.name = t.value; if (t.name === 'music' || t.name === 'sfx') { options[t.name] = Number(t.value) / 100; t.style.setProperty('--v', `${t.value}%`); this.snd.volumes(); saveOptions(); } });
  }
  skip(): void { this.view = 'none'; this.el.hidden = true; }
  /** Arma el escenario del nombre. */
  private scene(): void { this.demo ??= structuredClone(CITY) as unknown as World; const e = this.eng; e.select = e.hover = -1; e.ghost = null; e.overlay(null); if (!e.staged) { this.night ??= markWorld(this.demo); e.stage(this.night, MARK_MAKES, theWindow, O_LOT); } e.mood = e.moodTo = 0.9; e.cold = e.coldTo = 0; }
  intro(direct = false): void { if (direct || options.calm) { this.home(); return; } this.go.leave(); this.scene(); this.film = new Intro(this.eng, this.snd); if (this.snd.awake) { this.roll(); return; }
    // El navegador no deja sonar hasta que alguien toque: por eso la puerta.
    this.show('gate', `<button data-m="enter"><span class="mark">${markSvg('#5a5955', 1)}</span><span>Entrar</span></button>`); }
  private roll(): void { this.show('intro', ''); this.rolling = true; this.snd.scene('entrada'); }
  private show(v: Menu['view'], html: string): void { this.view = v; this.el.hidden = false; this.el.className = v === 'home' ? 'front' : v === 'intro' ? 'bare' : v === 'gate' ? 'gate' : v === 'end' ? 'end' : v === 'pause' ? '' : 'set'; this.el.innerHTML = html; this.el.querySelector<HTMLElement>('nav button, .form button.on, [data-m=enter]')?.focus({ preventScroll: true }); }
  private back(): void { if (this.ses) this.pause(this.ses, this.resume ?? (() => undefined)); else this.home(); }
  home(): void {
    this.go.leave(); this.ses = null; const s = Session.saved();
    this.scene(); rest(this.eng); this.film = null; this.rolling = false; this.eng.cam.jump(HOME_VIEW); this.eng.moving(); this.snd.scene('menu');
    this.show('home', `<div class="mark"><p class="sub">Siempre hay una ventana prendida.</p></div><nav>${s ? `<button data-m="continue">Continuar<small>${esc(s.cities[0]!.name)}, ${ERAS[s.cities[0]!.era - 1]!.name}, ${dateOf(s)}</small></button>` : ''}<button data-m="new">Partida nueva</button><button data-m="help">Cómo se juega</button><button data-m="set">Ajustes</button></nav>`);
  }
  private fresh(): void {
    const p = this.pick; this.show('new', `<div class="form"><h2 style="font-size:2.5rem;line-height:2.625rem;font-weight:800">Partida nueva</h2><label><span class="k">Nombre de la ciudad</span><input type="text" name="name" maxlength="16" value="${esc(p.name)}" autocomplete="off" spellcheck="false"></label><div><span class="k">Las otras tres ciudades</span><div class="opts" style="margin-top:.375rem">${LEVELS.map(([id, n, t]) => `<button class="${p.level === id ? 'on' : ''}" data-m="level" data-v="${id}"><b>${n}</b><span class="k">${t}</span></button>`).join('')}</div></div><div><span class="k">Hasta cuándo</span><div class="opts" style="margin-top:.375rem;grid-template-columns:1fr 1fr"><button class="${p.mode === 'partida' ? 'on' : ''}" data-m="mode" data-v="partida"><b>Diez años</b><span class="k">Unos 40 minutos a velocidad normal. Alguien gana</span></button><button class="${p.mode === 'infinito' ? 'on' : ''}" data-m="mode" data-v="infinito"><b>Sin final</b><span class="k">Nadie gana. Sigue hasta que caiga tu ciudad</span></button></div></div><div class="acts"><button class="btn main" data-m="start">Fundar ${esc(p.name || 'la ciudad')}</button><button class="btn" data-m="back">Volver</button></div></div>`);
  }
  private settings(): void {
    const r = (n: 'music' | 'sfx', t: string): string => { const v = Math.round(options[n] * 100); return `<label><span>${t}</span><input type="range" name="${n}" min="0" max="100" value="${v}" style="--v:${v}%"></label>`; }, sw = (k: 'tips' | 'calm', t: string, s: string): string => `<div style="display:flex;justify-content:space-between;gap:1rem;align-items:center"><div><b>${t}</b><div class="k">${s}</div></div><div class="seg"><button class="${options[k] ? '' : 'on'}" data-m="opt" data-v="${k}:0">No</button><button class="${options[k] ? 'on' : ''}" data-m="opt" data-v="${k}:1">Sí</button></div></div>`;
    this.show('set', `<div class="form"><h2 style="font-size:2.5rem;line-height:2.625rem;font-weight:800">Ajustes</h2>${r('music', 'Música')}${r('sfx', 'Sonidos')}${sw('tips', 'Primeros pasos', 'Ayudas en el primer año')}${sw('calm', 'Menos movimiento', 'Sin humo, carros ni paneos')}<div class="acts"><button class="btn main" data-m="back">Listo</button><button class="btn" data-m="full">Pantalla completa</button></div></div>`);
  }
  private help(): void {
    const row = (a: string, b: string): string => `<div><span>${a}</span><span>${b}</span></div>`;
    this.show('help', `<div class="form" style="max-width:52rem"><h2 style="font-size:2.5rem;line-height:2.625rem;font-weight:800">Cómo se juega</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:2rem"><div style="display:grid;gap:.75rem;align-content:start"><p>Tienes un caserío y diez años. Hay otras tres ciudades con el mismo plan que tú.</p><p>Todo está enchufado: la gente necesita techo, agua, comida y luz; los edificios necesitan gente, energía y material. Si algo falla, lo que depende de eso falla después.</p><p>Las plantas de energía se disparan. Una red a más de 90 % de carga, o sin mantenimiento, cae más fácil, y la que cae puede llevarse a otras. Guarda margen.</p><p>Pasa por cuatro etapas: Barrio, Industria, Concreto y Neón. Cada una abre edificios más grandes y problemas más caros.</p><p>Lo que te falte se compra afuera. Lo que te sobre se vende. Por eso mismo te pueden bloquear, y tú a ellas.</p><p>La confianza es tu vida: si pasa seis meses por debajo de 20, pierdes la ciudad.</p></div><div class="rows">${row('Mover el mapa', 'Arrastrar o W A S D')}${row('Girar', 'Clic derecho o Q E')}${row('Acercar', 'Rueda')}${row('Abrir edificios', '1 a 0')}${row('Seguir poniendo del mismo', 'Shift y clic')}${row('Mejorar lo escogido', 'U')}${row('Economía, Gente, Región, Diario', 'F G R N')}${row('Cambiar de capa', 'L')}${row('Pausa', 'Espacio')}${row('Velocidad', 'Coma y punto')}${row('Esconder la interfaz', 'H')}</div></div><div class="acts"><button class="btn main" data-m="back">Volver</button></div></div>`);
  }
  pause(s: Session, resume: () => void): void { this.ses = s; this.resume = resume; this.show('pause', `<div class="mark" style="width:22rem">${markSvg()}<p class="sub">${esc(s.me.name)}, ${dateOf(s.world)}. Guardada.</p></div><nav><button data-m="resume">Seguir</button><button data-m="help">Cómo se juega</button><button data-m="set">Ajustes</button><button data-m="home">Salir a la portada</button></nav>`); }
  end(s: Session): void {
    if (this.view === 'end') return; s.save(); const w = s.world, o = w.over!, win = o.winner === 0, who = w.cities[o.winner]!, me = s.me;
    const how = { hegemonia: 'moviendo casi la mitad del dinero de la región', acreedor: 'comprando las deudas de las demás', liga: 'desde la silla de la Liga', vela: 'con la Gran Vela prendida un año entero', indice: 'con el índice más alto a los diez años', caida: '', quiebra: '' }[o.how];
    const title = o.how === 'caida' ? `${me.name} se quedó sin nadie que le creyera` : o.how === 'quiebra' ? `La Liga se queda con ${me.name}` : win ? `Ganó ${me.name}` : `Ganó ${who.name}`;
    const row = (a: string, b: string): string => `<div><span>${a}</span><span>${b}</span></div>`; this.snd.scene(win ? 'gana' : 'pierde');
    this.show('end', `<div class="mark"><h2>${esc(title)}</h2><p class="sub">${win ? `Lo lograste ${how}${o.how === 'indice' ? '' : `, en ${monthOf(w)} meses`}.` : how ? `Lo hizo ${how}.` : o.how === 'caida' ? 'Seis meses con la confianza por el piso. Se fue hasta el que barría la plaza.' : 'Tres intervenciones. Ya no quedaba qué perdonar.'}</p><div class="sum"><div class="rows">${[...w.cities].sort((a, b) => indexOf(w, b) - indexOf(w, a)).map((c) => row(`${esc(c.name)}, ${(c.people * PEOPLE).toLocaleString('es-CO', { maximumFractionDigits: 0 })} habitantes`, `${indexOf(w, c)} puntos`)).join('')}${row('Obras terminadas', String(me.tally.built))}${row('Meses con apagones', String(me.tally.blackouts))}</div>${recap(w)}</div></div><nav>${win && monthOf(w) < MATCH_MONTHS + 1 ? '<button data-m="on">Seguir con esta ciudad<small>Sin final</small></button>' : ''}<button data-m="new">Otra partida</button><button data-m="home">Portada</button></nav>`); this.ses = s; readRecap(this.el, w);
  }
  private act(m: string, v: string): void {
    const p = this.pick;
    switch (m) {
      case 'enter': this.snd.wake(); this.roll(); break;
      case 'continue': { const w = Session.saved(); if (w) { this.skip(); this.go.play(w); } break; } case 'new': this.go.leave(); this.ses = null; this.fresh(); break; case 'level': p.level = v as Difficulty; this.fresh(); break; case 'mode': p.mode = v as Mode; this.fresh(); break;
      case 'start': this.skip(); this.ses = null; { const w = makeWorld({ seed: Math.floor(Math.random() * 1e6), name: p.name, difficulty: p.level, mode: p.mode }); step(w); this.go.play(w); } break;
      case 'set': this.settings(); break; case 'help': this.help(); break; case 'back': this.back(); break; case 'home': this.home(); break; case 'resume': this.skip(); this.resume?.(); break;
      case 'on': { const w = this.ses!.world; w.over = null; w.mode = 'infinito'; this.skip(); this.go.play(w); break; } case 'opt': { const [k, b] = v.split(':') as ['tips' | 'calm', string]; options[k] = b === '1'; saveOptions(); this.eng.reduced = options.calm; this.settings(); break; } case 'full': if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen(); break; default:
    }
  }
  key(e: KeyboardEvent): boolean { if (this.view === 'none') return false; if (this.view === 'intro') { this.home(); return true; } if (this.view === 'gate') { if (e.key === 'Enter' || e.key === ' ') { this.act('enter', ''); e.preventDefault(); } return true; } if (e.key === 'Escape') { if (this.view === 'pause') this.act('resume', ''); else if (this.view !== 'home' && this.view !== 'end') this.back(); } if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const b = [...this.el.querySelectorAll<HTMLElement>('nav button')], i = b.indexOf(document.activeElement as HTMLElement); b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length]?.focus(); e.preventDefault(); } return true; }
  frame(dt: number): void { if (this.film) { const a = this.snd.state; if (this.rolling && !this.eng.pending && !this.film.frame(dt + (a.song === 'entrada' && a.t > 0.1 ? Math.max(-dt * 0.5, Math.min(0.03, (a.t - this.film.t) * 0.08)) : 0))) this.home(); return; } if (this.view === 'none' || this.ses || options.calm) return; this.t += dt; const c = this.eng.cam; if (this.t > 4) { c.goal.yaw = 0.03 + 0.10 * Math.sin((this.t - 4) * 0.08); c.now.yaw += (c.goal.yaw - c.now.yaw) * Math.min(1, dt); } }
}
