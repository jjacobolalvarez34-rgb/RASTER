// DERRAPE: carreras de rally con todo en contra. Aquí van los menús, el tablero, la entrada y el reloj;
// las reglas están en packages/games/derrape y el dibujo en stage.ts y renderer.ts.

import './derrape.css';
import { CARS, carById, FACTORY, tuned, type Step, type Tune } from '../../../../packages/games/derrape/cars.ts';
import { MAPS, mapById, type MapDef } from '../../../../packages/games/derrape/maps.ts';
import { brakeOrDrift, easeSteer, noInput, putCar, RED, rideHeight, type CarInput } from '../../../../packages/games/derrape/physics.ts';
import { autopilot, back, LEVELS, newRace, PARTS, tickRace, type Level, type Race, type RaceEvent } from '../../../../packages/games/derrape/race.ts';
import { carOpen, judge, newProgress, open, PASS, readProgress, STORY, type Verdict } from '../../../../packages/games/derrape/story.ts';
import { buildTrack, type Track } from '../../../../packages/games/derrape/track.ts';
import { buildTrek, REPAIR, TREK } from '../../../../packages/games/derrape/trek.ts';
import { clamp } from '../../../../packages/games/derrape/util.ts';
import { Pads, type PadButton } from '../../input/pads.ts';
import { PAINTS } from './car-models.ts';
import { readNotes, type Note } from './notes.ts';
import { Pace } from './pace.ts';
import { guess, PRESETS, Renderer, type Preset, type Quality } from './renderer.ts';
import { RouteMap } from './map.ts';
import { Sound } from './sound.ts';
import { GHOST, Stage, VIEWS, type Ghost } from './stage.ts';
import { heading, TrekMap } from './trek-map.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const store = {
  get: (k: string): string | null => { try { return localStorage.getItem(`derrape-${k}`); } catch { return null; } },
  set: (k: string, v: string): void => { try { localStorage.setItem(`derrape-${k}`, v); } catch { /* sin espacio o sin permiso */ } },
};
const canvas = $<HTMLCanvasElement>('view');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
if (!gl) { $('nogl').hidden = false; $('menu').hidden = true; throw new Error('Sin WebGL 2'); }

// ---- Ajustes guardados ----
interface Settings { preset: Preset | 'auto'; off: string[]; calm: boolean; fps: boolean; level: Level; car: string; paint: number; view: number; keyGears: Gears; padGears: Gears; padShift: 'botones' | 'gatillos'; tune: Tune }
type Gears = 'auto' | 'manual';
const settings: Settings = { preset: 'auto', off: [], calm: false, fps: false, level: 'normal', car: 'colibri', paint: 0, view: 0, keyGears: 'auto', padGears: 'manual', padShift: 'botones', tune: { ...FACTORY } };
try {
  const raw = JSON.parse(store.get('ajustes') ?? '{}') as Partial<Settings>;
  if (raw.preset && (raw.preset === 'auto' || raw.preset in PRESETS)) settings.preset = raw.preset;
  if (Array.isArray(raw.off)) settings.off = raw.off.filter((v) => typeof v === 'string');
  settings.calm = raw.calm === true; settings.fps = raw.fps === true;
  if (raw.level && raw.level in LEVELS) settings.level = raw.level;
  if (CARS.some((c) => c.id === raw.car)) settings.car = raw.car!;
  if (Number.isInteger(raw.paint) && raw.paint! >= 0 && raw.paint! < PAINTS.length) settings.paint = raw.paint!;
  if (Number.isInteger(raw.view) && raw.view! >= 0 && raw.view! < VIEWS.length) settings.view = raw.view!;
  if (raw.keyGears === 'manual') settings.keyGears = 'manual';
  if (raw.padGears === 'auto') settings.padGears = 'auto';
  if (raw.padShift === 'gatillos') settings.padShift = 'gatillos';
  for (const k of ['height', 'hard'] as const) if ([-1, 0, 1].includes(raw.tune?.[k] as number)) settings.tune[k] = raw.tune![k];
} catch { /* dañado: los de fábrica */ }
const save = (): void => store.set('ajustes', JSON.stringify(settings));
const progress = readProgress(store.get('historia')) ?? newProgress();

// ---- Dibujo y calidad ----
const renderer = new Renderer(gl), stage = new Stage(gl);
const pace = new Pace(), best = guess(gl);
let auto: Preset = best, drops = 0, lite = false;
try { lite = localStorage.getItem('raster-liviano') === 'si'; } catch { /* sin almacenamiento */ }
const TOGGLES: [key: keyof Quality, name: string, none: number | boolean][] = [
  ['shadow', 'Sombras del sol', 0], ['ao', 'Sombra de contacto', false], ['mirror', 'Reflejos del agua', false], ['caustics', 'Luz bajo el agua', false], ['shafts', 'Niebla con rayos', false], ['bloom', 'Resplandor', false], ['blur', 'Desenfoque de velocidad', false], ['smooth', 'Bordes suaves', false], ['detail', 'Relieve de materiales', false],
];
const preset = (): Preset => (settings.preset === 'auto' ? (lite && auto !== 'minima' ? 'baja' : auto) : settings.preset);
function applyQuality(): void {
  const q: Quality = { ...PRESETS[preset()] };
  for (const [k, , none] of TOGGLES) if (settings.off.includes(k)) (q as unknown as Record<string, number | boolean>)[k] = none;
  pace.reset();
  renderer.setQuality(q);
  stage.particles.amount = q.grains;
  stage.calm = settings.calm;
  $('fps').hidden = !settings.fps;
}
stage.view = VIEWS[settings.view]!;
applyQuality();

// ---- Sonido: arranca con la primera tecla (los navegadores no dejan antes) ----
let sound: Sound | null = null, audio: AudioContext | null = null, muted = false;
try { muted = localStorage.getItem('raster-sonido') === 'no'; } catch { /* sin almacenamiento */ }
function wake(): void {
  if (!audio) {
    try { audio = new AudioContext({ latencyHint: 'interactive' }); sound = new Sound(audio); sound.mute(muted); if (race) { sound.tune(race.track.map.id, race.seed); void engines(); } } catch { audio = null; }
  } else if (audio.state === 'suspended') void audio.resume();
}
function setMuted(on: boolean): void {
  muted = on;
  sound?.mute(on);
}

