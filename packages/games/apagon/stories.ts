// APAGÓN: historias. Son sucesos que vuelven: lo que se escoge hoy se cobra o se agradece meses después.
import { clamp, roll } from './rng.ts';
import { addMod, monthOf, type City, type World } from './world.ts';
import { cash, count, has, lift, need, type Happening } from './happen.ts';

/** Deja algo pendiente; `ripe` dice si ya pasaron los meses para que vuelva, y `close` lo da por contado. */
const leave = (w: World, key: string): void => { w.doneEvents[`h:${key}`] = monthOf(w); };
const ripe = (w: World, key: string, months: number): boolean => { const at = w.doneEvents[`h:${key}`]; return at !== undefined && monthOf(w) - at >= months; };
const close = (w: World, key: string): void => { delete w.doneEvents[`h:${key}`]; };
/** Lo que ya está maduro gana casi siempre el sorteo. */
const BACK = 14;
const like = (w: World, c: City, v: number, only?: City): void => { for (const o of w.cities) if (o !== c && (!only || o === only)) o.likes[c.id] = clamp((o.likes[c.id] ?? 0) + v, -100, 100); };
/** La ciudad vecina que peor anda de dinero. */
const poorest = (w: World, c: City): City | undefined => w.cities.filter((o) => o !== c && !o.dead).sort((a, b) => a.money - b.money)[0];
/** A quién se le prestó: el dato queda guardado como un número. */
const helped = (w: World): City | undefined => w.cities[w.doneEvents['h:quien'] ?? -1];
/** Cuánto se le prestó: se cobra eso, aunque la ciudad ya haya cambiado de etapa. */
const lent = (w: World): number => w.doneEvents['h:monto'] ?? 0;
const FACTORIES = ['taller', 'fabrica', 'racimo', 'automata', 'ladrillera', 'cementera'];
const factories = (c: City): number => FACTORIES.reduce((a, k) => a + count(c, k), 0);

