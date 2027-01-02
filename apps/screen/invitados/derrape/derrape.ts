// DAKART: carreras de rally con todo en contra. Aquí van los menús, el tablero, la entrada y el reloj;
// las reglas están en packages/games/derrape y el dibujo en stage.ts y renderer.ts.

import { Thumbs, type Face, type Tap } from './thumbs.ts';
import { dakartLogo } from './logo.ts';
import './derrape.css';
import './pauta.css';
import { CARS, carById, type CarSpec } from '../../../../packages/games/derrape/cars.ts';
import { FACTORY, readTune, sameTune, tuned, type Tune } from '../../../../packages/games/derrape/setup.ts';
import { adviceFor, benchScreens, readyName } from './bench.ts';
import { COUNTRIES, countryById, flagSvg, HOME } from '../../../../packages/games/derrape/flags.ts';
import { MAPS, mapById, YEARS, type MapDef, type Year } from '../../../../packages/games/derrape/maps.ts';
import { axes, BLAND, brakeOrDrift, easeSteer, gearTop, noInput, putCar, RED, type CarInput } from '../../../../packages/games/derrape/physics.ts';
import { arrive, autopilot, back, dress, drop, hear, LEVELS, newRace, PARTS, rank, tickRace, type Level, type Race, type RaceEvent, park, running, mine, RIVALS } from '../../../../packages/games/derrape/race.ts';
import { carOpen, judge, newProgress, open, PASS, reach, readProgress, STORY, type Verdict } from '../../../../packages/games/derrape/story.ts';
import { buildTrack, gridHeight, type Track } from '../../../../packages/games/derrape/track.ts';
import { buildTrek, FIELD, REPAIR, trekById, TREKS } from '../../../../packages/games/derrape/trek.ts';
import { clamp } from '../../../../packages/games/derrape/util.ts';
import { seedOf, type DakartEvent } from '../../../../packages/games/derrape/event.ts';
import { CAUSES } from '../../../../packages/games/derrape/fault.ts';
import { AID, fallen } from '../../../../packages/games/derrape/rescue.ts';
import { CALM, cleanName, CODE_SIZE, FEW, LETTERS, MAX_VOICE, newCode, official, SHOTS, SIGNS, yearOf, type Listed, type Sign } from '../../../../packages/games/derrape/wire.ts';
import { Reel, type Fate } from '../../../../packages/games/derrape/replay.ts';
import { canFilm } from './clip.ts';
import { Moments } from './film.ts';
import { FilmRoom } from './film-room.ts';
import { padKind, Pads, type PadButton } from '../../input/pads.ts';
import { Director, type Cam, type Tv } from './broadcast.ts';
import { carOf, choices, chosen, postName, SAY, SIGN_KEYS, SignBoard } from './posts.ts';
import { PAINTS } from './car-models.ts';
import { codeIn, copyText, NICKS, Tags, toWatch } from './friends.ts';
import { Duo, myHalf } from './duo.ts';
import { Account } from './account.ts';
import { canSave, develop, keep, Photo, TONES } from './photo.ts';
import { loudness, side, Voice } from './voice.ts';
import { BRAKES, Lesson, sheetOf, type Hands } from './lesson.ts';
import { Link, stayInside, openEvents, openOnline, ONLINE, openRooms, type Calls, type Me, type OpenRooms, type Where } from './net.ts';
import { readNotes, type Note } from './notes.ts';
import { closeLoading, openLoading, photosOf } from './loading.ts';
import { Ceremony } from './ceremony.ts';
import { reachable, Recovery } from './recovery.ts';
import { Opening, splash, type Chapter } from './opening.ts';
import { GUESTS } from './script.ts';
import { countOf, hourOf, isOpen, whenOf } from './preshow.ts';
import { Backdrop, near, type Row, type Scene, type Way } from './menu.ts';
import { Ear, nextTry, Pace } from './pace.ts';
import { ON_AIR, type OnAir, cardOf, guess, PRESETS, Renderer, type Preset, type Quality, type Shot } from './renderer.ts';
import { RouteMap } from './map.ts';
import { Radio, SONGS, turn } from './radio.ts';
import { Sound } from './sound.ts';
import { board, bonus, broken, done as complete, mend, readCareer, settle, standing, swap, type Career, type Outcome } from '../../../../packages/games/derrape/career.ts';
import { briefWith, convoyOf, openWith, stow, type Convoy } from '../../../../packages/games/derrape/convoy.ts';
import { extraOf, RALLIES, rallies, stageOf, taleOf, talksOf, taleWith, type Rally, type Stage as Leg } from '../../../../packages/games/derrape/rally.ts';
import { HELP, needy } from '../../../../packages/games/derrape/tale.ts';
import { prepare } from './ahead.ts';
import { kitText, rallyScreens, stateOf } from './rally-camp.ts';
import { FORCE, Motors, Touch, Triggers, triggers, FIRST_GEAR, type Feel } from './rumble.ts';
import { Voices } from './voices.ts';
import { bits, loadStory, loadVoice, storyTape, told as toldBy, voiceLost, voiceTape, type Bit, type Clip } from './narrator.ts';
import { byRank, hush, speak, Talk, wait, type Line } from './talk.ts';
import { TvPanel } from './tv.ts';
import { CRACKS } from './glass.ts';
import { GHOST, Stage, VIEWS, type Ghost } from './stage.ts';
import { heading, TrekMap } from './trek-map.ts';
import { asMedia, onGesture, revive } from '../../audio/unlock.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
/** Si esta página es una parte de una partida en el mismo computador (D-147, D-169). Los ajustes de los demás jugadores van aparte. */
const half = myHalf(), KEEP = half?.n ? `derrape-${'abcd'[half.n]}-` : 'derrape-';
if (half) { stayInside(half.wire); document.documentElement.classList.add('half'); document.documentElement.classList.toggle('quarter', half.count > 2); }
const store = {
  get: (k: string): string | null => { try { return localStorage.getItem(`${KEEP}${k}`); } catch { return null; } },
  set: (k: string, v: string): void => { try { localStorage.setItem(`${KEEP}${k}`, v); } catch { /* sin espacio o sin permiso */ } },
};
const canvas = $<HTMLCanvasElement>('view');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
if (!gl) { $('nogl').hidden = false; $('menu').hidden = true; throw new Error('Sin WebGL 2'); }

// ---- Ajustes guardados ----
interface Settings { preset: Preset | 'auto'; off: string[]; calm: boolean; fps: boolean; level: Level; car: string; paint: number; land: string; view: number; keyGears: Gears; padGears: Gears; padShift: 'botones' | 'gatillos'; /** Vibración del control: nada, suave o completa. */ rumble: 0 | 1 | 2; /** Gatillos duros, en el control de PS5 por cable. */ stiff: boolean; /** La puesta a punto de cada carro. El que no está va de fábrica. */ tunes: Record<string, Tune>; name: string; /** Cada cosa suena desde donde está. */ space: boolean; /** La música de fondo de la transmisión. */ bed: boolean; voice: boolean; /** La presentación de cada etapa: logo, tierra, cabina, equipos y carta. */ opening: boolean; /** Dónde se pueden ver en vivo las carreras contra la máquina. */ air: 'no' | Where; /** La radio del carro: prendida, y qué tan fuerte (0 a 2). */ radio: boolean; loud: number }
type Gears = 'auto' | 'manual';
const settings: Settings = { preset: 'auto', off: [], calm: false, fps: false, level: 'normal', car: 'colibri', paint: 0, land: HOME, view: 0, keyGears: 'auto', padGears: 'manual', padShift: 'botones', rumble: 2, stiff: true, tunes: {}, name: NICKS[Math.floor(Math.random() * NICKS.length)]!, voice: true, opening: true, air: 'local', radio: true, loud: 1, space: true, bed: true };
try {
  const raw = JSON.parse(store.get('ajustes') ?? '{}') as Partial<Settings>;
  if (raw.preset && (raw.preset === 'auto' || raw.preset in PRESETS)) settings.preset = raw.preset;
  if (Array.isArray(raw.off)) settings.off = raw.off.filter((v) => typeof v === 'string');
  settings.calm = raw.calm === true; settings.fps = raw.fps === true; settings.voice = raw.voice !== false; settings.opening = raw.opening !== false; settings.radio = raw.radio !== false; settings.space = raw.space !== false; settings.bed = raw.bed !== false;
  if ([0, 1, 2].includes(raw.loud!)) settings.loud = raw.loud!;
  if (raw.air === 'no' || raw.air === 'linea') settings.air = raw.air;
  if (raw.level && raw.level in LEVELS) settings.level = raw.level;
  if (CARS.some((c) => c.id === raw.car)) settings.car = raw.car!;
  if (Number.isInteger(raw.paint) && raw.paint! >= 0 && raw.paint! < PAINTS.length) settings.paint = raw.paint!;
  if (COUNTRIES.some((c) => c.id === raw.land)) settings.land = raw.land!;
  if (Number.isInteger(raw.view) && raw.view! >= 0 && raw.view! < VIEWS.length) settings.view = raw.view!;
  if (raw.keyGears === 'manual') settings.keyGears = 'manual';
  if (raw.padGears === 'auto') settings.padGears = 'auto';
  if (raw.padShift === 'gatillos') settings.padShift = 'gatillos';
  if (raw.rumble === 0 || raw.rumble === 1) settings.rumble = raw.rumble;
  settings.stiff = raw.stiff !== false;
  if (typeof raw.name === 'string' && raw.name.trim()) settings.name = cleanName(raw.name);
  // Antes había un solo ajuste para todos: se le queda al carro que se estaba usando.
  const old = (raw as { tune?: unknown }).tune;
  for (const c of CARS) { const t = readTune(raw.tunes?.[c.id] ?? (c.id === settings.car ? old : null)); if (!sameTune(t, FACTORY)) settings.tunes[c.id] = t; }
} catch { /* dañado: los de fábrica */ }
// Solo la primera parte pone música y voz: suenan una sola vez. La primera vez, cada quien sale con otro nombre y otro color.
if (half?.n) { settings.voice = settings.radio = false; if (!store.get('ajustes')) { settings.name = `Jugador ${half.n + 1}`; settings.paint = [0, 4, 2, 6][half.n]! % PAINTS.length; } }
const save = (): void => store.set('ajustes', JSON.stringify(settings));
const tuneOf = (car: string): Tune => settings.tunes[car] ?? FACTORY;
const progress = readProgress(store.get('historia')) ?? newProgress();
/** La tarjeta de RASTER de quien juega desde el celular: mientras esté, el carro lleva su nombre. */
let badge = '';
const myName = (): string => badge || settings.name;