// ---- Estado ----
type Mode = 'menu' | 'race' | 'demo';
type Kind = 'historia' | 'libre' | 'contra' | 'travesia';
let mode: Mode = 'menu', kind: Kind = 'historia', race: Race | null = null, paused = false, over = 0, clock = 0, idle = 0;
let verdict: Verdict | null = null, notes: Note[] = [], seed = Math.floor(Math.random() * 1e6);
let ghost: Ghost | null = null, tape: Ghost | null = null, bestBefore = 0;
const pick = { chapter: open(progress), map: 0, rivals: 7, crew: 4 };
const mapOf = (id: string): MapDef => (id === TREK.id ? TREK : mapById(id));
const tracks = new Map<string, Track>();
function trackOf(id: string): Track {
  let t = tracks.get(id);
  if (!t) {
    if (tracks.size > 2) tracks.delete(tracks.keys().next().value!);
    tracks.set(id, (t = id === TREK.id ? buildTrek() : buildTrack(mapById(id))));
  }
  return t;
}

// ---- Entrada ----
type Act = 'left' | 'right' | 'gas' | 'brake' | 'nitro' | 'hand';
const KEYS: Record<string, Act> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyN: 'nitro',
  // Celular: RASTER manda sus botones como teclado numérico (raster.json).
  Numpad4: 'left', Numpad6: 'right', Numpad0: 'gas', Numpad2: 'brake', Numpad8: 'nitro',
};
const MENU: Record<string, 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'> = {
  ArrowUp: 'up', KeyW: 'up', Numpad8: 'up', ArrowDown: 'down', KeyS: 'down', Numpad2: 'down', ArrowLeft: 'left', KeyA: 'left', Numpad4: 'left', ArrowRight: 'right', KeyD: 'right', Numpad6: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Numpad0: 'ok', Escape: 'back', Backspace: 'back',
};
// El stick también llega como arriba y abajo: solo gira, ni acelera ni frena.
const PADS: Partial<Record<PadButton, Act>> = { left: 'left', right: 'right', a: 'gas', rt: 'gas', lt: 'brake', x: 'nitro', rb: 'nitro', b: 'hand', lb: 'hand' };
const PADMENU: Partial<Record<PadButton, 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'>> = { up: 'up', down: 'down', left: 'left', right: 'right', a: 'ok', b: 'back' };
const held = new Map<string, Act>();
const inRaster = window.parent !== window;
let steer = 0, device: 'teclado' | 'mando' | 'celular' = 'teclado';
/** Cambios a mano: depende de con qué se está jugando. Con el celular siempre son automáticos. */
const manual = (): boolean => (device === 'mando' ? settings.padGears : device === 'teclado' ? settings.keyGears : 'auto') === 'manual';
const byTriggers = (): boolean => settings.padGears === 'manual' && settings.padShift === 'gatillos';
function shiftGear(by: 1 | -1): void {
  if (race && mode === 'race' && !paused && race.time > 0 && manual()) race.racers[0]!.car.ask = by;
}

