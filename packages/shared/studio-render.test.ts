import { describe, expect, it } from 'vitest';
import { artBox, artCells, logoCells, renderArt, renderArtCells, wrapText } from './studio-render.ts';

/** Imagen de prueba: un cuadrado de color en el medio, sobre fondo blanco o transparente. */
function square(sw: number, sh: number, bg: 'blanco' | 'nada'): Uint8ClampedArray {
  const px = new Uint8ClampedArray(sw * sh * 4);
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const inside = x >= sw / 4 && x < (sw * 3) / 4 && y >= sh / 4 && y < (sh * 3) / 4;
      if (inside) px.set([200, 20, 40, 255], i);
      else if (bg === 'blanco') px.set([255, 255, 255, 255], i);
    }
  return px;
}

const W = 160, H = 90;
const quiet = { bass: 0, treble: 0, beatAge: 9 };
const beat = { bass: 1, treble: 0.5, beatAge: 0 };
const count = (px: Uint8ClampedArray, rgb?: [number, number, number]) => {
  let n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] && (!rgb || (px[i] === rgb[0] && px[i + 1] === rgb[1] && px[i + 2] === rgb[2]))) n++;
  return n;
};

describe('Estudio: la imagen hecha celdas', () => {
  it('no se deforma y respeta el tamaño pedido', () => {
    const c = logoCells(square(400, 200, 'nada'), 400, 200, 144, 45);
    expect([c.w, c.h]).toEqual([90, 45]);
    expect(artBox(W, H, 50)).toEqual({ maxW: 144, maxH: 45 });
  });

  it('con transparencia, el logo es lo que no es transparente; sobre blanco, se quita el blanco', () => {
    for (const bg of ['nada', 'blanco'] as const) {
      const c = logoCells(square(80, 80, bg), 80, 80, 20, 20);
      expect(c.mask[10 * 20 + 10]).toBeGreaterThan(0.9); // centro: logo
      expect(c.mask[1 * 20 + 1]).toBeLessThan(0.1); // esquina: fondo
      expect([...c.rgb.slice((10 * 20 + 10) * 3, (10 * 20 + 10) * 3 + 3)]).toEqual([200, 20, 40]);
    }
  });
});

