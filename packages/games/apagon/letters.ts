// APAGÓN: cartas. Las otras ciudades le escriben a la tuya cuando les conviene, y cada una habla a su manera.
import { clamp, roll } from './rng.ts';
import { TICKS, addMod, monthOf, pact, tell, type City, type Pact, type World } from './world.ts';
import { cash, has, lift, need, type Happening } from './happen.ts';

const others = (w: World, c: City): City[] => w.cities.filter((o) => o !== c && !o.human && !o.dead);
const opinion = (o: City, c: City): number => o.likes[c.id] ?? 0;
const mind = (o: City | undefined, c: City, v: number): void => { if (o) o.likes[c.id] = clamp(opinion(o, c) + v, -100, 100); };
const sign = (w: World, kind: Pact['kind'], c: City, o: City | undefined, months: number): void => { if (o && !pact(w, c.id, o.id, kind)) w.pacts.push({ kind, a: c.id, b: o.id, until: w.tick + months * TICKS }); };
/** Una frase propia de cada ciudad: así se sabe quién escribe sin mirar la firma. */
const voice = (o: City | undefined, says: Record<string, string>): string => (o ? says[o.persona] ?? says.cenit ?? '' : '');
const power = (o: City): number => o.rep.gdp;

/** Quién escribe cada carta. Sale de cómo va la partida: mientras se decide, el juego está quieto y no cambia. */
const trader = (w: World, c: City): City | undefined => others(w, c).filter((o) => opinion(o, c) > -12 && !pact(w, c.id, o.id, 'comercio')).sort((a, b) => opinion(b, c) - opinion(a, c))[0];
const angry = (w: World, c: City): City | undefined => others(w, c).filter((o) => opinion(o, c) < -12 && !pact(w, c.id, o.id, 'paz')).sort((a, b) => opinion(a, c) - opinion(b, c))[0];
const bully = (w: World, c: City): City | undefined => others(w, c).filter((o) => power(o) > power(c) * 1.25 && opinion(o, c) < 14 && !pact(w, c.id, o.id, 'paz')).sort((a, b) => power(b) - power(a))[0];
const leader = (w: World): City | undefined => [...w.cities].filter((o) => !o.dead).sort((a, b) => power(b) - power(a))[0];
/** La que propone aliarse: ni la que va ganando ni tú. */
const ally = (w: World, c: City): City | undefined => { const top = leader(w); return top && top !== c ? others(w, c).filter((o) => o !== top).sort((a, b) => opinion(b, c) - opinion(a, c))[0] : undefined; };
const buyer = (w: World, c: City): City | undefined => others(w, c).sort((a, b) => b.influence - a.influence)[0];
const builder = (w: World, c: City): City | undefined => others(w, c).filter((o) => o.stock.material < 40 * o.era && opinion(o, c) > -40).sort((a, b) => a.stock.material - b.stock.material)[0];
const load = (c: City): number => Math.round(c.stock.material * 0.4);

/** Lo que propone otra persona, en una partida en línea. */
const asks = (w: World): City | undefined => w.cities[Number(w.pending?.data.from ?? -1)];
const peace = (w: World): boolean => w.pending?.data.kind === 'paz';

