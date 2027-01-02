// APAGÓN: el motor de dibujo. La ciudad son lotes de 34 metros; cada edificio es un paquete de cubos que se arma aparte y se
// rehace solo cuando cambia. Con la cámara quieta la imagen se va afinando sola (sombras de cielo, desenfoque de lente); al
// moverla se dibuja a menos tamaño y se junta con los cuadros de antes. Baja sola la calidad si el equipo no da.
import { SIDE, LOTS, around, at, bridged, edgeOf, frontsOf, inward, isOpen, kind, roadsOf, type Roads, winter, xOf, yOf, type Building, type City, type Front, type World } from './rules.ts';
import { cross, frustum, invert, lookAt, mul, norm, ortho, sees, type GL, type Mat, type V3 } from '../derrape/gl.ts';
import { drawAtlas } from './atlas.ts';
import { alive } from './alive.ts';
import { options } from './session.ts';
import { MAKES, crane, hills, skyline, wild } from './builds.ts';
import { Camera, FAR, type Shot } from './camera.ts';
import { Kit, type Built, type Cube, type Glow } from './kit.ts';
import { COAST, land, layout, town, townKey, type Spot, staged } from './region.ts';
import { sceneKey, situationsOf, type Situation } from './scenes.ts';
import * as S from './shaders.ts';
import { daylight, lookAtEra, type Look } from './skins.ts';

export const PITCH = 34;
/** El lote del centro, en cada eje. */
const MID = (SIDE - 1) / 2, GLOW = SIDE * 3;
export const lotX = (l: number): number => (xOf(l) - MID) * PITCH;
export const lotZ = (l: number): number => (yOf(l) - MID) * PITCH;
const CITY = SIDE * PITCH, SLOTS = 4, SHADOW = 1024;

