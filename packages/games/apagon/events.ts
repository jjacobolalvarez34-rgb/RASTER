// APAGÓN: lo que pasa sin que nadie lo pida. Cada suceso se puede tomar de varias formas, y ninguna es gratis.
import { kind } from './catalog.ts';
import { clamp, roll } from './rng.ts';
import { BLOCS, TICKS, addMod, monthOf, tell, winter, type Bloc, type City, type World } from './world.ts';
import { borrow } from './economy.ts';

export interface Choice { label: string; hint: string; can?: (w: World, c: City) => string | null; go: (w: World, c: City) => string }
export interface Happening {
  id: string; tag: string; title: string; body: (w: World, c: City) => string;
  /** Peso en el sorteo; 0 si no viene al caso. */
  when: (w: World, c: City) => number;
  /** Meses hasta que pueda repetirse. */
  rest: number;
  choices: readonly Choice[];
}
const has = (c: City, id: string): boolean => c.buildings.some((b) => b.kind === id && b.work === 0);
const count = (c: City, id: string): number => c.buildings.filter((b) => b.kind === id && b.work === 0).length;
const cash = (c: City, n: number): number => Math.round(n * [0, 1, 2.6, 6, 13][c.era]!);
const need = (n: number) => (_w: World, c: City): string | null => (c.money >= cash(c, n) ? null : `Cuesta ${String(cash(c, n))}`);
const lift = (c: City, b: Bloc | 'todos', v: number): void => { for (const x of BLOCS) if (b === 'todos' || x === b) c.blocs[x] = clamp(c.blocs[x] + v, 0, 100); };
const hurtOne = (w: World, c: City, ids: string[], months: number): string => {
  const list = c.buildings.filter((b) => ids.includes(b.kind) && b.work === 0 && !b.hurt);
  const b = list[Math.floor(roll(w.rng) * list.length)];
  if (b) b.hurt = months * TICKS;
  return b ? kind(b.kind).name : '';
};
const favor = (w: World, id: 'boreas' | 'austral', c: City, v: number): void => { const p = w.powers.find((x) => x.id === id), o = w.powers.find((x) => x.id !== id); if (p) p.favor[c.id] = clamp((p.favor[c.id] ?? 0) + v, -100, 100); if (o && v > 0) o.favor[c.id] = clamp((o.favor[c.id] ?? 0) - v * 0.6, -100, 100); };

