// APAGÓN: qué se puede construir. Todas las cifras son por mes, con la obra terminada y sin daños.
export type Res = 'energy' | 'water' | 'food' | 'material' | 'goods';
export type Stock = Exclude<Res, 'energy'>;
export type Era = 1 | 2 | 3 | 4;
export type Family = 'homes' | 'services' | 'food' | 'water' | 'energy' | 'material' | 'goods' | 'trade' | 'money' | 'power';
/** A quién se le corta la luz primero: el jugador ordena estos cinco grupos. */
export type Grid = 'homes' | 'essential' | 'services' | 'industry' | 'commerce';
export type Terrain = 'plain' | 'fertile' | 'ore' | 'wood' | 'river';

export const RES: readonly Res[] = ['energy', 'water', 'food', 'material', 'goods'];
export const STOCKS: readonly Stock[] = ['water', 'food', 'material', 'goods'];
export const BASE_PRICE: Record<Res, number> = { energy: 1, water: 1, food: 2, material: 3, goods: 5 };
export const RES_NAME: Record<Res, string> = { energy: 'Energía', water: 'Agua', food: 'Comida', material: 'Material', goods: 'Bienes' };
export const RES_THE: Record<Res, string> = { energy: 'la energía', water: 'el agua', food: 'la comida', material: 'el material', goods: 'los bienes' };
export const FAMILIES: readonly Family[] = ['homes', 'food', 'water', 'energy', 'material', 'goods', 'money', 'trade', 'services', 'power'];
export const FAMILY_NAME: Record<Family, string> = {
  homes: 'Vivienda', food: 'Comida', water: 'Agua', energy: 'Energía', material: 'Material', goods: 'Bienes', money: 'Negocios', trade: 'Comercio', services: 'Servicios', power: 'Poder',
};
export const GRID_NAME: Record<Grid, string> = { homes: 'Hogares', essential: 'Agua y comida', services: 'Servicios', industry: 'Industria', commerce: 'Negocios' };
export const GRIDS: readonly Grid[] = ['essential', 'homes', 'services', 'commerce', 'industry'];

export interface Kind {
  id: string; name: string; family: Family; era: Era; grid: Grid;
  /** Dinero, material y meses de obra. */
  cost: number; mat: number; months: number;
  jobs: number; upkeep: number;
  homes?: number; serves?: number; quota?: number; money?: number; influence?: number; store?: number; security?: number;
  gives?: Partial<Record<Res, number>>; uses?: Partial<Record<Res, number>>;
  /** Humo que echa: baja con la distancia, hasta tres lotes. */
  smoke?: number;
  /** Dónde rinde más. */
  site?: { terrain?: Terrain; near?: Terrain; mult: number; else?: number; hint: string };
  unique?: boolean;
  says: string;
}

const k = (id: string, name: string, family: Family, era: Era, grid: Grid, cost: number, mat: number, months: number, jobs: number, upkeep: number, says: string, more: Partial<Kind> = {}): Kind =>
  ({ id, name, family, era, grid, cost, mat, months, jobs, upkeep, says, ...more });

