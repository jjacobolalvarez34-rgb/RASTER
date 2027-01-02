// APAGÓN: arranque. Une la ciudad dibujada, las reglas, la interfaz y el sonido.
import './ui.css';
import { LENS } from './camera.ts';
import { MOST } from './region.ts';
import { Engine, lotX, lotZ } from './engine.ts';
import { Guide } from './guide.ts';
import { Menu } from './menu.ts';
import { Session, host, options } from './session.ts';
import { Sound } from './sound.ts';
import { makeThumbs } from './thumb.ts';
import { Ui } from './ui.ts';
import * as rules from './rules.ts';
import { makeWorld, step, think, type World } from './rules.ts';

const canvas = document.getElementById('city') as HTMLCanvasElement, root = document.getElementById('ui')!, home = document.getElementById('home')!;
const eng = new Engine(canvas), snd = new Sound(), q = new URLSearchParams(location.search);
let ses: Session | null = null, ui: Ui | null = null, guide: Guide | null = null;
void document.fonts.load('700 40px Archivo').then(() => { eng.letters(); });
// Manda el ajuste del juego («Menos movimiento»), no el de Windows: mucha gente apaga allá las animaciones para aligerar el equipo, y la ciudad quedaba congelada.
const quiet = (): void => { document.documentElement.classList.toggle('calm', options.calm); eng.crisp(options.crisp); if (eng.cam.soft !== options.blur) { eng.cam.soft = options.blur; eng.cam.clamp(); eng.moving(); } }; quiet(); addEventListener('click', () => { setTimeout(quiet, 0); });

/** Deja jugar a la máquina `months` meses: para la ciudad del fondo y para las pruebas. */
function grown(seed: number, months: number, difficulty: World['difficulty'] = 'aprendiz', every = 1): World { const w = makeWorld({ seed, difficulty }); for (let i = 0; i < months * 4; i++) { if (i % every === 0) think(w, w.cities[0]!, 0.9); step(w); w.pending = null; w.over = null; } return w; }

function play(w: World): void { begin(new Session(w)); }
/** Entra a una partida: la de siempre, o una con amigos que lleva la sala. */
function begin(now: Session): void {
  const w = now.world; guide?.close(); guide = null; ui?.close(); ses = now; root.hidden = false; home.hidden = true; eng.sync(w, w.cities[0]!);
  ui = new Ui(root, eng, ses, snd); const u = ui, s = ses;
  s.onStep = () => { guide?.tick(); eng.sync(w, w.cities[u.viewing]!); u.refresh(); hum(); };
  const hum = (): void => { snd.mood(s.me.confidence, s.me.rep.dark / Math.max(1, s.me.buildings.length), Math.max(0, Math.min(1, (330 - eng.cam.now.dist) / 260))); }; hum();
  u.onMenu = () => { s.hold('menu', true); s.save(); root.hidden = true; menu.pause(s, () => { s.hold('menu', false); root.hidden = false; }); };
  u.onEnd = () => { root.hidden = true; menu.end(s); }; u.onEra = (e) => { snd.scene(`era${e as 1}`); snd.sfx('era'); eng.cam.go({ dist: 330, pitch: 0.42 }); };
  snd.scene(`era${s.me.era as 1}`); eng.cam.speed = 1; eng.cam.free = false; eng.cam.most = w.lesson ? 620 : MOST * (innerWidth < innerHeight ? 1.5 : 1); eng.cam.goal.yaw = Math.PI / 4; eng.cam.go({ x: 0, y: 4, z: 0, dist: 120 + s.me.era * 40, pitch: 0.62, fov: LENS }); s.save(); u.refresh();
  if (w.lesson) guide = new Guide(w.lesson, u, s, eng, snd, { next: (n) => { menu.lesson(n); }, leave: () => { menu.learn(); }, fresh: () => { menu.found(); } });
}
const menu = new Menu(home, eng, snd, { play, begin, leave: () => { guide?.close(); guide = null; ui?.close(); ses = null; ui = null; root.hidden = true; } });