addEventListener('keydown', (e) => {
  if (KEYS[e.code] || MENU[e.code]) e.preventDefault();
  wake();
  device = e.code.startsWith('Numpad') ? 'celular' : 'teclado';
  if (e.repeat && !(mode === 'menu' && MENU[e.code] && MENU[e.code] !== 'ok')) return;
  idle = 0;
  if (e.code === 'KeyM') return setMuted(!muted);
  if (mode === 'demo') return showMenu('inicio');
  if (mode === 'menu') { const m = MENU[e.code]; if (m) press(m); return; }
  if (e.code === 'KeyP' || e.code === 'Escape') return togglePause();
  if (e.code === 'KeyC' || e.code === 'KeyV') return nextView();
  if (e.code === 'KeyR') return rescue();
  if (e.code === 'KeyT') return openSheet(!sheet);
  if (e.code === 'KeyE') return shiftGear(1);
  if (e.code === 'KeyQ') return shiftGear(-1);
  if (KEYS[e.code]) held.set(e.code, KEYS[e.code]!);
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
addEventListener('pointerdown', wake);
function onPad(pad: string, button: PadButton, pressed: boolean): void {
  const id = `${pad}:${button}`;
  idle = 0;
  if (!pressed) { held.delete(id); return; }
  device = 'mando';
  wake();
  if (mode === 'demo') return showMenu('inicio');
  if (mode === 'menu') { const m = PADMENU[button]; if (m) press(m); return; }
  if (button === 'start') return togglePause();
  if (button === 'y') return nextView();
  if (button === 'select') return rescue();
  if (settings.padGears === 'manual') {
    const up = byTriggers() ? 'rt' : 'rb', down = byTriggers() ? 'lt' : 'lb';
    if (button === up) return shiftGear(1);
    if (button === down) return shiftGear(-1);
    // Con los gatillos ocupados en los cambios, X frena y RB queda de nitro.
    if (byTriggers() && button === 'x') { held.set(id, 'brake'); return; }
  }
  if (PADS[button]) held.set(id, PADS[button]!);
}
addEventListener('raster-pad', (e) => { const d = (e as CustomEvent<{ button: PadButton; pressed: boolean }>).detail; onPad('r', d.button, d.pressed); });
if (!inRaster) new Pads({ onButton: (n, b, p) => onPad(String(n), b, p) });
function nextView(): void {
  settings.view = (settings.view + 1) % VIEWS.length;
  stage.view = VIEWS[settings.view]!;
  save();
}
function rescue(): void {
  if (race && !paused && race.time > 0 && race.racers[0]!.down <= 0 && !race.over) back(race, 0);
}
/** La carta grande de la Travesía. No pausa: mirarla cuesta. */
let sheet = false, cross = false;
function openSheet(on: boolean): void {
  sheet = on && !!race?.trek && mode === 'race';
  $('hud-sheet').hidden = !sheet;
}
/** Botones de la mano y, si el mando los trae, stick y gatillos con recorrido. */
function readInput(dt: number): CarInput {
  const inp = noInput(), on = new Set(held.values());
  stage.aim = 0;
  let want = (on.has('left') ? 1 : 0) - (on.has('right') ? 1 : 0), fine = false, up = false;
  inp.gas = on.has('gas') ? 1 : 0;
  inp.brake = on.has('brake') ? 1 : 0;
  for (const p of navigator.getGamepads?.() ?? []) {
    if (!p || p.mapping !== 'standard') continue;
    const x = p.axes[0] ?? 0, a = Math.max(0, (Math.abs(x) - 0.1) / 0.9);
    if (a > 0) { want = -Math.sign(x) * a ** 1.35; fine = true; }
    if (a > 0) device = 'mando';
    // Stick derecho: se mira hacia donde apunta. A los lados, a los lados; hacia abajo, atrás.
    const rx = p.axes[2] ?? 0, ry = p.axes[3] ?? 0, push = Math.hypot(rx, ry);
    if (push > 0.25) { stage.aim = Math.atan2(-rx, -ry) * clamp((push - 0.25) / 0.6, 0, 1); device = 'mando'; }
    // Se lee la cruceta directa: el stick también llega como arriba, y ese no abre la carta.
    if (p.buttons[12]?.pressed) up = true;
    if (byTriggers()) continue;
    inp.gas = Math.max(inp.gas, p.buttons[7]?.value ?? 0);
    const lt = p.buttons[6]?.value ?? 0;
    if (lt > 0.04) inp.brake = Math.max(on.has('brake') && lt < 0.5 ? lt : inp.brake, lt);
  }
  if (up && !cross) openSheet(!sheet);
  cross = up;
  inp.nitro = on.has('nitro');
  inp.hand = on.has('hand');
  // Con el celular, acelerar y frenar a la vez es el freno de mano.
  if (device === 'celular' && inp.gas && inp.brake) { inp.hand = true; inp.brake = 0; }
  steer = easeSteer(steer, want, fine, dt);
  inp.steer = steer;
  if (race) brakeOrDrift(race.racers[0]!.car, inp);
  return inp;
}

// ---- Pausa y avisos de RASTER ----
function setPaused(on: boolean): void {
  paused = on;
  held.clear();
  $('paused').hidden = !on || inRaster;
  if (on) sound?.update(null, audio!.currentTime, false);
}
function togglePause(): void {
  if (mode !== 'race' || !race) return;
  if (inRaster) window.parent.postMessage({ raster: 'pausa' }, '*');
  else setPaused(!paused);
}
addEventListener('raster-pause', (e) => setPaused((e as CustomEvent<{ paused: boolean }>).detail.paused));
addEventListener('raster-sound', (e) => setMuted((e as CustomEvent<{ muted: boolean }>).detail.muted));
addEventListener('raster-lite', (e) => { lite = (e as CustomEvent<{ on: boolean }>).detail.on; applyQuality(); });

// ---- Menús ----
interface Row { name: string; value?: () => string; turn?: (d: 1 | -1) => void; go?: () => void; off?: () => boolean }
interface Screen { title: string | (() => string); sub?: () => string; rows: () => Row[]; info?: () => string; back?: string; tight?: boolean }
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const wrap = (v: number, n: number): number => ((v % n) + n) % n;
const starsOf = (n: number): string => `<span class="stars" role="img" aria-label="${n} de 3 estrellas">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
const clockText = (t: number): string => `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(1).padStart(4, '0')}`;
/** Carros que se pueden usar: en historia, los ganados; en lo demás, todos. */
const garage = (k: Kind = kind): string[] => CARS.filter((c) => k !== 'historia' || carOpen(progress, c.id)).map((c) => c.id);
const carRow = (k?: Kind): Row => ({ name: 'Carro', value: () => carById(settings.car).name, turn: (d) => { const l = garage(k); settings.car = l[wrap(l.indexOf(settings.car) + d, l.length)]!; save(); } });
const levelRow = (): Row => ({ name: 'Dificultad', value: () => LEVELS[settings.level].name, turn: (d) => { const l = Object.keys(LEVELS) as Level[]; settings.level = l[wrap(l.indexOf(settings.level) + d, 3)]!; save(); } });
const tuneRow = (name: string, key: keyof Tune, names: readonly string[]): Row => ({ name, value: () => names[settings.tune[key] + 1]!, turn: (d) => { settings.tune[key] = (wrap(settings.tune[key] + 1 + d, 3) - 1) as Step; save(); } });
const backRow = (to: string): Row => ({ name: 'Volver', go: () => showMenu(to) });
const specs = (): string => {
  const c = carById(settings.car), bar = (n: string, v: number): string => `<span>${n}</span><i style="--v:${Math.round(clamp(v, 0.08, 1) * 100)}%"></i>`;
  return `<p>${esc(c.line)}</p><div class="specs">${bar('Fuerza', c.power / c.mass / 470)}${bar('Turbo', c.turbo.push / 0.42)}${bar('Agarre', (c.grip - 0.9) / 0.4)}${bar('Tierra', c.dirt)}${bar('Aguante', c.armor / 2.6)}${bar('Salto', c.travel / 0.46)}</div>`;
};
const SCREENS: Record<string, Screen> = {
  inicio: {
    title: 'DERRAPE',
    sub: () => 'Ocho kilómetros sin camino marcado, y una carta en blanco.',
    rows: () => [
      { name: 'Travesía', go: () => { kind = 'travesia'; showMenu('travesia'); } },
      { name: 'Carreras', go: () => showMenu('carreras') },
      { name: 'Garaje', go: () => showMenu('garaje') },
      { name: 'Suspensión', go: () => showMenu('suspension') },
      { name: 'Cambios', go: () => showMenu('cambios') },
      { name: 'Gráficos', go: () => showMenu('graficos') },
    ],
  },
  carreras: {
    title: 'Carreras', back: 'inicio', sub: () => 'Siete carros, nueve tierras, ningún reglamento.',
    rows: () => [
      { name: 'Historia', go: () => { kind = 'historia'; pick.chapter = open(progress); showMenu('historia'); } },
      { name: 'Carrera libre', go: () => { kind = 'libre'; showMenu('libre'); } },
      { name: 'Contrarreloj', go: () => { kind = 'contra'; showMenu('contra'); } },
      backRow('inicio'),
    ],
  },
  historia: {
    title: () => mapById(STORY[pick.chapter]!.map).name, back: 'carreras',
    sub: () => STORY[pick.chapter]!.before.join(' '),
    rows: () => [
      { name: 'Correr', go: () => void start('historia', STORY[pick.chapter]!.map) },
      { name: 'Capítulo', value: () => `${pick.chapter + 1} de ${STORY.length}`, turn: (d) => { pick.chapter = wrap(pick.chapter + d, open(progress) + 1); showMenu('historia', row); } },
      levelRow(), carRow('historia'), backRow('carreras'),
    ],
    info: () => { const c = STORY[pick.chapter]!, s = progress.stars[c.map]; return `<p>${starsOf(s ?? 0)}</p><p class="dim">Pasa: llega entre los ${PASS[settings.level]} primeros. Segunda estrella: gana. Tercera: ${esc(c.goal.text.toLowerCase())}.</p>`; },
  },
  libre: {
    title: 'Carrera libre', back: 'carreras', sub: () => mapById(MAPS[pick.map]!.id).place,
    rows: () => [
      { name: 'Correr', go: () => void start('libre', MAPS[pick.map]!.id) },
      { name: 'Mapa', value: () => MAPS[pick.map]!.name, turn: (d) => { pick.map = wrap(pick.map + d, MAPS.length); showMenu('libre', row); } },
      { name: 'Rivales', value: () => String(pick.rivals), turn: (d) => { pick.rivals = 1 + wrap(pick.rivals - 1 + d, 7); } },
      levelRow(), carRow('libre'), backRow('carreras'),
    ],
    info: specs,
  },
  contra: {
    title: 'Contrarreloj', back: 'carreras', sub: () => 'Tú contra tu mejor vuelta. El carro azul es tu fantasma.',
    rows: () => [
      { name: 'Correr', go: () => void start('contra', MAPS[pick.map]!.id) },
      { name: 'Mapa', value: () => MAPS[pick.map]!.name, turn: (d) => { pick.map = wrap(pick.map + d, MAPS.length); } },
      carRow('contra'), backRow('carreras'),
    ],
    info: () => { const t = progress.times[MAPS[pick.map]!.id]; return `<p>Mejor tiempo: <b>${t ? clockText(t) : 'sin marca'}</b></p>`; },
  },
  travesia: {
    title: 'Travesía', back: 'inicio', sub: () => 'Del mar al páramo sin camino marcado. La carta está en blanco: la dibujas al andar.',
    rows: () => [
      { name: 'Salir', go: () => void start('travesia', TREK.id) },
      { name: 'Rivales', value: () => (pick.crew ? String(pick.crew) : 'solo'), turn: (d) => { pick.crew = wrap(pick.crew + d, 8); } },
      levelRow(), carRow('travesia'), backRow('inicio'),
    ],
    info: () => '<p>Cinco hitos. Busca la torre roja y blanca, o su humo.</p><p>Si paras 10 segundos junto a un hito que ya marcaste, te reparan todo y te llenan el tanque.</p><p class="dim">La brújula da rumbo y distancia. <b>T</b> o la cruceta arriba abre la carta. <b>R</b> o Select te devuelve a piso firme.</p>',
  },
  garaje: {
    title: () => carById(settings.car).name, back: 'inicio',
    sub: () => { const c = carById(settings.car), m = c.after && !carOpen(progress, c.id) ? mapById(c.after).name : ''; return m ? `En historia se gana al pasar ${m}. En carrera libre ya lo puedes usar.` : 'Listo para salir.'; },
    rows: () => [
      { name: 'Carro', value: () => carById(settings.car).name, turn: (d) => { const i = CARS.findIndex((c) => c.id === settings.car); settings.car = CARS[wrap(i + d, CARS.length)]!.id; save(); showMenu('garaje', row); } },
      { name: 'Color', value: () => `${settings.paint + 1} de ${PAINTS.length}`, turn: (d) => { settings.paint = wrap(settings.paint + d, PAINTS.length); save(); } },
      backRow('inicio'),
    ],
    info: specs,
  },
  suspension: {
    title: 'Suspensión', back: 'inicio', sub: () => 'Vale para el carro que lleves, en todos los modos. Los rivales salen de fábrica.',
    rows: () => [
      carRow('libre'),
      tuneRow('Altura', 'height', ['baja', 'de fábrica', 'alta']),
      tuneRow('Dureza', 'hard', ['blanda', 'de fábrica', 'dura']),
      backRow('inicio'),
    ],
    info: () => {
      const c = tuned(carById(settings.car), settings.tune), cm = (v: number): string => `<b>${Math.round(v * 100)} cm</b>`, { height, hard } = settings.tune;
      const a = height > 0 ? 'Alta: libra piedras y cae mejor de los saltos, pero se ladea más.' : height < 0 ? 'Baja: se ladea menos, pero toca fondo antes.' : 'Altura de fábrica.';
      const b = hard > 0 ? 'Dura: casi no se ladea ni toca fondo, pero brinca en piso roto.' : hard < 0 ? 'Blanda: suave en piso liso; se mece en las curvas y toca fondo en los golpes.' : 'Dureza de fábrica.';
      return `<p>Libre al piso: ${cm(rideHeight(c) - c.cg * 0.42)}. Recorrido: ${cm(c.travel)}.</p><p>${a} ${b}</p><p class="dim">En el plano del carro, cada llanta se pone roja cuando toca fondo.</p>`;
    },
  },
  cambios: {
    title: 'Cambios', back: 'inicio', sub: () => 'En manual, cambia cuando el tacómetro se ponga rojo.',
    rows: () => [
      { name: 'Teclado', value: () => (settings.keyGears === 'manual' ? 'manual' : 'automático'), turn: () => { settings.keyGears = settings.keyGears === 'manual' ? 'auto' : 'manual'; save(); showMenu('cambios', row); } },
      { name: 'Mando', value: () => (settings.padGears === 'manual' ? 'manual' : 'automático'), turn: () => { settings.padGears = settings.padGears === 'manual' ? 'auto' : 'manual'; save(); showMenu('cambios', row); } },
      { name: 'Cambiar con', value: () => (settings.padShift === 'gatillos' ? 'LT y RT' : 'LB y RB'), turn: () => { settings.padShift = settings.padShift === 'gatillos' ? 'botones' : 'gatillos'; save(); showMenu('cambios', row); }, off: () => settings.padGears !== 'manual' },
      backRow('inicio'),
    ],
    info: () => `<p>Teclado: <b>E</b> sube y <b>Q</b> baja.</p><p>Mando: ${byTriggers() ? '<b>RT</b> sube y <b>LT</b> baja; <b>A</b> acelera, <b>X</b> frena, <b>RB</b> nitro.' : '<b>RB</b> sube y <b>LB</b> baja; <b>RT</b> acelera, <b>LT</b> frena, <b>X</b> nitro.'}</p><p>Con el celular siempre son automáticos.</p>`,
  },
  graficos: {
    title: 'Gráficos', back: 'inicio', tight: true, sub: () => 'Automática mide este equipo. En todas, el dibujo se achica un poco si baja de 30 cuadros.',
    rows: () => [
      { name: 'Calidad', value: () => (settings.preset === 'auto' ? `Automática (${NAMES[preset()]})` : NAMES[settings.preset]), turn: (d) => { const l = ['auto', ...Object.keys(PRESETS)] as Settings['preset'][]; settings.preset = l[wrap(l.indexOf(settings.preset) + d, l.length)]!; settings.off = []; save(); applyQuality(); showMenu('graficos', row); } },
      ...TOGGLES.map(([k, name, none]): Row => {
        const has = PRESETS[preset()][k] !== none;
        const flip = (): void => { if (!has) return; settings.off = settings.off.includes(k) ? settings.off.filter((v) => v !== k) : [...settings.off, k]; save(); applyQuality(); };
        return { name, value: () => (!has ? 'no en esta calidad' : settings.off.includes(k) ? 'no' : 'sí'), turn: flip, off: () => !has };
      }),
      { name: 'Cámara tranquila', value: () => (settings.calm ? 'sí' : 'no'), turn: () => { settings.calm = !settings.calm; save(); applyQuality(); } },
      { name: 'Ver cuadros por segundo', value: () => (settings.fps ? 'sí' : 'no'), turn: () => { settings.fps = !settings.fps; save(); applyQuality(); } },
      backRow('inicio'),
    ],
  },
  fin: {
    title: () => (race!.racers[0]!.out ? 'Fuera de carrera' : kind === 'contra' || (race!.trek && race!.solo) ? clockText(race!.racers[0]!.finish) : race!.place === 1 ? 'Ganaste' : `${race!.place}.º puesto`),
    sub: () => {
      if (race!.trek) return `${race!.trek.next} de ${race!.track.world!.hitos.length} hitos. Dibujaste el ${Math.round(chart.known * 100)} % de la carta.`;
      if (race!.racers[0]!.out) return `El carro quedó inutilizable a ${((race!.finishS - race!.racers[0]!.car.s) / 1000).toFixed(1).replace('.', ',')} km de la meta.`;
      if (kind === 'contra') return bestBefore && race!.racers[0]!.finish >= bestBefore ? `Tu marca sigue siendo ${clockText(bestBefore)}.` : 'Nueva marca.';
      if (kind === 'libre') return race!.track.map.name;
      const c = STORY[pick.chapter]!;
      return verdict!.pass ? c.after : `Para pasar hay que llegar entre los ${PASS[race!.level]} primeros.`;
    },
    rows: () => [
      ...(kind === 'historia' && verdict!.pass && pick.chapter < STORY.length - 1 ? [{ name: 'Siguiente', go: () => { pick.chapter++; showMenu('historia'); } }] : []),
      { name: 'Otra vez', go: () => void start(kind, race!.track.map.id) },
      { name: 'Salir al menú', go: () => showMenu(kind) },
    ],
    info: () => {
      const k = race!.tally, d = (n: string, v: string): string => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
      const head = kind === 'historia' ? `<p>${starsOf(verdict!.stars)} ${verdict!.car ? `<b>Ganaste el ${esc(verdict!.car)}</b>` : ''}</p>` : '';
      return `${head}<dl class="stats">${d('Tiempo', clockText(race!.racers[0]!.finish || race!.time))}${d('Máxima', `${Math.round(k.top * 3.6)} km/h`)}${d('Derrape', `${Math.round(k.drift)} m`)}${d('Mejor salto', `${k.bestJump.toFixed(1).replace('.', ',')} s`)}${d('Rozando', String(k.near))}${d('Derribos', String(k.downs))}</dl>`;
    },
  },
};
const NAMES: Record<Preset, string> = { minima: 'Mínima', baja: 'Baja', media: 'Media', alta: 'Alta', ultra: 'Ultra' };
let screen = 'inicio', row = 0, rows: Row[] = [];
function showMenu(id: string, at = 0): void {
  if (mode !== 'menu') { sound?.music(0.28); sound?.tune('ciudad', 3); }
  mode = 'menu';
  screen = id;
  document.body.classList.remove('racing');
  if (id !== 'fin') race = null;
  if (id === 'historia' && !garage('historia').includes(settings.car)) settings.car = 'colibri';
  $('hud').hidden = true;
  $('menu').hidden = false;
  $('menu-help').textContent = 'Flechas para moverse · A, Enter o Espacio para elegir';
  held.clear();
  rows = SCREENS[id]!.rows();
  row = clamp(at, 0, rows.length - 1);
  paintMenu();
}
function paintMenu(): void {
  const s = SCREENS[screen]!, box = $('menu-rows');
  $('menu').dataset.screen = screen;
  $('menu').classList.toggle('tight', !!s.tight);
  $('menu-title').textContent = typeof s.title === 'string' ? s.title : s.title();
  $('menu-sub').textContent = s.sub?.() ?? '';
  box.replaceChildren(...rows.map((r, i) => {
    const b = document.createElement('button');
    b.className = 'row';
    b.tabIndex = -1;
    b.setAttribute('role', 'menuitem');
    b.setAttribute('aria-selected', String(i === row));
    if (r.off?.()) b.setAttribute('aria-disabled', 'true');
    const n = document.createElement('span');
    n.textContent = r.name;
    b.append(n);
    if (r.value) { const v = document.createElement('span'); v.className = 'val'; v.textContent = r.value(); b.append(v); }
    b.addEventListener('pointerenter', () => { if (row !== i) { row = i; paintMenu(); } });
    b.addEventListener('click', (e) => { row = i; if (r.go) press('ok'); else press(e.offsetX < b.clientWidth * 0.75 ? 'right' : 'right'); });
    return b;
  }));
  $('menu-info').innerHTML = s.info?.() ?? '';
}
function press(m: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'): void {
  if (loading) return;
  const r = rows[row]!;
  if (m === 'up' || m === 'down') { row = wrap(row + (m === 'up' ? -1 : 1), rows.length); sound?.tick('mueve'); return paintMenu(); }
  if (m === 'back') { const to = SCREENS[screen]!.back ?? (screen === 'fin' ? kind : ''); if (to) { sound?.tick('no'); showMenu(to); } return; }
  if (m === 'ok' && r.go) { sound?.tick('entra'); return r.go(); }
  if (r.turn) { sound?.tick(r.off?.() ? 'no' : 'mueve'); r.turn(m === 'left' ? -1 : 1); if (mode === 'menu') paintMenu(); }
}

// ---- Empezar y terminar ----
let loading = false;
/** Calcula el sonido de los motores que corren (en la demostración no suenan). */
const engines = async (): Promise<void> => { if (sound && race && mode === 'race') await sound.load(race.racers.map((a) => a.car.spec.id), race.track.map.id, nextFrame); };
const nextFrame = (): Promise<void> => new Promise((ok) => (hand ? ok() : requestAnimationFrame(() => setTimeout(ok, 0))));
async function start(k: Kind, map: string, o: { car?: string; level?: Level; seed?: number; demo?: boolean } = {}): Promise<void> {
  if (loading) return;
  loading = true;
  // Cada salida vuelve a probar la calidad de este equipo, salvo que ya haya quedado corta dos veces.
  if (settings.preset === 'auto' && auto !== best && drops < 2) { auto = best; applyQuality(); }
  kind = k;
  const m = mapOf(map);
  $('load-name').textContent = m.name;
  $('load-place').textContent = m.place;
  $('load').hidden = false;
  $('menu').hidden = true;
  $('menu-help').textContent = '';
  await nextFrame();
  await nextFrame();
  seed = o.seed ?? (k === 'contra' ? 7 : Math.floor(Math.random() * 1e6));
  const level = o.level ?? (k === 'contra' ? 'normal' : settings.level);
  race = newRace({ map, car: o.car ?? settings.car, level, seed, paint: o.demo ? 9 : settings.paint, rivals: k === 'contra' ? 0 : k === 'libre' ? pick.rivals : k === 'travesia' ? pick.crew : 7, track: trackOf(map), tune: o.demo ? FACTORY : settings.tune });
  if (k === 'contra') race.time = -3.4;
  stage.reset();
  stage.load(race.track);
  notes = race.trek ? [] : readNotes(race);
  over = 0; verdict = null; steer = 0; lastPlace = 0;
  tape = k === 'contra' ? { t: new Float32Array(20 * 900 * GHOST), n: 0, car: race.racers[0]!.car.spec.id } : null;
  ghost = k === 'contra' ? readGhost(map) : null;
  bestBefore = progress.times[map] ?? 0;
  sound?.tune(map, seed);
  sound?.music(0.34);
  buildDots();
  held.clear();
  setPaused(false);
  mode = o.demo ? 'demo' : 'race';
  if (mode === 'race') document.body.classList.add('racing');
  $('hud').hidden = !!o.demo;
  if (o.demo) { $('menu').hidden = false; $('menu').dataset.screen = 'inicio'; $('menu-title').textContent = 'DERRAPE'; $('menu-sub').textContent = m.name; $('menu-rows').replaceChildren(); $('menu-info').textContent = ''; $('menu-help').textContent = 'Aprieta cualquier botón para jugar'; }
  // El primer dibujo prepara los programas de la tarjeta de video: se hace detrás de "Cargando" para que la salida no se trabe.
  if (!hand) { render(0); stage.gl.readPixels(0, 0, 1, 1, stage.gl.RGBA, stage.gl.UNSIGNED_BYTE, new Uint8Array(4)); }
  await engines();
  await nextFrame();
  $('load').hidden = true;
  loading = false;
  last = performance.now();
}
function finish(): void {
  if (!race) return;
  if (mode === 'demo') return showMenu('inicio');
  const map = race.track.map.id, t = race.racers[0]!.finish;
  if (kind === 'historia') verdict = judge(progress, race);
  if (kind === 'contra' && t > 0 && (!bestBefore || t < bestBefore)) { progress.times[map] = t; if (tape) keepGhost(map, tape); }
  store.set('historia', JSON.stringify(progress));
  showMenu('fin');
}
function readGhost(map: string): Ghost | null {
  const raw = store.get(`fantasma-${map}`);
  if (!raw) return null;
  try {
    const { car, data } = JSON.parse(raw) as { car: string; data: string }, bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), t = new Float32Array(bytes.buffer);
    return CARS.some((c) => c.id === car) && t.every(Number.isFinite) ? { car, t, n: Math.floor(t.length / GHOST) } : null;
  } catch { return null; }
}
function keepGhost(map: string, g: Ghost): void {
  const b = new Uint8Array(g.t.slice(0, g.n * GHOST).buffer);
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  store.set(`fantasma-${map}`, JSON.stringify({ car: g.car, data: btoa(s) }));
}

// ---- Tablero ----
const seen = new Map<string, string>();
/** Cambia el texto solo si cambió: tocar la página en cada cuadro sale caro. */
const put = (id: string, v: string, how: 'text' | 'v' = 'text', el?: HTMLElement): void => {
  if (seen.get(id) === v) return;
  seen.set(id, v);
  const e = el ?? $(id);
  if (how === 'text') e.textContent = v;
  else e.style.setProperty('--v', v);
};
let lastPlace = 0, driftHold = 0, mapTick = 0, partT = 0;
const plan = [...document.querySelectorAll<SVGElement>('#hud-plan .part')], tires = [...document.querySelectorAll<SVGElement>('#hud-plan .tires rect')];
const map = new RouteMap($('hud-map') as HTMLCanvasElement), chart = new TrekMap($('hud-map') as HTMLCanvasElement, $('hud-strip') as HTMLCanvasElement, $('hud-big') as HTMLCanvasElement);
function buildDots(): void {
  const w = race!.track.world;
  if (w) chart.build(w); else { chart.free(); map.build(race!.track); }
  $('hud-compass').hidden = !w;
  openSheet(false);
  seen.clear();
  partT = 0;
  const [wide, , long] = race!.racers[0]!.car.spec.size;
  $('hud-plan').style.setProperty('--wide', (wide / long).toFixed(3));
  $('hud-toast').replaceChildren();
  $('hud-place').hidden = race!.solo;
  $('hud-drift').hidden = true;
  $('hud-behind').hidden = true;
}
function toast(text: string, tone = ''): void {
  const d = document.createElement('div');
  d.textContent = text;
  d.className = tone;
  const box = $('hud-toast');
  box.append(d);
  while (box.childElementCount > 2) box.firstElementChild!.remove();
  setTimeout(() => d.remove(), 1500);
}
function hud(r: Race): void {
  const me = r.racers[0]!, c = me.car;
  put('hud-n', String(r.place));
  put('hud-of', `/${r.racers.length}`);
  if (lastPlace !== r.place) { const b = $('hud-place'); b.classList.remove('up', 'down'); if (lastPlace) { void b.offsetWidth; b.classList.add(r.place < lastPlace ? 'up' : 'down'); } lastPlace = r.place; }
  put('hud-time', clockText(Math.max(0, me.finish || r.time)));
  if (r.trek) {
    if (mapTick++ % 2 === 0) chart.draw(r, sheet);
    put('hud-km', `Hito ${Math.min(r.trek.next + 1, r.track.world!.hitos.length)} de ${r.track.world!.hitos.length}`);
    put('hud-cap', heading(r));
    if (sheet) put('hud-known', `Dibujado: ${Math.round(chart.known * 100)} %. La cuadrícula es de 1 km.`);
  } else if (mapTick++ % 2 === 0) map.draw(r);
  if (!r.trek) put('hud-km', `Faltan ${(Math.max(0, r.finishS - c.s) / 1000).toFixed(1).replace('.', ',')} km`);
  if (r.chaser?.on) {
    const gap = Math.round(c.s - r.chaser.s), near = gap < 70 && !me.finish;
    $('hud-behind').hidden = !near;
    if (near) put('hud-behind', `${r.track.map.chaser!.name} a ${Math.max(0, gap)} m`);
  }
  const speed = $('hud-speed').firstElementChild as HTMLElement;
  put('kmh', String(Math.round(Math.hypot(c.vx, c.vz) * 3.6)), 'text', speed);
  put('hud-gear', c.speed < -1 ? 'R' : String(c.gear));
  $('hud-gear').dataset.m = c.manual ? 'M' : 'A';
  const top = c.rpm > RED && c.gear < 6 && r.time > 0;
  $('hud-rpm').classList.toggle('red', top);
  $('hud-speed').classList.toggle('red', top);
  put('rpm', clamp((c.rpm - 900) / 6400, 0, 1).toFixed(2), 'v', $('hud-rpm').firstElementChild as HTMLElement);
  put('hud-health', clamp(me.health / 100, 0, 1).toFixed(2), 'v');
  put('hud-fuel', me.fuel.toFixed(3), 'v');
  $('hud-fuel').classList.toggle('low', me.fuel <= 0.15);
  plan.forEach((el, i) => { const v = me.parts[i]!, n = me.out || v > 0.66 ? '3' : v > 0.3 ? '2' : v > 0.04 ? '1' : '0'; if (el.dataset.hurt !== n) el.dataset.hurt = n; });
  // Llantas: vacías en el aire, llenas al comprimirse y rojas al tocar fondo.
  tires.forEach((el, i) => { const w = me.car.wheels[i]!, v = w.comp / me.car.spec.travel, n = !w.on ? '0' : v > 1 ? 'x' : String(Math.ceil(v * 5)); if (el.dataset.push !== n) el.dataset.push = n; });
  if (partT <= 0) put('hud-part', '');
  const k = r.trek, shop = !!k?.near && !r.over && (k.stop > 0 || c.speed < 22);
  $('hud-pit').hidden = !shop;
  if (shop) {
    put('pit', k!.stop > 0 ? `Reparando: ${Math.ceil(REPAIR - k!.stop)} s. Acelera para salir` : `Frena aquí ${REPAIR} segundos: reparación completa y tanque lleno`, 'text', $('hud-pit').firstElementChild as HTMLElement);
    put('pit-v', (k!.stop / REPAIR).toFixed(2), 'v', $('hud-pit').lastElementChild as HTMLElement);
  }
  put('hud-turbo', c.turbo.toFixed(2), 'v');
  $('hud-turbo').classList.toggle('on', c.turbo > 0.82);
  put('hud-nitro', me.nitro.toFixed(2), 'v');
  $('hud-health').classList.toggle('low', me.health < 35);
  $('hud-nitro').classList.toggle('on', c.boost > 0.2);
  if (r.drifting > 12) { driftHold = 0.7; put('hud-drift', `Derrape ${Math.round(r.drifting)} m`); }
  $('hud-drift').hidden = driftHold <= 0;
  // Lo que viene en los próximos segundos.
  const look = 28 + Math.max(0, c.speed) * 2.7, next = notes.filter((n) => n.end > c.s + 2 && n.s < c.s + look).slice(0, 2), slots = $('hud-notes').children;
  for (let i = 0; i < 2; i++) {
    const el = slots[i] as HTMLElement, n = next[i], key = n ? `${n.s}${n.text}` : '';
    if (seen.get(`note${i}`) === key) continue;
    seen.set(`note${i}`, key);
    el.hidden = !n;
    if (n) { el.innerHTML = n.icon + n.text; el.style.setProperty('--n', `var(--raster-${['green', 'amber', 'red'][n.hot]})`); }
  }
}
function count(n: number): void {
  const e = $('count');
  e.hidden = true;
  void e.offsetWidth;
  e.textContent = n ? String(n) : '¡YA!';
  e.classList.toggle('go', !n);
  e.hidden = false;
  setTimeout(() => { if (e.textContent === (n ? String(n) : '¡YA!')) e.hidden = true; }, 900);
}
function tell(e: RaceEvent, r: Race): void {
  if (e.type === 'cuenta') count(e.n);
  else if (e.type === 'choque') {
    if (e.who || e.hard < 2.5) return;
    const el = plan[e.part]!;
    el.classList.remove('hit'); void el.getBoundingClientRect(); el.classList.add('hit');
    put('hud-part', PARTS[e.part]!);
    partT = 2;
  } else if (e.type === 'reparado') toast('Carro como nuevo', 'good');
  else if (e.type === 'gasolina') toast(e.empty ? 'Sin gasolina: apenas camina' : r.trek ? 'Poca gasolina: para en un hito' : 'Poca gasolina', 'bad');
  else if (e.type === 'derribo') toast(`Dejaste fuera a ${e.name}`, 'good');
  else if (e.type === 'salto' && e.time > 0.9) toast(`Salto de ${e.time.toFixed(1).replace('.', ',')} s`);
  else if (e.type === 'derrape' && e.meters > 30) toast(`Derrape de ${e.meters} m`);
  else if (e.type === 'roce') toast('Rozando', 'good');
  else if (e.type === 'fuera') { if (e.who === 0) toast('Carro inutilizable', 'bad'); else if (r.racers[e.who]!.blame !== 0) toast(`${e.name} quedó fuera`); }
  else if (e.type === 'alcanza') toast(`Te alcanzó: ${r.track.map.chaser!.name}`, 'bad');
  else if (e.type === 'hito') {
    const h = r.track.world!.hitos[e.n - 1]!;
    chart.survey(h.x, h.z);
    if (e.left) toast(`${e.name}. ${e.left === 1 ? 'Falta 1 hito' : `Faltan ${e.left} hitos`}`, 'good');
  } else if (e.type === 'meta') toast(r.solo ? 'Meta' : e.place === 1 ? 'Primero' : `${e.place}.º puesto`, e.place === 1 ? 'good' : '');
}

// ---- Un cuadro ----
let last = performance.now(), hand = false, waited = false, tapeT = 0;
let drive: ((r: Race) => CarInput) | null = null;
function advance(dt: number): void {
  clock += dt;
  const go = race && mode !== 'menu' && !paused && !loading;
  if (go) {
    const r = race!;
    r.racers[0]!.car.manual = mode === 'race' && !drive && manual();
    const at = audio ? audio.currentTime + 0.01 : 0;
    tickRace(r, mode === 'demo' ? autopilot(r, 1) : drive ? drive(r) : readInput(dt), dt);
    for (const e of r.events) {
      stage.on(e, r);
      if (mode === 'race') { sound?.on(e, r, at); tell(e, r); }
      hook?.(e);
    }
    r.events.length = 0;
    if (tape && r.time >= 0 && !r.over) {
      tapeT = r.time * 20;
      while (tape.n <= tapeT && tape.n < 18000) { const c = r.racers[0]!.car; tape.t.set([c.x, c.y, c.z, c.qx, c.qy, c.qz, c.qw], tape.n * GHOST); tape.n++; }
    }
    if (mode === 'race') { sound?.update(r, at, true); hud(r); driftHold -= dt; partT -= dt; }
    if (r.over && (over += dt) > (mode === 'demo' ? 4 : 3.4)) finish();
    else if (mode === 'demo' && r.time > 45) showMenu('inicio');
  } else if (mode === 'menu') {
    sound?.update(null, audio?.currentTime ?? 0, false);
    if (sound) sound.heat = 0.42;
    if (screen === 'inicio' && !loading && (idle += dt) > 28) { idle = 0; void start('libre', MAPS[Math.floor(Math.random() * MAPS.length)]!.id, { demo: true, car: CARS[Math.floor(Math.random() * CARS.length)]!.id }); }
  }
  if (sound && audio?.state === 'running' && !paused && mode !== 'demo' && !document.hidden) sound.play(audio.currentTime + 0.18);
}
let hook: ((e: RaceEvent) => void) | null = null;
function render(dt: number): void {
  const [w, h] = renderer.fit(innerWidth, innerHeight, pace.scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const shot = race && (mode !== 'menu' || screen === 'fin') ? stage.shot(race, paused ? 0 : dt, clock, { ghost, at: race.time }) : stage.garage(tuned(carById(settings.car), settings.tune), settings.paint, clock);
  if (paused) shot.dim = 0.5;
  renderer.draw(shot, stage.particles, w, h);
}
/** Si la tarjeta no alcanza, primero menos tamaño; en automática, y solo si sigue muy lento, una calidad menos. */
function adapt(ms: number, waited: boolean): void {
  if (document.hidden || loading || mode === 'menu' || ms > 400) return pace.clear();
  const told = pace.feed(ms, waited, PRESETS[preset()].scale);
  if (!told) return;
  put('fps', `${Math.round(1000 / pace.mean)} c/s · ${canvas.width}×${canvas.height} · ${NAMES[preset()]}`);
  const l = Object.keys(PRESETS) as Preset[], i = l.indexOf(auto);
  if (told === 'menos' && settings.preset === 'auto' && i > 0) { auto = l[i - 1]!; drops++; applyQuality(); }
}
/** Cuadros mandados a la tarjeta que todavía no termina. Si se le amontonan, el navegador frena de golpe. */
const queue: WebGLSync[] = [];
function busy(): boolean {
  const g = stage.gl;
  while (queue.length && g.getSyncParameter(queue[0]!, g.SYNC_STATUS) !== g.UNSIGNALED) g.deleteSync(queue.shift()!);
  return queue.length >= QUEUE;
}
const QUEUE = 2;
function frame(now: number): void {
  if (hand) return;
  requestAnimationFrame(frame);
  if (busy() && now - last < 250) { waited = true; return; }
  const ms = now - last;
  last = now;
  const dt = clamp(ms / 1000, 0, 0.1);
  if (loading) return;
  advance(dt);
  render(dt);
  const mark = stage.gl.fenceSync(stage.gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (mark) queue.push(mark);
  stage.gl.flush();
  adapt(ms, waited);
  waited = false;
}

// Lo usan las pruebas, las fotos y los videos.
const api = {
  get race() { return race; }, get mode() { return mode; }, get screen() { return screen; }, get quality() { return preset(); }, progress, settings, stage, renderer, Sound, maps: MAPS.map((m) => m.id), cars: CARS.map((c) => c.id),
  start, showMenu, autopilot, finish,
  /** Quita el reloj: cada cuadro se pide a mano. */
  manual(on: boolean): void { if (hand && !on) { hand = false; last = performance.now(); requestAnimationFrame(frame); } hand = on; },
  step(dt: number, n = 1): void { for (let i = 0; i < n; i++) advance(dt); render(dt); },
  pilot(skill: number | null): void { drive = skill === null ? null : (r) => autopilot(r, skill); },
  listen(f: typeof hook): void { hook = f; },
  jump(s: number, d = 0, v = 20): void { if (!race) return; race.time = Math.max(race.time, 0.1); putCar(race.racers[0]!.car, race.track, s, d, v); stage.reset(); },
  setPreset(p: Preset | 'auto'): void { settings.preset = p; settings.off = []; applyQuality(); },
};
(window as unknown as { __derrape: typeof api }).__derrape = api;
showMenu('inicio');
requestAnimationFrame(frame);
