// Capa de salida (Etapas 3a y 3b, D-004, D-021 y D-029): todo lo que se proyecta pasa por aquí.
// El contenido (sala, juegos) se dibuja en un escenario fijo de 1920×1080 y esta capa
// lo deforma para que calce en la pared: las 4 esquinas → homografía → matrix3d.
//
// Además de la pared puede haber caras (frente y costado de una caja, una barra…), cada una
// con sus 4 esquinas. El contenido normal no se dibuja en ellas (quedan en negro); los juegos
// de volumen (TRAZO) dibujan un lienzo por cara. Lo tapado (máscaras) va siempre en negro.
//
// Esta capa solo dibuja. El editor (editor.ts) es el que cambia las cosas; mientras arrastra,
// le pasa lo que va quedando con `preview()` para que se vea al instante.
//
// Malla curva (Etapa 3c): si la pared tiene malla, el escenario además se curva con un filtro SVG
// de desplazamiento (feDisplacementMap). Así se curva todo lo que se proyecta (la sala, los juegos,
// los juegos invitados), no solo lo que se dibuja en un lienzo. Con la malla plana no hay filtro
// y no cuesta nada.
//
// Sin calibrar, el escenario se ajusta a la ventana (con bandas negras si hace falta).
// Para practicar sin proyector (D-006): soltar una foto de una pared sobre la ventana.

import {
  cssMatrix3d,
  isFlatMesh,
  MESH_MAX,
  meshInverse,
  SCAN_MARKER_SIZE,
  SCAN_MARKERS,
  type CalibrationLayout,
  type CalibrationState,
  type NormPoint,
  type NormQuad,
  type Quad,
} from '@raster/shared';

export const W = 1920;
export const H = 1080;

/** Resolución del mapa de desplazamiento de la malla (el navegador lo agranda suave). */
const MAP_W = 240;
const MAP_H = 135;
/** Escala del filtro: el corrimiento más grande posible, ida y vuelta, en px del escenario. */
const MAP_SCALE = 2 * MESH_MAX * W;

export interface OutputCallbacks {
  /** El escenario cambió de tamaño en la ventana (para dibujar a la resolución real). */
  onScale(scale: number): void;
}

export class OutputLayer {
  private state: CalibrationState = {
    venue: '',
    corners: null,
    pattern: false,
    editing: false,
    effects: true,
    masks: [],
    faces: [],
    objects: [],
    escala: null,
    montaje: 'm1',
    montajes: [],
  };
  /** Lo que el editor está arrastrando (antes de que el servidor lo confirme). */
  private live: CalibrationLayout | null = null;
  private maskSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private pattern: SVGSVGElement;
  /** Patrones de prueba de las caras (cada uno deformado con su homografía). */
  private facesHost = document.createElement('div');
  private facePatterns: SVGSVGElement[] = [];
  private photoUrl: string | null = null;
  /** Escaneo (Etapa 9): las 4 marcas verdes, en la ventana (no en el escenario calibrado). */
  private scanLayer = document.createElement('div');
  /** Filtro de la malla curva y la malla que tiene dibujada (para no rehacer el mapa si no cambió). */
  private meshImage: SVGFEImageElement;
  private meshKey = '';
  private mapCanvas = document.createElement('canvas');
  scale = 1;

  constructor(
    private stage: HTMLElement,
    private cb: OutputCallbacks,
  ) {
    // Máscaras: negro por encima de lo proyectado (Etapa 3b).
    this.maskSvg.setAttribute('class', 'calib-masks');
    this.maskSvg.setAttribute('aria-hidden', 'true');
    document.body.append(this.maskSvg);

    this.facesHost.className = 'calib-faces';
    this.facesHost.setAttribute('aria-hidden', 'true');
    document.body.append(this.facesHost);

    // Malla curva: un filtro SVG que el escenario usa solo cuando la malla no es plana.
    const NS = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(NS, 'svg');
    defs.setAttribute('class', 'calib-mesh-defs');
    defs.setAttribute('aria-hidden', 'true');
    defs.innerHTML = `<filter id="raster-mesh" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}" color-interpolation-filters="sRGB">
      <feImage x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" result="map"/>
      <feDisplacementMap in="SourceGraphic" in2="map" scale="${MAP_SCALE}" xChannelSelector="R" yChannelSelector="G"/>
    </filter>`;
    document.body.append(defs);
    this.meshImage = defs.querySelector('feImage')!;
    this.mapCanvas.width = MAP_W;
    this.mapCanvas.height = MAP_H;

    this.pattern = buildPattern('RASTER · patrón de prueba · la cuadrícula debe verse derecha');
    this.pattern.style.display = 'none';
    stage.append(this.pattern);

    this.scanLayer.className = 'scan-markers';
    this.scanLayer.dataset.testid = 'scan-markers';
    this.scanLayer.hidden = true;
    for (const m of SCAN_MARKERS) {
      const d = document.createElement('div');
      d.className = 'scan-marker';
      d.style.left = `${m.x * 100}%`;
      d.style.top = `${m.y * 100}%`;
      d.style.setProperty('--size', `${SCAN_MARKER_SIZE * 100}vh`);
      this.scanLayer.append(d);
    }
    const note = document.createElement('p');
    note.className = 'scan-note';
    note.textContent = 'Escaneo: toma una foto de la pared desde el panel, con las 4 marcas verdes a la vista';
    this.scanLayer.append(note);
    document.body.append(this.scanLayer);

    window.addEventListener('resize', () => this.apply());
    this.setupPhotoDrop();
    this.apply();
  }

