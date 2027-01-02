// DAKART: la carta de la Travesía. Trae toda la tierra, con montañas, agua y alturas, pero no dice por dónde ir: el
// único trazo es el que deja el jugador, y cada hito aparece cuando toca. Arriba va la brújula: rumbo y distancia.

import { axes } from '../../../../packages/games/derrape/physics.ts';
import type { Race } from '../../../../packages/games/derrape/race.ts';
import { bearing } from '../../../../packages/games/derrape/trek.ts';
import { clamp } from '../../../../packages/games/derrape/util.ts';
import { GRID, SIDE, type World } from '../../../../packages/games/derrape/world.ts';

const N = GRID, HALF = SIDE / 2, K = N / SIDE;
const PAPER = [236, 228, 206], INK = '#3b332a', CONTOUR = [150, 104, 66], SEA = [150, 190, 212];
/** Tinta de cada tierra: lo que queda, suelta, costra y monte. */
const INKS: Record<string, readonly (readonly [number, number, number])[]> = {
  travesia: [[222, 160, 122], [232, 205, 142], [246, 236, 232], [188, 204, 150]],
  nevado: [[176, 172, 168], [246, 249, 252], [152, 204, 226], [186, 200, 146]],
  duna: [[208, 172, 136], [238, 214, 160], [246, 240, 230], [188, 204, 150]],
  garganta: [[226, 158, 116], [238, 206, 150], [246, 236, 232], [188, 200, 142]],
  espejo: [[206, 186, 168], [236, 222, 196], [200, 222, 236], [200, 204, 152]],
  verde: [[196, 176, 146], [206, 172, 128], [190, 204, 160], [152, 192, 124]],
  puna: [[214, 188, 166], [230, 212, 180], [220, 138, 124], [220, 208, 140]],
  ceniza: [[128, 118, 118], [196, 186, 180], [238, 110, 50], [176, 178, 140]],
  colores: [[226, 160, 132], [240, 212, 172], [240, 228, 222], [196, 200, 146]],
  glaciar: [[168, 178, 190], [244, 248, 252], [140, 200, 228], [186, 200, 160]],
  otono: [[204, 182, 156], [222, 178, 122], [168, 200, 214], [232, 186, 120]],
  fiordo: [[186, 186, 182], [214, 210, 198], [204, 212, 214], [172, 200, 142]],
  final: [[212, 194, 160], [238, 220, 174], [246, 240, 230], [222, 212, 140]],
  marrojo: [[214, 184, 172], [242, 226, 190], [246, 244, 238], [188, 204, 150]],
  hisma: [[216, 148, 112], [240, 188, 140], [246, 236, 226], [194, 198, 138]],
  ula: [[226, 186, 136], [244, 216, 168], [246, 238, 224], [170, 196, 126]],
  jaibar: [[134, 128, 132], [238, 230, 212], [246, 238, 224], [180, 182, 138]],
  nafud: [[206, 158, 130], [240, 184, 130], [246, 236, 226], [166, 194, 120]],
  tuwaiq: [[232, 212, 176], [244, 220, 172], [248, 244, 234], [200, 204, 142]],
  vacio: [[220, 192, 156], [248, 212, 148], [246, 242, 232], [204, 200, 146]],
  hima: [[198, 158, 132], [232, 200, 154], [246, 236, 226], [188, 196, 146]],
  asir: [[190, 180, 166], [210, 178, 138], [190, 204, 210], [164, 196, 130]],
  tihama: [[190, 170, 152], [240, 214, 168], [246, 244, 238], [190, 202, 136]],
};
/** Una cumbre es lo más alto en este radio (en cuadros de 4 m), y sobresale al menos estos metros. */
const PEAK = 96, RISE = 45;
const sheetOf = (w: number, h = w): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const M = new Float64Array(9);

export class TrekMap {
  private readonly g: CanvasRenderingContext2D;
  private readonly c: CanvasRenderingContext2D;
  private readonly b: CanvasRenderingContext2D;
  private sheet = sheetOf(1);
  private peaks: { x: number; z: number; y: number }[] = [];
  private last: [number, number] = [1e9, 1e9];
  /** Metros recorridos. */
  gone = 0;
  /** El punto que marcó el copiloto. Se borra al llegar. */
  mark: [number, number] | null = null;
  /** La mira con la que se marca, de 0 a 1 sobre la carta grande. */
  aim: [number, number] | null = null;

