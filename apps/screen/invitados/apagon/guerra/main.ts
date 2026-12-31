// APAGÓN, guerra de prueba: arranque, órdenes y pantalla. Va suelta: no toca las partidas ni los ajustes del juego.
import '../ui.css';
import './war.css';
import { LENS } from '../camera.ts';
import { Engine } from '../engine.ts';
import { icon } from '../icons.ts';
import { staged } from '../region.ts';
import { Sound } from '../sound.ts';
import { NAME, ROLE, face, type Who } from './people.ts';
import { BRIDGE_Z, RIVER, ZONE_Z, bridge, camp, ground, lotAt, makeStage, route, spot, streets, towers, xAt } from './scene.ts';
import { Troops } from './troops.ts';
import * as W from './war.ts';
import type { Deal, Light, Place, Unit, War, Zone } from './war.ts';

const canvas = document.getElementById('city') as HTMLCanvasElement, root = document.getElementById('war')!, q = new URLSearchParams(location.search);
staged.at = (_, v) => { const all = [{ id: 0, x: 0, z: 0 }, { id: 1, x: 800, z: BRIDGE_Z }, { id: 2, x: -260, z: -1150 }, { id: 3, x: 620, z: -1500 }], o = all[v]!; return all.map((s) => ({ id: s.id, x: s.x - o.x, z: s.z - o.z })); };
const stage = makeStage(), roads = streets(stage), home = roads.out, eng = new Engine(canvas), snd = new Sound(), troops = new Troops(stage, home, roads.joins); void document.fonts.load('700 40px Archivo').then(() => { eng.letters(); });
let w: War = W.makeWar(Number(q.get('g') ?? 1)), speed = 1, paused = true, begun = false, sheet: 'mesa' | null = null, picked = 0, heard = 0, bridgeWas = '', towerWas: boolean | null = null, dressed = '';

const VIEW = { x: 108, z: 14, dist: 590, yaw: -0.14, pitch: 0.72 };
eng.cam.most = 700; eng.cam.jump({ x: 330, y: 4, z: 0, dist: 260, yaw: -0.55, pitch: 0.42, fov: LENS });
eng.lay('suelo', ground()); eng.lay('campo', camp());

// ---------- lo que la guerra le hace a la ciudad ----------
function dress(): void {
  const b = W.bridgeDown(w) ? (w.bridge - w.t < 1.6 ? 'tablas' : 'roto') : w.bridge === 0 && w.notes.some((n) => n.id === 'puente-vuelve') ? 'tablas' : 'bien', t = W.towersDown(w); if (b !== bridgeWas) { bridgeWas = b; eng.lay('puente', bridge(b)); } if (t !== towerWas) { towerWas = t; eng.lay('torres', towers(t)); }
  const dark = W.isDark(w), key = `${String(dark)}${w.light ?? ''}${w.taken.join()}${String(t)}`; if (key === dressed) return; dressed = key; const c = stage.city, [px, pz] = lotAt(stage.plant.lot);
  // Sin la planta alcanza para la mitad: prende lo que se escogió y lo que queda lejos.
  const order = [...c.buildings].sort((a, z) => { const d = (l: number): number => Math.hypot(lotAt(l)[0] - px, lotAt(l)[1] - pz); return d(a.lot) - d(z.lot); });
  order.forEach((o, i) => { const homes = ['caserio', 'vecindad', 'losa', 'portal'].includes(o.kind); o.hurt = 0; o.lit = !dark || i > order.length * 0.62 || (w.light === 'casas' && homes) || (w.light === 'hospital' && o === stage.clinic) || (w.light === 'fabrica' && o === stage.factory); });
  if (dark) stage.plant.hurt = 6; w.taken.forEach((on, z) => { if (on) [...c.buildings].filter((o) => Math.abs(lotAt(o.lot)[1] - ZONE_Z[z as Zone]) < 70).sort((a, d) => d.lot % 21 - (a.lot % 21)).slice(0, 4).forEach((o) => { o.hurt = 6; o.lit = false; }); });
  c.rep.dark = c.buildings.filter((o) => !o.lit).length; stage.world.cities[1]!.rep.dark = t ? stage.world.cities[1]!.buildings.length * 0.9 : 0; eng.sync(stage.world, c);
}
eng.sync(stage.world, stage.city); dress();

