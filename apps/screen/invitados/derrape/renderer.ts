// DAKART: dibuja un cuadro. Orden: sombras del sol, reflejo (agua y charcos), escena, agua, huellas y
// partículas, y al final sombra de contacto, niebla con rayos, resplandor y curva de color.
// Cada paso se prende según la calidad; en la más baja se dibuja todo de una vez, sin pasos extra.

import { frustum, invert, lookAt, mat, mul, norm, ortho, perspective, Program, sees, target, type GL, type Mat, type Mesh, type Target, type V3 } from './gl.ts';
import { TUFT_VERT, tuftFrag, worldFrag, WORLD_VERT } from './ground.ts';
import type { Skin } from './livery.ts';
import { LAYER } from './mesh.ts';
import type { Mood } from './moods.ts';
import type { Marks, Particles } from './particles.ts';
import type { Scenery } from './scenery.ts';
import * as S from './shaders.ts';
import { materials, noiseTexture } from './textures.ts';
import { clamp } from '../../../../packages/games/derrape/util.ts';

export type Preset = 'minima' | 'baja' | 'media' | 'alta' | 'ultra';
export interface Quality {
  /** Tamaño del dibujo frente a la pantalla. */
  scale: number;
  hdr: boolean;
  shadow: 0 | 1024 | 2048 | 4096;
  soft: 1 | 2;
  detail: boolean;
  lights: 0 | 3 | 6;
  mirror: boolean;
  ao: boolean;
  shafts: boolean;
  bloom: boolean;
  smooth: boolean;
  caustics: boolean;
  blur: boolean;
  far: number;
  swap: number;
  grains: number;
  /** Matas de pasto por lado alrededor de la cámara (solo en el mundo abierto). */
  tufts: number;
  /** El color de cada lugar (contraste, tinte, viñeta) puesto al pintar, sin `hdr`. */
  grade?: boolean;
}
export const PRESETS: Record<Preset, Quality> = {
  minima: { scale: 0.55, hdr: false, shadow: 0, soft: 1, detail: false, lights: 0, mirror: false, ao: false, shafts: false, bloom: false, smooth: false, caustics: false, blur: false, far: 240, swap: 20, grains: 0.25, tufts: 0 },
  baja: { scale: 0.75, hdr: false, shadow: 0, soft: 1, detail: false, lights: 3, mirror: false, ao: false, shafts: false, bloom: false, smooth: false, caustics: false, blur: false, far: 320, swap: 40, grains: 0.5, tufts: 40 },
  media: { scale: 1, hdr: true, shadow: 1024, soft: 1, detail: true, lights: 3, mirror: false, ao: false, shafts: false, bloom: true, smooth: false, caustics: true, blur: true, far: 420, swap: 55, grains: 0.8, tufts: 72 },
  alta: { scale: 1, hdr: true, shadow: 2048, soft: 2, detail: true, lights: 6, mirror: true, ao: true, shafts: true, bloom: true, smooth: true, caustics: true, blur: true, far: 560, swap: 80, grains: 1, tufts: 96 },
  ultra: { scale: 1.25, hdr: true, shadow: 4096, soft: 2, detail: true, lights: 6, mirror: true, ao: true, shafts: true, bloom: true, smooth: true, caustics: true, blur: true, far: 760, swap: 130, grains: 1, tufts: 128 },
};

export type OnAir = 'directo' | 'liviana';
/** Para transmitir a internet: el terreno de Ultra (distancia, relieve, sombras suaves) sin las pasadas de toda la pantalla, que en una tarjeta sencilla cuestan más que todo lo demás junto. */
export const ON_AIR: Record<OnAir, Quality> = {
  directo: { ...PRESETS.baja, scale: 0.7, shadow: 2048, soft: 2, detail: true, far: 760, swap: 130, grains: 1, grade: true },
  liviana: { ...PRESETS.baja, scale: 0.6, detail: true, far: 760, swap: 130, grade: true },
};