export const EVENTS: readonly Happening[] = [
  { id: 'sequia', tag: 'Clima', title: 'No llueve desde hace semanas', rest: 26,
    body: () => 'El río baja a la mitad. Los pozos van a dar menos durante cinco meses, en toda la región.',
    when: (w) => (winter(w) === 0 ? 1.1 : 0),
    choices: [
      { label: 'Racionar ya', hint: 'Agua −25 % por 5 meses, pero la gente gasta 22 % menos. Barrios −5', go: (w, c) => { addMod(w, c, 'sequia', 'Sequía', 'xWater', 0.75, 5); addMod(w, c, 'sequia', 'Se cuida el agua', 'xWaterUse', 0.78, 5); addMod(w, c, 'sequia', 'Turnos de agua', 'barrios', -5, 5); return 'Turnos de agua por barrios, de seis a ocho.'; } },
      { label: 'Traer carrotanques', hint: 'Pagas y la sequía casi no se siente', can: need(150), go: (w, c) => { c.money -= cash(c, 150); addMod(w, c, 'sequia', 'Sequía con carrotanques', 'xWater', 0.92, 5); return 'Cien carrotanques entran por la madrugada.'; } },
      { label: 'No decir nada', hint: 'Agua −25 % por 5 meses. Si se nota, se nota', go: (w, c) => { addMod(w, c, 'sequia', 'Sequía', 'xWater', 0.75, 5); return 'El boletín del clima salió en la página doce.'; } },
    ] },
  { id: 'huelga', tag: 'Trabajo', title: 'Paro en los talleres', rest: 16,
    body: () => 'Los obreros piden mejor sueldo. Las máquinas están quietas desde ayer.',
    when: (_w, c) => (c.blocs.obreros < 48 && c.rep.jobs > 40 ? 2.6 : 0),
    choices: [
      { label: 'Subir los sueldos', hint: 'Obreros +14. Mantener todo cuesta 10 % más por 12 meses', go: (w, c) => { lift(c, 'obreros', 14); addMod(w, c, 'sueldos', 'Sueldos más altos', 'xUpkeep', 1.1, 12); return 'Volvieron a las seis en punto.'; } },
      { label: 'Aguantar', hint: 'Bienes y material a la mitad por 2 meses', go: (w, c) => { addMod(w, c, 'huelga', 'Paro', 'xGoods', 0.5, 2); addMod(w, c, 'huelga', 'Paro', 'xMaterial', 0.5, 2); lift(c, 'comerciantes', 4); return 'Dos meses de portones cerrados.'; } },
      { label: 'Mandar el cuartel', hint: 'Se acaba hoy. Obreros −16, barrios −8', can: (_w, c) => (has(c, 'cuartel') ? null : 'Necesitas un cuartel'), go: (w, c) => { lift(c, 'obreros', -16); lift(c, 'barrios', -8); addMod(w, c, 'miedo', 'Lo del cuartel', 'obreros', -8, 10); return 'La plaza quedó vacía antes del mediodía.'; } },
    ] },
  { id: 'epidemia', tag: 'Salud', title: 'Fiebre en los barrios', rest: 30,
    body: (_w, c) => `Empezó en una casa y ya va por cuadras. Los servicios alcanzan para ${String(Math.round(Math.min(1.5, c.rep.serves / Math.max(1, c.people)) * 100))} % de la gente.`,
    when: (_w, c) => (c.people > 150 ? 0.6 + Math.max(0, 1 - c.rep.serves / c.people) * 2.4 : 0),
    choices: [
      { label: 'Cerrar la ciudad', hint: 'Negocios −35 % por 3 meses. Casi nadie se enferma', go: (w, c) => { addMod(w, c, 'fiebre', 'Ciudad cerrada', 'xMoney', 0.65, 3); addMod(w, c, 'fiebre', 'Ciudad cerrada', 'xGrowth', 0.2, 3); return 'Tres meses de calles vacías y ventanas prendidas.'; } },
      { label: 'Comprar medicinas', hint: 'Pagas. Barrios +4', can: need(190), go: (_w, c) => { c.money -= cash(c, 190); lift(c, 'barrios', 4); c.people *= 0.985; return 'Llegó el tren con cajas blancas.'; } },
      { label: 'Que pase sola', hint: 'Se va hasta 9 % de la gente si faltan servicios', go: (_w, c) => { const bad = clamp(1.15 - c.rep.serves / Math.max(1, c.people), 0.15, 1); c.people *= 1 - 0.09 * bad; lift(c, 'barrios', -12 * bad); return `Costó ${String(Math.round(9 * bad))} % de la gente.`; } },
    ] },
  { id: 'refugiados', tag: 'Gente', title: 'Una caravana en la entrada', rest: 22,
    body: (_w, c) => `Vienen de una ciudad que ya no tiene luz. Son ${String(Math.round(c.people * 0.12) * 10)} y piden quedarse.`,
    when: (w, c) => (monthOf(w) > 10 && c.confidence > 40 ? 1 : 0),
    choices: [
      { label: 'Abrir', hint: 'Llegan ya, haya casas o no. Más comida y agua que buscar', go: (w, c) => { c.people *= 1.12; addMod(w, c, 'acogida', 'Los que llegaron', 'obreros', -3, 6); for (const o of w.cities) if (o !== c) o.likes[c.id] = clamp((o.likes[c.id] ?? 0) + 6, -100, 100); return 'Durmieron en la plaza la primera noche.'; } },
      { label: 'Solo quienes sepan un oficio', hint: 'Llega la mitad. Técnicos +5, barrios −3', go: (_w, c) => { c.people *= 1.06; lift(c, 'tecnicos', 5); lift(c, 'barrios', -3); return 'Hicieron fila con sus diplomas en la mano.'; } },
      { label: 'Cerrar el paso', hint: 'Nada cambia, salvo lo que piensan de ti', go: (w, c) => { lift(c, 'barrios', -5); for (const o of w.cities) if (o !== c) o.likes[c.id] = clamp((o.likes[c.id] ?? 0) - 5, -100, 100); return 'Siguieron por la carretera del norte.'; } },
    ] },
  { id: 'incendio', tag: 'Accidente', title: 'Arde una bodega', rest: 18,
    body: () => 'El viento empuja hacia las casas. Los bomberos preguntan qué salvar primero.',
    when: (_w, c) => { const wear = c.buildings.reduce((a, b) => a + b.wear, 0) / Math.max(1, c.buildings.length); return c.buildings.length > 12 ? 0.35 + wear * 5 : 0; },
    choices: [
      { label: 'Las casas', hint: 'Un taller o fábrica queda parado 4 meses. Barrios +4', go: (w, c) => { const x = hurtOne(w, c, ['taller', 'fabrica', 'racimo', 'automata', 'ladrillera', 'cantera', 'cementera'], 4); lift(c, 'barrios', 4); return x ? `${x}: cuatro meses parada.` : 'El fuego se quedó sin nada que quemar.'; } },
      { label: 'La mercancía', hint: 'Barrios −10. Se pierde algo de gente', go: (_w, c) => { lift(c, 'barrios', -10); c.people *= 0.985; return 'La bodega quedó en pie. Media cuadra, no.'; } },
    ] },
  { id: 'planta', tag: 'Energía', title: 'Una grieta en la planta', rest: 22,
    body: () => 'La ingeniera de turno dice que aguanta. También dice que ella no dormiría cerca.',
    when: (_w, c) => { const p = c.buildings.filter((b) => ['vapor', 'central', 'reactor'].includes(b.kind) && b.work === 0); return p.length ? 0.4 + Math.max(...p.map((b) => b.wear)) * 6 : 0; },
    choices: [
      { label: 'Parar y arreglar', hint: 'La planta para 2 meses y queda como nueva', go: (w, c) => { const p = c.buildings.filter((b) => ['vapor', 'central', 'reactor'].includes(b.kind) && b.work === 0).sort((a, b) => b.wear - a.wear)[0]; if (p) { p.hurt = 2 * TICKS; p.wear = 0; } void w; return 'Dos meses con lo justo.'; } },
      { label: 'Arreglar con la planta prendida', hint: 'Cuesta caro y no para nada', can: need(230), go: (_w, c) => { c.money -= cash(c, 230); const p = c.buildings.filter((b) => ['vapor', 'central', 'reactor'].includes(b.kind)).sort((a, b) => b.wear - a.wear)[0]; if (p) p.wear = 0; lift(c, 'tecnicos', 4); return 'Trabajaron de noche, con la caldera caliente.'; } },
      { label: 'Seguir', hint: 'Una de cada dos veces no pasa nada', go: (w, c) => { if (roll(w.rng) < 0.5) return 'No pasó nada. Esta vez.'; const x = hurtOne(w, c, ['vapor', 'central', 'reactor'], 5); lift(c, 'barrios', -12); lift(c, 'tecnicos', -14); return `${x || 'La planta'} explotó a las tres de la mañana.`; } },
    ] },
  { id: 'corrupcion', tag: 'Gobierno', title: 'Falta plata en la caja', rest: 24,
    body: () => 'Alguien de tu equipo compró una casa que no puede pagar. El diario ya lo sabe.',
    when: (_w, c) => (c.money > 300 * c.era ? 0.9 : 0.25),
    choices: [
      { label: 'Que lo juzguen', hint: 'Técnicos +6. Influencia −8', go: (_w, c) => { lift(c, 'tecnicos', 6); lift(c, 'barrios', 2); c.influence = Math.max(0, c.influence - 8); return 'Salió esposado por la puerta principal.'; } },
      { label: 'Comprar el silencio', hint: 'Pagas. Una de cada tres veces se sabe igual', can: need(110), go: (w, c) => { c.money -= cash(c, 110); if (roll(w.rng) < 0.34) { lift(c, 'todos', -9); return 'El diario publicó el recibo.'; } return 'Nadie volvió a hablar del tema.'; } },
      { label: 'Dejarlo pasar', hint: 'Impuestos −8 % por 12 meses', go: (w, c) => { addMod(w, c, 'caja', 'La caja tiene un hueco', 'xTax', 0.92, 12); return 'La casa tiene piscina.'; } },
    ] },
  { id: 'boreas', tag: 'Superpotencias', title: 'Llama el Bloque Bóreas', rest: 20,
    body: () => 'Ofrece energía barata por un cable submarino. Quiere que calles en la próxima votación.',
    when: (w, c) => (c.era >= 2 && (w.powers[0]?.favor[c.id] ?? 0) > -40 ? 1.2 : 0),
    choices: [
      { label: 'Firmar', hint: 'Energía +22 % por 14 meses. Influencia −10. La Unión Austral se molesta', go: (w, c) => { addMod(w, c, 'cable', 'El cable de Bóreas', 'xEnergy', 1.22, 14); c.influence = Math.max(0, c.influence - 10); favor(w, 'boreas', c, 24); w.tension = clamp(w.tension + 6, 0, 100); return 'El cable llega a la playa un martes.'; } },
      { label: 'Decir que no', hint: 'Influencia +6. Bóreas no olvida', go: (w, c) => { c.influence += 6; favor(w, 'boreas', c, -14); return 'Colgaron primero ellos.'; } },
    ] },
  { id: 'austral', tag: 'Superpotencias', title: 'Una delegación de la Unión Austral', rest: 20,
    body: (_w, c) => `Traen ${String(cash(c, 330))} en un maletín y un contrato de tres hojas. La tercera está en letra pequeña.`,
    when: (w, c) => (c.era >= 2 && (w.powers[1]?.favor[c.id] ?? 0) > -40 ? 1.2 : 0),
    choices: [
      { label: 'Recibir el maletín', hint: 'Entra el dinero ya. Tus impuestos rinden 9 % menos por 14 meses', go: (w, c) => { c.money += cash(c, 330); addMod(w, c, 'austral', 'La letra pequeña', 'xTax', 0.91, 14); favor(w, 'austral', c, 24); w.tension = clamp(w.tension + 6, 0, 100); return 'La letra pequeña hablaba de los impuestos.'; } },
      { label: 'Leer la tercera hoja en voz alta', hint: 'Técnicos +5, influencia +5. Se van ofendidos', go: (w, c) => { lift(c, 'tecnicos', 5); c.influence += 5; favor(w, 'austral', c, -16); return 'Recogieron el maletín sin decir nada.'; } },
    ] },
  { id: 'tension', tag: 'Superpotencias', title: 'Barcos de guerra frente a la costa', rest: 30,
    body: () => 'Bóreas y Austral se miden en aguas de la región. Los seguros de los cargueros se triplicaron.',
    when: (w) => (w.tension > 45 ? w.tension / 30 : 0),
    choices: [
      { label: 'Ofrecer la ciudad para negociar', hint: 'Gastas 20 de influencia. La tensión baja mucho y todos te lo agradecen', can: (_w, c) => (c.influence >= 20 ? null : 'Faltan 20 de influencia'), go: (w, c) => { c.influence -= 20; w.tension = clamp(w.tension - 40, 0, 100); for (const o of w.cities) if (o !== c) o.likes[c.id] = clamp((o.likes[c.id] ?? 0) + 14, -100, 100); return 'Firmaron en la plaza, con lluvia.'; } },
      { label: 'Llenar las bodegas', hint: 'Compras reservas a precio de susto. Energía y material suben para todos', can: need(170), go: (w, c) => { c.money -= cash(c, 170); c.stock.food += c.people * 0.22; c.stock.material += 25 * c.era * c.era; w.market.price.energy *= 1.5; w.market.price.material *= 1.4; w.tension = clamp(w.tension - 8, 0, 100); return 'Las filas dieron la vuelta a la manzana.'; } },
      { label: 'Mirar desde el muelle', hint: 'La tarifa de comercio sube 8 puntos por 6 meses', go: (w, c) => { for (const o of w.cities) addMod(w, o, 'barcos', 'Barcos de guerra', 'fee', 0.08, 6); void c; w.tension = clamp(w.tension - 15, 0, 100); return 'Se fueron en primavera.'; } },
    ] },
  { id: 'empresa', tag: 'Multinacional', title: 'NUBRA quiere una sede aquí', rest: 24,
    body: () => 'Fabrica nubes, literalmente: humidificadores para media región. Pide no pagar impuestos durante dos años.',
    when: (_w, c) => (c.era >= 2 ? 1.1 : 0),
    choices: [
      { label: 'Aceptar', hint: 'Negocios +20 % y comerciantes +4. Impuestos −12 %. Todo por 24 meses', go: (w, c) => { addMod(w, c, 'nubra', 'Sede de NUBRA', 'xMoney', 1.2, 24); addMod(w, c, 'nubra', 'Sede de NUBRA', 'xTax', 0.88, 24); addMod(w, c, 'nubra', 'Sede de NUBRA', 'comerciantes', 4, 24); return 'Pusieron el letrero antes que la puerta.'; } },
      { label: 'Con impuestos o nada', hint: 'La mitad de las veces acepta', go: (w, c) => { if (roll(w.rng) < 0.5) { addMod(w, c, 'nubra', 'Sede de NUBRA', 'xMoney', 1.16, 24); return 'Firmaron. No les gustó.'; } lift(c, 'comerciantes', -4); return 'Se fueron a Puerto Umbra.'; } },
      { label: 'Aquí no', hint: 'Obreros +4', go: (_w, c) => { lift(c, 'obreros', 4); return 'El lote sigue vacío.'; } },
    ] },
  { id: 'propia', tag: 'Multinacional', title: 'Una empresa de aquí quiere salir al mundo', rest: 40,
    body: (_w, c) => `Empezó en un taller de ${c.name} y ya vende en tres ciudades. Pide un empujón para volverse multinacional.`,
    when: (_w, c) => (c.era >= 3 && c.rep.flow.goods.made > 50 ? 1.6 : 0),
    choices: [
      { label: 'Ser socios', hint: 'Pagas ahora. Negocios +18 % y bienes +10 % por el resto de la partida', can: need(340), go: (w, c) => { c.money -= cash(c, 340); addMod(w, c, 'socios', 'Multinacional propia', 'xMoney', 1.18, 999); addMod(w, c, 'socios', 'Multinacional propia', 'xGoods', 1.1, 999); return 'La primera sucursal abrió en Cénit.'; } },
      { label: 'Venderla', hint: 'Entra dinero ya. Obreros −6', go: (_w, c) => { c.money += cash(c, 260); lift(c, 'obreros', -6); return 'Ahora el logo es de otro color.'; } },
    ] },
  { id: 'precio', tag: 'Mercado', title: 'Quemaron los campos del sur', rest: 24,
    body: () => 'La comida importada va a costar el doble por un tiempo. Quien siembre, manda.',
    when: () => 0.9,
    choices: [
      { label: 'Vender lo que tengas', hint: 'Vendes la mitad de tu comida al precio nuevo', go: (w, c) => { w.market.price.food *= 1.9; const n = c.stock.food * 0.5; c.stock.food -= n; c.money += n * w.market.price.food * 0.85; return `Salieron ${String(Math.round(n))} de comida en un día.`; } },
      { label: 'Guardar y congelar precios', hint: 'Barrios y obreros +5. Comerciantes −7', go: (w, c) => { w.market.price.food *= 1.9; lift(c, 'barrios', 5); lift(c, 'obreros', 5); lift(c, 'comerciantes', -7); return 'El pan vale lo mismo que ayer.'; } },
    ] },
  { id: 'veta', tag: 'Hallazgo', title: 'Encontraron algo excavando', rest: 60,
    body: () => 'Es una veta que no salía en ningún plano. Los obreros dejaron las palas y se están mirando.',
    when: (_w, c) => (count(c, 'cantera') + count(c, 'ladrillera') + count(c, 'cementera') > 0 ? 0.6 : 0),
    choices: [
      { label: 'Explotarla a fondo', hint: 'Material +45 % por 10 meses. Humo +25 %', go: (w, c) => { addMod(w, c, 'veta', 'La veta nueva', 'xMaterial', 1.45, 10); addMod(w, c, 'veta', 'Polvo de la veta', 'xSmoke', 1.25, 10); return 'Turnos de día y de noche.'; } },
      { label: 'Repartir entre quienes la hallaron', hint: 'Obreros +10. Material +15 % por 10 meses', go: (w, c) => { lift(c, 'obreros', 10); addMod(w, c, 'veta', 'La veta nueva', 'xMaterial', 1.15, 10); return 'Esa noche hubo fiesta en la calle de los talleres.'; } },
    ] },
  { id: 'festival', tag: 'Ciudad', title: 'El aniversario se acerca', rest: 24,
    body: (_w, c) => `${c.name} cumple años. Los barrios preguntan si este año sí hay fiesta.`,
    when: (w) => (monthOf(w) > 8 ? 0.8 : 0),
    choices: [
      { label: 'Fiesta con todo', hint: 'Pagas. Los cuatro grupos +7', can: need(120), go: (_w, c) => { c.money -= cash(c, 120); lift(c, 'todos', 7); return 'Todas las ventanas prendidas hasta las cuatro.'; } },
      { label: 'Una misa y ya', hint: 'Barrios −3', go: (_w, c) => { lift(c, 'barrios', -3); return 'Fueron doce personas.'; } },
    ] },
  { id: 'invento', tag: 'Hallazgo', title: 'Una profesora arregló algo', rest: 28,
    body: () => 'Dice que con su bobina la ciudad gasta menos luz. La hizo con piezas de un ventilador.',
    when: (_w, c) => (has(c, 'escuela') || has(c, 'hospital') || has(c, 'ministerio') ? 1 : 0),
    choices: [
      { label: 'Ponerla en toda la ciudad', hint: 'Pagas. Gastas 10 % menos energía por 24 meses', can: need(140), go: (w, c) => { c.money -= cash(c, 140); addMod(w, c, 'bobina', 'La bobina de la profesora', 'xEnergyUse', 0.9, 24); return 'La bobina lleva su apellido.'; } },
      { label: 'Vender el invento', hint: 'Entra dinero. Técnicos −6', go: (_w, c) => { c.money += cash(c, 150); lift(c, 'tecnicos', -6); return 'La profesora renunció el viernes.'; } },
    ] },
  { id: 'ladrones', tag: 'Seguridad', title: 'Vacían bodegas de noche', rest: 16,
    body: () => 'Entran por el techo, saben qué buscar y no rompen nada.',
    when: (_w, c) => (c.rep.security < c.people / 600 && c.people > 200 ? 1.5 : 0),
    choices: [
      { label: 'Patrullas por seis meses', hint: 'Seguridad +1,5 y barrios −3 por 6 meses', go: (w, c) => { addMod(w, c, 'patrullas', 'Patrullas', 'security', 1.5, 6); addMod(w, c, 'patrullas', 'Patrullas', 'barrios', -3, 6); return 'Botas a las tres de la mañana.'; } },
      { label: 'Que cada quien se cuide', hint: 'Pierdes 30 % de material y bienes. Comerciantes −6', go: (_w, c) => { c.stock.material *= 0.7; c.stock.goods *= 0.7; lift(c, 'comerciantes', -6); return 'Subió el precio de los candados.'; } },
    ] },
  { id: 'nevada', tag: 'Clima', title: 'La nevada más fuerte en treinta años', rest: 40,
    body: () => 'Los cables pesan el doble. Hay que escoger qué línea se cuida primero.',
    when: (w) => (winter(w) > 0.4 ? 2.4 : 0),
    choices: [
      { label: 'La de las casas', hint: 'Negocios −25 % por 2 meses. Barrios +5', go: (w, c) => { addMod(w, c, 'nieve', 'Nevada', 'xMoney', 0.75, 2); lift(c, 'barrios', 5); return 'Las oficinas trabajaron con vela.'; } },
      { label: 'La de los negocios', hint: 'Barrios −9', go: (_w, c) => { lift(c, 'barrios', -9); return 'Se vendió mucho carbón y muchas cobijas.'; } },
      { label: 'Las dos', hint: 'Energía −15 % por 2 meses', go: (w, c) => { addMod(w, c, 'nieve', 'Nevada', 'xEnergy', 0.85, 2); return 'Se cayó una torre, pero no la línea.'; } },
    ] },
  { id: 'deuda', tag: 'Finanzas', title: 'Cénit ofrece ordenar tus deudas', rest: 30,
    body: (_w, c) => `Paga lo que le debes al banco y tú le debes a ella, con ${String(cash(c, 90))} de regalo. Sonríe mucho.`,
    when: (_w, c) => ((c.debts.find((d) => d.owner === -1)?.left ?? 0) > 200 * c.era ? 1.4 : 0),
    choices: [
      { label: 'Aceptar', hint: 'Entra dinero ya. Cénit pasa a tener tu deuda: así se gana la partida', go: (_w, c) => { const d = c.debts.find((x) => x.owner === -1); if (d) { const n = d.left; d.left = 0; c.debts = c.debts.filter((x) => x.left > 0); borrow(c, n, 3); } c.money += cash(c, 90); return 'La firma quedó un poco torcida.'; } },
      { label: 'Con el banco estás bien', hint: 'Influencia +4', go: (_w, c) => { c.influence += 4; return 'Dejó su tarjeta sobre la mesa.'; } },
    ] },
  { id: 'cometa', tag: 'Ciudad', title: 'Un apagón a propósito', rest: 60,
    body: () => 'Esta noche pasa un cometa que no vuelve en 400 años. Piden apagar la ciudad una hora para verlo.',
    when: (_w, c) => (c.era >= 2 ? 0.5 : 0),
    choices: [
      { label: 'Apagar todo', hint: 'Los cuatro grupos +6. Un mes de negocios a media marcha', go: (w, c) => { lift(c, 'todos', 6); addMod(w, c, 'cometa', 'La noche del cometa', 'xMoney', 0.7, 1); return 'Hubo una hora sin una sola ventana. Después, todas.'; } },
      { label: 'Que lo vean por televisión', hint: 'Técnicos −3', go: (_w, c) => { lift(c, 'tecnicos', -3); return 'Se vio borroso.'; } },
    ] },
];
export const eventOf = (id: string): Happening | undefined => EVENTS.find((e) => e.id === id);