// ---------- quién habla ----------
interface Line { who: Who; says: string }
const SAY: Record<string, Line> = {
  inicio: { who: 'irene', says: 'Vienen por la veta. Llegan en tres meses y entran por ese puente. Tenemos tres compañías en el patio: arrástralas a donde las quieras, y mira si buscamos más gente.' },
  trancon: { who: 'irene', says: 'Ya están en su puesto, pero la comida y las balas salen de la ciudad y se quedan en el trancón. Si cierras la avenida les llega todo, aunque los negocios venden menos.' },
  cava: { who: 'irene', says: 'Ya están cavando. Mientras más tiempo lleven ahí, mejor aguantan. Falta decidir en qué gastas la plata.' },
  'se-unen': { who: 'luz', says: 'Se llenó otra compañía. Son vecinos: aprenden en unos meses, mientras tanto defienden mejor de lo que atacan.' },
  obligan: { who: 'irene', says: 'Ya están formados, pero vinieron obligados. En las casas no están contentos, y cada vez cae peor.' }, 'sin-plata': { who: 'irene', says: 'No hay con qué pagarles. Sin sueldo se están yendo para la casa.' },
  empieza: { who: 'irene', says: 'Ya cruzaron. La raya de luz es hasta donde llegamos nosotros. Si toca la ciudad, perdemos el barrio.' },
  puenteidea: { who: 'candelaria', says: 'Todo lo que tienen pasa por ese puente. Mándame y lo tumbo.' },
  'trabaja-puente': { who: 'candelaria', says: 'Estamos debajo del puente. Denme un mes.' }, 'trabaja-torres': { who: 'candelaria', says: 'Llegamos a las torres. Su fábrica se queda sin luz en un mes.' }, 'trabaja-planta': { who: 'candelaria', says: 'Ya estoy en la planta. En un mes la prendo.' },
  puente: { who: 'candelaria', says: 'Se fue al agua. Los blindados que ya cruzaron se quedan sin repuestos. Es ahora: que empujen.' }, 'puente-vuelve': { who: 'irene', says: 'Pusieron uno de tablas. Ya les está llegando todo otra vez.' },
  torres: { who: 'candelaria', says: 'Ferralia está a oscuras. Sin fábrica pelean con lo que tienen, y su gente ya pregunta por qué.' }, 'torres-vuelven': { who: 'irene', says: 'Ferralia volvió a prender la fábrica.' },
  'veta-pierde': { who: 'irene', says: 'Se quedaron con la veta. Se puede recuperar mientras no hayamos firmado.' }, 'veta-gana': { who: 'irene', says: 'La veta volvió a ser nuestra.' },
  barrio: { who: 'irene', says: 'Entraron a un barrio. Si cae otro, la Liga nos obliga a firmar lo que sea.' }, 'barrio-vuelve': { who: 'irene', says: 'Los sacamos del barrio.' },
  refuerzo: { who: 'irene', says: 'Están pasando gente de un lado a otro. Dejaron un hueco: búscalo.' }, curar: { who: 'irene', says: 'Se devuelven heridos. Cuando estén bien los puedes mandar otra vez.' },
  'luz-hospital': { who: 'irene', says: 'El hospital queda prendido. Los heridos vuelven rápido.' }, 'luz-fabrica': { who: 'irene', says: 'La fábrica no para. Las armas siguen saliendo.' }, 'luz-casas': { who: 'irene', says: 'Las casas quedan prendidas. La gente aguanta más.' }, planta: { who: 'irene', says: 'Volvió la luz a toda la ciudad.' },
  mesa: { who: 'irene', says: 'Otto está cansado. Si te sientas hoy, firma y te quedas con la veta.' }, cansada: { who: 'irene', says: 'La gente ya no puede más. Si llegamos a cien, nos toca firmar lo que ellos digan.' }, liga: { who: 'irene', says: 'No.' },
};
let talk: Line | null = null, told = new Set<string>(), quiet = 0;
function say(id: string, once = false): void { const l = SAY[id]; if (!l || (once && told.has(id))) return; told.add(id); talk = l; quiet = 9; hud(); }
const NOISE: Record<string, Parameters<Sound['sfx']>[0]> = { empieza: 'siren', 'se-unen': 'cheer', obligan: 'crowd', puente: 'demolish', torres: 'dark', apagon: 'dark', planta: 'power', 'veta-pierde': 'bad', 'veta-gana': 'cheer', barrio: 'crowd', llegan: 'done', fin: 'pact' };
function listen(): void {
  const fresh = heard < w.notes.length;
  while (heard < w.notes.length) { const n = w.notes[heard++]!; if (NOISE[n.id]) snd.sfx(NOISE[n.id]!); if (n.id === 'puente') { for (let i = 0; i < 5; i++) troops.boom(RIVER - 14 + i * 7, BRIDGE_Z + (i % 2) * 4 - 2, 1.9); } if (n.id === 'torres') troops.boom(330, -62, 1.8); if (n.id === 'apagon') { const [x, z] = lotAt(stage.plant.lot); troops.boom(x, z, 2.4); eng.cam.go({ x: x + 60, z, dist: 300 }); sheet = null; } if (n.id === 'llegan' && w.phase === 'prepara') say(w.clear ? 'cava' : 'trancon', true); else if (n.id !== 'llegan') say(n.id); if (n.id === 'fin') sheet = null; }
  if (w.phase === 'guerra' && !w.ask) { const v = W.ZONES.some((z) => w.speed[z] < -2); if (v && w.t > W.WARN + 0.9 && !W.bridgeDown(w) && quiet <= 0) say('puenteidea', true); if (!W.deal(w, 'veta') && quiet <= 0) say('mesa', true); if (w.tired[0] > 75 && quiet <= 0) say('cansada', true); }
  if (fresh) hud();
}
troops.onBoom = (x, z, s) => { if (s > 1.7) snd.sfx('demolish'); void x; void z; };