export const KINDS: readonly Kind[] = [
  k('caserio', 'Caserío', 'homes', 1, 'homes', 55, 8, 1, 0, 2, 'Cinco casas y un patio. Barato y bajito.', { homes: 30, uses: { energy: 1 } }),
  k('vecindad', 'Vecindad', 'homes', 2, 'homes', 150, 28, 2, 0, 6, 'Ladrillo alrededor de un patio. Más gente en el mismo lote.', { homes: 80, uses: { energy: 4 } }),
  k('losa', 'Losa', 'homes', 3, 'homes', 340, 65, 2, 0, 14, 'Un bloque largo sobre pilares, con torre de escaleras.', { homes: 180, uses: { energy: 10 } }),
  k('colmena', 'Colmena', 'homes', 4, 'homes', 760, 130, 3, 0, 32, 'Cuarenta pisos de cápsulas. Si se queda sin luz, nadie sube.', { homes: 380, uses: { energy: 24 } }),

  k('huerta', 'Huerta', 'food', 1, 'essential', 45, 4, 1, 10, 2, 'Surcos y una caseta. En invierno da menos.', { gives: { food: 15 }, uses: { water: 4 }, site: { terrain: 'fertile', mult: 1.5, hint: 'Tierra fértil: +50 %' } }),
  k('granja', 'Granja con silo', 'food', 2, 'essential', 140, 24, 2, 22, 7, 'Tractores y silo. En invierno da menos.', { gives: { food: 42 }, uses: { water: 10, energy: 4 }, site: { terrain: 'fertile', mult: 1.4, hint: 'Tierra fértil: +40 %' } }),
  k('frigorifico', 'Frigorífico', 'food', 3, 'essential', 370, 68, 2, 44, 20, 'Cosecha guardada en frío: no le importa el invierno.', { gives: { food: 105 }, uses: { water: 22, energy: 16 } }),
  k('vertical', 'Granja vertical', 'food', 4, 'essential', 820, 140, 3, 70, 48, 'Cultivo bajo lámparas. Come energía todo el día.', { gives: { food: 240 }, uses: { water: 30, energy: 48 } }),

  k('pozo', 'Pozo', 'water', 1, 'essential', 40, 6, 1, 4, 2, 'Una bomba de mano y un tanquecito.', { gives: { water: 24 }, site: { near: 'river', mult: 1.5, hint: 'Junto al río: +50 %' } }),
  k('acueducto', 'Acueducto', 'water', 2, 'essential', 135, 28, 2, 8, 6, 'Tanque elevado y tubería para medio barrio.', { gives: { water: 72 }, uses: { energy: 4 }, site: { near: 'river', mult: 1.35, hint: 'Junto al río: +35 %' } }),
  k('bombeo', 'Estación de bombeo', 'water', 3, 'essential', 330, 65, 2, 16, 16, 'Chupa el río. Lejos del agua rinde la mitad.', { gives: { water: 190 }, uses: { energy: 15 }, site: { near: 'river', mult: 1, else: 0.5, hint: 'Lejos del río: la mitad' } }),
  k('desaladora', 'Desaladora', 'water', 4, 'essential', 780, 140, 3, 30, 42, 'Agua en cualquier lote, pagada en energía.', { gives: { water: 430 }, uses: { energy: 52 } }),

  k('molino', 'Molino', 'energy', 1, 'essential', 50, 8, 1, 3, 2, 'Aspas y un generador. Quiere espacio abierto alrededor.', { gives: { energy: 11 }, site: { mult: 1.5, hint: 'Con 6 o más lotes vacíos al lado: +50 %' } }),
  k('vapor', 'Central de vapor', 'energy', 2, 'essential', 165, 32, 2, 16, 10, 'Carbón, caldera y chimenea. Ensucia tres lotes a la redonda.', { gives: { energy: 48 }, uses: { material: 3, water: 5 }, smoke: 2 }),
  k('central', 'Gran central', 'energy', 3, 'essential', 420, 82, 3, 34, 28, 'Tres chimeneas. Todo depende de ella: ese es el problema.', { gives: { energy: 140 }, uses: { material: 8, water: 14 }, smoke: 3 }),
  k('reactor', 'Reactor', 'energy', 4, 'essential', 1000, 190, 4, 60, 95, 'Mucha luz y nada de humo. Descuidado, asusta.', { gives: { energy: 360 }, uses: { water: 40, goods: 4 } }),
  k('bateria', 'Banco de baterías', 'energy', 3, 'essential', 260, 55, 2, 4, 8, 'Guarda lo que sobra para cuando falte.', { store: 90 }),

  k('cantera', 'Cantera', 'material', 1, 'industry', 45, 0, 1, 12, 2, 'Pico, pala y polvo.', { gives: { material: 8 }, smoke: 0.6, site: { terrain: 'ore', mult: 1.7, hint: 'Sobre la veta: +70 %' } }),
  k('ladrillera', 'Ladrillera', 'material', 2, 'industry', 145, 18, 2, 28, 7, 'Hornos prendidos noche y día.', { gives: { material: 23 }, uses: { energy: 8, water: 3 }, smoke: 1.6, site: { terrain: 'ore', mult: 1.45, hint: 'Sobre la veta: +45 %' } }),
  k('cementera', 'Cementera', 'material', 3, 'industry', 370, 55, 2, 50, 20, 'De aquí sale todo el concreto de la ciudad.', { gives: { material: 58 }, uses: { energy: 25, water: 8 }, smoke: 2.6, site: { terrain: 'ore', mult: 1.3, hint: 'Sobre la veta: +30 %' } }),
  k('recicladora', 'Recicladora', 'material', 4, 'industry', 800, 110, 3, 70, 48, 'La ciudad se come a sí misma. No necesita veta.', { gives: { material: 128 }, uses: { energy: 52 }, smoke: 0.6 }),

  k('taller', 'Taller', 'goods', 1, 'industry', 55, 6, 1, 14, 3, 'Carpintería, costura y arreglos.', { gives: { goods: 5 }, uses: { material: 3, energy: 1 } }),
  k('fabrica', 'Fábrica', 'goods', 2, 'industry', 185, 32, 2, 46, 10, 'Techo de sierra y sirena a las seis.', { gives: { goods: 18 }, uses: { material: 9, energy: 11 }, smoke: 1.4 }),
  k('racimo', 'Racimo', 'goods', 3, 'industry', 430, 80, 3, 88, 28, 'Cápsulas de producción enchufadas a un núcleo.', { gives: { goods: 44 }, uses: { material: 18, energy: 28 }, smoke: 1 }),
  k('automata', 'Autómata', 'goods', 4, 'industry', 960, 160, 3, 70, 70, 'Casi sin gente. Produce mucho y emplea poco.', { gives: { goods: 105 }, uses: { material: 36, energy: 76 }, smoke: 0.6 }),

  k('tienda', 'Tiendas', 'money', 1, 'commerce', 50, 5, 1, 12, 2, 'Venden a quien vive al lado: rodéalas de casas.', { money: 15, uses: { goods: 1 }, site: { mult: 1.4, hint: 'Con 3 viviendas al lado: +40 %' } }),
  k('banco', 'Banco', 'money', 2, 'commerce', 185, 32, 2, 26, 8, 'Presta, guarda y opina. Sube lo que te prestan.', { money: 44, uses: { energy: 4 } }),
  k('oficinas', 'Torre modular', 'money', 3, 'commerce', 450, 85, 3, 88, 26, 'Oficinas apiladas. Juntas rinden más: +12 % por vecina, hasta tres.', { money: 118, uses: { energy: 15, water: 1 } }),
  k('bolsa', 'La Bolsa', 'money', 4, 'commerce', 1200, 210, 4, 120, 70, 'Donde se decide cuánto vale la región.', { money: 330, influence: 1, uses: { energy: 36 }, unique: true }),

  k('mercado', 'Mercado', 'trade', 1, 'commerce', 55, 6, 1, 10, 3, 'Toldos y básculas. Por aquí entra y sale todo.', { quota: 26, money: 4 }),
  k('estacion', 'Estación de carga', 'trade', 2, 'commerce', 175, 36, 2, 24, 10, 'Rieles y bodegas hacia las otras ciudades.', { quota: 75, money: 8, uses: { energy: 4 } }),
  k('portal', 'Portal', 'trade', 3, 'commerce', 430, 85, 3, 44, 28, 'Dos patas y una aduana colgada. En el borde del mapa rinde más.', { quota: 190, money: 16, uses: { energy: 13 }, site: { mult: 1.4, hint: 'En el borde del mapa: +40 %' } }),
  k('franca', 'Zona franca', 'trade', 4, 'commerce', 920, 170, 3, 70, 64, 'Medio mundo pasa por aquí sin quitarse el abrigo.', { quota: 440, money: 45, influence: 1, uses: { energy: 32 } }),

  k('plaza', 'Plaza', 'services', 1, 'services', 60, 8, 1, 4, 4, 'Un parque, una fuente y un consultorio.', { serves: 130 }),
  k('escuela', 'Escuela', 'services', 2, 'services', 175, 32, 2, 18, 14, 'Forma técnicos. Sin técnicos no hay concreto.', { serves: 340, uses: { energy: 3 } }),
  k('hospital', 'Zigurat', 'services', 3, 'services', 410, 78, 3, 45, 34, 'Hospital y registro civil en terrazas.', { serves: 900, uses: { energy: 9, water: 4 } }),
  k('ministerio', 'Invertida', 'services', 4, 'services', 900, 155, 3, 90, 82, 'Base angosta, cabeza enorme. Es un ministerio.', { serves: 2100, influence: 2, uses: { energy: 18 } }),

  k('parque', 'Arboleda', 'power', 1, 'services', 40, 0, 1, 1, 2, 'Se traga el humo de los lotes vecinos y calma a los barrios.', { smoke: -1.6 }),
  k('radio', 'Emisora', 'power', 2, 'services', 160, 28, 2, 10, 9, 'Influencia, y una voz para hablarle a la ciudad de al lado.', { influence: 2, uses: { energy: 4 } }),
  k('cuartel', 'Cuartel', 'power', 2, 'services', 170, 32, 2, 20, 12, 'Menos robos y menos sabotajes. Demasiados asustan.', { security: 1, uses: { energy: 3 } }),
  k('agencia', 'Agencia', 'power', 3, 'services', 420, 75, 3, 30, 30, 'Oficialmente, aquí no trabaja nadie. Espía y sabotea.', { influence: 3, security: 0.5, uses: { energy: 8 } }),
  k('vela', 'La Gran Vela', 'power', 4, 'services', 2600, 520, 8, 60, 120, 'La torre más alta de la región. Prendida doce meses seguidos, ganas.', { influence: 4, uses: { energy: 90 }, unique: true }),
];