// ---------- ratón, dedos y teclado ----------
const held = new Map<number, { x: number; y: number; b: number }>(); let moved = 0, gap = 0; const keys = new Set<string>();
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); held.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (held.size === 1) moved = 0; gap = 0; snd.wake(); });
canvas.addEventListener('pointermove', (e) => {
  const p = held.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') ui?.hover(e.clientX, e.clientY); return; } const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (!ui) return;
  if (held.size === 2) { const [a, b] = [...held.values()]; if (!a || !b) return; const d = Math.hypot(a.x - b.x, a.y - b.y); if (gap) eng.cam.zoom(gap / d); gap = d; eng.cam.pan(dx / 2, dy / 2, innerHeight); ui.seenCam++; return; }
  if (moved < 6) return; ui.seenCam += 0.1; if (p.b === 2 || p.b === 1 || e.shiftKey) eng.cam.turn(-dx * 0.005, dy * 0.004); else eng.cam.pan(dx, dy, innerHeight);
});
const up = (e: PointerEvent): void => { const p = held.get(e.pointerId); held.delete(e.pointerId); if (p && moved < 6 && ui && e.type === 'pointerup') { if (p.b === 2) ui.back(); else if (p.b === 0) ui.tap(e.clientX, e.clientY, e.shiftKey || e.ctrlKey); } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => ui?.leave());
canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (!ui) return; ui.seenCam++; const f = Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0016), at = [e.clientX / innerWidth, e.clientY / innerHeight] as const, g = eng.cam.goal, h = g.dist > 620 ? -1 : eng.pick(...at), to = f >= 1 ? null : h >= 0 ? { x: lotX(h), z: lotZ(h) } : g.dist > 620 ? eng.ground(...at) : null; if (to) { const k = (1 - f) * (h >= 0 ? 0.7 : 1); g.x += (to.x - g.x) * k; g.z += (to.z - g.z) * k; } eng.cam.zoom(f); }, { passive: false });
addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT' && ((e.target as HTMLInputElement).type === 'text' || e.key.startsWith('Arrow'))) return; if (menu.key(e)) return; const k = e.key.toLowerCase(); if (!ui || !ses || e.ctrlKey || e.metaKey || e.altKey) return;
  if ('wasdqe'.includes(k) || k.startsWith('arrow')) { keys.add(k); e.preventDefault(); return; }
  if (e.repeat) return; if (k === ' ') { e.preventDefault(); ses.paused = !ses.paused; snd.sfx(ses.paused ? 'pause' : 'go'); ui.refresh(); } else if (k === 'escape') { if (!ui.back()) ui.onMenu(); } else if (k === '+' || k === '=') eng.cam.zoom(0.85); else if (k === '-') eng.cam.zoom(1.18); else if (k === '.' || k === ',') { const v = [1, 2, 4], i = v.indexOf(ses.live?.want ?? ses.speed) + (k === '.' ? 1 : -1); ses.speed = v[Math.max(0, Math.min(2, i))]!; if (!ses.live) ses.paused = false; ui.refresh(); } else ui.key(k);
});
addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); }); addEventListener('blur', () => { keys.clear(); held.clear(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) ses?.save(); snd.volumes(); }); addEventListener('pagehide', () => { ses?.save(); }); addEventListener('pointerdown', () => { snd.wake(); }, { once: true });

// RASTER avisa cuando abre su menú encima y cuando alguien apaga el sonido.
addEventListener('raster-pause', (e) => { ses?.hold('raster', (e as CustomEvent<{ paused: boolean }>).detail.paused); });
addEventListener('raster-sound', (e) => { host.muted = (e as CustomEvent<{ muted: boolean }>).detail.muted; snd.volumes(); });

let last = 0, map = 0, late = 0;
function loop(t: number): void {
  requestAnimationFrame(loop);
  // La entrada va pareja: si el equipo no llega a 60, se dibuja un refresco sí y uno no. Entre 60 y 20 por ratos se ven tirones; a 30 fijos, no.
  if (!menu.playing) late = 0; else if (late >= 5) { if (t - last < 27) return; } else if (!eng.pending && t - last > 24) late++;
  const dt = Math.min(0.25, (t - last) / 1000); last = t; if (document.hidden) return;
  eng.resize(innerWidth, innerHeight, devicePixelRatio); menu.frame(dt); if (!menu.opening) makeThumbs();
  if (ses && ui) {
    const c = eng.cam, sp = 560 * dt, on = (...k: string[]): boolean => k.some((x) => keys.has(x)); if (keys.size) { ui.seenCam += dt; c.pan((on('a', 'arrowleft') ? sp : 0) - (on('d', 'arrowright') ? sp : 0), (on('w', 'arrowup') ? sp : 0) - (on('s', 'arrowdown') ? sp : 0), innerHeight); if (on('q')) c.turn(-dt * 1.5); if (on('e')) c.turn(dt * 1.5); }
    eng.dodge(dt); ses.advance(dt); ui.tick(); if (!root.hidden) guide?.frame(t); if ((map += dt) > 0.4) { map = 0; if (eng.stats.mode === 'mueve') ui.refresh(); } else if (eng.stats.mode === 'mueve') ui.minimap();
  }
  eng.frame(t);
}
requestAnimationFrame(loop);
if (q.has('m')) { const w = grown(Number(q.get('s') ?? 5), Number(q.get('m')), (q.get('dif') ?? 'aprendiz') as World['difficulty']); w.pending = null; menu.skip(); play(w); }
else if (q.has('sala')) menu.friends(q.get('sala') ?? '');
else menu.intro(q.has('directo'));
Object.assign(window, { apagon: { eng, menu, rules, snd, options, grown, play, get ses() { return ses; }, get ui() { return ui; }, get guide() { return guide; } } });