// ---------- pantalla ----------
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), money = (n: number): string => `$${Math.round(n).toLocaleString('es-CO')}`, plus = (n: number): string => `${n < 0 ? '−' : '+'}$${Math.abs(Math.round(n))}`;
root.innerHTML = '<svg id="arrow"><path class="under"/><path class="over"/><polygon points="-9,-9 13,0 -9,9"/></svg><div id="marks"></div><header id="top"></header><footer id="foot"><div id="folk"></div><div id="buy"></div></footer><section id="talk"></section><div id="modal"></div>';
const $ = (id: string): HTMLElement => document.getElementById(id)!, was = new Map<string, string>(), mold = document.createElement('template');
/** Cambia solo lo que cambió: si se rehiciera todo, un clic a mitad de camino se perdería. */
function blend(a: Element, b: Element): void {
  for (const n of [...a.attributes]) if (!b.hasAttribute(n.name) && n.name !== 'style') a.removeAttribute(n.name);
  for (const n of [...b.attributes]) if (a.getAttribute(n.name) !== n.value) a.setAttribute(n.name, n.value);
  inside(a, b);
}
function inside(a: Element, b: Element): void {
  const p = [...a.childNodes], n = [...b.childNodes];
  n.forEach((k, i) => { const o = p[i]; if (!o) a.append(k); else if (o.nodeName !== k.nodeName) o.replaceWith(k); else if (k instanceof Element) blend(o as Element, k); else if (o.nodeValue !== k.nodeValue) o.nodeValue = k.nodeValue; });
  for (const o of p.slice(n.length)) a.removeChild(o);
}
const put = (id: string, html: string): void => { if (was.get(id) === html) return; was.set(id, html); mold.innerHTML = `<div>${html}</div>`; inside($(id), mold.content.firstElementChild!); };
/** La compañía en su ficha: los que hay, formados, y la bandera con su número. */
const squad = (u: Unit): string => { const n = Math.round(24 * u.men), tone = u.kind === 'milicia' ? '#7f9160' : '#d99a3c'; return `<svg class="squad" viewBox="0 0 44 44" aria-hidden="true"><path fill="#393d40" d="M6 0h38v38l-6 6H0V6z"/>${Array.from({ length: 24 }, (_, i) => `<path fill="${i < n ? tone : '#54595c'}" d="M${5 + (i % 6) * 6} ${16 + Math.floor(i / 6) * 6.4}h4v4.6h-4z"/>`).join('')}<path fill="#ece7dc" d="M5 3h2v11H5zM7 3h13v8H7z"/><text x="13.5" y="9.8" text-anchor="middle" font-size="7.5" font-weight="800" fill="#14171a">${u.num || 'Z'}</text></svg>`; };
const title = (u: Unit): string => (u.kind === 'zapa' ? 'La zapa' : `Compañía ${u.num}`), kin = (u: Unit): string => (u.kind === 'zapa' ? 'Rompe y arregla' : u.kind === 'linea' ? 'Soldados' : u.age > 5 ? 'Vecinos curtidos' : 'Vecinos nuevos');
const where = (p: Place): string => (p === 'casa' ? 'el cuartel' : p === 'puente' ? 'el puente' : p === 'torres' ? 'las torres' : p === 'planta' ? 'la planta' : W.ZONE_NAME[p].toLowerCase());
function state(u: Unit): string { if (u.rest) return u.to === null ? 'Se están curando' : 'Se devuelven heridos'; if (u.to !== null) return `Van para ${where(u.to)}`; if (u.at === 'casa') return u.men < 0.95 ? 'Descansan' : 'Sin órdenes'; if (!W.isZone(u.at)) return `${u.at === 'planta' ? 'Arreglando' : 'Rompiendo'}: ${Math.round(u.done * 100)} %`; return `En ${where(u.at)}`; }
function hud(): void {
  const mine = W.mine(w), inc = W.income(w), left = W.WARN - w.t, m = Math.floor(w.t - W.WARN) + 1;
  const full = mine.length >= W.MOST, join = Math.round((W.joining(w) * W.MEN) / 10) * 10, pay = mine.reduce((a, u) => a + (u.at === 'casa' && u.to === null ? W.PAY[0] : W.PAY[1]), 0);
  put('top', `<div class="when"><b>${w.phase === 'prepara' ? `Llegan en ${left > 1.02 ? `${Math.ceil(left - 0.02)} meses` : 'un mes'}` : w.phase === 'fin' ? 'Se acabó' : `Mes ${m} de guerra`}</b><span class="k">Ferralia viene por la veta</span></div><div class="cash"><b>${money(w.money)}</b><span class="k ${inc < 0 ? 'bad' : ''}" title="Cada compañía cobra $${W.PAY[0]} al mes en el patio y $${W.PAY[1]} en el campo">${plus(inc)} al mes, sueldos $${pay}</span></div><div class="tired"><span class="k">Cansancio de tu ciudad</span><i class="bar ${w.tired[0] > 70 ? 'hot' : ''}"><i style="width:${w.tired[0].toFixed(0)}%"></i></i></div><div class="tired his"><span class="k">Cansancio de Ferralia</span><i class="bar"><i style="width:${w.tired[1].toFixed(0)}%"></i></i></div><button class="btn ${w.phase === 'guerra' && !W.deal(w, 'veta') ? 'main' : ''}" data-do="mesa" ${w.phase === 'guerra' ? '' : 'disabled'}>${icon('ok')}Negociar</button><div class="go"><button class="sq ${paused ? 'on' : ''}" data-do="pause" aria-label="${paused ? 'Seguir' : 'Pausa'}">${icon('pause')}</button><button class="sq ${!paused && speed === 1 ? 'on' : ''}" data-do="v1" aria-label="Velocidad normal">${icon('play')}</button><button class="sq ${!paused && speed === 2 ? 'on' : ''}" data-do="v2" aria-label="Doble velocidad">${icon('fast')}</button></div>`);
  put('folk', mine.map((u) => `<button class="man ${picked === u.id ? 'on' : ''} ${u.at === 'casa' && u.to === null && !u.rest ? 'free' : ''}" data-unit="${u.id}" title="${title(u)}: ${Math.round(u.men * W.MEN)} personas. ${kin(u)}. ${u.lead ? `Manda ${NAME[u.lead]}. ${ROLE[u.lead]}` : 'Son vecinos.'}">${squad(u)}<span><b>${title(u)}</b><span class="k st">${state(u)}</span><i class="bar ${u.men < 0.5 ? 'hot' : ''}"><i style="width:${(u.men * 100).toFixed(0)}%"></i></i></span></button>`).join(''));
  const row = (id: string, name: string, says: string, cost: string, on: boolean, can: boolean): string => `<button class="deal ${on ? 'on' : ''}" data-do="${id}" ${can ? '' : 'disabled'}><b>${name}</b><span class="k">${says}</span><em>${cost}</em></button>`;
  put('buy', w.phase === 'fin' ? '' : row('calles', w.clear ? 'Avenida cerrada' : 'Cerrar la avenida', w.clear ? 'Ya les llega todo' : 'Les llega todo a los soldados', '−$30 al mes', w.clear, true) + row('armas', w.armed ? 'Armas nuevas' : 'Comprar armas', w.armed ? 'Pelean un tercio mejor' : 'Pelearían un tercio mejor', w.armed ? '' : money(W.ARMS), w.armed, !w.armed && w.money >= W.ARMS) + row('voluntarios', w.enlist && !full ? 'Inscribiendo' : 'Buscar voluntarios', full ? 'Ya están las seis compañías' : join < 40 ? 'Casi nadie se quiere unir' : `Hoy se unirían ${join} al mes`, full ? '' : w.enlist ? `Van ${Math.round(w.pool * W.MEN)} de ${W.MEN}` : `${money(W.KIT)} cada una`, w.enlist && !full, !full) + row('obligar', `Obligar a ${W.MEN}`, full ? 'Ya están las seis compañías' : 'Ya mismo, pero cae mal', full ? '' : `+${W.anger(w)} de cansancio`, false, !full && w.money >= W.KIT));
  put('talk', talk ? `${face(talk.who)}<div><b>${NAME[talk.who]}</b><p>${esc(talk.says)}</p>${begun ? '' : '<button class="btn main" data-do="empezar">Empezar los tres meses</button>'}</div>` : ''); $('talk').hidden = !talk;
  marks(); modal();
}
function marks(): void {
  const war = w.phase !== 'prepara', zones = W.ZONES.map((z) => { const a = W.power(w, 0, z), b = W.power(w, 1, z), t = a + b, v = w.speed[z], tone = !war ? '' : v < -1.5 ? 'lose' : v > 1.5 ? 'gain' : ''; return `<div class="zone ${tone}" data-z="${z}" data-to="${z}"><b>${W.ZONE_NAME[z]}${z === 2 ? (w.line[2] > W.VEIN ? '' : ' <i class="k bad">la tienen ellos</i>') : ''}</b>${war && t ? `<i class="duel"><i style="width:${((a / t) * 100).toFixed(0)}%"></i></i>` : ''}<span>${esc(W.why(w, z))}</span>${war && w.phase !== 'fin' && W.at(w, 0, z).length ? `<span class="two"><button class="${w.hold[z] ? 'on' : ''}" data-do="hold" data-v="${z}">Aguantar</button><button class="${w.hold[z] ? '' : 'on'}" data-do="push" data-v="${z}">Empujar</button></span>` : ''}</div>`; }).join('');
  const jobs = (['puente', 'torres', 'planta'] as const).map((j) => { const u = w.units.find((o) => o.kind === 'zapa' && !o.side)!, no = W.bar(w, u, j), show = j === 'planta' ? W.isDark(w) : true; return show ? `<div class="job ${no ? 'off' : ''}" data-to="${j}"><b>${j === 'puente' ? (W.bridgeDown(w) ? 'Puente caído' : 'El puente') : j === 'torres' ? (W.towersDown(w) ? 'Torres caídas' : 'La luz de su fábrica') : 'La planta quemada'}</b></div>` : ''; }).join('');
  const men = w.units.filter((u) => !u.side).map((u) => `<button class="chip" data-unit="${u.id}" aria-label="${title(u)}"><b>${u.kind === 'zapa' ? 'Zapa' : u.num}</b><i class="bar ${u.men < 0.5 ? 'hot' : ''}"><i style="width:${(u.men * 100).toFixed(0)}%"></i></i></button>`).join('');
  put('marks', zones + jobs + men);
}
const LIGHTS: [Light, string, string][] = [['hospital', 'El hospital', 'Los heridos vuelven rápido a pelear. Si no, casi no se curan.'], ['fabrica', 'La fábrica', 'Las armas siguen saliendo. Si no, todos pelean peor.'], ['casas', 'Las casas', 'La gente se cansa mucho menos de la guerra.']];
function modal(): void {
  const box = $('modal'); if (w.end) { const e = w.end, win = e.good === 2 && e.vein, title = win ? 'La veta es tuya' : e.how === 'plata' ? 'Vendiste la veta' : e.how === 'ceder' ? 'Entregaste la veta' : e.how === 'caida' ? 'Entraron a la ciudad' : e.vein ? 'La Liga paró la guerra' : 'La Liga te obligó a firmar', says = win ? `Otto firmó. ${e.peace} años sin pelear por esto.` : e.how === 'plata' ? `Ferralia se queda con la veta y paga. ${e.peace} años de paz.` : 'Los heridos vuelven a sus casas, pero la ciudad queda herida: menos material, menos plata y un pedazo de tierra que ya no es tuyo.';
    put('modal', `<div class="sheet"><h2>${title}</h2><p>${says}</p><dl><div><dt>Duró</dt><dd>${Math.max(1, Math.round(w.t - W.WARN))} meses</dd></div><div><dt>Heridos</dt><dd>${Math.round(w.wounded)}</dd></div><div><dt>${e.money < 0 ? 'Pagaste' : 'Recibiste'}</dt><dd>${money(Math.abs(e.money))}</dd></div><div><dt>Barrios perdidos</dt><dd>${e.lostBlocks}</dd></div><div><dt>La veta</dt><dd>${e.vein ? 'Tuya' : 'De Ferralia'}</dd></div></dl><div class="sign"><span>${face('irene')}Tu ciudad</span><span>${face('otto')}Ferralia</span></div><div class="acts"><button class="btn main" data-do="otra">Otra guerra</button><button class="btn" data-do="ver">Ver el campo</button></div></div>`); box.hidden = hidden; return; }
  if (w.ask) { put('modal', `<div class="sheet ask"><h2>Otto tumbó tu planta grande</h2><p>La luz que queda alcanza para una sola cosa. ¿Para cuál?</p><div class="three">${LIGHTS.map(([id, n, s]) => `<button data-do="luz" data-v="${id}"><b>${n}</b><span>${s}</span></button>`).join('')}</div><p class="k">Dura cinco meses, o menos si Candelaria deja lo que está haciendo y la arregla.</p></div>`); box.hidden = false; return; }
  if (sheet === 'mesa') { const row = (d: Deal, n: string, s: string): string => { const no = W.deal(w, d); return `<button data-do="firma" data-v="${d}" ${no ? 'disabled' : ''}><b>${n}</b><span>${s}</span><span class="${no ? 'bad' : 'yes'}">${no ?? (d === 'ceder' ? 'Lo firma ya mismo' : 'Hoy lo firma')}</span></button>`; }; put('modal', `<div class="sheet"><div class="head">${face('otto')}<div><h2>Otto Brandel</h2><p>${W.will(w) >= W.NEEDS.veta ? '«Está bien. Dígame qué quiere.»' : W.will(w) >= W.NEEDS.plata ? '«La veta se la compro. Regalada, no.»' : '«¿Tan rápido se cansaron?»'}</p></div></div><div class="three">${row('veta', 'Que se vayan', 'Te quedas con la veta. Tres años de paz.')}${row('plata', 'Vender la veta', 'Ellos se la quedan y pagan $450. Cinco años de paz.')}${row('ceder', 'Rendirse', 'Se la quedan y pagas $200. Un año de paz.')}</div><p class="k">Otto firma más fácil cuando su ciudad está cansada y la raya va lejos de la tuya.</p><div class="acts"><button class="btn" data-do="cerrar">Seguir peleando</button></div></div>`); box.hidden = false; return; }
  box.hidden = true; was.delete('modal');
}
let hidden = false;