// ---- Dibujo y calidad ----
const renderer = new Renderer(gl), stage = new Stage(gl);
/** La que aguanta este equipo. Con tres o cuatro en la pantalla la tarjeta dibuja ese tanto de juegos: una menos. */
const pace = new Pace(), best = ((p: Preset, l = Object.keys(PRESETS) as Preset[]): Preset => (half && half.count > 2 ? l[Math.max(0, l.indexOf(p) - 1)]! : p))(guess(gl));
/** Con qué dibuja este equipo. Sin tarjeta de video el juego va a unos diez cuadros por segundo: se avisa y se dice cómo prenderla. */
const videoCard = cardOf(gl);
const NO_CARD = '<p class="bad"><b>Este equipo está dibujando sin la tarjeta de video.</b> Por eso va muy lento, aunque sea bueno.</p><p>En Chrome o Edge: Configuración, Sistema, prende <b>Usar aceleración gráfica cuando esté disponible</b> y vuelve a abrir el navegador. Si ya estaba prendida, actualiza el controlador de la tarjeta.</p>';
let auto: Preset = best, drops = 0, lite = false;
/** La automática acaba de bajar (`auto` ya es la nueva), pero se sigue dibujando con la de antes: los programas de la otra se arman por detrás. De golpe congelaban la carrera cuatro segundos. */
let going = false, spare: Renderer | null = null, tried = -1;
/** Quien solo mira no maneja: en automática la transmisión usa una calidad más, si el equipo puede. `kept`: la que tenía para jugar. */
let kept: Preset | null = null, rich = true;
try { lite = localStorage.getItem('raster-liviano') === 'si'; } catch { /* sin almacenamiento */ }
const TOGGLES: [key: keyof Quality, name: string, none: number | boolean][] = [
  ['shadow', 'Sombras del sol', 0], ['ao', 'Sombra de contacto', false], ['mirror', 'Reflejos del agua', false], ['caustics', 'Luz bajo el agua', false], ['shafts', 'Niebla con rayos', false], ['bloom', 'Resplandor', false], ['blur', 'Desenfoque de velocidad', false], ['smooth', 'Bordes suaves', false], ['detail', 'Relieve de materiales', false],
];
const preset = (): Preset => (settings.preset === 'auto' ? (lite && auto !== 'minima' ? 'baja' : auto) : settings.preset);
/** Lo está transmitiendo Directo DAKART: calidad propia y 30 cuadros por segundo, los mismos del video. */
let casting: OnAir | null = null;
/** El sonido con ubicación es para los audífonos de quien juega; a muchos oyendo lo mismo no les sirve, y cuesta. */
const deep = (): boolean => settings.space && !half && !casting;
function qualityNow(): Quality {
  const q: Quality = { ...(casting ? ON_AIR[casting] : PRESETS[preset()]) };
  if (!casting) for (const [k, , none] of TOGGLES) if (settings.off.includes(k)) (q as unknown as Record<string, number | boolean>)[k] = none;
  return q;
}
function applyQuality(): void {
  const q = qualityNow();
  going = false;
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
    try { audio = new AudioContext({ latencyHint: casting ? 'playback' : 0.04 }); sound = new Sound(audio); sound.space(deep()); if (half?.n) sound.music = () => {}; sound.mute(muted); if (race) { sound.tune(lookOf(race.track.map.id), race.seed); void engines(); } } catch { audio = null; }
  } else revive(audio);
}
asMedia();
// Ya con el sonido armado, cualquier gesto lo revive (el iPhone lo corta al bloquear la pantalla o con una llamada).
onGesture(() => revive(audio));
// ---- La radio del carro ----
/** Baja, media y alta. Es de fondo: el motor siempre va por encima. */
const LOUD = [0.2, 0.36, 0.6], LOUDS = ['baja', 'media', 'alta'];
let radio: Radio | null = null, card = 0;
/** La canción en la que va. Empieza en cualquiera, para que no sea siempre la misma. */
let station = Math.floor(Math.random() * SONGS.length);
/** Suena en el menú, y al volante desde la cuenta de salida: es la misma canción, que sigue donde iba. En la transmisión y en la presentación de la etapa no; con la pantallita abierta, a la mitad. Devuelve si está sonando. */
function onRadio(dt: number): boolean {
  if (!sound || audio?.state !== 'running') return false;
  const on = settings.radio && !film && !half?.n && !muted && !opening && !waiting && !loading && air !== 'grande' && (mode === 'menu' ? !logo && !duo : mode === 'race' && !!race && race.time >= -3.4 && !tent && !show && (!paused || !!race.net || (resting && rows[row]?.name === 'Radio')));
  if (!on && !radio) return false;
  radio ??= new Radio(sound.radio, () => sound!.plug(), station, (s) => { station = SONGS.indexOf(s); if (mode === 'race') radioCard(s.name, s.style); });
  if ((card -= dt) <= 0) $('hud-radio').hidden = true;
  return radio.step(on ? LOUD[settings.loud]! * (air === 'mini' ? 0.5 : 1) * (mode === 'menu' && (chatting !== null || voices.on) ? 0.3 : 1) : 0, audio.currentTime, dt);
}
/** La música de fondo de la transmisión y de la presentación: siempre por debajo de las voces (D-177). */
function onBed(): void {
  if (!sound || audio?.state !== 'running') return;
  sound.behind(air === 'grande');
  const on = settings.bed && !muted && !half && !loading && !document.hidden && !!race && (!!opening || (air === 'grande' && !waiting));
  sound.bed(on ? (paused && !race!.net ? 0.15 : 0.36) : 0);
}
function radioCard(name: string, style: string): void {
  const [a, b, c] = $('hud-radio').querySelectorAll<HTMLElement>('b, span, small');
  a!.textContent = name; b!.textContent = style;
  c!.textContent = device === 'celular' ? '' : device === 'mando' ? 'Hundir el stick derecho: cambiar' : 'G: cambiar';
  $('hud-radio').hidden = false;
  card = 5;
}
/** G, o hundir el stick derecho. */
function turnDial(): void {
  if (!radio || radio.dead || half?.n || air === 'grande' || tent || show) return;
  const to = turn(radio.at, settings.radio);
  settings.radio = to.on;
  save();
  sound?.dial();
  if (to.on) radio.put(to.at); else radioCard('Radio apagada', '');
}
/** Lo mismo desde la pausa, para los dos lados. */
function dial(d: number): void {
  const to = wrap((settings.radio ? station : SONGS.length) + d, SONGS.length + 1);
  settings.radio = to < SONGS.length;
  save();
  sound?.dial();
  if (settings.radio) { station = to; radio?.put(to); }
}
/** La radio en el menú, arriba a la derecha: las flechas cambian de canción y el centro la apaga. */
function tuner(): void {
  const on = mode === 'menu' && !resting && !half && !duo && !logo && !loading && !radio?.dead, box = $('tuner');
  if (box.hidden === on) box.hidden = !on;
  if (!on) return;
  const live = settings.radio && !muted, song = SONGS[station]!, key = `${live} ${muted} ${station} ${device}`;
  if (seen.get('tuner') === key) return;
  seen.set('tuner', key);
  box.classList.toggle('live', live);
  box.querySelector('b')!.textContent = live ? song.name : 'Radio apagada';
  box.querySelector('span')!.textContent = live ? song.style : muted ? 'todo el sonido está apagado' : 'toca para prenderla';
  box.querySelector('small')!.textContent = device === 'teclado' ? 'G' : '';
}
for (const b of $('tuner').querySelectorAll('button')) b.addEventListener('click', () => {
  idle = 0; wake();
  const d = Number(b.dataset.d);
  if (muted) setMuted(false);
  if (d) dial(d); else { settings.radio = !settings.radio; save(); sound?.dial(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { radio?.hush(); sound?.bed(0); } });
function setMuted(on: boolean): void {
  muted = on;
  sound?.mute(on);
  opening?.mute(on);
  if (on) quiet();
}
/** Calla a quienes narran. */
function quiet(): void { uttered++; hush(); sound?.shush(); }
/** Lo último que se mandó a decir. Si mientras se prepara cambia, ya no suena. */
let uttered = 0;
function utter(clips: readonly Clip[], how: Pick<Bit, 'radio' | 'rest' | 'seat'> = {}): void {
  const n = ++uttered;
  void bits(audio!, clips).then((b) => { if (n === uttered && b.length && !silent && heard()) sound!.narrate(b.map((q) => ({ ...q, ...how }))); }).catch(() => {});
}

// ---- Estado ----
type Mode = 'menu' | 'race' | 'demo';
type Kind = 'historia' | 'libre' | 'contra' | 'travesia' | 'amigos' | 'rally' | 'extra' | 'escuela';
/** Dónde se guarda cada rally. El de 2026 conserva el nombre de cuando era el único (D-210). */
const SLOT: Record<Year, string> = { 2026: 'rally', 2027: 'rally-2027' };
const careerOf = (y: Year): Career | null => { const c = readCareer(store.get(SLOT[y])); return c?.year === y ? c : null; };
/** El rally que se abrió de último: con él sigue el menú. Quien ya llevaba el de 2026 empieza parado en ese. */
let year: Year = store.get('rally-cual') === '2027' ? 2027 : store.get('rally-cual') === '2026' || careerOf(2026) ? 2026 : 2027;
/** El rally en curso, y cómo quedó la última carrera. */
let career: Career | null = careerOf(year), outcome: Outcome | { place: number; won: number } | null = null;
const keepCareer = (): void => { if (career) store.set(SLOT[career.year], JSON.stringify(career)); };
/** Pasa de un rally al otro. Cada uno queda guardado como iba. */
function pickRally(y: Year): void { if (y !== year) { year = y; career = careerOf(y); outcome = null; gift = null; } store.set('rally-cual', String(y)); }
const rallyNow = (): Rally => RALLIES[year];
/** La etapa que sigue en el rally de la sala. */
const roomStage = (s: NonNullable<Link['sala']>): Leg | undefined => s.rally && RALLIES[yearOf(s.rally)].stages[s.rally.stage];
// Las etapas corridas antes de que los carros se ganaran así también cuentan (D-164).
for (const y of YEARS) reach(progress, careerOf(y)?.stage ?? 0);
if (!carOpen(progress, settings.car)) settings.car = 'colibri';
const voices = new Voices($('hud-voice'), ([who, text]) => {
  const c = heard() && storyTape() ? toldBy(who, text) : undefined;
  if (c) utter([c], CABIN.has(who) ? { seat: who === 'chucho' ? 0 : 1 } : { radio: true });
  return c ? c[2] : 0;
}, () => quiet());
/** Los de la cabina hablan por la transmisión; Berta y los rivales, por el radio del carro. */
const CABIN = new Set<string>(['chucho', 'marisol']);
/** La conversación del campamento que se está oyendo. */
let chatting: string | null = null;
function converse(): void {
  const t = screen === 'rally-gente' && career ? talksOf(career)[row] : undefined, key = t ? t.lines.join() : null;
  if (key === chatting) return;
  chatting = key;
  const clips = t?.lines.map((l) => toldBy(t.who, l)).filter((c) => !!c) ?? [];
  if (clips.length && heard() && storyTape()) utter(clips, { rest: 0.45 }); else quiet();
}
/** Esta página reparte una partida para dos y no juega. */
let duo: Duo | null = null;
/** Lo que está en pantalla es la previa de un evento: la carrera todavía no existe. */
let pre = false;
let opening: Opening | Ceremony | null = null, logo: (() => void) | null = null;
let mode: Mode = 'menu', kind: Kind = 'historia', race: Race | null = null, paused = false, over = 0, clock = 0, idle = 0;
let verdict: Verdict | null = null, notes: Note[] = [], seed = Math.floor(Math.random() * 1e6);
let ghost: Ghost | null = null, tape: Ghost | null = null, bestBefore = 0;
const pick = { chapter: open(progress), map: 0, rivals: 7, crew: 4, land: 0, random: false };
/** Con hitos al azar, el número del que salieron; sin él, son los de la campaña. */
let luck: number | undefined;
const mapOf = (id: string): MapDef => trekById(id) ?? mapById(id);
/** De qué tierra son su música y sus ruidos. */
const lookOf = (id: string): string => mapOf(id).look ?? id;
const tracks = half?.tracks ?? new Map<string, Track>();
function trackOf(id: string, luck?: number): Track {
  const key = luck === undefined ? id : `${id} ${luck}`;
  let t = tracks.get(key);
  if (!t) {
    if (tracks.size > 2) tracks.delete(tracks.keys().next().value!);
    tracks.set(key, (t = trekById(id) ? buildTrek(id, luck) : buildTrack(mapById(id))));
  }
  return t;
}

// ---- Entrada ----
type Act = 'left' | 'right' | 'gas' | 'brake' | 'nitro' | 'hand' | 'fix' | 'behind';
const KEYS: Record<string, Act> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'hand', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyN: 'nitro', KeyF: 'fix', KeyZ: 'behind',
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
const inRaster = !half && window.parent !== window;
let steer = 0, device: 'teclado' | 'mando' | 'celular' = 'teclado';
/** Se está jugando con los dedos en esta misma pantalla. `device` es entonces 'celular'. */
let fingers = false;
const thumbs = new Thumbs({ tap: onTap, woke: () => { wake(); idle = 0; } });
/** El mismo botón se llama distinto en cada control: por lugar, el de abajo es A en Xbox, la cruz en PlayStation y B en Nintendo. */
const LABELS: Record<string, Record<string, string>> = {
  PlayStation: { A: 'Cruz', B: 'Círculo', X: 'Cuadrado', Y: 'Triángulo', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', Start: 'Options', Select: 'Create' },
  Nintendo: { A: 'B', B: 'A', X: 'Y', Y: 'X', LB: 'L', RB: 'R', LT: 'ZL', RT: 'ZR', Start: '+', Select: '−' },
};
const myPads = (): Gamepad[] => (half ? half.pads() : [...(navigator.getGamepads?.() ?? [])]).filter((p): p is Gamepad => !!p);
/** Nombre de un botón en el control conectado; con varios, el último que se tocó. */
const btn = (b: string): string => LABELS[padKind(myPads().sort((p, q) => q.timestamp - p.timestamp)[0]?.id ?? '')]?.[b] ?? b;
/** Cambios a mano: depende de con qué se está jugando. Con el celular siempre son automáticos. */
const manual = (): boolean => (device === 'mando' ? settings.padGears : device === 'teclado' ? settings.keyGears : 'auto') === 'manual';
const byTriggers = (): boolean => settings.padGears === 'manual' && settings.padShift === 'gatillos';
/** Para decir los botones por su nombre. */
const hands = (): Hands => ({ device, btn, manual: manual(), triggers: byTriggers(), touch: fingers });
let lesson: Lesson | null = null, handsWere = '';
/** La escuela: qué toca hacer, cuánto va y con qué se salta. */
function teach(r: Race, dt: number): void {
  if (!lesson) return;
  const h = hands(), key = `${h.device}${h.touch}${h.manual}${h.triggers}${h.btn('A')}`;
  if (key !== handsWere) { if (handsWere) lesson.hands(h); handsWere = key; seen.delete('lesson'); }
  if (lesson.tick(r, { input: lastInput, lever, view: settings.view, aim: stage.aim, sheet }, dt)) sound?.tick('entra');
  if (lesson.over) { store.set('escuela', 'si'); sound?.tick('entra'); return showMenu('escuela-fin'); }
  const box = $('hud-lesson'), now = `${key}${lesson.step.id}${lesson.passed > 0}`;
  box.hidden = false;
  box.style.setProperty('--v', lesson.progress.toFixed(2));
  if (seen.get('lesson') === now) return;
  seen.set('lesson', now);
  box.classList.toggle('ok', lesson.passed > 0);
  box.innerHTML = `<i>${lesson.at + 1}/${lesson.count}</i><div><b>${lesson.step.title}</b><p>${lesson.passed > 0 ? 'Bien.' : lesson.step.text(h)}</p></div>${h.touch ? '<small>Saltar</small>' : h.device === 'celular' ? '' : `<small>${h.device === 'mando' ? btn('Select') : 'Enter'}: saltar</small>`}`;
}
// ---- Lo que el control devuelve a la mano (D-156) ----
const touch = new Touch(), motors = new Motors(), stiff = new Triggers();
let lastInput = noInput(), trial = 0;
/** Se apretó el freno de mano, y no el freno girando. */
let lever = false;
const REST: Feel = { strong: 0, weak: 0, left: 0, right: 0 };
void stiff.find();
// Los gatillos se quedan como estaban: al salir se sueltan.
addEventListener('pagehide', () => { motors.stop(); stiff.free(); });
addEventListener('gamepadconnected', () => { void stiff.find().then(() => { if (mode === 'menu' && screen === 'control') refresh(); }); });
/** Los gatillos duros van al único control de PlayStation que haya: con dos no se sabe cuál es cuál. */
const stiffPad = (p: Gamepad): boolean => settings.stiff && padKind(p.id) === 'PlayStation' && (navigator.getGamepads?.() ?? []).filter((q) => q && padKind(q.id) === 'PlayStation').length === 1;
function feel(dt: number): void {
  const r = race, now = performance.now(), driving = r && mode === 'race' && !paused && !tent && !show && !watching && !opening && !waiting && !loading && device === 'mando';
  const pad = driving || trial > clock ? myPads().sort((p, q) => q.timestamp - p.timestamp)[0] : undefined;
  if (!pad) { motors.stop(); stiff.free(); if (!driving) touch.reset(); return; }
  const force = FORCE[settings.rumble];
  if (driving) {
    const c = r.racers[0]!.car;
    motors.send(pad, touch.feel(c, lastInput, dt), force, now);
    if (stiffPad(pad)) stiff.set(triggers(c, lastInput, byTriggers())); else stiff.free();
    return;
  }
  // La prueba del menú: un golpe grave, uno fino y el acelerador de primera.
  const t = 1 - (trial - clock) / TRIAL;
  motors.send(pad, t < 0.3 ? { ...REST, strong: 1 } : t < 0.4 ? REST : t < 0.7 ? { ...REST, weak: 0.8 } : { ...REST, left: 0.6, right: 0.8 }, force, now);
  if (stiffPad(pad)) stiff.set(FIRST_GEAR);
}
const TRIAL = 3;
function shiftGear(by: 1 | -1): void {
  if (race && mode === 'race' && !paused && race.time > 0 && manual()) race.racers[0]!.car.ask = by;
}

addEventListener('keydown', (e) => {
  // Escribiendo en un campo, las teclas son del campo.
  if (e.target instanceof HTMLInputElement) { if (e.code === 'Escape' || e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); e.target.blur(); if (e.code !== 'Escape') press(e.code === 'ArrowUp' ? 'up' : 'down'); } return; }
  if ((KEYS[e.code] || MENU[e.code]) && !e.ctrlKey) e.preventDefault();
  if (duo && e.code !== 'KeyM') return duo.key(e, true);
  wake();
  if (e.isTrusted || e.code.startsWith('Numpad')) byHand(false);
  device = e.code.startsWith('Numpad') ? 'celular' : 'teclado';
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (film && e.code !== 'KeyM') { e.preventDefault(); film.key(e.code, e.repeat); return; }
  if (mode === 'menu' && !loading && device === 'teclado' && rows[row]?.type && (e.key.length === 1 || e.key === 'Backspace')) { e.preventDefault(); idle = 0; rows[row]!.type!(e.key); return; }
  if (e.code === 'KeyH' && voice) { e.preventDefault(); talkKey = true; return; }
  if (e.repeat && !((mode === 'menu' || resting) && MENU[e.code] && MENU[e.code] !== 'ok')) return;
  idle = 0;
  if (logo) return logo();
  if (e.code === 'KeyM') { setMuted(!muted); duo?.relay('raster-sound', { muted }); return; }
  if (resting) { const m = MENU[e.code]; if (e.code === 'KeyP') setPaused(false); else if (m) press(m); return; }
  if (lift && !paused && ['Enter', 'NumpadEnter', 'Space', 'KeyB', 'Backspace', 'Escape', 'Numpad5', 'Numpad8'].includes(e.code)) return lift.skip();
  if (opening && !paused) { if (e.code === 'KeyP') togglePause(); else if (e.code === 'Escape' || e.code === 'Enter') { if (!opening.ask(true) && e.code === 'Escape') togglePause(); } else if (e.code === 'KeyB' || e.code === 'Space' || e.code === 'Backspace' || device === 'celular') opening.ask(false); return; }
  if (mode === 'demo') return showMenu('inicio');
  if (mode === 'menu') { const m = MENU[e.code]; if (e.code === 'KeyG') dial(1); else if (m) press(m); return; }
  if (photo) {
    if (photo.key(e.code, true)) return;
    const act = ({ Enter: 'shoot', NumpadEnter: 'shoot', Space: 'shoot', KeyC: 'tone', KeyT: 'plate', Escape: 'back', Backspace: 'back', KeyO: 'back', KeyP: 'back' } as const)[e.code as 'Enter'];
    tellPhoto();
    return act && photoKey(act);
  }
  if (e.code === 'KeyO') return openPhoto();
  if (e.code === 'KeyP' || (e.code === 'Escape' && !watching)) return togglePause();
  if (onLens() && director && race && !paused && /^Digit[1-8]$/.test(e.code)) { const c = Director.list(race)[Number(e.code[5]) - 1]; if (c) director.pick(c); return; }
  if (ride && !paused && air !== 'grande') {
    if (sheet && (e.code === 'Enter' || e.code === 'Space') && chart.aim) { e.preventDefault(); return pinAt(...chart.aim); }
    if (!sheet && SIGN_KEYS[e.code]) return sing(SIGN_KEYS[e.code]!);
    if (e.code === 'KeyR') return;
  }
  if (watching) { const m = e.code === 'KeyB' ? 'back' : e.code === 'KeyC' ? 'ok' : e.code === 'KeyX' ? 'right' : MENU[e.code]; if (m) remote(m); return; }
  if (lesson && !paused && e.code === 'Enter') return lesson.skip();
  if (e.code === 'KeyC' || e.code === 'KeyV') return nextView();
  if (e.code === 'KeyR') return rescue();
  if (e.code === 'KeyT') return openSheet(!sheet);
  if (e.code === 'KeyG') return turnDial();
  if (e.code === 'KeyB') return openTv(NEXT[air]);
  if (e.code === 'KeyX' && director && race) return director.follow(race, 1);
  if (e.code === 'KeyE') return shiftGear(1);
  if (e.code === 'KeyQ') return shiftGear(-1);
  if (KEYS[e.code]) held.set(e.code, KEYS[e.code]!);
});
addEventListener('keyup', (e) => { if (e.code === 'KeyH') talkKey = false; held.delete(e.code); photo?.key(e.code, false); duo?.key(e, false); });
addEventListener('blur', () => { talkKey = talkTap = false; voice?.talk(false); held.clear(); photo?.release(); duo?.blur(); });
addEventListener('pointerdown', (e) => {
  wake();
  idle = 0;
  if (e.pointerType !== 'touch' && mode === 'demo') return showMenu('inicio');
  if (e.pointerType === 'touch') { byHand(true); if (screenTap(e)) return; }
  else if (ride && mode === 'race' && !paused && e.button === 0) { const t = e.target as Element | null; if (t?.id === 'hud-big') pinOn(e); else if (sheet || t?.closest?.('#hud-chart')) openSheet(!sheet); return; }
  if (mode === 'race' && !resting && e.button === 0) held.set('clic', 'fix');
});
// En un celular el navegador solo deja prender el sonido cuando el dedo se levanta.
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { held.delete('clic'); if (fingers && e === 'pointerup') wake(); });
// ---- Los dedos en la pantalla (D-179) ----
function byHand(on: boolean): void {
  if (on && (half || duo)) return;
  if (on) device = 'celular';
  if (on === fingers) return;
  fingers = on;
  document.body.classList.toggle('fingers', on);
  if (!on) thumbs.release();
  told = null;
  faceUp();
  if (mode === 'menu' || resting) refresh();
}
/** Qué controles tocan ahora. */
function faceUp(): void {
  const to: Face = !fingers || film || logo || loading || waiting ? 'no' : photo ? 'photo' : mode === 'menu' || resting ? 'menu' : mode !== 'race' || paused ? 'no' : opening || lift ? 'opening' : watching || air === 'grande' ? 'tv' : ride ? 'copi' : 'race';
  thumbs.show(to);
  const back = to === 'menu' && screen === 'inicio' && !toRaster;
  if (seen.get('th-back') !== String(back)) { seen.set('th-back', String(back)); thumbs.el.classList.toggle('home', back); }
}
/** Dónde cayó el dedo o el mouse dentro de la carta grande. */
const pinOn = (e: PointerEvent): void => { const c = $('hud-big'); pinAt(e.offsetX / c.clientWidth, e.offsetY / c.clientHeight); };
/** Un toque en la pantalla, por fuera de los botones. Dice si ya sirvió para algo. */
function screenTap(e: PointerEvent): boolean {
  if (film) return true;
  if (mode === 'demo') { showMenu('inicio'); return true; }
  if (lift && !paused) { lift.skip(); return true; }
  if (opening && !paused && mode === 'race') { opening.ask(false); return true; }
  if (photo) { drag.set(e.pointerId, [e.clientX, e.clientY]); return true; }
  if (ride && mode === 'race' && !paused && (e.target as Element | null)?.id === 'hud-big') { pinOn(e); return true; }
  if (mode === 'race' && !paused && (e.target as Element | null)?.closest?.('#hud-chart, #hud-sheet')) { openSheet(!sheet); return true; }
  if (mode === 'race' && sheet) { openSheet(false); return true; }
  return lesson !== null && !paused && !!(e.target as Element | null)?.closest?.('#hud-lesson small') && (lesson.skip(), true);
}
/** En la foto: un dedo da la vuelta y sube; dos acercan. */
const drag = new Map<number, [x: number, y: number]>();
addEventListener('pointermove', (e) => {
  const at = drag.get(e.pointerId);
  if (!at || !photo) return;
  const other = [...drag].find(([id]) => id !== e.pointerId)?.[1], now: [number, number] = [e.clientX, e.clientY];
  if (other) photo.pinch(Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(20, Math.hypot(at[0] - other[0], at[1] - other[1])));
  else photo.drag((now[0] - at[0]) / innerHeight, (now[1] - at[1]) / innerHeight);
  drag.set(e.pointerId, now);
});
for (const e of ['pointerup', 'pointercancel'] as const) addEventListener(e, (p) => drag.delete(p.pointerId));
function onTap(t: Tap): void {
  if (t === 'pause') return togglePause();
  if (t === 'back') return screen === 'inicio' && !resting ? window.parent.postMessage({ raster: 'salir' }, '*') : press('back');
  if (t === 'view') return nextView();
  if (t === 'rescue') return rescue();
  if (t === 'skip') { if (lift) return lift.skip(); if (opening && !opening.ask(true)) toast('La primera vez se ve completa'); return; }
  if (t === 'shoot' || t === 'tone' || t === 'plate') return photoKey(t);
  if (t === 'close') return closePhoto();
  if (watching) return remote(({ prev: 'left', next: 'right', cam: 'ok', off: 'back' } as const)[t]);
  if (t === 'off') return openTv('no');
  if (!director || !race) return;
  if (t === 'cam') director.next(race); else director.follow(race, t === 'prev' ? -1 : 1);
}
/** Segundos acelerando sin moverse: ahí sale el botón de volver a la vía. */
let stuck = 0;
function onPad(pad: string, button: PadButton, pressed: boolean): void {
  if (duo) { if (pad !== 'r') duo.pad(Number(pad), button, pressed); return; }
  const id = `${pad}:${button}`;
  idle = 0;
  if (film) { device = 'mando'; byHand(false); return film.pad(button, pressed); }
  if (!pressed) { held.delete(id); return; }
  byHand(false);
  device = 'mando';
  wake();
  if (logo) return logo();
  if (mode === 'demo') return showMenu('inicio');
  if (mode === 'menu' || resting) { const m = PADMENU[button]; if (m) press(m); else if (button === 'start') { if (resting) setPaused(false); else toRaster?.(); } return; }
  if (lift && !paused && (button === 'a' || button === 'b' || button === 'start')) return lift.skip();
  if (opening && !paused) { if (button === 'start') { if (!opening.ask(true)) togglePause(); } else if (button === 'b' || button === 'a') opening.ask(false); return; }
  if (photo) { const act = ({ a: 'shoot', x: 'tone', y: 'plate', b: 'back', start: 'back' } as const)[button as 'a']; tellPhoto(); return act && photoKey(act); }
  if (button === 'start') return togglePause();
  if (ride && !paused && air !== 'grande') {
    if (button === 'y') return nextView();
    if (button === 'x' || (button === 'b' && sheet)) return openSheet(!sheet);
    if (button === 'b') return openTv(NEXT[air]);
    if (sheet) { if (button === 'a' && chart.aim) pinAt(...chart.aim); else { const to = ({ up: 'gas', down: 'brake', left: 'left', right: 'right' } as const)[button as 'up']; if (to) held.set(id, to); } return; }
    const s = SIGNS.find((q) => SAY[q].pad === button);
    if (s) sing(s);
    return;
  }
  if (ride && !paused) { if (button === 'b' || button === 'down') openTv('no'); else if (button === 'y') nextView(); else if ((button === 'left' || button === 'right') && race) director?.follow(race, button === 'left' ? -1 : 1); return; }
  if (watching) { const m = button === 'y' ? 'ok' : PADMENU[button]; if (m) remote(m); return; }
  if (button === 'y') return nextView();
  if (button === 'select') return lesson && !paused ? lesson.skip() : rescue();
  if (settings.padGears === 'manual') {
    const up = byTriggers() ? 'rt' : 'rb', down = byTriggers() ? 'lt' : 'lb';
    if (button === up) return shiftGear(1);
    if (button === down) return shiftGear(-1);
    // Con los gatillos ocupados en los cambios, X frena y RB queda de nitro.
    if (byTriggers() && button === 'x') { held.set(id, 'brake'); return; }
  }
  if (PADS[button]) held.set(id, PADS[button]!);
}
addEventListener('raster-profile', (e) => { const v = (e as CustomEvent<{ name?: string } | null>).detail; badge = v?.name ? cleanName(String(v.name)) : ''; link?.dress(who()); refresh(); });
addEventListener('raster-pad', (e) => { const d = (e as CustomEvent<{ button: PadButton; pressed: boolean }>).detail; onPad('r', d.button, d.pressed); });
/** Dentro de RASTER los botones llegan por RASTER, sin decir de cuál mando; para dos hay que leerlos aquí. */
let pads2: Pads | null = null;
if (!inRaster && !half) pads2 = new Pads({ onButton: (n, b, p) => onPad(String(n), b, p) });
function openDuo(): void {
  pads2 ??= new Pads({ onButton: (n, b, p) => { if (duo) onPad(String(n), b, p); } });
  link?.leave(); link = null; cast?.leave(); cast = null;
  sound?.music(0);
  duo = new Duo(newCode(), toRaster, () => { duo = null; last = performance.now(); sound?.music(0.28); showMenu('amigos'); });
}
function nextView(): void {
  if (director && race && air === 'grande') return director.next(race);
  settings.view = (settings.view + 1) % VIEWS.length;
  stage.view = VIEWS[settings.view]!;
  save();
}
function rescue(): void {
  if (race && !paused && race.time > 0 && race.racers[0]!.down <= 0 && !race.racers[0]!.sos && !race.over) { back(race, 0); reel?.rescued(); }
}
/** La carta grande de la Travesía. No pausa: mirarla cuesta. */
let sheet = false, cross = false, pads = 0;
function openSheet(on: boolean): void {
  if (on && race?.tale?.blind) toast('Sin señal: la carta no carga', 'bad');
  sheet = on && !race?.tale?.blind && !!race?.trek && mode === 'race';
  $('hud-sheet').hidden = !sheet;
}
// ---- La transmisión en vivo ----
/** Cruceta abajo o B: primero en una esquina, después en toda la pantalla, y a la tercera se quita. */
type Air = 'no' | 'mini' | 'grande';
const NEXT: Record<Air, Air> = { no: 'mini', mini: 'grande', grande: 'no' };
let air: Air = 'no', small: Renderer | null = null, shown = -1, picture = false, retry = 0;
let director: Director | null = null, talk: Talk | null = null, said: Line | null = null, aired = 0;
/** El director del recuadro: mientras se está en la cabina, sigue la carrera por su lado. */
let roving: Director | null = null;
const panel = new TvPanel();
/** En los primeros segundos del rally y de la travesía, el HUD dice con qué se ve la transmisión. Quien ya la abrió en esa etapa no lo ve más. */
const TELL = [1, 10] as const;
let toldTv: Race | null = null;
function tellTv(r: Race): void {
  const on = !!r.trek && mode === 'race' && !fingers && !half && !ride && !lesson && air === 'no' && toldTv !== r && !r.racers[0]!.out && r.time > TELL[0] && r.time < TELL[1];
  if ($('hud-live').hidden === on) $('hud-live').hidden = !on;
  if (on) put('live-key', device === 'mando' ? 'Cruceta abajo' : 'B');
}
/** Abre o cierra la televisión. La carrera sigue: el carro propio hace lo que diga su dueño, y si nadie lo maneja se queda quieto. */
function openTv(to: Air): void {
  if (to !== 'no' && (!race || mode === 'menu')) return;
  if (to === air) return;
  if (race) toldTv = race;
  const on = to !== 'no', was = air;
  air = to;
  stage.tv = null;
  panel.mini = to === 'mini';
  $('hud').classList.toggle('off', to === 'grande');
  sound?.music(to === 'grande' ? 0 : on ? 0.2 : 0.34);
  if (sound) sound.ear = null;
  shown = -1; picture = false; retry = 0; roving = null;
  panel.tuning = false;
  // De la pantallita a la grande sigue el mismo programa.
  if (on && was !== 'no') { aired = 0; return openSheet(false); }
  director = on ? new Director(Math.floor(Math.random() * 1e6)) : null;
  talk = on ? new Talk(Math.floor(Math.random() * 1e6)) : null;
  said = null; aired = 0;
  stage.talking = -1;
  if (!on && !voices.on) quiet();
  panel.show(on ? race : null);
  if (!on) return;
  talk!.voiced = heard();
  talk!.open(race!);
  // Antes de la salida abre en la cabina, si hay. Con la carrera andando, de una con el que va ganando.
  const desk = race!.time < 1 && Director.list(race!).includes('estudio');
  lensed = -1;
  director!.cutTo(race!, desk ? 'estudio' : 'helicoptero', desk ? 0 : byRank(race!)[0]!, desk ? 5.2 : 6.5);
  followCue();
}
/** El último corte que se le contó a la sala. */
let lensed = -1;
/** La grabación está lista y hay por dónde oírla. */
const heard = (): boolean => settings.voice && !muted && !!sound && !!voiceTape() && audio?.state === 'running';
function airTime(r: Race, dt: number): void {
  aired += dt;
  const d = director!, cuts = d.cuts;
  talk!.voiced = heard(); talk!.hush = voices.on;
  talk!.step(r, d.tv.who, dt);
  if (talk!.hot) { d.hot(r, talk!.hot); talk!.hot = null; }
  d.roomy = air === 'grande';
  const tv = d.step(r, stage.heli, dt);
  if (tv.aside !== 'carrera') roving = null;
  else {
    if (!roving) { roving = new Director(Math.floor(Math.random() * 1e6)); roving.field = true; roving.cutTo(r, 'helicoptero', byRank(r)[0]!, 4); shown = -1; picture = panel.feed = false; }
    roving.step(r, stage.heli, dt);
  }
  stage.tv = air === 'grande' ? tv : null;
  if (d.cuts !== cuts) talk!.cut(r, d.tv.cam, d.tv.who, d.tv.aside);
  // Quien lleva la transmisión: cada corte suyo, a mano o del director, es el que ven los demás.
  if (d.cuts !== lensed && onLens() && r.time > -3) { lensed = d.cuts; link!.send({ t: 'toma', cam: d.tv.cam, who: r.racers[d.tv.who]?.id ?? 0 }); }
  const l = talk!.now;
  if (tv.aside && tv.aside !== 'carrera' && l && (tv.aside !== 'tabla' || l.board)) d.wait();
  // La voz del equipo queda para cuando las grabaciones no se pudieron cargar.
  if (l !== said) { said = l; if (l) { if (l.clips && heard()) { utter(l.clips, l.who < 2 ? { seat: l.who as 0 | 1 } : {}); const then = talk!.next?.clips; if (then) void bits(audio!, then).catch(() => {}); } else { quiet(); if (settings.voice && !muted && voiceLost()) speak(l); } } }
  // En la cabina, el primer asiento es el de ella.
  stage.talking = l ? 1 - l.who : -1;
  const e = d.tv.eye, q = d.tv.look, far = Math.hypot(q[0] - e[0], q[2] - e[2]) || 1;
  if (sound && air === 'grande') sound.ear = { x: e[0], y: e[1], z: e[2], fx: (q[0] - e[0]) / far, fz: (q[2] - e[2]) / far };
  const pad = device === 'mando';
  panel.draw(r, d, { line: l, clock: clockText(Math.max(0, r.time)), live: true, speed: '', by: lensBy(), side: { photo: (n) => { const l = photosOf(r.track.map.id); return l[n % l.length]!; }, map: (c) => chart.air(c, r, d.tv.who) }, help: mode === 'demo' ? toPlay() : onLens() && !fingers ? (pad ? `${btn('Y')}: cámara · Cruceta a los lados: carro · Arriba: automática · ${btn('B')}: volver a la sala` : '1 a 8: cámara · Flechas: carro · Arriba: automática · Escape: volver a la sala') : aired >= 12 || fingers ? '' : watching ? `${pad ? btn('B') : device === 'celular' ? 'Abajo' : 'Escape'}: ${show ? 'salir' : r.racers[0]!.out ? 'volver a la carpa' : 'ver tu resultado'} · ${pad || device === 'celular' ? `${pad ? btn('A') : 'A'}: cámara · A los lados: carro` : 'Enter: cámara · Flechas: carro'}` : (pad ? `Cruceta abajo: quitar · ${btn('Y')}: cámara · Cruceta a los lados: carro` : 'B: quitar · C: cámara · X: carro') });
}
// ---- En la carpa ----
/** Quien queda fuera espera en su carpa mientras la carrera sigue; desde ahí puede ver la transmisión. */
let tent = false, watching = false, calm = 0;
/** Carrera de otros: este equipo solo la mira. `ended`: la sala ya la dio por terminada. */
let show = false, ended = false;
/** Con quién va este equipo de copiloto; 0 = con nadie. La carrera se mira, pero desde adentro de ese carro (D-193). */
let ride = 0;
/** La toma que puso quien lleva la transmisión. */
let cue: { cam: Cam; who: number } | null = null;
/** Este equipo lleva las cámaras que ven los demás. */
const onLens = (): boolean => show && !ride && link?.mine?.post === 'tele';
const lensBy = (): string => link?.crew.find((m) => m.post === 'tele' && m.on && m.id !== link!.id)?.name ?? '';
/** A dónde se vuelve al dejar una carrera ajena: el público, a su pantalla; los de la sala, a la sala. */
const hall = (): string => (link?.watch ? 'publico' : 'sala');
function followCue(): void {
  if (!director || !race) return;
  const n = cue ? race.racers.findIndex((a) => (a.id ?? link?.id) === cue!.who) : -1;
  if (cue && n >= 0) { if (director.cam === null && director.who === null) director.lead(race, cue.cam, n); }
  else if (director.led) director.pick(null);
}
/** El piloto quedó fuera, llegó o se fue: su copiloto sigue la carrera por televisión. */
function getOff(): void {
  ride = 0; watching = true;
  held.clear();
  openSheet(false);
  document.body.classList.remove('riding');
  $('hud').hidden = false;
  openTv('grande');
}
/** El copiloto canta. Con la carta abierta, las flechas mueven la mira. */
function sing(s: Sign): void {
  if (!ride || paused || !race || race.time < -3.4) return;
  const now = performance.now();
  if (now - sung < CALM + 20) return;
  sung = now;
  link?.send({ t: 'sena', s });
  callboard.show(s, true);
  sound?.call(s);
}
let sung = 0;
/** Marca un punto de la carta grande para el piloto. Si ya estaba ahí, lo quita. */
function pinAt(u: number, v: number): void {
  if (!ride || !race?.trek || u < 0 || v < 0 || u > 1 || v > 1) return;
  const at = chart.spot(u, v), off = chart.mark && Math.hypot(chart.mark[0] - at[0], chart.mark[1] - at[1]) < 160;
  chart.mark = off ? null : at;
  link?.send({ t: 'marca', at: chart.mark });
  sound?.tick(off ? 'no' : 'entra');
}
/** Con la carta abierta, las flechas o el stick llevan la mira. */
function moveAim(dt: number): void {
  chart.aim = ride && sheet && !fingers ? (chart.aim ?? [0.5, 0.5]) : null;
  if (!chart.aim) return;
  const on = new Set(held.values()), p = myPads()[0], stick = (i: number): number => { const v = p?.axes[i] ?? 0; return Math.abs(v) > 0.2 ? v : 0; };
  const x = (on.has('right') ? 1 : 0) - (on.has('left') ? 1 : 0) + stick(0), y = (on.has('brake') ? 1 : 0) - (on.has('gas') ? 1 : 0) + stick(1);
  chart.aim = [clamp(chart.aim[0] + x * dt * 0.45, 0.01, 0.99), clamp(chart.aim[1] + y * dt * 0.45, 0.01, 0.99)];
}
const callboard = new SignBoard((s) => { wake(); sing(s); });
/** De los demás carros, esto no se le cuenta a un copiloto. */
const OTHERS = new Set<RaceEvent['type']>(['hito', 'meta', 'choque', 'gasolina', 'puesto', 'recoge', 'roce', 'derrape', 'salto', 'pincha', 'reparado']);
/** Lo que solo le suena a quien maneja. */
const MINE = new Set<RaceEvent['type']>(['puesto', 'recoge', 'roce', 'hito', 'derrape', 'gasolina']);
/** Se apaga el televisor: a la carpa, o a la lista de carreras. */
const offAir = (): void => (!show ? showMenu('fin') : link && !link.watch ? showMenu('sala') : leave());
function toTent(): void {
  tent = true; watching = false; calm = 0;
  stage.home = true;
  park(race!, 0);
}
function watch(): void {
  if (!race || !tent) return;
  held.clear();
  mode = 'race'; watching = true;
  document.body.classList.add('racing');
  $('menu').hidden = true;
  put('menu-help', '');
  $('hud').hidden = false;
  if (air === 'no') sound?.tune(lookOf(race.track.map.id), race.seed);
  openTv('grande');
}
/** El control remoto: a los lados cambia de carro, A cambia de cámara, arriba le devuelve el mando al director y B vuelve a la carpa. */
function remote(m: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'): void {
  if (paused) { if (m === 'back') togglePause(); return; }
  if (show && !director) { if (m === 'back' || m === 'down') offAir(); return; }
  if (!race || !director || m === 'back' || m === 'down') return offAir();
  if (m === 'ok') director.next(race);
  else if (m === 'up') { director.who = null; director.pick(null); followCue(); }
  else director.follow(race, m === 'left' ? -1 : 1);
}
/** Botones de la mano y, si el mando los trae, stick y gatillos con recorrido. */
function readInput(dt: number): CarInput {
  const inp = noInput(), on = new Set(held.values());
  // Mirar atrás: desde afuera la cámara da la vuelta; desde la cabina, los ojos van al retrovisor.
  stage.aim = on.has('behind') ? Math.PI : 0;
  let press = 0;
  let want = (on.has('left') ? 1 : 0) - (on.has('right') ? 1 : 0), fine = false, up = false;
  inp.gas = on.has('gas') ? 1 : 0;
  inp.brake = on.has('brake') ? 1 : 0;
  for (const p of half ? half.pads() : (navigator.getGamepads?.() ?? [])) {
    if (!p || p.mapping !== 'standard') continue;
    const x = p.axes[0] ?? 0, a = Math.max(0, (Math.abs(x) - 0.1) / 0.9);
    if (a > 0) { want = -Math.sign(x) * a ** 1.35; fine = true; }
    if (a > 0) device = 'mando';
    // Stick derecho: se mira hacia donde apunta. A los lados, a los lados; hacia abajo, atrás.
    const rx = p.axes[2] ?? 0, ry = p.axes[3] ?? 0, push = Math.hypot(rx, ry);
    if (push > 0.25) { stage.aim = Math.atan2(-rx, -ry) * clamp((push - 0.25) / 0.6, 0, 1); device = 'mando'; }
    // Se lee la cruceta directa: el stick también llega como arriba, y ese no abre la carta.
    if (p.buttons[12]?.pressed) up = true;
    for (const [i, b] of [13, 14, 15, 11].entries()) if (p.buttons[b]?.pressed) press |= 1 << i;
    // Los dos sticks hundidos a la vez: la cámara de fotos. Con el izquierdo abajo, el derecho no cambia la radio.
    if (p.buttons[10]?.pressed && press & 8) press = (press & ~8) | 16;
    if (byTriggers()) continue;
    inp.gas = Math.max(inp.gas, p.buttons[7]?.value ?? 0);
    const lt = p.buttons[6]?.value ?? 0;
    if (lt > 0.04) inp.brake = Math.max(on.has('brake') && lt < 0.5 ? lt : inp.brake, lt);
  }
  if (up && !cross) openSheet(!sheet);
  cross = up;
  // Cruceta abajo: la transmisión. Con ella abierta, los lados cambian de carro en vez de girar.
  const hit = press & ~pads;
  pads = press;
  const big = air === 'grande';
  if (big && press & 6 && !fine) want = 0;
  if (hit & 16) { device = 'mando'; openPhoto(); }
  if (hit & 8) turnDial();
  if (hit & 1) openTv(NEXT[air]);
  else if (big && director && race && hit & 6) director.follow(race, hit & 2 ? -1 : 1);
  inp.nitro = on.has('nitro');
  inp.hand = on.has('hand');
  if (fingers) {
    if (thumbs.steer !== null) { want = thumbs.steer; fine = true; }
    if (thumbs.feet.has('gas')) inp.gas = 1;
    if (thumbs.feet.has('brake')) inp.brake = 1;
    if (thumbs.feet.has('nitro')) inp.nitro = true;
    if (thumbs.feet.has('hand')) inp.hand = true;
    const me = race?.racers[0];
    stuck = me && race!.time > 0 && !me.out && me.down <= 0 && inp.gas && Math.abs(me.car.speed) < 1.2 ? stuck + dt : Math.max(0, stuck - dt * 0.6);
    const show = String(stuck > 1.6);
    if (stuck > 3) stuck = 3;
    if (seen.get('th-stuck') !== show) { seen.set('th-stuck', show); thumbs.el.classList.toggle('stuck', show === 'true'); }
  }
  // Taller: F o el clic. En el mando es X y en el celular el nitro, que parado no sirve para otra cosa.
  // En plena ruta hay que estar ya parado: ahí ese botón o un clic perdido no pueden frenar el carro.
  const k = race?.trek, v = Math.abs(race?.racers[0]!.car.speed ?? 0), here = !k?.field || k.stop > 0 || (v < 2 && !inp.gas), slow = !!k?.near && here && (k.stop > 0 || v < 14);
  inp.fix = [...held].some(([q, w]) => w === 'fix' && (q !== 'clic' || here)) || (slow && [...held.keys()].some((q) => q.endsWith(':x') || q === 'Numpad8')) || (slow && fingers && thumbs.feet.has('nitro'));
  // Con el celular, acelerar y frenar a la vez es el freno de mano.
  if (device === 'celular' && !fingers && inp.gas && inp.brake) { inp.hand = true; inp.brake = 0; }
  steer = easeSteer(steer, want, fine, dt);
  inp.steer = steer;
  lever = inp.hand;
  if (race) brakeOrDrift(race.racers[0]!.car, inp);
  // La primera vez que el freno derrapa solo se dice por qué: parece un error si nadie lo explica.
  if (inp.hand && !lever && mode === 'race' && !lesson && !store.get('frenos')) { store.set('frenos', 'si'); toast('Girando, el freno derrapa', '', 3500); }
  return inp;
}

// ---- Pausa y avisos de RASTER ----
// ---- La cámara de fotos (D-170) ----
let photo: Photo | null = null, saving = false;
const CAMERA = '<svg viewBox="0 0 48 36" aria-hidden="true"><path fill-rule="evenodd" d="M15 5L18 0H30L33 5H43Q48 5 48 10V31Q48 36 43 36H5Q0 36 0 31V10Q0 5 5 5ZM24 10A10 10 0 1 0 24 30A10 10 0 1 0 24 10ZM24 14.5A5.5 5.5 0 1 1 24 25.5A5.5 5.5 0 1 1 24 14.5Z"/></svg>';
$('hud-cam').innerHTML = `${CAMERA}<span></span>`;
$('hud-dial').innerHTML = '<svg viewBox="0 0 48 36" aria-hidden="true"><path fill-rule="evenodd" d="M10 0L34 7H43Q48 7 48 12V31Q48 36 43 36H5Q0 36 0 31V12Q0 7 5 7H22L9 3ZM15 13A9 9 0 1 0 15 31A9 9 0 1 0 15 13ZM29 13V17H43V13ZM29 22V26H43V22Z"/></svg><span></span>';
/** Con qué se abre cada cosa, según lo que se tenga en la mano. */
let told: string | null = null;
function chips(): void {
  if (told === device) return;
  told = device;
  const pad = device === 'mando', [cam, dialer] = [$('hud-cam'), $('hud-dial')];
  cam.lastElementChild!.textContent = pad ? 'L3 + R3' : 'O';
  dialer.lastElementChild!.textContent = pad ? 'R3' : 'G';
  dialer.hidden = !!half?.n || device === 'celular';
  cam.hidden = !!half || !canSave() || fingers;
}
$('hud-dial').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); wake(); turnDial(); });
$('hud-cam').hidden = !!half || !canSave();
$('hud-cam').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); wake(); openPhoto(); });
/** Congela la carrera y suelta la cámara. Con amigos la carrera no se puede detener: ahí la foto sale de una vez, desde donde se está mirando. */
function openPhoto(): void {
  if (!race || mode !== 'race' || opening || watching || show || loading || photo) return;
  if (!canSave()) return toast('En la app de Android todavía no se pueden guardar fotos', 'bad');
  if (race.net) return void shoot();
  restAfter = resting;
  const c = race.racers[0]!.car, t = race.track, m = new Float64Array(9);
  axes(c, m);
  openSheet(false);
  setPaused(true, false);
  photo = new Photo([c.x, c.y, c.z], Math.atan2(m[6]!, m[8]!) + 2.5, (x, z) => Math.max(gridHeight(t, x, z), t.waterY));
  document.body.classList.add('photo');
  tellPhoto();
}
function closePhoto(): void {
  if (!photo) return;
  photo = null;
  stage.tv = null;
  canvas.style.filter = '';
  document.body.classList.remove('photo');
  const again = restAfter && mode === 'race';
  restAfter = false;
  setPaused(again);
}
function tellPhoto(): void {
  if (!photo) return;
  canvas.style.filter = TONES[photo.tone]![1];
  $('photo').classList.toggle('plate', photo.plate);
  const pad = device === 'mando', k = (a: string, b: string): string => `<b>${pad ? a : b}</b>`;
  $('photo-help').innerHTML = `<span>${k(btn('A'), 'Enter')} tomar</span><span>${k('Stick izquierdo', 'Flechas')} girar</span><span>${k(`${btn('LT')} ${btn('RT')}`, 'Q E')} acercar</span><span>${k('Stick derecho', 'Z X · R F')} lente y altura</span><span>${k(btn('X'), 'C')} tono: ${TONES[photo.tone]![0]}</span><span>${k(btn('Y'), 'T')} placa: ${photo.plate ? 'sí' : 'no'}</span><span>${k(btn('B'), 'Escape')} volver</span>`;
}
function photoKey(act: 'shoot' | 'tone' | 'plate' | 'back'): void {
  if (!photo) return;
  if (act === 'shoot') return void shoot();
  if (act === 'back') return closePhoto();
  if (act === 'tone') photo.tone = (photo.tone + 1) % TONES.length; else photo.plate = !photo.plate;
  sound?.tick('mueve');
  tellPhoto();
}
/** Dibuja un cuadro grande, una calidad por encima de la que se juega, y lo guarda. No salta hasta Alta: en un equipo sencillo prepararla congela el juego más de diez segundos. */
async function shoot(): Promise<void> {
  if (saving || !race) return;
  saving = true;
  // Primero se avisa, y se deja pintar el aviso: la primera foto se demora.
  if (photo) { $('photo-help').innerHTML = '<span>Revelando la foto</span>'; await new Promise((ok) => setTimeout(ok, 60)); }
  if (!race) { saving = false; return; }
  try {
    const r = race, me = r.racers[0]!, copy = document.createElement('canvas'), order = Object.keys(PRESETS) as Preset[], now = preset();
    const w = 1920, h = Math.round((w * innerHeight) / innerWidth / 2) * 2;
    if (photo) stage.tv = photo.tv();
    const best = order[clamp(order.indexOf(now) + 1, order.indexOf('media'), Math.max(order.indexOf('alta'), order.indexOf(now)))]!;
    if (!r.net) renderer.setQuality(PRESETS[best]);
    canvas.width = copy.width = w; canvas.height = copy.height = h;
    // Dos veces: hay efectos que miran el cuadro anterior.
    for (let i = 0; i < 2; i++) renderer.draw(stage.shot(r, 0, clock, { ghost, at: r.time }), stage.particles, w, h);
    copy.getContext('2d')!.drawImage(canvas, 0, 0);
    applyQuality();
    sound?.tick('entra');
    const box = $('photo-flash');
    box.replaceChildren();
    if (!settings.calm) box.animate([{ background: '#fff' }, { background: '#fff0' }], { duration: 380, easing: 'ease-out' });
    const done = await develop(copy, photo?.tone ?? 0, !photo || photo.plate ? { title: r.track.map.name, detail: `${carById(me.car.spec.id).name} · ${myName()} · ${Math.round(Math.abs(me.car.speed) * 3.6)} km/h` } : null);
    const ok = await keep(done);
    // La copia de papel que cae en la esquina.
    const small = document.createElement('canvas'), note = document.createElement('p'), card = document.createElement('figure');
    small.width = 480; small.height = Math.round((480 * done.height) / done.width);
    small.getContext('2d')!.drawImage(done, 0, 0, small.width, small.height);
    note.textContent = ok ? 'Foto guardada en Descargas' : 'No se pudo guardar la foto';
    card.append(small, note);
    box.append(card);
    setTimeout(() => card.remove(), 3600);
  } finally { saving = false; tellPhoto(); }
}
/** La pausa del juego (D-172): se ve el menú encima de la carrera. `restAfter`: al cerrar la cámara de fotos se vuelve a ella. */
let resting = false, restAfter = false, byRaster = false;
/** Las pantallas del menú que se pueden abrir sin salir de la carrera. */
const ALIAS: Record<string, string> = { ajustes: 'control', controles: 'control' };
const OVER = new Set(['pausa', 'control', 'graficos', 'efectos', 'sonido']);
/** Solo dentro de RASTER: abre su menú de pausa. */
const toRaster = half ? half.raster : inRaster ? (): void => window.parent.postMessage({ raster: 'pausa', menu: true }, '*') : null;
/** `menu`: con el menú de la pausa. Sin él, la carrera solo se congela. */
/** Lo que se hizo en la última carrera, para verla otra vez, y lo que valió la pena (D-194). Se borra al empezar otra. */
let reel: Reel | null = null, moments = new Moments(), film: FilmRoom | null = null;
const filmRow = (): Row[] => (!half && reel && reel.seconds > 5 ? [{ name: 'Ver repetición', tip: canFilm() && canSave() ? 'Con las cámaras de la transmisión, en cámara lenta, y el trozo que quieras guardado como video.' : 'Con las cámaras de la transmisión y en cámara lenta.', go: openFilm }] : []);
/** La carrera con amigos que está corriendo. Viendo una repetición no hay: `race` es la de la cinta. */
const netRace = (): Race | null => (!film && race?.net ? race : null);
/** Le pasa algo a esa carrera desde la sala. Si se está grabando, queda en la cinta. */
const befall = (act: Fate): void => { const r = netRace(); if (!r) return; if (reel?.race === r) reel.tell(act); else act(r); };
function openFilm(): void {
  if (!reel || film || loading) return;
  const was = race, from = screen, at = row, name: Record<string, string> = { a: 'A', b: 'B', x: 'X', y: 'Y', up: 'Arriba', down: 'Abajo', start: 'Start', select: 'Select' }, map = reel.race.track.map.id;
  stage.load(reel.race.track);
  stage.tv = null;
  document.body.classList.add('film');
  sound?.tune(lookOf(map), seed); sound?.music(0.34);
  film = new FilmRoom(reel, moments, {
    stage, canvas, look: lookOf(map), mute: MINE,
    sound: () => (audio?.state === 'running' ? sound : null),
    glyph: (b) => btn(name[b] ?? b.toUpperCase()),
    device: () => (fingers ? 'dedos' : device === 'mando' ? 'mando' : 'teclado'),
    show(r) { race = r; },
    draw(r, tv, dt, w, h) {
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      clock += dt;
      stage.tv = tv;
      renderer.draw(stage.shot(r, dt, clock, { at: r.time }), stage.particles, w, h);
    },
    size: () => renderer.fit(innerWidth, innerHeight, pace.scale),
    // Para el video se dibuja sin afán: nunca por debajo de Media.
    rich(on) { if (!on) return applyQuality(); const l = Object.keys(PRESETS) as Preset[], q = PRESETS[l[Math.max(l.indexOf('media'), l.indexOf(preset()))]!]; renderer.setQuality(q); stage.particles.amount = q.grains; },
    close() {
      film!.el.remove();
      film = null;
      document.body.classList.remove('film');
      race = was;
      stage.tv = null;
      if (sound) { sound.ear = sound.look = null; }
      stage.reset();
      sound?.music(0.28); sound?.tune('ciudad', 3);
      last = performance.now();
      // Mientras la veía pudo caerse la sala.
      if (from === 'sala' && !link) showMenu('amigos'); else showMenu(from, at);
    },
  });
  document.body.append(film.el);
}
function setPaused(on: boolean, menu = on): void {
  if (!on && photo) return closePhoto();
  paused = on;
  opening?.pause(on);
  held.clear();
  const was = resting;
  resting = on && menu;
  document.body.classList.toggle('resting', resting);
  if (resting) rest('pausa', 0); else if (was && mode === 'race') { $('menu').hidden = true; help(); }
  if (on && !race?.net) sound?.update(null, audio!.currentTime, false);
}
/** Pone una pantalla del menú encima de la carrera, sin tocarla. */
function rest(id: string, at: number): void {
  const on = rows[row];
  if (screen !== id && on) left[screen] = on.name;
  screen = id;
  $('menu').hidden = false;
  rows = SCREENS[id]!.rows();
  row = clamp(at, 0, rows.length - 1);
  paintMenu();
}
function togglePause(): void {
  if (photo) return closePhoto();
  if (mode !== 'race' || !race) return;
  // Una carrera ajena no se puede detener.
  if (show && !ride) return toRaster?.();
  setPaused(!paused);
}
/** Deja la carrera. `redo`: y la vuelve a empezar desde la salida. */
function abandon(redo = false): void {
  if (race?.net) return quit();
  const o = run, l = o?.o.luck === null ? null : luck, to = kind === 'extra' ? 'rally' : SCREENS[kind] ? kind : 'inicio';
  setPaused(false);
  showMenu(to);
  if (redo && o) void start(o.k, o.map, { ...o.o, luck: l, again: true });
}
/** Con qué se empezó la carrera que corre. */
let run: { k: Kind; map: string; o: { luck?: number | null; car?: string; level?: Level; seed?: number } } | null = null;
addEventListener('raster-pause', (e) => {
  const on = (e as CustomEvent<{ paused: boolean }>).detail.paused;
  if (duo) { duo.hold = on; return; }
  // Si se abrió desde la pausa del juego, al cerrar el menú de RASTER se vuelve a ella.
  if (on) { if (!paused) { byRaster = true; setPaused(true, false); } } else if (byRaster) { byRaster = false; setPaused(false); }
});
addEventListener('raster-sound', (e) => { const d = (e as CustomEvent<{ muted: boolean }>).detail; setMuted(d.muted); duo?.relay('raster-sound', d); });
addEventListener('raster-lite', (e) => { lite = (e as CustomEvent<{ on: boolean }>).detail.on; applyQuality(); });

