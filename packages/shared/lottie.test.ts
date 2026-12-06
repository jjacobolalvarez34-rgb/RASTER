import { describe, expect, it } from 'vitest';
import { isLottie, lottieFrame, lottieFrameAt, parseLottie, type LottieAnim } from './lottie.ts';

/** Una animación mínima: 100 × 100, 10 fotogramas por segundo, de 0 a 20. */
function anim(layers: unknown[], assets: unknown[] = []): LottieAnim {
  const r = parseLottie(JSON.stringify({ v: '5.7.0', w: 100, h: 100, fr: 10, ip: 0, op: 20, layers, assets }));
  if (typeof r === 'string') throw new Error(r);
  return r.anim;
}

const still = (k: unknown) => ({ a: 0, k });
const ascii = (t: string) => Uint8Array.from([...t].map((c) => c.charCodeAt(0)));
const red = { ty: 'fl', c: still([1, 0, 0, 1]), o: still(100), r: 1 };
const box = (p: [number, number], s: [number, number]) => ({ ty: 'rc', p: still(p), s: still(s), r: still(0) });
const layer = (shapes: unknown[], ks: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({ ty: 4, ind: 1, ip: 0, op: 20, ks: { o: still(100), ...ks }, shapes, ...extra });
const bounds = (d: { paths: { v: { x: number; y: number }[] }[] }) => {
  const xs = d.paths.flatMap((p) => p.v.map((q) => q.x)), ys = d.paths.flatMap((p) => p.v.map((q) => q.y));
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

describe('Lottie: leer el archivo', () => {
  it('acepta un Lottie y rechaza lo que no es', () => {
    expect(typeof parseLottie('{"w":100,"h":100,"fr":30,"ip":0,"op":60,"layers":[]}')).not.toBe('string');
    expect(parseLottie('<svg/>')).toMatch(/No es un archivo Lottie/);
    expect(parseLottie('{"hola":1}')).toMatch(/No es un archivo Lottie/);
    expect(isLottie(ascii(' {"w":10,"h":10,"fr":24,"layers":[]}'))).toBe(true);
    expect(isLottie(ascii('{"w":10}'))).toBe(false);
    expect(isLottie(Uint8Array.from([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
  });

  it('avisa lo que no se dibuja (máscaras, texto, efectos, recorte)', () => {
    const r = parseLottie(JSON.stringify({ w: 10, h: 10, fr: 24, ip: 0, op: 10, layers: [{ ty: 5 }, { ty: 4, hasMask: true, shapes: [{ ty: 'tm' }] }] }));
    if (typeof r === 'string') throw new Error(r);
    expect(r.unsupported).toEqual(expect.arrayContaining(['texto', 'máscaras', 'recorte de trazados']));
  });
});

describe('Lottie: dibujar', () => {
  it('un rectángulo rojo quieto', () => {
    const d = lottieFrame(anim([layer([box([50, 50], [20, 10]), red])]), 0);
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ kind: 'fill', rgba: [255, 0, 0, 255] });
    expect(bounds(d[0]!)).toEqual({ x0: 40, x1: 60, y0: 45, y1: 55 });
  });

  it('se mueve con fotogramas clave y respeta el suavizado', () => {
    const lin = { x: [1], y: [1] }, o0 = { x: [0], y: [0] };
    const moving = (i: object, o: object) => anim([layer([box([0, 0], [10, 10]), red], { p: { a: 1, k: [{ t: 0, s: [0, 50], i, o }, { t: 10, s: [100, 50] }] } })]);
    const linear = moving(lin, o0);
    const cx = (a: LottieAnim, f: number) => {
      const b = bounds(lottieFrame(a, f)[0]!);
      return (b.x0 + b.x1) / 2;
    };
    expect(cx(linear, 0)).toBeCloseTo(0);
    expect(cx(linear, 5)).toBeCloseTo(50, 0);
    expect(cx(linear, 15)).toBeCloseTo(100); // después del último, se queda
    // Con suavizado de entrada (ease in), a la mitad va más atrás.
    const easeIn = moving({ x: [1], y: [1] }, { x: [0.9], y: [0] });
    expect(cx(easeIn, 5)).toBeLessThan(40);
  });

  it('salto (hold): el valor no se interpola', () => {
    const a = anim([layer([box([0, 0], [10, 10]), red], { p: { a: 1, k: [{ t: 0, s: [0, 0], h: 1 }, { t: 10, s: [80, 0] }] } })]);
    expect(bounds(lottieFrame(a, 9)[0]!).x0).toBe(-5);
    expect(bounds(lottieFrame(a, 10)[0]!).x0).toBe(75);
  });

  it('escala, giro y ancla', () => {
    const a = anim([layer([box([0, 0], [10, 10]), red], { p: still([50, 50]), a: still([0, 0]), s: still([200, 200]), r: still(90) })]);
    expect(bounds(lottieFrame(a, 0)[0]!)).toEqual({ x0: 40, x1: 60, y0: 40, y1: 60 });
  });

  it('un relleno pinta los trazados de antes en su grupo, como una sola figura', () => {
    const blue = { ty: 'fl', c: still([0, 0, 1, 1]), o: still(100), r: 2 };
    const a = anim([
      layer([
        { ty: 'gr', it: [box([20, 20], [10, 10]), red, { ty: 'tr', p: still([0, 0]), a: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) }] },
        box([70, 70], [10, 10]),
        box([70, 70], [4, 4]),
        blue,
      ]),
    ]);
    const d = lottieFrame(a, 0);
    expect(d).toHaveLength(2);
    // Abajo el azul (va último en la lista), arriba el rojo del grupo.
    expect(d[0]!.rgba).toEqual([0, 0, 255, 255]);
    expect(d[0]!.rule).toBe('evenodd');
    // El azul pinta también el cuadrado del grupo (está antes en la lista) y los dos de afuera.
    expect(d[0]!.paths).toHaveLength(3);
    expect(d[1]!.rgba).toEqual([255, 0, 0, 255]);
    expect(d[1]!.paths).toHaveLength(1);
  });

  it('opacidad de capa y grupo; capa fuera de su tiempo no se ve', () => {
    const half = anim([layer([box([0, 0], [10, 10]), red], { o: still(50) })]);
    expect(lottieFrame(half, 0)[0]!.rgba[3]).toBe(128);
    const late = anim([layer([box([0, 0], [10, 10]), red], {}, { ip: 10, op: 20 })]);
    expect(lottieFrame(late, 5)).toHaveLength(0);
    expect(lottieFrame(late, 12)).toHaveLength(1);
  });

  it('capa padre: el hijo se mueve con ella', () => {
    const a = anim([
      { ty: 3, ind: 1, ip: 0, op: 20, ks: { p: still([30, 0]) } },
      { ...layer([box([0, 0], [10, 10]), red], { p: still([10, 10]) }), ind: 2, parent: 1 },
    ]);
    expect(bounds(lottieFrame(a, 0)[0]!)).toEqual({ x0: 35, x1: 45, y0: 5, y1: 15 });
  });

  it('precomposición: sus capas, con su propio tiempo', () => {
    const inner = [layer([box([0, 0], [10, 10]), red], { p: { a: 1, k: [{ t: 0, s: [0, 0] }, { t: 10, s: [10, 0] }] } })];
    const a = anim([{ ty: 0, ind: 1, refId: 'comp', ip: 0, op: 20, st: 5, ks: { p: still([50, 50]) } }], [{ id: 'comp', layers: inner }]);
    // En el fotograma 10 de afuera, la precomposición va en su fotograma 5: x = 5.
    expect(bounds(lottieFrame(a, 10)[0]!).x0).toBeCloseTo(50 + 5 - 5);
  });

  it('elipse, trazado, contorno y sólido', () => {
    const a = anim([
      layer([
        { ty: 'el', p: still([50, 50]), s: still([20, 40]) },
        { ty: 'sh', ks: still({ c: true, v: [[0, 0], [10, 0], [10, 10]], i: [[0, 0], [0, 0], [0, 0]], o: [[0, 0], [0, 0], [0, 0]] }) },
        { ty: 'st', c: still([0, 1, 0, 1]), o: still(100), w: still(4) },
      ]),
      { ty: 1, ind: 2, ip: 0, op: 20, ks: {}, sw: 100, sh: 100, sc: '#2e6bff' },
    ]);
    const d = lottieFrame(a, 0);
    expect(d.map((x) => x.kind)).toEqual(['fill', 'stroke']);
    expect(d[0]!.rgba).toEqual([0x2e, 0x6b, 0xff, 255]);
    expect(d[1]!.width).toBe(4);
    expect(bounds({ paths: [d[1]!.paths[0]!] })).toEqual({ x0: 40, x1: 60, y0: 30, y1: 70 });
  });

  it('el tiempo da la vuelta (loop)', () => {
    const a = anim([]);
    expect(lottieFrameAt(a, 0)).toBe(0);
    expect(lottieFrameAt(a, 1)).toBe(10);
    expect(lottieFrameAt(a, 2.5)).toBeCloseTo(5);
  });
});
