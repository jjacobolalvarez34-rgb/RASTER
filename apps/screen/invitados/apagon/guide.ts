// APAGÓN: aprender jugando. Una partida guiada en cinco capítulos: cada paso dice una cosa, señala dónde está y espera a que se haga de verdad.
import {
  EDGE_NAME, ERAS, LESSONS, MATCH_MONTHS, OPS, TICKS, VOTES, at, bestLot, calmLesson, canPlace, canUpgrade, creditOf, dateOf, debtOf, edgeOf, eventOf, fundLesson, holdOf, inBand, isOpen, kind, monthOf, nextTier, nextVote, priceOf, pushOf, repairPrice, siteOf, startPush, wallsOf,
  type City, type Clash, type Edge, type World,
} from './rules.ts';
import { lotX, lotZ, type Engine } from './engine.ts';
import { icon } from './icons.ts';
import type { Session } from './session.ts';
import type { Sound } from './sound.ts';
import { TOUCH, type Desk, type Ui } from './ui.ts';

/** Lo que se señala: un botón de la interfaz (selector) o un lote de la ciudad (número). Vale el primero que se vea. */
type Target = string | number;
interface Step {
  t: string; p: string | ((g: Guide) => string);
  to?: (g: Guide) => Target[];
  /** Prepara la ciudad para que el paso se pueda hacer. */
  set?: (g: Guide) => void;
  /** Cuándo queda hecho. Sin esto, el paso se lee y se sigue con el botón. */
  done?: (g: Guide) => boolean;
  ok?: string;
  /** No cierra lo que esté abierto. */
  stay?: boolean;
  /** Pone a correr el tiempo, rápido. */
  run?: boolean;
}
export interface Chapter { name: string; says: string; end: string; steps: Step[] }
const KEY = 'apagon:capitulos';
/** Capítulos terminados. */
export const learned = (): number[] => { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown; return Array.isArray(l) ? l.filter((n): n is number => typeof n === 'number') : []; } catch { return []; } };
const learn = (n: number): void => { try { localStorage.setItem(KEY, JSON.stringify([...new Set([...learned(), n])])); } catch { /* sin memoria del navegador se aprende igual */ } };
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const n1 = (v: number): string => v.toLocaleString('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const many = (g: Guide, id: string): number => g.me.buildings.filter((b) => b.kind === id || b.next === id).length;
/** Abrir la familia, escoger la ficha y ponerla en el lote. */
const build = (id: string, t: string, p: Step['p'], where: (g: Guide) => number = (g) => bestLot(g.me, id)): Step => ({
  t, p, set: (g) => { const k = priceOf(g.w, g.me, kind(id)); fundLesson(g.me, k.money, k.mat); g.base = many(g, id); g.spot = where(g); if (g.spot < 0) g.spot = bestLot(g.me, id); },
  to: (g) => place(g, id), done: (g) => many(g, id) > g.base,
});
const place = (g: Guide, id: string): Target[] => (g.ui.placing === id ? [g.spot] : g.ui.fam === kind(id).family ? [`#cards [data-v="${id}"]`] : [`#dock [data-do=fam][data-v=${kind(id).family}]`]);
/** Señala algo de un despacho; si está cerrado, primero el botón que lo abre. */
const inDesk = (d: Desk, sel?: string) => (g: Guide): Target[] => (g.ui.desk === d ? (sel ? [sel] : []) : [`#dock [data-do=desk][data-v=${d}]`, `.desk [data-do=desk][data-v=${d}]`]);
const inRegion = (sel: string) => (g: Guide): Target[] => (g.ui.desk !== 'region' ? inDesk('region')(g) : g.ui.rival !== g.foe ? [`.cityTabs [data-v="${g.foe}"]`] : [sel]);
const play: Target = '[data-do=speed][data-v="4"]';
const front = (g: Guide): Edge => edgeOf(g.me, g.foe);
/** Barricadas de ese lado, contando las que están en obra. */
const guard = (g: Guide): number => { const e = front(g), up = wallsOf(g.me, e).length; return holdOf(g.me, e) + 1.1 * (g.me.buildings.filter((b) => b.kind === 'barricada' && inBand(g.me, b.lot, e)).length - up); };

export const CHAPTERS: Chapter[] = [
  { name: 'El barrio', says: 'Moverte, construir y hacer correr el tiempo', end: 'Ya sabes levantar un barrio. Lo que sigue es pagarlo.', steps: [
    { t: 'Esta es Vela', p: 'Dos caseríos, una huerta, un pozo, un molino y una tienda. Tienes diez años para que mande en la región. Hay otras tres ciudades con el mismo plan.', ok: 'Empezar' },
    { t: 'Mira alrededor', p: TOUCH ? 'Arrastra con un dedo para mover el mapa. Junta o separa dos dedos para alejarte o acercarte.' : 'Arrastra para mover el mapa, usa la rueda para acercarte y el clic derecho para girar. También sirven W A S D, Q y E. Si la vista queda torcida, C la endereza.', set: (g) => { g.base = g.ui.seenCam; }, done: (g) => g.ui.seenCam > g.base + 3 },
    { t: 'En qué año vas', p: () => `Aquí está el mes y el año. Se empieza en marzo del año 1 y la partida se cierra a los diez años, en el mes ${MATCH_MONTHS}. La rayita de abajo es lo que va corrido del mes.`, to: () => ['.when'] },
    { t: 'Lo que tienes', p: `El número grande es lo que hay. El chiquito es lo que sube o baja cada mes: si va en rojo, se acaba. ${TOUCH ? 'Deja el dedo sobre cualquiera' : 'Pasa el ratón por cualquiera'} y te dice de dónde sale.`, to: () => ['.cells'] },
    build('caserio', 'Tu primera casa', 'Sin casas no llega nadie y sin gente nadie trabaja. Abre Vivienda, escoge Caserío y ponlo donde quieras, cerca de lo que ya hay.'),
    { t: 'Que corra el tiempo', p: 'Está en pausa para que leas tranquilo. Dale al botón de muy rápido. Con Espacio se para y se sigue cuando quieras, y en pausa también puedes construir.', to: () => [play], done: (g) => !g.ses.paused },
    { t: 'Espera la obra', p: 'El letrero dice cuántos meses faltan. Cada obra ocupa una cuadrilla, y encima de la cuadrícula ves cuántas te quedan libres.', run: true, to: (g) => (g.ses.paused ? [play] : ['#dock .crew']), done: (g) => g.me.buildings.every((b) => b.work <= 0) },
    build('huerta', 'El suelo importa', 'Más gente come más. Al escoger la Huerta, los lotes con luz tibia son los que rinden de más: en tierra fértil da 50 % extra.', (g) => bestLot(g.me, 'huerta', (l) => siteOf(g.me, l, 'huerta').mult > 1)),
    build('molino', 'Todo se enchufa', 'Cada obra gasta energía. Si el número de arriba queda en negativo, hay apagones. Un molino rinde 50 % más con seis lotes vacíos alrededor, así que dale espacio.', (g) => bestLot(g.me, 'molino', (l) => siteOf(g.me, l, 'molino').mult > 1)),
    { t: 'Pregúntale al lote', p: `${TOUCH ? 'Toca' : 'Suelta lo que tengas en la mano con Escape y toca'} un lote vacío. Te dice qué suelo es y para qué sirve.`, set: (g) => { g.spot = g.me.lots.findIndex((q, l) => !q && isOpen(g.me, l) && g.me.terrain[l] === 'fertile' && canPlace(g.me, 'huerta', l).ok); g.look(g.spot); }, to: (g) => (g.ui.sel >= 0 ? ['#pick'] : [g.spot]), done: (g) => g.ui.sel >= 0 && !at(g.me, g.ui.sel) },
    { t: 'Buen lugar para', p: 'Aquí salen las obras que más ganan en ese lote, y puedes escogerlas de una vez. Si queda lejos, también dice lo que cuesta abrir el camino.', stay: true, to: () => ['#pick'] },
    { t: 'Los letreros', p: 'Un edificio con letrero necesita algo. El molino está muy gastado y así se daña más fácil. Tócalo y repáralo.', set: (g) => { const b = g.me.buildings.find((q) => q.kind === 'molino' && q.work <= 0) ?? g.me.buildings[0]!; b.wear = 0.72; g.spot = b.lot; g.look(b.lot); fundLesson(g.me, repairPrice(g.w, g.me, b.lot), 0); }, to: (g) => (g.ui.sel === g.spot ? ['#pick [data-do=repair]'] : [g.spot]), done: (g) => (at(g.me, g.spot)?.wear ?? 0) < 0.4 },
    { t: 'Los avisos', p: 'Cuando no sepas qué hacer, mira aquí. Dice qué está fallando, de lo más urgente a lo menos, y al tocar uno se abre lo que lo arregla.', to: () => ['#advice .fold', '#advice'] },
  ] },
  { name: 'El dinero y la gente', says: 'Cuentas, comercio, confianza y la primera etapa', end: 'Vela ya es una ciudad de Industria, y escogiste qué clase de ciudad es.', steps: [
    { t: 'Vela creció', p: (g) => `Es ${dateOf(g.w)}. La ciudad siguió creciendo mientras no mirabas y ya casi puede pasar a la segunda etapa. Antes, mira cómo se paga todo esto.`, ok: 'Seguir', to: () => ['.when'] },
    { t: 'Abre Economía', p: `Aquí está todo el dinero.${TOUCH ? '' : ' También se abre con la tecla F.'}`, to: inDesk('economy'), done: (g) => g.ui.desk === 'economy' },
    { t: 'Las cuentas del mes', p: 'Lo que entra y lo que sale. Casi todo entra por impuestos y negocios, y se va en mantener edificios. Si abajo queda en rojo varios meses, frena las obras.', stay: true, to: inDesk('economy', '.desk .two section') },
    { t: 'Mueve el impuesto', p: 'Más impuesto trae más dinero y menos confianza. Desde 20 % la gente empieza a sentirlo. Muévelo a donde quieras.', stay: true, set: (g) => { g.base = g.me.policy.tax; }, to: inDesk('economy', '[data-in=tax]'), done: (g) => g.me.policy.tax !== g.base },
    { t: 'Contrata una cuadrilla', p: 'Con más cuadrillas haces más obras a la vez. Cada una cobra todos los meses, haya obra o no.', stay: true, set: (g) => { g.base = g.me.hired ?? 0; g.me.money = Math.max(g.me.money, 900); }, to: inDesk('economy', '[data-do=crew][data-v="1"]'), done: (g) => (g.me.hired ?? 0) > g.base },
    { t: 'Lo que sobra y lo que falta', p: 'Cada cosa se compra y se vende sola con las otras ciudades. Aquí decides: todo, solo comprar, solo vender o nada, y cuántos meses de reserva guardas.', stay: true, to: inDesk('economy', '[data-do=trade][data-v=auto]') },
    build('mercado', 'El cupo de comercio', 'Solo se puede mover hasta donde aguante tu cupo. Cada mercado lo sube. Además reparte: lo que se produce cerca de él llega completo.'),
    { t: 'Lejos sale caro', p: 'Abre la vista Reparto, al lado del mapa pequeño. Estos botones pintan la ciudad según lo que quieras revisar.', to: () => ['#map [data-v=reach]'], done: (g) => g.ui.layer === 'reach' },
    { t: 'Dónde se pierde', p: 'En tibio, llega completo. En rojo, una parte se pierde en el camino. Puedes construir lejos, pero lleva también un mercado o una estación.', stay: true, to: () => ['#legend'] },
    build('taller', 'De una cosa sale otra', 'Las tiendas venden bienes, y los bienes se hacen: un taller los saca de material y energía. Hazlo tú y no dependes de nadie. Eso sí, muchos edificios iguales rinden cada vez menos, así que varía.'),
    { t: 'Abre Gente', p: 'La confianza es tu vida: si pasa seis meses por debajo de 20, pierdes la ciudad. Mira quién la mueve.', to: inDesk('people'), done: (g) => g.ui.desk === 'people' },
    { t: 'Los cuatro grupos', p: 'Cada renglón dice qué le gusta y qué le molesta a ese grupo. Barrios, obreros, comerciantes y técnicos quieren cosas distintas, y no se puede tener contentos a todos.', stay: true, to: inDesk('people', '.desk .body') },
    { t: 'La siguiente etapa', p: 'Cumpliste todo y el nombre de la ciudad se prendió. Tócalo y empieza la obra mayor.', set: (g) => { const e = ERAS[g.me.era]; if (e) { g.me.money = Math.max(g.me.money, e.money + 350); g.me.stock.material = Math.max(g.me.stock.material, e.mat + 60); g.me.people = Math.max(g.me.people, e.people + 4); g.me.confidence = Math.max(g.me.confidence, 52); } }, to: (g) => (g.ui.eraOpen ? ['#modal [data-do=advance]'] : ['.town']), done: (g) => g.me.eraWork > 0 || g.me.era > 1 },
    { t: 'La obra mayor', p: 'Dura dos meses y la ciudad sigue trabajando mientras tanto.', run: true, to: (g) => (g.ses.paused ? [play] : ['.town']), done: (g) => g.me.era > 1 },
    { t: '¿Qué clase de ciudad?', p: 'En cada etapa escoges una de tres. Todas dan algo y quitan algo, y no se cambia nunca. En una partida la primera llega en el mes 4.', stay: true, to: () => ['#modal .choices'], done: (g) => g.me.era > 1 && !g.me.needsDoctrine },
  ] },
  { name: 'La Industria', says: 'Reformar, el humo, la red al límite y las decisiones', end: 'Ya sabes manejar una ciudad grande. Pero no estás sola.', steps: [
    { t: 'El terreno creció', p: (g) => `Es ${dateOf(g.w)}. Con cada etapa la cerca se corre y se abre más tierra. En el mapa pequeño, lo oscuro es lo que todavía no es tuyo.`, to: () => ['#map canvas'] },
    { t: 'Reformar en vez de regar', p: 'Un caserío puede volverse vecindad en el mismo lote, y caben casi tres veces más personas. Toca este y refórmalo.', set: (g) => { const n = nextTier('caserio')!, k = priceOf(g.w, g.me, n, true); fundLesson(g.me, k.money, k.mat); g.base = many(g, 'vecindad'); g.spot = g.me.buildings.find((b) => b.kind === 'caserio' && canUpgrade(g.w, g.me, b.lot).ok)?.lot ?? -1; g.look(g.spot); }, to: (g) => (g.ui.sel >= 0 && at(g.me, g.ui.sel)?.kind === 'caserio' ? ['#pick [data-do=upgrade]'] : [g.spot]), done: (g) => many(g, 'vecindad') > g.base },
    build('vapor', 'La central de vapor', 'Un molino ya no alcanza. La central da cuatro veces más, pero quema material, gasta agua y echa humo. Ponla lejos de las casas.'),
    { t: 'Mira el humo', p: 'Abre la vista Humo para ver a quién le llega.', to: () => ['#map [data-v=smoke]'], done: (g) => g.ui.layer === 'smoke' },
    { t: 'Nadie quiere vivir ahí', p: 'Entre más rojo, peor se vive y menos quieren a tu gobierno. Una arboleda, en Poder, se traga el humo de los lotes vecinos.', stay: true, to: () => ['#legend'] },
    { t: 'La red al límite', p: 'Aquí ves lo que se genera y lo que se gasta. A más de 90 % de carga las plantas se disparan, y la que cae puede tumbar a las demás. Guarda siempre margen para perder la más grande.', to: () => ['.c-energy'] },
    build('escuela', 'Hacen falta técnicos', 'Una escuela los forma. Sin técnicos no hay concreto, que es la etapa que sigue.'),
    build('puente', 'La otra orilla', 'Al otro lado del río hay tierra que no se puede usar. Un puente la abre. Va encima del agua.'),
    { t: 'Toca decidir', p: 'Cada tanto pasa algo y la ciudad espera tu respuesta. Lee lo que cuesta cada salida: ninguna es gratis, y algunas vuelven meses después.', set: (g) => { const id = ['festival', 'refugiados', 'ladrones'].find((e) => eventOf(e)); if (id) g.w.pending = { event: id, data: {}, until: g.w.tick + 9 * TICKS }; g.me.money = Math.max(g.me.money, 700); }, to: () => ['#modal .choices'], done: (g) => !g.w.pending },
    { t: 'El diario', p: 'Todo lo que se supo queda aquí: lo tuyo y lo de las otras tres. Ábrelo cuando algo haya pasado y no sepas qué fue.', to: inDesk('news'), done: (g) => g.ui.desk === 'news' },
  ] },
  { name: 'Las vecinas', says: 'Verlas, espiarlas, pactar y defender la frontera', end: 'Ya sabes quién está de cada lado y cómo aguantar. Falta ganar.', steps: [
    { t: 'No estás sola', p: (g) => `Es ${dateOf(g.w)} y las cuatro ciudades ya tienen Industria. Abre Región: ahí están las otras tres.`, to: inDesk('region'), done: (g) => g.ui.desk === 'region' },
    { t: 'Quién es quién', p: 'Cada ficha es una ciudad: su etapa, su gente y cuánto del dinero de la región mueve. Toca una para verla de cerca.', stay: true, to: inDesk('region', '.cityTabs') },
    { t: 'Espía primero', p: (g) => `Sin espiar solo ves rumores. Mete a alguien en ${g.foeName}: durante un año ves sus cuentas y su ciudad. Se paga con influencia, que dan la Emisora, la Agencia y otros edificios.`, stay: true, set: (g) => { g.w.seen = []; g.rich(); }, to: inRegion('[data-do=op][data-v=spy]'), done: (g) => g.w.seen.some((s) => s.by === 0 && s.of === g.foe) },
    { t: 'Ve a verla', p: (g) => `Ahora sí puedes entrar a ${g.foeName} y mirarla edificio por edificio.`, stay: true, to: inRegion('[data-do=visit]'), done: (g) => g.ui.viewing > 0 },
    { t: 'Así se ve la competencia', p: 'Muévete como en la tuya. Fíjate en cuánta energía tiene, si tiene barricadas y qué está construyendo. Cuando termines, vuelve a casa.', stay: true, to: () => ['#banner [data-do=home]'], done: (g) => g.ui.viewing === 0 },
    { t: 'Haz un pacto', p: (g) => `No todo es pelear. Con un pacto comercial, tú y ${g.foeName} pagan menos peaje durante dos años. También hay pacto de paz, y puedes hacerles regalos para caerles mejor.`, set: (g) => { g.rich(); g.w.pacts = []; const o = g.w.cities[g.foe]!; o.likes[0] = Math.max(60, o.likes[0] ?? 0); delete g.me.told[`pact${g.foe}`]; }, to: inRegion('[data-do=pact][data-v=comercio]'), done: (g) => g.w.pacts.length > 0 },
    { t: 'Dónde queda cada una', p: 'Esta es la vista Fronteras. Ábrela cuando quieras saber quién está de cada lado y si alguien viene.', to: () => ['#map [data-v=front]'], done: (g) => g.ui.layer === 'front' },
    { t: 'Quién está de cada lado', p: (g) => `${g.w.cities.slice(1).map((o) => `${o.name} al ${EDGE_NAME[edgeOf(g.me, o.id)]}`).join(', ')}. Las cercas se tocan cuando las dos ciudades llegan a Industria. Abajo dice con cuánto empuja cada una y con cuánto aguantas.`, stay: true, set: (g) => { g.eng.cam.go({ x: 0, z: 0, dist: 430, pitch: 0.95 }); }, to: () => ['#legend'] },
    { t: 'Vienen por la cerca', p: (g) => `${g.foeName} va a correr la frontera por el ${EDGE_NAME[front(g)]}. Siempre avisan con tres meses, aquí en los avisos. Toca el aviso: te lleva a ese lado.`, set: (g) => { const k = priceOf(g.w, g.me, kind('barricada')); fundLesson(g.me, k.money, k.mat); g.push(g.foe, 0); }, to: (g) => [`#advice [data-do="front:${front(g)}"]`], done: (g) => g.ui.placing === 'barricada' || guard(g) >= pushOf(g.w.cities[g.foe]!) + 0.5 },
    { t: 'Pon barricadas', p: (g) => `${g.foeName} empuja con ${n1(pushOf(g.w.cities[g.foe]!))} y tú aguantarías ${n1(guard(g))}. Cada barricada suma 1,1, pero solo si queda cerca de ese lado: las franjas con luz tibia. Los cuarteles suman 0,4 en todos.`, stay: true, set: (g) => { const k = priceOf(g.w, g.me, kind('barricada')); fundLesson(g.me, k.money * 3, k.mat * 3); }, to: (g) => { g.spot = bestLot(g.me, 'barricada', (l) => inBand(g.me, l, front(g))); return place(g, 'barricada'); }, done: (g) => guard(g) >= pushOf(g.w.cities[g.foe]!) + 0.5 },
    { t: 'Que lleguen', p: 'Tres meses. Mira las antorchas del otro lado de la cerca.', run: true, set: (g) => { fundLesson(g.me, 0, 0); g.ui.layer = 'front'; g.edge(); }, to: (g) => (g.ses.paused ? [play] : []), done: (g) => !g.clash },
    { t: 'La cerca aguantó', p: 'Se devolvieron, y los barrios te quieren más. Las barricadas quedan golpeadas: repáralas antes de la próxima.', stay: true },
    { t: 'Y si no alcanzas', p: 'Pierdes una franja y todo lo que tenía encima deja de trabajar. Se ve en rojo, con las banderas de ellos. No se demuele: si la recuperas, vuelve.', set: (g) => { const l = (g.me.lost ??= [0, 0, 0, 0]); l[front(g)] = 1; g.ui.layer = 'front'; g.edge(); }, to: () => ['#legend'] },
    { t: 'Recupérala', p: (g) => `Se recupera empujando de vuelta. En Región, con ${g.foeName}, escoge Correr la cerca. Lo mismo sirve para quitarle tierra a otra: cada franja sube 4 % tus negocios.`, set: (g) => { g.rich(); g.w.pacts = g.w.pacts.filter((q) => q.kind !== 'paz'); delete g.me.told['op:push']; const o = g.w.cities[g.foe]!; for (const b of o.buildings) if (b.kind === 'barricada' || b.kind === 'cuartel') b.idle = true; }, to: inRegion('[data-do=op][data-v=push]'), done: (g) => g.w.clashes?.some((q) => q.by === 0) ?? false },
    { t: 'Tu gente va', p: 'A ellos también les toca esperar tres meses. Primero se recupera lo propio.', run: true, set: (g) => { g.ui.layer = 'front'; g.clash = g.w.clashes?.find((q) => q.by === 0) ?? null; g.edge(); }, to: (g) => (g.ses.paused ? [play] : []), done: (g) => !g.clash },
    { t: 'Las otras formas de pelear', p: () => `En Región hay más: ${OPS.filter((o) => ['siege', 'propaganda', 'sabotage', 'debt'].includes(o.op)).map((o) => o.name.toLowerCase()).join(', ')} y otras. Algunas piden un edificio o una etapa. Si te descubren te quieren menos, y a quien ataca demasiado lo expulsa la Liga.`, set: (g) => { g.ui.openDesk('region'); }, to: inDesk('region', '.ops') },
  ] },
  { name: 'Cómo se gana', says: 'La Liga, las deudas, los secretos y las cinco victorias', end: 'Eso es todo lo que hay hoy en APAGÓN. Lo demás se aprende perdiendo.', steps: [
    { t: 'Concreto', p: (g) => `Es ${dateOf(g.w)}. Torres, deuda y secretos. Desde aquí ya no basta con crecer: hay que escoger cómo ganar.`, ok: 'Seguir' },
    { t: 'Cinco formas de ganar', p: 'Arriba en Región ves cómo van las cuatro en cada una. Si una rival se acerca a cualquiera, te sale en los avisos: hay que frenarla.', set: (g) => { g.ui.openDesk('region'); }, to: inDesk('region', '.race') },
    { t: 'Con el dinero', p: 'Hegemonía: mueve 42 % del dinero de la región durante seis meses, ya en Neón. Acreedor: que dos ciudades te deban más de la mitad de su deuda.', stay: true, to: inDesk('region', '.race') },
    { t: 'Con la Liga', p: (g) => `Hay votación cada año desde el cuarto, y con ${VOTES} presidencias ganas. La próxima es en ${nextVote(monthOf(g.w)) - monthOf(g.w)} meses. Pones influencia a ciegas y se gasta. Mueve la barra.`, stay: true, set: (g) => { g.rich(); g.me.told.bid = 0; }, to: inDesk('region', '[data-in=bid]'), done: (g) => (g.me.told.bid ?? 0) > 0 },
    { t: 'La Gran Vela', p: 'La torre más alta, en la etapa Neón. Prendida doce meses, ganas. Aquí ves cada paso y cuánto te falta. Gasta muchísima energía y todas van a querer apagártela.', stay: true, set: (g) => { g.ui.openDesk('region'); }, to: inDesk('region', '.vela') },
    { t: 'O llegar mejor', p: 'Si en diez años nadie logra ninguna, gana la del índice más alto: dinero, gente, confianza y etapa.', to: () => ['.when'] },
    { t: 'Pide prestado', p: 'El banco presta según lo que produces, y cobra todos los meses. Sirve para crecer antes que las demás. En una crisis te ahoga, y otra ciudad puede comprar tu deuda.', set: (g) => { g.base = debtOf(g.me); if (creditOf(g.me) - g.base < 200) g.me.debts = []; g.base = debtOf(g.me); }, to: inDesk('economy', '.desk [data-do=loan]'), done: (g) => debtOf(g.me) > g.base + 1 },
    build('agencia', 'La Agencia', 'Oficialmente, ahí no trabaja nadie. Da influencia y permite sabotear una planta. También te protege de que te lo hagan a ti.'),
    { t: 'A quién se le corta primero', p: 'Si la luz no alcanza, se apaga en este orden, de abajo hacia arriba. Con las flechas lo cambias.', set: (g) => { g.ui.openDesk('people'); }, to: inDesk('people', '.desk [data-do=order]') },
    { t: 'Tres maneras de jugar', p: 'Diez años es la partida completa, de unos 40 minutos. Por rondas son ocho metas en unos 25. Sin final es para construir tranquilo, hasta que caiga tu ciudad.', ok: 'Terminar' },
  ] },
];
if (CHAPTERS.length !== LESSONS) throw new Error('Capítulos y ciudades del tutorial no cuadran');

export class Guide {
  /** Para comparar con lo que había al empezar el paso. */
  base = 0; spot = -1; foe = 1; clash: Clash | null = null;
  private i = -1; private won = 0; private readonly card = document.createElement('div'); private readonly ring = document.createElement('div'); private html = ''; private ended = false; private target: Element | number | null = null; private seen: Element | null = null; private at = 0; private near = ''; private lost = 0;
  constructor(readonly n: number, readonly ui: Ui, readonly ses: Session, readonly eng: Engine, private readonly snd: Sound, private readonly go: { next: (n: number) => void; leave: () => void; fresh: () => void }) {
    this.card.id = 'guide'; this.card.className = 'slab'; this.ring.id = 'ring'; ui.root.append(this.card, this.ring); ui.root.classList.add('lesson');
    // La que queda más a mano para el capítulo de las vecinas.
    this.foe = [1, 2, 3].reduce((a, b) => (pushOf(this.w.cities[b]!) < pushOf(this.w.cities[a]!) ? b : a), 1);
    this.card.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-g]')?.dataset.g; if (!b) return; e.stopPropagation(); this.snd.sfx('click'); if (b === 'leave') this.go.leave(); else if (b === 'next') this.next(); else if (b === 'on') this.go.next(this.n + 1); else if (b === 'fresh') this.go.fresh(); });
    this.next();
  }
  get w(): World { return this.ses.world; } get me(): City { return this.ses.me; }
  get foeName(): string { return this.w.cities[this.foe]!.name; }
  private get chapter(): Chapter { return CHAPTERS[this.n - 1]!; }
  private get now(): Step { return this.chapter.steps[this.i]!; }
  /** Influencia y dinero de sobra para probar lo de Región. */
  rich(): void { this.me.influence = Math.max(this.me.influence, 60); this.me.money = Math.max(this.me.money, 900); }
  /** Lleva la cámara a un lote. */
  look(l: number): void { if (l >= 0) this.eng.cam.go({ x: lotX(l), z: lotZ(l), dist: Math.min(this.eng.cam.goal.dist, 190) }); }
  /** Lleva la cámara al lado por donde queda la vecina del capítulo. */
  edge(): void { this.ui.toEdge(front(this), 190); }
  push(by: number, to: number): void { this.w.pacts = this.w.pacts.filter((q) => q.kind !== 'paz'); this.w.clashes = []; startPush(this.w, this.w.cities[by]!, this.w.cities[to]!); this.clash = this.w.clashes[0] ?? null; }
  /** Después de cada paso del reloj, antes de pintar. */
  tick(): void { calmLesson(this.w); const l = this.w.clashes ?? []; if (this.clash && !l.includes(this.clash)) this.clash = null; this.w.clashes = l.filter((q) => q === this.clash || q.by === 0 && q.at > this.w.tick); }
  private next(): void {
    this.i++; this.won = 0; this.near = ''; const s = this.now as Step | undefined; if (!s) { this.finish(); return; } const u = this.ui; this.target = null; this.at = 0; if (!s.stay) this.w.pending = null;
    if (!s.stay) { if (u.viewing) u.visit(0); u.stop(); u.desk = null; u.eraOpen = false; u.fam = null; u.sel = -1; u.eng.select = -1; u.layer = 'none'; }
    s.set?.(this); this.ses.paused = !s.run; if (s.run) this.ses.speed = 4; u.after(); this.paint();
  }
  private finish(): void { this.ended = true; learn(this.n); this.snd.sfx('era'); this.ses.paused = true; this.ui.stop(); this.ui.desk = null; this.ui.refresh(); this.ring.hidden = true; this.paint(); }
  private paint(): void {
    const c = this.chapter, all = c.steps.length, s = this.now as Step | undefined, last = this.n >= CHAPTERS.length; let h: string;
    if (this.ended || !s) h = `<header><span class="k">Capítulo ${this.n} de ${CHAPTERS.length}</span></header><h3>${c.name}: listo</h3><p>${c.end}</p><div class="acts">${last ? '<button class="btn main" data-g="fresh">Fundar tu ciudad</button>' : `<button class="btn main" data-g="on">Seguir: ${CHAPTERS[this.n]!.name}</button>`}<button class="btn" data-g="leave">Capítulos</button></div>`;
    else h = `<header><span class="k">${c.name}, ${this.i + 1} de ${all}</span><button class="sq" data-g="leave" aria-label="Salir del tutorial" data-tip="Salir a los capítulos">${icon('close')}</button></header><h3>${s.t}</h3><p>${esc(typeof s.p === 'string' ? s.p : s.p(this))}</p><div class="acts">${this.won ? `<b class="done">Hecho</b>` : s.done ? '<button class="skip" data-g="next">Saltar este paso</button>' : `<button class="btn main" data-g="next">${s.ok ?? 'Listo'}</button>`}</div><div class="meter lit"><i style="width:${((this.i + (this.won ? 1 : 0)) / all * 100).toFixed(1)}%"></i></div>`;
    if (h === this.html) return; this.html = h; this.card.innerHTML = h; this.ui.root.style.setProperty('--guide', `${this.card.offsetHeight}px`);
  }
  /** Cada cuadro: mira si ya se hizo y mueve el aro. */
  frame(t: number): void {
    if (this.ended) return; const s = this.now;
    if (this.won) { if (t > this.won) this.next(); return; }
    if (t > this.at) { this.at = t + 120; if (s.done?.(this)) { this.won = t + 750; this.snd.sfx('coin'); this.ring.hidden = true; this.paint(); return; } this.paint(); this.aim(s); }
    this.follow();
  }
  private aim(s: Step): void {
    this.target = null; for (const q of s.to?.(this) ?? []) { if (typeof q === 'number') { if (q >= 0) this.target = q; } else { const e = this.ui.root.querySelector(q); if (e && e.getClientRects().length) this.target = e; } if (this.target !== null) break; }
    if (this.target instanceof Element && this.target !== this.seen) { this.seen = this.target; if (this.target.closest('.desk .body, #pick')) this.target.scrollIntoView({ block: 'nearest' }); }
    // Con la ficha en la mano, el lote que se sugiere tiene que quedar a la vista.
    const key = typeof this.target === 'number' && this.ui.placing ? `${this.ui.placing}${this.target}` : ''; if (key && key !== this.near) { const p = this.eng.project(lotX(this.target as number), 0, lotZ(this.target as number)); if (!this.near || !p || p[0] < 0.1 || p[0] > 0.72 || p[1] < 0.18 || p[1] > 0.66) this.look(this.target as number); this.near = key; this.lost = 0; }
    // Si el lote queda por fuera o debajo de un panel, el mapa se corre solo hasta donde se vea.
    if (typeof this.target !== 'number') this.lost = 0; else { const p = this.eng.project(lotX(this.target), 0, lotZ(this.target)); if (p && this.free(p[0], p[1])) this.lost = 0; else if (++this.lost > 5) { this.lost = 0; this.uncover(this.target, p); } }
  }
  /** Si ese punto de la pantalla es ciudad y no un panel. */
  private free(x: number, y: number): boolean { if (x <= 0.02 || x >= 0.98 || y <= 0.02 || y >= 0.98) return false; const e = document.elementFromPoint(x * innerWidth, y * innerHeight); return !!e && (e instanceof HTMLCanvasElement && !e.closest('#map') || !!e.closest('#signs')); }
  private uncover(l: number, p: ArrayLike<number> | null): void {
    if (!p || p[0]! < -0.5 || p[0]! > 1.5 || p[1]! < -0.5 || p[1]! > 1.5) { this.look(l); return; } let best: [number, number] | null = null, far = 9;
    for (let y = 0.16; y < 0.9; y += 0.06) for (let x = 0.12; x < 0.9; x += 0.06) { const d = Math.hypot(x - p[0]!, y - p[1]!); if (d < far && [[0, 0], [-0.05, 0], [0.05, 0], [0, -0.07], [0, 0.07]].every(([a, b]) => this.free(x + a!, y + b!))) { far = d; best = [x, y]; } }
    if (best) this.eng.cam.pan((best[0] - p[0]!) * innerWidth, (best[1] - p[1]!) * innerHeight, innerHeight); else this.look(l);
  }
  private follow(): void {
    const q = this.target; if (q === null || q instanceof Element && !q.isConnected) { this.ring.hidden = true; return; } let x: number, y: number, w: number, h: number;
    if (typeof q === 'number') { const p = this.eng.project(lotX(q), 0, lotZ(q)); if (!p) { this.ring.hidden = true; return; } w = h = Math.max(40, Math.min(90, 9000 / this.eng.cam.now.dist)); x = p[0] * innerWidth - w / 2; y = p[1] * innerHeight - h / 2; }
    else { const r = q.getBoundingClientRect(); x = r.left - 4; y = r.top - 4; w = r.width + 8; h = r.height + 8; }
    const e = this.ring; e.hidden = false; e.className = typeof q === 'number' ? 'lot' : ''; const top = Math.max(2, y), left = Math.max(2, x); e.style.transform = `translate(${left.toFixed(1)}px,${top.toFixed(1)}px)`; e.style.width = `${Math.min(w - (left - x), innerWidth - left - 2).toFixed(0)}px`; e.style.height = `${Math.min(h - (top - y), innerHeight - top - 2).toFixed(0)}px`;
  }
  close(): void { this.card.remove(); this.ring.remove(); this.ui.root.classList.remove('lesson'); }
}