/** Lo mismo les pasa a las otras ciudades, sin preguntar: un golpe o un empujón. */
export function rivalLuck(w: World, c: City): void {
  if (roll(w.rng) > 0.09) return;
  const good = roll(w.rng) < 0.5;
  if (good) { const x = roll(w.rng) < 0.5; addMod(w, c, 'suerte', 'Buena racha', x ? 'xMoney' : 'xFood', 1.15, 8); }
  else { const e = roll(w.rng); addMod(w, c, 'suerte', 'Mala racha', e < 0.33 ? 'xEnergy' : e < 0.66 ? 'xWater' : 'xMoney', 0.8, 5); if (roll(w.rng) < 0.4) tell(w, 'rival', `Mala racha en ${c.name}`, e < 0.33 ? 'Su planta principal trabaja a media marcha.' : e < 0.66 ? 'Se le secaron dos pozos.' : 'Cerró la mitad de sus tiendas.', c.id); }
}
export function rollEvent(w: World): void {
  const c = w.cities[0];
  if (!c || w.pending || w.over || monthOf(w) < w.nextEvent) return;
  const list = EVENTS.map((e) => ({ e, x: (w.doneEvents[e.id] ?? -999) + e.rest > monthOf(w) ? 0 : e.when(w, c) })).filter((q) => q.x > 0);
  let t = roll(w.rng) * list.reduce((a, q) => a + q.x, 0);
  for (const q of list) { t -= q.x; if (t <= 0) { w.pending = { event: q.e.id, data: {}, until: w.tick + 3 * TICKS }; w.doneEvents[q.e.id] = monthOf(w); break; } }
  w.nextEvent = monthOf(w) + 4 + Math.floor(roll(w.rng) * 3);
}
export function choose(w: World, i: number): string | null {
  const c = w.cities[0], e = w.pending && eventOf(w.pending.event);
  if (!c || !e) return null;
  const x = e.choices[i];
  if (!x || x.can?.(w, c)) return null;
  const said = x.go(w, c);
  w.pending = null;
  tell(w, 'dato', e.title, said, c.id);
  return said;
}
