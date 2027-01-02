// DAKART: dibuja el terreno del mundo abierto. Una sola malla de 32 x 32 cuadros se repite de cerca a lejos,
// cada vez al doble de tamaño; la altura la lee la tarjeta de video. La luz del sol y la sombra de los cerros
// se calculan una vez al cargar: por eso ocho kilómetros de paisaje cuestan casi lo mismo que uno.

import { GRID, PACE, SIDE, type World } from '../../../../packages/games/derrape/world.ts';
import { clamp, noise, smooth } from '../../../../packages/games/derrape/util.ts';
import { sees, type GL, type Program, type V3 } from './gl.ts';
import { hex, LAYER, type Layer } from './mesh.ts';

const LEAF = 32, LEVELS = 7, HALF = SIDE / 2;
/** Metros hasta donde llega el detalle más fino. */
const NEAR = 230;
/** Hojas de cada mata de pasto. */
const BLADES = 7;

/** De qué color es cada tierra. Los textos son colores; lo demás, cómo se comporta. */
interface Soil {
  /** Capas de la piedra, de abajo arriba, y el tono al que las destiñe el sol. */
  tones: string[]; faded: string;
  dust: [string, string, string];
  /** Tierra suelta: arena o nieve. `cling`: qué tan plano debe estar para que se quede (menos = se pega más a la ladera). */
  loose: [string, string]; looseLayer: Layer; cling: number; ripple: number; spark: number;
  /** Costra: sal o hielo. `brine`: desde dónde aparece el segundo color. */
  crust: [string, string]; brines: [string, string]; rim: string; crustLayer: Layer; crustRough: [number, number]; brine: number;
  grass: [string, string, string]; trail: string; tuft: number;
  /** Las matas altas, de la más oscura a la más clara. */
  blade?: [string, string];
  /** La costra es una lámina de agua que refleja: a qué altura está. */
  mirror?: number;
  /** Tierra de volcán: conos de escoria, coladas en cuerdas y ríos de lava donde va la costra. Es cuánto brilla. */
  lava?: number;
}
const SOILS: Record<string, Soil> = {
  travesia: {
    tones: ['#b4532b', '#c96a34', '#e3b57c', '#a5452a', '#742c23', '#c25c30', '#efd3a2', '#b85a33', '#8d6a63', '#d58a4d', '#a13f28', '#e8c08a', '#6d2a24', '#c4633a'], faded: '#ba967b',
    dust: ['#ac7b5a', '#c49c7b', '#85837b'], loose: ['#d9ae80', '#eccda4'], looseLayer: 'arena', cling: 0.7, ripple: 1, spark: 1,
    crust: ['#cabfbf', '#ded9d7'], brines: ['#cd7b8a', '#dca0a0'], rim: '#f7f3f1', crustLayer: 'nieve', crustRough: [0.62, 0.16], brine: 0.5,
    grass: ['#72754f', '#9c966c', '#55684f'], trail: '#5a4c41', tuft: 1,
  },
  nevado: {
    tones: ['#666870', '#74767c', '#82817f', '#60636b', '#6c6d74', '#7b7771', '#5a5d64', '#86857f', '#69696d'], faded: '#8d8f96',
    dust: ['#6f6a62', '#8a857b', '#726f60'], loose: ['#ccd9ea', '#e8eff8'], looseLayer: 'nieve', cling: 0.56, ripple: 0.45, spark: 1.6,
    crust: ['#a9d2e2', '#cfe8f0'], brines: ['#4f97b8', '#7dbdd2'], rim: '#f2fafd', crustLayer: 'hielo', crustRough: [0.3, 0.07], brine: 0.42,
    grass: ['#6c7048', '#a09a66', '#58684a'], trail: '#5c5a58', tuft: 1,
  },
  duna: {
    tones: ['#8c6b52', '#a5805f', '#c4a37d', '#7a5b48', '#96735a', '#b8906a', '#6e5546', '#ad8a6c', '#8a6a5a'], faded: '#b89c82',
    dust: ['#9a785c', '#b99675', '#8f8272'], loose: ['#cf9f6c', '#e3bb84'], looseLayer: 'arena', cling: 0.62, ripple: 1.15, spark: 1.2,
    crust: ['#cfc3b2', '#e8e0d2'], brines: ['#b89f86', '#cdb9a0'], rim: '#f8f4ea', crustLayer: 'nieve', crustRough: [0.7, 0.45], brine: 0.5,
    grass: ['#72754f', '#9c966c', '#55684f'], trail: '#5e5044', tuft: 0.05,
  },
  // Las etapas del rally (D-158): cada una con su tierra.
  garganta: {
    tones: ['#c2562c', '#d9763f', '#eab27a', '#b0452a', '#8a2f22', '#cf6733', '#f0cf9c', '#bd5a30', '#96493a', '#e09a58', '#a83c25', '#dfa86c', '#7c2b22', '#cc6c3c'], faded: '#c99a78',
    dust: ['#b5714c', '#cf9a72', '#94705c'], loose: ['#dba070', '#f0c795'], looseLayer: 'arena', cling: 0.66, ripple: 0.9, spark: 1,
    crust: ['#cabfbf', '#ded9d7'], brines: ['#cd7b8a', '#dca0a0'], rim: '#f7f3f1', crustLayer: 'nieve', crustRough: [0.62, 0.16], brine: 0.5,
    grass: ['#7c7a4c', '#a49a64', '#5f6c48'], trail: '#6a4636', tuft: 0.6,
  },
  espejo: {
    tones: ['#6f5a50', '#8a7466', '#a89280', '#5f4c46', '#7c675a', '#94806f', '#544540', '#9c8674'], faded: '#a8988c',
    dust: ['#93806f', '#b3a08c', '#857a70'], loose: ['#d8c8ae', '#ece0cb'], looseLayer: 'arena', cling: 0.6, ripple: 0.5, spark: 1.3,
    crust: ['#e6e9ee', '#f8fafc'], brines: ['#a9c4d6', '#cfe0ea'], rim: '#ffffff', crustLayer: 'hielo', crustRough: [0.2, 0.05], brine: 0.34,
    grass: ['#7a774f', '#9c966c', '#5f6a4f'], trail: '#c9c6c2', tuft: 0.2, mirror: 6,
  },
  verde: {
    tones: ['#5a4636', '#6b5440', '#7c6650', '#4c3b2f', '#655040', '#584a3c', '#72604c'], faded: '#7c7260',
    dust: ['#5f4730', '#77593c', '#4f4634'], loose: ['#6d4c30', '#87623e'], looseLayer: 'barro', cling: 0.6, ripple: 0.1, spark: 0.4,
    crust: ['#6b5a40', '#86724e'], brines: ['#4c5a3c', '#67734a'], rim: '#a0906a', crustLayer: 'barro', crustRough: [0.4, 0.2], brine: 0.4,
    grass: ['#3f6b2a', '#6b8f38', '#2c5526'], trail: '#54402c', tuft: 1.5, blade: ['#1f3a14', '#5f8a30'],
  },
  puna: {
    tones: ['#7e5a48', '#94695a', '#a98270', '#6c4c40', '#8a7a6c', '#b0907a', '#5e443c', '#9c7462'], faded: '#a8988a',
    dust: ['#93796a', '#b09684', '#7e736a'], loose: ['#c8ac8c', '#dcc6a8'], looseLayer: 'arena', cling: 0.62, ripple: 0.8, spark: 1,
    crust: ['#b8584c', '#d48470'], brines: ['#8f2f34', '#b9483f'], rim: '#f4e6da', crustLayer: 'nieve', crustRough: [0.3, 0.08], brine: 0.62,
    grass: ['#a08f48', '#c9b25e', '#7f7a40'], trail: '#6a584c', tuft: 0.9, blade: ['#6a5a2c', '#c4a850'],
  },
  ceniza: {
    tones: ['#2e2e32', '#3a3a3e', '#484648', '#28282e', '#424042', '#524e4e', '#202024', '#54403a'], faded: '#5c5456',
    // Aquí el polvo es ceniza negra, parda y morada; las salmueras son el rojo y el naranja de los conos, y el borde, el ocre.
    dust: ['#3c393a', '#5a4f4a', '#56454c'], loose: ['#3b393c', '#514d4e'], looseLayer: 'arena', cling: 0.6, ripple: 0.5, spark: 0.7,
    crust: ['#1d1f23', '#4c5058'], brines: ['#8c4a3a', '#ad6a44'], rim: '#a48c62', crustLayer: 'roca', crustRough: [0.5, 0.95], brine: 0.5,
    grass: ['#4c5038', '#68683f', '#3c4430'], trail: '#28242a', tuft: 0.15, lava: 1,
  },
  colores: {
    tones: ['#b8433a', '#e0a04c', '#7fa08a', '#d86f4a', '#8c4a6a', '#efd08c', '#a8505c', '#c9803c', '#6f8f94', '#e6b870', '#9c3c38', '#d6c4a0', '#7a4f74', '#c65a3c'], faded: '#c8a890',
    dust: ['#c07c5c', '#d9a684', '#a07a74'], loose: ['#e0b088', '#f2d3ae'], looseLayer: 'arena', cling: 0.6, ripple: 0.6, spark: 1,
    crust: ['#e2d6d0', '#f4ece6'], brines: ['#d88a8c', '#e8b4a8'], rim: '#fffaf4', crustLayer: 'nieve', crustRough: [0.6, 0.24], brine: 0.4,
    grass: ['#7d8050', '#a8a068', '#64744e'], trail: '#7c5446', tuft: 0.4,
  },
  glaciar: {
    tones: ['#3f4a58', '#525e6c', '#667380', '#37414e', '#5a6672', '#48535f', '#74818c'], faded: '#8494a4',
    dust: ['#5f666e', '#7c858e', '#6a7078'], loose: ['#d6e4f2', '#f2f8fd'], looseLayer: 'nieve', cling: 0.62, ripple: 0.75, spark: 1.7,
    crust: ['#7fc4e0', '#b4e2f0'], brines: ['#1f6f9c', '#4aa0c4'], rim: '#eefaff', crustLayer: 'hielo', crustRough: [0.16, 0.04], brine: 0.5,
    grass: ['#5c6850', '#8a9068', '#4c5c4c'], trail: '#8fa2b4', tuft: 0.1,
  },
  otono: {
    tones: ['#5c4a3e', '#6e5a4a', '#806c58', '#4e4038', '#68584c', '#75624e'], faded: '#85786a',
    dust: ['#6a5038', '#846648', '#5c4c3a'], loose: ['#7a5838', '#946e46'], looseLayer: 'barro', cling: 0.6, ripple: 0.15, spark: 0.4,
    crust: ['#7f97a4', '#a4b8c0'], brines: ['#4c6a7a', '#6c8894'], rim: '#c4d0d2', crustLayer: 'hielo', crustRough: [0.14, 0.04], brine: 0.6,
    grass: ['#8a6438', '#ab8a4a', '#6c5a34'], trail: '#54402e', tuft: 1.35, blade: ['#5c3a1c', '#b8803a'],
  },
  fiordo: {
    tones: ['#4a4e52', '#5c6062', '#6e7070', '#40444a', '#585856', '#666a6a', '#7c7a74'], faded: '#8a8e8c',
    dust: ['#5a564c', '#746e60', '#4e5048'], loose: ['#8f8c80', '#b0ab9c'], looseLayer: 'grava', cling: 0.6, ripple: 0.3, spark: 0.8,
    crust: ['#9aa4a6', '#b8c0c0'], brines: ['#6c8088', '#8a9ca0'], rim: '#d8dede', crustLayer: 'nieve', crustRough: [0.4, 0.2], brine: 0.4,
    grass: ['#4e6e3a', '#7f9550', '#3a5a38'], trail: '#5c5648', tuft: 1.3, blade: ['#2c4420', '#8a9450'],
  },
  final: {
    tones: ['#7a6a54', '#8f7e64', '#a4937a', '#6c5d4c', '#86755e', '#988870'], faded: '#a89c86',
    dust: ['#84705a', '#9f8a70', '#74695a'], loose: ['#cbb48c', '#e2cfa8'], looseLayer: 'arena', cling: 0.6, ripple: 0.95, spark: 1.1,
    crust: ['#cfc3b2', '#e8e0d2'], brines: ['#b89f86', '#cdb9a0'], rim: '#f8f4ea', crustLayer: 'nieve', crustRough: [0.7, 0.45], brine: 0.5,
    grass: ['#8f8a48', '#c8b45e', '#6c7a46'], trail: '#6e5c48', tuft: 1.5, blade: ['#6a5a28', '#c0a050'],
  },
  // El Rally 2027 (D-210), con el color que tiene la tierra de cada lugar.
  marrojo: {
    // Granito rosado y gris del Radua, arena de coral y la sabja casi blanca.
    tones: ['#9a7468', '#b08a7a', '#85665e', '#c09c8a', '#775c58', '#a67e70', '#8f7870'], faded: '#bda89a',
    dust: ['#a88a74', '#c4a88e', '#8c7c70'], loose: ['#c4ac86', '#dac6a0'], looseLayer: 'arena', cling: 0.66, ripple: 0.9, spark: 1.1,
    crust: ['#cfc8bc', '#e2ded4'], brines: ['#b4c4b8', '#d0dcd0'], rim: '#fffcf4', crustLayer: 'nieve', crustRough: [0.5, 0.14], brine: 0.44,
    grass: ['#63663f', '#8f8a58', '#4e5838'], trail: '#6c5a4c', tuft: 0.7,
  },
  hisma: {
    tones: ['#a8482a', '#c8693a', '#7c3424', '#d98a52', '#98402a', '#b9582f', '#5f2c22', '#e0a06a', '#8c3a26'], faded: '#b88a70',
    dust: ['#a05434', '#b87048', '#84503c'], loose: ['#b4562e', '#cc7546'], looseLayer: 'arena', cling: 0.7, ripple: 1.1, spark: 1,
    crust: ['#d8c8b8', '#ece0d2'], brines: ['#c89a84', '#dcb8a0'], rim: '#f6ece0', crustLayer: 'nieve', crustRough: [0.66, 0.3], brine: 0.5,
    grass: ['#6c6c40', '#928a54', '#525f3a'], trail: '#7c4630', tuft: 0.35,
  },
  ula: {
    tones: ['#c48a54', '#dcaa70', '#ad7444', '#ecc894', '#9c643c', '#d49c62', '#b87c4a', '#f0d4a4'], faded: '#d4b48e',
    dust: ['#a47a52', '#c09a70', '#8a6c54'], loose: ['#bf8c58', '#d6ac7a'], looseLayer: 'arena', cling: 0.66, ripple: 0.85, spark: 1,
    crust: ['#d8ccbc', '#ece4d6'], brines: ['#c8b094', '#dcc8ac'], rim: '#f8f2e6', crustLayer: 'nieve', crustRough: [0.66, 0.3], brine: 0.5,
    grass: ['#566838', '#868c50', '#40542c'], trail: '#7a5a3e', tuft: 0.9, blade: ['#2f4a1c', '#8c9a44'],
  },
  jaibar: {
    // Basalto viejo, ya sin brillo, y la ceniza clara de los volcanes blancos.
    tones: ['#353237', '#454045', '#2b2a2e', '#534a4a', '#3c383c', '#605452', '#242428'], faded: '#6c6464',
    dust: ['#4c4646', '#665a56', '#544c4c'], loose: ['#8f8474', '#aca08c'], looseLayer: 'arena', cling: 0.72, ripple: 0.35, spark: 0.9,
    crust: ['#d8ccbc', '#ece4d6'], brines: ['#c8b094', '#dcc8ac'], rim: '#f8f2e6', crustLayer: 'nieve', crustRough: [0.66, 0.3], brine: 0.5,
    grass: ['#62663c', '#8c8a50', '#4c5436'], trail: '#39353a', tuft: 0.25,
  },
  nafud: {
    tones: ['#8c5a40', '#a87252', '#744632', '#bc8a64', '#94644a', '#5f3a2c'], faded: '#b4907a',
    dust: ['#a86c48', '#c48a62', '#8c6a54'], loose: ['#bf6434', '#d6844e'], looseLayer: 'arena', cling: 0.64, ripple: 1.25, spark: 1.15,
    crust: ['#d8ccbc', '#ece4d6'], brines: ['#c8b094', '#dcc8ac'], rim: '#f8f2e6', crustLayer: 'nieve', crustRough: [0.66, 0.3], brine: 0.5,
    grass: ['#566c34', '#7c8848', '#40582e'], trail: '#8a5436', tuft: 0.6, blade: ['#2f4a1c', '#8c9a44'],
  },
  tuwaiq: {
    // Caliza: crema arriba, ocre en las capas blandas.
    tones: ['#c8ac84', '#dcc49c', '#b0926a', '#ead8b4', '#a0825e', '#d2b68c', '#bc9c72', '#f0e2c4'], faded: '#d8c6a8',
    dust: ['#b09672', '#ceb48e', '#988468'], loose: ['#c4a070', '#d8ba8c'], looseLayer: 'arena', cling: 0.66, ripple: 0.9, spark: 1,
    crust: ['#dcd4c4', '#f0eadc'], brines: ['#c4b49c', '#d8ccb4'], rim: '#fbf6ea', crustLayer: 'nieve', crustRough: [0.62, 0.24], brine: 0.5,
    grass: ['#70723f', '#9a9058', '#566238'], trail: '#806a50', tuft: 0.8, blade: ['#4c5426', '#b0a04c'],
  },
  vacio: {
    tones: ['#a88460', '#c09c74', '#8c6c50', '#cfae84', '#987858'], faded: '#c4aa88',
    dust: ['#a07a52', '#ba946a', '#907a60'], loose: ['#bb7646', '#d2965e'], looseLayer: 'arena', cling: 0.62, ripple: 1.3, spark: 1.3,
    crust: ['#b0a698', '#c8c0b2'], brines: ['#9c9080', '#d0c6b4'], rim: '#fbf8f0', crustLayer: 'nieve', crustRough: [0.6, 0.18], brine: 0.42,
    grass: ['#8a8450', '#b0a468', '#6c6c44'], trail: '#94704a', tuft: 0.08,
  },
  hima: {
    tones: ['#8a5c44', '#a67456', '#6c4636', '#b88a68', '#7c5240', '#5a3c30', '#9a6a50'], faded: '#a88a74',
    dust: ['#94704f', '#b08c68', '#7c6654'], loose: ['#cfa070', '#e4bf92'], looseLayer: 'arena', cling: 0.66, ripple: 0.9, spark: 1,
    crust: ['#d8ccbc', '#ece4d6'], brines: ['#c8b094', '#dcc8ac'], rim: '#f8f2e6', crustLayer: 'nieve', crustRough: [0.66, 0.3], brine: 0.5,
    grass: ['#74784a', '#a09a60', '#586442'], trail: '#5f4a3a', tuft: 0.6,
  },
  asir: {
    tones: ['#6a5e54', '#7c7064', '#5a5048', '#8c8072', '#4e4640', '#74685c', '#968a7c'], faded: '#9a9184',
    dust: ['#6e5a44', '#8a7254', '#5c5244'], loose: ['#6c5038', '#866648'], looseLayer: 'barro', cling: 0.6, ripple: 0.12, spark: 0.4,
    crust: ['#7f97a4', '#a4b8c0'], brines: ['#4c6a7a', '#6c8894'], rim: '#c4d0d2', crustLayer: 'hielo', crustRough: [0.14, 0.04], brine: 0.6,
    grass: ['#4a5f36', '#727c46', '#38502e'], trail: '#5c4834', tuft: 1.3, blade: ['#2a441c', '#84944a'],
  },
  tihama: {
    // Lo último de la montaña, piedra negra de la costa y arena tostada.
    tones: ['#6c584c', '#84705f', '#54463e', '#9c8470', '#453a36', '#786454'], faded: '#a8947e',
    dust: ['#8c7058', '#a88a6c', '#72645a'], loose: ['#c29c6c', '#d6b68a'], looseLayer: 'arena', cling: 0.64, ripple: 1, spark: 1.1,
    crust: ['#e0d8cc', '#f4f0e8'], brines: ['#b4c4b8', '#d0dcd0'], rim: '#fffcf4', crustLayer: 'nieve', crustRough: [0.5, 0.14], brine: 0.44,
    grass: ['#5f663a', '#8e8a50', '#485a34'], trail: '#6a5644', tuft: 1, blade: ['#4a5424', '#a89c48'],
  },
};
/** Lo mismo, como lo lee la tarjeta de video: cuatro números por renglón. */
function packSoil(s: Soil): Float32Array {
  const row = (c: string, w = 0): number[] => [...hex(c), w];
  return new Float32Array([
    ...row(s.faded, s.cling), ...row(s.dust[0], s.ripple), ...row(s.dust[1], s.spark), ...row(s.dust[2], s.brine), ...row(s.loose[0], LAYER[s.looseLayer]), ...row(s.loose[1], LAYER[s.crustLayer]),
    ...row(s.crust[0], s.crustRough[0]), ...row(s.crust[1], s.crustRough[1]), ...row(s.brines[0]), ...row(s.brines[1]), ...row(s.rim), ...row(s.grass[0]), ...row(s.grass[1]), ...row(s.grass[2]), ...row(s.trail),
  ]);
}