describe('Estudio: efectos', () => {
  const logo = logoCells(square(80, 80, 'nada'), 80, 80, 40, 40);
  const draw = (effect: 'pulso' | 'agudos' | 'glitch' | 'particulas' | 'barrido' | 'ola', lv = quiet, color: 'original' | 'azul' = 'original', t = 1.3) => {
    const px = new Uint8ClampedArray(W * H * 4);
    const n = renderArt(px, W, H, logo, { effect, color, intensity: 100 }, t, lv);
    return { px, n };
  };

  it('color con los agudos: el logo cambia de color con los agudos (y no de tamaño)', () => {
    const at = (treble: number) => {
      const { px, n } = draw('agudos', { bass: 0, treble, beatAge: 9 });
      const i = (45 * W + 80) * 4;
      return { rgb: [px[i]!, px[i + 1]!, px[i + 2]!], n };
    };
    const calm = at(0), loud = at(0.6);
    expect(loud.n).toBe(calm.n);
    expect(loud.rgb).not.toEqual(calm.rgb);
    // Con los agudos fuertes el color del logo (rojo oscuro) se tiñe más de un color de la marca.
    const orig = [200, 20, 40];
    const dist = (c: number[]) => Math.hypot(c[0]! - orig[0]!, c[1]! - orig[1]!, c[2]! - orig[2]!);
    expect(dist(loud.rgb.map((v) => v / 0.9))).toBeGreaterThan(dist(calm.rgb.map((v) => v / 0.75)));
  });

  it('pulso: el logo al centro, y crece con el bajo', () => {
    const calm = draw('pulso');
    expect(calm.n).toBeGreaterThan(300);
    expect(calm.px[(45 * W + 80) * 4 + 3]).toBe(255);
    expect(calm.px[(2 * W + 2) * 4 + 3]).toBe(0);
    expect(draw('pulso', beat).n).toBeGreaterThan(calm.n);
  });

  it('color de la marca: todo el logo de ese color', () => {
    const { px, n } = draw('pulso', quiet, 'azul');
    const i = (45 * W + 80) * 4;
    const blue: [number, number, number] = [px[i]!, px[i + 1]!, px[i + 2]!];
    expect(blue[2]).toBeGreaterThan(blue[1] * 2);
    expect(count(px, blue)).toBe(n);
  });

  it('glitch: con un golpe aparecen bordes rojo y azul', () => {
    expect(count(draw('glitch', quiet).px, [Math.round(255 * 0.85), Math.round(45 * 0.85), Math.round(85 * 0.85)])).toBeLessThan(count(draw('glitch', beat).px, [Math.round(255 * 0.85), Math.round(45 * 0.85), Math.round(85 * 0.85)]));
  });

  it('partículas: con un golpe se desarman y en calma vuelven a ser el logo', () => {
    const spread = (px: Uint8ClampedArray) => {
      let far = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] && (Math.abs(x - 80) > 22 || Math.abs(y - 45) > 22)) far++;
      return far;
    };
    expect(spread(draw('particulas', beat).px)).toBeGreaterThan(spread(draw('particulas', quiet).px) + 50);
  });

  /** Brillo medio de cada renglón del logo (0 si el renglón está apagado). */
  const rows = (px: Uint8ClampedArray) =>
    Array.from({ length: H }, (_, y) => {
      let s = 0, n = 0;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (!px[i + 3]) continue;
        s += px[i]! + px[i + 1]! + px[i + 2]!;
        n++;
      }
      return n ? s / n : 0;
    });

  it('barrido raster: una franja blanca baja por el logo y el logo entero sigue prendido', () => {
    const a = draw('barrido', quiet, 'azul', 1), b = draw('barrido', quiet, 'azul', 1.6);
    expect(a.n).toBe(draw('pulso', quiet, 'azul').n);
    const white = (px: Uint8ClampedArray) => rows(px).findIndex((_v, y) => [...Array(W).keys()].some((x) => px[(y * W + x) * 4 + 1]! > 200));
    expect(white(a.px)).toBeGreaterThanOrEqual(0);
    expect(white(b.px)).toBeGreaterThan(white(a.px));
  });

  it('barrido raster: sin saltos de brillo de un cuadro a otro (ni al volver arriba)', () => {
    let prev = rows(draw('barrido', quiet, 'azul', 0).px);
    for (let t = 1 / 30; t < 4; t += 1 / 30) {
      const cur = rows(draw('barrido', quiet, 'azul', t).px);
      // Fuera de la franja blanca, ningún renglón cambia más de un 15 % entre dos cuadros.
      for (let y = 0; y < H; y++) if (prev[y]! && cur[y]! && prev[y]! < 600 && cur[y]! < 600) expect(Math.abs(cur[y]! - prev[y]!) / prev[y]!).toBeLessThan(0.15);
      prev = cur;
    }
  });

  it('ola: los renglones se corren de lado, más con el bajo', () => {
    const edge = (px: Uint8ClampedArray) => rows(px).map((_v, y) => [...Array(W).keys()].find((x) => px[(y * W + x) * 4 + 3]) ?? -1).filter((x) => x >= 0);
    const spread = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
    expect(spread(edge(draw('ola', quiet).px))).toBeGreaterThan(0);
    expect(spread(edge(draw('ola', beat).px))).toBeGreaterThan(spread(edge(draw('ola', quiet).px)));
  });
});

describe('Estudio: logos oscuros', () => {
  it('lo negro del logo se muestra en blanco (en un proyector, negro es apagado)', () => {
    const sw = 40, sh = 40;
    const src = new Uint8ClampedArray(sw * sh * 4);
    for (let i = 0; i < sw * sh; i++) src.set(i % sw > 10 && i % sw < 30 ? [10, 10, 10, 255] : [255, 255, 255, 255], i * 4);
    const logo = logoCells(src, sw, sh, 20, 20);
    const px = new Uint8ClampedArray(160 * 90 * 4);
    renderArt(px, 160, 90, logo, { effect: 'glitch', color: 'original', intensity: 0 }, 0, { bass: 0, treble: 0, beatAge: 9 });
    const i = (45 * 160 + 80) * 4;
    expect(px[i + 3]).toBe(255);
    expect(px[i]).toBeGreaterThan(200);
  });
});