  constructor(private readonly small: HTMLCanvasElement, private readonly strip: HTMLCanvasElement, private readonly big: HTMLCanvasElement) {
    this.g = small.getContext('2d')!;
    this.c = strip.getContext('2d')!;
    this.b = big.getContext('2d')!;
  }
  free(): void {
    this.sheet = sheetOf(1);
    this.peaks = [];
  }
  /** Norte arriba, así que las dos direcciones del mundo van al revés. */
  private at(x: number, z: number): [number, number] {
    return [(HALF - x) * K, (HALF - z) * K];
  }

  build(w: World): void {
    const full = sheetOf(N), g = full.getContext('2d')!, img = g.createImageData(N, N), d = img.data, h = w.height, kind = w.kind, [RED, ...TINT] = INKS[w.land] ?? INKS.travesia!, low = Math.max(0, w.waterY);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const c = z * N + x, o = ((N - 1 - z) * N + N - 1 - x) * 4, y = h[c]!, e = h[z * N + Math.min(N - 1, x + 1)]!, f = h[Math.min(N - 1, z + 1) * N + x]!;
      // Sombra de cerro con la luz desde arriba a la izquierda, como en las cartas de papel. Lo alto, más tostado.
      const x0 = Math.max(0, x - 3), x1 = Math.min(N - 1, x + 3), z0 = Math.max(0, z - 3), z1 = Math.min(N - 1, z + 3), wet = y < w.waterY;
      const shade = clamp(1 - ((h[z * N + x1]! - h[z * N + x0]!) + (h[z1 * N + x]! - h[z0 * N + x]!)) * 0.026, 0.45, 1.16) * (1 - clamp((y - low) / 420, 0, 1) * (w.land === 'nevado' || w.land === 'glaciar' ? 0 : 0.16));
      // Curvas de nivel cada 10 m, y más gruesas cada 50.
      const hi = Math.max(y, e, f), lo = Math.min(y, e, f), steep = hi - lo > 6, line = wet ? 0 : Math.floor(hi / 50) !== Math.floor(lo / 50) ? 0.75 : !steep && Math.floor(hi / 10) !== Math.floor(lo / 10) ? 0.3 : 0;
      for (let i = 0; i < 3; i++) {
        let v = RED![i]!;
        for (let q = 0; q < 3; q++) v += (TINT[q]![i]! - v) * (kind[c * 4 + q]! / 255);
        v = wet ? SEA[i]! * (1 + Math.max(y, -14) * 0.012) : (PAPER[i]! * 0.35 + v * 0.65) * shade;
        d[o + i] = v + (CONTOUR[i]! - v) * line;
      }
      d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this.sheet = full;
    this.peaks = summits(w);
    this.last = [1e9, 1e9];
    this.gone = 0;
    this.mark = this.aim = null;
  }

