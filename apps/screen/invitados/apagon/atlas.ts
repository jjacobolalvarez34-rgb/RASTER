// APAGÓN: los letreros de la ciudad. Doce marcas inventadas y seis tableros de precios, dibujados por código en una sola imagen.
type Brand = readonly [name: string, back: string, ink: string];
export const BRANDS: readonly Brand[] = [
  ['NUBRA', '#0d1a1c', '#7df3e1'], ['ORVEX', '#e8411c', '#fff3e6'], ['TULMA', '#f1ece0', '#b3161d'], ['KAIRÓ', '#17081a', '#ff4fb0'],
  ['ZENIK', '#0b120b', '#9dff5a'], ['MERKAL', '#ffb21f', '#1a1206'], ['AQUANOR', '#0a2038', '#6fc3ff'], ['FERRUM-7', '#171310', '#ff8a3c'],
  ['LUZARI', '#fff4dc', '#1c1a18'], ['BANCORA', '#0f3b2e', '#e9d9a2'], ['PANTERO', '#0c0c0e', '#ff3b30'], ['VÍA NUEVE', '#5a1230', '#ffd0dd'],
];
const BOARDS = [['ORV +4,2', 'ZNK +1,8'], ['COBRE −0,6', 'AGUA +2,1'], ['MRK +3,3', 'FRM −1,2'], ['NUB +5,0', 'BNC +0,4'], ['PAN −2,7', 'KAI +6,1'], ['VIA +0,9', 'LUZ −0,3']];

function icon(x: CanvasRenderingContext2D, i: number, X: number, Y: number, c: string, f: string): void {
  x.save(); x.translate(X, Y); x.fillStyle = x.strokeStyle = c; x.lineWidth = 9;
  const R = (a: number, b: number, w: number, h: number): void => x.fillRect(a, b, w, h);
  const P = (...p: number[]): void => { x.beginPath(); for (let k = 0; k < p.length; k += 2) x.lineTo(p[k]!, p[k + 1]!); x.closePath(); x.fill(); };
  const all: (() => void)[] = [
    () => { R(-32, 4, 64, 20); R(-20, -14, 36, 20); R(2, -26, 22, 20); },
    () => { P(-34, 28, 0, -32, 34, 28); x.fillStyle = f; P(-13, 28, 0, 2, 13, 28); },
    () => { for (let k = 0; k < 4; k++) R(-30 + k * 17, -28 + k * 6, 10, 56 - k * 12); },
    () => { P(-20, -30, 32, 0, -20, 30); x.fillStyle = f; R(-8, -6, 12, 12); },
    () => P(6, -34, -24, 6, -2, 6, -8, 34, 24, -8, 2, -8),
    () => { R(-30, -24, 60, 14); R(-24, -4, 48, 30); x.fillStyle = f; R(-8, 6, 16, 20); },
    () => { for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) R(-32 + j * 17, -22 + k * 19 + (j % 2) * 7, 17, 8); },
    () => { R(-32, -28, 64, 13); R(-7, -28, 14, 56); R(-32, 15, 64, 13); },
    () => { for (let k = 0; k < 8; k++) { x.save(); x.rotate((k * Math.PI) / 4); R(-4, -34, 8, 18); x.restore(); } R(-10, -10, 20, 20); },
    () => { R(-32, 20, 64, 10); P(-34, -10, 0, -32, 34, -10); for (let k = 0; k < 4; k++) R(-28 + k * 16, -6, 8, 22); },
    () => { x.strokeRect(-26, -28, 52, 56); R(-14, -6, 28, 8); R(-4, -16, 8, 28); },
    () => { R(-32, -20, 44, 9); R(-12, -4, 44, 9); R(-32, 12, 44, 9); },
  ];
  all[i]!(); x.restore();
}
export function drawAtlas(): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1280;
  const x = c.getContext('2d')!; x.textBaseline = 'middle';
  BRANDS.forEach(([t, f, a], k) => {
    const X = (k % 2) * 512, Y = (k >> 1) * 128;
    x.fillStyle = f; x.fillRect(X, Y, 512, 128); x.strokeStyle = a; x.lineWidth = 5;
    if (k % 3 === 0) x.strokeRect(X + 9, Y + 9, 494, 110);
    icon(x, k, X + 66, Y + 64, a, f); x.fillStyle = a; x.font = '700 80px Archivo, Arial, sans-serif';
    const w = x.measureText(t).width; x.save(); x.translate(X + 120, Y + 69); x.scale(Math.min(1.25, 366 / w), 1); x.fillText(t, 0, 0); x.restore();
  });
  BOARDS.forEach((p, k) => {
    const X = (k % 2) * 512, Y = 768 + (k >> 1) * 128; x.fillStyle = '#050807'; x.fillRect(X, Y, 512, 128); x.font = '600 54px Archivo, Arial, sans-serif';
    p.forEach((t, j) => { x.fillStyle = t.includes('−') ? '#ff3524' : '#48f08c'; x.fillText(t, X + 14 + j * 20, Y + 36 + j * 58, 480); });
  });
  return c;
}