/** Un programa de dibujo. Se arma sin trancar la página; hasta que esté listo no se usa. */
class Prog {
  readonly id: WebGLProgram; ready = false;
  private readonly sh: WebGLShader[]; private readonly spots = new Map<string, WebGLUniformLocation | null>();
  constructor(private readonly gl: GL, vs: string, fs: string) {
    this.id = gl.createProgram();
    this.sh = ([[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const).map(([t, src]) => { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(this.id, s); return s; });
    gl.linkProgram(this.id);
  }
  done(ext: { COMPLETION_STATUS_KHR: number } | null): boolean {
    if (this.ready) return true;
    const gl = this.gl;
    if (ext && !gl.getProgramParameter(this.id, ext.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(this.id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Dibujo: ${this.sh.map((s) => gl.getShaderInfoLog(s)).join('\n')} ${gl.getProgramInfoLog(this.id)}`);
    for (const s of this.sh) gl.deleteShader(s);
    return (this.ready = true);
  }
  u(n: string): WebGLUniformLocation | null { let l = this.spots.get(n); if (l === undefined) this.spots.set(n, (l = this.gl.getUniformLocation(this.id, n))); return l; }
  use(): this { this.gl.useProgram(this.id); return this; }
  f(n: string, ...v: number[]): this { const g = this.gl, l = this.u(n); if (l) { if (v.length === 1) g.uniform1f(l, v[0]!); else if (v.length === 2) g.uniform2f(l, v[0]!, v[1]!); else if (v.length === 3) g.uniform3f(l, v[0]!, v[1]!, v[2]!); else g.uniform4f(l, v[0]!, v[1]!, v[2]!, v[3]!); } return this; }
  m(n: string, v: Mat): this { this.gl.uniformMatrix4fv(this.u(n), false, v); return this; }
  t(n: string, i: number, t: WebGLTexture): this { const g = this.gl; g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(this.u(n), i); return this; }
}

/** Un paquete de cubos ya en la tarjeta. */
interface Pack { vao: WebGLVertexArrayObject; buf: WebGLBuffer; n: number; big: number; top: number; cubes: Cube[] }
interface Lot {
  key: string; main: Pack | null; built: Built | null; rot: number; crane: Pack | null; craneTop: number;
  /** Lo que se ve y a dónde va. */
  lit: number; litTo: number; grow: number; growTo: number; wear: number; fear: number; smoke: boolean; down: boolean; glows: Glow[];
  /** 0 sano, 1 humea, 2 arde. */
  fire: number;
  /** Hasta cuándo se le nota que lo acaban de terminar. */
  fresh: number;
  tint: [number, number, number, number]; dirty: boolean; work: boolean;
}
interface Buf { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }
interface Stage { w: number; h: number; c: WebGLTexture; d: WebGLTexture; f: WebGLFramebuffer }
interface Size { id: string; w: number; h: number; mov: Stage; fin: Stage; acc: Buf; hi: [Buf, Buf]; b: Buf[]; free(): void }

const HEX: [number, number][] = [];
for (let i = 1; HEX.length < 160; i++) { const x = ((i * 0.7548776662) % 1) * 2 - 1, y = ((i * 0.569840291) % 1) * 2 - 1; if (Math.max(Math.abs(x) * 0.866 + Math.abs(y) * 0.5, Math.abs(y)) < 0.866) HEX.push([x, y]); }

export interface Ghost { kind: string; lot: number; ok: boolean; seed: number }
export interface Stats { mode: 'mueve' | 'afina' | 'quieto'; ms: number; scaleMove: number; scaleStill: number; samples: number; cubes: number }

/** Qué tan cuidada se ve la ciudad: -1 con 20 de confianza o menos, 0 con 50 y 1 con 80 o más. */
export const careOf = (confidence: number): number => Math.max(-1, Math.min(1, (confidence - 50) / 30));

export class Engine {
  readonly gl: GL; readonly cam = new Camera();
  readonly stats: Stats = { mode: 'mueve', ms: 0, scaleMove: 0.85, scaleStill: 1, samples: 0, cubes: 0 };
  /** Era que se ve: cambia despacio, para que el paso de etapa se note. */
  era = 1; eraTo = 1; cold = 0; coldTo = 0; mood = 0.85; moodTo = 0.85; care = 0; careTo = 0; dim = 1; dimTo = 1;
  hover = -1; select = -1; ghost: Ghost | null = null; hoverBad = false;
  time = 30; traffic = 1; calm = false;
  private readonly p: Record<'cube' | 'depth' | 'ground' | 'sky' | 'spark' | 'mover' | 'blur' | 'final' | 'noise' | 'taa' | 'copy' | 'frame' | 'ghost', Prog>;
  private readonly ext: { COMPLETION_STATUS_KHR: number } | null;
  private readonly box: WebGLBuffer; private readonly empty: WebGLVertexArrayObject;
  private readonly plane: WebGLVertexArrayObject; private readonly frameVao: WebGLVertexArrayObject;
  private readonly tNoise: WebGLTexture; private readonly tAtlas: WebGLTexture; private readonly tShadow: WebGLTexture; private readonly fShadow: WebGLFramebuffer;
  private readonly tG: WebGLTexture; private readonly tW: WebGLTexture; private readonly tO: WebGLTexture; private readonly tLight: WebGLTexture; private readonly tMap: WebGLTexture;
  private readonly sparkBuf: WebGLBuffer; private readonly sparkVao: WebGLVertexArrayObject; private sparks = 0;
  private readonly moverBuf: WebGLBuffer; private readonly moverVao: WebGLVertexArrayObject; private movers = 0;
  private readonly river = new Float32Array(SIDE + 4);
  private roads: Roads = { h: new Uint8Array(LOTS), v: new Uint8Array(LOTS) };
  private readonly lots: Lot[] = Array.from({ length: LOTS }, () => ({ key: '', main: null, built: null, rot: 0, crane: null, craneTop: 0, lit: 1, litTo: 1, grow: 1e4, growTo: 1e4, wear: 0, fear: 0, smoke: false, down: false, fire: 0, fresh: 0, glows: [], tint: [0, 0, 0, 0], dirty: false, work: false }));
  private far: { pack: Pack; x: number; z: number; rot: number; lit: number; id: number; key: string }[] = [];
  /** Dónde queda cada ciudad de la región, vista desde la que se mira. */
  spots: Spot[] = [];
  /** Lo que está pasando ahora en la ciudad que se mira. */
  now: Situation[] = []; private nowKey = ''; /** Los lotes donde hay una escena: se les quitan los árboles y las piedras. */ private cleared = new Set<number>();
  /** Cuánto se corrió la región para dejar en el centro la ciudad que se mira. */
  private shift: [number, number] = [0, 0];
  private frontKey = ''; private farKey = ''; private terrainKey = ''; private landKey = '';
  private city: City | null = null; private world: World | null = null;
  private size: Size | null = null;
  private look: Look = lookAtEra(1, 0);
  private LVP: Mat = new Float32Array(16); private L: V3 = [0, 1, 0]; private Lc: V3 = [1, 1, 1]; private shadowKey = '';
  private pv: Mat | null = null; private jt = 0; private n = 0; private since = 0; private restless = 0; private fresh = true; private stillAt = 0; private wasStill = false;
  private depth: WebGLTexture | null = null;
  private slow = 0; private fast = 0; private det = 1; private last = 0;
  private lampsDirty = true; private sparksDirty = true;
  private ghostPack: Pack | null = null; private ghostKey = '';
  private booted = false; private noiseDone = false;
  private light = new Float32Array(LOTS * SLOTS * 8);
  private overlayOn = false;
  /** Escenario del nombre: qué se arma en ciertos lotes, y la ventana que tiene luz propia. */
  private mark: { world: World; makes: Map<number, (k: Kit) => void>; win: Pack | null; lot: number; lit: number } | null = null;
  stage(world: World, makes: Map<number, (k: Kit) => void>, win: (k: Kit) => void, lot: number): void {
    this.drop(this.mark?.win ?? null); const k = new Kit(3, 1, 4); win(k); this.mark = { world, makes, win: this.pack(k.out.cubes, k.out.top), lot, lit: 0 }; this.sync(world, world.cities[0]!);
  }
  /** Desde dónde empieza el agua en el escenario del nombre. */
  private readonly sea = 25;
  private drawWin(p: Prog): void { const k = this.mark!, w = k.win, gl = this.gl; if (!w || (this.lots[k.lot]?.grow ?? 0) < 0.9) return; p.f('uO', lotX(k.lot), 0, lotZ(k.lot)).f('uR', 1, 0).f('uGrow', 1e4).f('uS', k.lit, 0, k.lit, 0); gl.bindVertexArray(w.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, w.n); }
  /** La cámara se puso a mano: este cuadro es de movimiento. */
  moving(): void { this.moveOnce = true; }
  get staged(): boolean { return !!this.mark && this.mark.world === this.world; }
  /** Lo que la entrada agrega encima de lo vivo: las grúas (16 números por caja) y sus chispas (8 por chispa). Se cambia en cada cuadro. */
  private extra: { boxes: number[]; dots: number[] } | null = null; private base: { sparks: Float32Array; actors: Float32Array } = { sparks: new Float32Array(0), actors: new Float32Array(0) };
  /** Lo que arma la guerra de prueba: piezas quietas (puente, torres, mina) y la tropa, que cambia en cada cuadro. En el juego no hay nada de esto. */
  private readonly laid = new Map<string, Pack>(); private troop: { mv: WebGLVertexArrayObject; mb: WebGLBuffer; m: number; sv: WebGLVertexArrayObject; sb: WebGLBuffer; s: number } | null = null;
  lay(id: string, b: Built | null): void { this.drop(this.laid.get(id) ?? null); this.laid.delete(id); if (b) this.laid.set(id, this.pack(b.cubes, b.top)); this.shadowKey = ''; this.touch(); }
  march(boxes: Float32Array, m: number, dots: Float32Array, s: number): void {
    const gl = this.gl; if (!this.troop) { const [mv, mb] = this.instanced([[2, 4], [3, 4], [4, 4], [5, 4]], true), [sv, sb] = this.instanced([[2, 4], [3, 4]], false); this.troop = { mv, mb, m: 0, sv, sb, s: 0 }; }
    const t = this.troop; gl.bindBuffer(gl.ARRAY_BUFFER, t.mb); gl.bufferData(gl.ARRAY_BUFFER, boxes.subarray(0, m * 16), gl.DYNAMIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, t.sb); gl.bufferData(gl.ARRAY_BUFFER, dots.subarray(0, s * 8), gl.DYNAMIC_DRAW); t.m = m; t.s = s;
  }
  crew(v: { boxes: number[]; dots: number[] } | null): void { if (!v && !this.extra) return; this.extra = v; this.upload(); this.touch(); }
  /** Hora del día mientras pasa la obra: 0 amanece, 0,5 anochece. `null` deja la luz de siempre. */
  hour: { at: number; how: number } | null = null;
  /** Pone luz, altura o la ventana a mano. Solo para la entrada y el tráiler. */
  set(v: { lot?: number; lit?: number; grow?: number; win?: number; far?: number }): void {
    const q = v.lot === undefined ? null : this.lots[v.lot]!; let hit = false;
    if (q && v.lit !== undefined && q.lit !== v.lit) { q.lit = q.litTo = v.lit; hit = this.lampsDirty = true; }
    if (q && v.grow !== undefined && q.grow !== v.grow) { q.grow = q.growTo = v.grow; hit = true; }
    if (v.win !== undefined && this.mark && this.mark.lit !== v.win) { this.mark.lit = v.win; hit = this.lampsDirty = true; }
    if (v.far !== undefined) for (const f of this.far) if (f.id >= 0 && f.lit !== v.far) { f.lit = v.far; hit = true; }
    if (hit) { this.since = 0; this.restless = Math.max(this.restless, 0.2); }
  }

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('Este navegador no tiene WebGL2.');
    this.gl = gl; gl.getExtension('EXT_color_buffer_float'); gl.getExtension('OES_texture_float_linear');
    this.ext = gl.getExtension('KHR_parallel_shader_compile');
    const P = (v: string, f: string): Prog => new Prog(gl, v, f);
    this.p = {
      cube: P(S.CUBE_VS, S.CUBE_FS), ground: P(S.GROUND_VS, S.GROUND_FS), depth: P(S.DEPTH_VS, S.DEPTH_FS), sky: P(S.QUAD_VS, S.SKY_FS), spark: P(S.SPARK_VS, S.SPARK_FS), mover: P(S.MOVER_VS, S.MOVER_FS),
      blur: P(S.QUAD_VS, S.BLUR_FS), final: P(S.QUAD_VS, S.FINAL_FS), noise: P(S.QUAD_VS, S.NOISE_FS), taa: P(S.QUAD_VS, S.TAA_FS), copy: P(S.QUAD_VS, S.COPY_FS), frame: P(S.FRAME_VS, S.FRAME_FS), ghost: P(S.CUBE_VS, S.GHOST_FS),
    };
    const cube: number[] = [];
    for (const [n, a, b] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]] as const)
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) { for (let i = 0; i < 3; i++) cube.push((n[i]! + a[i]! * s + b[i]! * t) * 0.5 + (i === 1 ? 0.5 : 0)); cube.push(...n); }
    this.box = this.buffer(new Float32Array(cube));
    this.empty = gl.createVertexArray();
    const flat = (r: number): WebGLVertexArrayObject => { const v = gl.createVertexArray(); gl.bindVertexArray(v); this.buffer(new Float32Array([-r, -r, r, -r, -r, r, r, r])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); return v; };
    this.plane = flat(6000); this.frameVao = flat(1);
    this.tNoise = this.tex(256, 256, gl.RGBA8, gl.LINEAR, gl.REPEAT, 9);
    this.tAtlas = this.tex(1024, 1280, gl.SRGB8_ALPHA8, gl.LINEAR, gl.CLAMP_TO_EDGE, 8);
    this.tShadow = this.tex(SHADOW, SHADOW, gl.DEPTH_COMPONENT24, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    this.fShadow = this.fbo(null, this.tShadow); gl.drawBuffers([gl.NONE]);
    this.tG = this.tex(SIDE, SIDE, gl.RGBA8, gl.NEAREST); this.tO = this.tex(SIDE, SIDE, gl.RGBA8, gl.NEAREST); this.tW = this.tex(SIDE, SIDE, gl.RGBA8, gl.LINEAR);
    this.tLight = this.tex(LOTS * SLOTS, 2, gl.RGBA32F, gl.NEAREST); this.tMap = this.tex(GLOW, GLOW, gl.RGBA16F, gl.LINEAR);
    [this.sparkVao, this.sparkBuf] = this.instanced([[2, 4], [3, 4]], false);
    [this.moverVao, this.moverBuf] = this.instanced([[2, 4], [3, 4], [4, 4], [5, 4]], true);
    this.letters();
  }
  /** Vuelve a pintar los letreros: se llama cuando ya cargó la letra del juego. */
  letters(): void { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tAtlas); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, drawAtlas()); gl.generateMipmap(gl.TEXTURE_2D); this.touch(); }
  /** ¿Ya se puede dibujar? */
  ready(): boolean { if (this.booted) return true; let all = true; for (const q of Object.values(this.p)) if (!q.done(this.ext)) all = false; return (this.booted = all); }

  // ---------- memoria de la tarjeta ----------
  private buffer(d: Float32Array): WebGLBuffer { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }
  private tex(w: number, h: number, f: number, fi: number, wr?: number, lv = 1): WebGLTexture {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, lv, f, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : fi); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fi);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr ?? gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr ?? gl.CLAMP_TO_EDGE); return t;
  }
  private fbo(c: WebGLTexture | null, d?: WebGLTexture): WebGLFramebuffer {
    const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (c) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return f;
  }
  private instanced(list: [number, number][], solid: boolean): [WebGLVertexArrayObject, WebGLBuffer] {
    const gl = this.gl, v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v);
    if (solid) this.cubeAttrs();
    gl.bindBuffer(gl.ARRAY_BUFFER, b); const stride = list.reduce((a, l) => a + l[1] * 4, 0); let o = 0;
    for (const [i, n] of list) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, o); gl.vertexAttribDivisor(i, 1); o += n * 4; }
    return [v, b];
  }
  private cubeAttrs(): void { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.box); for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12); } }

  /** Sube una lista de cubos. `lights`: de dónde le puede llegar luz de letrero. */
  private pack(cubes: Cube[], top: number, lights: { i: number; x: number; y: number; z: number; f: number }[] = [], ox = 0, oz = 0, rot = 0): Pack {
    const gl = this.gl;
    cubes.sort((a, b) => b.w * b.h * b.d - a.w * a.h * a.d);
    const [vao, buf] = this.instanced([[2, 3], [3, 3], [4, 4], [5, 4]], true);
    let big = 0; cubes.forEach((c, i) => { if (Math.max(c.w * c.h, c.h * c.d, c.w * c.d) > 7 || c.k === 4) big = i + 1; });
    const p: Pack = { vao, buf, n: cubes.length, big: Math.max(Math.floor(big * 0.6), Math.min(cubes.length, 40)), top, cubes };
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, this.rows(p, lights, ox, oz, rot), gl.STATIC_DRAW);
    return p;
  }
  private rows(p: Pack, lights: { i: number; x: number; y: number; z: number; f: number }[], ox: number, oz: number, rot: number): Float32Array {
    const v = new Float32Array(p.n * 14), c = Math.round(Math.cos(rot)), s = Math.round(Math.sin(rot));
    p.cubes.forEach((q, k) => {
      let l1 = -1, l2 = -1, m1 = 0.012, m2 = 0.012;
      if (lights.length) {
        const x = q.x * c - q.z * s + ox, z = q.x * s + q.z * c + oz, y = q.y + q.h / 2, hw = (c ? q.w : q.d) / 2, hd = (c ? q.d : q.w) / 2;
        for (const l of lights) { const dx = Math.max(0, Math.abs(l.x - x) - hw), dy = Math.max(0, Math.abs(l.y - y) - q.h / 2), dz = Math.max(0, Math.abs(l.z - z) - hd), D = dx * dx + dy * dy + dz * dz; if (D > 1500) continue; const f = (1 / (7 + D * 0.34)) * (l.f / 100); if (f > m1) { m2 = m1; l2 = l1; m1 = f; l1 = l.i; } else if (f > m2) { m2 = f; l2 = l.i; } }
      }
      v.set([q.x, q.y, q.z, q.w, q.h, q.d, q.r, q.g, q.b, q.k, q.s, q.u, l1, l2], k * 14);
    });
    return v;
  }
  private drop(p: Pack | null): void { if (p) { this.gl.deleteVertexArray(p.vao); this.gl.deleteBuffer(p.buf); } }

  // ---------- de las reglas al dibujo ----------
  /** La imagen quieta ya no vale: hay que afinarla otra vez (sin borrarla). */
  touch(hard = false): void { this.since = 0; if (hard) this.fresh = true; }
  /** Mira el estado del juego y arma lo que haya cambiado. Barato si no cambió nada. */
  sync(w: World, c: City): void {
    const other = this.city?.id !== c.id || this.world?.seed !== w.seed;
    this.world = w; this.city = c; this.eraTo = c.era; this.coldTo = w.tick < 4 ? 0 : winter(w) < 1 ? winter(w) * 0.6 : 1;
    this.moodTo = Math.max(0.05, Math.min(0.96, c.confidence < 50 ? 0.12 + ((c.confidence - 12) / 38) * 0.6 : 0.72 + (c.confidence - 50) * 0.006));
    this.careTo = careOf(c.confidence);
    if (this.calm !== options.calm) { this.calm = options.calm; this.sparksDirty = true; }
    this.traffic = Math.min(1.6, 0.35 + c.people / 1500);
    if (other) { this.era = c.era; this.cold = this.coldTo; this.mood = this.moodTo; this.care = this.careTo; }
    const tk = `${w.seed}/${c.id}`;
    if (tk !== this.terrainKey) { this.terrainKey = tk; this.terrain(c); }
    const land = `${c.era}${bridged(c) ? 1 : 0}${c.lost?.join() ?? ''}`, builtNow = c.lots.map((id) => id > 0); let ground = other || land !== this.landKey; this.landKey = land;
    this.now = this.staged ? [] : situationsOf(w, c); const now = sceneKey(this.now); if (now !== this.nowKey) { this.nowKey = now; this.sparksDirty = true; }
    this.cleared = new Set(this.now.filter((s) => !s.wide && !s.shut.length).map((s) => s.lot));
    for (let l = 0; l < LOTS; l++) {
      const b = c.lots[l] ? at(c, l) : undefined, q = this.lots[l]!;
      const near = !b && around(l).some((m) => builtNow[m]);
      const key = b ? `${tk}:${b.kind}:${b.seed}` : `${tk}:-:${c.terrain[l]}:${near ? 1 : 0}${this.cleared.has(l) ? 's' : ''}`;
      if (key !== q.key) { q.key = key; q.dirty = true; ground = true; if (b && !other && b.work > 0) { q.grow = 0.5; q.lit = 0; } else q.lit = 1; }
      const total = b ? kind(b.next ?? b.kind).months * 4 : 0, doing = !!b && b.work > 0;
      if (doing !== q.work) { if (q.work && b && !other && key === q.key) q.fresh = this.time + 2.6; q.work = doing; q.dirty = true; }
      if (doing) this.sparksDirty = true;
      if (b) {
        q.growTo = doing && !b.next ? Math.max(0.04, 1 - b.work / Math.max(1, total)) : 1;
        q.litTo = (doing && !b.next) || !b.lit || b.idle ? 0 : b.hurt > 0 ? 0.35 : 0.62 + 0.38 * Math.min(1, b.eff);
        q.wear = b.wear; q.down = b.hurt > 0; const fire = b.hurt > 2 ? 2 : b.hurt > 0 ? 1 : 0; if (fire !== q.fire) { q.fire = fire; this.sparksDirty = this.lampsDirty = true; }
        const works = !doing && b.lit && !b.idle && b.eff > 0.15; if (works !== q.smoke) { q.smoke = works; this.sparksDirty = true; }
      } else { q.litTo = 1; q.growTo = 1; q.wear = 0; q.down = false; q.smoke = false; q.fire = q.fresh = 0; }
      if (Math.abs(q.litTo - q.lit) > 0.02) this.sparksDirty = true;
    }
    if (ground) { this.groundMaps(c); this.sparksDirty = true; }
    const fronts = JSON.stringify(this.fronts()); if (fronts !== this.frontKey) { this.frontKey = fronts; this.sparksDirty = true; }
    this.horizon(w, c);
    this.touch();
  }
  /** Las fronteras donde pasa algo: alguien empuja o ya hay una franja del otro lado. */
  private fronts(): Front[] { return this.world && this.city && !this.staged ? frontsOf(this.world, this.city).filter((f) => f.dir || f.lost) : []; }
  private terrain(c: City): void {
    // El centro del río en cada fila, y cómo sigue hacia afuera.
    const mid = Array.from({ length: SIDE }, (_, y) => { let s = 0, n = 0; for (let x = 0; x < SIDE; x++) if (c.terrain[y * SIDE + x] === 'river') { s += (x - MID) * PITCH; n++; } return n ? s / n : NaN; });
    let lastOne = mid.find((v) => !Number.isNaN(v)) ?? -400;
    for (let i = 0; i < SIDE + 4; i++) { const v = mid[i - 2]; if (v !== undefined && !Number.isNaN(v)) lastOne = v; this.river[i] = i < 2 ? (mid[0] ?? lastOne) - (2 - i) * 14 : i > SIDE + 1 ? (mid[SIDE - 1] ?? lastOne) + (i - SIDE - 1) * 14 : lastOne; }
  }
  private groundMaps(c: City): void {
    const gl = this.gl, a = new Uint8Array(LOTS * 4), b = new Uint8Array(LOTS * 4), { h, v } = (this.roads = roadsOf(c));
    for (let l = 0; l < LOTS; l++) { const on = c.lots[l]! > 0, t = c.terrain[l]; a.set([on && t !== 'river' ? 255 : 0, on ? 255 : 0, v[l]! * 255, h[l]! * 255], l * 4); b.set([t === 'fertile' ? 255 : 0, t === 'ore' ? 255 : 0, t === 'wood' ? 255 : 0, isOpen(c, l) || staged.at ? 0 : 255], l * 4); }
    gl.activeTexture(gl.TEXTURE0);
    for (const [t, d] of [[this.tG, a], [this.tW, b]] as const) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SIDE, SIDE, gl.RGBA, gl.UNSIGNED_BYTE, d); }
  }
  /** Las otras ciudades se ven al fondo, más grandes y más prendidas según cómo les va. */
  private horizon(w: World, c: City): void {
    this.spots = this.staged ? [] : layout(w, c.id); const own = this.spots.find((s) => s.id === 0); this.shift = own ? [-own.x, -own.z] : [0, 0];
    const others = w.cities.filter((o) => o.id !== c.id), base = `${w.seed}/${c.id}${this.staged ? 's' : ''}`;
    if (base !== this.farKey) { this.farKey = base; for (const f of this.far) this.drop(f.pack); const h = this.staged ? hills(w.seed + c.id * 7) : land(w); this.far = [{ pack: this.pack(h.cubes, h.top), x: -this.shift[0], z: -this.shift[1], rot: 0, lit: 0, id: -1, key: '' }]; }
    if (!this.staged) { this.towns(w, others); return; }
    let made = false;
    others.forEach((o, i) => {
      const key = `${o.era}.${Math.round(Math.sqrt(o.people) / 7)}`, lit = o.dead ? 0.05 : 1 - 0.8 * Math.min(1, o.rep.dark / Math.max(1, o.buildings.length)); let f = this.far.find((q) => q.id === o.id);
      // Una silueta por vez: rearmar las tres de golpe se notaba como un tirón.
      if (!f || (f.key !== key && !made)) { made = !!f; const s = skyline(w.seed * 3 + o.id * 101, Math.min(1, o.people / 4200), o.era), a = this.staged ? 3.5 + i * 0.95 + c.id * 0.6 : [Math.PI, Math.PI / 2, 0, -Math.PI / 2][edgeOf(c, o.id)]! + 0.1 * (i - 1), off = this.staged ? 660 : 610, pack = this.pack(s.cubes, s.top); if (f) { this.drop(f.pack); f.pack = pack; f.key = key; } else { f = { pack, x: Math.sin(a) * off, z: Math.cos(a) * off, rot: a, lit: 1, id: o.id, key }; this.far.push(f); } }
      f.lit = lit;
    });
  }
  /** Las otras ciudades, con los edificios que de verdad tienen. Una por vez, para que no se sienta. */
  private towns(w: World, others: City[]): void {
    let made = false;
    for (const o of others) {
      const s = this.spots.find((q) => q.id === o.id)!, key = townKey(o); let f = this.far.find((q) => q.id === o.id);
      if (!f || (f.key !== key && !made)) { made = !!f; const t = town(o, (x, z) => Math.abs(s.x + x - this.riverAt(s.z + z)) < 30), pack = this.pack(t.cubes, t.top); if (f) { this.drop(f.pack); f.pack = pack; f.key = key; } else { f = { pack, x: s.x, z: s.z, rot: 0, lit: 1, id: o.id, key }; this.far.push(f); } }
      f.lit = o.dead ? 0.05 : 1 - 0.8 * Math.min(1, o.rep.dark / Math.max(1, o.buildings.length));
    }
  }
  /** Arma lotes pendientes sin pasarse de `ms` milisegundos. */
  private build(ms: number): boolean {
    const t0 = performance.now(), { x, z } = this.cam.now; let did = false;
    for (;;) {
      let best = -1, bd = 1e9;
      for (let l = 0; l < LOTS; l++) if (this.lots[l]!.dirty) { const d = Math.hypot(lotX(l) - x, lotZ(l) - z); if (d < bd) { bd = d; best = l; } }
      if (best < 0) break;
      this.make(best); did = true;
      if (performance.now() - t0 > ms) break;
    }
    if (did) { this.lampsDirty = true; this.sparksDirty = true; this.shadowKey = ''; this.touch(); }
    return did;
  }
  get pending(): number { return this.lots.reduce((a, q) => a + (q.dirty ? 1 : 0), 0); }
  private make(l: number): void {
    const c = this.city, q = this.lots[l]!; if (!c) return;
    const b = c.lots[l] ? at(c, l) : undefined; q.dirty = false;
    this.drop(q.main); this.drop(q.crane); q.main = null; q.crane = null;
    let built: Built;
    const own = this.staged ? this.mark!.makes.get(l) : undefined;
    if (own) { const k = new Kit(l * 31 + 5, 1, 4); own(k); built = k.out; q.rot = 0; }
    else if (b) { const k = new Kit(b.seed, 1, kind(b.kind).era), mk = MAKES[b.kind]; mk?.(k); built = k.out; q.rot = b.kind === 'puente' ? 0 : b.kind === 'barricada' ? [0, Math.PI / 2, Math.PI, -Math.PI / 2][([0, 1, 2, 3] as const).reduce((a, e) => (Math.abs(inward(c, l, e)) < Math.abs(inward(c, l, a)) ? e : a))]! : [0, 0, Math.PI / 2, -Math.PI / 2][b.seed % 4]!; }
    else { const near = around(l).some((m) => c.lots[m]); built = wild(c.terrain[l] ?? 'plain', this.world!.seed + l * 31 + c.id * 977, near ? 1 : 0.7, near); q.rot = 0; if (c.terrain[l] === 'river') built = this.offRiver(built, l); if (this.cleared.has(l)) built.cubes = [...built.cubes.filter((k) => Math.max(Math.abs(k.x), Math.abs(k.z)) > 14 || k.h < 0.2), { ...built.cubes[0]!, h: 0.01, y: -0.5 }]; }
    q.built = built;
    const co = Math.round(Math.cos(q.rot)), si = Math.round(Math.sin(q.rot));
    q.glows = built.glows.sort((a, d) => d.f - a.f).slice(0, SLOTS).map((g) => ({ ...g, x: g.x * co - g.z * si + lotX(l), z: g.x * si + g.z * co + lotZ(l) }));
    const hood = [l, ...around(l)], lights = hood.flatMap((m) => this.lots[m]!.glows.map((g, i) => ({ i: m * SLOTS + i, x: g.x, y: g.y, z: g.z, f: g.f })));
    q.main = this.pack(built.cubes, built.top, lights, lotX(l), lotZ(l), q.rot);
    if (b && b.work > 0) { const cr = crane(b.seed, Math.min(70, built.top)); q.crane = this.pack(cr.cubes, cr.top); q.craneTop = cr.top; }
    // A los vecinos les cambió la luz que reciben.
    if (q.glows.length) for (const m of around(l)) { const o = this.lots[m]!; if (o.main && c.lots[m] && !o.dirty) this.relight(m); }
  }
  private relight(l: number): void {
    const q = this.lots[l]!; if (!q.main) return; const gl = this.gl;
    const lights = [l, ...around(l)].flatMap((m) => this.lots[m]!.glows.map((g, i) => ({ i: m * SLOTS + i, x: g.x, y: g.y, z: g.z, f: g.f })));
    gl.bindBuffer(gl.ARRAY_BUFFER, q.main.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.rows(q.main, lights, lotX(l), lotZ(l), q.rot));
  }
  /** De quién es el terreno que se ve: cambia al mirar otra ciudad. */
  get mapKey(): string { return this.terrainKey; }
  /** Por dónde va el centro del río a esa altura. */
  riverAt(z: number): number { const t = Math.max(0, Math.min(SIDE + 2.999, z / PITCH + MID + 2)), i = Math.floor(t), f = t - i, s = f * f * (3 - 2 * f); return this.river[i]! + (this.river[i + 1]! - this.river[i]!) * s + Math.sin(z * 0.07) * 1.4; }
  private offRiver(b: Built, l: number): Built { b.cubes = b.cubes.map((q) => { const z = q.z + lotZ(l), side = q.x > 0 ? 1 : -1; return { ...q, x: this.riverAt(z) - lotX(l) + side * (9.5 + Math.abs(q.x) * 0.25) }; }); return b; }

  /** Luz de letreros y mapa de luz de la calle. */
  private lamps(): void {
    const gl = this.gl, a = this.light, W = LOTS * SLOTS, map = new Float32Array(GLOW * GLOW * 4), cell = CITY / GLOW; a.fill(0);
    this.lots.forEach((q, l) => {
      const on = this.city?.lots[l] ? q.lit : 0, base = on * (0.10 + 0.05 * this.era), gl2: { x: number; z: number; r: number; g: number; b: number; f: number }[] = [];
      const shine = this.staged && l === this.mark!.lot ? this.mark!.lit : on;
      q.glows.forEach((g, i) => { const k = (l * SLOTS + i) * 4; a.set([g.x, g.y, g.z, 0], k); a.set([g.r, g.g, g.b, g.f * 0.62 * shine], W * 4 + k); gl2.push({ x: g.x, z: g.z, r: g.r, g: g.g, b: g.b, f: g.f * shine * 0.0075 * Math.exp(-g.y / 26) }); });
      if (on > 0 && this.city?.terrain[l] !== 'river') gl2.push({ x: lotX(l), z: lotZ(l), r: 1, g: 0.62, b: 0.3, f: base });
      if (q.fire > 1) gl2.push({ x: lotX(l), z: lotZ(l), r: 1, g: 0.36, b: 0.08, f: 0.9 });
      for (const g of gl2) { const cx = (g.x / CITY + 0.5) * GLOW - 0.5, cz = (g.z / CITY + 0.5) * GLOW - 0.5; for (let j = Math.max(0, Math.floor(cz - 3)); j <= Math.min(GLOW - 1, cz + 3); j++) for (let i = Math.max(0, Math.floor(cx - 3)); i <= Math.min(GLOW - 1, cx + 3); i++) { const d = ((i - cx) ** 2 + (j - cz) ** 2) * cell * cell, f = g.f * Math.exp(-d / 420), k = (j * GLOW + i) * 4; map[k]! += g.r * f; map[k + 1]! += g.g * f; map[k + 2]! += g.b * f; } }
    });
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tLight); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, 2, gl.RGBA, gl.FLOAT, a);
    gl.bindTexture(gl.TEXTURE_2D, this.tMap); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GLOW, GLOW, gl.RGBA, gl.FLOAT, map);
  }
  /** Lo vivo: luces que titilan, humo, fuego, carros, gente, grúas. */
  private live(): void {
    const c = this.city; if (!c) return;
    this.base = alive({ fronts: this.fronts(), now: this.now, calm: this.calm, city: c, era: this.era, traffic: this.traffic, pitch: PITCH, roads: this.roads, riverAt: (z) => this.riverAt(z), lots: this.lots.map((q) => ({ built: q.built, rot: q.rot, lit: q.litTo, grow: q.grow, growTo: q.growTo, smoke: q.smoke, work: q.work, crane: q.crane ? q.craneTop : 0, fire: q.fire, fresh: q.fresh > 0 })) });
    this.upload();
  }
  private upload(): void {
    const gl = this.gl, x = this.extra, join = (a: Float32Array, b: number[]): Float32Array => { const v = new Float32Array(a.length + b.length); v.set(a); v.set(b, a.length); return v; };
    const sparks = x ? join(this.base.sparks, x.dots) : this.base.sparks, actors = x ? join(this.base.actors, x.boxes) : this.base.actors;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBuf); gl.bufferData(gl.ARRAY_BUFFER, sparks, gl.DYNAMIC_DRAW); this.sparks = sparks.length / 8;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.moverBuf); gl.bufferData(gl.ARRAY_BUFFER, actors, gl.DYNAMIC_DRAW); this.movers = actors.length / 16;
  }
  /** Capa de información: un color por lote, o nada. */
  overlay(data: Uint8Array | null): void {
    if (!data && !this.overlayOn) return; const gl = this.gl; this.overlayOn = !!data; const d = data ?? new Uint8Array(LOTS * 4);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tO); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SIDE, SIDE, gl.RGBA, gl.UNSIGNED_BYTE, d);
    this.lots.forEach((q, l) => { q.tint = [d[l * 4]! / 255, d[l * 4 + 1]! / 255, d[l * 4 + 2]! / 255, (d[l * 4 + 3]! / 255) * 0.78]; }); this.touch(); this.restless = Math.max(this.restless, 0.35);
  }

  // ---------- pantalla ----------
  resize(cssW: number, cssH: number, dpr: number): void {
    const gl = this.gl, k = Math.min(dpr, Math.sqrt(this.most / (cssW * cssH))), w = Math.max(2, Math.round(cssW * k)), h = Math.max(2, Math.round(cssH * k)), id = `${w}x${h}/${this.stats.scaleMove}/${this.stats.scaleStill}`;
    if (this.size?.id === id) return; const old = this.size;
    const small = (a: number, b: number, f: number = gl.R11F_G11F_B10F): Buf => { const W = Math.max(2, a | 0), H = Math.max(2, b | 0), tex = this.tex(W, H, f, gl.LINEAR); return { tex, w: W, h: H, fb: this.fbo(tex) }; };
    const stage = (s: number): Stage => { const W = Math.max(2, (w * s) | 0), H = Math.max(2, (h * s) | 0), c = this.tex(W, H, gl.R11F_G11F_B10F, gl.LINEAR), d = this.tex(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST); return { w: W, h: H, c, d, f: this.fbo(c, d) }; };
    const mov = stage(this.stats.scaleMove), fin = stage(this.stats.scaleStill), acc = small(w, h, gl.RGBA16F), hi: [Buf, Buf] = [small(w, h, gl.RGBA16F), small(w, h, gl.RGBA16F)], b = [small(w / 4, h / 4), small(w / 4, h / 4), small(w / 14, h / 14), small(w / 14, h / 14)];
    // La imagen que había se copia a la nueva para que no haya parpadeo.
    if (old && this.booted) for (const [from, to] of [[old.acc, acc], [old.hi[0], hi[0]]] as const) this.blit(from.tex, to);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.size = { id, w, h, mov, fin, acc, hi, b, free: () => { for (const s of [mov, fin]) { gl.deleteTexture(s.c); gl.deleteTexture(s.d); gl.deleteFramebuffer(s.f); } for (const s of [acc, ...hi, ...b]) { gl.deleteTexture(s.tex); gl.deleteFramebuffer(s.fb); } } };
    old?.free(); this.pv = null; this.depth = mov.d; this.touch(); this.moveOnce = true;
  }
  private moveOnce = true;
  /** Tope de pixeles que se dibujan. El tráiler lo sube. */
  most = 1.6e6;
  private tri(): void { const gl = this.gl; gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  private blit(t: WebGLTexture, o: Buf, k = 1): void {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb); gl.viewport(0, 0, o.w, o.h); gl.disable(gl.DEPTH_TEST); this.p.copy.use().t('t', 0, t);
    if (k < 1) { gl.enable(gl.BLEND); gl.blendColor(k, k, k, k); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } else gl.disable(gl.BLEND);
    this.tri(); gl.disable(gl.BLEND);
  }
  private skin(p: Prog): Prog { const gl = this.gl, k = this.look; gl.uniform3fv(p.u('TM'), k.m); gl.uniform4fv(p.u('TP'), k.p); gl.uniform3fv(p.u('TG'), k.g); return p.f('st', this.mood).f('T', this.time).f('zo', this.staged ? 1 : this.cam.now.dist / this.cam.reach).f('fz', this.staged ? 0 : Math.max(0, this.cam.reach - 160) * 0.95 + Math.max(0, this.cam.now.dist - 500) * 0.75); }

  private shadow(d: V3): void {
    const gl = this.gl, { x, z, dist } = this.cam.now, k = Math.min(250, Math.max(95, dist * 0.95)), c: V3 = [x, 20, z], up: V3 = Math.abs(d[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0];
    this.LVP = mul(ortho(-k, k, -k, k, 0, 800), lookAt([c[0] + d[0] * 400, c[1] + d[1] * 400, c[2] + d[2] * 400], c, up)); this.L = d;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fShadow); gl.viewport(0, 0, SHADOW, SHADOW); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
    const p = this.p.depth.use().m('VP', this.LVP);
    for (let l = 0; l < LOTS; l++) { const q = this.lots[l]!; if (Math.hypot(lotX(l) - x, lotZ(l) - z) > k * 1.5) continue; this.draw(p, q, l, (n) => n.big, 30); }
    this.still(p);
  }
  private still(p: Prog): void { const gl = this.gl; for (const k of this.laid.values()) { p.f('uO', 0, 0, 0).f('uR', 1, 0).f('uGrow', 1e4); gl.bindVertexArray(k.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, k.n); } }
  /** Dibuja el lote: edificio y, si hay obra, andamio y grúa. */
  private draw(p: Prog, q: Lot, l: number, many: (k: Pack) => number, verts = 36): void {
    const gl = this.gl;
    if (q.main) { p.f('uO', lotX(l), 0, lotZ(l)).f('uR', Math.round(Math.cos(q.rot)), Math.round(Math.sin(q.rot))).f('uGrow', q.grow >= 0.999 ? 1e4 : q.grow * q.main.top); gl.bindVertexArray(q.main.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, verts, many(q.main)); }
    if (q.crane) { p.f('uO', lotX(l), 0, lotZ(l)).f('uR', 1, 0).f('uGrow', 1e4); gl.bindVertexArray(q.crane.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, verts, q.crane.n); }
  }
  /** Una pasada de la ciudad completa. */
  private pass(o: Stage, m: Shot, full: boolean): void {
    const gl = this.gl, det = this.det, fr = frustum(m.VP); gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.viewport(0, 0, o.w, o.h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE);
    const p = this.skin(this.p.cube.use()); p.m('VP', m.VP).m('LVP', this.LVP).f('eye', ...m.eye).f('L', ...this.L).f('Lc', ...this.Lc).f('uCity', CITY).t('sh', 0, this.tShadow).t('at', 1, this.tAtlas).t('lu', 2, this.tLight).t('no', 3, this.tNoise).t('lm', 4, this.tMap);
    const list: [number, number][] = []; for (let l = 0; l < LOTS; l++) { const q = this.lots[l]!, h = Math.max(q.main?.top ?? 1, q.crane ? q.craneTop : 0) / 2; if (sees(fr, lotX(l), h, lotZ(l), Math.hypot(20, h, 20))) list.push([Math.hypot(lotX(l) - m.eye[0], lotZ(l) - m.eye[2], m.eye[1]), l]); }
    list.sort((a, b) => a[0] - b[0]); let count = 0; const care = this.staged ? 0 : this.care;
    for (const [d, l] of list) {
      const q = this.lots[l]!; p.f('uS', q.lit, q.wear, q.lit > 0.05 ? q.lit : 0, care).f('uTint', ...q.tint);
      this.draw(p, q, l, (k) => { const n = this.cam.now.dist > 1000 ? k.big : full ? (d > 230 ? Math.max(k.big, Math.floor(k.n * 0.7)) : k.n) : d < 170 * det ? k.n : Math.max(k.big, Math.floor(k.n * (d < 260 * det ? 0.75 : 0.45))); count += n; return n; });
    }
    p.f('uTint', 0, 0, 0, 0);
    for (const f of this.far) if (f.id < 0 || sees(fr, f.x, 40, f.z, this.staged ? 180 : 420)) { p.f('uO', f.x, 0, f.z).f('uR', Math.cos(f.rot), Math.sin(f.rot)).f('uGrow', 1e4).f('uS', f.lit, 0, f.lit, 0); gl.bindVertexArray(f.pack.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, f.pack.n); count += f.pack.n; }
    if (this.laid.size) { p.f('uS', 1, 0, 1, 0); this.still(p); }
    if (this.staged) this.drawWin(p);
    this.stats.cubes = count;
    if (this.staged) {
      // El agua del frente: la ciudad otra vez, de cabeza, con el espejo un poco torcido en cada pasada para que se riegue.
      const a = this.time * 7.3 + this.n * 2.39996, r = Math.sqrt((this.n * 0.61803 + this.jt * 0.381966) % 1), M = new Float32Array([1, 0, 0, 0, Math.cos(a) * r * 0.045, -1 - Math.sin(a) * r * 0.10, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      p.m('VP', mul(m.VP, M)); gl.frontFace(gl.CW); gl.colorMask(true, true, true, true);
      for (const [, l] of list) { const y = yOf(l); if (y < 3) continue; const q = this.lots[l]!; p.f('uS', q.lit, q.wear, q.lit > 0.05 ? q.lit : 0, 0); this.draw(p, q, l, (k) => k.big); }
      this.drawWin(p); gl.frontFace(gl.CCW); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.disable(gl.CULL_FACE);
    const g = this.skin(this.p.ground.use()); g.f('uSea', this.staged ? this.sea : COAST - this.shift[1]); g.m('VP', m.VP).m('LVP', this.LVP).f('eye', ...m.eye).f('L', ...this.L).f('Lc', ...this.Lc).f('uCity', CITY).f('uEra', this.era).f('uTraffic', this.traffic).f('uCare', care).t('sh', 0, this.tShadow).t('no', 3, this.tNoise).t('lm', 4, this.tMap).t('tG', 5, this.tG).t('tW', 6, this.tW).t('tO', 7, this.tO);
    gl.uniform1fv(g.u('rv'), this.river); gl.bindVertexArray(this.plane); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
    this.skin(this.p.sky.use()).f('F', ...m.F).f('R', ...m.R).f('U', ...m.U).f('ta', m.as / m.t, 1 / m.t).f('uSun', ...this.look.dir).t('no', 3, this.tNoise); this.tri();
  }
  private bloom(t: WebGLTexture, s: Size): void {
    const gl = this.gl; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const p = this.p.blur.use(), b = s.b;
    const g = (from: WebGLTexture, o: Buf, x: number, y: number): void => { gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb); gl.viewport(0, 0, o.w, o.h); p.t('t', 0, from).f('d', x, y); this.tri(); };
    g(t, b[0]!, 9, 0); g(b[0]!.tex, b[1]!, 1 / b[0]!.w, 0); g(b[1]!.tex, b[0]!, 0, 1 / b[0]!.h); g(b[0]!.tex, b[2]!, 0, 0);
    for (let i = 0; i < 2; i++) { g(b[2]!.tex, b[3]!, 1 / b[2]!.w, 0); g(b[3]!.tex, b[2]!, 0, 1 / b[2]!.h); }
  }
  /** Pone la imagen en pantalla y encima lo vivo. `k`: cuánto pesa la imagen afinada. */
  private present(s: Size, k: number): void {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, s.w, s.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    this.skin(this.p.final.use()).t('t', 0, s.acc.tex).t('tv', 4, s.hi[0].tex).t('b1', 1, s.b[0]!.tex).t('b2', 2, s.b[2]!.tex).f('mz', k).f('uDim', this.dim).f('res', s.w, s.h); this.tri();
    const m = this.cam.shot(s.w, s.h), dz = this.depth ?? s.mov.d, le = [this.cam.now.ap * k, m.t, this.cam.near, FAR];
    const common = (p: Prog): Prog => this.skin(p.use()).m('VP', m.VP).f('res', s.w, s.h).f('le', ...le).f('eye', ...m.eye).f('L', ...this.look.dir).f('Lc', ...this.lit()).f('fo', this.cam.focus).t('dz', 0, dz).t('no', 3, this.tNoise);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // Marcos en el suelo.
    if (this.hover >= 0 || this.select >= 0) {
      const p = common(this.p.frame); gl.bindVertexArray(this.frameVao);
      if (this.select >= 0) { p.f('uF', lotX(this.select), lotZ(this.select), 14.6 + 0.35 * Math.sin(this.time * 3), 0.42).f('uC', 1, 0.52, 0.18, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      if (this.hover >= 0 && this.hover !== this.select) { const bad = this.hoverBad; p.f('uF', lotX(this.hover), lotZ(this.hover), 14, 0.3).f('uC', ...(bad ? [1, 0.15, 0.07] : [0.85, 0.78, 0.66]), bad ? 1 : 0.8); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    }
    const tr = this.troop; if (this.movers || tr?.m) { const p = common(this.p.mover); void p; gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.moverVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.movers); if (tr?.m) { gl.bindVertexArray(tr.mv); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, tr.m); } gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); }
    if (this.ghost && this.ghostPack) {
      const g = this.ghost, p = common(this.p.ghost); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
      p.f('uO', lotX(g.lot), 0, lotZ(g.lot)).f('uR', 1, 0).f('uGrow', 1e4).f('uC', ...(g.ok ? [1, 0.72, 0.42] : [1, 0.26, 0.16]), 0.9);
      gl.bindVertexArray(this.ghostPack.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.ghostPack.n); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    }
    if (this.sparks || tr?.s) { common(this.p.spark); gl.bindVertexArray(this.sparkVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.sparks); if (tr?.s) { gl.bindVertexArray(tr.sv); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tr.s); } }
    gl.disable(gl.BLEND);
  }
  private lit(): V3 { const k = this.look, f = k.sunK; return [0, 1, 2].map((i) => k.m[27 + i]! * (1 - f) + k.sun[i]! * f) as V3; }
  /** De dónde viene la luz en la muestra `i`: cada tanto el sol, el resto un pedazo de cielo distinto. */
  private aim(i: number): void {
    const f = this.look.sunK, turn = Math.floor(i / 2), sun = Math.floor((turn + 1) * f) > Math.floor(turn * f), a = turn * 2.39996, z = Math.sqrt(1 - ((turn * 0.61803) % 1) * 0.92), s = Math.sqrt(1 - z * z);
    if (sun) { const j = 0.035, d = this.look.dir; this.Lc = this.look.sun; this.shadow(norm([d[0] + Math.cos(a) * j, d[1], d[2] + Math.sin(a) * j])); }
    else { this.Lc = [this.look.m[27]!, this.look.m[28]!, this.look.m[29]!]; this.shadow([s * Math.cos(a), z, s * Math.sin(a)]); }
  }

  /** Un cuadro. `now` en milisegundos. */
  frame(now: number): void {
    const gl = this.gl, dtMs = this.last ? now - this.last : 16, dt = Math.min(0.1, dtMs / 1000); this.last = now;
    if (!this.ready() || !this.size || gl.isContextLost()) return;
    const s = this.size; this.time += dt;
    if (!this.noiseDone) { this.noiseDone = true; const f = this.fbo(this.tNoise); gl.viewport(0, 0, 256, 256); gl.disable(gl.DEPTH_TEST); this.p.noise.use(); this.tri(); gl.deleteFramebuffer(f); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tNoise); gl.generateMipmap(gl.TEXTURE_2D); }
    this.build(this.fresh ? 40 : 5);
    this.ease(dt);
    if (this.lampsDirty) { this.lampsDirty = false; this.lamps(); }
    for (const q of this.lots) if (q.fresh && this.time > q.fresh) { q.fresh = 0; this.sparksDirty = true; }
    if (this.sparksDirty) { this.sparksDirty = false; this.live(); }
    this.ghostMake();
    const moved = this.cam.step(dt) || this.moveOnce; this.moveOnce = false;
    const st = this.stats;
    if (moved || this.fresh) {
      if (this.wasStill) { this.blit(s.acc.tex, s.hi[0], this.mix()); this.wasStill = false; }
      this.fresh = false; this.n = 0; this.since = 0; this.stillAt = now; const M = s.mov, d = norm(this.look.dir), sk = `${Math.round(this.cam.now.x / 12)}/${Math.round(this.cam.now.z / 12)}/${Math.round(this.cam.now.dist / 14)}/${this.look.dir.map((v) => v.toFixed(2))}`;
      this.Lc = this.lit(); if (sk !== this.shadowKey || this.restless > 0) { this.shadow(d); this.shadowKey = sk; } else this.L = d;
      this.jt++; const m = this.cam.shot(M.w, M.h), j = this.cam.shot(M.w, M.h, 0, 0, (((this.jt * 0.754877) % 1) - 0.5) * 2, (((this.jt * 0.56984) % 1) - 0.5) * 2);
      this.pass(M, j, false);
      const h = s.hi[1]; gl.bindFramebuffer(gl.FRAMEBUFFER, h.fb); gl.viewport(0, 0, h.w, h.h); gl.disable(gl.DEPTH_TEST);
      this.p.taa.use().t('t', 0, M.c).t('dz', 1, M.d).t('hi', 2, s.hi[0].tex).m('IV', invert(m.VP)).m('PV', this.pv ?? m.VP).f('px', 1 / M.w, 1 / M.h).f('re', this.pv ? 0 : 1); this.tri();
      s.hi.reverse(); this.pv = m.VP; this.depth = M.d; this.bloom(s.hi[0].tex, s); this.present(s, 0); this.adapt('mueve', dtMs);
    } else if (this.since < 84 || this.restless > 0) {
      const i = this.n, F = s.fin, a = this.cam.now.ap, jx = i ? (((i * 0.754877) % 1) - 0.5) * 2 : 0, jy = i ? (((i * 0.56984) % 1) - 0.5) * 2 : 0, h = HEX[i % 160]!;
      const m = i ? this.cam.shot(F.w, F.h, h[0] * a, h[1] * a, jx, jy) : this.cam.shot(F.w, F.h);
      if (i % 2 === 0 || i < 4) this.aim(i < 4 ? i * 2 : i); this.shadowKey = '';
      this.pass(F, m, true); const cap = this.restless > 0 ? 22 : 84; this.blit(F.c, s.acc, Math.max(1 / cap, 1 / (Math.min(i, 400) + 1)));
      this.n++; this.since++; if (this.n === 11) this.depth = F.d; this.wasStill = true;
      if (this.n > 10 && (this.n % 5 === 0 || this.since === 84)) this.bloom(s.acc.tex, s);
      this.present(s, this.mix()); this.adapt('afina', dtMs);
    } else { this.present(s, this.mix()); st.mode = 'quieto'; }
    st.samples = this.n; st.ms += (dtMs - st.ms) * 0.1;
  }
  /** Para grabar el tráiler: un cuadro hecho con `n` pasadas mientras el obturador está abierto. `pose` pone la cámara, de 0 a 1. */
  film(n: number, dt: number, pose: (k: number) => void): void {
    const s = this.size; if (!s || !this.ready()) return; this.time += dt; while (this.pending) this.build(1000);
    this.ease(dt); if (this.lampsDirty) { this.lampsDirty = false; this.lamps(); } if (this.sparksDirty) { this.sparksDirty = false; this.live(); } this.ghostMake();
    for (let i = 0; i < n; i++) {
      pose(i / n); const F = s.fin, a = this.cam.now.ap, h = HEX[(i * 7) % 160]!; this.n = i; this.aim(i * 2);
      this.pass(F, this.cam.shot(F.w, F.h, h[0] * a, h[1] * a, (((i * 0.754877) % 1) - 0.5) * 2, (((i * 0.56984) % 1) - 0.5) * 2), true); this.blit(F.c, s.acc, 1 / (i + 1));
    }
    pose(0.5); this.depth = s.fin.d; this.shadowKey = ''; this.bloom(s.acc.tex, s); this.present(s, 1);
  }
  private mix(): number { const x = Math.max(0, Math.min(1, (this.n - 6) / 13)); return x * x * (3 - 2 * x); }
  /** Lo que cambia despacio: luces que se van y vuelven, obras que suben, estación, ánimo. */
  private ease(dt: number): void {
    let busy = false, lamps = false; const k = 1 - Math.exp(-dt * 3.2);
    for (const q of this.lots) {
      const d = q.litTo - q.lit; if (Math.abs(d) > 0.01) { busy = lamps = true; q.lit += d * k * (d < 0 ? 1.6 : 1); if (d < 0 && q.lit > 0.2 && Math.sin(this.time * 47 + q.wear * 9) > 0.55) q.lit *= 0.72; } else q.lit = q.litTo;
      const g = q.growTo - q.grow; if (q.grow > 1.5) q.grow = q.growTo; else if (Math.abs(g) > 0.002) { busy = true; q.grow += g * k * 0.6; } else q.grow = q.growTo;
    }
    const slide = (a: number, b: number, sp: number): number => (Math.abs(b - a) < 0.004 ? b : a + (b - a) * (1 - Math.exp(-dt * sp)));
    const was = [this.era, this.cold, this.mood, this.care, this.dim].join(); this.care = slide(this.care, this.careTo, 0.5); this.era = slide(this.era, this.eraTo, 0.9); this.cold = slide(this.cold, this.coldTo, 0.8); this.mood = slide(this.mood, this.moodTo, 0.7); this.dim = slide(this.dim, this.dimTo, 5);
    if (was !== [this.era, this.cold, this.mood, this.care, this.dim].join()) busy = true;
    this.look = lookAtEra(this.era, this.cold); if (this.hour) daylight(this.look, this.hour.at, this.hour.how);
    if (lamps) this.lampsDirty = true;
    this.restless = busy ? 0.6 : Math.max(0, this.restless - dt); if (busy) this.since = 0;
  }
  /** Con «Siempre nítida» la imagen nunca baja de resolución, aunque el equipo vaya lento. */
  crisp(on: boolean): void { const st = this.stats; if (this.sharp === on) return; this.sharp = on; if (on) { st.scaleMove = 1; st.scaleStill = 1; } this.slow = 0; }
  private sharp = false;
  /** Mientras corre la entrada: menos resolución desde el principio, en vez de bajarla a mitad de camino. */
  cine(on: boolean): void { const st = this.stats; if (on) { this.before = st.scaleMove; if (!this.sharp) st.scaleMove = Math.min(0.7, st.scaleMove); } else if (!this.sharp) st.scaleMove = this.before; }
  private before = 0.85;
  private adapt(mode: 'mueve' | 'afina', ms: number): void {
    const st = this.stats; if (this.sharp) { st.mode = mode; return; } if (st.mode !== mode || ms > 900 || this.pending) { st.mode = mode; this.slow = this.fast = 0; return; }
    if (ms > (mode === 'mueve' ? 36 : 62)) this.slow++; else this.slow = Math.max(0, this.slow - 1);
    // Si va sobrado, devuelve lo que había quitado: antes lo quitaba una vez y no volvía nunca.
    if (mode === 'mueve' && ms < 25) { if (++this.fast > 45) { this.fast = 0; if (st.scaleMove < 0.85) st.scaleMove = Math.min(0.85, st.scaleMove / 0.88); else if (this.det < 1) this.det = Math.min(1, this.det / 0.75); } } else if (ms > 32) this.fast = 0;
    if (this.slow < 7) return; this.slow = 0;
    if (mode === 'mueve') { if (this.det > 0.45) this.det *= 0.75; else if (st.scaleMove > 0.65) st.scaleMove = Math.max(0.65, st.scaleMove * 0.88); } else if (st.scaleStill > 0.85) st.scaleStill = Math.max(0.85, st.scaleStill * 0.92);
  }
  private ghostMake(): void {
    const g = this.ghost, key = g ? `${g.kind}:${g.seed}` : ''; if (key === this.ghostKey) return; this.ghostKey = key; this.drop(this.ghostPack); this.ghostPack = null; if (!g) return;
    const k = new Kit(g.seed, 0.7, kind(g.kind).era); MAKES[g.kind]?.(k); this.ghostPack = this.pack(k.out.cubes, k.out.top);
  }

  // ---------- preguntas de la interfaz ----------
  /** Qué punto del suelo hay bajo la pantalla. */
  ground(u: number, v: number): { x: number; z: number } | null { const s = this.size; if (!s) return null; const { eye, dir } = this.cam.ray(u, v, s.w, s.h); if (dir[1] > -0.01) return null; const t = -eye[1] / dir[1]; return { x: eye[0] + dir[0] * t, z: eye[2] + dir[2] * t }; }
  /** Qué lote hay bajo un punto de la pantalla (0 a 1). −1 si ninguno. Con `flat` solo mira el suelo: al construir, una torre no tapa el lote de atrás. */
  pick(u: number, v: number, flat = false): number {
    const s = this.size; if (!s) return -1; const { eye, dir } = this.cam.ray(u, v, s.w, s.h); let best = -1, bt = 1e9;
    for (let l = 0; l < LOTS && !flat; l++) {
      if (!this.city?.lots[l]) continue; const top = (this.lots[l]!.main?.top ?? 1) * Math.min(1, this.lots[l]!.grow), a = [lotX(l) - 11, 0, lotZ(l) - 11], b = [lotX(l) + 11, top, lotZ(l) + 11]; let n = 0, f = 1e9;
      for (let i = 0; i < 3; i++) { const p = (a[i]! - eye[i]!) / dir[i]!, q = (b[i]! - eye[i]!) / dir[i]!; n = Math.max(n, Math.min(p, q)); f = Math.min(f, Math.max(p, q)); }
      if (n < f && n < bt) { bt = n; best = l; }
    }
    if (dir[1] < -0.01) { const t = -eye[1] / dir[1], x = Math.floor((eye[0] + dir[0] * t) / PITCH + MID + 0.5), z = Math.floor((eye[2] + dir[2] * t) / PITCH + MID + 0.5); if (t < bt && x >= 0 && z >= 0 && x < SIDE && z < SIDE) return z * SIDE + x; }
    return best;
  }
  /** Dónde cae un punto de la ciudad en la pantalla, de 0 a 1, o nada si queda detrás. */
  project(x: number, y: number, z: number): [number, number] | null {
    const s = this.size; if (!s) return null; const m = this.cam.shot(s.w, s.h).VP, w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!; if (w < 1) return null;
    return [((m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w) * 0.5 + 0.5, 0.5 - ((m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w) * 0.5];
  }
  /** Que la cámara no quede metida en una torre: si pasa, sube. */
  dodge(dt: number): void {
    const s = this.size; if (!s || !this.city) return; const { eye } = this.cam.shot(s.w, s.h), x = Math.round(eye[0] / PITCH + MID), z = Math.round(eye[2] / PITCH + MID); if (x < 0 || z < 0 || x >= SIDE || z >= SIDE) return; const l = z * SIDE + x;
    if (this.city.lots[l] && eye[1] < this.topOf(l) + 5 && Math.abs(eye[0] - lotX(l)) < 15 && Math.abs(eye[2] - lotZ(l)) < 15) { this.cam.goal.pitch = Math.min(1.36, Math.max(this.cam.goal.pitch, this.cam.now.pitch) + dt * 1.6); this.cam.goal.dist += dt * 40; }
  }
  topOf(l: number): number { const q = this.lots[l]; return q?.main ? q.main.top * Math.min(1, q.grow) : 0; }
}
void cross; export type { Building };