const BY_ID = new Map(KINDS.map((x) => [x.id, x]));
export function kind(id: string): Kind {
  const x = BY_ID.get(id);
  if (!x) throw new Error(`Edificio desconocido: ${id}`);
  return x;
}
/** El mismo edificio, una etapa más arriba. La batería, la arboleda y lo de poder no se reforman. */
export function nextTier(id: string): Kind | null {
  const x = kind(id);
  if (x.family === 'power' || x.id === 'bateria') return null;
  return KINDS.find((y) => y.family === x.family && y.era === x.era + 1 && y.id !== 'bateria') ?? null;
}

export interface EraInfo { era: Era; name: string; says: string; people: number; money: number; mat: number; variety: number; months: number }
/** Qué hace falta para llegar a cada etapa. `people` en personas de la cuenta interna (en pantalla van por diez). */
export const ERAS: readonly EraInfo[] = [
  { era: 1, name: 'Barrio', says: 'Casas, huertas y un molino.', people: 0, money: 0, mat: 0, variety: 0, months: 0 },
  { era: 2, name: 'Industria', says: 'Ladrillo, carbón y sirenas.', people: 230, money: 450, mat: 80, variety: 7, months: 2 },
  { era: 3, name: 'Concreto', says: 'Torres, deuda y secretos.', people: 700, money: 1250, mat: 210, variety: 9, months: 3 },
  { era: 4, name: 'Neón', says: 'Todo prendido. Todo depende de todo.', people: 1700, money: 3300, mat: 480, variety: 11, months: 3 },
];