  get editing(): boolean {
    return this.state.editing;
  }

  get current(): CalibrationState {
    return this.state;
  }

  /** Lo que se ve ahora: lo que el editor está moviendo o, si no, lo guardado. */
  get layout(): CalibrationLayout {
    return this.live ?? { corners: this.state.corners, faces: this.state.faces, masks: this.state.masks, objects: this.state.objects, mesh: this.state.mesh ?? null, solids: this.state.solids ?? [] };
  }

  setState(state: CalibrationState): void {
    this.state = { ...state, faces: state.faces ?? [], objects: state.objects ?? [], montajes: state.montajes ?? [] };
    document.body.classList.toggle('is-calibrating', state.editing);
    this.pattern.style.display = state.pattern ? '' : 'none';
    this.scanLayer.hidden = !state.scan;
    this.apply();
  }

  /** El editor muestra lo que va quedando (null = volver a lo guardado). */
  preview(layout: CalibrationLayout | null): void {
    this.live = layout;
    this.apply();
  }

  /** Esquinas de la pared en píxeles de la ventana (calibradas o, si no, el ajuste por defecto). */
  wallPx(corners: NormQuad | null = this.layout.corners): Quad {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (corners) return corners.map((p) => ({ x: p.x * vw, y: p.y * vh })) as Quad;
    const s = Math.min(vw / W, vh / H);
    const x = (vw - W * s) / 2;
    const y = (vh - H * s) / 2;
    return [
      { x, y },
      { x: x + W * s, y },
      { x: x + W * s, y: y + H * s },
      { x, y: y + H * s },
    ];
  }

  /** Todas las superficies en píxeles de la ventana: 0 = pared, luego cada cara. */
  planeQuads(): Quad[] {
    const toPx = (q: NormQuad) => q.map((p) => ({ x: p.x * window.innerWidth, y: p.y * window.innerHeight })) as Quad;
    return [this.wallPx(), ...this.layout.faces.map((f) => toPx(f.corners))];
  }

  /** Aplica la deformación al escenario y a los patrones de las caras, y dibuja lo tapado. */
  apply(): void {
    const quads = this.planeQuads();
    const q = quads[0]!;
    const m = cssMatrix3d(W, H, q);
    if (m) this.stage.style.transform = m;
    this.applyMesh();
    // Escala aproximada (lado más largo / tamaño original), para dibujar nítido.
    const len = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(b.x - a.x, b.y - a.y);
    const scale = Math.max(len(q[0], q[1]) / W, len(q[3], q[2]) / W, len(q[0], q[3]) / H, len(q[1], q[2]) / H);
    if (Math.abs(scale - this.scale) > 0.01) {
      this.scale = scale;
      this.cb.onScale(scale);
    }
    this.syncFacePatterns();
    this.facesHost.hidden = !this.state.pattern;
    this.facePatterns.forEach((svg, i) => {
      const fm = quads[i + 1] && cssMatrix3d(W, H, quads[i + 1]!);
      if (fm) svg.style.transform = fm;
    });
    this.renderMasks();
  }

  /** Curva el escenario con la malla (o le quita el filtro si es plana). */
  private applyMesh(): void {
    const mesh = this.layout.mesh;
    if (!mesh || isFlatMesh(mesh)) {
      this.stage.style.filter = '';
      document.body.classList.remove('has-mesh');
      return;
    }
    const key = JSON.stringify(mesh);
    if (key !== this.meshKey) {
      this.meshKey = key;
      this.meshImage.setAttribute('href', meshMap(mesh, this.mapCanvas));
    }
    this.stage.style.filter = 'url(#raster-mesh)';
    document.body.classList.add('has-mesh');
  }

