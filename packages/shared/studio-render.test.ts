import { describe, expect, it } from 'vitest';
import { artBox, logoCells, renderArt } from './studio-render.ts';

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
  const draw = (effect: 'pulso' | 'glitch' | 'particulas', lv = quiet, color: 'original' | 'azul' = 'original') => {
    const px = new Uint8ClampedArray(W * H * 4);
    const n = renderArt(px, W, H, logo, { effect, color, intensity: 100 }, 1.3, lv);
    return { px, n };
  };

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