export const STORIES: readonly Happening[] = [
  { id: 'tunel', tag: 'Obra', title: 'Un túnel por debajo del río', rest: 90,
    body: () => 'Uniría los talleres con el centro en cuatro minutos. Hay dos presupuestos sobre la mesa y uno es sospechosamente barato.',
    when: (w, c) => (c.era >= 2 && monthOf(w) < 95 ? 1.1 : 0),
    choices: [
      { label: 'El caro', hint: 'Pagas mucho. Se abre en 7 meses, y ahí decides cómo usarlo', can: need(230), go: (w, c) => { c.money -= cash(c, 230); leave(w, 'tunel'); return 'Bajaron la primera máquina por partes.'; } },
      { label: 'El barato', hint: 'Pagas menos de la mitad. Se abre en 7 meses, si se abre', can: need(95), go: (w, c) => { c.money -= cash(c, 95); leave(w, 'gotera'); return 'Empezaron esa misma tarde. Sin planos.'; } },
      { label: 'Otro año', hint: 'Comerciantes −4', go: (_w, c) => { lift(c, 'comerciantes', -4); return 'Los planos volvieron al cajón.'; } },
    ] },
  { id: 'tunel2', tag: 'Lo que decidiste', title: 'El túnel está listo', rest: 90,
    body: () => 'Huele a cemento fresco y a pan: ya hay alguien vendiendo en la entrada. Falta decidir quién paga.',
    when: (w) => (ripe(w, 'tunel', 7) ? BACK : 0),
    choices: [
      { label: 'Poner peaje', hint: 'Negocios +15 % por 30 meses. Barrios −3 mientras dure', go: (w, c) => { close(w, 'tunel'); addMod(w, c, 'tunel', 'El túnel, con peaje', 'xMoney', 1.15, 30); addMod(w, c, 'tunel', 'El túnel, con peaje', 'barrios', -3, 30); return 'Cuatro minutos y una moneda.'; } },
      { label: 'Que sea gratis', hint: 'Barrios y obreros +5, y llega 20 % más gente, por 30 meses', go: (w, c) => { close(w, 'tunel'); addMod(w, c, 'tunel', 'El túnel, gratis', 'barrios', 5, 30); addMod(w, c, 'tunel', 'El túnel, gratis', 'obreros', 5, 30); addMod(w, c, 'tunel', 'El túnel, gratis', 'xGrowth', 1.2, 30); return 'La primera en cruzar fue una señora en bicicleta.'; } },
    ] },
  { id: 'gotera', tag: 'Lo que decidiste', title: 'Gotea el túnel barato', rest: 90,
    body: () => 'Está terminado, y en la mitad cae agua del techo. El contratista dice que es condensación. El río queda justo encima.',
    when: (w) => (ripe(w, 'gotera', 7) ? BACK : 0),
    choices: [
      { label: 'Reforzarlo antes de abrir', hint: 'Pagas otra vez. Negocios +12 % por 30 meses', can: need(185), go: (w, c) => { close(w, 'gotera'); c.money -= cash(c, 185); addMod(w, c, 'tunel', 'El túnel reforzado', 'xMoney', 1.12, 30); return 'Al final costó más que el caro.'; } },
      { label: 'Abrirlo así', hint: 'Negocios +12 % por 30 meses. Una de cada tres veces se inunda con gente adentro', go: (w, c) => { close(w, 'gotera'); if (roll(w.rng) < 0.34) { lift(c, 'todos', -10); c.people *= 0.975; return 'El río entró un jueves, a la hora de salida.'; } addMod(w, c, 'tunel', 'El túnel que gotea', 'xMoney', 1.12, 30); return 'La gente cruza con paraguas.'; } },
      { label: 'Sellarlo para siempre', hint: 'Pierdes lo invertido. Barrios −3', go: (w, c) => { close(w, 'gotera'); lift(c, 'barrios', -3); return 'Quedó una puerta de cemento que no lleva a ningún lado.'; } },
    ] },
  { id: 'nota', tag: 'Prensa', title: 'Una periodista pregunta por el humo', rest: 45,
    body: () => 'Lleva tres semanas contando camiones y midiendo hollín en las ventanas. Quiere entrar a los talleres.',
    when: (_w, c) => (factories(c) >= 2 ? 1 : 0),
    choices: [
      { label: 'Que entre a todo', hint: 'Técnicos +5. Humo −18 % y bienes −6 % por 18 meses', go: (w, c) => { lift(c, 'tecnicos', 5); addMod(w, c, 'nota', 'Talleres vigilados', 'xSmoke', 0.82, 18); addMod(w, c, 'nota', 'Talleres vigilados', 'xGoods', 0.94, 18); return 'Publicó siete páginas. Eran justas.'; } },
      { label: 'Cerrarle la puerta', hint: 'Hoy no pasa nada. Ella sigue contando camiones', go: (w) => { leave(w, 'nota'); return 'Se sentó en la acera de enfrente.'; } },
    ] },
  { id: 'nota2', tag: 'Lo que decidiste', title: 'Salió la nota del humo', rest: 45,
    body: () => 'Primera página, con fotos de los pulmones de un obrero al lado de tu cara. Mañana la leen en toda la región.',
    when: (w) => (ripe(w, 'nota', 5) ? BACK : 0),
    choices: [
      { label: 'Pedir perdón y poner filtros', hint: 'Pagas. Humo −30 % por 24 meses. Barrios +3', can: need(170), go: (w, c) => { close(w, 'nota'); c.money -= cash(c, 170); addMod(w, c, 'filtros', 'Filtros nuevos', 'xSmoke', 0.7, 24); lift(c, 'barrios', 3); return 'La foto del perdón salió en la página cuatro.'; } },
      { label: 'Decir que es mentira', hint: 'Técnicos −11, barrios −6', go: (w, c) => { close(w, 'nota'); lift(c, 'tecnicos', -11); lift(c, 'barrios', -6); return 'Nadie te creyó, y ella tenía más fotos.'; } },
    ] },
  { id: 'semilla', tag: 'Campo', title: 'Una semilla que da el doble', rest: 60,
    body: () => 'La trae un barco sin bandera. Las matas crecen parejas, sin una sola hoja mordida. El vendedor no contesta una pregunta.',
    when: (_w, c) => (count(c, 'huerta') + count(c, 'granja') + count(c, 'vertical') >= 2 ? 0.9 : 0),
    choices: [
      { label: 'Sembrarla en todas partes', hint: 'Pagas poco. Comida +30 % por 9 meses. Después, ya se verá', can: need(55), go: (w, c) => { c.money -= cash(c, 55); addMod(w, c, 'semilla', 'La semilla del barco', 'xFood', 1.3, 9); leave(w, 'semilla'); return 'En seis semanas no se veía la tierra.'; } },
      { label: 'Probar en una parcela', hint: 'Comida +9 % por 20 meses, sin sorpresas', go: (w, c) => { addMod(w, c, 'semilla', 'Parcela de prueba', 'xFood', 1.09, 20); lift(c, 'tecnicos', 3); return 'La universidad pidió una muestra. El barco ya se había ido.'; } },
      { label: 'Echarla al mar', hint: 'Barrios +2', go: (_w, c) => { lift(c, 'barrios', 2); return 'Las gaviotas tampoco la quisieron.'; } },
    ] },
  { id: 'semilla2', tag: 'Lo que decidiste', title: 'La cosecha no dejó semilla', rest: 60,
    body: () => 'Las matas del barco no se reproducen. El vendedor volvió y ahora sí contesta preguntas. Todas terminan en un precio.',
    when: (w) => (ripe(w, 'semilla', 9) ? BACK : 0),
    choices: [
      { label: 'Comprarle otra vez', hint: 'Pagas el triple. Comida +25 % por 14 meses', can: need(165), go: (w, c) => { close(w, 'semilla'); c.money -= cash(c, 165); addMod(w, c, 'semilla', 'La semilla del barco', 'xFood', 1.25, 14); return 'Dejó un calendario con las fechas del próximo pago.'; } },
      { label: 'Volver a la semilla vieja', hint: 'Comida −16 % por 5 meses. Barrios +4', go: (w, c) => { close(w, 'semilla'); addMod(w, c, 'semilla', 'La tierra se recupera', 'xFood', 0.84, 5); lift(c, 'barrios', 4); return 'Una abuela había guardado dos frascos.'; } },
    ] },
  { id: 'vecina', tag: 'Región', title: 'Una vecina pide ayuda en voz baja', rest: 45,
    body: (w, c) => `${poorest(w, c)?.name ?? 'Una ciudad'} no alcanza a cerrar el mes. Mandaron a alguien sin corbata para que no saliera en las noticias.`,
    when: (w, c) => { const o = poorest(w, c); return o && o.money < 60 * o.era && c.money > cash(c, 170) ? 1.8 : 0; },
    choices: [
      { label: 'Prestarle', hint: 'Sale dinero. En 8 meses vuelve, de una forma o de otra', can: need(170), go: (w, c) => { const o = poorest(w, c); if (o) { c.money -= cash(c, 170); o.money += cash(c, 170); like(w, c, 8, o); leave(w, 'vecina'); w.doneEvents['h:quien'] = o.id; w.doneEvents['h:monto'] = cash(c, 170); } return 'Firmaron en la cocina, no en la oficina.'; } },
      { label: 'Regalarle comida', hint: 'Entregas un tercio de tu comida. Influencia +7 y te lo agradece', go: (w, c) => { const o = poorest(w, c); if (o) { const n = c.stock.food / 3; c.stock.food -= n; o.stock.food += n; like(w, c, 18, o); c.influence += 7; } return 'Los camiones salieron con tu nombre pintado.'; } },
      { label: 'Contárselo a todos', hint: 'Influencia +4. Esa ciudad no te lo perdona', go: (w, c) => { const o = poorest(w, c); if (o) { like(w, c, -28, o); lift(o, 'todos', -4); c.influence += 4; } return 'Al día siguiente sí salió en las noticias.'; } },
    ] },
  { id: 'vecina2', tag: 'Lo que decidiste', title: 'Vienen a devolverte el préstamo', rest: 45,
    body: (w) => `La misma persona de ${helped(w)?.name ?? 'la otra ciudad'}, ahora con corbata. Trae ${String(lent(w))} contados y pregunta si prefieres otra cosa.`,
    when: (w) => (ripe(w, 'vecina', 8) && helped(w) && !helped(w)!.dead ? BACK : 0),
    choices: [
      { label: 'Cobrar con intereses', hint: 'Recibes 70 % más de lo que prestaste. Les cae mal', go: (w, c) => { const o = helped(w); close(w, 'vecina'); const n = Math.round(lent(w) * 1.7); c.money += n; if (o) { o.money -= Math.min(Math.max(0, o.money), n); like(w, c, -14, o); } return 'Contaste los billetes delante de todos.'; } },
      { label: 'Cobrar lo justo', hint: 'Recibes lo que prestaste. Te lo agradece', go: (w, c) => { const o = helped(w); close(w, 'vecina'); const n = lent(w); c.money += n; if (o) { o.money -= Math.min(Math.max(0, o.money), n); like(w, c, 10, o); } return 'Se dieron la mano dos veces.'; } },
      { label: 'Me deben un favor', hint: 'No recibes dinero. Influencia +16 y queda muy agradecida', go: (w, c) => { const o = helped(w); close(w, 'vecina'); c.influence += 16; if (o) like(w, c, 26, o); return 'Se fue más preocupado que cuando llegó.'; } },
    ] },
  { id: 'ninos', tag: 'Trabajo', title: 'Hay niños en los talleres', rest: 120,
    body: () => 'Caben donde no cabe nadie más y cobran la mitad. Una maestra trajo la lista con los nombres y las edades.',
    when: (_w, c) => (c.era <= 3 && factories(c) >= 2 ? 1.2 : 0),
    choices: [
      { label: 'A la escuela, todos', hint: 'Bienes y material −12 % por 10 meses. En dos años se gradúan', go: (w, c) => { addMod(w, c, 'ninos', 'Los niños están en clase', 'xGoods', 0.88, 10); addMod(w, c, 'ninos', 'Los niños están en clase', 'xMaterial', 0.88, 10); lift(c, 'barrios', 6); leave(w, 'grado'); return 'La maestra pidió sesenta pupitres.'; } },
      { label: 'Mirar a otro lado', hint: 'Bienes +6 % por 10 meses. Técnicos −9, barrios −5', go: (w, c) => { addMod(w, c, 'ninos', 'Manos pequeñas', 'xGoods', 1.06, 10); lift(c, 'tecnicos', -9); lift(c, 'barrios', -5); return 'La maestra dejó la lista sobre tu escritorio.'; } },
    ] },
  { id: 'grado', tag: 'Lo que decidiste', title: 'Se gradúa la primera promoción', rest: 120,
    body: () => 'Son sesenta. Hace dos años apretaban tornillos. La maestra te guardó una silla en primera fila.',
    when: (w) => (ripe(w, 'grado', 22) ? BACK : 0),
    choices: [
      { label: 'Contratarlos en la ciudad', hint: 'Técnicos +9, y mantener todo cuesta 8 % menos por 30 meses', go: (w, c) => { close(w, 'grado'); lift(c, 'tecnicos', 9); addMod(w, c, 'grado', 'La primera promoción', 'xUpkeep', 0.92, 30); return 'Arreglaron en un mes lo que llevaba años dañado.'; } },
      { label: 'Que monten sus negocios', hint: 'Comerciantes +7. Negocios +9 % por 30 meses', go: (w, c) => { close(w, 'grado'); lift(c, 'comerciantes', 7); addMod(w, c, 'grado', 'La primera promoción', 'xMoney', 1.09, 30); return 'El primer local vende tornillos. Es un chiste entre ellos.'; } },
    ] },
  { id: 'carros', tag: 'Ciudad', title: 'Todo el mundo quiere carro', rest: 90,
    body: () => 'Ya hay más carros que sitio donde dejarlos. Los comerciantes piden avenidas. Los barrios, un tranvía.',
    when: (_w, c) => (c.era >= 3 ? 1.1 : 0),
    choices: [
      { label: 'Avenidas', hint: 'Pagas. Negocios +10 % y humo +25 % por 30 meses. Comerciantes +6', can: need(130), go: (w, c) => { c.money -= cash(c, 130); addMod(w, c, 'calles', 'Avenidas anchas', 'xMoney', 1.1, 30); addMod(w, c, 'calles', 'Avenidas anchas', 'xSmoke', 1.25, 30); lift(c, 'comerciantes', 6); return 'Se llenaron el primer lunes.'; } },
      { label: 'Tranvía', hint: 'Pagas. Humo −15 %, barrios +5 y energía usada +4 % por 30 meses', can: need(150), go: (w, c) => { c.money -= cash(c, 150); addMod(w, c, 'calles', 'El tranvía', 'xSmoke', 0.85, 30); addMod(w, c, 'calles', 'El tranvía', 'barrios', 5, 30); addMod(w, c, 'calles', 'El tranvía', 'xEnergyUse', 1.04, 30); return 'Suena una campana en cada esquina.'; } },
      { label: 'Que caminen', hint: 'Comerciantes −6, técnicos +2', go: (_w, c) => { lift(c, 'comerciantes', -6); lift(c, 'tecnicos', 2); return 'Se vendieron muchos zapatos.'; } },
    ] },
  { id: 'moneda', tag: 'Finanzas', title: 'El dinero vale menos cada mes', rest: 26,
    body: (w) => `Los precios van ${String(Math.round(w.market.inflation * 100))} % arriba. En las tiendas ya no borran la etiqueta: pegan otra encima.`,
    when: (w) => (w.market.inflation > 0.22 ? 1 + w.market.inflation * 2 : 0),
    choices: [
      { label: 'Frenar el crédito', hint: 'Los precios bajan en toda la región. Tus negocios −14 % por 5 meses', go: (w, c) => { for (const k of Object.keys(w.market.price) as (keyof typeof w.market.price)[]) w.market.price[k] *= 0.86; w.market.inflation *= 0.7; addMod(w, c, 'credito', 'Crédito frenado', 'xMoney', 0.86, 5); return 'Las etiquetas dejaron de crecer.'; } },
      { label: 'Imprimir billetes', hint: 'Entra mucho dinero. Los precios suben para todos', go: (w, c) => { c.money += cash(c, 210); for (const k of Object.keys(w.market.price) as (keyof typeof w.market.price)[]) w.market.price[k] *= 1.16; w.market.inflation += 0.12; like(w, c, -5); return 'La tinta manchaba los dedos.'; } },
      { label: 'Subir los sueldos con los precios', hint: 'Obreros +9. Mantener todo cuesta 9 % más por 12 meses', go: (w, c) => { lift(c, 'obreros', 9); addMod(w, c, 'sueldos', 'Sueldos atados a los precios', 'xUpkeep', 1.09, 12); return 'La gente respiró. La caja, no.'; } },
    ] },
  { id: 'espia', tag: 'Secretos', title: 'Fotografiaba la central', rest: 36,
    body: () => 'Tenía una cámara en un termo y un pasaje para mañana. No quiere decir para quién trabaja, pero el termo es de Puerto Umbra.',
    when: (w, c) => (c.era >= 3 ? 0.7 + w.tension / 80 : 0),
    choices: [
      { label: 'Canjearlo en silencio', hint: 'Influencia +12', go: (_w, c) => { c.influence += 12; return 'Cambiaron de carro en un puente, sin saludarse.'; } },
      { label: 'Mostrarlo en la plaza', hint: 'Barrios +6. La tensión sube y Puerto Umbra se ofende', go: (w, c) => { lift(c, 'barrios', 6); w.tension = clamp(w.tension + 9, 0, 100); like(w, c, -16, w.cities.find((o) => o.persona === 'umbra')); return 'Pusieron el termo en una vitrina.'; } },
      { label: 'Devolverlo con planos falsos', hint: 'Seguridad +2 por 14 meses', can: (_w, c) => (has(c, 'agencia') ? null : 'Necesitas una agencia'), go: (w, c) => { addMod(w, c, 'planos', 'Planos falsos', 'security', 2, 14); return 'Van a construir una central que no prende.'; } },
    ] },
  { id: 'fuga', tag: 'Gente', title: 'Se van los que saben', rest: 30,
    body: () => 'Tres ingenieras y un médico compraron pasaje de ida. Dicen que no es por la plata. Es un poco por la plata.',
    when: (_w, c) => (c.era >= 2 && c.blocs.tecnicos < 46 ? 1.9 : 0),
    choices: [
      { label: 'Igualar lo que les ofrecen', hint: 'Técnicos +12. Mantener todo cuesta 8 % más por 12 meses', go: (w, c) => { lift(c, 'tecnicos', 12); addMod(w, c, 'fuga', 'Sueldos de ingeniería', 'xUpkeep', 1.08, 12); return 'Devolvieron tres de los cuatro pasajes.'; } },
      { label: 'Traer gente de fuera', hint: 'Pagas una vez. Técnicos +6, obreros −4', can: need(125), go: (_w, c) => { c.money -= cash(c, 125); lift(c, 'tecnicos', 6); lift(c, 'obreros', -4); return 'Llegaron con abrigo. Aquí no hacía frío.'; } },
      { label: 'Desearles suerte', hint: 'Energía y agua −7 % por 9 meses', go: (w, c) => { addMod(w, c, 'fuga', 'Faltan ingenieras', 'xEnergy', 0.93, 9); addMod(w, c, 'fuga', 'Faltan ingenieras', 'xWater', 0.93, 9); return 'Una dejó las llaves de la central en la portería.'; } },
    ] },
  { id: 'mural', tag: 'Ciudad', title: 'Amaneció pintado el muro del banco', rest: 40,
    body: () => 'Es una ventana prendida, del tamaño del edificio. Nadie vio nada. La mitad de la ciudad fue a mirarlo antes de desayunar.',
    when: (w) => (monthOf(w) > 6 ? 0.6 : 0),
    choices: [
      { label: 'Dejarlo', hint: 'Barrios +4, comerciantes −3', go: (_w, c) => { lift(c, 'barrios', 4); lift(c, 'comerciantes', -3); return 'El banco puso una reja para que no lo tocaran.'; } },
      { label: 'Encargar diez más', hint: 'Pagas poco. Barrios +6, técnicos +3', can: need(60), go: (_w, c) => { c.money -= cash(c, 60); lift(c, 'barrios', 6); lift(c, 'tecnicos', 3); return 'Firmó el contrato con una huella de pintura.'; } },
      { label: 'Taparlo', hint: 'Comerciantes +4, barrios −6', go: (_w, c) => { lift(c, 'comerciantes', 4); lift(c, 'barrios', -6); return 'La pintura gris no alcanzó. Se sigue viendo.'; } },
    ] },
  { id: 'peces', tag: 'Ambiente', title: 'El río trajo peces muertos', rest: 36,
    body: () => 'Llegaron con la corriente, panza arriba, y nadie quiere decir de dónde. Los talleres queman papeles desde temprano.',
    when: (_w, c) => (factories(c) >= 3 ? 1.2 : 0),
    choices: [
      { label: 'Limpiar el río', hint: 'Pagas. Barrios +4 y agua +6 % por 18 meses', can: need(145), go: (w, c) => { c.money -= cash(c, 145); lift(c, 'barrios', 4); addMod(w, c, 'rio', 'Río limpio', 'xWater', 1.06, 18); return 'En la primavera volvieron tres garzas.'; } },
      { label: 'Parar los talleres un tiempo', hint: 'Bienes y material −18 % por 4 meses. Técnicos +4', go: (w, c) => { addMod(w, c, 'rio', 'Talleres parados por el río', 'xGoods', 0.82, 4); addMod(w, c, 'rio', 'Talleres parados por el río', 'xMaterial', 0.82, 4); lift(c, 'tecnicos', 4); return 'El agua tardó dos meses en ser transparente.'; } },
      { label: 'Culpar a la ciudad de arriba', hint: 'Agua −10 % por 10 meses. Ferralia se molesta', go: (w, c) => { addMod(w, c, 'rio', 'Río sucio', 'xWater', 0.9, 10); like(w, c, -12, w.cities.find((o) => o.persona === 'ferralia')); return 'No hay ninguna ciudad río arriba.'; } },
    ] },
  { id: 'casa', tag: 'Obra', title: 'La señora que no vende', rest: 90,
    body: () => 'Queda una sola casa en la manzana. Tiene un limonero y noventa y un años. Los planos dicen que ahí va una torre.',
    when: (_w, c) => (c.era >= 3 ? 1 : 0),
    choices: [
      { label: 'Construir alrededor', hint: 'Barrios +8. Obras 5 % más caras por 10 meses', go: (w, c) => { lift(c, 'barrios', 8); addMod(w, c, 'casa', 'Obras con rodeo', 'xBuild', 1.05, 10); return 'La torre tiene un hueco con forma de limonero.'; } },
      { label: 'Ofrecerle una fortuna', hint: 'Pagas. Obras 6 % más baratas por 12 meses', can: need(90), go: (w, c) => { c.money -= cash(c, 90); addMod(w, c, 'casa', 'Manzana despejada', 'xBuild', 0.94, 12); return 'Aceptó, con una condición: se llevó el árbol.'; } },
      { label: 'Sacarla con una orden', hint: 'Obras 14 % más baratas por 12 meses. Barrios −11', go: (w, c) => { addMod(w, c, 'casa', 'Manzana despejada', 'xBuild', 0.86, 12); lift(c, 'barrios', -11); return 'El limonero siguió dando limones en el escombro.'; } },
    ] },
];
