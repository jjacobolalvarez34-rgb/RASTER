// DAKART: lo mínimo de WebGL2 que usa el juego (programas, mallas, texturas de dibujo y matrices).
// Sin librería: el juego pesa poco y cada paso se puede apagar en equipos lentos (D-125).

export type GL = WebGL2RenderingContext;
export type Mat = Float32Array;

/** Un programa que no dibuja nada: ocupa el lugar de uno que todavía se está armando. */
const blanks = new WeakMap<GL, WebGLProgram>();
function blank(gl: GL): WebGLProgram {
  let id = blanks.get(gl);
  if (id) return id;
  id = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }'], [gl.FRAGMENT_SHADER, 'precision lowp float; out vec4 c; void main() { c = vec4(0.0); }']] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, `#version 300 es\n${src}`); gl.compileShader(s); gl.attachShader(id, s); gl.deleteShader(s);
  }
  gl.linkProgram(id);
  blanks.set(gl, id);
  return id;
}
/** Se empieza a armar al crearlo; hasta que `settle` diga que está listo, usarlo no dibuja nada. */
export class Program {
  readonly id: WebGLProgram;
  private made: WebGLShader[];
  private readonly spots = new Map<string, WebGLUniformLocation | null>();
  constructor(private readonly gl: GL, vert: string, frag: string, defines: string[] = []) {
    const head = `#version 300 es\n${defines.map((d) => `#define ${d}\n`).join('')}precision highp float;\nprecision highp int;\nprecision highp sampler2DArray;\nprecision highp sampler2DShadow;\n`;
    this.id = gl.createProgram();
    const parts = [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const;
    this.made = parts.map(([type, src]) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, head + src);
      gl.compileShader(s);
      gl.attachShader(this.id, s);
      return s;
    });
    ATTRS.forEach((name, i) => gl.bindAttribLocation(this.id, i, name));
    gl.linkProgram(this.id);
  }
  private ready = false;
  /** ¿Ya está armado? `wait`: lo espera, y mientras tanto la página no hace nada más. */
  settle(wait = true): boolean {
    if (this.ready) return true;
    const { gl, made } = this, side = wait ? null : gl.getExtension('KHR_parallel_shader_compile');
    if (side && !gl.isContextLost() && !gl.getProgramParameter(this.id, side.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(this.id, gl.LINK_STATUS) && !gl.isContextLost()) {
      const log = made.map((s) => gl.getShaderInfoLog(s)).filter(Boolean).join('\n');
      throw new Error(`Programa de dibujo: ${log || gl.getProgramInfoLog(this.id)}`);
    }
    for (const s of made) gl.deleteShader(s);
    this.made = [];
    return (this.ready = true);
  }
  use(): this {
    this.gl.useProgram(this.ready ? this.id : blank(this.gl));
    return this;
  }
  at(name: string): WebGLUniformLocation | null {
    if (!this.ready) return null;
    let u = this.spots.get(name);
    if (u === undefined) this.spots.set(name, (u = this.gl.getUniformLocation(this.id, name)));
    return u;
  }
  f(name: string, ...v: number[]): this {
    const u = this.at(name), g = this.gl;
    if (!u) return this;
    if (v.length === 1) g.uniform1f(u, v[0]!);
    else if (v.length === 2) g.uniform2f(u, v[0]!, v[1]!);
    else if (v.length === 3) g.uniform3f(u, v[0]!, v[1]!, v[2]!);
    else g.uniform4f(u, v[0]!, v[1]!, v[2]!, v[3]!);
    return this;
  }
  i(name: string, v: number): this {
    const u = this.at(name);
    if (u) this.gl.uniform1i(u, v);
    return this;
  }
  m(name: string, v: Mat): this {
    const u = this.at(name);
    if (u) this.gl.uniformMatrix4fv(u, false, v);
    return this;
  }
  v3(name: string, v: Float32Array): this {
    const u = this.at(name);
    if (u) this.gl.uniform3fv(u, v);
    return this;
  }
  v4(name: string, v: Float32Array): this {
    const u = this.at(name);
    if (u) this.gl.uniform4fv(u, v);
    return this;
  }
  tex(name: string, unit: number, target: number, t: WebGLTexture | null): this {
    const g = this.gl;
    g.activeTexture(g.TEXTURE0 + unit);
    g.bindTexture(target, t);
    return this.i(name, unit);
  }
}

/** Orden fijo de atributos en todos los programas. */
export const ATTRS = ['aPos', 'aNormal', 'aColor', 'aMat', 'aInst', 'aTurn', 'aRoad'];
export const STRIDE = 24;

export interface MeshData { verts: ArrayBuffer; index: Uint32Array; count: number; radius: number }
export interface Mesh { vao: WebGLVertexArrayObject; count: number; radius: number; buffer: WebGLBuffer }

export function upload(gl: GL, d: MeshData, extra?: Float32Array): Mesh {
  const vao = gl.createVertexArray(), buffer = gl.createBuffer(), ib = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, d.verts, gl.STATIC_DRAW);
  layout(gl);
  if (extra) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, extra, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(6);
    gl.vertexAttribPointer(6, 2, gl.FLOAT, false, 8, 0);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: d.count, radius: d.radius, buffer };
}
function layout(gl: GL): void {
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.BYTE, true, STRIDE, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, STRIDE, 16);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, STRIDE, 20);
}

