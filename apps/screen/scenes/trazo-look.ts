// Aspecto de TRAZO (solo dibujo): escenario pintado, plataformas sólidas, manchas de tinta y luz.
//
// La pared lleva un escenario pintado propio (docs/DECISIONES.md, D-030: lo pidió el dueño; en
// una pared blanca, el negro desperdicia la imagen): cielo oscuro de tarde, un foco grande,
// textura de LED con tramado Bayer (el lenguaje del muro de LED de RASTER) y una ciudad en
// silueta en dos capas con neblina entre ellas. Oscuro y poco saturado, para que los stickmen
// de colores resalten. Se pinta una sola vez por superficie; lo que cambia en cada cuadro es poco.

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

// Colores de docs/marca/tokens.css.
const MAGENTA = '255,61,203';
const AMBER = '255,176,32';
const WHITE = '242,242,242';
const SURFACE = '#0B0B0C';

/** Azar con semilla (siempre el mismo escenario para la misma superficie). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Block {
  x: number;
  w: number;
  h: number;
  spire: number;
  roof: number;
}

/** Edificios de anchos y altos al azar, de borde a borde. */
export function skyline(w: number, minH: number, maxH: number, minW: number, maxW: number, rand: () => number): Block[] {
  const blocks: Block[] = [];
  let x = -rand() * maxW;
  while (x < w) {
    const bw = minW + rand() * (maxW - minW);
    blocks.push({
      x,
      w: bw,
      h: minH + rand() * (maxH - minH),
      spire: rand() < 0.25 ? 20 + rand() * 60 : 0,
      roof: rand() < 0.3 ? (rand() - 0.5) * 40 : 0,
    });
    x += bw + (rand() < 0.3 ? rand() * 30 : 0);
  }
  return blocks;
}

function paintCity(ctx: CanvasRenderingContext2D, blocks: Block[], h: number, fill: string, windows: number, rand: () => number): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = fill;
  for (const b of blocks) {
    const top = h - b.h;
    ctx.beginPath();
    ctx.moveTo(b.x, h);
    ctx.lineTo(b.x, top + Math.max(0, b.roof));
    ctx.lineTo(b.x + b.w, top + Math.max(0, -b.roof));
    ctx.lineTo(b.x + b.w, h);
    ctx.closePath();
    ctx.fill();
    if (b.spire) {
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.x + b.w / 2, top + 2);
      ctx.lineTo(b.x + b.w / 2, top - b.spire);
      ctx.stroke();
    }
  }
  // Ventanas encendidas (ámbar tenue), en grilla.
  for (const b of blocks) {
    const top = h - b.h + Math.abs(b.roof) + 14;
    for (let y = top; y < h - 20; y += 22) {
      for (let x = b.x + 10; x < b.x + b.w - 14; x += 18) {
        if (rand() > windows) continue;
        ctx.fillStyle = `rgba(${AMBER},${0.25 + rand() * 0.35})`;
        ctx.fillRect(x, y, 7, 10);
      }
    }
  }
}

/**
 * Escenario de la pared. `ctx` ya está en unidades del juego.
 */