// ---------- órdenes con la mano ----------
let drag: { id: number; x: number; y: number; far: number; to: Place | null; card: boolean } | null = null, camDrag: { x: number; y: number; turn: boolean; far: number } | null = null; const fingers = new Map<number, [number, number]>(); let pinch = 0;
const unit = (id: number): Unit | undefined => w.units.find((u) => u.id === id), PLACES: Place[] = [0, 1, 2, 'puente', 'torres', 'planta', 'casa'];
const screen = (x: number, z: number, y = 4): [number, number] | null => { const p = eng.project(x, y, z); return p && [p[0] * innerWidth, p[1] * innerHeight]; };
function nearest(u: Unit, x: number, y: number): Place | null { let best: Place | null = null, low = 105; for (const p of PLACES) { if (p === 'planta' && !W.isDark(w)) continue; const s = spot(stage, p, w.line), at = screen(s[0], s[1]); if (!at) continue; const d = Math.hypot(at[0] - x, at[1] - y) * (W.bar(w, u, p) ? 1.35 : 1); if (d < low) { low = d; best = p; } } return best; }
function order(id: number, to: Place): void { const u = unit(id); if (!u) return; const no = W.send(w, id, to); if (no) { toast(no); snd.sfx('no'); } else { snd.sfx(to === 'casa' ? 'close' : 'go'); if (!begun) begin(); } picked = 0; hud(); }
function toast(s: string): void { talk = { who: 'irene', says: `${s}.` }; quiet = 5; hud(); }
function begin(): void { if (begun) return; begun = true; paused = false; talk = null; snd.scene('era3'); hud(); }
root.addEventListener('pointerdown', (e) => { snd.wake(); const el = (e.target as HTMLElement).closest<HTMLElement>('[data-unit]'); if (!el || e.button) return; const u = unit(Number(el.dataset.unit)); if (!u || w.phase === 'fin') return; e.preventDefault(); drag = { id: u.id, x: e.clientX, y: e.clientY, far: 0, to: null, card: el.classList.contains('man') }; });
addEventListener('pointermove', (e) => { if (drag) { drag.far += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; const u = unit(drag.id); drag.to = u && drag.far > 8 ? nearest(u, e.clientX, e.clientY) : null; } });
addEventListener('pointerup', () => { const d = drag; drag = null; if (!d) return; if (d.far > 8) { if (d.to !== null) order(d.id, d.to); picked = 0; } else { picked = picked === d.id ? 0 : d.id; snd.sfx('pick'); } hud(); }); addEventListener('pointercancel', () => { drag = null; });
root.addEventListener('click', (e) => {
  const t = e.target as HTMLElement, b = t.closest<HTMLElement>('[data-do]'); if (!b) { const g = t.closest<HTMLElement>('[data-to]'); if (g && picked) { const v = g.dataset.to!; order(picked, ('012'.includes(v) ? Number(v) : v) as Place); } return; } if ((b as HTMLButtonElement).disabled) return; const v = b.dataset.v ?? ''; snd.sfx('click');
  switch (b.dataset.do) { case 'empezar': begin(); break; case 'pause': if (begun) paused = !paused; break; case 'v1': begin(); paused = false; speed = 1; break; case 'v2': begin(); paused = false; speed = 2; break; case 'mesa': sheet = 'mesa'; break; case 'cerrar': sheet = null; break; case 'calles': w.clear = !w.clear; snd.sfx('switch'); break; case 'armas': if (W.buyArms(w)) snd.sfx('pay'); break; case 'voluntarios': w.enlist = !w.enlist; snd.sfx('switch'); break; case 'obligar': if (W.draft(w)) listen(); break; case 'hold': w.hold[Number(v) as Zone] = true; break; case 'push': w.hold[Number(v) as Zone] = false; snd.sfx('push'); break; case 'luz': W.light(w, v as Light); eng.cam.go(VIEW); break; case 'firma': W.sign(w, v as Deal); break; case 'ver': hidden = true; break; case 'otra': again(); break; }
  hud();
});
function again(): void { w = W.makeWar(w.seed + 1); heard = 0; told = new Set(); begun = false; paused = true; hidden = false; sheet = null; picked = 0; dress(); talk = { who: 'irene', says: w.seed % 2 ? SAY.inicio!.says : 'Vuelven, y esta vez aprietan por el camino. Llegan en tres meses.' }; eng.cam.go(VIEW); hud(); }