export interface Thing { mesh: Mesh; m: Mat; paint?: V3; paint2?: V3; brake?: number; front?: number; indoor?: boolean; hurt?: number; shadow?: boolean; skin?: Skin; wheel?: boolean; floor?: number; dirt?: number; dents?: Float32Array; cracks?: Float32Array; /** Pieza de adentro: el carro, las medidas de sus ventanas y la luz de los relojes. */ room?: { car: Mat; box: Float32Array } }
export interface Light { p: V3; c: V3; reach: number; /** Alumbra, pero no deja halo en el aire: es de relleno y ahí no hay ninguna lámpara. */ bare?: boolean }
export interface Shot {
  eye: V3;
  to: V3;
  up: V3;
  fov: number;
  /** Punto alrededor del que se concentran las sombras. */
  focus: V3;
  vel: V3;
  time: number;
  things: Thing[];
  lights: Light[];
  /** Los faros que alumbran, el propio primero (los que quepan según la calidad). */
  heads: { p: V3; d: V3; k: number }[];
  /** Altura del plano que refleja (charcos). */
  mirrorY: number;
  speed: number;
  hurt: number;
  mood: Mood;
  scenery: Scenery | null;
  marks: Marks | null;
  dim?: number;
  /** Desde dónde se dibuja: dentro de la cabina todo queda más cerca. */
  near?: number;
  /** Metros alrededor de los ojos donde no se ven lluvia ni chispas. */
  inside?: number;
  /** Retrovisor de la cabina: desde dónde mira hacia atrás, dónde va el cristal y si se está mirando. */
  rear?: { eye: V3; to: V3; up: V3; glass: Mat; size: readonly [number, number]; live: boolean; broken?: number };
  /** El parabrisas roto, desde la cabina: el carro, las cuatro esquinas del vidrio y sus grietas. */
  screen?: { m: Mat; pane: Float32Array; cracks: Float32Array };
  /** El parabrisas entero, con su mugre: el carro, las esquinas y las plumillas. */
  pane?: { m: Mat; pane: Float32Array; wipe: readonly [number, number, number, number]; grime: number };
  /** Lámparas que se ven en la pintura: más de 1 = estudio. */
  strips?: number;
}
const SMOOTH = new Float32Array(32), WHOLE = new Float32Array(16);
const WHITE: V3 = [0.8, 0.8, 0.8];
const LIGHTS_FOG = 6;
/** Cuántos faros alumbran la vía: en Baja solo el propio. */
const headsOf = (q: Quality): number => (q.lights > 3 ? 4 : q.hdr ? 2 : 1);
/** Dirección del sol de un clima. */
export function sunOf(m: Mood): V3 {
  const az = (m.sun[0] * Math.PI) / 180, el = (m.sun[1] * Math.PI) / 180;
  return norm([Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]);
}
const WORLD_FRAG = worldFrag(S.COMMON, S.BEAM), TUFT_FRAG = tuftFrag(S.COMMON, S.BEAM);

export class Renderer {
  q: Quality = PRESETS.media;
  private readonly progs: Map<string, Program>;
  /** Dónde queda la imagen terminada: la pantalla, o una imagen aparte para mostrarla en pequeño. */
  dest: Target | null = null;
  private readonly mats: WebGLTexture;
  private readonly noise: WebGLTexture;
  private readonly empty: WebGLVertexArrayObject;
  private readonly canHdr: boolean;
  private t: { ms?: { fb: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer }; main?: Target; copy?: Target; shadow?: Target; mirror?: Target; rear?: Target; ao?: Target; fog?: Target; bloom: Target[] } = { bloom: [] };
  private size = [0, 0];
  private readonly lightP = new Float32Array(24);
  private readonly lightC = new Float32Array(24);
  /** Mallas dibujadas y triángulos, para medir. */
  readonly stats = { calls: 0 };

  /** `twin`: otro dibujante de la misma pantalla, con el que comparte texturas y programas. */
  constructor(readonly gl: GL, twin?: Renderer) {
    this.progs = twin?.progs ?? new Map();
    this.canHdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    this.mats = twin?.mats ?? materials(gl);
    this.noise = twin?.noise ?? noiseTexture(gl);
    this.empty = gl.createVertexArray();
  }

  /** No espera a los programas que faltan: los deja armándose, dibuja sin ellos y cuenta cuántos fueron en `waiting`. */
  private patient = false;
  /** De a un programa a la vez: armarlos todos juntos ocupa el procesador entero, y la carrera va a tirones. */
  gentle = false;
  private idle: Program | null = null;
  private waiting = 0;
  /** Dibuja sin detener el juego. Devuelve si salió completo; si no, la imagen no sirve y hay que volver a pedirla. */
  tryDraw(shot: Shot, particles: Particles, w: number, h: number): boolean {
    this.patient = true; this.waiting = 0;
    try { this.draw(shot, particles, w, h); } finally { this.patient = false; }
    return !this.waiting;
  }
  setQuality(q: Quality): void {
    this.q = this.canHdr ? q : { ...q, hdr: false, ao: false, shafts: false, bloom: false, smooth: false, mirror: false, blur: false };
    this.size = [0, 0];
  }
  private prog(name: string, vert: string, frag: string, defines: string[] = []): Program {
    if (this.q.grade && !this.q.hdr && frag.includes('toScreen')) defines = [...defines, 'GRADE'];
    const key = `${name}|${defines.join()}`;
    let p = this.progs.get(key);
    if (!p && this.patient && this.gentle && this.waiting) { this.waiting++; return (this.idle ??= new Program(this.gl, 'void main() { gl_Position = vec4(2.0); }', 'out vec4 c; void main() { c = vec4(0.0); }')); }
    if (!p) this.progs.set(key, (p = new Program(this.gl, vert, frag, defines)));
    if (!p.settle(!this.patient)) this.waiting++;
    return p;
  }