export function paintStage(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rand = seeded(seed);
  const horizon = h * 0.66;
  // Cielo de tarde: índigo arriba, ciruela en el horizonte.
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0D0B1A');
  sky.addColorStop(0.5, '#1F1331');
  sky.addColorStop(0.72, '#3A1A43');
  sky.addColorStop(1, '#1B1027');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // Foco grande con halo.
  const orb = { x: w * (0.6 + rand() * 0.2), y: h * (0.22 + rand() * 0.08), r: h * 0.13 };
  const halo = ctx.createRadialGradient(orb.x, orb.y, orb.r * 0.6, orb.x, orb.y, orb.r * 3.2);
  halo.addColorStop(0, `rgba(${MAGENTA},0.28)`);
  halo.addColorStop(1, `rgba(${MAGENTA},0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,140,226,0.42)';
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
  ctx.fill();
  // Textura de LED: puntos tramados donde hay más luz (neblina del horizonte y el foco).
  const cell = 12;
  for (let j = 0; j * cell < h; j++) {
    for (let i = 0; i * cell < w; i++) {
      const cx = i * cell + cell / 2;
      const cy = j * cell + cell / 2;
      const haze = Math.exp(-(((cy - horizon) / (h * 0.3)) ** 2)) * 0.55;
      const d = Math.hypot(cx - orb.x, cy - orb.y) / orb.r;
      const glow = d < 1 ? 0.9 : 0.6 * Math.exp(-(d - 1) * 1.6);
      const level = haze + glow + 0.05 * Math.sin(cx * 0.011 + cy * 0.007);
      const th = BAYER[((j & 3) << 2) | (i & 3)]!;
      if (level > th) dot(ctx, cx, cy, d < 1.6 ? WHITE : MAGENTA, level > th + 0.45 ? 0.22 : 0.1, cell);
    }
  }
  // Ciudad lejana, neblina, ciudad cercana.
  paintCity(ctx, skyline(w, h * 0.18, h * 0.44, 60, 170, rand), h, '#2A1838', 0.1, rand);
  const fog = ctx.createLinearGradient(0, h * 0.55, 0, h);
  fog.addColorStop(0, `rgba(${MAGENTA},0)`);
  fog.addColorStop(1, `rgba(${MAGENTA},0.1)`);
  ctx.fillStyle = fog;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);
  paintCity(ctx, skyline(w, h * 0.07, h * 0.22, 110, 260, rand), h, '#110C1C', 0.05, rand);
  // Viñeta: los bordes más oscuros (los proyectores recortan y deforman las orillas).
  const vig = ctx.createRadialGradient(w / 2, h * 0.55, h * 0.35, w / 2, h * 0.55, w * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, rgb: string, a: number, cell: number): void {
  ctx.fillStyle = `rgba(${rgb},${a})`;
  const r = cell * 0.24;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Cara de una caja: superficie oscura lisa con un poco de luz arriba. */
export function paintFace(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1E1430');
  g.addColorStop(1, '#0F0B19');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

/** Plataforma sólida: losa oscura con borde de luz arriba y luces chicas abajo. */
export function paintSlab(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  const t = 16;
  ctx.save();
  ctx.lineCap = 'round';
  // Sombra suave debajo.
  const g = ctx.createLinearGradient(0, y1, 0, y1 + 60);
  g.addColorStop(0, `rgba(${WHITE},0.07)`);
  g.addColorStop(1, `rgba(${WHITE},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(Math.min(x1, x2) + 10, y1 + t, Math.abs(x2 - x1) - 20, 60);
  // Losa.
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x2 - 8, y2 + t);
  ctx.lineTo(x1 + 8, y1 + t);
  ctx.closePath();
  ctx.fillStyle = SURFACE;
  ctx.fill();
  ctx.strokeStyle = `rgba(${WHITE},0.22)`;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Luces chicas a lo largo del canto.
  const len = Math.hypot(x2 - x1, y2 - y1);
  for (let s = 24; s < len - 16; s += 36) {
    const k = s / len;
    ctx.fillStyle = `rgba(${MAGENTA},0.5)`;
    ctx.fillRect(x1 + (x2 - x1) * k - 2, y1 + (y2 - y1) * k + t / 2 - 2, 4, 4);
  }
  // Borde de arriba: donde se pisa, con brillo.
  for (const [width, alpha] of [
    [14, 0.12],
    [4, 0.9],
  ] as const) {
    ctx.strokeStyle = `rgba(${WHITE},${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Piso: línea firme y un resplandor que sube un poco. */
export function paintFloor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, h - 70, 0, h);
  g.addColorStop(0, `rgba(${WHITE},0)`);
  g.addColorStop(1, `rgba(${WHITE},0.08)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, h - 70, w, 70);
  for (const [width, alpha] of [
    [14, 0.12],
    [4, 0.9],
  ] as const) {
    ctx.strokeStyle = `rgba(${WHITE},${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, h - 2);
    ctx.lineTo(w, h - 2);
    ctx.stroke();
  }
}

/**
 * Mancha de tinta sobre una superficie (como pintura que cae y se queda): un charco aplastado
 * sobre el borde, gotas alrededor y, a veces, un chorrito que cuelga.
 */
export function paintSplat(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, size: number, rand: () => number, drip: boolean): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.ellipse(x, y - 1, size, size * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  const n = 3 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const dx = (rand() - 0.5) * size * 2.6;
    const r = size * (0.12 + rand() * 0.22);
    ctx.beginPath();
    ctx.arc(x + dx, y - r * 0.4, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (drip && rand() < 0.6) {
    const dx = (rand() - 0.5) * size;
    const len = 6 + rand() * size * 1.4;
    ctx.fillRect(x + dx - 1.5, y, 3, len);
    ctx.beginPath();
    ctx.arc(x + dx, y + len, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Luz del color del héroe alrededor de su cuerpo (lo separa del fondo). */
export function paintLight(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, r: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = 0.13;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** Barrido raster: una franja de luz tenue que baja por la pared cada pocos segundos. */
export function paintSweep(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  const period = 7;
  const y = ((t % period) / period) * (h + 400) - 200;
  const g = ctx.createLinearGradient(0, y - 160, 0, y + 40);
  g.addColorStop(0, `rgba(${MAGENTA},0)`);
  g.addColorStop(0.8, `rgba(${MAGENTA},0.045)`);
  g.addColorStop(1, `rgba(${MAGENTA},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, y - 160, w, 200);
}

/**
 * Torre (muro sólido que se trepa): bloque oscuro con ventanas de LED, cantos de luz a los lados
 * con marcas de agarre (se ve que ahí uno se pega) y techo brillante donde se pisa.
 */
export function paintTower(ctx: CanvasRenderingContext2D, x1: number, top: number, x2: number, bottom: number): void {
  ctx.save();
  const g = ctx.createLinearGradient(x1, 0, x2, 0);
  g.addColorStop(0, '#1C1430');
  g.addColorStop(0.5, '#140E22');
  g.addColorStop(1, '#1C1430');
  ctx.fillStyle = g;
  ctx.fillRect(x1, top, x2 - x1, bottom - top);
  // Ventanas de LED.
  for (let y = top + 22; y < bottom - 24; y += 26) {
    for (let x = x1 + 16; x < x2 - 18; x += 22) {
      const on = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const lit = on - Math.floor(on);
      ctx.fillStyle = lit > 0.72 ? `rgba(${AMBER},0.5)` : `rgba(${MAGENTA},0.12)`;
      ctx.fillRect(x, y, 8, 11);
    }
  }
  // Cantos que se trepan: línea de luz y marcas de agarre.
  for (const x of [x1, x2]) {
    ctx.strokeStyle = `rgba(${WHITE},0.14)`;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${WHITE},0.6)`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = `rgba(${MAGENTA},0.75)`;
    for (let y = top + 30; y < bottom - 10; y += 34) ctx.fillRect(x - 6, y, 12, 3);
  }
  ctx.restore();
  // Techo: como una plataforma.
  for (const [width, alpha] of [
    [14, 0.12],
    [4, 0.9],
  ] as const) {
    ctx.strokeStyle = `rgba(${WHITE},${alpha})`;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, top);
    ctx.lineTo(x2, top);
    ctx.stroke();
  }
}