// ---- Menús ----
/** `tip`: lo que se cuenta debajo cuando se está parado en ese renglón. */
/** Con `about` el renglón sale grande, con su explicación adentro: son los modos de la portada. */
interface Screen { title: string | (() => string); sub?: () => string; rows: () => Row[]; info?: () => string; back?: string; tight?: boolean; /** Cómo se reparte: en tarjetas, o en dos columnas. */ look?: 'tarjetas' | 'dos'; /** Qué se ve detrás. Sin eso, el garaje. */ scene?: () => Scene | null }
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const wrap = (v: number, n: number): number => ((v % n) + n) % n;
const starsOf = (n: number): string => `<span class="stars" role="img" aria-label="${n} de 3 estrellas">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
const clockText = (t: number): string => `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(1).padStart(4, '0')}`;
/** Los carros ya ganados. Todos empiezan con el Colibrí. */
const garage = (): string[] => CARS.filter((c) => carOpen(progress, c.id)).map((c) => c.id);
/** El que se está mirando en el garaje: puede ser uno que todavía no se gana. */
let eyeing: string | null = null;
const eyed = (): string => eyeing ?? settings.car;
/** El orden del garaje: primero el Colibrí y después como se van ganando. */
const SHELF = [...CARS].sort((a, b) => (a.day ?? 0) - (b.day ?? 0)).map((c) => c.id);
/** El carro que acaba de entregar una etapa. */
let gift: string | null = null;
const YOURS = 'Tu carro', RACE = 'La carrera';
const carRow = (): Row => ({ name: 'Carro', group: YOURS, tip: () => (garage().length < CARS.length ? 'Cada etapa del rally entrega uno nuevo.' : ''), value: () => carById(settings.car).name, turn: (d) => { const l = garage(); settings.car = l[wrap(l.indexOf(settings.car) + d, l.length)]!; save(); } });
const levelRow = (group?: string): Row => ({ name: 'Dificultad', ...(group ? { group } : {}), value: () => LEVELS[settings.level].name, turn: (d) => { const l = Object.keys(LEVELS) as Level[]; settings.level = l[wrap(l.indexOf(settings.level) + d, 3)]!; save(); } });
const backRow = (to: string): Row => ({ name: 'Volver', as: 'atras', go: () => goBack(to) });
const specs = (): string => {
  const c = carById(eyed()), bar = (n: string, v: number): string => `<span>${n}</span><i style="--v:${Math.round(clamp(v, 0.08, 1) * 100)}%"></i>`;
  return `<p>${esc(c.line)}</p><div class="specs">${bar('Fuerza', c.power / c.mass / 470)}${bar('Turbo', c.turbo.push / 0.42)}${bar('Agarre', (c.grip - 0.9) / 0.4)}${bar('Tierra', c.dirt)}${bar('Aguante', c.armor / 2.6)}${bar('Salto', c.travel / 0.46)}</div>`;
};

// ---- Con amigos (D-130) ----
/** La carrera contra la máquina que se está dejando ver, y cuáles de sus carros explotaron. */
let cast: Link | null = null;
const booms = new Set<number>();
const SILENT: Calls = { sala() {}, arranca() {}, golpe() {}, multa() {}, rescate() {}, fuera() {}, carro() {}, cable() {}, sena() {}, marca() {}, toma() {}, fin() { cast = null; } };
const LIVE: Record<Settings['air'], string> = { no: 'no', local: 'en esta red', linea: 'por internet' };
/** Dónde puede salir al aire desde esta página. */
const places = (): Settings['air'][] => ['no', ...(here || (location.protocol === 'http:' && !noRooms()) ? ['local' as const] : []), ...(ONLINE ? ['linea' as const] : [])];
/** Pone al aire la carrera que acaba de empezar. Si no se puede, se corre igual y no se avisa. */
async function goLive(r: Race): Promise<void> {
  booms.clear();
  const to = places().includes(settings.air) ? settings.air : 'no';
  if (cast && cast.where !== to) { cast.leave(); cast = null; }
  if (to === 'no') return;
  if (!cast) {
    if (to === 'local' && !(here ??= await openRooms())) return;
    if (race !== r || cast) return;
    cast = Link.create(to, who(), { ...SILENT, sala: (_, before) => { if (!before && race && !race.net && mode === 'race') cast?.emit(race, luck ?? null); } });
  } else cast.emit(r, luck ?? null);
}
let online: Listed[] = [], asked = -Infinity, looked = false;
let link: Link | null = null, peek = false, here: OpenRooms | null = null, trouble = '', door = 0, copied = '', waiting = false, boomed = false, code = '', letter = 0;
const tags = new Tags($('hud-names'));
const who = (): Me => ({ name: cleanName(myName()), car: settings.car, paint: settings.paint, land: settings.land });
/** Vuelve a leer la pantalla del menú sin perder en qué renglón se estaba. */
function refresh(): void {
  if ((mode !== 'menu' && !resting) || loading) return;
  const was = rows[row]?.name;
  rows = SCREENS[screen]!.rows();
  const at = rows.findIndex((q) => q.name === was);
  row = at < 0 ? clamp(row, 0, rows.length - 1) : at;
  paintMenu();
}
/** La carrera de uno solo trae sus propios hitos. */
const onAir = (m: NonNullable<Link['run']>): { luck?: number | null; cast?: boolean } => (m.stage !== undefined ? { luck: null } : m.luck === undefined ? {} : { luck: m.luck, cast: true });
// ---- El rally con amigos: lo que se lleva de una etapa a otra (D-203) ----
let convoy: Convoy | null = null, hauled: Race | null = null;
const keepConvoy = (): void => store.set('convoy', JSON.stringify(convoy));
/** El carro y los repuestos propios en el rally de esta sala. null si no se está corriendo uno. */
function mule(): Convoy | null {
  const t = link?.sala?.rally;
  if (!t || link!.watch) return null;
  if (!convoy || convoy.code !== link!.code || convoy.ran !== t.ran || convoy.own.stage !== t.stage) { convoy = convoyOf(store.get('convoy'), link!.code, t, settings.car); keepConvoy(); }
  if (convoy.own.car !== settings.car) { swap(convoy.own, settings.car); keepConvoy(); }
  return convoy;
}
/** La sala cerró la etapa. Si contó, el carro queda como llegó; si nadie llegó, se repite y queda como salió. */
function unload(now: NonNullable<Link['sala']>): void {
  if (!hauled || now.phase !== 'espera') return;
  if (convoy && now.rally?.ran === convoy.ran + 1 && link?.code === convoy.code) { stow(convoy, hauled, now.crew, link.id, now.rally); keepConvoy(); }
  hauled = null;
}
/** Lo último que pasó en la sala: quién entró o salió. */
let news: { text: string; at: number } | null = null;
const NEWS = 6000;
/** A quién se está por expulsar. Se confirma apretando dos veces. */
let firing: number | null = null, sure = false;
const calls: Calls = {
  sala(now, before) {
    syncVoice();
    unload(now);
    // Se salió mientras los demás cargaban: que no lo esperen en la meta.
    if (now.phase === 'carrera' && before?.phase === 'carga' && !race && !loading && !film && now.crew.some((m) => m.id === link?.id && m.racing)) link?.send({ t: 'fuera', boom: false });
    if (before && link && !link.watch) {
      const came = now.crew.filter((m) => !m.bot && m.id !== link!.id && !before.crew.some((q) => q.id === m.id)), gone = before.crew.filter((m) => !m.bot && !now.crew.some((q) => q.id === m.id));
      if (came.length || gone.length) {
        news = { text: [came.length ? `${came.map((m) => m.name).join(', ')} ${came.length > 1 ? 'entraron' : 'entró'}` : '', gone.length ? `${gone.map((m) => m.name).join(', ')} ${gone.length > 1 ? 'salieron' : 'salió'}` : ''].filter(Boolean).join('. '), at: performance.now() };
        if (mode === 'menu') sound?.tick(came.length ? 'entra' : 'no');
        setTimeout(() => { if (screen === 'sala') refresh(); }, NEWS + 50);
      }
      if (firing !== null && !now.crew.some((m) => m.id === firing)) { firing = null; sure = false; }
    }
    // Está viendo la repetición: la sala se pinta de nuevo al salir.
    if (film) return;
    // Ya llegó toda la gente: los de la máquina no hacen esperar a nadie.
    if (race?.net && link?.drives && now.phase === 'carrera' && now.crew.every((m) => !m.racing || m.bot || m.finish || m.out)) link.release(race);
    // En la previa no hay carrera que seguir. Si dejó de ser un evento, se vuelve a la sala.
    if (pre) { if (!now.event && now.phase === 'espera') showMenu(hall()); return; }
    const r = race?.net ? race : null;
    if (r) {
      const news = mode === 'race' && (!show || !!ride);
      const mine = now.crew.find((q) => q.id === link?.id);
      if (mine && !show && r.racers[0]!.fine !== (mine.fine ?? 0)) { const v = mine.fine ?? 0; befall((q) => { q.racers[0]!.fine = v; }); }
      now.crew.forEach((m) => {
        const was = before?.crew.find((q) => q.id === m.id), n = r.racers.findIndex((q) => q.id === m.id), a = r.racers[n], fine = m.fine ?? 0, time = m.finish;
        if (!a) return;
        if (a.fine !== fine) befall((q) => { q.racers[n]!.fine = fine; });
        if (time && !a.finish) { befall((q) => arrive(q, m.id, time)); if (news) toast(`${m.name} llegó: ${rank(r, r.racers.indexOf(a))}.º`); }
        if (!show && was?.on && !m.on && !m.finish && !m.out) toast(`${m.name} perdió la conexión`, 'bad');
      });
      for (const m of show ? [] : before?.crew ?? []) if (m.on && !now.crew.some((q) => q.id === m.id) && r.racers.some((a) => a.id === m.id && !a.finish && !a.out)) toast(`${m.name} se fue`, 'bad');
      if (show) {
        if (ride && !loading && !now.crew.some((m) => m.id === ride && m.racing)) getOff();
        if (now.phase !== 'espera' || loading) return;
        // Si la cortaron con carros corriendo, se corta. Si terminó, se alcanza a ver la llegada.
        if (waiting || r.racers.some((a) => !a.finish && !a.out && now.crew.some((m) => m.id === a.id && m.on))) return showMenu(hall());
        ended = true;
        return;
      }
      if (now.phase === 'espera' && (tent || (!r.over && mode === 'race'))) return showMenu('sala');
    }
    if (loading) return;
    if (['amigos', 'codigo', 'ver', 'evento'].includes(screen)) {
      showMenu(hall());
      // El público entra directo a la previa; quien corre, primero alista el carro.
      if (link?.watch && now.event && now.phase === 'espera') void preshow();
    }
    else if (screen === 'sala' || screen === 'publico') refresh();
  },
  arranca(m) {
    // Dieron la salida mientras veía la repetición, o mientras guardaba un video.
    if (film) { void film.leave().then(() => { if (link?.run === m) calls.arranca(m); }); return; }
    // Al público que se reconecta le vuelven a contar la misma salida.
    const me = link?.mine;
    // La toma era de la carrera anterior.
    if (race?.seed !== m.seed) cue = null;
    if (link?.watch || me?.post) { if (!(show && !pre && race?.seed === m.seed && race.track.map.id === m.map && ride === (me?.post === 'copi' ? me.with : 0))) void tuneIn(m); return; }
    booms.clear();
    if (link && m.grid.some((g) => g.id === link!.id)) void start('amigos', m.map, { level: m.level as Level, seed: m.seed, crew: m.grid, drive: m.drive === link.id, rules: m.rules === true, ...(m.stage === undefined ? {} : { stage: m.stage, year: yearOf(m), luck: null }) });
  },
  golpe(id, d, p, old) { befall((r) => dress(r, id, d, p, old)); },
  fuera(id, boom) { befall((r) => drop(r, id, boom)); },
  multa(id, con, s, why) {
    if (film || !race?.net || (show && !ride) || mode !== 'race') return;
    const at = (q: number): number => (q === link?.id ? 0 : race!.racers.findIndex((a) => a.id === q)), who = at(id), to = at(con);
    if (who < 0 || to < 0) return;
    const e: RaceEvent = { type: 'multa', who, con: to, s, why };
    sound?.on(e, race, audio ? audio.currentTime + 0.01 : 0);
    tell(e, race);
  },
  rescate(id, by, s) {
    if (film || !race?.net || (show && !ride) || mode !== 'race') return;
    const name = link?.crew.find((m) => m.id === id)?.name ?? '';
    if (by === link?.id) toast(s ? `Ayudaste a ${name}: te descuentan ${s} s` : `Ayudaste a ${name}`, 'good', 3500);
    else if (name) toast(`${name} vuelve a la carrera`);
  },
  carro(v) { const r = netRace(); if (!r) return; if (reel?.race === r) reel.hear(v); else hear(r, v); },
  cable(id, d) { void voice?.hear(id, d); },
  sena(s) { if (netRace() && !show && mode === 'race' && Object.hasOwn(SAY, s)) { callboard.show(s); sound?.call(s); } },
  marca(at) {
    if (film || !race?.trek || show) return;
    chart.mark = at;
    if (at && mode === 'race') { toast('Tu copiloto marcó un punto', 'good'); sound?.tick('entra'); }
  },
  toma(cam, who) { cue = cam && (SHOTS as readonly string[]).includes(cam) ? { cam: cam as Cam, who } : null; followCue(); },
  fin(why) {
    const to = happening ? 'evento' : link?.watch ? 'ver' : 'amigos';
    if (half) return half.quit();
    link = null;
    waiting = false;
    closeLoading($('load'));
    trouble = why;
    // Viendo la repetición no se interrumpe: al salir ya no hay sala, y ahí se dice por qué.
    if (film) return;
    if (mode === 'menu' || race?.net) showMenu(to);
    if (to === 'ver') void lookAround();
  },
};
/** Una carrera que maneja otro: por televisión, o en el puesto del copiloto. */
function tuneIn(m: NonNullable<Link['run']>): Promise<void> {
  const me = link?.mine, car = me?.post === 'copi' && m.grid.some((g) => g.id === me.with) ? me.with! : 0;
  return start('amigos', m.map, { level: m.level as Level, seed: m.seed, crew: m.grid, show: true, ...(car ? { ride: car } : {}), ...onAir(m) });
}
function create(where: Where): void { happening = null; cast?.leave(); cast = null; trouble = ''; copied = ''; door = 0; link?.leave(); link = Link.create(where, who(), calls); refresh(); }
/** Entra con un código: primero se busca en este equipo o en el del amigo que abrió la página, y si no, por internet. */
async function join(v: string, where?: Where, watch = false): Promise<void> {
  trouble = ''; copied = ''; code = v;
  cast?.leave(); cast = null;
  link?.leave();
  link = null;
  here = await openRooms();
  const local = where ? where === 'local' : !!here && (here.rooms.some((q) => q.code === v) || !ONLINE);
  if (!local && !ONLINE) { trouble = 'Esta página no tiene un servidor de salas. Abre el enlace que te mandaron.'; showMenu(watch ? 'ver' : 'amigos'); return; }
  // Quien mira no manda ni su nombre ni su carro.
  link = new Link(local ? 'local' : 'linea', v, false, watch ? { name: 'Público', car: 'colibri', paint: 0, land: HOME } : who(), calls, watch);
  refresh();
}
function leave(): void { if (half) return half.quit(); const to = happening ? 'eventos' : link?.watch ? 'ver' : 'amigos'; happening = null; link?.leave(); link = null; showMenu(to); if (to === 'ver') void lookAround(); }
/** Salir de la carrera sin salir de la sala. */
function quit(): void { setPaused(false); if (show) return offAir(); link?.send({ t: 'fuera', boom: false }); showMenu('sala'); }
/** Por dónde entran los demás: una dirección por cada red de este equipo. */
function invites(): { url: string; kind: string }[] {
  if (!link || half) return [];
  const path = `${location.pathname.replace(/index\.html$/, '')}?sala=${link.code}`, own = location.hostname === 'localhost' || location.hostname.startsWith('127.');
  if (link.where === 'local') return own ? (here?.doors ?? []).map((d) => ({ url: `http://${d.address}${path}`, kind: d.kind })) : [{ url: location.origin + path, kind: 'red local' }];
  const site = String(import.meta.env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, '');
  return location.protocol === 'https:' ? [{ url: location.origin + path, kind: 'internet' }] : site ? [{ url: `${site}/jugar/invitados/derrape/?sala=${link.code}`, kind: 'internet' }] : [];
}
// ---- Eventos (D-151) ----
/** Los programados, cuánto adelanta el reloj del servidor, y el que se está mirando. */
let agenda: DakartEvent[] = [], shift = 0, askedEvents = -Infinity, happening: DakartEvent | null = null;
const serverNow = (): number => (link?.online ? link.clock : Date.now() + shift);
async function lookEvents(): Promise<void> {
  if (!ONLINE || performance.now() - askedEvents < 30_000) return;
  askedEvents = performance.now();
  const v = await openEvents();
  const none = !agenda.length;
  if (v) { agenda = v.events; shift = v.shift; }
  if (['inicio', 'ver', 'eventos', 'evento'].includes(screen)) refresh();
  // Llegó la lista: queda listo el primero.
  if (none && agenda.length && screen === 'eventos' && mode === 'menu') { row = 0; paintMenu(); }
}
/** Los de la sala, para armar el campamento de la previa. Mientras no llega nadie, un carro solo que no se nombra. */
const campers = (): { id: number; name: string; car: string; paint: number; land?: string }[] => (link?.crew.length ? link.crew.map(({ id, name, car, paint, land }) => ({ id, name, car, paint, land })) : [{ id: 0, name: 'Por llegar', car: 'colibri', paint: 0 }]);
/** Vuelve a armar el campamento si cambió la gente, su carro o su color. La tierra es la misma. */
function gather(): Race | null {
  const now = campers(), key = (l: { name: string; car: string; paint: number; land?: string }[]): string => l.map((c) => `${c.name} ${c.car} ${c.paint} ${c.land ?? HOME}`).sort().join();
  if (!race || !pre || key(now) === key(race.racers.map((a) => ({ name: a.name, car: a.car.spec.id, paint: a.paint, land: a.land })))) return null;
  race = newRace({ map: race.track.map.id, car: settings.car, level: race.level, seed: race.seed, paint: settings.paint, land: settings.land, track: race.track, tune: tuneOf(settings.car), name: cleanName(settings.name), crew: now, me: link?.id });
  stage.reset();
  return race;
}
/** Entra a la previa del evento de la sala en la que ya se está. */
async function preshow(): Promise<void> {
  const s = link?.sala, e = s?.event;
  if (!e || s.phase !== 'espera') return;
  await start('amigos', e.map, { level: e.level as Level, seed: seedOf(e.code), crew: campers(), show: link!.watch, pre: e });
}
const eventInfo = (e: DakartEvent): string => `<p>${esc(e.note || mapOf(e.map).place)}</p>${e.sponsors.length ? `<p class="dim">Con el apoyo de ${esc(e.sponsors.join(', '))}.</p>` : ''}`;
// La cuenta corre en el menú, y la lista se vuelve a pedir cada medio minuto.
setInterval(() => {
  if (mode !== 'menu' || document.hidden) return;
  if (screen === 'eventos' || screen === 'evento') void lookEvents();
  if (screen === 'eventos' || screen === 'evento' || link?.sala?.event) refresh();
}, 1000);