  private resize(w: number, h: number): void {
    if (this.size[0] === w && this.size[1] === h) return;
    this.size = [w, h];
    const { gl, q, t } = this;
    for (const k of ['main', 'copy', 'shadow', 'mirror', 'rear', 'ao', 'fog'] as const) { t[k]?.free(); delete t[k]; }
    for (const b of t.bloom) b.free();
    t.bloom = [];
    if (t.ms) { gl.deleteFramebuffer(t.ms.fb); gl.deleteRenderbuffer(t.ms.c); gl.deleteRenderbuffer(t.ms.d); delete t.ms; }
    if (q.shadow) t.shadow = target(gl, q.shadow, q.shadow, { depth: 'sombra', color: false });
    if (!q.hdr) return;
    t.main = target(gl, w, h, { hdr: true, depth: 'tex' });
    t.copy = target(gl, w, h, { depth: 'tex', color: false });
    if (q.smooth) {
      const fb = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) t.ms = { fb, c, d };
    }
    const half = (k: number): [number, number] => [Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k))];
    if (q.mirror) t.mirror = target(gl, ...half(2), { hdr: true, depth: 'buffer' });
    if (q.ao) t.ao = target(gl, ...half(2));
    if (q.shafts) t.fog = target(gl, ...half(4), { hdr: true });
    if (q.bloom) for (let i = 1; i <= 6; i++) t.bloom.push(target(gl, ...half(2 ** i), { hdr: true }));
  }

  /** Dibuja en una imagen aparte de este tamaño. */
  aside(w: number, h: number): void {
    if (this.dest?.w === w && this.dest.h === h) return;
    this.dest?.free();
    this.dest = target(this.gl, w, h, { depth: 'buffer' });
  }
  /** Pega esa imagen en la pantalla, en píxeles desde abajo a la izquierda. */
  paste(x: number, y: number, w: number, h: number): void {
    const { gl, dest } = this;
    if (!dest) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, dest.fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, dest.w, dest.h, Math.round(x), Math.round(y), Math.round(x + w), Math.round(y + h), gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Tamaño en píxeles del lienzo para un tamaño en pantalla. */
  fit(cssW: number, cssH: number, extra = 1): [number, number] {
    const k = this.q.scale * extra;
    return [Math.max(320, Math.round((cssW * k) / 2) * 2), Math.max(180, Math.round((cssH * k) / 2) * 2)];
  }

  draw(shot: Shot, particles: Particles, w: number, h: number): void {
    const { gl, q, t } = this;
    this.resize(w, h);
    this.stats.calls = 0;
    this.grains = particles;
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    const ground = shot.scenery?.ground, near = shot.near ?? (ground ? 0.4 : 0.25), far = ground ? 12000 : q.far * 1.6, proj = perspective(shot.fov, w / h, near, far), view = lookAt(shot.eye, shot.to, shot.up), vp = mul(proj, view), back = invert(vp);
    const sun = sunOf(shot.mood);
    this.pickLights(shot);

    let shadowVP: Mat | null = null;
    if (t.shadow) {
      const R = q.shadow > 2048 ? 90 : q.shadow > 1024 ? 70 : 48, dist = 220, px = (2 * R) / q.shadow;
      const sv = lookAt([sun[0] * dist, sun[1] * dist, sun[2] * dist], [0, 0, 0], [0, 1, 0]);
      // El centro salta de píxel en píxel: así las sombras no tiemblan al avanzar.
      const f = shot.focus, cx = sv[0]! * f[0] + sv[4]! * f[1] + sv[8]! * f[2], cy = sv[1]! * f[0] + sv[5]! * f[1] + sv[9]! * f[2], cz = sv[2]! * f[0] + sv[6]! * f[1] + sv[10]! * f[2];
      const x = Math.round(cx / px) * px, y = Math.round(cy / px) * px;
      const eyeZ = cz + sv[14]!;
      shadowVP = mul(ortho(x - R, x + R, y - R, y + R, -eyeZ - 190, -eyeZ + 190), sv);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.shadow.fb);
      gl.viewport(0, 0, q.shadow, q.shadow);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(2, 3);
      this.scene(shot, shadowVP, [], 'sombra', shot.focus, R * 1.5, sun);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    // En el mundo abierto refleja el mar, y solo cuando está cerca; en el salar, la lámina de agua.
    const film = ground?.film ?? null, flat = ground ? (film === null ? shot.eye[2] < -2300 && shot.eye[1] < 90 : shot.eye[1] < 70) : shot.mood.wet > 0 || !!shot.scenery?.water;
    if (t.mirror && flat) {
      const y = ground ? (film ?? shot.scenery!.track.waterY) : shot.mirrorY, flip = mat();
      flip[5] = -1; flip[13] = 2 * y;
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.mirror.fb);
      gl.viewport(0, 0, t.mirror.w, t.mirror.h);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const m = mul(vp, flip), eye: V3 = [shot.eye[0], 2 * y - shot.eye[1], shot.eye[2]];
      // El salar mismo queda por fuera del reflejo: si no, tapa lo que hay detrás.
      this.scene({ ...shot, eye }, m, ['HDR', 'CLIP'], 'reflejo', eye, q.far * 0.45, sun, film === null ? y : y + 0.8);
      this.sky({ ...shot, eye }, m, ['HDR'], sun);
    }

    const defs = [...(q.hdr ? ['HDR'] : []), ...(shadowVP ? [`SHADOW ${q.soft}`] : []), ...(q.detail ? ['DETAIL'] : []), ...(q.lights ? [`LIGHTS ${q.lights}`, `HEADS ${headsOf(q)}`] : []), ...(t.mirror && flat && (!ground || film !== null) ? ['MIRROR'] : [])];
    if (shot.rear) this.behind(shot, shot.rear, defs, sun, shadowVP);
    const out = t.main?.fb ?? this.dest?.fb ?? null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms?.fb ?? out);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.scene(shot, vp, defs, 'escena', shot.eye, q.far, sun, 0, shadowVP, [1 / w, 1 / h]);
    this.sky(shot, vp, q.hdr ? ['HDR'] : [], sun);
    if (shot.rear && t.rear) {
      this.prog('retrovisor', S.GLASS_VERT, S.GLASS_FRAG).use().m('uVP', vp).m('uModel', shot.rear.glass).f('uSize', ...shot.rear.size).f('uBroken', shot.rear.broken ?? 0).tex('uRear', 0, gl.TEXTURE_2D, t.rear.tex);
      gl.bindVertexArray(this.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (shot.pane && q.detail) {
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      const p = this.prog('vidrio', S.CRACK_VERT, S.PANE_FRAG, q.hdr ? ['HDR'] : []).use(), m = shot.mood;
      this.common(p, shot, vp, sun);
      p.m('uModel', shot.pane.m).v3('uPane[0]', shot.pane.pane).f('uWipe', ...shot.pane.wipe).f('uDirt', ...m.dust).f('uGrime', shot.pane.grime).f('uRain', m.rain === 'lluvia' ? 1 : 0).f('uRush', Math.min(1, Math.hypot(...shot.vel) / 30));
      gl.bindVertexArray(this.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    if (shot.screen) {
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      const p = this.prog('parabrisas', S.CRACK_VERT, S.CRACK_FRAG, q.hdr ? ['HDR'] : []).use();
      this.common(p, shot, vp, sun);
      p.m('uModel', shot.screen.m).v3('uPane[0]', shot.screen.pane).v4('uCrack[0]', shot.screen.cracks);
      gl.bindVertexArray(this.empty);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    if (t.ms && t.main) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.ms.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.main.fb);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }
    if (t.copy && t.main) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.main.fb);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.copy.fb);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, out);

    // Lo transparente: huellas, agua y partículas.
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    if (shot.marks) {
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      const d = shot.mood.dust, p = this.prog('huella', S.MARK_VERT, S.MARK_FRAG).use().m('uVP', vp).f('uEye', ...shot.eye);
      p.f('uMark', d[0] * 0.16, d[1] * 0.16, d[2] * 0.16, 0.6);
      shot.marks.draw();
    }
    const lit = q.lights ? [`LIGHTS ${q.lights}`, `HEADS ${headsOf(q)}`] : [], hdr = q.hdr ? ['HDR'] : [], depth = t.copy ? ['DEPTH'] : [];
    if (shot.scenery?.water) {
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      const p = this.prog('agua', S.SCENE_VERT, S.WATER_FRAG, [...hdr, ...depth, ...(t.mirror && flat ? ['MIRROR'] : [])]).use(), m = mat(), wc = shot.mood.water ?? { color: WHITE, deep: WHITE };
      m[12] = Math.round(shot.eye[0] / 60) * 60; m[13] = shot.scenery.track.waterY; m[14] = Math.round(shot.eye[2] / 60) * 60;
      this.common(p, shot, vp, sun);
      p.m('uModel', m).f('uPx', 1 / w, 1 / h).f('uClipZ', near, far).f('uWaterCol', ...wc.color).f('uWaterDeep', ...wc.deep);
      if (t.copy) p.tex('uDepth', 3, gl.TEXTURE_2D, t.copy.depth);
      if (t.mirror && flat) p.tex('uMirror', 4, gl.TEXTURE_2D, t.mirror.tex);
      gl.bindVertexArray(shot.scenery.water.vao);
      gl.drawElements(gl.TRIANGLES, shot.scenery.water.count, gl.UNSIGNED_INT, 0);
    }
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    const sp = this.prog('grano', S.SPARK_VERT, S.SPARK_FRAG, [...hdr, ...depth, ...lit]).use();
    this.common(sp, shot, vp, sun);
    if (q.lights) this.lamps(sp);
    sp.f('uInside', shot.inside ?? 0).f('uRight', view[0]!, view[4]!, view[8]!).f('uUp', view[1]!, view[5]!, view[9]!).f('uPx', 1 / w, 1 / h).f('uClipZ', near, far);
    if (t.copy) sp.tex('uDepth', 3, gl.TEXTURE_2D, t.copy.depth);
    particles.draw(sp, shot.scenery ? shot.mood.rain : undefined, shot.eye, shot.vel, shot.time, shot.mood.mid, shot.mood.pour);
    gl.disable(gl.BLEND);
    if (t.main) this.post(shot, proj, vp, back, sun, shadowVP, w, h, h / (2 * Math.tan(shot.fov / 2)));
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }

  /** Lo que se ve en el retrovisor. Mirándolo, en cada cuadro; de reojo, uno de cada tres: ahí es chiquito y no se nota. */
  private behind(shot: Shot, rear: NonNullable<Shot['rear']>, defs: string[], sun: V3, shadowVP: Mat | null): void {
    const { gl, q, t } = this, w = q.hdr ? 768 : 512, h = Math.round((w * rear.size[1]) / rear.size[0]);
    const late = !t.rear;
    t.rear ??= target(gl, w, h, { hdr: q.hdr, depth: 'buffer' });
    if (!late && !rear.live && this.turn++ % 3) return;
    const ground = shot.scenery?.ground, view = lookAt(rear.eye, rear.to, rear.up), vp = mul(perspective(0.24, w / h, 0.1, ground ? 6000 : q.far), view), from = { ...shot, eye: rear.eye };
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.rear.fb);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.scene(from, vp, defs, 'reflejo', rear.eye, q.far * 0.6, sun, 0, shadowVP, [1 / w, 1 / h]);
    this.sky(from, vp, q.hdr ? ['HDR'] : [], sun);
    if (!this.grains) return;
    // El polvo que uno levanta y las luces de los que vienen.
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    const p = this.prog('grano', S.SPARK_VERT, S.SPARK_FRAG, [...(q.hdr ? ['HDR'] : []), ...(q.lights ? [`LIGHTS ${q.lights}`, `HEADS ${headsOf(q)}`] : [])]).use();
    this.common(p, from, vp, sun);
    if (q.lights) this.lamps(p);
    p.f('uInside', shot.inside ?? 0).f('uRight', view[0]!, view[4]!, view[8]!).f('uUp', view[1]!, view[5]!, view[9]!).f('uPx', 1 / w, 1 / h).f('uClipZ', 0.1, ground ? 6000 : q.far);
    this.grains.draw(p, undefined, rear.eye, shot.vel, shot.time);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }
  private turn = 0;
  private grains: Particles | null = null;

  private readonly headP = new Float32Array(16);
  private readonly headD = new Float32Array(12);
  private lamps(p: Program): void {
    const n = this.q.lights, h = headsOf(this.q);
    p.v4('uLight[0]', this.lightP.subarray(0, n * 4)).v4('uLightCol[0]', this.lightC.subarray(0, n * 4)).v4('uHead[0]', this.headP.subarray(0, h * 4)).v3('uHeadDir[0]', this.headD.subarray(0, h * 3));

  }
  private common(p: Program, shot: Shot, vp: Mat, sun: V3): void {
    const { gl } = this, m = shot.mood;
    p.m('uVP', vp).f('uEye', ...shot.eye).f('uSun', ...sun).f('uSunCol', ...m.sunCol).f('uSkyTop', ...m.top).f('uSkyMid', ...m.mid).f('uSkyLow', ...m.low).f('uFogCol', ...m.fog);
    p.f('uFog', shot.scenery ? m.mist[0] : 0.002, shot.focus[1] - 4, m.mist[1], m.mist[2]).f('uTime', shot.time);
    if (this.q.grade) p.f('uLook', m.look[0] * (shot.dim ?? 1), m.look[1], m.look[2], m.look[3]).f('uTint', ...m.tint).f('uView', this.size[0]!, this.size[1]!);
    p.tex('uNoise', 1, gl.TEXTURE_2D, this.noise);
  }

  private sky(shot: Shot, vp: Mat, defs: string[], sun: V3): void {
    const m = shot.mood;
    const p = this.prog('cielo', S.FULL_VERT, S.SKY_FRAG, this.q.detail ? [...defs, 'DETAIL'] : defs).use();
    this.common(p, shot, vp, sun);
    p.m('uBack', invert(vp)).f('uCloud', ...m.clouds).f('uRidge', ...m.ridge).f('uRidgeCol', ...m.ridgeCol).f('uAurora', ...(m.aurora ?? ([0, 0, 0] as V3)));
    this.full();
  }
  private full(): void {
    this.gl.bindVertexArray(this.empty);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  private pickLights(shot: Shot): void {
    const f = shot.focus, near = shot.lights.map((l) => ({ l, d: Math.hypot(l.p[0] - f[0], l.p[1] - f[1], l.p[2] - f[2]) - l.reach })).sort((a, b) => a.d - b.d);
    this.headP.fill(0);
    shot.heads.slice(0, 4).forEach((l, i) => { this.headP.set([...l.p, l.k], i * 4); this.headD.set(l.d, i * 3); });
    this.lightP.fill(0);
    this.lightC.fill(0);
    for (let i = 0; i < Math.min(6, near.length); i++) {
      const { l } = near[i]!;
      this.lightP.set([...l.p, l.reach], i * 4);
      this.lightC.set([...l.c, l.bare ? 0 : 1], i * 4);
    }
  }

  /** Dibuja todo lo sólido con un juego de programas. */
  private scene(shot: Shot, vp: Mat, defs: string[], pass: 'escena' | 'sombra' | 'reflejo', eye: V3, far: number, sun: V3, clip = 0, shadowVP: Mat | null = null, px?: [number, number]): void {
    const { gl, q, t } = this, sc = shot.scenery, ground = sc?.ground, planes = frustum(vp), dark = pass === 'sombra', m = shot.mood;
    const setup = (kind: string[]): Program => {
      const p = dark ? this.prog('sombra', S.SCENE_VERT, S.SHADOW_FRAG, kind) : this.prog('escena', S.SCENE_VERT, S.SCENE_FRAG, [...kind, ...(ground ? ['WORLD'] : []), ...defs]);
      p.use();
      p.m('uVP', vp).f('uTime', shot.time).f('uWind', 1, 0.5, 1, 0);
      if (dark) return p;
      this.common(p, shot, vp, sun);
      ground?.shade(p);
      p.f('uEye', ...eye).tex('uMats', 0, gl.TEXTURE_2D_ARRAY, this.mats).f('uClip', clip).f('uLamp', 0, 0, 1).f('uPaint', ...WHITE).f('uPaint2', ...WHITE);
      p.f('uSteep', ...m.land.steep, LAYER[m.land.steepLayer]).f('uWet', m.wet).f('uSnow', 0).f('uHot', m.hot ?? 0).f('uWaterY', sc?.track.waterY ?? -999).f('uCaustic', q.caustics && sc?.water && pass === 'escena' ? 1 : 0);
      if (shadowVP && t.shadow) p.m('uShadowVP', shadowVP).tex('uShadow', 2, gl.TEXTURE_2D, t.shadow.depth).f('uShadowPx', 1 / q.shadow);
      if (q.lights) {
        this.lamps(p);
      }
      if (t.mirror && pass === 'escena') p.tex('uMirror', 4, gl.TEXTURE_2D, t.mirror.tex).f('uMirrorY', shot.mirrorY);
      if (px) p.f('uPx', ...px);
      return p;
    };
    const one = mat();
    // Primero lo cercano y grande: tapa a lo demás y ahorra trabajo.
    // La cabina propia lleva su programa: ni piel, ni golpes, ni faros; a cambio, la luz que entra por las ventanas.
    if (!dark && shot.things.some((o) => o.room)) {
      const room = shot.things.filter((o) => o.room), put = (c: Program, o: Thing): void => {
        c.m('uModel', o.m);
        gl.bindVertexArray(o.mesh.vao);
        gl.drawElements(gl.TRIANGLES, o.mesh.count, gl.UNSIGNED_INT, 0);
        this.stats.calls++;
      };
      // Primero solo la profundidad: adentro casi todo tapa a algo, y pintar lo tapado es lo que cuesta.
      const flat = this.prog('sombra', S.SCENE_VERT, S.SHADOW_FRAG, []).use().m('uVP', vp);
      gl.colorMask(false, false, false, false);
      for (const o of room) put(flat, o);
      gl.colorMask(true, true, true, true);
      const c = setup(q.soft > 1 ? ['CABIN', 'FINE'] : ['CABIN']).f('uDirt', ...m.dust);
      for (const o of room) put(c.v4('uCab[0]', o.room!.box).m('uCar', o.room!.car), o);
    }
    const p = setup(dark ? [] : ['SKIN']);
    if (!dark) p.tex('uSkin', 5, gl.TEXTURE_2D, this.noise).f('uBox', 0, 0, 0, 0).f('uCoat', 0, 0, 0, shot.strips ?? 0).f('uDirt', ...m.dust);
    let worn = false;
    for (const o of shot.things) {
      if (dark ? o.shadow === false || o.room : o.room) continue;
      const x = o.m[12]!, y = o.m[13]!, z = o.m[14]!, r = o.mesh.radius * Math.max(Math.hypot(o.m[0]!, o.m[1]!, o.m[2]!), Math.hypot(o.m[4]!, o.m[5]!, o.m[6]!), Math.hypot(o.m[8]!, o.m[9]!, o.m[10]!));
      if (Math.hypot(x - eye[0], z - eye[2]) - r > (ground && !dark ? 3200 : far) || !sees(planes, x, y, z, r)) continue;
      p.m('uModel', o.m);
      if (!dark) p.f('uPaint', ...(o.paint ?? WHITE)).f('uPaint2', ...(o.paint2 ?? WHITE)).f('uLamp', o.brake ?? 1, o.hurt ?? 0, 1).f('uFront', o.front ?? 1).f('uIndoor', o.indoor ? 1 : 0);
      if (!dark && (o.skin || worn)) {
        const k = o.skin;
        worn = !!k;
        p.v4('uDent[0]', o.dents ?? SMOOTH).v4('uCrack[0]', o.cracks ?? WHOLE);
        if (k && o.wheel) p.f('uBox', 0, 0, 0, o.floor ?? 0).f('uCoat', 0.3, 0.2, o.dirt ?? 0, shot.strips ?? 0);
        else if (k) p.tex('uSkin', 5, gl.TEXTURE_2D, k.tex).f('uBox', ...k.box, o.floor ?? 0).f('uCoat', k.wear, k.metal, o.dirt ?? 0, shot.strips ?? 0);
        else p.f('uBox', 0, 0, 0, 0).f('uCoat', 0, 0, 0, shot.strips ?? 0);
      }
      gl.bindVertexArray(o.mesh.vao);
      gl.drawElements(gl.TRIANGLES, o.mesh.count, gl.UNSIGNED_INT, 0);
      this.stats.calls++;
    }
    if (!sc) return;
    if (sc.rails.length) { p.m('uModel', one); if (!dark) p.f('uLamp', 0, 0, 1).f('uBox', 0, 0, 0, 0).f('uCoat', 0, 0, 0, 0); sc.drawPieces(sc.rails, planes, eye, far); }
    if (!dark) {
      const r = setup(['ROAD']);
      r.m('uModel', one).f('uHalf', sc.track.map.half).f('uOff', ...m.land.color, LAYER[m.land.layer]);
      sc.drawPieces(sc.road, planes, eye, far);
    }
    const i = setup(['INST']);
    if (!dark && m.snow) i.f('uSnow', m.snow);
    sc.drawProps(planes, eye, far, dark || pass === 'reflejo' ? 0 : q.swap, i);
    if (sc.city) { const c = setup(dark ? ['INST'] : ['INST', 'WINDOWS']); if (!dark && m.snow) c.f('uSnow', m.snow); sc.drawBuildings(planes, eye, far, dark || pass === 'reflejo' ? 0 : q.swap); }
    if (sc.homes) { const c = setup(dark ? ['INST'] : ['INST', 'HOUSE']); if (!dark && m.snow) c.f('uSnow', m.snow); sc.drawHomes(planes, eye, far, dark || pass === 'reflejo' ? 0 : q.swap, c); }
    if (ground) {
      if (dark) return;
      const g = this.prog('mundo', WORLD_VERT, WORLD_FRAG, defs).use();
      this.common(g, shot, vp, sun);
      g.f('uEye', ...eye).tex('uMats', 0, gl.TEXTURE_2D_ARRAY, this.mats).f('uClip', clip).f('uWaterY', sc.track.waterY).f('uTime', shot.time);
      if (t.mirror && defs.includes('MIRROR')) g.tex('uMirror', 4, gl.TEXTURE_2D, t.mirror.tex).f('uPx', ...px!);
      if (shadowVP && t.shadow) g.m('uShadowVP', shadowVP).tex('uShadow', 2, gl.TEXTURE_2D, t.shadow.depth).f('uShadowPx', 1 / q.shadow);
      if (q.lights) this.lamps(g);
      ground.draw(g, planes, eye, pass === 'reflejo' ? 3000 : 12000, (pass === 'reflejo' ? 0.5 : 1) * clamp(q.far / 420, 0.65, 1.4));
      if (pass === 'reflejo' || !q.tufts) return;
      const u = this.prog('pasto', TUFT_VERT, TUFT_FRAG, defs.filter((d) => !d.startsWith('LIGHTS'))).use();
      this.common(u, shot, vp, sun);
      if (q.lights) this.lamps(u);
      u.f('uWaterY', sc.track.waterY);
      if (shadowVP && t.shadow) u.m('uShadowVP', shadowVP).tex('uShadow', 2, gl.TEXTURE_2D, t.shadow.depth).f('uShadowPx', 1 / q.shadow);
      ground.tufts(u, q.tufts);
      return;
    }
    const l = setup(['LAND']);
    l.m('uModel', one);
    sc.drawLand(planes, eye, far, dark || pass === 'reflejo' ? 1 : 0);
  }

  private post(shot: Shot, proj: Mat, vp: Mat, back: Mat, sun: V3, shadowVP: Mat | null, w: number, h: number, tall: number): void {
    const { gl, q, t } = this, m = shot.mood;
    gl.disable(gl.DEPTH_TEST);
    const to = (o: Target | null): void => { gl.bindFramebuffer(gl.FRAMEBUFFER, o?.fb ?? this.dest?.fb ?? null); gl.viewport(0, 0, o?.w ?? w, o?.h ?? h); };
    if (t.ao) {
      to(t.ao);
      // Se mide desde el ojo: lejos del origen del mapa, los números grandes pierden milímetros y la cabina se llena de manchas.
      const near = invert(mul(proj, lookAt([0, 0, 0], [shot.to[0] - shot.eye[0], shot.to[1] - shot.eye[1], shot.to[2] - shot.eye[2]], shot.up)));
      this.prog('ao', S.FULL_VERT, S.SSAO_FRAG).use().m('uBack', near).f('uEye', 0, 0, 0).f('uPx', 1 / w, 1 / h).f('uTall', tall / h).f('uIn', shot.inside ?? 0).tex('uDepth', 0, gl.TEXTURE_2D, t.copy!.depth);
      this.full();
    }
    const shafts = !!(t.fog && shadowVP && shot.scenery);
    if (shafts) {
      to(t.fog!);
      this.prog('niebla', S.FULL_VERT, S.FOG_FRAG, [`LIGHTS ${LIGHTS_FOG}`]).use().m('uBack', back).f('uEye', ...shot.eye).f('uSun', ...sun).f('uSunCol', ...m.sunCol).f('uSkyMid', ...m.mid).m('uShadowVP', shadowVP!)
        .tex('uDepth', 0, gl.TEXTURE_2D, t.copy!.depth).tex('uNoise', 1, gl.TEXTURE_2D, this.noise).tex('uShadow', 2, gl.TEXTURE_2D, t.shadow!.depth)
        .f('uVol', m.shafts[0], shot.focus[1], m.shafts[1], 1).f('uTime', shot.time).v4('uLight[0]', this.lightP).v4('uLightCol[0]', this.lightC);
      this.full();
    }
    const b = t.bloom;
    if (b.length) {
      const down = this.prog('baja', S.FULL_VERT, S.DOWN_FRAG).use();
      let src: Target = t.main!;
      for (const [i, o] of b.entries()) { to(o); down.tex('uTex', 0, gl.TEXTURE_2D, src.tex).f('uPx', 1 / src.w, 1 / src.h).f('uFirst', i ? 0 : 1); this.full(); src = o; }
      const up = this.prog('sube', S.FULL_VERT, S.UP_FRAG).use();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = b.length - 1; i > 0; i--) { to(b[i - 1]!); up.tex('uTex', 0, gl.TEXTURE_2D, b[i]!.tex).f('uPx', 1 / b[i]!.w, 1 / b[i]!.h).f('uGain', 0.85); this.full(); }
      gl.disable(gl.BLEND);
    }
    to(null);
    const p = this.prog('final', S.FULL_VERT, S.FINAL_FRAG).use();
    p.tex('uTex', 0, gl.TEXTURE_2D, t.main!.tex).tex('uAo', 1, gl.TEXTURE_2D, t.ao?.tex ?? null).tex('uVolume', 2, gl.TEXTURE_2D, t.fog?.tex ?? null).tex('uBloom', 3, gl.TEXTURE_2D, b[0]?.tex ?? null);
    p.f('uOn', t.ao ? 0.95 : 0, shafts ? 1 : 0, b.length ? 0.11 : 0, q.blur ? Math.min(0.075, shot.speed * 0.075) : 0).f('uLook', m.look[0] * (shot.dim ?? 1), m.look[1], m.look[2], m.look[3]).f('uTint', ...m.tint).f('uPx', 1 / w, 1 / h).f('uTime', shot.time).f('uHurt', shot.hurt);
    this.full();
    gl.enable(gl.DEPTH_TEST);
    void vp;
  }
}