// ---------- cámara ----------
canvas.addEventListener('pointerdown', (e) => { snd.wake(); canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; camDrag = { x: e.clientX, y: e.clientY, turn: e.button === 2 || e.button === 1 || e.shiftKey, far: 0 }; });
canvas.addEventListener('pointermove', (e) => { if (!camDrag || !fingers.has(e.pointerId)) return; const old = fingers.get(e.pointerId)!, dx = e.clientX - old[0], dy = e.clientY - old[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]); camDrag.far += Math.abs(dx) + Math.abs(dy); if (fingers.size === 2) { const [a, b] = [...fingers.values()] as [[number, number], [number, number]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) eng.cam.zoom(pinch / d); pinch = d; return; } if (camDrag.turn) eng.cam.turn(-dx * 0.005, dy * 0.004); else eng.cam.pan(dx, dy, innerHeight); });
const lift = (e: PointerEvent): void => { fingers.delete(e.pointerId); if (camDrag && camDrag.far < 6 && picked && e.type === 'pointerup') { const u = unit(picked), p = u && nearest(u, e.clientX, e.clientY); if (p !== null && p !== undefined) order(picked, p); } if (!fingers.size) camDrag = null; }; canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); }); addEventListener('wheel', (e) => { eng.cam.zoom(Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0016)); });
addEventListener('keydown', (e) => { if (e.repeat) return; if (e.key === ' ') { e.preventDefault(); if (begun) paused = !paused; else begin(); hud(); } else if (e.key === 'Escape') { picked = 0; sheet = null; hud(); } else if (e.key === 'Home' || e.key === 'c') eng.cam.go(VIEW); else if (e.key === '1') { begin(); speed = 1; paused = false; hud(); } else if (e.key === '2') { begin(); speed = 2; paused = false; hud(); } });