/** Las que se pueden ver ahora: las de aquí y las de internet, primero las que ya van andando. */
const channels = (): (Listed & { where: Where })[] => [...(here?.rooms ?? []).map((q) => ({ ...q, where: 'local' as const })), ...online.map((q) => ({ ...q, where: 'linea' as const }))].sort((a, b) => Number(b.busy) - Number(a.busy)).slice(0, 6);
const lookAround = async (): Promise<void> => {
  const none = !channels().length;
  here = await openRooms();
  looked = true;
  // La lista de internet cuesta una petición: se pide más espaciado.
  if (screen === 'ver' && performance.now() - asked > 15_000) { asked = performance.now(); online = await openOnline(); }
  if ((screen === 'amigos' || screen === 'ver') && !link) refresh();
  // Apareció la primera carrera: queda lista para escogerla.
  if (none && screen === 'ver' && mode === 'menu' && channels().length) { row = 0; paintMenu(); }
};
setInterval(() => { if (mode === 'menu' && (screen === 'amigos' || screen === 'ver') && !link && !document.hidden) void lookAround(); }, 3000);
addEventListener('paste', (e) => { const text = e.clipboardData?.getData('text') ?? '', v = codeIn(text); if (v && mode === 'menu' && ['codigo', 'amigos', 'ver'].includes(screen)) void join(v, undefined, toWatch(text) || screen === 'ver' || (screen === 'codigo' && peek)); });
const fresh = (): void => { save(); link?.dress(who()); account?.touch(); };
const PILOT = 'Quien maneja';
const nameRow = (): Row => ({
  group: PILOT, name: 'Nombre', tip: 'Teclea para escribir el tuyo, o cámbialo con las flechas.', value: () => (badge ? `${badge} (tu tarjeta)` : settings.name || '…'), off: () => !!badge,
  turn: (d) => { if (badge) return; settings.name = NICKS[wrap(NICKS.indexOf(settings.name) + d, NICKS.length)]!; fresh(); },
  type: (k) => { if (badge) return; const old = NICKS.includes(settings.name) ? '' : settings.name; settings.name = k === 'Backspace' ? [...old].slice(0, -1).join('') : [...old + k].slice(0, 14).join(''); fresh(); paintMenu(); },
});
const landRow = (then: () => void): Row => ({ name: 'País', group: PILOT, value: () => countryById(settings.land).name, turn: (d) => { settings.land = COUNTRIES[wrap(COUNTRIES.findIndex((c) => c.id === settings.land) + d, COUNTRIES.length)]!.id; then(); } });
// ---- La cuenta de RASTER (D-166) ----
/** En una partida para dos cada mitad corre con lo de este equipo: la cuenta la maneja la página entera. */
const account: Account | null = half ? null : new Account({
  read: () => ({ look: { name: cleanName(settings.name), car: settings.car, paint: settings.paint, land: settings.land, tunes: JSON.parse(JSON.stringify(settings.tunes)) as Record<string, Tune> }, progress: readProgress(JSON.stringify(progress)), rally: careerOf(2026), next: careerOf(2027) }),
  write(s) {
    const { look } = s;
    Object.assign(progress, s.progress);
    if (look.name) settings.name = look.name;
    if (PAINTS[look.paint] !== undefined) settings.paint = look.paint;
    if (COUNTRIES.some((c) => c.id === look.land)) settings.land = look.land;
    if (carOpen(progress, look.car)) settings.car = look.car;
    settings.tunes = {};
    for (const c of CARS) { const t = readTune(look.tunes[c.id] ?? null); if (!sameTune(t, FACTORY)) settings.tunes[c.id] = t; }
    for (const c of [s.rally, s.next]) if (c) store.set(SLOT[c.year], JSON.stringify(c));
    career = careerOf(year);
    store.set('historia', JSON.stringify(progress));
    save();
    link?.dress(who());
  },
  ready: () => mode !== 'race' && !loading,
  unnamed: () => NICKS.includes(settings.name),
  changed: () => { if (screen === 'cuenta' || screen === 'garaje' || screen === 'inicio') refresh(); },
});
let joining: 'nueva' | 'mia' = 'nueva';
const field = (id: string): HTMLInputElement => $<HTMLInputElement>(id);
const accountRow = (): Row[] => (account ? [{ name: 'Cuenta de RASTER', group: PILOT, tip: 'La misma de PULSO y de la web. Guarda tus carros y tu rally para seguir en otro equipo.', value: () => (account.on ? 'conectada' : 'sin entrar'), go: () => { if (!account.on) account.note = ''; showMenu('cuenta'); } }] : []);
/** Los campos se escriben con el teclado, o con el teclado en pantalla de RASTER. */
function typeIn(id: string): void { field(id).focus(); }
async function enterAccount(): Promise<void> {
  if (!account) return;
  field('ac-mail').blur(); field('ac-pass').blur();
  const ok = await account.enter(field('ac-mail').value, field('ac-pass').value, joining === 'nueva');
  if (ok) { field('ac-pass').value = ''; if (screen === 'cuenta') showMenu('cuenta'); }
}
$('account').addEventListener('submit', (e) => { e.preventDefault(); if (!field('ac-pass').value) field('ac-pass').focus(); else void enterAccount(); });
for (const id of ['ac-mail', 'ac-pass']) field(id).addEventListener('focus', () => { const at = rows.findIndex((q) => q.name === (id === 'ac-mail' ? 'Correo' : 'Contraseña')); if (screen === 'cuenta' && at >= 0 && at !== row) { row = at; paintMenu(); } });
const ACCOUNT: Record<string, Screen> = {
  cuenta: {
    title: 'Cuenta', back: 'garaje', sub: () => (account?.on ? 'Tu cuenta de RASTER está conectada.' : 'Una sola cuenta para RASTER, PULSO y DAKART. Es gratis, y para jugar no hace falta.'),
    rows: () => (account?.on
      ? [
          { name: 'Guardar ahora', tip: 'También se guarda sola al terminar cada carrera.', value: () => (account.note ? 'falta' : account.safe ? 'al día' : 'guardando…'), go: () => { void account.sync(); } },
          { name: 'Salir de la cuenta', tip: 'Lo de este equipo se queda aquí.', go: () => { account.leave(); showMenu('cuenta'); } },
          backRow('garaje'),
        ]
      : [
          { name: 'Correo', go: () => typeIn('ac-mail') },
          { name: 'Contraseña', go: () => typeIn('ac-pass') },
          { name: joining === 'nueva' ? 'Crear cuenta' : 'Entrar', go: () => void enterAccount(), off: () => !!account?.busy },
          { name: joining === 'nueva' ? 'Ya tengo cuenta' : 'No tengo cuenta', go: () => { joining = joining === 'nueva' ? 'mia' : 'nueva'; if (account) account.note = ''; showMenu('cuenta', row); } },
          backRow('garaje'),
        ]),
    info: () => `${account?.note ? `<p class="bad" role="status">${esc(account.note)}</p>` : ''}${account?.on ? `<p>En la cuenta van tus carros, estrellas, marcas, puesta a punto y el rally en curso.</p>` : '<p class="dim">Solo tú ves lo que guardas.</p>'}`,
  },
};
/** La puesta a punto se abre desde el garaje, desde una carrera suelta o desde el campamento. `aim` es el mapa que viene. */
let bench: { car: string | null; aim: string | null } = { car: null, aim: null };
const benchCar = (): string => bench.car ?? settings.car;
const TUNING = new Set(['puesta', 'partes', 'manejo']);
function toBench(from: string, aim: string | null = null, car: string | null = null): void { bench = { car, aim }; const s = SCREENS['puesta']!; s.back = from; showMenu('puesta'); }
/** El carro que se ve detrás del menú, con lo que lleva puesto. */
const inShop = (): CarSpec => { const id = TUNING.has(screen) ? benchCar() : screen === 'rally-fin' && gift ? gift : career && screen.startsWith('rally') ? career.car : eyed(); return tuned(carById(id), tuneOf(id)); };
const benchRow = (from: string, aim?: () => string): Row => ({ name: 'Puesta a punto', group: YOURS, tip: () => (aim ? `Llantas, suspensión y caja. Aquí conviene: <b>${adviceFor(aim())}</b>.` : 'Llantas, alerón, suspensión, frenos y caja. Hay ajustes listos si no quieres moverle a todo.'), value: () => readyName(tuneOf(settings.car)), go: () => toBench(from, aim?.() ?? null) });
/** Carro, color, nombre y país se cambian en un solo lugar: el garaje, que vuelve a donde se abrió. */
function toGarage(from: string): void { SCREENS.garaje!.back = from; showMenu('garaje'); }
const pilotRow = (from: string): Row => ({ name: 'Nombre y carro', as: 'menor', value: () => `${myName()}, ${carById(settings.car).name}`, go: () => toGarage(from) });
const COURSES = [...TREKS, ...MAPS].map((m) => m.id);
const planRow = (map: string, level: string): void => link?.send({ t: 'plan', map, level });
// ---- El micrófono de cercanía (D-191) ----
let voice: Voice | null = null, voiceOf: Link | null = null, talkKey = false, talkTap = false, voiceAt = 0, voiceShown = '', heardAt = 0;
const mateName = (id: number): string => link?.crew.find((m) => m.id === id)?.name ?? 'Alguien';
function hang(): void {
  if (!voice) return;
  const v = voice;
  voice = null; talkKey = talkTap = false;
  v.stop();
  if (voiceOf === link) link?.send({ t: 'voz', on: false });
  voiceOf = null;
  sound?.dim(1);
  paintVoice();
}
async function toggleVoice(): Promise<void> {
  if (voice) { hang(); refresh(); return; }
  if (!link?.can('voz') || half) return;
  if (link.crew.filter((m) => m.voice).length >= MAX_VOICE) { toast(`Ya hay ${MAX_VOICE} con la voz prendida`, 'bad', 3000); return; }
  wake();
  const mine = voiceOf = link, v = voice = new Voice(() => audio, link.where === 'linea', {
    send: (id, d) => mine.send({ t: 'cable', id, d }),
    changed: () => { if (screen === 'sala' && mode === 'menu') refresh(); paintVoice(); },
    blocked: (id) => toast(`La red no deja hablar directo con ${mateName(id)}`, 'bad', 5000),
  });
  refresh();
  const why = await v.start();
  if (voice !== v || link !== mine) return;
  mine.send({ t: 'voz', on: true });
  if (why) toast(why, 'bad', 6000);
}
/** Cambió la sala: a quién llamar y a quién colgarle. */
function syncVoice(): void {
  if (!voice?.ready || !link || voiceOf !== link) return;
  const me = link.crew.find((m) => m.id === link!.id);
  // Se cayó la conexión y volvió con otro puesto: la sala no sabe que la tenía prendida.
  if (me && !me.voice) link.send({ t: 'voz', on: true });
  voice.sync(link.crew, link.id);
}
/** En cada cuadro: si se está apretando, y qué tan cerca va cada quien. */
function voiceFrame(now: number): void {
  if (!voice) return;
  if (voiceOf !== link || !link) return hang();
  const pad = (navigator.getGamepads?.() ?? []).some((p) => p?.mapping === 'standard' && p.buttons[10]?.pressed && !p.buttons[11]?.pressed);
  voice.talk(talkKey || talkTap || pad);
  if (now - voiceAt < 90) return;
  voiceAt = now;
  // Corriendo, según la distancia. En la sala o después de llegar, todos los que tampoco corren se oyen de lleno.
  const r = race?.net && (!show || ride) && mode === 'race' && !loading ? race : null, mine = r?.racers[0], own = ride || link.id, rolling = !!mine && !mine.finish && !mine.out, look = sound?.look?.f;
  for (const m of link.crew) {
    if (!m.voice || m.id === link.id) continue;
    // El copiloto suena donde va su piloto; los dos del mismo carro se oyen de lleno.
    const at = carOf(m), p = at === m.id ? m : link.crew.find((q) => q.id === at);
    if (rolling && at === own) { voice.place(m.id, muted ? 0 : 1.5, 0); continue; }
    const a = r?.racers.find((q) => q.id === at), runs = a ? !a.finish && !a.out : link.sala?.phase === 'carrera' && !!p?.racing && !p.finish && !p.out;
    if (rolling !== runs) { voice.place(m.id, 0, 0); continue; }
    if (!rolling || !a) { voice.place(m.id, muted ? 0 : 1.3, 0); continue; }
    const dx = a.car.x - mine.car.x, dz = a.car.z - mine.car.z, d = Math.hypot(dx, a.car.y - mine.car.y, dz);
    voice.place(m.id, muted ? 0 : loudness(d) * 1.7, look ? side(dx, dz, look[0]!, look[2]!) : 0);
  }
  // Mientras alguien habla, el juego baja un poco para que se entienda.
  if (voice.speakers().length) heardAt = now;
  sound?.dim(heardAt && now - heardAt < 700 ? 0.5 : 1);
  paintVoice();
}
/** Quién habla ahora, y el botón para hablar. */
function paintVoice(): void {
  const box = $('mic'), show2 = !!voice && (mode === 'race' || (mode === 'menu' && screen === 'sala'));
  const who = show2 ? voice!.speakers().map(mateName) : [], hint = !voice?.mic ? 'Solo oyes' : fingers ? 'Hablar' : device === 'mando' ? 'L3 para hablar' : 'H para hablar';
  const text = show2 ? `${voice!.talking}|${fingers}|${hint}|${who.join()}` : '';
  if (text === voiceShown) return;
  voiceShown = text;
  box.hidden = !show2;
  if (!show2) return;
  box.classList.toggle('on', voice!.talking);
  $('mic-key').textContent = voice!.talking ? 'Te oyen' : hint;
  ($('mic-key') as HTMLButtonElement).disabled = !voice!.mic;
  $('mic-who').innerHTML = who.map((n) => `<li>${esc(n)}</li>`).join('');
}
{
  const b = $('mic-key'), end = (): void => { talkTap = false; };
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (e.pointerType === 'touch') byHand(true); wake(); talkTap = true; try { b.setPointerCapture(e.pointerId); } catch { /* ya se levantó */ } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(n, end);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
let hushAt = 0;
/** Los renglones de la voz: van en la sala y en la pausa. */
function voiceRows(group: string): Row[] {
  if (half || !link?.can('voz')) return [];
  const others = link.crew.filter((m) => m.voice && m.id !== link!.id), aim = others[wrap(hushAt, Math.max(1, others.length))];
  const how = fingers ? 'Mantén el botón <b>Hablar</b> mientras hablas.' : device === 'mando' ? 'Mantén hundido el stick izquierdo mientras hablas.' : 'Mantén la <b>H</b> mientras hablas.';
  return [
    { name: 'Voz', group, value: () => (!voice ? 'apagada' : !voice.ready ? 'pidiendo permiso' : voice.mic ? 'prendida' : 'solo oyes'), tip: () => (voice ? `${how} En la carrera te oyen los que van cerca.` : 'Para hablar con los que van cerca. Va directo entre ustedes, sin pasar por la sala: cada uno podría ver la dirección de internet del otro. Úsala con gente conocida.'), turn: () => void toggleVoice() },
    ...(voice && aim ? [{ name: 'Silenciar', group, tip: 'Escoge a quién con las flechas. Solo tú dejas de oírlo.', value: () => `${aim.name}: ${voice?.stateOf(aim.id) === 'no' ? 'la red no deja' : voice?.hushed.has(aim.id) ? 'callado' : 'se oye'}`, turn: (d: 1 | -1) => { hushAt = wrap(others.indexOf(aim) + d, others.length); refresh(); }, go: () => { if (!voice?.hushed.delete(aim.id)) voice?.hushed.add(aim.id); refresh(); } }] : []),
  ];
}
/** El puesto en la próxima carrera. Con una andando, quien no la corre puede subirse con alguien. */
function postRow(s: NonNullable<Link['sala']>): Row[] {
  const me = link!.mine, live = s.phase !== 'espera';
  if (half || !me || !link!.can('puestos') || (live && me.racing)) return [];
  const list = choices(s.crew, me.id, live), at = chosen(list, me);
  if (list.length < 2) return [];
  const tip = { copi: 'Vas en su carro, con la carta: le cantas por dónde y le marcas puntos.', tele: 'Escoges las cámaras que ven los demás en la transmisión.', piloto: 'También puedes ser copiloto de alguien o llevar las cámaras de la transmisión.' }[me.post ?? 'piloto'];
  return [{ name: 'Tu puesto', group: CREW, tip, value: () => list[at]!.label, turn: (d) => { const c = list[wrap(at + d, list.length)]!; link?.send({ t: 'puesto', as: c.as, ...(c.con === undefined ? {} : { con: c.con }) }); } }];
}
const addLetter = (l: string): void => { if (code.length < CODE_SIZE) code += l; if (code.length === CODE_SIZE) void join(code, undefined, peek); else paintMenu(); };
/** El código se escribe con teclado: el del computador o, con el dedo, el del celular. Con un mando se escoge letra por letra. */
const typing = (): boolean => fingers || device === 'teclado';
const askCode = (watch: boolean): void => { peek = watch; code = ''; trouble = ''; FRIENDS.codigo!.back = watch ? 'ver' : 'amigos'; showMenu('codigo'); };
const fineText = (s: number): string => `${s > 0 ? '+' : '−'}${Math.abs(s)} s`;
/** La última carrera, en un renglón: así no se confunde con quién está ahora en la sala. */
function lastRace(s: NonNullable<Link['sala']>): string {
  const ran = s.crew.filter((m) => m.finish || m.out).sort((a, b) => (official(a) || 1e9) - (official(b) || 1e9)).slice(0, 5);
  return ran.length ? `<p class="dim">Última ${s.rally ? 'etapa' : 'carrera'}: ${ran.map((m, i) => (m.finish ? `${i + 1}.º ${esc(m.name)} ${clockText(official(m))}` : `${esc(m.name)} no llegó`)).join(' · ')}</p>` : '';
}
/** Quién está en la sala mientras se espera la salida. En pleno rally, en el orden de la tabla. */
function roomList(s: NonNullable<Link['sala']>, me: number): string {
  const list = s.rally?.ran ? [...s.crew].sort((a, b) => (a.total ?? 1e9) - (b.total ?? 1e9)) : [...s.crew].sort((a, b) => Number(!!a.bot) - Number(!!b.bot)), first = list[0]?.total ?? 0, people = s.crew.filter((m) => !m.bot).length;
  const state = (m: (typeof s.crew)[number], i: number): string => [
    s.rally?.ran ? (m.total === undefined ? 'recién llega' : i ? `+${clockText(m.total - first)}` : clockText(m.total)) : '',
    !m.on && !m.bot ? 'sin conexión' : m.id === s.host ? 'manda' : m.post ? postName(m, s.crew) : m.bot ? 'máquina' : s.rally?.ran ? '' : 'en la sala',
    m.id === s.host && m.post ? postName(m, s.crew) : '',
    m.voice ? 'con voz' : '',
  ].filter(Boolean).join(' · ');
  const line = (m: (typeof s.crew)[number], i: number): string => `<li${m.id === me ? ' class="me"' : m.bot ? ' class="bot"' : ''}><b>${s.rally?.ran ? `${i + 1}. ` : ''}${esc(m.name)}${m.id === me ? ' (tú)' : ''}</b><span>${esc(carById(m.car).name)}</span><em>${state(m, i)}</em></li>`;
  const told = news && performance.now() - news.at < NEWS ? `<p class="news" role="status">${esc(news.text)}</p>` : '';
  return `<h3 class="who">${s.rally?.ran ? 'Tabla del rally' : 'En la sala'} <small>${people} de ${s.max ?? FEW}</small></h3>${told}<ol class="crew${s.crew.length > FEW ? ' many' : ''}">${list.map(line).join('')}</ol>${lastRace(s)}${s.can?.includes('reglas') ? '<p class="dim">Chocar a otro por culpa propia suma segundos. Si alguien queda varado, para a su lado y le ayudas: ese tiempo te lo descuentan.</p>' : ''}`;
}
/** Los que corren: primero los que ya llegaron, en orden. */
function crewList(s: NonNullable<Link['sala']>, me: number): string {
  if (s.phase === 'espera' && !s.solo) return roomList(s, me);
  const done = s.crew.filter((m) => m.finish).sort((a, b) => official(a) - official(b));
  const state = (m: (typeof s.crew)[number]): string => (!m.on ? 'sin conexión' : m.bot && s.phase === 'espera' && !m.finish ? (m.out ? 'fuera' : '') : m.finish ? `${done.indexOf(m) + 1}.º · ${clockText(official(m))}${m.fine ? ` (${fineText(m.fine)})` : ''}` : m.racing && m.out ? 'fuera' : s.phase !== 'espera' && m.racing ? 'corriendo' : m.post ? postName(m, s.crew) : m.id === s.host ? 'manda' : 'listo');
  const line = (m: (typeof s.crew)[number]): string => `<li${m.id === me ? ' class="me"' : ''}><b>${esc(m.name)}</b><span>${esc(carById(m.car).name)}</span><em>${state(m)}</em></li>`;
  return `<ol class="crew${s.crew.length > FEW ? ' many' : ''}">${[...done, ...s.crew.filter((m) => !m.finish)].map(line).join('')}</ol>`;
}
/** Bajado de la tienda en un RASTER anterior a las salas (0.6.1 o menos). */
const noRooms = (): boolean => looked && !here && !ONLINE && location.pathname.startsWith('/juegos/');
const OLD = '<p>Para correr con amigos o ver sus carreras, actualiza RASTER: esta versión todavía no trae las salas.</p>';
const CREW = 'La gente', TENT = 'Tu carro';
const cap = (t: string): string => t[0]!.toUpperCase() + t.slice(1);
/** El taller entre etapas. Solo para quien maneja, y mientras no se está corriendo. */
function shopRow(s: NonNullable<Link['sala']>): Row[] {
  const v = s.phase === 'espera' && roomStage(s) && !roomStage(s)!.alone && !link!.mine?.post ? mule() : null;
  return v ? [{ name: 'Taller', group: TENT, tip: 'Los golpes de una etapa siguen ahí en la próxima. Cada arreglo gasta un repuesto.', value: () => `carro ${stateOf(v.own)}, ${kitText(v.own.kits)}`, go: () => showMenu('sala-taller') }] : [];
}
/** Con qué se volvió de la última etapa. */
function haulText(s: NonNullable<Link['sala']>): string {
  const v = s.phase === 'espera' && s.rally?.ran && !link!.mine?.post ? mule() : null;
  return v?.last ? `<p>${v.last.towed ? 'No llegaste: tu carro volvió remolcado. ' : ''}${v.last.won ? `Te dieron <b>${kitText(v.last.won)}</b>. ` : ''}Tienes ${v.own.kits}.</p>` : '';
}
const setBots = (n: number): void => link?.send({ t: 'bots', list: RIVALS.slice(0, n).map(({ name, car, paint, land }) => ({ name, car, paint, land })) });
/** Lo que escoge quien manda antes de la salida. Lo que una sala vieja no sabe hacer, no se ofrece. */
function hostRows(s: NonNullable<Link['sala']>): Row[] {
  const tour = s.rally, legs = RALLIES[yearOf(tour)].stages.length, over = !!tour && tour.stage >= legs, bots = s.crew.filter((m) => m.bot).length, others = s.crew.filter((m) => !m.bot && m.id !== link!.id), l = Object.keys(LEVELS);
  const rally = (stage: number | null, y: Year = yearOf(link!.sala!.rally)): void => link?.send({ t: 'plan', map: s.map, level: s.level, rally: stage, year: y });
  /** Lo que se puede correr: una carrera suelta o cada rally que la sala conozca. */
  const plans: (Year | null)[] = [null, ...YEARS.filter((y) => link!.can(y === 2027 ? 'rally27' : 'rally') || (tour && yearOf(tour) === y))];
  const aim = others.find((m) => m.id === firing) ?? others[0];
  return [
    ...(over ? [] : [{ name: tour ? `Correr la etapa ${tour.stage + 1}` : 'Correr', as: 'corre' as const, go: () => { if (s.crew.some((m) => m.on && !m.bot && !m.post)) link?.send({ t: 'arranca' }); else toast('Falta alguien que maneje', 'bad', 2500); } }]),
    ...shopRow(s),
    ...(plans.length > 1 ? [{ name: 'Se corre', group: RACE, tip: 'Un rally son varias etapas seguidas: catorce en el de 2026 y diez en el de 2027. Los tiempos se suman y gana el menor. Los golpes y los repuestos pasan de una a otra.', value: () => (tour ? RALLIES[yearOf(tour)].name : 'una carrera'), turn: (d: 1 | -1) => { const to = plans[wrap(plans.indexOf(tour ? yearOf(tour) : null) + d, plans.length)]!; rally(to === null ? null : 0, to ?? undefined); }, off: () => !!tour?.ran && !over }] : []),
    ...(!tour ? [{ name: 'Mapa', group: RACE, value: () => mapOf(s.map).name, turn: (d: 1 | -1) => planRow(COURSES[wrap(COURSES.indexOf(link!.sala!.map) + d, COURSES.length)]!, link!.sala!.level) }]
      : tour.ran ? [{ name: 'Terminar el rally', group: RACE, tip: 'Borra la tabla y vuelve a las carreras sueltas.', go: () => rally(null) }]
      : [{ name: 'Etapa', group: RACE, tip: 'Desde cuál se empieza.', value: () => `${tour.stage + 1} de ${legs}`, turn: (d: 1 | -1) => rally(wrap(link!.sala!.rally!.stage + d, legs)) }]),
    { name: 'Dificultad', group: RACE, value: () => LEVELS[s.level as Level].name, turn: (d: 1 | -1) => planRow(link!.sala!.map, l[wrap(l.indexOf(link!.sala!.level) + d, l.length)]!) },
    ...(link!.can('bots') ? [{ name: 'Rivales de la máquina', group: RACE, tip: 'Los lleva tu computador. Si te vas, se quedan por el camino.', value: () => (bots ? String(bots) : 'ninguno'), turn: (d: 1 | -1) => setBots(wrap(link!.crew.filter((m) => m.bot).length + d, RIVALS.length + 1)) }] : []),
    ...(link!.can('saca') && aim && !half ? [{
      group: CREW, name: sure ? `¿Sacar a ${aim.name}?` : 'Expulsar', tip: sure ? 'Aprieta otra vez para confirmar. No podrá volver a esta sala.' : 'Escoge a quién con las flechas.', value: () => (sure ? 'sí, sacar' : aim.name),
      turn: (d: 1 | -1) => { sure = false; firing = others[wrap(others.indexOf(aim) + d, others.length)]!.id; refresh(); },
      go: () => { firing = aim.id; if (sure) { link?.send({ t: 'saca', id: aim.id }); firing = null; } sure = !sure; refresh(); if (sure) setTimeout(() => { if (sure) { sure = false; if (screen === 'sala') refresh(); } }, 4000); },
    }] : []),
  ];
}
const NET = 'En línea', NEAR = 'Sin internet';
/** La pantalla dividida pide controles: en un celular, con los dedos, no hay cómo. */
const splits = (): boolean => !fingers || (navigator.getGamepads?.() ?? []).some((p) => p?.connected);
const PLAIN = (): Scene => ({ kind: 'liso' });
/** La foto de la tierra, hasta que se toca algo del carro: ahí se ve el carro. */
const placeOf = (map: () => string) => (): Scene | null => (rows[row]?.group === YOURS ? null : { kind: 'lugar', map: map(), name: mapOf(map()).name, line: mapOf(map()).place });
const TELE = (): Scene => { const q = channels().find((v) => v.busy) ?? channels()[0], e = agenda[0]; return { kind: 'tele', map: q?.map ?? e?.map ?? 'duna', name: q ? `${q.host} en ${mapOf(q.map).name}` : e ? e.name : 'Nadie corriendo ahora', line: q ? 'En vivo' : e ? whenOf(e.at, serverNow()) : 'Fuera del aire' }; };
const FRIENDS: Record<string, Screen> = {
  eventos: {
    title: 'Eventos', back: 'ver', scene: TELE, sub: () => 'Carreras con hora. La transmisión empieza media hora antes.',
    rows: () => [
      ...agenda.slice(0, 7).map((e): Row => ({ name: e.name, value: () => whenOf(e.at, serverNow()), go: () => { happening = e; trouble = ''; copied = ''; showMenu('evento'); } })),
      backRow('ver'),
    ],
    info: () => (agenda.length ? '<p class="dim">Las horas salen en la hora de este equipo.</p>' : askedEvents < 0 ? '<p>Buscando…</p>' : '<p>Ahora no hay ninguno programado.</p>'),
  },
  evento: {
    title: () => happening!.name, back: 'eventos', tight: true, scene: () => ({ kind: 'lugar', map: happening!.map }),
    sub: () => { const e = happening!, now = serverNow(); return `${mapOf(e.map).name}, dificultad ${LEVELS[e.level as Level].name.toLowerCase()}. ${e.at > now ? `Sale ${whenOf(e.at, now)}${e.at - now < 3_600_000 ? '' : `, faltan ${countOf(e.at - now)}`}.` : 'Ya salió: la puedes ver.'}`; },
    rows: () => {
      const e = happening!, now = serverNow(), early = !isOpen(e, now), gate = (watch: boolean): void => { if (link || !isOpen(e, serverNow()) || (!watch && serverNow() > e.at)) return; void join(e.code, 'linea', watch); };
      return [
        { name: 'Correr', as: 'corre', value: () => (early ? `abre a las ${hourOf(e.at - 30 * 60_000)}` : now > e.at ? 'ya salió' : ''), go: () => gate(false), off: () => early || now > e.at },
        { name: 'Ver la transmisión', value: () => (early ? `desde las ${hourOf(e.at - 30 * 60_000)}` : ''), go: () => gate(true), off: () => early },
        pilotRow('evento'), backRow('eventos'),
      ];
    },
    info: () => (trouble ? `<p class="bad">${esc(trouble)}</p>` : link ? '<p>Conectando…</p>' : eventInfo(happening!)),
  },
  amigos: {
    title: 'Multijugador', back: 'inicio', look: 'tarjetas', scene: PLAIN,
    rows: () => [
      ...(ONLINE ? [
        { name: 'Crear sala', as: 'foto', group: NET, note: 'Cada quien en su celular o computador. Hasta veinte.', img: 'canon', about: 'Te da un enlace y un código para mandarles.', go: () => create('linea') },
        { name: 'Entrar con código', as: 'foto', group: NET, img: 'costa', about: `Las ${CODE_SIZE} letras que te pasaron.`, go: () => askCode(false) },
      ] satisfies Row[] : []),
      { name: 'En este dispositivo', as: 'foto', group: NEAR, note: 'Todos en el mismo sitio.', img: 'ciudad', about: splits() ? 'De dos a cuatro en la misma pantalla, cada quien con su control.' : 'Pide una pantalla grande y un control por persona. En el celular, corran en línea.', off: () => !splits(), go: () => { if (splits()) openDuo(); } },
      ...(here ? [{ name: 'Crear sala en este wifi', as: 'foto', group: NEAR, img: 'refineria', about: 'Cada quien en su equipo, todos en la misma red.', go: () => create('local') } satisfies Row] : []),
      ...(here?.rooms ?? []).filter((q) => !q.solo).slice(0, 3).map((q): Row => ({ name: `Sala de ${q.host}`, group: NEAR, value: () => `${q.players} de ${q.max ?? FEW}`, go: () => void join(q.code, 'local') })),
      ...(ONLINE || !here ? [] : [{ name: 'Entrar con código', group: NEAR, go: () => askCode(false) }]),
      pilotRow('amigos'), backRow('inicio'),
    ],
    info: () => (trouble ? `<p class="bad">${esc(trouble)}</p>` : link ? '<p>Conectando…</p>' : noRooms() ? OLD : ''),
  },
  codigo: {
    title: () => (peek ? 'Ver' : 'Entrar'), back: 'amigos', scene: PLAIN, sub: () => `Las ${CODE_SIZE} letras que ve quien creó la sala.`,
    rows: () => [
      {
        name: 'Código', value: () => [...code, ...(code.length < CODE_SIZE ? [typing() ? '_' : LETTERS[letter]!] : []), ...Array<string>(Math.max(0, CODE_SIZE - code.length - 1)).fill('·')].join(' '),
        turn: (d) => { letter = wrap(letter + d, LETTERS.length); device = device === 'teclado' ? 'celular' : device; },
        go: () => { if (code.length === CODE_SIZE) void join(code, undefined, peek); else if (!typing()) addLetter(LETTERS[letter]!); },
        type: (k) => { if (k === 'Backspace') { code = code.slice(0, -1); paintMenu(); } else if (LETTERS.includes(k.toUpperCase())) addLetter(k.toUpperCase()); },
      },
      { name: 'Borrar letra', as: 'menor', go: () => { code = code.slice(0, -1); paintMenu(); }, off: () => !code },
      backRow(peek ? 'ver' : 'amigos'),
    ],
    info: () => (trouble ? `<p class="bad">${esc(trouble)}</p>` : link ? '<p>Conectando…</p>' : fingers ? '<p>Toca <b>Código</b> y escríbelas. Si te mandaron el enlace, ábrelo: entras sin código.</p>' : `<p>Escríbelas o pega el enlace con <b>Ctrl V</b>.</p><p class="dim">Con el mando o el celular: a los lados cambias la letra y con <b>${btn('A')}</b> la pones.</p>`),
  },
  sala: {
    title: () => (half ? `Jugador ${half.n + 1}` : `Sala ${link?.code ?? ''}`), tight: true, scene: () => (link?.sala && !half ? { kind: 'lugar', map: link.sala.map } : null),
    sub: () => {
      const s = link?.sala, me = s?.crew.find((m) => m.id === link!.id), boss = s?.crew.find((m) => m.id === s.host)?.name ?? '';
      if (!s) return '';
      if (!link!.online) return 'Se cayó la conexión. Volviendo a entrar…';
      if (s.event) return `${s.event.name}. ${mapOf(s.map).name}, dificultad ${LEVELS[s.level as Level]?.name.toLowerCase()}. Sale sola en ${countOf(s.event.at - link!.clock)}: deja listo el carro.`;
      if (s.phase !== 'espera') return me?.racing ? 'Ya terminaste. Los demás siguen corriendo.' : me?.post ? 'La carrera sigue: puedes volver a tu puesto.' : 'Hay una carrera andando: entras en la próxima.';
      const level = `dificultad ${LEVELS[s.level as Level]?.name.toLowerCase()}`, best = s.crew.filter((m) => m.total !== undefined).sort((a, b) => a.total! - b.total!)[0];
      const leg = roomStage(s);
      if (s.rally && !leg) return best ? `Se acabó el rally. Ganó ${best.name}.` : 'Se acabó el rally.';
      const where = s.rally && leg ? `${leg.camp}. ${briefWith(s.rally.stage, s.crew.filter((m) => !m.post).map((m) => m.name), yearOf(s.rally))} ${cap(level)}.` : `${mapOf(s.map).name}, ${level}.`;
      return link!.host ? `${where} Empieza cuando estén todos.` : `${where} ${boss} escoge el mapa y da la salida.`;
    },
    rows: () => {
      const s = link?.sala, list = invites(), way = list[wrap(door, Math.max(1, list.length))];
      if (!s) return [{ name: 'Salir de la sala', go: leave }];
      return [
        ...(s.event && s.phase === 'espera' ? [{ name: 'Ver la previa', go: () => void preshow() }] : []),
        ...(s.phase !== 'espera' && link!.mine?.post && link!.run ? [{ name: 'Volver a tu puesto', as: 'corre' as const, go: () => void tuneIn(link!.run!) }] : []),
        ...(link!.host && s.phase === 'espera' ? [] : shopRow(s)),
        ...(link!.host && s.phase === 'espera' ? hostRows(s) : link!.host ? [{ name: 'Terminar la carrera', go: () => link?.send({ t: 'cierra' }) }] : []),
        ...(link!.host && link!.where === 'linea' && s.phase === 'espera' ? [{ name: 'Quién puede verla', group: CREW, value: () => (link!.sala!.open ? 'cualquiera' : 'con el enlace'), turn: () => link?.send({ t: 'plan', map: s.map, level: s.level, open: !link!.sala!.open }) }] : []),
        ...(way ? [{ name: 'Copiar enlace', group: CREW, value: () => (copied === 'sala' ? 'copiado' : way.kind), ...(list.length > 1 ? { turn: (d: 1 | -1) => { door = wrap(door + d, list.length); copied = ''; } } : {}), go: () => void copyText(way.url).then((ok) => { copied = ok ? 'sala' : ''; if (!ok) toast('Cópialo a mano', 'bad'); refresh(); }) },
          { name: 'Enlace para ver', group: CREW, value: () => (copied === 'ver' ? 'copiado' : 'sin correr'), go: () => void copyText(way.url.replace('?sala=', '?ver=')).then((ok) => { copied = ok ? 'ver' : ''; if (!ok) toast('No se pudo copiar', 'bad'); refresh(); }) }] : []),
        ...(reel?.race.net ? filmRow() : []),
        ...postRow(s),
        ...voiceRows(CREW),
        ...(s.phase === 'espera' ? [pilotRow('sala')] : []),
        { name: half ? 'Dejar la pantalla dividida' : 'Salir de la sala', go: leave },
      ];
    },
    info: () => {
      const s = link?.sala, list = invites(), way = list[wrap(door, Math.max(1, list.length))];
      if (!s) return '';
      return `${haulText(s)}${crewList(s, link!.id)}${s.eyes ? `<p class="dim">${s.eyes === 1 ? '1 persona viendo' : `${s.eyes} personas viendo`}</p>` : ''}${way ? `<p class="dim link">${esc(way.url)}</p>` : half ? '' : `<p class="dim">Dales el código: <b>${esc(link!.code)}</b></p>`}`;
    },
  },
  'sala-taller': {
    title: 'Taller', back: 'sala', sub: () => `Tienes ${kitText(mule()?.own.kits ?? 0)}. Cada arreglo gasta uno. Los que sobren van contigo: sirven para reparar en plena ruta.`,
    rows: () => {
      const v = mule();
      if (!v) return [backRow('sala')];
      const hurt = PARTS.map((name, i) => ({ name, i, v: v.own.body.parts[i]! })).filter((p) => p.v > 0.01).sort((a, b) => b.v - a.v);
      return [...hurt.map((p): Row => ({ name: p.name, value: () => `${Math.max(1, Math.round(p.v * 100))} % de daño`, off: () => v.own.kits < 1, go: () => { if (mend(v.own, p.i)) keepConvoy(); showMenu('sala-taller', row); } })), backRow('sala')];
    },
    info: () => { const v = mule(); return v ? `<p>${esc(carById(v.own.car).name)}: ${Math.round(v.own.body.health)} % de aguante. ${broken(v.own) ? 'Lo primero es el motor y la dirección.' : 'No hay nada que arreglar.'}</p>` : ''; },
  },
  ver: {
    title: 'En vivo', back: 'inicio', scene: TELE, sub: () => 'Las carreras de otros, con narradores. Tú solo miras.',
    rows: () => [
      ...channels().map((q): Row => ({ group: 'Ahora', name: `${q.solo ? 'Carrera' : 'Sala'} de ${q.host}`, value: () => (q.busy ? mapOf(q.map).name : 'por salir'), go: () => void join(q.code, q.where, true) })),
      ...(ONLINE ? [{ name: 'Eventos', tip: 'Carreras con hora, para correr o para ver.', value: () => (agenda[0] ? whenOf(agenda[0].at, serverNow()) : ''), go: () => { showMenu('eventos'); void lookEvents(); } }] : []),
      { name: 'Ver con código', go: () => askCode(true) },
      { name: 'Mostrar mis carreras', as: 'menor', tip: 'Cuando corres contra la máquina, los demás te ven con tu apodo.', value: () => LIVE[places().includes(settings.air) ? settings.air : 'no'], turn: (d) => { const l = places(); settings.air = l[wrap(l.indexOf(settings.air) + d, l.length)]!; save(); } },
      backRow('inicio'),
    ],
    info: () => (trouble ? `<p class="bad">${esc(trouble)}</p>` : link ? '<p>Conectando…</p>' : noRooms() ? OLD : `${channels().length ? '<p>Puedes entrar con la carrera andando.</p>' : '<p class="dim">En cuanto alguien empiece una carrera abierta, aparece aquí. También puedes pedir el <b>enlace para ver</b> de una sala.</p>'}`),
  },
  publico: {
    title: () => `Sala ${link?.code ?? ''}`, tight: true, scene: () => (link?.sala ? { kind: 'tele', map: link.sala.map } : null),
    sub: () => { const s = link?.sala; return !s ? '' : !link!.online ? 'Se cayó la conexión. Volviendo a entrar…' : s.event ? `${s.event.name}. Sale en ${countOf(s.event.at - link!.clock)}.` : s.phase === 'espera' ? `${mapOf(s.map).name}. La transmisión empieza sola cuando den la salida.` : `Entrando a ${mapOf(s.map).name}…`; },
    rows: () => [...(link?.sala?.event && link.sala.phase === 'espera' ? [{ name: 'Ver la previa', go: () => void preshow() }] : []), { name: 'Dejar de ver', go: leave }],
    info: () => (link?.sala ? crewList(link.sala, 0) : ''),
  },
};
/** Qué hace cada botón del control según los cambios. */
const controls = (): string => `<dl class="keys">${sheetOf(hands()).map(([what, how]) => `<div><dt>${what}</dt><dd>${how}</dd></div>`).join('')}</dl><p class="dim">${BRAKES}</p>`;
const padKeys = (): string => `${byTriggers() ? `<b>${btn('RT')}</b> sube y <b>${btn('LT')}</b> baja; <b>${btn('A')}</b> acelera, <b>${btn('X')}</b> frena, <b>${btn('RB')}</b> nitro.` : settings.padGears === 'manual' ? `<b>${btn('RB')}</b> sube y <b>${btn('LB')}</b> baja; <b>${btn('RT')}</b> acelera, <b>${btn('LT')}</b> frena, <b>${btn('X')}</b> nitro.` : `<b>${btn('RT')}</b> acelera, <b>${btn('LT')}</b> frena, <b>${btn('X')}</b> nitro.`} Con el celular siempre son automáticos.`;
const padState = (): string => { const pad = myPads()[0]; return !pad ? 'No hay ningún control conectado: conéctalo y toca un botón.' : pad.vibrationActuator ? `Control de ${padKind(pad.id).replace('Mando', 'otra marca')}: vibra.` : 'Ese control no puede vibrar aquí.'; };
const stiffState = (): string => (stiff.state === 'listo' ? 'El de PS5 está listo, por cable.' : stiff.state === 'cable' ? 'Ese control está por Bluetooth: conéctalo por cable.' : stiff.state === 'no' ? 'Este navegador no puede usarlos: sirven en la app de PC, en Chrome y en Edge.' : 'Conecta el de PS5 por cable, párate en Probar y dale Enter o clic para dar el permiso.');
/** Los efectos que trae la calidad puesta: los demás no se muestran. */
const extras = (): typeof TOGGLES => TOGGLES.filter(([k, , none]) => PRESETS[preset()][k] !== none);
/** Los ajustes son una sola pantalla con pestañas. */
const TABS = [['control', 'Controles'], ['graficos', 'Gráficos'], ['sonido', 'Sonido']] as const;
const tabRow = (at: number): Row => ({ name: 'Ajustes', as: 'fichas', tabs: TABS.map((t) => t[1]), tab: at, turn: (d) => showMenu(TABS[wrap(at + d, TABS.length)]![0]) });
const rasterRow = (): Row[] => (toRaster && !resting ? [{ name: 'Configuración RASTER', as: 'menor', tip: 'Proyección, música, sonido y catálogo.', go: toRaster }] : []);
const NOW = 'Al volante', ELSE = 'Lo demás';
const CAMPS: Record<string, Screen> = rallyScreens({
  bench: (map) => toBench('rally', map, career?.car ?? null), setup: () => readyName(tuneOf(career?.car ?? settings.car)), advice: adviceFor,
  career: () => career, rally: rallyNow, keep: (c) => { career = c; keepCareer(); account?.touch(); }, car: () => settings.car, cars: garage, gift: () => gift,
  show: (id, at) => showMenu(id, at), row: () => row, race: (k, map) => void start(k, map, { again: k === 'rally' && screen === 'rally-fin' }), level: () => levelRow(), gala: () => void start('rally', rallyNow().stages.at(-1)!.map, { again: true, gala: true }), hear: () => { chatting = null; converse(); }, garage: () => toGarage('rally'), back: (to) => goBack(to), esc, clock: clockText, outcome: () => outcome, film: () => filmRow(),
});
const SCREENS: Record<string, Screen> = {
  ...FRIENDS,
  ...ACCOUNT,
  ...benchScreens({
    car: benchCar, tune: () => tuneOf(benchCar()), aim: () => (bench.aim ? { id: bench.aim, name: mapOf(bench.aim).name } : null), show: (id) => showMenu(id), back: (to) => goBack(to === 'garaje' ? SCREENS['puesta']!.back! : to),
    keep: (t) => { if (sameTune(t, FACTORY)) delete settings.tunes[benchCar()]; else settings.tunes[benchCar()] = t; save(); account?.touch(); },
  }),
  ...CAMPS,
  rally: { ...CAMPS['rally']!, scene: () => { const s = career ? stageOf(career)?.map : rallyNow().stages[0]!.map, at = rows[row]?.name; return s && at !== 'Carro' && at !== 'Taller' && at !== 'Puesta a punto' ? { kind: 'lugar', map: s } : null; } },
  'rally-extra': { ...CAMPS['rally-extra']!, scene: () => { const x = career && extraOf(career); return x ? { kind: 'lugar', map: x.map } : null; } },
  escuela: {
    title: 'Escuela', back: 'inicio', scene: () => ({ kind: 'lugar', map: 'travesia' }), sub: () => 'Pasos cortos en campo abierto, sin rivales.',
    rows: () => [
      { name: 'Empezar', as: 'corre', tip: 'Cada paso dice qué botón es en lo que tengas en la mano. Se puede saltar cualquiera.', go: () => void start('escuela', 'travesia', { luck: null }) },
      backRow('inicio'),
    ],
    info: () => (fingers ? '' : controls()),
  },
  'escuela-fin': {
    title: 'Listo', back: 'inicio', sub: () => 'Ya sabes todo lo que hace falta para correr.',
    rows: () => [
      { name: 'Empezar el rally', tip: 'La historia, etapa por etapa. Cada una entrega un carro.', go: () => { kind = 'rally'; showMenu('rally'); } },
      { name: 'Correr la Travesía', tip: 'Ocho kilómetros sin camino marcado.', go: () => { kind = 'travesia'; showMenu('travesia'); } },
      { name: 'Repetir la escuela', go: () => void start('escuela', 'travesia', { luck: null }) },
      backRow('inicio'),
    ],
    info: controls,
  },
  inicio: {
    title: 'DAKART',
    rows: () => [
      { name: 'Solo', about: 'Los rallys por etapas, la Travesía y las carreras sueltas.', value: () => (career && !complete(career) ? `${rallyNow().name}, etapa ${career.stage + 1}` : ''), go: () => showMenu('carreras') },
      { name: 'MULTIJUGADOR', about: 'Hasta cuatro en este equipo, o veinte por internet.', go: () => { happening = null; trouble = ''; showMenu('amigos'); void lookAround(); } },
      { name: 'Escuela de manejo', tip: 'Los controles, paso a paso.', value: () => (store.get('escuela') ? '' : 'empieza aquí'), go: () => showMenu('escuela') },
      { name: 'En vivo', tip: 'Mira las carreras de otros y entra a los eventos.', value: () => (agenda[0] ? `evento ${whenOf(agenda[0].at, serverNow())}` : ''), go: () => { happening = null; trouble = ''; showMenu('ver'); void lookAround(); void lookEvents(); } },
      { name: 'Garaje', tip: 'Tu carro, su puesta a punto, tu nombre y tu país.', value: () => carById(settings.car).name, go: () => toGarage('inicio') },
      { name: 'Ajustes', tip: 'Control, gráficos y sonido.', go: () => showMenu('ajustes') },
    ],
    ...(videoCard.soft ? { info: () => '<p class="bad"><b>Va lento porque dibuja sin la tarjeta de video.</b> Cómo prenderla: Ajustes, Gráficos.</p>' } : {}),
  },
  carreras: {
    title: 'Solo', back: 'inicio', look: 'tarjetas', scene: PLAIN,
    rows: () => {
      return [
        ...rallies().map((r): Row => {
          const c = careerOf(r.year), s = c && stageOf(c);
          return {
            name: r.name, as: 'foto', img: s?.map ?? r.stages[c ? r.stages.length - 1 : 0]!.map, shot: 1,
            about: !c ? r.about : s ? `Vas en la etapa ${c.stage + 1} de ${r.stages.length}, ${mapOf(s.map).name}. ${standing(c)}.º en la general.` : `Terminado: ${standing(c)}.º en la general. Puedes ver la premiación o empezar otro.`,
            go: () => { pickRally(r.year); kind = 'rally'; showMenu('rally'); },
          };
        }),
        { name: 'Travesía', as: 'foto', img: 'duna', about: 'Ocho kilómetros sin camino marcado.', go: () => { kind = 'travesia'; showMenu('travesia'); } },
        { name: 'Carrera libre', as: 'foto', img: 'bosque', about: 'Tú escoges pista y rivales.', go: () => { kind = 'libre'; showMenu('libre'); } },
        { name: 'Contrarreloj', as: 'foto', img: 'canon', about: 'Contra tu mejor tiempo.', go: () => { kind = 'contra'; showMenu('contra'); } },
        { name: 'Clásico', as: 'foto', img: 'nieve', about: `Nueve pistas seguidas. Vas en la ${open(progress) + 1}.`, go: () => { kind = 'historia'; pick.chapter = open(progress); showMenu('historia'); } },
        backRow('inicio'),
      ];
    },
  },
  historia: {
    title: () => mapById(STORY[pick.chapter]!.map).name, back: 'carreras', scene: () => (rows[row]?.group === YOURS ? null : { kind: 'lugar', map: STORY[pick.chapter]!.map }),
    sub: () => STORY[pick.chapter]!.before.join(' '),
    rows: () => [
      { name: 'Correr', as: 'corre', go: () => void start('historia', STORY[pick.chapter]!.map) },
      { name: 'Capítulo', group: RACE, value: () => `${pick.chapter + 1} de ${STORY.length}`, turn: (d) => { pick.chapter = wrap(pick.chapter + d, open(progress) + 1); showMenu('historia', row); } },
      levelRow(RACE), carRow(), backRow('carreras'),
    ],
    info: () => { const c = STORY[pick.chapter]!, s = progress.stars[c.map]; return `<p>${starsOf(s ?? 0)}</p><p class="dim">Pasa: llega entre los ${PASS[settings.level]} primeros. Segunda estrella: gana. Tercera: ${esc(c.goal.text.toLowerCase())}.</p>`; },
  },
  libre: {
    title: 'Carrera libre', back: 'carreras', scene: placeOf(() => MAPS[pick.map]!.id),
    rows: () => [
      { name: 'Correr', as: 'corre', go: () => void start('libre', MAPS[pick.map]!.id) },
      { name: 'Mapa', group: RACE, value: () => MAPS[pick.map]!.name, turn: (d) => { pick.map = wrap(pick.map + d, MAPS.length); showMenu('libre', row); } },
      { name: 'Rivales', group: RACE, value: () => String(pick.rivals), turn: (d) => { pick.rivals = 1 + wrap(pick.rivals - 1 + d, 7); } },
      levelRow(RACE), carRow(), benchRow('libre', () => MAPS[pick.map]!.id), backRow('carreras'),
    ],
    info: () => (rows[row]?.group === YOURS ? specs() : ''),
  },
  contra: {
    title: 'Contrarreloj', back: 'carreras', scene: placeOf(() => MAPS[pick.map]!.id), sub: () => 'Tú contra tu mejor vuelta. El carro azul es tu fantasma.',
    rows: () => [
      { name: 'Correr', as: 'corre', go: () => void start('contra', MAPS[pick.map]!.id) },
      { name: 'Mapa', group: RACE, value: () => MAPS[pick.map]!.name, turn: (d) => { pick.map = wrap(pick.map + d, MAPS.length); } },
      carRow(), benchRow('contra', () => MAPS[pick.map]!.id), backRow('carreras'),
    ],
    info: () => { const t = progress.times[MAPS[pick.map]!.id]; return `<p>Mejor tiempo: <b>${t ? clockText(t) : 'sin marca'}</b></p>`; },
  },
  travesia: {
    title: 'Travesía', back: 'carreras', scene: placeOf(() => TREKS[pick.land]!.id),
    rows: () => [
      { name: 'Correr', as: 'corre', tip: () => `Busca la torre roja y blanca de cada hito, o su humo. En su círculo verde, mantén <b>F</b>, el clic o <b>${btn('X')}</b> del control: te reparan y te llenan el tanque.`, go: () => void start('travesia', TREKS[pick.land]!.id) },
      { name: 'Lugar', group: RACE, value: () => TREKS[pick.land]!.name, turn: (d) => { pick.land = wrap(pick.land + d, TREKS.length); showMenu('travesia', row); } },
      { name: 'Hitos', group: RACE, tip: 'Los fijos son siempre los mismos y guardan tu marca. Al azar cambian en cada salida.', value: () => (pick.random ? 'al azar' : 'fijos'), turn: () => { pick.random = !pick.random; showMenu('travesia', row); } },
      { name: 'Rivales', group: RACE, value: () => (pick.crew ? String(pick.crew) : 'solo'), turn: (d) => { pick.crew = wrap(pick.crew + d, 8); } },
      levelRow(RACE), carRow(), benchRow('travesia', () => TREKS[pick.land]!.id), backRow('carreras'),
    ],
    info: () => `${pick.random ? '' : `<p>Mejor tiempo: <b>${progress.times[TREKS[pick.land]!.id] ? clockText(progress.times[TREKS[pick.land]!.id]!) : 'sin marca'}</b></p>`}`,
  },
  garaje: {
    title: () => carById(eyed()).name, back: 'inicio', tight: true,
    sub: () => { const c = carById(eyed()); return carOpen(progress, c.id) ? 'Listo para salir.' : `Se gana al pasar la etapa ${c.day} del rally${c.after ? `, o ${mapById(c.after).name} en Clásico` : ''}.`; },
    rows: () => [
      { name: 'Carro', group: YOURS, tip: () => `Tienes ${garage().length} de ${CARS.length}.`, value: () => (carOpen(progress, eyed()) ? carById(eyed()).name : `${carById(eyed()).name}, por ganar`), turn: (d) => { const id = SHELF[wrap(SHELF.indexOf(eyed()) + d, SHELF.length)]!; eyeing = carOpen(progress, id) ? null : id; if (!eyeing) { settings.car = id; fresh(); } showMenu('garaje', row); } },
      { name: 'Color', group: YOURS, value: () => `${settings.paint + 1} de ${PAINTS.length}`, turn: (d) => { settings.paint = wrap(settings.paint + d, PAINTS.length); fresh(); } },
      ...(eyeing ? [] : [benchRow('garaje')]),
      nameRow(), landRow(fresh), ...accountRow(), backRow(SCREENS.garaje!.back!),
    ],
    info: () => `${flagSvg(countryById(settings.land))}${specs()}`,
  },
  pausa: {
    title: 'Pausa', look: 'dos', sub: () => (race?.net ? 'La carrera sigue sin ti.' : (race?.track.map.name ?? '')),
    rows: () => [
      { name: 'Seguir', as: 'corre', go: () => setPaused(false) },
      ...(!half?.n && sound && !radio?.dead ? [{ name: 'Radio', group: NOW, tip: () => fingers ? 'La música del carro.' : `Manejando: ${device === 'mando' ? 'hundir el stick derecho' : 'tecla <b>G</b>'}.`, value: () => (settings.radio ? SONGS[radio?.at ?? 0]!.name : 'apagada'), turn: dial }] : []),
      ...(half || !canSave() || opening || ride ? [] : [{ name: 'Tomar una foto', group: NOW, tip: () => fingers ? 'La carrera se congela y le das vueltas al carro con el dedo.' : `Manejando: ${device === 'mando' ? 'hundir los dos sticks a la vez' : 'tecla <b>O</b>'}.`, go: openPhoto }]),
      ...(fingers && !half && !opening ? [...(ride ? [] : [{ name: 'Volver a la vía', group: NOW, tip: 'Pone el carro otra vez en el camino.', go: () => { setPaused(false); rescue(); } }]), { name: 'Transmisión en vivo', group: NOW, value: () => ({ no: 'apagada', mini: 'en una esquina', grande: 'en toda la pantalla' })[air], turn: () => { openTv(NEXT[air]); } }] : []),
      { name: 'Vista', group: NOW, tip: () => `Manejando: ${fingers ? 'el botón de la cámara, arriba' : device === 'mando' ? btn('Y') : 'tecla <b>C</b>'}.`, value: () => ({ cerca: 'cerca', lejos: 'lejos', capo: 'capó', cabina: 'cabina' })[VIEWS[settings.view]!], turn: (d) => { settings.view = wrap(settings.view + d, VIEWS.length); stage.view = VIEWS[settings.view]!; save(); } },
      ...(race?.net && (!show || ride) ? voiceRows(NOW) : []),
      { name: 'Ajustes y controles', group: ELSE, go: () => showMenu('ajustes') },
      ...(toRaster ? [{ name: 'Configuración RASTER', group: ELSE, tip: 'Proyección, música, sonido y catálogo.', go: toRaster }] : []),
      ...(race?.net ? [{ name: 'Volver a la sala', group: ELSE, go: quit }] : [{ name: 'Volver a empezar', group: ELSE, go: () => abandon(true) }, { name: 'Dejar la carrera', group: ELSE, go: () => abandon() }]),
    ],
  },
  control: {
    title: 'Ajustes', back: 'inicio', scene: PLAIN,
    rows: () => [
      tabRow(0),
      { name: 'Cambios con teclado', tip: '<b>E</b> sube y <b>Q</b> baja. En manual, cambia cuando el tacómetro se ponga rojo.', value: () => (settings.keyGears === 'manual' ? 'manuales' : 'automáticos'), turn: () => { settings.keyGears = settings.keyGears === 'manual' ? 'auto' : 'manual'; save(); } },
      { name: 'Cambios con control', tip: padKeys, value: () => (settings.padGears === 'manual' ? 'manuales' : 'automáticos'), turn: () => { settings.padGears = settings.padGears === 'manual' ? 'auto' : 'manual'; save(); } },
      { name: 'Cambiar con', tip: padKeys, value: () => (settings.padShift === 'gatillos' ? `${btn('LT')} y ${btn('RT')}` : `${btn('LB')} y ${btn('RB')}`), turn: () => { settings.padShift = settings.padShift === 'gatillos' ? 'botones' : 'gatillos'; save(); }, off: () => settings.padGears !== 'manual' },
      { name: 'Vibración', tip: () => `Se sienten los golpes, las caídas, los cambios, el piso y las llantas cuando patinan. ${padState()}`, value: () => ['no', 'suave', 'completa'][settings.rumble]!, turn: (d) => { settings.rumble = wrap(settings.rumble + d, 3) as 0 | 1 | 2; save(); trial = clock + TRIAL; } },
      { name: 'Gatillos duros (PS5)', tip: () => `En primera el acelerador pesa y se suelta al subir de marcha. ${stiffState()}`, value: () => (settings.stiff ? 'sí' : 'no'), turn: () => { settings.stiff = !settings.stiff; save(); } },
      { name: 'Probar', tip: () => `${padState()} ${stiffState()}`, go: () => { trial = clock + TRIAL; if (settings.stiff && stiff.state === 'libre') void stiff.ask().then(() => { trial = clock + TRIAL; refresh(); }); } },
      ...rasterRow(), backRow('inicio'),
    ],
    info: () => controls() + '<p class="dim">Para mirar atrás, deja oprimida la <b>Z</b> o lleva el stick derecho hacia abajo. Desde la cabina se mira el retrovisor.</p>',
  },
  graficos: {
    title: 'Ajustes', back: 'inicio', scene: PLAIN,
    rows: () => [
      tabRow(1),
      { name: 'Calidad', tip: 'Si va lento, baja la calidad. Automática mide este equipo. En todas, el dibujo se achica un poco si baja de 30 cuadros.', value: () => (settings.preset === 'auto' ? `Automática (${NAMES[preset()]})` : NAMES[settings.preset]), turn: (d) => { const l = ['auto', ...Object.keys(PRESETS)] as Settings['preset'][]; settings.preset = l[wrap(l.indexOf(settings.preset) + d, l.length)]!; settings.off = []; save(); applyQuality(); } },
      { name: 'Efectos', tip: () => (extras().length ? 'Para quitar uno por uno los que trae esta calidad.' : 'Esta calidad no trae efectos para quitar.'), value: () => (extras().length ? `${extras().filter(([k]) => !settings.off.includes(k)).length} de ${extras().length}` : 'ninguno'), go: () => { if (extras().length) showMenu('efectos'); }, off: () => !extras().length },
      { name: 'Cámara tranquila', tip: 'Menos sacudidas y menos ladeo.', value: () => (settings.calm ? 'sí' : 'no'), turn: () => { settings.calm = !settings.calm; save(); applyQuality(); } },
      { name: 'Presentación de la etapa', tip: 'La entrada antes de correr: la tierra, los equipos y la carta.', value: () => (settings.opening ? 'sí' : 'no'), turn: () => { settings.opening = !settings.opening; save(); } },
      { name: 'Ver cuadros por segundo', value: () => (settings.fps ? 'sí' : 'no'), turn: () => { settings.fps = !settings.fps; save(); applyQuality(); } },
      ...rasterRow(), backRow('inicio'),
    ],
    info: () => (videoCard.soft ? NO_CARD : `<p class="dim">Tarjeta de video: ${esc(videoCard.name)}.</p>`),
  },
  efectos: {
    title: 'Efectos', back: 'graficos', tight: true, scene: PLAIN, sub: () => `Los que trae la calidad ${NAMES[preset()]}. Quitar algunos la hace más rápida.`,
    rows: () => [
      ...extras().map(([k, name]): Row => ({ name, value: () => (settings.off.includes(k) ? 'no' : 'sí'), turn: () => { settings.off = settings.off.includes(k) ? settings.off.filter((v) => v !== k) : [...settings.off, k]; save(); applyQuality(); } })),
      backRow('graficos'),
    ],
  },
  sonido: {
    title: 'Ajustes', back: 'inicio', scene: PLAIN,
    rows: () => [
      tabRow(2),
      { name: 'Radio del carro', value: () => (settings.radio ? LOUDS[settings.loud]! : 'no'), turn: (d) => { const v = wrap((settings.radio ? settings.loud + 1 : 0) + d, 4); settings.radio = v > 0; if (v) settings.loud = v - 1; save(); } },
      { name: 'Voz de los narradores', value: () => (settings.voice ? 'sí' : 'no'), turn: () => { settings.voice = !settings.voice; if (!settings.voice) quiet(); else if (audio) void loadVoice(audio); save(); } },
      { name: 'Música de la transmisión', value: () => (settings.bed ? 'sí' : 'no'), turn: () => { settings.bed = !settings.bed; save(); } },
      { name: 'Sonido con ubicación', tip: 'Cada cosa suena desde donde está: a los lados, atrás, arriba o abajo. Con audífonos se nota mucho más.', value: () => (settings.space && !half ? 'sí' : 'no'), turn: () => { settings.space = !settings.space; sound?.space(deep()); save(); }, off: () => !!half },
      { name: 'Todo el sonido', value: () => (muted ? 'no' : 'sí'), turn: () => setMuted(!muted) },
      ...rasterRow(), backRow('inicio'),
    ],
    info: () => `<p>${fingers ? 'La canción se cambia desde la pausa' : 'Manejando, <b>G</b> o hundir el stick derecho cambia de canción'}; después de la última se apaga.</p><dl class="stats">${SONGS.map((s) => `<div><dt>${s.name}</dt><dd>${s.style}</dd></div>`).join('')}</dl><p class="dim">La voz de quien relata está hecha con ElevenLabs (elevenlabs.io).</p>`,
  },
  fin: {
    title: () => (race!.racers[0]!.out ? 'Fuera de carrera' : kind === 'contra' || (race!.trek && race!.solo) ? clockText(official(race!.racers[0]!)) : race!.place === 1 ? 'Ganaste' : `${race!.place}.º puesto`),
    sub: () => {
      const r = race!, left = r.racers.filter((a, n) => n && !a.finish && !a.out).length, first = r.racers.filter((a) => a.finish).sort((a, b) => official(a) - official(b))[0];
      const rest = !tent || r.racers.length < 2 ? '' : left ? ` ${left === 1 ? 'Sigue 1 carro' : `Siguen ${left} carros`} en carrera.` : first ? ` Ganó ${first.name}.` : ' No llegó nadie.';
      if (race!.trek) return `${race!.trek.next} de ${race!.track.world!.hitos.length} hitos. Recorriste ${(chart.gone / 1000).toFixed(1).replace('.', ',')} km.${kind === 'travesia' && luck === undefined && race!.racers[0]!.finish ? (bestBefore && official(race!.racers[0]!) >= bestBefore ? ` Tu marca sigue siendo ${clockText(bestBefore)}.` : ' Nueva marca.') : ''}${rest}`;
      if (race!.racers[0]!.out) return `El carro quedó inutilizable a ${((race!.finishS - race!.racers[0]!.car.s) / 1000).toFixed(1).replace('.', ',')} km de la meta.${rest}`;
      if (kind === 'contra') return bestBefore && race!.racers[0]!.finish >= bestBefore ? `Tu marca sigue siendo ${clockText(bestBefore)}.` : 'Nueva marca.';
      if (kind === 'libre' || kind === 'extra' || race!.net) return `${race!.track.map.name}.${rest}`;
      const c = STORY[pick.chapter]!;
      return verdict!.pass ? c.after : `Para pasar hay que llegar entre los ${PASS[race!.level]} primeros.`;
    },
    rows: () => tent && race!.net ? [
      ...(running(race!) ? [{ name: 'Ver transmisión', as: 'corre' as const, go: watch }] : []),
      { name: 'Ir a la sala', go: () => showMenu('sala') },
    ] : [
      ...(tent && running(race!) ? [{ name: 'Ver transmisión', as: 'corre' as const, go: watch }] : []),
      ...(kind === 'historia' && verdict!.pass && pick.chapter < STORY.length - 1 ? [{ name: 'Siguiente', go: () => { pick.chapter++; showMenu('historia'); } }] : []),
      ...(kind === 'travesia' && luck === undefined && race!.racers[0]!.finish && pick.land < TREKS.length - 1 ? [{ name: 'Siguiente etapa', go: () => { pick.land++; showMenu('travesia'); } }] : []),
      ...(kind === 'rally' || kind === 'extra' ? [{ name: 'Seguir', as: 'corre' as const, go: () => showMenu('rally-fin') }] : [{ name: 'Otra vez', go: () => void start(kind, race!.track.map.id, { luck, again: true }) }]),
      ...filmRow(),
      ...(kind === 'travesia' && luck !== undefined ? [{ name: 'Otros hitos', go: () => void start(kind, race!.track.map.id) }] : []),
      ...(kind === 'rally' || kind === 'extra' ? [] : [{ name: 'Salir al menú', go: () => showMenu(kind) }]),
    ],
    info: () => {
      const k = race!.tally, d = (n: string, v: string): string => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
      const head = kind === 'historia' ? `<p>${starsOf(verdict!.stars)} ${verdict!.car ? `<b>Ganaste el ${esc(verdict!.car)}</b>` : ''}</p>` : '';
      return `${head}<dl class="stats">${d('Tiempo', clockText(official(race!.racers[0]!) || race!.racers[0]!.out || race!.time))}${race!.racers[0]!.fine ? d(race!.racers[0]!.fine > 0 ? 'Penalización' : 'Descuento', fineText(race!.racers[0]!.fine)) : ''}${d('Máxima', `${Math.round(k.top * 3.6)} km/h`)}${d('Derrape', `${Math.round(k.drift)} m`)}${d('Mejor salto', `${k.bestJump.toFixed(1).replace('.', ',')} s`)}${d('Rozando', String(k.near))}${d('Derribos', String(k.downs))}</dl>`;
    },
  },
};
const NAMES: Record<Preset, string> = { minima: 'Mínima', baja: 'Baja', media: 'Media', alta: 'Alta', ultra: 'Ultra' };
let screen = 'inicio', row = 0, rows: Row[] = [];
/** La opción en la que se quedó cada pantalla, para volver a ella. */
const left: Record<string, string> = {};
const goBack = (to: string): void => { showMenu(resting && to === 'inicio' ? 'pausa' : to); const i = rows.findIndex((r) => r.name === left[to]); if (i > 0) { row = i; paintMenu(); } };
function showMenu(id: string, at = 0): void {
  id = ALIAS[id] ?? id;
  if (resting) { if (OVER.has(id)) return rest(id, at); setPaused(false); }
  pre = false;
  $('account').hidden = id !== 'cuenta' || !!account?.on;
  $('account-go').textContent = joining === 'nueva' ? 'Crear cuenta' : 'Entrar';
  field('ac-pass').autocomplete = joining === 'nueva' ? 'new-password' : 'current-password';
  opening?.close();
  if (lift) endHelp();
  openTv('no');
  if (mode !== 'menu') { sound?.music(0.28); sound?.tune('ciudad', 3); }
  mode = 'menu';
  account?.back();
  const on = rows[row];
  if (screen !== id && on) left[screen] = on.name;
  screen = id;
  if (photo) closePhoto();
  if (id !== 'garaje') eyeing = null;
  lesson = null;
  $('hud-lesson').hidden = true;
  document.body.classList.remove('racing');
  half?.racing(false);
  watching = false;
  // Se salió de la carrera que estaba al aire: quien la miraba espera la próxima.
  if (cast?.sala?.phase === 'carrera' && !(id === 'fin' && tent)) cast.send({ t: 'cierra' });
  if (id !== 'fin' && race?.net) link?.release(race);
  // El resultado del rally se ve sin la carrera de fondo.
  if (id !== 'fin') { race = null; tent = false; show = false; ride = 0; document.body.classList.remove('riding'); stage.home = false; }
  if (waiting) { waiting = false; closeLoading($('load')); }
  if (!race) tags.build(null);
  // Lo que se estaba diciendo al llegar se termina de oír mientras se mira el resultado.
  if (id !== 'rally-fin') voices.clear();
  if (id.startsWith('rally') && settings.voice && audio) loadStory();
  // La próxima etapa se va armando mientras se está en el campamento.
  if (id.startsWith('rally') && career && !hand) { const next = stageOf(career)?.map; if (next && !tracks.has(next)) prepare(next, (m, t) => { if (!tracks.has(m)) { if (tracks.size > 2) tracks.delete(tracks.keys().next().value!); tracks.set(m, t); } }); }
  const ahead = id === 'sala' && !half && !hand && link?.sala?.phase === 'espera' && link.sala.rally ? roomStage(link.sala)?.map : undefined;
  if (ahead && !tracks.has(ahead)) prepare(ahead, (m, t) => { if (!tracks.has(m)) { if (tracks.size > 2) tracks.delete(tracks.keys().next().value!); tracks.set(m, t); } });
  $('hud').hidden = true;
  $('intro').hidden = true;
  $('menu').hidden = false;
  help();
  held.clear();
  rows = SCREENS[id]!.rows();
  row = clamp(at, 0, rows.length - 1);
  paintMenu();
}
/** Con qué se maneja el menú, según lo que se tenga en la mano. */
function help(): void { put('menu-help', mode !== 'menu' && !resting ? '' : half?.pads().length || device === 'mando' ? `Cruceta o stick para moverse · ${btn('A')} para elegir · ${btn('B')} para volver` : 'Flechas para moverse · Enter para elegir · Escape para volver'); }
/** El título del menú. En la portada va el logo dibujado. */
function setTitle(text: string): void {
  const t = $('menu-title');
  if (text === 'DAKART') t.innerHTML = dakartLogo(); else t.textContent = text;
}
let buttons: HTMLButtonElement[] = [];
const backdrop = new Backdrop($('scene'));
/** El botón que queda hacia ese lado. Volver, con el dedo, no se ve. */
const beside = (way: Way): number => near(buttons.map((b) => (b.offsetParent ? b.getBoundingClientRect() : null)), row, way);
function paintMenu(): void {
  const s = SCREENS[screen]!, box = $('menu-rows'), top = box.scrollTop, was = $('menu').dataset.screen;
  backdrop.show(resting || mode !== 'menu' ? null : (s.scene?.() ?? null));
  $('menu').dataset.look = s.look ?? '';
  help(); converse();
  $('menu').dataset.screen = screen;
  $('menu').classList.toggle('tight', !!s.tight);
  setTitle(typeof s.title === 'string' ? s.title : s.title());
  $('menu-sub').textContent = s.sub?.() ?? '';
  buttons = rows.map((r, i) => {
    const b = document.createElement('button');
    b.className = `row ${r.as ?? ''}`;
    b.tabIndex = -1;
    b.setAttribute('role', 'menuitem');
    b.setAttribute('aria-selected', String(i === row));
    if (r.off?.()) b.setAttribute('aria-disabled', 'true');
    if (r.tabs) {
      b.append(...r.tabs.map((t, n) => { const q = document.createElement('span'); q.textContent = t; q.classList.toggle('on', n === r.tab); return q; }));
      b.addEventListener('click', (e) => { const n = [...b.children].indexOf((e.target as Element).closest('span')!); if (n >= 0 && n !== r.tab) { sound?.tick('mueve'); showMenu(TABS[n]![0]); } });
      return b;
    }
    if (r.img) b.style.setProperty('--foto', `url("${photosOf(r.img)[r.shot ?? 0]!}")`);
    const n = document.createElement('span');
    n.textContent = r.name;
    b.append(n);
    if (r.about) { const a = document.createElement('small'); a.textContent = r.about; if (!r.as) b.classList.add('big'); b.append(a); }
    if (r.value) { const v = document.createElement('span'); v.className = r.turn ? 'val turn' : 'val'; v.textContent = r.value(); b.append(v); }
    b.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch' && row !== i) { row = i; paintMenu(); } });
    b.addEventListener('click', (e) => {
      row = i;
      if (fingers && r.type) typeRow(r);
      // La flecha de la izquierda devuelve; el resto del renglón avanza.
      const v = r.turn && !r.go ? b.querySelector('.val')?.getBoundingClientRect() : null;
      press(r.go ? 'ok' : v && e.detail > 0 && e.clientX < v.left + Math.max(44, v.width / 2) && e.clientX > v.left - 24 ? 'left' : 'right');
    });
    return b;
  });
  // Los que van juntos quedan en su propio bloque, con su título.
  const blocks: HTMLElement[] = [];
  rows.forEach((r, i) => {
    if (!r.group) { blocks.push(buttons[i]!); return; }
    let g = blocks.at(-1);
    if (g?.dataset.group !== r.group) {
      g = document.createElement('section'); g.className = 'group'; g.dataset.group = r.group;
      const h = document.createElement('h3'); h.textContent = r.group; g.append(h);
      if (r.note) { const p = document.createElement('p'); p.textContent = r.note; g.append(p); }
      blocks.push(g);
    }
    g.append(buttons[i]!);
  });
  box.replaceChildren(...blocks);
  // Con el dedo la lista se arrastra: repintarla no puede devolverla a otro lado.
  if (fingers && was === screen) box.scrollTop = top; else if (row === 0) box.scrollTop = 0; else buttons[row]?.scrollIntoView({ block: 'nearest' });
  const tip = rows[row]?.tip;
  $('menu-info').innerHTML = `${tip ? `<p class="tip">${typeof tip === 'string' ? tip : tip()}</p>` : ''}${s.info?.() ?? ''}`;
}
/** Un renglón que se escribe: con el dedo abre el teclado del celular, y cada letra le llega como si fuera del computador. */
function typeRow(r: Row): void {
  const i = document.createElement('input');
  i.id = 'typer'; i.type = 'text'; i.autocomplete = 'off'; i.value = ' '; i.setAttribute('autocapitalize', 'characters'); i.setAttribute('aria-label', r.name); i.setAttribute('enterkeyhint', 'done');
  // Siempre queda un espacio: si desaparece, es que borraron.
  i.addEventListener('input', () => { const v = i.value; i.value = ' '; if (!v) return r.type!('Backspace'); for (const c of v.replace(/^ /, '')) r.type!(c); });
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); });
  i.addEventListener('blur', () => i.remove());
  document.body.append(i);
  i.focus({ preventScroll: true });
}
function press(m: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'): void {
  if (loading) return;
  const r = rows[row]!, look = SCREENS[screen]!.look;
  // Entre tarjetas y columnas se va para donde se apunta.
  if ((m === 'left' || m === 'right' || ((m === 'up' || m === 'down') && look === 'tarjetas')) && look && !(r.turn && (m === 'left' || m === 'right'))) {
    const to = beside(m);
    if (to >= 0) { row = to; sound?.tick('mueve'); paintMenu(); }
    return;
  }
  if (m === 'up' || m === 'down') { row = wrap(row + (m === 'up' ? -1 : 1), rows.length); sound?.tick('mueve'); return paintMenu(); }
  if (m === 'back' && screen === 'pausa') { sound?.tick('no'); return setPaused(false); }
  if (m === 'back' && screen === 'publico') { sound?.tick('no'); return leave(); }
  if (m === 'back') { const to = SCREENS[screen]!.back ?? (screen === 'fin' ? (race?.net ? 'sala' : kind === 'rally' || kind === 'extra' ? 'rally-fin' : kind) : ''); if (to) { sound?.tick('no'); goBack(to); } return; }
  if (m === 'ok' && r.go) { sound?.tick('entra'); return r.go(); }
  if (r.turn) { sound?.tick(r.off?.() ? 'no' : 'mueve'); r.turn(m === 'left' ? -1 : 1); if (mode === 'menu' || resting) paintMenu(); }
}