  private syncFacePatterns(): void {
    const faces = this.layout.faces;
    while (this.facePatterns.length < faces.length) {
      const svg = buildPattern('');
      svg.setAttribute('class', 'calib-face-pattern');
      this.facePatterns.push(svg);
      this.facesHost.append(svg);
    }
    while (this.facePatterns.length > faces.length) this.facePatterns.pop()!.remove();
    faces.forEach((f, i) => {
      const label = this.facePatterns[i]!.querySelector('.label');
      if (label) label.textContent = `${letter(i + 1)} · ${f.name}`;
    });
  }

  /**
   * Lo tapado (negro) y, mientras no haya un juego de volumen (D-021), las caras también en negro:
   * así la pared no se ve encima de la caja.
   */
  private renderMasks(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.maskSvg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    const pts = (poly: NormPoint[]) => poly.map((p) => `${(p.x * vw).toFixed(1)},${(p.y * vh).toFixed(1)}`).join(' ');
    const parts: string[] = [];
    const { faces, masks } = this.layout;
    if (!this.state.pattern) for (const f of faces) parts.push(`<polygon class="face-fill" points="${pts(f.corners)}"/>`);
    for (const m of masks) parts.push(`<polygon class="mask${this.state.editing ? ' is-editing' : ''}" points="${pts(m)}"/>`);
    this.maskSvg.innerHTML = parts.join('');
  }

  /** Modo foto: soltar una imagen sobre la ventana la pone de fondo; lo proyectado se suma como luz. */
  private setupPhotoDrop(): void {
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      const file = [...(e.dataTransfer?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) this.setPhoto(URL.createObjectURL(file));
    });
  }

  get hasPhoto(): boolean {
    return !!this.photoUrl;
  }

  setPhoto(url: string | null): void {
    if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
    this.photoUrl = url;
    document.body.classList.toggle('has-photo', !!url);
    document.body.style.backgroundImage = url ? `url("${url}")` : '';
  }
}

/**
 * Mapa de desplazamiento de la malla: para cada punto de la pared, de dónde de la imagen plana
 * hay que tomar el color (rojo = corrimiento en x, verde = en y; 128 = nada).
 */
export function meshMap(mesh: readonly NormPoint[], canvas: HTMLCanvasElement): string {
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(canvas.width, canvas.height);
  const d = img.data;
  const byte = (v: number) => Math.min(255, Math.max(0, Math.round((v / MAP_SCALE + 0.5) * 255)));
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const q = { x: (x + 0.5) / canvas.width, y: (y + 0.5) / canvas.height };
      const g = meshInverse(mesh, q);
      const k = (y * canvas.width + x) * 4;
      d[k] = byte((g.x - q.x) * W);
      d[k + 1] = byte((g.y - q.y) * H);
      d[k + 2] = 0;
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

/** Letra de cada cara (A, B, C…): la pared no lleva. */
export function letter(plane: number): string {
  return String.fromCharCode(64 + plane);
}

export function escapeXml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/** Patrón de prueba: cuadrícula, centro, colores, zona segura (5 %) y números de esquina. */
function buildPattern(title: string): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'calib-pattern');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const parts: string[] = [];
  for (let x = 0; x <= W; x += 120) parts.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" class="g${x % 480 === 0 ? ' g-strong' : ''}"/>`);
  for (let y = 0; y <= H; y += 120) parts.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" class="g${y % 480 === 0 ? ' g-strong' : ''}"/>`);
  parts.push(`<rect x="2" y="2" width="${W - 4}" height="${H - 4}" class="edge"/>`);
  parts.push(`<rect x="${W * 0.05}" y="${H * 0.05}" width="${W * 0.9}" height="${H * 0.9}" class="safe"/>`);
  parts.push(`<line x1="${W / 2}" y1="${H / 2 - 80}" x2="${W / 2}" y2="${H / 2 + 80}" class="cross"/>`);
  parts.push(`<line x1="${W / 2 - 80}" y1="${H / 2}" x2="${W / 2 + 80}" y2="${H / 2}" class="cross"/>`);
  parts.push(`<circle cx="${W / 2}" cy="${H / 2}" r="300" class="circle"/>`);
  parts.push(`<circle cx="${W / 2}" cy="${H / 2}" r="60" class="circle"/>`);
  const colors = ['--raster-red', '--raster-green', '--raster-blue', '--raster-white', '--raster-amber', '--raster-magenta'];
  colors.forEach((c, i) => parts.push(`<rect x="${W / 2 - 330 + i * 110}" y="${H - 220}" width="100" height="70" style="fill:var(${c})"/>`));
  parts.push(`<text x="${W / 2}" y="${H * 0.05 + 70}" class="label">${escapeXml(title)}</text>`);
  [
    [70, 90],
    [W - 70, 90],
    [W - 70, H - 50],
    [70, H - 50],
  ].forEach(([x, y], i) => parts.push(`<text x="${x}" y="${y}" class="corner">${i + 1}</text>`));
  svg.innerHTML = parts.join('');
  return svg;
}