export class WorldGround {
  private readonly soil: Soil;
  private readonly palette: Float32Array;
  private readonly blade: Float32Array;
  readonly height: WebGLTexture;
  readonly bake: WebGLTexture;
  readonly kind: WebGLTexture;
  readonly strata: WebGLTexture;
  private readonly vao: WebGLVertexArrayObject;
  private readonly none: WebGLVertexArrayObject;
  private readonly inst: WebGLBuffer;
  private readonly count: number;
  private readonly trash: (WebGLBuffer | null)[] = [];
  /** Altura mínima y máxima de cada cuadro, por nivel. */
  private readonly lo: Float32Array[] = [];
  private readonly hi: Float32Array[] = [];
  private readonly list = new Float32Array(4 * 600);
  /** Triángulos del último cuadro, para medir. */
  triangles = 0;

  constructor(private readonly gl: GL, readonly world: World, sun: V3) {
    const tex = (inner: number, format: number, type: number, data: ArrayBufferView, w: number, h: number, mip: boolean): WebGLTexture => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mip ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, h === 1 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const aniso = mip ? gl.getExtension('EXT_texture_filter_anisotropic') : null;
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    };
    this.soil = SOILS[world.land] ?? SOILS.travesia!;
    this.palette = packSoil(this.soil);
    this.blade = new Float32Array((this.soil.blade ?? ['#000000', '#000000']).flatMap((c) => [...hex(c), 1]));
    this.height = tex(gl.R32F, gl.RED, gl.FLOAT, world.height, GRID, GRID, false);
    this.bake = tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bakeLight(world, sun), GRID, GRID, true);
    this.kind = tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, world.kind, GRID, GRID, true);
    this.strata = tex(gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, strataColors(this.soil.tones), 512, 1, true);
    this.bounds();
    // La malla: 33 x 33 puntos y un faldón alrededor que tapa rendijas entre tamaños.
    const W = LEAF + 1, pts: number[] = [], index: number[] = [];
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) pts.push(x, z, 0);
    for (let z = 0; z < LEAF; z++) for (let x = 0; x < LEAF; x++) { const a = z * W + x; index.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    const rim = (x: number, z: number): number => { pts.push(x, z, 1); return pts.length / 3 - 1; };
    for (const [fx, fz, dx, dz] of [[0, 0, 1, 0], [0, LEAF, 1, 0], [0, 0, 0, 1], [LEAF, 0, 0, 1]] as const) for (let i = 0; i < LEAF; i++) {
      const ax = fx + dx * i, az = fz + dz * i, bx = ax + dx, bz = az + dz, a = az * W + ax, b = bz * W + bx, p = rim(ax, az), q = rim(bx, bz);
      index.push(a, p, b, b, p, q);
    }
    this.count = index.length;
    this.none = gl.createVertexArray();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const buf = (target: number, data: ArrayBufferView, use: number): WebGLBuffer => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, use); this.trash.push(b); return b; };
    buf(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    this.inst = buf(gl.ARRAY_BUFFER, this.list, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(4, 1);
    buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }
  free(): void {
    const { gl } = this;
    for (const t of [this.height, this.bake, this.kind, this.strata]) gl.deleteTexture(t);
    for (const b of this.trash) gl.deleteBuffer(b);
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.none);
  }

  private bounds(): void {
    const h = this.world.height;
    let n = GRID / LEAF, lo = new Float32Array(n * n), hi = new Float32Array(n * n);
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      let a = 1e9, b = -1e9;
      for (let j = 0; j <= LEAF; j += 2) for (let i = 0; i <= LEAF; i += 2) { const v = h[Math.min(GRID - 1, z * LEAF + j) * GRID + Math.min(GRID - 1, x * LEAF + i)]!; if (v < a) a = v; if (v > b) b = v; }
      lo[z * n + x] = a - 4; hi[z * n + x] = b + 4;
    }
    this.lo.push(lo); this.hi.push(hi);
    while (n > 1) {
      const m = n >> 1, l2 = new Float32Array(m * m), h2 = new Float32Array(m * m);
      for (let z = 0; z < m; z++) for (let x = 0; x < m; x++) {
        const c = [z * 2 * n + x * 2, z * 2 * n + x * 2 + 1, (z * 2 + 1) * n + x * 2, (z * 2 + 1) * n + x * 2 + 1];
        l2[z * m + x] = Math.min(...c.map((i) => lo[i]!)); h2[z * m + x] = Math.max(...c.map((i) => hi[i]!));
      }
      lo = l2; hi = h2; n = m;
      this.lo.push(lo); this.hi.push(hi);
    }
  }

  /** Altura de la lámina de agua del salar, o null si aquí no hay. */
  get film(): number | null { return this.soil.mirror ?? null; }
  /** Matas de pasto alrededor de la cámara: nacen en la tarjeta de video, según la tierra que pisan. */
  tufts(p: Program, side: number): void {
    const { gl } = this;
    this.shade(p);
    p.tex('uH', 6, gl.TEXTURE_2D, this.height).tex('uKind', 8, gl.TEXTURE_2D, this.kind).i('uSide', side).f('uTuft', this.soil.tuft, ['nevado', 'glaciar'].includes(this.world.land) ? 0.25 : 1).v4('uBlade[0]', this.blade);
    gl.bindVertexArray(this.none);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, BLADES * 9, side * side);
  }
  /** Los demás programas leen de aquí la sombra de los cerros. */
  shade(p: Program): void {
    p.f('uWorld', -HALF, -HALF, 1 / SIDE, PACE).tex('uBake', 7, this.gl.TEXTURE_2D, this.bake);
  }

  /** Dibuja lo que se ve. `detail` agranda o achica la zona de detalle fino. */
  draw(p: Program, planes: Float32Array, eye: V3, far: number, detail: number): void {
    const { gl } = this, near = NEAR * detail, found: [number, number, number, number, number][] = [];
    const visit = (level: number, x: number, z: number): void => {
      const size = LEAF * PACE * 2 ** level, n = (GRID / LEAF) >> level, wx = x * size - HALF, wz = z * size - HALF, a = this.lo[level]![z * n + x]!, b = this.hi[level]![z * n + x]!;
      const dx = Math.max(wx - eye[0], 0, eye[0] - wx - size), dz = Math.max(wz - eye[2], 0, eye[2] - wz - size), dy = Math.max(a - eye[1], 0, eye[1] - b), d = Math.hypot(dx, dy, dz);
      if (d > far || !sees(planes, wx + size / 2, (a + b) / 2, wz + size / 2, Math.hypot(size * 0.7072, (b - a) / 2))) return;
      if (level > 0 && d < near * 2 ** (level - 1)) { for (let q = 0; q < 4; q++) visit(level - 1, x * 2 + (q & 1), z * 2 + (q >> 1)); return; }
      found.push([d, x * LEAF * 2 ** level, z * LEAF * 2 ** level, 2 ** level, near * 2 ** level]);
    };
    const top = LEVELS - 1, n = (GRID / LEAF) >> top;
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) visit(top, x, z);
    // De cerca a lejos: lo que queda tapado no se pinta.
    found.sort((a, b) => a[0] - b[0]);
    const many = Math.min(found.length, 600);
    for (let i = 0; i < many; i++) { const f = found[i]!; this.list[i * 4] = f[1]; this.list[i * 4 + 1] = f[2]; this.list[i * 4 + 2] = f[3]; this.list[i * 4 + 3] = f[4]; }
    this.shade(p);
    p.tex('uH', 6, gl.TEXTURE_2D, this.height).tex('uKind', 8, gl.TEXTURE_2D, this.kind).tex('uStrata', 9, gl.TEXTURE_2D, this.strata).f('uFilm', this.soil.mirror === undefined ? 0 : 1).f('uLava', this.soil.lava ?? 0).v4('uSoil[0]', this.palette);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.list, 0, many * 4);
    gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0, many);
    this.triangles = (this.count / 3) * many;
  }
}