/** Lo que flota sobre el mapa sigue a su lugar. */
function place(): void {
  const el = $('marks'), set = (n: HTMLElement, s: [number, number] | null, dx = 0, dy = 0): void => { n.style.transform = s ? `translate(${Math.round(s[0] + dx)}px,${Math.round(s[1] + dy)}px) translate(-50%,-100%)` : 'translate(-99rem,0)'; }, act = drag ? unit(drag.id) : picked ? unit(picked) : undefined;
  el.classList.toggle('aim', !!act); let i = 0, under = 68; const men = w.units.filter((u) => !u.side);
  for (const n of [...el.children] as HTMLElement[]) {
    if (n.dataset.unit) { const u = men[i++]; if (!u) continue; const s = troops.where(u.id), tag = s ? screen(s.x, s.z, 9) : null; set(n, tag); n.classList.toggle('on', picked === u.id || drag?.id === u.id); continue; }
    const v = n.dataset.to!, to = ('012'.includes(v) ? Number(v) : v) as Place; if (W.isZone(to)) { const s = screen(xAt(w.line[to]) + 66, ZONE_Z[to] - 22, 10), hgt = n.offsetHeight, far = !s || s[0] < -60 || s[0] > innerWidth + 160 || s[1] < -40 || s[1] > innerHeight + 160; if (far) set(n, null); else { const y = Math.max(under + hgt, Math.min(innerHeight - 112, s[1])); under = y + 4; set(n, [Math.min(innerWidth - n.offsetWidth / 2 - 8, s[0]), y]); } } else { const s = spot(stage, to, w.line); set(n, screen(to === 'puente' ? RIVER : s[0], to === 'puente' ? BRIDGE_Z : s[1], to === 'torres' ? 28 : 12), 0, to === 'puente' ? 62 : 0); } n.classList.toggle('aimed', !!drag && drag.to === to); n.classList.toggle('no', !!act && !!W.bar(w, act, to));
  }
  const svg = $('arrow') as unknown as SVGElement, on = drag && drag.far > 8 && act; svg.style.display = on ? '' : 'none'; if (!on || !drag) return;
  const from = troops.where(act.id), pts: [number, number][] = []; if (drag.to !== null && act.to === null) { const p = route(stage, act.at, drag.to, w.line); for (const [x, z] of p.pts) { const s = screen(x, z, 2); if (s) pts.push(s); } } else { const s = from && screen(from.x, from.z, 2); if (s) pts.push(s); pts.push([drag.x, drag.y]); }
  const no = drag.to !== null && !!W.bar(w, act, drag.to), d = pts.map((p, j) => `${j ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(''); svg.classList.toggle('no', no); for (const p of svg.querySelectorAll('path')) p.setAttribute('d', d); const a = pts.at(-2) ?? pts[0]!, b = pts.at(-1)!; svg.querySelector('polygon')!.setAttribute('transform', `translate(${b[0].toFixed(1)} ${b[1].toFixed(1)}) rotate(${((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI).toFixed(1)})`);
}

let last = 0, tick = 0, opened = 0;
function loop(t: number): void {
  requestAnimationFrame(loop); const dt = Math.min(0.1, (t - last) / 1000); last = t; if (document.hidden) return; eng.resize(innerWidth, innerHeight, devicePixelRatio); if (!eng.ready()) return;
  if (!opened) { opened = t; eng.cam.speed = 0.13; eng.cam.go(VIEW); talk = SAY.inicio!; hud(); } else if (eng.cam.speed < 1 && t - opened > 6500) eng.cam.speed = 1;
  const go = !paused && !w.ask && !sheet && w.phase !== 'fin'; if (go) { W.run(w, (dt * speed) / W.MONTH); listen(); dress(); } else if (heard < w.notes.length) { listen(); dress(); } if (talk && begun && (quiet -= dt) <= 0) { talk = null; hud(); }
  const dusk = Math.min(1, w.t / W.WARN); eng.hour = { at: 0.4 + 0.1 * dusk, how: 0.9 }; eng.dimTo = 1 - 0.17 * dusk; eng.eraTo = 3 + 0.6 * dusk;
  if ((tick += dt) > 0.25) { tick = 0; if (go) hud(); } troops.draw(w, eng.time, dt, go ? speed : w.phase === 'fin' ? 0 : 0.35); eng.march(troops.boxes, troops.m, troops.dots, troops.s); eng.frame(t); place();
}
requestAnimationFrame(loop);
Object.assign(window, { guerra: { eng, stage, troops, W, VIEW, get w() { return w; }, set w(v: War) { w = v; }, hud, dress, begin, order, get paused() { return paused; }, set paused(v: boolean) { paused = v; } } });