export interface Target { fb: WebGLFramebuffer; tex: WebGLTexture | null; depth: WebGLTexture | null; w: number; h: number; free(): void }
/** Textura en la que se dibuja. `depth`: 'tex' para poder leer la profundidad después. */
export function target(gl: GL, w: number, h: number, o: { hdr?: boolean; depth?: 'tex' | 'sombra' | 'buffer'; color?: boolean; mip?: boolean } = {}): Target {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  let tex: WebGLTexture | null = null, depth: WebGLTexture | null = null, rb: WebGLRenderbuffer | null = null;
  if (o.color !== false) {
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (o.hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    params(gl, gl.LINEAR);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  } else gl.drawBuffers([gl.NONE]);
  if (o.depth === 'buffer') {
    rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  } else if (o.depth) {
    depth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    params(gl, o.depth === 'sombra' ? gl.LINEAR : gl.NEAREST);
    if (o.depth === 'sombra') {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    }
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fb, tex, depth, w, h, free: () => { gl.deleteFramebuffer(fb); gl.deleteTexture(tex); gl.deleteTexture(depth); gl.deleteRenderbuffer(rb); } };
}
function params(gl: GL, filter: number): void {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

// Matrices por columnas, como las quiere WebGL.
export const mat = (): Mat => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export function mul(a: Mat, b: Mat, out = new Float32Array(16)): Mat {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    out[c * 4 + r] = a[r]! * b[c * 4]! + a[r + 4]! * b[c * 4 + 1]! + a[r + 8]! * b[c * 4 + 2]! + a[r + 12]! * b[c * 4 + 3]!;
  }
  return out;
}
export function perspective(fov: number, aspect: number, near: number, far: number): Mat {
  const f = 1 / Math.tan(fov / 2), m = new Float32Array(16);
  m[0] = f / aspect; m[5] = f; m[10] = (far + near) / (near - far); m[11] = -1; m[14] = (2 * far * near) / (near - far);
  return m;
}
export function ortho(l: number, r: number, b: number, t: number, n: number, f: number): Mat {
  const m = mat();
  m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n);
  m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n);
  return m;
}
export type V3 = [number, number, number];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export function lookAt(eye: V3, to: V3, up: V3): Mat {
  const z = norm(sub(eye, to)), x = norm(cross(up, z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}
export function invert(m: Mat): Mat {
  const o = new Float32Array(16), a = m;
  const b00 = a[0]! * a[5]! - a[1]! * a[4]!, b01 = a[0]! * a[6]! - a[2]! * a[4]!, b02 = a[0]! * a[7]! - a[3]! * a[4]!, b03 = a[1]! * a[6]! - a[2]! * a[5]!;
  const b04 = a[1]! * a[7]! - a[3]! * a[5]!, b05 = a[2]! * a[7]! - a[3]! * a[6]!, b06 = a[8]! * a[13]! - a[9]! * a[12]!, b07 = a[8]! * a[14]! - a[10]! * a[12]!;
  const b08 = a[8]! * a[15]! - a[11]! * a[12]!, b09 = a[9]! * a[14]! - a[10]! * a[13]!, b10 = a[9]! * a[15]! - a[11]! * a[13]!, b11 = a[10]! * a[15]! - a[11]! * a[14]!;
  const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  o[0] = (a[5]! * b11 - a[6]! * b10 + a[7]! * b09) * d; o[1] = (a[2]! * b10 - a[1]! * b11 - a[3]! * b09) * d;
  o[2] = (a[13]! * b05 - a[14]! * b04 + a[15]! * b03) * d; o[3] = (a[10]! * b04 - a[9]! * b05 - a[11]! * b03) * d;
  o[4] = (a[6]! * b08 - a[4]! * b11 - a[7]! * b07) * d; o[5] = (a[0]! * b11 - a[2]! * b08 + a[3]! * b07) * d;
  o[6] = (a[14]! * b02 - a[12]! * b05 - a[15]! * b01) * d; o[7] = (a[8]! * b05 - a[10]! * b02 + a[11]! * b01) * d;
  o[8] = (a[4]! * b10 - a[5]! * b08 + a[7]! * b06) * d; o[9] = (a[1]! * b08 - a[0]! * b10 - a[3]! * b06) * d;
  o[10] = (a[12]! * b04 - a[13]! * b02 + a[15]! * b00) * d; o[11] = (a[9]! * b02 - a[8]! * b04 - a[11]! * b00) * d;
  o[12] = (a[5]! * b07 - a[4]! * b09 - a[6]! * b06) * d; o[13] = (a[0]! * b09 - a[1]! * b07 + a[2]! * b06) * d;
  o[14] = (a[13]! * b01 - a[12]! * b03 - a[14]! * b00) * d; o[15] = (a[8]! * b03 - a[9]! * b01 + a[10]! * b00) * d;
  return o;
}
/** Los seis planos de lo que ve la cámara. */
export function frustum(vp: Mat): Float32Array {
  const p = new Float32Array(24);
  for (let i = 0; i < 6; i++) {
    const r = i >> 1, s = i & 1 ? -1 : 1;
    for (let k = 0; k < 4; k++) p[i * 4 + k] = vp[k * 4 + 3]! + s * vp[k * 4 + r]!;
    const l = Math.hypot(p[i * 4]!, p[i * 4 + 1]!, p[i * 4 + 2]!) || 1;
    for (let k = 0; k < 4; k++) p[i * 4 + k]! /= l;
  }
  return p;
}
export function sees(p: Float32Array, x: number, y: number, z: number, r: number): boolean {
  for (let i = 0; i < 24; i += 4) if (p[i]! * x + p[i + 1]! * y + p[i + 2]! * z + p[i + 3]! < -r) return false;
  return true;
}