/** Inclinación (dos números), sol que llega y qué tan hundido está cada punto. */
function bakeLight(w: World, sun: V3): Uint8Array {
  const h = w.height, N = GRID, out = new Uint8Array(N * N * 4), reach = new Float32Array(N * N);
  // Sombra de los cerros: se barre el mapa en contra del sol arrastrando la altura que tapa.
  const ax = Math.abs(sun[0]) > Math.abs(sun[2]), main = ax ? sun[0] : sun[2], side = (ax ? sun[2] : sun[0]) / Math.abs(main), drop = (sun[1] / Math.abs(main)) * PACE, dir = main > 0 ? 1 : -1;
  for (let i = 0; i < N; i++) {
    const m = dir > 0 ? N - 1 - i : i, from = m + dir;
    for (let j = 0; j < N; j++) {
      const c = ax ? j * N + m : m * N + j;
      let top = -1e9;
      if (i) {
        const q = clamp(j + side, 0, N - 1.001), a = Math.floor(q), u = q - a, ca = ax ? a * N + from : from * N + a, cb = ax ? (a + 1) * N + from : from * N + a + 1;
        top = Math.max(reach[ca]!, h[ca]!) * (1 - u) + Math.max(reach[cb]!, h[cb]!) * u - drop;
      }
      reach[c] = top;
    }
  }
  // Hondonadas: comparación con la altura media de alrededor, a dos tamaños.
  const M = N / 4, small = new Float32Array(M * M);
  for (let z = 0; z < M; z++) for (let x = 0; x < M; x++) { let s = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += h[(z * 4 + b) * N + x * 4 + a]!; small[z * M + x] = s / 16; }
  const soft = (r: number): Float32Array => {
    let src = small;
    for (const [sx, sz] of [[1, M], [M, 1]] as const) {
      const o = new Float32Array(M * M);
      for (let k = 0; k < M; k++) { let sum = 0; for (let d = -r; d <= r; d++) sum += src[clamp(d, 0, M - 1) * sx + k * sz]!; for (let i = 0; i < M; i++) { o[i * sx + k * sz] = sum / (2 * r + 1); sum += src[Math.min(M - 1, i + r + 1) * sx + k * sz]! - src[Math.max(0, i - r) * sx + k * sz]!; } }
      src = o;
    }
    return src;
  };
  const s1 = soft(2), s2 = soft(9);
  let seed = 1;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const c = z * N + x, o = c * 4, y = h[c]!;
    const dx = (h[z * N + Math.min(N - 1, x + 1)]! - h[z * N + Math.max(0, x - 1)]!) / (2 * PACE), dz = (h[Math.min(N - 1, z + 1) * N + x]! - h[Math.max(0, z - 1) * N + x]!) / (2 * PACE), l = Math.sqrt(dx * dx + 1 + dz * dz);
    // Un grano de azar en el redondeo: si no, en las dunas se ven escalones de luz.
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const r1 = ((seed >>> 8) & 255) / 256, r2 = ((seed >>> 16) & 255) / 256;
    out[o] = clamp((-dx / l) * 127 + 127.5 + r1, 0, 255);
    out[o + 1] = clamp((-dz / l) * 127 + 127.5 + r2, 0, 255);
    const over = reach[c]! - y;
    out[o + 2] = 255 * smooth(5, -1.5, over);
    const m = (z >> 2) * M + (x >> 2);
    out[o + 3] = 255 * clamp(1 - Math.max(0, s1[m]! - y) * 0.045 - Math.max(0, s2[m]! - y) * 0.012, 0.25, 1);
  }
  return out;
}