export interface Doctrine { id: string; era: Era; name: string; good: string; bad: string; mods: Partial<Record<ModKey, number>> }
/** Llaves de los modificadores. Las de `x…` multiplican; las demás suman. */
export type ModKey =
  | 'xFood' | 'xWater' | 'xEnergy' | 'xMaterial' | 'xGoods' | 'xMoney' | 'xTax' | 'xQuota' | 'xUpkeep' | 'xBuild' | 'xGrowth' | 'xSmoke' | 'xEnergyUse' | 'xFoodUse' | 'xWaterUse' | 'xInfluence' | 'xWage'
  | 'barrios' | 'obreros' | 'comerciantes' | 'tecnicos' | 'security' | 'fee';

/** Al entrar a cada etapa se escoge una de tres. No se cambia nunca. */
export const DOCTRINES: readonly Doctrine[] = [
  { id: 'campo', era: 1, name: 'Tierra primero', good: 'Comida y agua +20 %', bad: 'Negocios −10 %', mods: { xFood: 1.2, xWater: 1.2, xMoney: 0.9 } },
  { id: 'puerto', era: 1, name: 'Puertas abiertas', good: 'Cupo de comercio +30 %, llega más gente', bad: 'Barrios −4: casa de paso', mods: { xQuota: 1.3, xGrowth: 1.25, barrios: -4 } },
  { id: 'oficio', era: 1, name: 'Ciudad de oficios', good: 'Material y bienes +20 %', bad: 'Comida −10 %', mods: { xMaterial: 1.2, xGoods: 1.2, xFood: 0.9 } },
  { id: 'carbon', era: 2, name: 'Carbón barato', good: 'Energía +25 %', bad: 'Humo +40 %', mods: { xEnergy: 1.25, xSmoke: 1.4 } },
  { id: 'sindicato', era: 2, name: 'Pacto obrero', good: 'Obreros +12', bad: 'Mantener todo cuesta +12 %', mods: { obreros: 12, xUpkeep: 1.12 } },
  { id: 'banca', era: 2, name: 'Banca libre', good: 'Negocios +22 %', bad: 'Obreros −7', mods: { xMoney: 1.22, obreros: -7 } },
  { id: 'plan', era: 3, name: 'Plan maestro', good: 'Obras 25 % más baratas', bad: 'Comerciantes −6', mods: { xBuild: 0.75, comerciantes: -6 } },
  { id: 'secreto', era: 3, name: 'Estado de secretos', good: 'Influencia +40 %, seguridad +1', bad: 'Técnicos −7', mods: { xInfluence: 1.4, security: 1, tecnicos: -7 } },
  { id: 'jardin', era: 3, name: 'Concreto con jardín', good: 'Humo −45 %, barrios +5', bad: 'Industria −8 %', mods: { xSmoke: 0.55, barrios: 5, xGoods: 0.92, xMaterial: 0.92 } },
  { id: 'red', era: 4, name: 'Red inteligente', good: 'Gasta 18 % menos energía', bad: 'Sube 10 % mantener todo', mods: { xEnergyUse: 0.82, xUpkeep: 1.1 } },
  { id: 'paraiso', era: 4, name: 'Paraíso fiscal', good: 'Negocios +30 %, comerciantes +8', bad: 'Obreros −9, barrios −4', mods: { xMoney: 1.3, comerciantes: 8, obreros: -9, barrios: -4 } },
  { id: 'cabildo', era: 4, name: 'Cabildo abierto', good: 'Los cuatro grupos +6', bad: 'Obras 15 % más caras', mods: { barrios: 6, obreros: 6, comerciantes: 6, tecnicos: 6, xBuild: 1.15 } },
];
export const doctrine = (id: string): Doctrine | undefined => DOCTRINES.find((d) => d.id === id);