describe('Estudio: carteles (texto)', () => {
  const Wd = 160, Hd = 90;
  it('texto solo y corto: grande al medio, sin correr', () => {
    const ac = artCells(null, '2x1', Wd, Hd, 55);
    expect(ac.marquee).toBeNull();
    expect(ac.cells!.h).toBeGreaterThanOrEqual(7 * 4);
    expect(ac.cells!.w).toBeLessThanOrEqual(144);
  });

  it('texto largo: se parte en renglones con la letra más grande que quepa', () => {
    expect(wrapText('HAPPY HOUR DE 6 A 9', 10)).toEqual(['HAPPY HOUR', 'DE 6 A 9']);
    expect(wrapText('SUPERCALIFRAGILISTICO', 10)).toBeNull();
    expect(wrapText('AÑO NUEVO\n12:34', 20)).toEqual(['AÑO NUEVO', '12:34']);
    const ac = artCells(null, 'Happy hour de 6 a 9 todos los viernes', Wd, Hd, 55);
    expect(ac.marquee).toBeNull();
    expect(ac.cells!.h).toBeGreaterThan(7 + 2); // más de un renglón
    const short = artCells(null, '2x1 hasta las 12', Wd, Hd, 55).cells!;
    expect(short.h).toBeGreaterThanOrEqual(7 * 2 * 2); // dos renglones a tamaño 2 o más
  });

  it('texto que ni partido cabe: corre de lado a lado', () => {
    const long = 'SUPERCALIFRAGILISTICOESPIALIDOSO';
    const ac = artCells(null, long, Wd, Hd, 55);
    expect(ac.cells).toBeNull();
    expect(ac.marquee!.w).toBeGreaterThan(Wd);
    const at = (t: number) => {
      const px = new Uint8ClampedArray(Wd * Hd * 4);
      renderArtCells(px, Wd, Hd, ac, { effect: 'pulso', color: 'original', intensity: 50 }, t, { bass: 0, treble: 0, beatAge: 9 });
      return px;
    };
    expect(at(3).join()).not.toBe(at(4).join()); // se mueve
  });

  it('imagen con texto: el texto va debajo de la imagen', () => {
    const src = { px: new Uint8ClampedArray(40 * 40 * 4).fill(255), w: 40, h: 40 };
    const solo = artCells(src, '', Wd, Hd, 55).cells!;
    const both = artCells(src, 'BAR', Wd, Hd, 55).cells!;
    expect(both.h).toBeGreaterThan(solo.h - 1);
    // Renglón de abajo: texto (prendido en algún lado); arriba al medio: la imagen.
    const lastRow = both.mask.subarray((both.h - 1) * both.w, both.h * both.w);
    expect([...lastRow].some((v) => v > 0.5)).toBe(true);
  });
});

describe('Estudio: videos (modo foto)', () => {
  it('sin buscar fondo: lo negro queda apagado, lo claro prende con su color (no se pasa a blanco)', () => {
    const sw = 40, sh = 40;
    const src = new Uint8ClampedArray(sw * sh * 4);
    // Mitad izquierda negra, mitad derecha azul oscuro (en un logo, el azul oscuro saldría blanco).
    for (let i = 0; i < sw * sh; i++) src.set(i % sw < 20 ? [0, 0, 0, 255] : [10, 20, 80, 255], i * 4);
    const cells = logoCells(src, sw, sh, 20, 20, true);
    expect(cells.photo).toBe(true);
    expect(cells.mask[10 * 20 + 2]).toBe(0);
    expect(cells.mask[10 * 20 + 17]).toBeGreaterThan(0.4);
    const px = new Uint8ClampedArray(160 * 90 * 4);
    renderArt(px, 160, 90, { ...cells, mask: cells.mask.map((m) => (m > 0 ? 1 : 0)) }, { effect: 'glitch', color: 'original', intensity: 0 }, 0, { bass: 0, treble: 0, beatAge: 9 });
    const i = (45 * 160 + 88) * 4;
    expect(px[i + 3]).toBe(255);
    expect(px[i + 2]).toBeGreaterThan(px[i]! * 3); // sigue azul
  });
});