/** Las capas de la piedra, de abajo arriba. En la Travesía: ocre, crema, vino, gris violeta. */
function strataColors(names: string[]): Uint8Array {
  const tones = names.map(hex), out = new Uint8Array(512 * 4);
  const edges: number[] = [0];
  for (let i = 1; i < 34; i++) edges.push(edges[i - 1]! + 7 + (noise(i * 3.7, 1.3, 9) + 1) * 9);
  const total = edges[33]!;
  for (let x = 0; x < 512; x++) {
    const q = (x / 512) * total;
    let i = 0;
    while (i < 32 && edges[i + 1]! < q) i++;
    const c = tones[(i * 5 + (i >> 2)) % tones.length]!, line = smooth(0, 1.6, q - edges[i]!) * 0.22 + 0.78;
    for (let k = 0; k < 3; k++) out[x * 4 + k] = Math.sqrt(clamp(c[k]! * line, 0, 1)) * 255;
    out[x * 4 + 3] = 255;
  }
  return out;
}

export const WORLD_VERT = `
in vec3 aPos; // cuadro (0 a 32) y faldón
in vec4 aInst; // esquina, tamaño del cuadro y hasta dónde llega este tamaño
uniform highp sampler2D uH;
uniform vec4 uWorld;
uniform mat4 uVP;
uniform vec3 uEye;
out vec3 vPos;
#ifdef SHADOW
uniform mat4 uShadowVP;
out vec3 vShadow;
#endif
#ifdef CLIP
uniform float uClip;
out float vClip;
#endif
float high(ivec2 c) { return texelFetch(uH, clamp(c, ivec2(0), ivec2(${GRID - 1})), 0).r; }
void main() {
  int k = int(aInst.z);
  ivec2 g = ivec2(aPos.xy), c = ivec2(aInst.xy) + g * k, odd = (g & 1) * k;
  float y = high(c);
  vec2 q = uWorld.xy + vec2(min(c, ivec2(${GRID - 1}))) * uWorld.w;
  // Al alejarse, los puntos impares se acomodan entre sus vecinos: así el cambio de tamaño no se nota.
  float t = clamp((distance(vec3(q.x, y, q.y), uEye) / aInst.w - 0.66) / 0.28, 0.0, 1.0);
  if (t > 0.0 && odd.x + odd.y > 0) {
    ivec2 o = odd.x > 0 && odd.y > 0 ? ivec2(k, -k) : odd;
    y = mix(y, 0.5 * (high(c + o) + high(c - o)), t);
  }
  y -= aPos.z * float(k) * 3.0;
  vPos = vec3(q.x, y, q.y);
#ifdef SHADOW
  vec4 s = uShadowVP * vec4(vPos + vec3(0.0, 0.05, 0.0), 1.0);
  vShadow = s.xyz * 0.5 + 0.5;
#endif
#ifdef CLIP
  vClip = y - uClip;
#endif
  gl_Position = uVP * vec4(vPos, 1.0);
}`;