// ---- Empezar y terminar ----
let loading = false;
/** Calcula el sonido de los motores que corren. */
const engines = async (): Promise<void> => { if (audio && settings.voice) { void loadVoice(audio); if (race?.tale) loadStory(); } if (sound && race && mode !== 'menu') await sound.load(race.racers.map((a) => a.car.spec.id), lookOf(race.track.map.id), nextFrame); };
const nextFrame = (): Promise<void> => new Promise((ok) => (hand ? ok() : requestAnimationFrame(() => setTimeout(ok, 0))));
async function start(k: Kind, map: string, o: { luck?: number | null; car?: string; level?: Level; seed?: number; demo?: boolean; show?: boolean; /** De copiloto de este piloto. */ ride?: number; cast?: boolean; /** Repite la misma carrera: ya se presentó. */ again?: boolean; crew?: { id: number; name: string; car: string; paint: number; land?: string }[]; /** No es la carrera: es la previa de este evento. */ pre?: DakartEvent; /** Este computador lleva los carros de la máquina. */ drive?: boolean; /** La sala corre con ayuda y penalizaciones. */ rules?: boolean; /** Etapa del rally con amigos, y de cuál. */ stage?: number; year?: Year; /** No se corre: es la premiación del rally. */ gala?: boolean } = {}): Promise<void> {
  if (loading) return;
  loading = true;
  pre = false;
  opening?.close();
  if (lift) endHelp();
  pre = !!o.pre;
  const l = Object.keys(PRESETS) as Preset[], play = kept ?? auto, mine = nextTry(l, best, play, drops, kept === null && pace.easy);
  const want = o.show && !o.ride && rich ? l[Math.min(l.indexOf('alta'), l.indexOf(mine) + 1)]! : mine;
  kept = o.show && !o.ride ? play : null;
  if (settings.preset === 'auto' && (auto !== want || going)) { auto = want; applyQuality(); }
  kind = k;
  if (!o.demo && !o.crew) run = { k, map, o: { luck: o.luck, car: o.car, level: o.level, seed: o.again ? undefined : o.seed } };
  const m = mapOf(map);
  $('load-name').textContent = m.name;
  $('load-place').textContent = m.place;
  if (!hand) await openLoading($('load'), map, !!trekById(map));
  $('load').hidden = false;
  $('menu').hidden = true;
  put('menu-help', '');
  openTv('no');
  await nextFrame();
  await nextFrame();
  seed = o.seed ?? (k === 'contra' ? 7 : Math.floor(Math.random() * 1e6));
  // Los hitos de siempre son los de la campaña. En lo demás salen al azar, y con amigos les tocan los mismos a todos.
  luck = !trekById(map) || o.luck === null || k === 'rally' || (k === 'travesia' && !pick.random) ? undefined : (o.luck ?? seed);
  const level = o.level ?? (k === 'contra' ? 'normal' : settings.level);
  const own = (k === 'rally' || k === 'extra') && !o.crew ? career : null, van = o.crew && o.stage !== undefined && !o.show ? mule() : null;
  outcome = null;
  race = newRace({ drive: o.drive, rules: o.crew ? !!o.rules : !o.demo && k !== 'escuela' && !!trekById(map), tale: own && k === 'rally' && !o.gala ? taleOf(own) : o.stage !== undefined && o.crew && !o.show ? (taleWith(o.stage, o.crew.map((c) => c.name), o.year) ?? undefined) : undefined, map, car: own?.car ?? o.car ?? settings.car, level, seed, paint: o.demo ? 9 : settings.paint, land: settings.land, rivals: k === 'contra' || k === 'escuela' || (o.cast && o.crew?.length === 1) ? 0 : k === 'libre' ? pick.rivals : k === 'travesia' && !o.demo ? pick.crew : 7, track: trackOf(map, luck), tune: o.demo ? FACTORY : tuneOf(own?.car ?? o.car ?? settings.car), name: o.demo ? GUESTS[seed % GUESTS.length]! : cleanName(settings.name), crew: o.crew, me: link?.id, ride: o.ride, cast: o.cast });
  if (own) board(own, race);
  hauled = van ? race : null;
  if (van) { board(van.own, race); if (race.tale) race.tale.kits = van.own.kits; }
  reel = null; moments = new Moments();
  if (k === 'contra' || k === 'escuela') race.time = -3.4;
  lesson = k === 'escuela' ? new Lesson(hands()) : null;
  handsWere = '';
  seen.delete('lesson');
  $('hud-lesson').hidden = true;
  stage.reset();
  stage.load(race.track);
  notes = race.trek ? [] : readNotes(race);
  tent = false; show = !!o.show; ride = o.ride ?? 0; watching = show && !ride; ended = false; callboard.clear();
  document.body.classList.toggle('riding', !!ride);
  calm = 0; lifted = false;
  over = 0; verdict = null; steer = 0; lastPlace = 0;
  tape = k === 'contra' ? { t: new Float32Array(20 * 900 * GHOST), n: 0, car: race.racers[0]!.car.spec.id } : null;
  ghost = k === 'contra' ? readGhost(map) : null;
  bestBefore = progress.times[map] ?? 0;
  sound?.tune(lookOf(map), seed);
  sound?.music(0.34);
  buildDots();
  tags.build(race);
  boomed = false;
  held.clear();
  setPaused(false);
  mode = o.demo ? 'demo' : 'race';
  // En el rally, la presentación de cada etapa se ve completa la primera vez, aunque estén apagadas. Después ya se puede saltar.
  const scene = own && k === 'rally' ? stageOf(own) : null, first = !!scene && own!.shown <= own!.stage;
  const present = (first || (settings.opening && !o.again && k !== 'escuela')) && !!race.trek && !o.demo && !o.crew && !hand;
  if (mode === 'race') { document.body.classList.add('racing'); half?.racing(true); }
  $('hud').hidden = !!o.demo;
  // El primer dibujo prepara los programas de la tarjeta de video: se hace detrás de "Cargando" para que la salida no se trabe.
  // Los de la transmisión se dejan armándose, sin esperarlos: así la primera vez que se abre ya casi están.
  // También la cabina y su vidrio roto, aunque se empiece por fuera: con una tecla se entra.
  if (!hand && !o.demo) { stage.warm = true; render(0); stage.warm = false; stage.reset(); }
  if (!hand) { render(0); stage.gl.readPixels(0, 0, 1, 1, stage.gl.RGBA, stage.gl.UNSIGNED_BYTE, new Uint8Array(4)); if (!half && !o.demo) { tiny().aside(320, 180); tiny().tryDraw(stage.aside(race, new Director(1).step(race, stage.heli, 0), clock), stage.particles, 320, 180); stage.heli.reset(); } }
  await engines();
  await nextFrame();
  loading = false;
  last = performance.now();
  if (o.pre) {
    const s = link?.sala;
    if (!link || !s) return showMenu('eventos');
    // Mientras cargaba dieron la salida.
    if (s.phase !== 'espera' && link.run) return calls.arranca(link.run);
    if (!s.event) return showMenu(show ? hall() : 'sala');
    presentStage(race, o.pre);
    closeLoading($('load'));
    return;
  }
  if (o.crew) {
    // La salida es a la misma hora para todos: se espera a que el último termine de cargar.
    if (!link) return showMenu(show ? 'ver' : 'amigos');
    if (show) {
      // Mientras cargaba pudo terminar la carrera, o empezar otra.
      if (!link.sala || link.sala.phase === 'espera') return showMenu(hall());
      const now = link.run;
      if (now && now.seed !== seed) return tuneIn(now);
      // Los que ya llegaron o quedaron fuera no son noticia.
      for (const m of link.sala.crew) if (m.finish) arrive(race, m.id, m.finish); else if (m.out) { drop(race, m.id, false); const a = race.racers.find((q) => q.id === m.id); if (a) a.haul = -1; }
      race.events.length = 0;
    }
    const ready = (): void => {
      waiting = true;
      $('load-place').textContent = show ? 'Esperando la señal' : 'Esperando a los demás';
      link?.send({ t: 'listo' });
    };
    // La presentación de la etapa, una vez. Todos la ven a la vez, y quien la salta espera en la pantalla de carga.
    const open = van && !half && settings.opening && !hand && race.trek && van.seen < o.stage! ? openWith(o.stage!, o.crew.map((c) => c.name), o.year) : [];
    if (open.length < 2) return ready();
    van!.seen = o.stage!; keepConvoy();
    presentStage(race, null, { open, first: false, locked: false, short: true }, () => { if (!link) return; void openLoading($('load'), map, true); $('load').hidden = false; ready(); });
    closeLoading($('load'));
    return;
  }
  if (o.demo) {
    closeLoading($('load'));
    // Mientras cargaba alguien tocó algo: quiere jugar, no mirar.
    if (idle >= 0) return showMenu('inicio');
    return presentStage(race);
  }
  if (o.gala) { if (career) loadStory(); closeLoading($('load')); return gala(); }
  if (k !== 'escuela') void goLive(race);
  if (present) presentStage(race, null, scene && { open: scene.open, first: own!.stage === 0, locked: first });
  closeLoading($('load'));
}
/** Vienen por el carro del jugador. `lifted`: en esta carrera ya vinieron, o no se puede. */
let lift: Recovery | null = null, lifted = false;
function callHelp(r: Race): void {
  lifted = true;
  if (!reachable(r)) return;
  lift = new Recovery(r);
  document.body.classList.add('lifting');
  put('lift-keys', fingers ? 'Toca la pantalla para seguir' : device === 'mando' ? `${btn('B')}: seguir` : device === 'celular' ? 'Un botón: seguir' : 'Enter: seguir');
  $('lift').hidden = false;
  held.clear();
}
function endHelp(): void {
  lift = null;
  stage.rescue = null;
  if (!photo) stage.tv = null;
  document.body.classList.remove('lifting');
  $('lift').hidden = true;
}
/** El final del rally: la premiación, en la última playa. Al cerrarse queda el resultado. */
function gala(): void {
  const r = race!, c = career!;
  tent = false; openTv('no'); held.clear();
  stage.home = false;
  sound?.music(0);
  if (settings.voice && audio) loadStory();
  opening = new Ceremony(r, c, {
    say(l) { if (l?.clip && heard() && storyTape()) utter([l.clip], CABIN.has(l.who) ? { seat: l.who === 'chucho' ? 0 : 1 } : {}); else quiet(); },
    keys: () => (fingers ? 'Toca la pantalla para seguir' : device === 'mando' ? `${btn('B')}: seguir · ${btn('Start')}: terminar` : device === 'celular' ? 'Un botón: seguir' : 'B: seguir · Enter: terminar'),
    award(order, called) { stage.awards = { order, called }; },
    confetti: (place, amount) => stage.confetti(r, place, amount),
    cheer(level) { if (sound) sound.ovation = level; },
    end() { opening = null; stage.awards = null; stage.tv = null; held.clear(); last = performance.now(); if (mode === 'race') showMenu('rally-fin'); },
  });
}
/** La presentación de la etapa. La carrera espera quieta hasta que termine o la salten. Con `event`, la previa: da vueltas hasta la salida. */
function presentStage(r: Race, event: DakartEvent | null = null, part: Chapter | null = null, then: (() => void) | null = null): void {
  stage.eve = true;
  sound?.music(0);
  opening = new Opening(r, {
    map: (canvas, k) => chart.tour(canvas, r, k),
    say(l) { stage.talking = l ? 1 - l.who : -1; if (l?.clips && heard()) utter(l.clips, l.who < 2 ? { seat: l.who as 0 | 1 } : {}); else if (l) quiet(); },
    keys: () => mode === 'demo' ? toPlay() : fingers ? 'Toca la pantalla para seguir' : event ? (device === 'mando' ? `${btn('B')}: otra toma · ${btn('Start')}: a la sala` : device === 'celular' ? 'Un botón: otra toma' : 'B: otra toma · Enter: a la sala') : (device === 'mando' ? `${btn('B')}: seguir · ${btn('Start')}: a la largada` : device === 'celular' ? 'Un botón: seguir' : 'B: seguir · Enter: a la largada'),
    muted: () => muted,
    nobody: mode === 'demo',
    end() { const back = pre; if (part && !then && opening?.whole && career) { career.shown = Math.max(career.shown, career.stage + 1); keepCareer(); } opening = null; stage.eve = false; stage.tv = null; stage.talking = -1; held.clear(); if (mode === 'race') sound?.music(0.34); last = performance.now(); if (back) showMenu(show ? 'publico' : 'sala'); else if (mode === 'demo') openTv('grande'); else then?.(); },
  }, event && { event, left: () => event.at - (link?.clock ?? Date.now()), crew: () => link?.crew ?? [], gather, eyes: () => link?.sala?.eyes ?? 0, me: link?.id ?? 0 }, part);
}
function finish(): void {
  if (!race) return;
  if (mode === 'demo') return showMenu('inicio');
  if (kind === 'escuela') return showMenu('escuela');
  const out = !!race.racers[0]!.out;
  // Si estaba viendo la transmisión y otros siguen corriendo, no se le quita: queda en grande y al salir ve su resultado.
  const seeing = air !== 'no' && running(race), rally = kind === 'rally' || kind === 'extra', done = (): void => (seeing ? watch() : showMenu(rally && !tent ? 'rally-fin' : 'fin'));
  if (race.net) {
    // Quien lleva los carros de la máquina no los suelta: queda viendo su resultado mientras siguen.
    if (!link || (!out && !seeing && !mine(race).length)) return showMenu(link ? 'sala' : 'amigos');
    if (out) toTent(); else { tent = true; calm = 0; }
    return done();
  }
  // Pasaron unos segundos desde la meta: con penalizaciones, el puesto pudo cambiar.
  if (race.rules) race.place = rank(race);
  const map = race.track.map.id, t = official(race.racers[0]!);
  if (kind === 'historia') verdict = judge(progress, race);
  if (kind === 'travesia' && luck === undefined && t > 0 && (!bestBefore || t < bestBefore)) progress.times[map] = t;
  if (kind === 'contra' && t > 0 && (!bestBefore || t < bestBefore)) { progress.times[map] = t; if (tape) keepGhost(map, tape); }
  gift = null;
  if (career && rally) {
    outcome = kind === 'rally' ? settle(career, race) : bonus(career, race);
    if (kind === 'rally' && outcome) gift = reach(progress, career.stage);
    keepCareer();
  }
  store.set('historia', JSON.stringify(progress));
  account?.touch();
  // Quien llegó también puede mirar cómo terminan los demás.
  if (kind === 'rally' && outcome && career && complete(career) && race.arrival) return gala();
  if (out) toTent(); else if (running(race)) { tent = true; calm = 0; }
  done();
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
/** Diez dientes, uno por segundo de taller. */
const teeth = Array.from({ length: REPAIR }, (_, i) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'path'), at = (a: number, q: number): string => `${(60 + Math.sin(a) * q).toFixed(1)} ${(60 - Math.cos(a) * q).toFixed(1)}`, a = (i / REPAIR) * Math.PI * 2 + 0.045, b = ((i + 1) / REPAIR) * Math.PI * 2 - 0.045;
  el.setAttribute('d', `M${at(a, 44)}L${at(a + 0.06, 57)}A57 57 0 0 1 ${at(b, 57)}L${at(b - 0.02, 44)}A44 44 0 0 0 ${at(a, 44)}Z`);
  document.querySelector('#hud-pit svg')!.append(el);
  return el;
});
const steps = [...document.querySelectorAll<HTMLElement>('#pit-steps li')];
const plan = [...document.querySelectorAll<SVGElement>('#hud-plan .part')], tires = [...document.querySelectorAll<SVGElement>('#hud-plan .tires rect')];
const map = new RouteMap($('hud-map') as HTMLCanvasElement), chart = new TrekMap($('hud-map') as HTMLCanvasElement, $('hud-strip') as HTMLCanvasElement, $('hud-big') as HTMLCanvasElement);
function buildDots(): void {
  const w = race!.track.world;
  if (w) chart.build(w); else { chart.free(); map.build(race!.track); }
  $('hud-compass').hidden = !w;
  $('hud-chart').classList.remove('lost'); lost = false;
  openSheet(false);
  seen.clear();
  partT = 0;
  const [wide, , long] = race!.racers[0]!.car.spec.size;
  $('hud-plan').style.setProperty('--wide', (wide / long).toFixed(3));
  $('hud-toast').replaceChildren();
  $('hud-place').hidden = race!.solo;
  $('hud-drift').hidden = true;
  $('hud-behind').hidden = true;
  $('hud-aid').hidden = true;
  $('hud-sos').hidden = true;
  $('hud-fine').hidden = true;
  $('hud-kits').hidden = !race!.tale;
  voices.clear();
}
function toast(text: string, tone = '', ms = 1500): void {
  const d = document.createElement('div');
  d.textContent = text;
  d.className = tone;
  const box = $('hud-toast');
  box.append(d);
  while (box.childElementCount > 2) box.firstElementChild!.remove();
  setTimeout(() => d.remove(), ms);
}
let lost = false;
function hud(r: Race): void {
  chips();
  tellTv(r);
  // Mientras se presentan los equipos, solo la escena.
  const intro = r.time < -3.4;
  put('hud', intro ? '0' : '1', 'v');
  $('intro').hidden = !intro;
  if (intro) put('intro-key', device === 'mando' ? btn('B') : 'Espacio');
  const me = r.racers[0]!, c = me.car;
  put('hud-n', String(r.place));
  put('hud-of', `/${r.racers.length}`);
  if (lastPlace !== r.place) { const b = $('hud-place'); b.classList.remove('up', 'down'); if (lastPlace) { void b.offsetWidth; b.classList.add(r.place < lastPlace ? 'up' : 'down'); } lastPlace = r.place; }
  put('hud-time', clockText(Math.max(0, me.finish || r.time)));
  $('hud-fine').hidden = !me.fine;
  if (me.fine) { put('hud-fine', fineText(me.fine)); $('hud-fine').classList.toggle('good', me.fine < 0); }
  // Sin señal: ni brújula ni carta. Se corre mirando el paisaje.
  const blind = !!r.tale?.blind;
  if (blind !== lost) { lost = blind; $('hud-chart').classList.toggle('lost', blind); $('hud-compass').hidden = blind || !r.track.world; if (blind) openSheet(false); }
  if (r.trek) {
    if (!blind && mapTick++ % (half && half.count > 2 ? 6 : 2) === 0) chart.draw(r, sheet);
    put('hud-km', blind ? 'Sin señal' : `Hito ${Math.min(r.trek.next + 1, r.track.world!.hitos.length)} de ${r.track.world!.hitos.length}`);
    put('hud-cap', heading(r));
    if (sheet) put('hud-known', !ride ? 'Cuadros de 1 km. Los triángulos son cumbres, con su altura en metros.' : fingers ? 'Toca un punto para marcárselo al piloto. Por fuera, se cierra.' : device === 'mando' ? `Stick: mover la mira. ${btn('A')}: marcarle el punto. ${btn('X')}: cerrar` : 'Flechas: mover la mira. Enter o clic: marcarle el punto. T: cerrar');
  } else if (mapTick++ % 2 === 0) map.draw(r);
  if (!r.trek) put('hud-km', `Faltan ${(Math.max(0, r.finishS - c.s) / 1000).toFixed(1).replace('.', ',')} km`);
  if (r.tale) {
    const name = needy(r), box = $('hud-aid');
    put('hud-kits', r.tale.kits === 1 ? '1 repuesto' : `${r.tale.kits} repuestos`);
    box.hidden = !name;
    if (name) { put('hud-aid', r.tale.kits ? (r.tale.help > 0 ? 'Prestando un repuesto…' : `Para junto a ${name} para prestarle un repuesto`) : `No te quedan repuestos para ${name}`); box.style.setProperty('--v', (r.tale.help / HELP.secs).toFixed(2)); }
  }
  if (r.rules && r.net) {
    // Un amigo varado cerca: basta con parar a su lado.
    const f = fallen(r), box = $('hud-aid');
    if (f) { put('hud-aid', me.giving ? `Ayudando a ${f.a.name}…` : `${f.a.name} necesita ayuda a ${Math.round(f.far / 10) * 10} m: para a su lado`); box.style.setProperty('--v', (me.giving ? me.aid / AID.secs : 0).toFixed(2)); box.hidden = false; } else if (!r.tale || !needy(r)) box.hidden = true;
  }
  $('hud-sos').hidden = !me.sos;
  if (me.sos) {
    const h = r.help, come = h.tow ? Math.ceil(h.tow.at - r.time) : 0, who = h.who > 0 ? r.racers[h.who]!.name : '';
    put('sos-sub', me.aid > 0.1 ? `Te están ayudando: ${Math.max(1, Math.ceil(AID.secs - me.aid))}` : who ? `${who} viene a ayudarte` : h.tow ? (come > 0 ? `La asistencia llega en ${come} s${r.net ? '. Un amigo puede llegar antes' : ''}` : 'Llegó la asistencia') : `Si alguien para a tu lado, sigues: quedan ${Math.max(0, Math.ceil(h.until - r.time))} s`);
    $('hud-sos').style.setProperty('--v', (me.aid / AID.secs).toFixed(2));
  }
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
  tires.forEach((el, i) => { const w = me.car.wheels[i]!, v = w.comp / me.car.spec.travel, n = !w.on ? '0' : v > 1 ? 'x' : String(Math.ceil(v * 5)); if (el.dataset.push !== n) el.dataset.push = n; const t = w.heat < 0.2 ? '' : w.heat < BLAND ? '1' : w.heat < 0.8 ? '2' : '3'; if ((el.dataset.heat ?? '') !== t) el.dataset.heat = t; el.classList.toggle('flat', w.flat); });
  // El calor de la lava: se avisa al pasarse, y el aviso se queda hasta que se enfríe. Lo pinchado, hasta que lo cambien.
  const k0 = r.trek, flat = me.car.wheels.some((w) => w.flat), soft = Math.max(...me.car.wheels.map((w) => (w.flat ? 0 : w.heat))), edge = BLAND + ($('hud-hot').hidden ? 0.04 : -0.06), warn = me.core > edge ? 'Carro recalentado: déjalo enfriar' : soft > edge ? 'Llantas calientes: déjalas enfriar' : flat ? (k0?.field ? 'Llanta pinchada: para y repárala' : 'Llanta pinchada: para en un hito ya marcado') : '';
  $('hud-hot').hidden = !warn || me.finish > 0;
  $('hud-plan').classList.toggle('hot', me.core > 0.25);
  put('hud-plan', me.core.toFixed(2), 'v');
  if (warn) { put('hud-hot', warn); $('hud-hot').style.setProperty('--v', (me.core > edge ? me.core : soft > edge ? soft : 1).toFixed(2)); }
  if (partT <= 0) put('hud-part', '');
  const k = r.trek, shop = !!k?.near && !r.over && !me.sos && (k.stop > 0 || (k.field ? Math.abs(c.speed) < 3 && r.time > 3 : c.speed < 32));
  $('hud-pit').hidden = !shop;
  if (shop) {
    const on = k!.stop > 0.02, work = k!.stop / REPAIR, key = device === 'mando' ? btn('X') : fingers ? 'Nitro' : device === 'celular' ? 'NITRO' : 'F';
    $('hud-pit').classList.toggle('wait', !on);
    put('pit-n', on ? String(Math.ceil(REPAIR - k!.stop)) : key);
    put('pit-title', on ? (k!.field ? 'Reparando aquí' : 'En el taller') : k!.field ? 'Reparar aquí' : 'Taller');
    put('pit-sub', on ? (me.input.fix ? 'Nadie te puede chocar' : 'Suelto: se pierde lo avanzado') : `Mantén ${device === 'teclado' ? 'F o el clic' : key} ${REPAIR} segundos${k!.field ? `. Gasta ${FIELD} repuestos` : ''}`);
    teeth.forEach((el, i) => { const v = i < Math.floor(k!.stop) ? 'on' : on && i === Math.floor(k!.stop) ? 'now' : ''; if (el.getAttribute('class') !== v) el.setAttribute('class', v); });
    // Lejos de un hito no hay gasolina.
    steps[3]!.hidden = k!.field;
    steps.forEach((el, i) => { const v = clamp(work * 4 - i, 0, 1); put(`step${i}`, `${Math.round(v * 20) * 5}%`, 'v', el); el.classList.toggle('done', v >= 1); });
  }
  put('hud-top', `tope ${Math.round(gearTop(c.spec, c.gear, c.boost))}`);
  put('hud-turbo', c.turbo.toFixed(2), 'v');
  $('hud-turbo').classList.toggle('on', c.turbo > 0.82);
  put('hud-nitro', me.nitro.toFixed(2), 'v');
  if (fingers) { put('th-nitro', me.nitro.toFixed(2), 'v'); if (seen.get('th-shop') !== String(shop)) { seen.set('th-shop', String(shop)); $('th-nitro').textContent = shop ? 'Reparar' : 'Nitro'; } }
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
    if (n) { el.innerHTML = n.icon + n.text; el.style.setProperty('--n', ['#f3ead9', '#f5a623', '#e4572e'][n.hot]!); }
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
  talk?.on(e, r);
  if (e.type === 'cuenta') count(e.n);
  else if (e.type === 'choque') {
    if (e.who || e.hard < 2.5) return;
    const el = plan[e.part]!;
    el.classList.remove('hit'); void el.getBoundingClientRect(); el.classList.add('hit');
    put('hud-part', PARTS[e.part]!);
    partT = 2;
  } else if (e.type === 'reparado') toast('Carro como nuevo', 'good');
  else if (e.type === 'pincha') toast('Se pinchó una llanta', 'bad');
  else if (e.type === 'temblor') toast('Tiembla el suelo', 'bad');
  else if (e.type === 'voz') voices.add(e.lines);
  else if (e.type === 'ayuda') toast(`Ayudaste a ${e.name}`, 'good');
  else if (e.type === 'multa') { const [a, b] = [r.racers[e.who]!, r.racers[e.con]!]; if (!e.who) toast(`Penalización: +${e.s} s. ${CAUSES[e.why][0]!.toUpperCase()}${CAUSES[e.why].slice(1)} a ${b.name}`, 'bad', 3500); else if (!e.con) toast(`${a.name}: +${e.s} s por chocarte`, 'good', 3500); }
  else if (e.type === 'varado') { if (!e.who) toast('Carro varado: espera ayuda', 'bad', 3000); else toast(`${r.racers[e.who]!.name} quedó sin carro`, 'bad', 3000); }
  else if (e.type === 'rescate') toast(e.by > 0 ? `${r.racers[e.by]!.name} te ayudó. ¡Sigue!` : 'La asistencia te dejó andando. ¡Sigue!', 'good', 3000);
  else if (e.type === 'gasolina') toast(e.empty ? 'Sin gasolina: apenas camina' : r.trek ? 'Poca gasolina: para en un hito' : 'Poca gasolina', 'bad');
  else if (e.type === 'derribo') toast(`Dejaste fuera a ${e.name}`, 'good');
  else if (e.type === 'salto' && e.time > 0.9) toast(`Salto de ${e.time.toFixed(1).replace('.', ',')} s`);
  else if (e.type === 'derrape' && e.meters > 30) toast(`Derrape de ${e.meters} m`);
  else if (e.type === 'roce') toast('Rozando', 'good');
  else if (e.type === 'fuera') { if (e.who === 0) toast('Carro inutilizable', 'bad'); else if (r.racers[e.who]!.blame !== 0) toast(`${e.name} quedó fuera`); }
  else if (e.type === 'alcanza') toast(`Te alcanzó: ${r.track.map.chaser!.name}`, 'bad');
  else if (e.type === 'hito') {
    if (e.left) toast(`${e.name}. ${e.left === 1 ? 'Falta 1 hito' : `Faltan ${e.left} hitos`}`, 'good');
  } else if (e.type === 'meta') toast(`${r.solo ? 'Meta' : e.place === 1 ? 'Primero' : `${e.place}.º puesto`}${r.arrival ? '. Ve frenando hasta el PARE' : ''}`, e.place === 1 ? 'good' : '');
}