  private follow(r: Race): void {
    const c = r.racers[0]!.car, [ax, az] = this.last;
    if (Math.hypot(c.x - ax, c.z - az) < 28) return;
    if (ax < 1e8) {
      const g = this.sheet.getContext('2d')!, a = this.at(ax, az), b = this.at(c.x, c.z);
      // La ruta propia, en rojo; un regreso a lugar firme no se une.
      if (Math.hypot(c.x - ax, c.z - az) < 90) { this.gone += Math.hypot(c.x - ax, c.z - az); g.strokeStyle = '#c8281e'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    }
    this.last = [c.x, c.z];
  }

  /** Dibuja la carta con el centro en un punto. `per` = píxeles por metro. */
  private paint(g: CanvasRenderingContext2D, S: number, cx: number, cz: number, per: number, r: Race, all: boolean): void {
    const k = r.trek!, w = r.track.world!, me = r.racers[0]!.car, X = (x: number): number => S / 2 - (x - cx) * per, Y = (z: number): number => S / 2 - (z - cz) * per;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = `rgb(${PAPER.join()})`;
    g.fillRect(0, 0, S, S);
    const [mx, my] = this.at(cx, cz), z = per / K;
    g.imageSmoothingEnabled = true;
    g.setTransform(z, 0, 0, z, S / 2 - mx * z, S / 2 - my * z);
    g.drawImage(this.sheet, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // Cuadrícula de un kilómetro.
    g.strokeStyle = 'rgba(60,90,120,.3)'; g.lineWidth = 1;
    g.beginPath();
    for (let m = -4000; m <= 4000; m += 1000) { g.moveTo(X(m), 0); g.lineTo(X(m), S); g.moveTo(0, Y(m)); g.lineTo(S, Y(m)); }
    g.stroke();
    const big = all ? 1.35 : 1;
    // Cumbres, con su altura en la carta grande.
    g.font = "600 15px 'IBM Plex Mono', monospace"; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (const p of this.peaks) {
      const x = X(p.x), y = Y(p.z);
      if (x < -20 || y < -20 || x > S + 20 || y > S + 20) continue;
      g.fillStyle = INK;
      g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y + 4); g.lineTo(x - 6, y + 4); g.closePath(); g.fill();
      if (!all) continue;
      g.lineWidth = 4; g.strokeStyle = 'rgba(244,238,222,.75)'; g.strokeText(String(Math.round(p.y)), x + 10, y); g.fillText(String(Math.round(p.y)), x + 10, y);
    }
    w.hitos.forEach((h, n) => {
      const x = X(h.x), y = Y(h.z);
      if (n < k.next) {
        g.fillStyle = '#c8281e'; g.strokeStyle = '#fff'; g.lineWidth = 2 * big;
        g.beginPath(); g.moveTo(x, y - 11 * big); g.lineTo(x + 9 * big, y + 6 * big); g.lineTo(x - 9 * big, y + 6 * big); g.closePath(); g.stroke(); g.fill();
      } else if (n === k.next) {
        g.strokeStyle = '#c8281e'; g.lineWidth = 2.6 * big; g.setLineDash([7, 5]);
        g.beginPath(); g.arc(x, y, 15 * big, 0, 7); g.stroke(); g.setLineDash([]);
      } else return;
      if (!all) return;
      g.font = "700 19px 'IBM Plex Mono', monospace"; g.textBaseline = 'middle'; g.textAlign = x > S * 0.72 ? 'right' : 'left';
      const tx = x + (x > S * 0.72 ? -26 : 26);
      g.lineWidth = 5; g.strokeStyle = 'rgba(244,238,222,.9)'; g.strokeText(h.name, tx, y); g.fillStyle = INK; g.fillText(h.name, tx, y);
    });
    // De los rivales solo se sabe si están cerca: como el polvo que se ve en el horizonte. A los amigos se les ve siempre, con su nombre.
    r.racers.forEach((a, n) => { if (n && !a.out && (a.id !== undefined || Math.hypot(a.car.x - me.x, a.car.z - me.z) < 900)) { g.fillStyle = a.sos ? '#e4572e' : '#2e6bff'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(X(a.car.x), Y(a.car.z), 6 * big, 0, 7); g.fill(); g.stroke(); if (a.id !== undefined) { g.font = `700 ${all ? 19 : 15}px 'IBM Plex Mono', monospace`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgba(244,238,222,.9)'; g.strokeText(a.name, X(a.car.x) + 10 * big, Y(a.car.z)); g.fillStyle = INK; g.fillText(a.name, X(a.car.x) + 10 * big, Y(a.car.z)); } } });
    if (this.mark) this.pin(g, X(this.mark[0]), Y(this.mark[1]), big);
    if (all && this.aim) {
      const x = this.aim[0] * S, y = this.aim[1] * S;
      g.strokeStyle = INK; g.lineWidth = 3;
      g.beginPath(); g.arc(x, y, 20, 0, 7);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { g.moveTo(x + a * 10, y + b * 10); g.lineTo(x + a * 34, y + b * 34); }
      g.stroke();
    }
    axes(me, M);
    g.save();
    g.translate(X(me.x), Y(me.z));
    g.rotate(-Math.atan2(M[6]!, M[8]!));
    g.scale(big, big);
    g.fillStyle = '#ff2d55'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 6); g.lineTo(-10, 11); g.closePath(); g.stroke(); g.fill();
    g.restore();
  }

  /** El banderín de la marca. */
  private pin(g: CanvasRenderingContext2D, x: number, y: number, k: number): void {
    g.fillStyle = '#f5a623'; g.strokeStyle = '#1a1210'; g.lineWidth = 2.4 * k; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 26 * k); g.lineTo(x + 19 * k, y - 19 * k); g.lineTo(x, y - 12 * k); g.fill(); g.stroke();
    g.beginPath(); g.arc(x, y, 3.4 * k, 0, 7); g.fill(); g.stroke();
  }
  /** Qué punto del mundo queda en ese lugar de la carta grande, de 0 a 1. */
  spot(u: number, v: number): [number, number] { return [(0.5 - u) * SIDE, (0.5 - v) * SIDE]; }

  /** La carta entera para la apertura: las rutas conocidas se van trazando y los hitos aparecen al pasar por ellos. `k` va de 0 a 1. */
  tour(canvas: HTMLCanvasElement, r: Race, k: number): void {
    const g = canvas.getContext('2d')!, S = canvas.width, z = S / N, p = (x: number, y: number): [number, number] => { const [a, b] = this.at(x, y); return [a * z, b * z]; };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(this.sheet, 0, 0, S, S);
    g.lineJoin = g.lineCap = 'round';
    for (const [i, t] of [...(r.track.ways ?? []), r.track].entries()) {
      const main = t === r.track, end = Math.floor((t.n - 1) * k);
      g.beginPath();
      for (let j = 0; j <= end; j += 6) g.lineTo(...p(t.x[j]!, t.z[j]!));
      g.lineTo(...p(t.x[end]!, t.z[end]!));
      g.setLineDash(main ? [] : [10, 9]); g.lineDashOffset = i * 5;
      g.strokeStyle = main ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.6)'; g.lineWidth = main ? 9 : 6; g.stroke();
      g.strokeStyle = main ? '#c8281e' : '#8a5a2c'; g.lineWidth = main ? 5 : 3; g.stroke();
    }
    g.setLineDash([]);
    g.font = "700 25px 'IBM Plex Mono', monospace"; g.textBaseline = 'middle';
    const mark = (x: number, y: number, name: string, last: boolean): void => {
      const [a, b] = p(x, y), left = a > S * 0.66;
      g.fillStyle = last ? '#c8281e' : INK; g.strokeStyle = '#fff'; g.lineWidth = 4;
      g.beginPath(); g.arc(a, b, last ? 13 : 9, 0, 7); g.stroke(); g.fill();
      g.textAlign = left ? 'right' : 'left'; g.lineWidth = 7; g.strokeStyle = 'rgba(244,238,222,.92)';
      g.strokeText(name, a + (left ? -20 : 20), b); g.fillStyle = INK; g.fillText(name, a + (left ? -20 : 20), b);
    };
    mark(r.track.x[0]!, r.track.z[0]!, 'Salida', false);
    r.track.world!.hitos.forEach((h, i, l) => { if (r.track.marks![i]! <= k * r.track.length + 1 || k >= 1) mark(h.x, h.z, h.name, i === l.length - 1); });
  }

  /** La carta de la transmisión: la ruta entera y dónde va cada carro. `now`: el que se estaba viendo. */
  air(canvas: HTMLCanvasElement, r: Race, now: number): void {
    this.tour(canvas, r, 1);
    const g = canvas.getContext('2d')!, z = canvas.width / N;
    r.racers.forEach((a, n) => {
      if (a.out) return;
      const [x, y] = this.at(a.car.x, a.car.z), me = n === now;
      g.fillStyle = me ? '#f5a623' : '#2e6bff'; g.strokeStyle = '#fff'; g.lineWidth = 5;
      g.beginPath(); g.arc(x * z, y * z, me ? 17 : 12, 0, 7); g.stroke(); g.fill();
    });
  }

  draw(r: Race, open: boolean): void {
    this.follow(r);
    const c = r.racers[0]!.car, S = this.small.width;
    if (this.mark && Math.hypot(this.mark[0] - c.x, this.mark[1] - c.z) < 45) this.mark = null;
    if (!open) this.paint(this.g, S, c.x, c.z, S / 1500, r, false);
    else {
      const T = this.big.width;
      this.paint(this.b, T, 0, 0, T / SIDE, r, true);
    }
    this.compass(r);
  }

  /** Cinta de rumbos: 120 grados a la vista. La marca roja es el hito que sigue. */
  private compass(r: Race): void {
    const { c: g, strip } = this, W = strip.width, H = strip.height, car = r.racers[0]!.car, h = r.track.world!.hitos[r.trek!.next];
    axes(car, M);
    const cap = ((-Math.atan2(M[6]!, M[8]!) * 180) / Math.PI + 360) % 360, per = W / 120;
    g.clearRect(0, 0, W, H);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (let a = Math.ceil((cap - 62) / 5) * 5; a <= cap + 62; a += 5) {
      const x = W / 2 + (a - cap) * per, q = ((a % 360) + 360) % 360, main = q % 45 === 0, mid = q % 15 === 0, fade = 1 - Math.abs(a - cap) / 62;
      g.globalAlpha = clamp(fade * 1.8, 0, 1);
      g.fillStyle = '#fff';
      g.fillRect(x - 1, H - (main ? 20 : mid ? 14 : 8), 2, main ? 20 : mid ? 14 : 8);
      if (main) { g.font = "800 25px 'Unbounded', sans-serif"; g.fillText(['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][q / 45]!, x, H - 27); }
      else if (mid) { g.font = "500 17px 'IBM Plex Mono', monospace"; g.fillText(String(q).padStart(3, '0'), x, H - 25); }
    }
    g.globalAlpha = 1;
    g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(W / 2, 13); g.lineTo(W / 2 - 8, 0); g.lineTo(W / 2 + 8, 0); g.fill();
    if (this.mark) {
      const to = bearing(car.x, car.z, ...this.mark), off = ((to.cap - cap + 540) % 360) - 180;
      this.pin(g, W / 2 + clamp(off, -58, 58) * per, H - 4, 1.5);
    }
    if (!h) return;
    const to = bearing(car.x, car.z, h.x, h.z), off = ((to.cap - cap + 540) % 360) - 180, x = W / 2 + clamp(off, -57, 57) * per;
    g.fillStyle = '#ff2d55';
    g.beginPath();
    // Si queda por fuera de la cinta, la marca es una flecha hacia ese lado.
    if (Math.abs(off) > 57) { const s = Math.sign(off); g.moveTo(x + s * 14, H / 2); g.lineTo(x - s * 6, H / 2 - 16); g.lineTo(x - s * 6, H / 2 + 16); }
    else { g.moveTo(x, H - 1); g.lineTo(x + 11, H - 19); g.lineTo(x, H - 37); g.lineTo(x - 11, H - 19); }
    g.fill();
  }
}
/** Las cumbres del mundo: lo más alto de su vecindad y que de verdad sobresale. */
function summits(w: World): { x: number; z: number; y: number }[] {
  const h = w.height, out: { x: number; z: number; y: number }[] = [], step = 8, q = PEAK / step, n = N / step, low = new Float32Array(n * n);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) low[z * n + x] = h[z * step * N + x * step]!;
  for (let z = 6; z < n - 6; z++) for (let x = 6; x < n - 6; x++) {
    const y = low[z * n + x]!;
    let top = true, sum = 0, count = 0;
    for (let b = -q; b <= q && top; b++) for (let a = -q; a <= q; a++) {
      const X = x + a, Z = z + b;
      if ((!a && !b) || X < 0 || Z < 0 || X >= n || Z >= n) continue;
      const v = low[Z * n + X]!;
      if (v > y || (v === y && (b < 0 || (!b && a < 0)))) { top = false; break; }
      sum += v; count++;
    }
    if (top && y - sum / count > RISE) out.push({ x: x * step * (SIDE / N) - HALF, z: z * step * (SIDE / N) - HALF, y });
  }
  return out;
}
/** Lo que se lee debajo de la brújula, como en un libro de ruta. */
export function heading(r: Race): string {
  const c = r.racers[0]!.car, h = r.track.world!.hitos[r.trek!.next];
  if (!h) return 'Meta';
  const { cap, far } = bearing(c.x, c.z, h.x, h.z);
  return `${h.name} · rumbo ${String(Math.round(cap) % 360).padStart(3, '0')} · ${far > 950 ? `${(far / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(far / 10) * 10} m`}`;
}