export const TUFT_VERT = `
uniform highp sampler2D uH;
uniform sampler2D uKind, uBake, uNoise;
uniform vec4 uWorld;
uniform mat4 uVP;
uniform vec3 uEye;
uniform float uTime, uWaterY;
uniform int uSide;
uniform vec4 uBlade[2];
uniform vec2 uTuft; // en general y sobre la tierra suelta
out vec3 vPos;
out vec4 vTone; // color y cuánto falta para la punta
flat out vec2 vLit;
float rnd(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ground(vec2 xz) {
  vec2 f = (xz - uWorld.xy) / uWorld.w;
  ivec2 c = clamp(ivec2(floor(f)), ivec2(0), ivec2(${GRID - 2}));
  f -= vec2(c);
  float a = texelFetch(uH, c, 0).r, b = texelFetch(uH, c + ivec2(1, 0), 0).r, e = texelFetch(uH, c + ivec2(0, 1), 0).r, d = texelFetch(uH, c + ivec2(1), 0).r;
  return f.x + f.y < 1.0 ? a + (b - a) * f.x + (e - a) * f.y : d + (e - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y);
}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vPos = vec3(0.0); vTone = vec4(0.0); vLit = vec2(0.0);
  float gap = 1.25, reach = float(uSide) * gap * 0.5;
  vec2 cell = floor(uEye.xz / gap) + vec2(gl_InstanceID % uSide, gl_InstanceID / uSide) - float(uSide / 2);
  float r1 = rnd(cell), r2 = rnd(cell + 71.3), r3 = rnd(cell + 153.7);
  vec2 xz = (cell + vec2(r1, r2)) * gap, uv = (xz - uWorld.xy) * uWorld.z + 0.5 / ${GRID}.0;
  float far = distance(xz, uEye.xz);
  if (far > reach) return;
  vec4 k = textureLod(uKind, uv, 0.0), b = textureLod(uBake, uv, 0.0);
  vec2 n = b.rg * 2.0 - 1.0;
  float patch_ = textureLod(uNoise, xz * 0.021, 0.0).r, bare = max(k.g, k.r * 0.93);
  // Tupido en el páramo, ralo y seco en la tierra roja, casi nada en la arena, nada en la sal.
  float dense = mix(0.2, 1.0, k.b) * (1.0 - bare) + k.r * 0.035 * uTuft.y * step(k.g, 0.3);
  dense *= smoothstep(0.3, 0.55, patch_ + k.b * 0.25) * (1.0 - smoothstep(0.15, 0.4, k.a)) * smoothstep(0.62, 0.42, length(n)) * uTuft.x;
  if (r3 > dense) return;
  float y = ground(xz);
  if (y < uWaterY + 0.8) return;
  int id = gl_VertexID % 9;
  float blade = float(gl_VertexID / 9), h1 = rnd(cell + blade * 3.1), h2 = rnd(cell - blade * 5.7);
  // Tres triángulos por hoja: dos abajo y la punta.
  const vec2 PART[9] = vec2[9](vec2(-1.0, 0.0), vec2(1.0, 0.0), vec2(-1.0, 0.55), vec2(1.0, 0.0), vec2(1.0, 0.55), vec2(-1.0, 0.55), vec2(-1.0, 0.55), vec2(1.0, 0.55), vec2(0.0, 1.0));
  float sd = PART[id].x, up = PART[id].y;
  float turn = blade * 2.4 + r1 * 6.28, tall = mix(0.28, 0.62, k.b) * (0.6 + 0.8 * r2) * (0.7 + 0.6 * h1) * (1.0 - smoothstep(0.7, 1.0, far / reach));
  vec2 out_ = vec2(sin(turn), cos(turn));
  float lean = (0.3 + 0.5 * h2) * up * up + sin(uTime * 2.1 + xz.x * 0.35 + xz.y * 0.2 + blade) * 0.06 * up;
  vec3 p = vec3(xz.x, y - 0.03, xz.y) + vec3(out_.x, 0.0, out_.y) * (0.05 + lean * tall) + vec3(0.0, tall * up * (1.0 - 0.25 * up), 0.0);
  p += vec3(out_.y, 0.0, -out_.x) * sd * 0.032 * (1.0 - up * 0.6) * (1.0 + far * 0.025);
  p.x += up * up * tall * 0.25;
  vPos = p;
  vec3 dry = mix(vec3(0.42, 0.3, 0.13), vec3(0.56, 0.44, 0.22), h1), wet = mix(vec3(0.2, 0.22, 0.08), vec3(0.46, 0.4, 0.18), h1 * 0.7 + patch_ * 0.4);
  if (uBlade[1].x > 0.0) wet = mix(uBlade[0].rgb, uBlade[1].rgb, h1 * 0.6 + patch_ * 0.5);
  vTone = vec4(mix(dry, wet, k.b), up);
  vLit = vec2(b.b, b.a);
  gl_Position = uVP * vec4(p, 1.0);
}`;
export const tuftFrag = (head: string, beam: string): string => `
in vec3 vPos;
in vec4 vTone;
flat in vec2 vLit;
#ifdef SHADOW
uniform sampler2DShadow uShadow;
uniform float uShadowPx;
uniform mat4 uShadowVP;
#endif
${head}
${beam}
out vec4 frag;
void main() {
  vec3 V = normalize(uEye - vPos);
  float shade = vLit.x;
#ifdef SHADOW
  shade *= shadowAt((uShadowVP * vec4(vPos, 1.0)).xyz * 0.5 + 0.5);
#endif
  float through = pow(max(dot(-V, uSun), 0.0), 3.0);
  vec3 light = vTone.rgb * mix(0.4, 1.0, vTone.w) * (mix(uSkyMid, uSkyTop, 0.5) * 1.6 * vLit.y + uSunCol * shade * (0.45 + 0.3 * vTone.w + through * 0.9));
#ifdef HEADS
  for (int i = 0; i < HEADS; i++) if (uHead[i].w > 0.0) { vec3 L; light += vTone.rgb * mix(0.35, 0.9, vTone.w) * LAMP * beamAt(vPos, i, L) * 0.6; }
#endif
  float dist = distance(uEye, vPos), hgt = clamp(exp(-(vPos.y - uFog.y) * uFog.z), 0.15, 3.0);
  light = mix(light, uFogCol, clamp(1.0 - exp(-pow(dist * uFog.x, 1.35) * hgt), 0.0, 1.0));
#ifdef HDR
  frag = vec4(light, 1.0);
#else
  frag = vec4(toScreen(light), 1.0);
#endif
}`;

