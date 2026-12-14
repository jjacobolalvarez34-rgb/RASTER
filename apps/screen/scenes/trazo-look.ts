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
const GREEN = '0,255,133';
const RED = '255,45,85';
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

/** Biomas de TRAZO (cambian por tramo de oleadas): ciudad, bosque y fundición. */
export type StageBiome = 'ciudad' | 'bosque' | 'fundicion';

/**
 * Escenario de la pared según el bioma. `ctx` ya está en unidades del juego. Los tres comparten la
 * receta (cielo oscuro, una luz grande, textura de LED tramada, dos capas de siluetas con neblina
 * entre ellas y viñeta); cambian los colores y las siluetas.
 */
export function paintStage(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, biome: StageBiome = 'ciudad'): void {
  if (biome === 'bosque') paintForest(ctx, w, h, seed);
  else if (biome === 'fundicion') paintFoundry(ctx, w, h, seed);
  else paintCityStage(ctx, w, h, seed);
}

function paintCityStage(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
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
  vignette(ctx, w, h);
}

/** Viñeta: los bordes más oscuros (los proyectores recortan y deforman las orillas). */
function vignette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const vig = ctx.createRadialGradient(w / 2, h * 0.55, h * 0.35, w / 2, h * 0.55, w * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

function skyGradient(ctx: CanvasRenderingContext2D, w: number, h: number, stops: [number, string][]): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  for (const [k, c] of stops) sky.addColorStop(k, c);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
}