// ---- Un cuadro ----
let last = performance.now(), hand = false, waited = false, tapeT = 0;
let drive: ((r: Race) => CarInput) | null = null;
const ear = new Ear();
function advance(dt: number): void {
  // La radio se calla: lo que suena es la carrera.
  if (film) { onRadio(dt); return film.advance(dt); }
  clock += dt;
  tuner();
  if (audio?.state === 'running' && !loading && ear.feed(performance.now(), audio.currentTime * 1000)) sound?.light();
  if (waiting) {
    const t = link?.time;
    if (link?.sala?.event && t) put('load-place', `Salida en ${countOf(-t * 1000)}`);
    if (t === null || t === undefined || t < -3.4) return;
    waiting = false;
    closeLoading($('load'));
    race!.time = t;
    if (watching) openTv('grande');
    else if (ride) { const n = race!.racers[0]!.name; toast(`Vas con ${n}`, 'good', 2600); }
  }
  // La sala ya dio la salida: lo que falte de la presentación no se ve.
  if (opening && race?.net && !pre && link?.at) opening.close();
  if (opening) {
    if (paused) return;
    opening.step(dt);
    if (opening) stage.tv = opening.tv;
    onRadio(dt); onBed();
    sound?.update(null, audio!.currentTime, false);
    return;
  }
  const go = race && (mode !== 'menu' || tent) && (!paused || race.net) && !loading;
  if (go) {
    const r = race!;
    r.racers[0]!.car.manual = mode === 'race' && !drive && manual();
    const at = audio ? audio.currentTime + 0.01 : 0;
    // Con amigos el reloj es el de la sala: se corrige de a poquito, y de un golpe si este equipo se quedó atrás.
    const real = r.net ? link?.time : null;
    let run = dt;
    if (typeof real === 'number') { const off = real - r.time - r.rest; if (Math.abs(off) > 0.4) befall((q) => { q.time = real; }); else run += clamp(off, -dt * 0.1, dt * 0.1); }
    if (paused) r.racers[0]!.car.manual = false;
    const input = paused || tent ? { ...noInput(), hand: true } : mode === 'demo' ? autopilot(r, 1) : (lastInput = drive ? drive(r) : ride ? noInput() : readInput(dt));
    // La cinta de la repetición. Quien solo mira no graba: no maneja nada.
    const taping = mode === 'race' && !show && !tent && !lift && kind !== 'escuela';
    if (taping) (reel ??= new Reel(r)).before(input);
    tickRace(r, input, run);
    if (taping) reel!.after();
    if (ride) moveAim(dt);
    for (const e of r.events) {
      stage.on(e, r);
      if (taping) moments.hear(e, r, reel!.seconds);
      if (stage.broke && e.type === 'choque') sound?.glass(stage.broke, e.x, e.z, r, at);
      if (ride && mode === 'race') { sound?.on(e, r, at); if (!OTHERS.has(e.type) || !('who' in e) || !e.who) tell(e, r); }
      else if (show || mode === 'demo') { talk?.on(e, r); if (!MINE.has(e.type)) sound?.on(e, r, at); }
      else if (mode === 'race') { sound?.on(e, r, at); touch.on(e); tell(e, r); }
      hook?.(e);
      if ((cast || r.net) && e.type === 'explota') booms.add(e.who);
      if (!r.net || show) continue;
      const idOf = (n: number): number => r.racers[n]?.id ?? link?.id ?? 0;
      if (e.type === 'culpa') link?.send({ t: 'culpa', id: idOf(e.who), con: idOf(e.con), s: e.s, why: e.why });
      else if (e.type === 'rescate') link?.send({ t: 'rescate', by: e.by > 0 ? idOf(e.by) : 0 });
      else if (e.type === 'explota' && e.who === 0) boomed = true;
      else if (e.type === 'fuera' && e.who === 0) link?.send({ t: 'fuera', boom: boomed });
      else if (e.type === 'meta') link?.send({ t: 'llego', time: r.racers[0]!.finish });
    }
    if (r.net && !show) link?.tell(r, dt, booms);
    if (cast && !r.net && mode !== 'demo') cast.tellAll(r, dt, booms);
    r.events.length = 0;
    if (tape && r.time >= 0 && !r.over) {
      tapeT = r.time * 20;
      while (tape.n <= tapeT && tape.n < 18000) { const c = r.racers[0]!.car; tape.t.set([c.x, c.y, c.z, c.qx, c.qy, c.qz, c.qw], tape.n * GHOST); tape.n++; }
    }
    if (mode === 'demo') sound?.update(r, at, true);
    if (mode === 'race') { voices.step(dt); sound?.update(r, at, true); hud(r); teach(r, dt); driftHold -= dt; partT -= dt; }
    // Después de la meta se espera a que el carro pare en el control.
    const last = r.racers[0]!, rolling = !!r.arrival && last.finish > 0 && !(last.home && r.time - last.home > 2.4);
    if (tent || show) {
      if (mode === 'menu') sound?.update(null, at, false);
      // Cuando ya no corre nadie, el menú lo cuenta y la transmisión se despide sola.
      const was = calm;
      calm = running(r) && !ended ? 0 : calm + dt;
      if (calm && !was) refresh();
      if ((watching || ride) && calm > 9) showMenu(show ? hall() : 'fin');
      else if (ride) { const a = r.racers[0]!; if (a.out || (a.finish && r.time - a.finish > 6)) getOff(); }
    } else if (lift) {
      lift.step(dt);
      stage.rescue = lift.scene; stage.tv = lift.tv;
      if (lift.done) { endHelp(); finish(); }
    } else if (r.over && (over += dt) > 1.7 && last.out && mode === 'race' && air === 'no' && !lifted && !hand && Math.hypot(last.car.vx, last.car.vz) < 4) callHelp(r);
    else if (r.over && over > (mode === 'demo' ? 4 : 3.4) && !rolling) finish();
    else if (mode === 'demo' && r.time > SHOWN) showMenu('inicio');
  } else if (mode === 'menu') {
    sound?.update(null, audio?.currentTime ?? 0, false);
    if (sound) sound.heat = 0.42;
    if (screen === 'rally-fin') voices.step(dt);
    if (screen === 'inicio' && !loading && !logo && (idle += dt) > 28) exhibit();
  }
  onBed();
  // Con la radio prendida, la música que arma el juego descansa.
  if (sound && !onRadio(dt) && audio?.state === 'running' && !paused && mode === 'race' && !document.hidden) sound.play(audio.currentTime + 0.18);
}
/** Cuánto dura al aire la carrera que sale sola, después de la presentación. */
const SHOWN = 150;
let exhibited = Math.floor(Math.random() * TREKS.length);
/** Nadie toca nada: sale una transmisión completa, con presentación, narradores, cámaras y sonido, sobre una carrera que maneja la máquina. */
function exhibit(): void {
  // Con -1 se sabe si alguien tocó algo mientras cargaba.
  idle = -1;
  // En el programa de RASTER suena sin que nadie toque nada. Un navegador la deja muda hasta el primer toque.
  wake();
  exhibited = wrap(exhibited + 1, TREKS.length);
  void start('travesia', TREKS[exhibited]!.id, { demo: true, luck: null, car: CARS[Math.floor(Math.random() * CARS.length)]!.id });
}
const toPlay = (): string => (fingers ? 'Toca la pantalla para jugar' : 'Aprieta cualquier botón para jugar');
let hook: ((e: RaceEvent) => void) | null = null, silent = false;
function render(dt: number): void {
  if (film) return film.render(dt);
  if (fingers) faceUp();
  const [w, h] = renderer.fit(innerWidth, innerHeight, pace.scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const live = race && (mode !== 'menu' || tent) ? race : null, still = paused && !live?.net ? 0 : dt;
  // En pausa, quien narra se calla a media palabra; al volver sigue desde ahí.
  const mum = paused && !live?.net;
  if (mum !== silent) { silent = mum; wait(mum); if (mum || live) sound?.hold(mum); else quiet(); }
  if (live) { stage.fly(live, still, (roving ?? director)?.tv.who ?? 0); if (director && !mum) airTime(live, still); if (sound) { const e = stage.tv?.eye, c = live.racers[0]!.car, near = (h: readonly number[]): number => Math.hypot(h[0]! - (e?.[0] ?? c.x), h[1]! - (e?.[1] ?? c.y), h[2]! - (e?.[2] ?? c.z)), h = stage.choppers.reduce((p, q) => (near(q) < near(p) ? q : p), stage.heli.p); sound.chopper = h; sound.rain = stage.pouring; sound.heli = near(h); } }
  if (photo) { photo.step(dt, myPads()); stage.tv = photo.tv(); }
  // En grande, lo mismo: hasta que se pueda dibujar entera, se sigue viendo el carro.
  const big = live && air === 'grande' && mode === 'race' && (!show || !!ride) && !photo && !!stage.tv;
  if (big && clock < retry) stage.tv = null;
  let shot = race && tent && !watching && !race.arrival && race.racers[0]!.out ? stage.pit(race.racers[0]!, clock) : race && (mode !== 'menu' || screen === 'fin') ? stage.shot(race, paused ? 0 : dt, clock, { ghost, at: race.time }) : stage.garage(inShop(), settings.paint, clock, who());
  // En un celular de pie el menú va abajo y no al lado: el carro queda al centro y arriba.
  if (fingers && innerWidth < innerHeight && mode === 'menu' && (screen === 'garaje' || screen === 'sala-taller')) { shot.eye = [0, 2.1, shot.eye[2] * 1.75]; shot.to = [0, -1.15, 0]; }
  if (sound && live) sound.look = { f: [shot.to[0] - shot.eye[0], shot.to[1] - shot.eye[1], shot.to[2] - shot.eye[2]], u: shot.up };
  if (paused && !photo) shot.dim = resting ? 0.35 : 0.5;
  if ((race?.net || race?.tale) && air !== 'grande' && !photo) tags.draw(race, shot, innerWidth, innerHeight);
  if (!big || !stage.tv) renderer.draw(shot, stage.particles, w, h);
  else if (renderer.tryDraw(shot, stage.particles, w, h)) panel.tuning = false;
  else {
    panel.tuning = true; retry = clock + 0.25; stage.tv = null;
    shot = stage.shot(live, 0, clock, { ghost, at: live.time });
    renderer.draw(shot, stage.particles, w, h);
  }
  settleDown(shot);
  if (live && director && air === 'mini' && !photo && !resting) corner(live, w, h, director.tv, panel.frame);
  else if (live && roving && stage.tv && air === 'grande' && !photo) corner(live, w, h, roving.tv, panel.window);
}
/** Prueba la calidad nueva en una imagen chica, cuatro veces por segundo. Cuando sale completa, se cambia. */
function settleDown(shot: Shot): void {
  if (!going || Math.abs(clock - tried) < 0.25) return;
  tried = clock;
  if (!spare) { spare = new Renderer(stage.gl, renderer); spare.gentle = true; }
  spare.setQuality(qualityNow());
  spare.aside(320, 180);
  // El vidrio roto también, aunque todavía esté sano.
  if (spare.tryDraw(shot.pane && !shot.screen ? { ...shot, screen: { m: shot.pane.m, pane: shot.pane.pane, cracks: new Float32Array(CRACKS * 4) } } : shot, stage.particles, 320, 180)) applyQuality();
}
/** La pantallita: se dibuja aparte, chica y sin adornos, unas veinte veces por segundo, y se pega en su marco en cada cuadro. */
const tiny = (): Renderer => { if (!small) { small = new Renderer(stage.gl, renderer); small.setQuality({ ...PRESETS.minima, tufts: PRESETS.minima.tufts }); } return small; };
function corner(r: Race, w: number, h: number, tv: Tv, frame: HTMLElement): void {
  const small = tiny();
  const box = frame.getBoundingClientRect(), kx = w / innerWidth, ky = h / innerHeight;
  // Mientras se arman sus programas no hay imagen: se prueba cuatro veces por segundo, sin detener a quien maneja.
  if (shown < 0 || clock - shown >= (picture ? 0.045 : 0.25)) {
    shown = clock;
    const tall = clamp(Math.round((box.height * ky) / 2) * 2, 120, air === 'mini' ? 260 : 300), wide = Math.round((tall * box.width) / Math.max(1, box.height) / 2) * 2;
    small.aside(wide, tall);
    picture = small.tryDraw(stage.aside(r, tv, clock), stage.particles, wide, tall);
    if (air === 'mini') panel.tuning = !picture; else panel.feed = picture;
  }
  if (picture) small.paste(box.left * kx, h - box.bottom * ky, box.width * kx, box.height * ky);
}
/** Si la tarjeta no alcanza, primero menos tamaño; en automática, y solo si sigue muy lento, una calidad menos. */
function adapt(ms: number, waited: boolean): void {
  if (document.hidden || loading || mode === 'menu' || ms > 400) return pace.clear();
  const told = pace.feed(ms, waited, renderer.q.scale);
  if (!told) return;
  put('fps', `${Math.round(1000 / pace.mean)} c/s · ${canvas.width}×${canvas.height} · ${casting ? 'Directo' : NAMES[preset()]}`);
  const l = Object.keys(PRESETS) as Preset[], i = l.indexOf(auto);
  if (told === 'menos' && !casting && settings.preset === 'auto' && i > 0) { auto = l[i - 1]!; if (kept) rich = false; else drops++; going = true; }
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
  // Las partes dibujan; esta página descansa.
  if (duo) return;
  if (casting && now - last < 30) return;
  if (busy() && now - last < 250) { waited = true; return; }
  const ms = now - last;
  last = now;
  const dt = clamp(ms / 1000, 0, 0.1);
  // La foto del menú tapa el juego: fuera del menú no puede quedar puesta, se haya salido por donde se haya salido.
  if ((mode !== 'menu' || film) && backdrop.on) backdrop.show(null);
  voiceFrame(now);
  if (loading || film?.busy) return;
  advance(dt);
  feel(dt);
  // Con una foto tapando el garaje no hay nada que dibujar, y el equipo descansa.
  if (mode === 'menu' && !race && backdrop.full) return;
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
  get radio() { return radio; }, get sound() { return sound; },
  get lift() { return lift; }, callHelp,
  openTv, get air() { return air; }, get director() { return director; }, panel,
  get duo() { return duo; }, openDuo,
  toggleVoice, get voice() { return voice; }, start, showMenu, autopilot, finish, get career() { return career; }, set career(c: Career | null) { career = c; }, join, create, get link() { return link; }, get cast() { return cast; }, get waiting() { return waiting; },
  /** Quita el reloj: cada cuadro se pide a mano. */
  manual(on: boolean): void { if (hand && !on) { hand = false; last = performance.now(); requestAnimationFrame(frame); } hand = on; },
  step(dt: number, n = 1): void { for (let i = 0; i < n; i++) { advance(dt); feel(dt); } render(dt); },
  pilot(skill: number | null | ((r: Race) => CarInput)): void { drive = skill === null || typeof skill === 'function' ? skill : (r) => autopilot(r, skill); },
  listen(f: typeof hook): void { hook = f; },
  get film() { return film; }, openFilm, get reel() { return reel; }, get moments() { return moments; },
  jump(s: number, d = 0, v = 20): void { if (!race) return; reel = null; moments = new Moments(); race.time = Math.max(race.time, 0.1); putCar(race.racers[0]!.car, race.track, s, d, v); stage.reset(); },
  /** Lo pide el programa que transmite. `null`: vuelve a la calidad de los ajustes. */
  air30(k: OnAir | null): void { casting = k; sound?.space(deep()); applyQuality(); },
  setPreset(p: Preset | 'auto'): void { settings.preset = p; settings.off = []; applyQuality(); },
  /** Como cuando la automática baja en plena carrera. */
  ease(p: Preset): void { settings.preset = 'auto'; auto = p; going = true; }, get going() { return going; },
};
(window as unknown as { __derrape: typeof api }).__derrape = api;
document.body.append(thumbs.el);
if (!half && matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0) byHand(true);
showMenu('inicio');
requestAnimationFrame(frame);
// Abrieron el enlace que les mandaron: directo a la sala.
const invited = codeIn(location.search);
if (half) {
  $('splash').remove();
  showMenu('sala');
  link = new Link('local', half.code, !half.n, who(), calls);
} else if (!invited && !navigator.webdriver) { logo = splash(muted, () => { logo = null; faceUp(); $('menu').classList.add('arrive'); setTimeout(() => $('menu').classList.remove('arrive'), 1200); }); faceUp(); } else $('splash').remove();
if (!half && !navigator.webdriver) void lookEvents();
void account?.sync();
// RASTER avisa que se entró por "Con amigos": se abre ahí.
let enter: string | null = null;
try { enter = sessionStorage.getItem('dakart.entrar'); sessionStorage.removeItem('dakart.entrar'); } catch { /* sin permiso: abre en la portada */ }
if (enter === 'amigos' && !half && !invited) showMenu('amigos');
if (invited) { const watch = toWatch(location.search); showMenu(watch ? 'ver' : 'amigos'); void join(invited, undefined, watch); }