/** `head` trae lo común con los demás programas (cielo, curva de color y sombras). */
export const worldFrag = (head: string, beam: string): string => `
in vec3 vPos;
#ifdef SHADOW
in vec3 vShadow;
uniform sampler2DShadow uShadow;
uniform float uShadowPx;
#endif
#ifdef CLIP
in float vClip;
#endif
uniform sampler2D uBake, uKind, uStrata, uNoise;
uniform sampler2DArray uMats;
uniform vec4 uSoil[15];
uniform vec4 uWorld;
uniform float uWaterY, uFilm, uLava;
#ifdef MIRROR
uniform sampler2D uMirror;
uniform vec2 uPx;
#endif
#ifdef LIGHTS
uniform vec4 uLight[LIGHTS];
uniform vec4 uLightCol[LIGHTS];
#endif
${head}
${beam}
out vec4 frag;
/** Relieve de la montaña a una escala: de frente en las paredes y desde arriba en las laderas. Da el tono (x), qué tan
 *  salida está la piedra (y) y, en tilt, hacia dónde se inclina. Nunca lee más de dos caras. */
vec2 crag(vec3 p, vec3 w, float size, float px, out vec3 tilt) {
  float lod = log2(max(px * 256.0 / size, 1.0));
  vec2 s = vec2(0.0);
  tilt = vec3(0.0);
  p /= size;
  if (w.y > 0.0) { vec4 t = textureLod(uMats, vec3(p.xz, 14.0), lod); vec2 d = t.gb * 2.0 - 1.0; s += t.ra * w.y; tilt += vec3(d.x, 0.0, d.y) * w.y; }
  if (w.x > 0.0) { vec4 t = textureLod(uMats, vec3(p.zy, 13.0), lod); vec2 d = t.gb * 2.0 - 1.0; s += t.ra * w.x; tilt += vec3(0.0, d.y, d.x) * w.x; }
  if (w.z > 0.0) { vec4 t = textureLod(uMats, vec3(p.xy, 13.0), lod); vec2 d = t.gb * 2.0 - 1.0; s += t.ra * w.z; tilt += vec3(d.x, d.y, 0.0) * w.z; }
  return s;
}
void main() {
#ifdef CLIP
  if (vClip < 0.0) discard;
#endif
  float px = 0.5 * (length(dFdx(vPos)) + length(dFdy(vPos)));
  vec3 V = uEye - vPos;
  float dist = length(V);
  V /= dist;
  vec2 xz = vPos.xz, uv = (xz - uWorld.xy) * uWorld.z + 0.5 / ${GRID}.0;
  vec4 b = texture(uBake, uv), k = texture(uKind, uv);
  vec3 N = vec3(b.r * 2.0 - 1.0, 0.0, b.g * 2.0 - 1.0);
  N.y = sqrt(max(0.02, 1.0 - dot(N.xz, N.xz)));
  float flat_ = N.y, fine = smoothstep(150.0, 12.0, dist), near = smoothstep(420.0, 60.0, dist);
  vec4 wide = texture(uNoise, xz * 0.0017), mid = texture(uNoise, xz * 0.021);

  // La montaña: grande para verse de lejos, y la misma piedra más chica al acercarse.
  float hill = smoothstep(0.985, 0.9, flat_), crags = uLava > 0.0 ? 0.0 : hill * smoothstep(5200.0, 2600.0, dist);
  vec2 big = vec2(0.5), small = vec2(0.5);
  vec3 tilt = vec3(0.0), tilt2 = vec3(0.0);
  if (crags > 0.02) {
    vec3 w = abs(N);
    w = max(w * w * vec3(1.0, 0.75, 1.0) - 0.16, 0.0);
    // En una esquina a 45 grados se quedan las dos caras que más pesan.
    if (w.y > 0.0 && w.x > 0.0 && w.z > 0.0) { if (w.x < w.z) w.x = 0.0; else w.z = 0.0; }
    w /= w.x + w.y + w.z;
    big = crag(vPos, w, 118.0, px, tilt);
    if (px < 0.55) { small = mix(crag(vPos + 7.3, w, 21.0, px, tilt2), vec2(0.5), smoothstep(0.25, 0.55, px)); tilt2 *= 1.0 - smoothstep(0.25, 0.55, px); }
  }

  // Tierra roja: franjas por altura, torcidas como las de verdad. En lo plano las tapa el polvo que baja.
  float y = vPos.y + (wide.r - 0.5) * 34.0 + (mid.g - 0.5) * 3.0 * near;
  vec3 rock = texture(uStrata, vec2(y / 230.0, 0.5)).rgb;
  rock *= rock;
  // El sol y el agua destiñen la piedra a manchones: sin esto parece pintada.
  rock = mix(rock, uSoil[0].rgb, 0.12 + 0.4 * wide.g * mid.r);
  float cliff = smoothstep(0.93, 0.74, flat_ + (mid.r - 0.5) * 0.16 - tilt.y * 0.12);
  // Arriba, en el páramo, la piedra es gris y húmeda.
  rock = mix(rock, vec3(dot(rock, vec3(0.3, 0.5, 0.2))) * vec3(0.62, 0.62, 0.66), smoothstep(0.1, 0.7, k.b) * 0.9);
  vec3 dust = mix(mix(uSoil[1].rgb, uSoil[2].rgb, wide.g), uSoil[3].rgb, k.b);
  vec3 col = mix(mix(rock, dust, 0.62), rock, cliff);
  float rough = 0.9, ripple = 0.0, soft = 0.0, film = 0.0;

  // Arena, sal y páramo encima. La piedra empinada siempre asoma.
  // La arena y la nieve se quedan en las cornisas y en lo hundido; lo que sale queda pelado.
  float open = smoothstep(uSoil[0].w, uSoil[0].w + 0.16, flat_ + (mid.g - 0.5) * 0.08 + crags * (tilt.y * 0.35 + tilt2.y * 0.12 + (0.5 - big.y) * 0.3));
  float sand = smoothstep(0.35, 0.65, k.r + (mid.r - 0.5) * 0.3) * mix(0.35 * smoothstep(0.6, 0.7, uSoil[0].w), 1.0, open);
  vec3 dune = mix(uSoil[4].rgb, uSoil[5].rgb, clamp(wide.r * 0.7 + smoothstep(8.0, 60.0, vPos.y) * 0.4, 0.0, 1.0));
  col = mix(col, dune, sand);
  ripple = sand * uSoil[1].w;
  float salt = smoothstep(0.35, 0.65, k.g + (mid.b - 0.4) * 0.2);
  float field = 0.0;
  vec3 fire = vec3(0.0);
  if (uLava > 0.0) {
    salt = 0.0;
    // Conos de escoria: ceniza lisa, con el óxido en manchones que la pendiente estira hacia abajo.
    // Para eso cada punto pregunta de qué color es la tierra que tiene ladera arriba.
    float steep = smoothstep(0.012, 0.075, 1.0 - flat_);
    if (steep > 0.0) {
      vec2 q = xz, d = N.xz / max(length(N.xz), 0.001);
      float run = 0.0, lod = log2(max(px * 5.4, 1.0));
      for (int i = 0; i < 4; i++) {
        // Dos tamaños girados entre sí: con uno solo, de lejos se ve la misma mancha repetida en cuadros.
        run += (i & 1) == 0 ? textureLod(uNoise, q * 0.021, lod).r : textureLod(uNoise, vec2(q.x * 0.8 - q.y * 0.6, q.x * 0.6 + q.y * 0.8) * 0.0067, max(lod - 1.65, 0.0)).r;
        q -= d * (13.0 + float(i) * 9.0);
        d = normalize(textureLod(uBake, (q - uWorld.xy) * uWorld.z, 1.0).rg * 2.0 - 1.0 + 0.0001);
      }
      run = (run * 0.25 - 0.5) * 0.9;
      vec4 far = textureLod(uNoise, q * 0.0011 + 0.37, 0.0), hue = textureLod(uNoise, xz * 0.00031, 0.0);
      float warm = smoothstep(0.36, 0.6, hue.r), top = smoothstep(60.0, 190.0, vPos.y);
      vec3 cin = mix(uSoil[1].rgb, uSoil[2].rgb, smoothstep(0.4, 0.62, far.g + run));
      cin = mix(cin, uSoil[3].rgb, smoothstep(0.42, 0.56, far.r + run * 0.8) * 0.8);
      cin = mix(cin, uSoil[8].rgb, smoothstep(0.47, 0.64, far.r + run + top * 0.06) * (0.25 + 0.75 * warm));
      cin = mix(cin, uSoil[9].rgb, smoothstep(0.49, 0.7, far.g + run * 0.9 + top * 0.07) * (0.15 + 0.85 * warm));
      cin = mix(cin, uSoil[10].rgb, smoothstep(0.56, 0.72, 1.0 - far.r + run * 0.8) * 0.7 * warm);
      col = mix(col, cin * (0.8 + 0.4 * mid.r), steep);
    }
    ripple *= 1.0 - steep;
    // La colada: lenguas de corteza, y a manchones el escombro que cargan encima.
    field = smoothstep(0.38, 0.6, 1.0 - k.r + (mid.r - 0.5) * 0.7);
    if (field > 0.0) {
      vec2 bend = (mid.rg - 0.5) * 0.35;
      float heap = smoothstep(0.47, 0.6, wide.g + (mid.g - 0.5) * 0.35) * (1.0 - smoothstep(0.02, 0.3, k.g)), lod = log2(max(px * 256.0, 0.01));
      // Solo se lee lo que se va a ver: corteza, escombro, o los dos en la franja donde se juntan.
      vec4 toe = vec4(0.5), clink = vec4(0.5), skin = vec4(0.5);
      if (heap < 0.98) toe = textureLod(uMats, vec3(xz * 0.037 + bend, 16.0), max(lod - 5.3, 0.0));
      if (heap > 0.02) clink = textureLod(uMats, vec3(xz.yx * 0.07 + bend * 0.6, 17.0), max(lod - 4.4, 0.0));
      if (heap < 0.98 && near > 0.0) skin = textureLod(uMats, vec3(xz.yx * vec2(0.19, -0.19) + 0.4, 16.0), max(lod - 2.9, 0.0));
      vec3 bark = mix(uSoil[6].rgb, uSoil[7].rgb, smoothstep(0.25, 0.75, toe.r)) * mix(1.0, skin.r * 2.0, 0.6 * near), pile = mix(uSoil[6].rgb, uSoil[2].rgb * 1.15, smoothstep(0.2, 0.75, clink.r));
      pile = mix(pile, uSoil[13].rgb, 0.35 * smoothstep(0.55, 0.7, mid.b) * smoothstep(0.45, 0.6, clink.r));
      col = mix(col, mix(bark, pile, heap), field);
      rough = mix(rough, mix(uSoil[6].w, uSoil[7].w, heap), field);
      vec2 lean = mix((toe.gb * 2.0 - 1.0) * 1.15 + (skin.gb * 2.0 - 1.0) * 0.55 * fine, (clink.gb * 2.0 - 1.0) * 1.3, heap);
      N = normalize(N + vec3(lean.x, 0.0, lean.y) * field * smoothstep(1500.0, 200.0, dist));
      // El fuego: vivo en el río, y en las juntas de la corteza solo cerca de él.
      float edge = k.g + (mid.g - 0.5) * 0.5 - (toe.a - 0.5) * 0.45, melt = smoothstep(0.5, 0.6, edge) * field;
      float gap = smoothstep(0.34, 0.12, toe.a) * (0.4 + 0.6 * smoothstep(0.5, 0.2, skin.a)), close = smoothstep(0.03, 0.42, k.g + (mid.b - 0.5) * 0.12);
      float heat = gap * close * (1.0 - heap) * 0.6 * field;
      if (melt > 0.0) {
        // Corre ladera abajo con la costra partida encima: dos copias que se turnan, para que nunca se estire.
        vec2 d = b.rg * 2.0 - 1.0; d /= max(length(d), 0.05);
        float t0 = fract(uTime * 0.07), t1 = fract(t0 + 0.5), turn = abs(t0 * 2.0 - 1.0), l1 = max(lod - 3.3, 0.0);
        vec4 a0 = textureLod(uNoise, xz * 0.1 - d * t0 * 0.5, l1), a1 = textureLod(uNoise, xz * 0.1 + 0.37 - d * t1 * 0.5, l1);
        // Placas negras: enteras hacia la orilla y sueltas en el centro, con hilos de fuego entre una y otra.
        float body = mix(a0.r, a1.r, turn) * 0.5 + mid.r * 0.2 + mix(0.5, 1.0 - skin.a, near) * 0.3, seam = smoothstep(0.46, 0.24, skin.a) * smoothstep(0.4, 0.62, mix(a0.g, a1.g, turn) + (edge - 0.8) * 0.2);
        float open = smoothstep(0.51, 0.6, body + (edge - 0.85) * 0.16 + (1.0 - near) * 0.045);
        heat = max(heat, melt * max(open * (0.42 + 0.58 * smoothstep(0.53, 0.7, body)) * (0.55 + 0.45 * smoothstep(0.75, 0.35, skin.a)), seam * 0.55));
        col *= 1.0 - 0.45 * melt;
      }
      heat *= 0.88 + 0.12 * sin(uTime * 0.8 + wide.r * 40.0);
      // De rojo oscuro a amarillo, como brilla de verdad algo que se enfría.
      fire = uLava * (vec3(1.25, 0.085, 0.01) * smoothstep(0.02, 0.4, heat) + vec3(1.35, 0.42, 0.03) * smoothstep(0.35, 0.8, heat) + vec3(1.1, 0.85, 0.16) * smoothstep(0.78, 1.0, heat));
      // Y tiñe la corteza de al lado.
      fire += uLava * col * vec3(1.5, 0.2, 0.02) * field * smoothstep(0.08, 0.7, k.g);
    }
  }
  if (salt > 0.01) {
    // Costra en polígonos con el borde levantado, y charcos rosados de salmuera.
    float c1 = texture(uNoise, xz * 0.0105).b, c2 = texture(uNoise, xz * 0.041 + 0.3).b;
    float crust = (1.0 - smoothstep(0.0, 0.09, c1)) * near + (1.0 - smoothstep(0.0, 0.07, c2)) * 0.6 * fine;
    float brine = smoothstep(uSoil[3].w, uSoil[3].w + 0.14, wide.g + (mid.r - 0.5) * 0.1);
    vec3 white = mix(uSoil[6].rgb, uSoil[7].rgb, mid.r), pink = mix(uSoil[8].rgb, uSoil[9].rgb, mid.g);
    col = mix(col, mix(mix(white, pink, brine * 0.85), uSoil[10].rgb, clamp(crust, 0.0, 1.0) * 0.8), salt);
    rough = mix(rough, mix(uSoil[6].w, uSoil[7].w, brine * (1.0 - clamp(crust, 0.0, 1.0))), salt);
    ripple *= 1.0 - salt;
    // Un dedo de agua quieta: la costra se oscurece y encima queda el cielo.
    film = uFilm * salt * smoothstep(0.2, 0.36, wide.g + (mid.r - 0.5) * 0.14) * (1.0 - 0.45 * clamp(crust, 0.0, 1.0));
  }
  float moor = smoothstep(0.35, 0.65, k.b + (mid.r - 0.5) * 0.35) * smoothstep(0.62, 0.8, flat_ + (mid.g - 0.5) * 0.2);
  vec3 grass = mix(uSoil[11].rgb, uSoil[12].rgb, wide.b * 0.5 + mid.r * 0.7 - 0.1);
  grass = mix(grass, uSoil[13].rgb, smoothstep(0.45, 0.7, wide.g));
  col = mix(col, grass, moor);
  soft = moor * 0.5;

  // La huella vieja: tierra apretada, más clara y con dos surcos.
  float trail = smoothstep(0.25, 0.6, k.a + (mid.g - 0.5) * 0.25);
  trail *= 0.45 + 0.55 * smoothstep(0.3, 0.55, wide.b * 0.5 + mid.r * 0.5);
  col = mix(col, col * 0.7 + uSoil[14].rgb, trail * 0.8);

  // Orilla mojada.
  float wet = smoothstep(1.4, 0.2, vPos.y - uWaterY);
  col *= 1.0 - 0.45 * wet; rough = mix(rough, 0.3, wet);

  // Sobre la nieve, la arena y el pasto la piedra de abajo apenas se adivina.
  float bare = crags * (1.0 - 0.86 * sand) * (1.0 - 0.6 * moor) * (1.0 - salt) * (1.0 - 0.6 * trail);
  col *= mix(1.0, big.x * 2.0, 0.85 * bare) * mix(1.0, small.x * 2.0, 0.9 * bare);
  N = normalize(N + (tilt * 1.05 + tilt2 * 0.95) * bare);

  // Detalle de cerca: arena con ondas, piedra o mata, según lo que domine.
  if (near > 0.0 && field < 0.5 && (bare < 0.5 || fine > 0.0)) {
    int layer = moor > 0.5 && trail < 0.4 ? 7 : salt > 0.5 ? int(uSoil[5].w) : sand > 0.5 ? int(uSoil[4].w) : 2;
    vec4 t = texture(uMats, vec3(xz * 0.24, float(layer)));
    // En la pared empinada ya se ve la piedra, y desde arriba esta textura se estiraría.
    float lies = smoothstep(0.6, 0.8, flat_);
    // Piedrita suelta encima de la tierra y de la huella, a su tamaño real y a manchones.
    float loose = (layer == 2 ? 0.75 : 0.25) * smoothstep(0.35, 0.6, mid.g + trail * 0.35) * fine * (1.0 - salt);
    if (loose > 0.02) t = mix(t, texture(uMats, vec3(xz * 1.15, 1.0)), loose);
    col *= mix(1.0, t.r * 2.0, (0.75 * fine + 0.2 * near) * lies);
    N.xz += (t.gb * 2.0 - 1.0) * fine * lies * 0.9;
    // Ondas grandes del viento, que se ven de más lejos que la textura.
    if (ripple > 0.1) { float w = dot(xz, vec2(0.42, 0.9)) * 1.9 + mid.g * 14.0; N.xz += vec2(0.42, 0.9) * cos(w) * 0.13 * ripple * near * smoothstep(220.0, 30.0, dist); }
    N = normalize(N);
  }

  float shade = b.b, ao = b.a * mix(1.0, clamp(0.45 + 0.75 * big.y + 0.35 * small.y, 0.4, 1.15), bare);
#ifdef SHADOW
  shade *= shadowAt(vShadow);
#endif
  float s = dot(N, uSun), lit = mix(max(s, 0.0), clamp((s + 0.35) / 1.35, 0.0, 1.0), soft + ripple * 0.25) * shade;
  // Luz del cielo desde arriba, y la que rebota en la tierra caliente desde abajo.
  vec3 sky = mix(uSkyLow, mix(uSkyMid, uSkyTop, 0.65) * (1.35 + 0.5 * k.b), N.y * 0.5 + 0.5);
  vec3 light = col * (sky * ao + uSunCol * lit + uSunCol * dust * 0.3 * (1.15 - N.y * 0.6) * ao);
  float nv = max(dot(N, V), 0.02), fres = pow(1.0 - nv, 5.0), gloss = (1.0 - rough) * (1.0 - rough);
  vec3 H = normalize(uSun + V);
  float nh = max(dot(N, H), 0.0);
  light += uSunCol * (0.04 + 0.5 * fres * gloss) * pow(nh, mix(240.0, 9.0, rough)) * mix(2.6, 0.35, rough) * shade * max(s, 0.0);
  if (film > 0.0) {
    vec3 up = normalize(vec3(N.x, N.y * 9.0, N.z));
    float sure = film * mix(0.42, 0.94, pow(1.0 - max(dot(up, V), 0.0), 2.0));
#ifdef MIRROR
    vec3 deep = texture(uMirror, gl_FragCoord.xy * uPx + up.xz * vec2(0.05, 0.03)).rgb;
#else
    vec3 deep = skyAt(reflect(-V, up));
#endif
    light = mix(light, deep * vec3(0.9, 0.95, 1.0), sure);
  } else light += skyAt(reflect(-V, N)) * (0.03 + 0.8 * fres) * gloss * ao;
  light += fire;
  // Granos que brillan cuando el sol les pega de frente.
  light += uSunCol * ripple * uSoil[2].w * fine * smoothstep(0.94, 1.0, texture(uNoise, xz * 1.7 + V.xz * 0.4).a) * pow(nh, 12.0) * shade * 1.6;
#ifdef LIGHTS
  for (int i = 0; i < LIGHTS; i++) {
    vec3 L = uLight[i].xyz - vPos;
    float q = length(L), r = uLight[i].w;
    if (q > r) continue;
    light += uLightCol[i].rgb * col * pow(1.0 - q / r, 2.0) * 14.0 / (6.0 + q * q) * max(dot(N, L / q), 0.0);
  }
#endif
#ifdef HEADS
  for (int i = 0; i < HEADS; i++) {
    if (uHead[i].w <= 0.0) continue;
    vec3 L;
    float f = beamAt(vPos, i, L);
    if (f > 0.002) light += LAMP * f * (col * pow(max(dot(N, L), 0.0), 0.6) + (0.04 + 0.4 * film) * pow(max(dot(N, normalize(L + V)), 0.0), mix(160.0, 14.0, rough)) * (1.3 - rough));
  }
#endif
  float hgt = clamp(exp(-(vPos.y - uFog.y) * uFog.z), 0.15, 3.0), f = 1.0 - exp(-pow(dist * uFog.x, 1.35) * hgt);
  light = mix(light, uFogCol + uSunCol * uFog.w * pow(max(dot(-V, uSun), 0.0), 5.0), clamp(f, 0.0, 1.0));
#ifdef HDR
  frag = vec4(min(light, 60.0), clamp(110.0 / max(distance(vPos, uEye), 1.0), 0.0, 1.0));
#else
  frag = vec4(toScreen(light), 1.0);
#endif
}`;