/** Con qué se dibuja: el nombre de la tarjeta sin lo que le agrega el navegador. `soft`: no hay tarjeta, lo hace el procesador, unas diez veces más lento. */
export function readCard(raw: string): { name: string; soft: boolean } {
  const inner = /^ANGLE \([^,]+, (.+)\)$/.exec(raw)?.[1] ?? raw;
  return { name: inner.replace(/\((R|TM)\)/gi, '').replace(/\s*\(0x[0-9a-f]+\).*$/i, '').replace(/\s+(Direct3D|OpenGL|vs_).*$/i, '').replace(/^ANGLE Metal Renderer: /, '').trim(), soft: /swiftshader|llvmpipe|basic render|software/i.test(raw) };
}
const rawCard = (gl: GL): string => { const ext = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); };
export const cardOf = (gl: GL): { name: string; soft: boolean } => readCard(rawCard(gl));
/** Qué calidad probar primero, según el nombre de la tarjeta de video. */
export function guess(gl: GL): Preset {
  const raw = rawCard(gl), name = raw.toLowerCase();
  if (readCard(raw).soft) return 'minima';
  if (/(rtx|radeon rx|geforce gtx|apple m\d|arc)/.test(name)) return 'alta';
  if (/(intel|uhd|hd graphics|mali|adreno|powervr|vega|radeon\(tm\) graphics)/.test(name)) return 'baja';
  return 'media';
}