/** Luz grande (luna, horno) con su halo. */
function orbLight(ctx: CanvasRenderingContext2D, w: number, h: number, orb: { x: number; y: number; r: number }, halo: string, core: string): void {
  const g = ctx.createRadialGradient(orb.x, orb.y, orb.r * 0.6, orb.x, orb.y, orb.r * 3.2);
  g.addColorStop(0, `rgba(${halo},0.24)`);
  g.addColorStop(1, `rgba(${halo},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
  ctx.fill();
}

/** Textura de LED tramada: más puntos donde hay luz (la neblina del horizonte y la luz grande). */
function ledDots(ctx: CanvasRenderingContext2D, w: number, h: number, horizon: number, orb: { x: number; y: number; r: number }, near: string, far: string): void {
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
      if (level > th) dot(ctx, cx, cy, d < 1.6 ? near : far, level > th + 0.45 ? 0.22 : 0.1, cell);
    }
  }
}

function fogBand(ctx: CanvasRenderingContext2D, w: number, h: number, rgb: string, a: number): void {
  const fog = ctx.createLinearGradient(0, h * 0.55, 0, h);
  fog.addColorStop(0, `rgba(${rgb},0)`);
  fog.addColorStop(1, `rgba(${rgb},${a})`);
  ctx.fillStyle = fog;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);
}

/**
 * Bosque (oleadas 4–6): noche verde oscura, luna baja, pinos y árboles redondos en dos capas,
 * neblina verde y luciérnagas quietas (puntos verdes con halo).
 */
function paintForest(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rand = seeded(seed + 101);
  const horizon = h * 0.66;
  skyGradient(ctx, w, h, [
    [0, '#050B0B'],
    [0.5, '#0A1A17'],
    [0.72, '#11302A'],
    [1, '#08110F'],
  ]);
  const orb = { x: w * (0.2 + rand() * 0.2), y: h * (0.2 + rand() * 0.08), r: h * 0.1 };
  orbLight(ctx, w, h, orb, GREEN, 'rgba(242,242,242,0.32)');
  ledDots(ctx, w, h, horizon, orb, WHITE, GREEN);
  paintTrees(ctx, w, h, h * 0.2, h * 0.44, 70, '#0F2A24', rand);
  fogBand(ctx, w, h, GREEN, 0.08);
  paintTrees(ctx, w, h, h * 0.1, h * 0.26, 120, '#06100E', rand);
  // Luciérnagas.
  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    const y = h * (0.35 + rand() * 0.55);
    const g = ctx.createRadialGradient(x, y, 0, x, y, 14);
    g.addColorStop(0, `rgba(${GREEN},0.35)`);
    g.addColorStop(1, `rgba(${GREEN},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - 14, y - 14, 28, 28);
    ctx.fillStyle = `rgba(${GREEN},0.8)`;
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  vignette(ctx, w, h);
}

/** Una fila de árboles de borde a borde: pinos (triángulos apilados) y copas redondas. */
function paintTrees(ctx: CanvasRenderingContext2D, w: number, h: number, minH: number, maxH: number, step: number, fill: string, rand: () => number): void {
  ctx.fillStyle = fill;
  ctx.fillRect(0, h - minH * 0.35, w, minH * 0.35);
  let x = -rand() * step;
  while (x < w + step) {
    const th = minH + rand() * (maxH - minH);
    const base = h - minH * 0.3;
    if (rand() < 0.65) {
      // Pino: tres pisos de ramas.
      const half = th * (0.2 + rand() * 0.08);
      ctx.fillRect(x - 4, base - th * 0.2, 8, th * 0.2);
      for (let k = 0; k < 3; k++) {
        const top = base - th + k * th * 0.22;
        const bottom = base - th * 0.15 - (2 - k) * th * 0.18;
        const wk = half * (0.55 + k * 0.25);
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x + wk, bottom);
        ctx.lineTo(x - wk, bottom);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Árbol de copa redonda: tronco y tres bultos.
      const r = th * 0.24;
      ctx.fillRect(x - 5, base - th * 0.5, 10, th * 0.5);
      for (const [dx, dy, k] of [
        [0, -th + r, 1],
        [-r * 0.7, -th + r * 1.6, 0.8],
        [r * 0.7, -th + r * 1.5, 0.85],
      ] as const) {
        ctx.beginPath();
        ctx.arc(x + dx, base + dy, r * k, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    x += step * (0.55 + rand() * 0.7);
  }
}

/**
 * Fundición (oleadas 7–10): cielo de óxido, la boca de un horno encendida en el horizonte,
 * chimeneas con humo, tanques y naves de techo en serrucho, ventanas ámbar.
 */
function paintFoundry(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const rand = seeded(seed + 202);
  const horizon = h * 0.64;
  skyGradient(ctx, w, h, [
    [0, '#0C0706'],
    [0.5, '#1C0E0A'],
    [0.72, '#38190D'],
    [1, '#130907'],
  ]);
  const orb = { x: w * (0.55 + rand() * 0.2), y: h * 0.6, r: h * 0.14 };
  orbLight(ctx, w, h, orb, AMBER, 'rgba(255,176,32,0.3)');
  ledDots(ctx, w, h, horizon, orb, AMBER, RED);
  paintFactory(ctx, w, h, h * 0.2, h * 0.42, '#2A140C', 0.06, rand);
  fogBand(ctx, w, h, AMBER, 0.08);
  paintFactory(ctx, w, h, h * 0.08, h * 0.22, '#100806', 0.04, rand);
  vignette(ctx, w, h);
}

/** Siluetas de fábrica: chimeneas con humo, tanques redondos y naves con techo en serrucho. */
function paintFactory(ctx: CanvasRenderingContext2D, w: number, h: number, minH: number, maxH: number, fill: string, windows: number, rand: () => number): void {
  let x = -rand() * 120;
  const lit: [number, number, number][] = [];
  while (x < w + 60) {
    const kind = rand();
    const bh = minH + rand() * (maxH - minH);
    ctx.fillStyle = fill;
    if (kind < 0.3) {
      // Chimenea alta y fina con borde arriba, y humo oscuro que sube torcido.
      const cw = 22 + rand() * 18;
      const top = h - bh * 1.5;
      ctx.fillRect(x, top, cw, h - top);
      ctx.fillRect(x - 4, top, cw + 8, 8);
      for (let k = 0; k < 5; k++) {
        const r = 18 + k * 12;
        const g = ctx.createRadialGradient(x + cw / 2 + k * 16, top - 20 - k * 30, 0, x + cw / 2 + k * 16, top - 20 - k * 30, r);
        g.addColorStop(0, `rgba(20,12,10,${0.45 - k * 0.07})`);
        g.addColorStop(1, 'rgba(20,12,10,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + cw / 2 + k * 16 - r, top - 20 - k * 30 - r, r * 2, r * 2);
      }
      x += cw + 20 + rand() * 30;
    } else if (kind < 0.5) {
      // Tanque: cilindro con cúpula.
      const tw = 70 + rand() * 50;
      const th = bh * 0.7;
      ctx.fillRect(x, h - th, tw, th);
      ctx.beginPath();
      ctx.ellipse(x + tw / 2, h - th, tw / 2, tw * 0.22, 0, Math.PI, 0);
      ctx.fill();
      x += tw + 10 + rand() * 20;
    } else {
      // Nave con techo en serrucho.
      const nw = 140 + rand() * 120;
      const teeth = Math.max(2, Math.round(nw / 50));
      const top = h - bh;
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x, top);
      for (let k = 0; k < teeth; k++) {
        const x0 = x + (nw / teeth) * k;
        ctx.lineTo(x0 + nw / teeth, top - 24);
        ctx.lineTo(x0 + nw / teeth, top);
      }
      ctx.lineTo(x + nw, h);
      ctx.closePath();
      ctx.fill();
      lit.push([x, top, nw]);
      x += nw + rand() * 20;
    }
  }
  // Ventanas largas ámbar en las naves.
  for (const [nx, top, nw] of lit) {
    for (let y = top + 16; y < h - 24; y += 26) {
      for (let wx = nx + 12; wx < nx + nw - 30; wx += 34) {
        if (rand() > windows * 5) continue;
        ctx.fillStyle = `rgba(${AMBER},${0.22 + rand() * 0.3})`;
        ctx.fillRect(wx, y, 20, 8);
      }
    }
  }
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
/** Color de las lucecitas de cada bioma (magenta en la ciudad, verde en el bosque, ámbar en la fundición). */
function accentOf(biome: StageBiome): string {
  return biome === 'bosque' ? GREEN : biome === 'fundicion' ? AMBER : MAGENTA;
}

export function paintSlab(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, biome: StageBiome = 'ciudad'): void {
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
    ctx.fillStyle = `rgba(${accentOf(biome)},0.5)`;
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
export function paintTower(ctx: CanvasRenderingContext2D, x1: number, top: number, x2: number, bottom: number, biome: StageBiome = 'ciudad'): void {
  ctx.save();
  const accent = accentOf(biome);
  const [edge, mid] = biome === 'bosque' ? ['#1B2C26', '#0F1C18'] : biome === 'fundicion' ? ['#2B2220', '#191312'] : ['#1C1430', '#140E22'];
  const g = ctx.createLinearGradient(x1, 0, x2, 0);
  g.addColorStop(0, edge);
  g.addColorStop(0.5, mid);
  g.addColorStop(1, edge);
  ctx.fillStyle = g;
  ctx.fillRect(x1, top, x2 - x1, bottom - top);
  const hash = (x: number, y: number) => {
    const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  if (biome === 'bosque') {
    // Columna de piedra: bloques trabados y musgo.
    ctx.strokeStyle = 'rgba(5,6,10,0.55)';
    ctx.lineWidth = 2;
    let row = 0;
    for (let y = top + 34; y < bottom; y += 34, row++) {
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      for (let x = x1 + (row % 2 ? 26 : 52); x < x2 - 6; x += 52) {
        ctx.moveTo(x, y - 34);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let y = top + 10; y < bottom - 10; y += 22) {
      for (let x = x1 + 8; x < x2 - 8; x += 18) {
        const m = hash(x, y);
        if (m < 0.78 - Math.max(0, 1 - (y - top) / 120) * 0.5) continue;
        ctx.fillStyle = `rgba(${GREEN},${0.08 + (m - 0.78) * 0.6})`;
        ctx.beginPath();
        ctx.arc(x, y, 6 + m * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (biome === 'fundicion') {
    // Columna de acero: cruces de refuerzo y remaches.
    ctx.strokeStyle = 'rgba(80,66,60,0.7)';
    ctx.lineWidth = 4;
    const step = x2 - x1;
    for (let y = top; y < bottom; y += step) {
      const yb = Math.min(bottom, y + step);
      ctx.beginPath();
      ctx.moveTo(x1 + 6, y);
      ctx.lineTo(x2 - 6, yb);
      ctx.moveTo(x2 - 6, y);
      ctx.lineTo(x1 + 6, yb);
      ctx.moveTo(x1, yb);
      ctx.lineTo(x2, yb);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(154,154,154,0.45)';
    for (let y = top + 12; y < bottom - 6; y += 24) {
      ctx.fillRect(x1 + 6, y, 4, 4);
      ctx.fillRect(x2 - 10, y, 4, 4);
    }
  } else {
    // Ventanas de LED.
    for (let y = top + 22; y < bottom - 24; y += 26) {
      for (let x = x1 + 16; x < x2 - 18; x += 22) {
        ctx.fillStyle = hash(x, y) > 0.72 ? `rgba(${AMBER},0.5)` : `rgba(${MAGENTA},0.12)`;
        ctx.fillRect(x, y, 8, 11);
      }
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
    ctx.fillStyle = `rgba(${accent},0.75)`;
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