export const LETTERS: readonly Happening[] = [
  { id: 'trato', tag: 'Trato', title: 'Te proponen un trato', rest: 0, by: asks, when: () => 0,
    body: (w) => (peace(w) ? '«Año y medio sin atacarnos, ni tú a mí ni yo a ti». Si van a correr la cerca, también se detiene.' : '«Dos años de peaje más bajo para las dos ciudades».'),
    choices: [
      { label: 'Firmar', hint: 'Queda firmado de una vez, para las dos', go: (w, c) => { const o = asks(w), k: Pact['kind'] = peace(w) ? 'paz' : 'comercio'; sign(w, k, c, o, k === 'paz' ? 18 : 24); mind(o, c, 8); if (o) { mind(c, o, 8); tell(w, 'bien', `${c.name} firmó`, k === 'paz' ? 'Un año y medio sin atacarse.' : 'Dos años de tarifas más bajas para las dos.', c.id, o.id); } return 'Firmado.'; } },
      { label: 'No, gracias', hint: 'Nada cambia', go: (w, c) => { const o = asks(w); if (o) tell(w, 'dato', `${c.name} dijo que no`, peace(w) ? 'No quiere firmar la paz.' : 'No quiere pacto comercial.', c.id, o.id); return 'La propuesta volvió sin firma.'; } },
    ] },
  { id: 'cartaComercio', tag: 'Carta', title: 'Quieren comerciar contigo', rest: 20, by: trader,
    body: (w, c) => voice(trader(w, c), { ferralia: '«Tenemos hornos, no tiempo. Dos años de tarifas bajas para las dos. Firma o devuelve la pluma».', umbra: '«Qué bonita ciudad. Sería una lástima que pagara tarifas completas. Dos años, trato de amigos».', cenit: '«Hicimos las cuentas por ustedes: con dos años de tarifas bajas ganan las dos. Nosotros, un poquito más».' }),
    when: (w, c) => (monthOf(w) > 5 && trader(w, c) ? 1.5 : 0),
    choices: [
      { label: 'Firmar', hint: 'Pacto de comercio por 24 meses: tarifas más bajas para las dos', go: (w, c) => { const o = trader(w, c); sign(w, 'comercio', c, o, 24); mind(o, c, 8); return 'Mandaron la pluma de regalo.'; } },
      { label: 'Firmar, si pagan la firma', hint: 'La mitad de las veces aceptan: entra dinero y queda el pacto. Si no, se ofenden', go: (w, c) => { const o = trader(w, c); if (roll(w.rng) < 0.5) { sign(w, 'comercio', c, o, 24); c.money += cash(c, 110); if (o) o.money -= Math.min(Math.max(0, o.money), cash(c, 110)); return 'Pagaron, y contaron los billetes dos veces.'; } mind(o, c, -9); return 'La respuesta llegó en un sobre vacío.'; } },
      { label: 'No, gracias', hint: 'Le caes un poco peor. Comerciantes −2', go: (w, c) => { mind(trader(w, c), c, -5); lift(c, 'comerciantes', -2); return 'La carta quedó debajo de un café.'; } },
    ] },
  { id: 'cartaPaz', tag: 'Carta', title: 'Proponen una tregua', rest: 22, by: angry,
    body: (w, c) => voice(angry(w, c), { ferralia: '«Nos cansamos de barrer vidrios. Año y medio sin tocarnos. Después, vemos».', umbra: '«Usted y nosotros sabemos quién hizo qué. Olvidémoslo dieciocho meses, por escrito».', cenit: '«La enemistad tiene un costo mensual y ya lo calculamos. Preferimos no pagarlo».' }),
    when: (w, c) => (monthOf(w) >= 20 && angry(w, c) ? 1.6 : 0),
    choices: [
      { label: 'Firmar la paz', hint: '18 meses en los que ninguna puede atacar a la otra. Le caes mejor', go: (w, c) => { const o = angry(w, c); sign(w, 'paz', c, o, 18); mind(o, c, 16); return 'Se dieron la mano con guantes.'; } },
      { label: 'Cobrar por la calma', hint: 'Entra dinero y firman 12 meses. No le caes mejor', go: (w, c) => { const o = angry(w, c); sign(w, 'paz', c, o, 12); c.money += cash(c, 130); if (o) o.money -= Math.min(Math.max(0, o.money), cash(c, 130)); return 'Un año de paz, con recibo.'; } },
      { label: 'Romper la carta', hint: 'Influencia +7. Le caes peor y puede atacarte', go: (w, c) => { c.influence += 7; mind(angry(w, c), c, -10); return 'Los pedazos los devolvieron pegados.'; } },
    ] },
  { id: 'cartaAmenaza', tag: 'Carta', title: 'Piden una cuota por dejarte en paz', rest: 26, by: bully,
    body: (w, c) => `${voice(bully(w, c), { ferralia: '«Somos más grandes y tenemos martillos.', umbra: '«Se han perdido tantos barcos últimamente.', cenit: '«Llamémoslo un seguro. Suena mejor.' })} Son ${String(cash(c, 125))}, una sola vez, y nadie toca nada tuyo en un año».`,
    when: (w, c) => (monthOf(w) >= 24 && bully(w, c) ? 2 : 0),
    choices: [
      { label: 'Pagar', hint: 'Doce meses de paz firmada. Barrios −3', can: need(125), go: (w, c) => { const o = bully(w, c); c.money -= cash(c, 125); if (o) o.money += cash(c, 125); sign(w, 'paz', c, o, 12); lift(c, 'barrios', -3); return 'Mandaron acuse de recibo, con flores.'; } },
      { label: 'Publicar la carta', hint: 'Influencia +9 y barrios +4. Se pone furiosa', go: (w, c) => { c.influence += 9; lift(c, 'barrios', 4); mind(bully(w, c), c, -22); return 'La leyeron en voz alta en todas las tabernas.'; } },
      { label: 'Invitarlos a ver el cuartel', hint: 'Seguridad +1 por 12 meses, y lo piensan mejor', can: (_w, c) => (has(c, 'cuartel') || has(c, 'agencia') ? null : 'Necesitas un cuartel o una agencia'), go: (w, c) => { addMod(w, c, 'visita', 'La visita al cuartel', 'security', 1, 12); mind(bully(w, c), c, 5); return 'Se quedaron callados todo el recorrido.'; } },
    ] },
  { id: 'cartaAlianza', tag: 'Carta', title: 'Hay que frenar a quien va ganando', rest: 30, by: ally,
    body: (w, c) => `${voice(ally(w, c), { ferralia: '«Sola no la tumbo y sola no la tumbas.', umbra: '«Nadie tiene que saber que hablamos.', cenit: '«El mercado prefiere cuatro ciudades, no una.' })} Cerrémosle los puertos a ${leader(w)?.name ?? 'la primera'} un año. Tú pones la voz y nosotros los barcos».`,
    when: (w, c) => { const top = leader(w), all = w.cities.reduce((a, o) => a + power(o), 0); return monthOf(w) >= 30 && top && ally(w, c) && power(top) / Math.max(1, all) > 0.32 ? 1.8 : 0; },
    choices: [
      { label: 'Aliarse', hint: 'Gastas 14 de influencia. La primera pierde 10 % de negocios y bienes por 12 meses, y se entera', can: (_w, c) => (c.influence >= 14 ? null : 'Faltan 14 de influencia'), go: (w, c) => { const o = ally(w, c), top = leader(w); c.influence -= 14; if (top) { addMod(w, top, 'alianza', 'Puertos cerrados', 'xMoney', 0.9, 12); addMod(w, top, 'alianza', 'Puertos cerrados', 'xGoods', 0.9, 12); mind(top, c, -24); } mind(o, c, 16); return 'Los barcos se quedaron afuera, con las luces prendidas.'; } },
      { label: 'Contarle a la primera', hint: 'Le caes mucho mejor a la que va ganando. La otra no te lo perdona', go: (w, c) => { mind(leader(w), c, 24); mind(ally(w, c), c, -26); return 'Llegó una caja de vino sin tarjeta.'; } },
      { label: 'Quedarse al margen', hint: 'Nada cambia', go: () => 'Contestaste con una postal del puerto.' },
    ] },
  { id: 'cartaMaterial', tag: 'Carta', title: 'Necesitan material para su obra', rest: 20, by: builder,
    body: (w, c) => `${voice(builder(w, c), { ferralia: '«Un horno sin piedra es una chimenea triste.', umbra: '«No preguntes para qué es.', cenit: '«Pagamos por encima, de contado.' })} Te compramos ${String(load(c))} de material hoy mismo, a una vez y media su precio».`,
    when: (w, c) => (load(c) >= 25 * c.era && builder(w, c) ? 1.3 : 0),
    choices: [
      { label: 'Vendérselo', hint: 'Sale 40 % de tu material a 1,5 veces su precio. Su obra avanza', go: (w, c) => { const o = builder(w, c), n = load(c), p = n * w.market.price.material * 1.5; c.stock.material -= n; c.money += p; if (o) { o.stock.material += n; o.money -= Math.min(Math.max(0, o.money), p); } mind(o, c, 4); return `Salieron ${String(n)} de material en una noche.`; } },
      { label: 'Regalárselo', hint: 'Sale 40 % de tu material. Influencia +8 y te lo agradece mucho', go: (w, c) => { const o = builder(w, c), n = load(c); c.stock.material -= n; if (o) o.stock.material += n; c.influence += 8; mind(o, c, 22); return 'Le pusieron tu nombre a una calle. Corta, pero calle.'; } },
      { label: 'Que busquen en otra parte', hint: 'Le caes un poco peor. Tu material se queda en casa', go: (w, c) => { mind(builder(w, c), c, -5); return 'Las obras de ellos siguen con la lona puesta.'; } },
    ] },
  { id: 'cartaVoto', tag: 'Carta', title: 'Quieren hablar de la próxima votación', rest: 22, by: buyer,
    body: (w, c) => voice(buyer(w, c), { ferralia: '«La Liga es puro discurso, pero reparte cupos. Tu apoyo vale plata. ¿O prefieres el nuestro?».', umbra: '«Todo voto tiene un precio. Lo curioso es que el suyo es bastante razonable».', cenit: '«Podemos comprar o podemos vender. Las dos cosas nos parecen honorables».' }),
    when: (w, c) => { const m = monthOf(w); return w.mode !== 'rondas' && m >= 43 && m % 12 >= 6 && buyer(w, c) ? 1.7 : 0; },
    choices: [
      { label: 'Vender tu apoyo', hint: 'Entra dinero. Ella gana 22 de influencia para la votación', go: (w, c) => { const o = buyer(w, c); c.money += cash(c, 190); if (o) o.influence += 22; mind(o, c, 6); return 'El sobre pesaba más de lo que parecía.'; } },
      { label: 'Comprar el suyo', hint: 'Pagas. Influencia +20', can: need(165), go: (w, c) => { const o = buyer(w, c); c.money -= cash(c, 165); if (o) { o.money += cash(c, 165); o.influence = Math.max(0, o.influence - 10); } c.influence += 20; return 'Prometieron votar con una sonrisa.'; } },
      { label: 'Denunciarlo en la Liga', hint: 'Técnicos +5. Ella pierde 12 de influencia y le caes mal', go: (w, c) => { const o = buyer(w, c); lift(c, 'tecnicos', 5); if (o) o.influence = Math.max(0, o.influence - 12); mind(o, c, -18); return 'Hubo aplausos. Ninguno de esa mesa.'; } },
    ] },
];
