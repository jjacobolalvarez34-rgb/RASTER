// DERRAPE: la carta de la Travesía. Empieza en blanco y se dibuja sola con lo que el jugador recorre; al
// llegar a un hito aparece toda la tierra de alrededor. Arriba va la brújula, que solo da rumbo y distancia.

import { axes } from '../../../../packages/games/derrape/physics.ts';
import type { Race } from '../../../../packages/games/derrape/race.ts';
import { bearing } from '../../../../packages/games/derrape/trek.ts';
import { clamp } from '../../../../packages/games/derrape/util.ts';
import { GRID, SIDE, type World } from '../../../../packages/games/derrape/world.ts';

const N = GRID, HALF = SIDE / 2, K = N / SIDE;
const PAPER = [236, 228, 206], INK = '#3b332a', CONTOUR = [150, 104, 66], SEA = [150, 190, 212];
/** Tinta de cada tierra: arena, sal, páramo. Sin nada es tierra roja. */
const TINT = [[232, 205, 142], [246, 236, 232], [188, 204, 150]] as const, RED = [222, 160, 122];
/** Metros que se descubren alrededor del carro y alrededor de un hito. */
const SIGHT = 170, SURVEY = 950;
const sheetOf = (w: number, h = w): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const M = new Float64Array(9);

export class TrekMap {
  private readonly g: CanvasRenderingContext2D;
  private readonly c: CanvasRenderingContext2D;
  private readonly b: CanvasRenderingContext2D;
  /** La carta completa (escondida) y lo que ya se dibujó de ella. */
  private full: HTMLCanvasElement | null = null;
  private shown = sheetOf(1);
  private last: [number, number] = [1e9, 1e9];
  /** Parte del mundo que ya está en la carta, de 0 a 1. */
  known = 0;
  private readonly seen = new Uint8Array(64 * 64);

  constructor(private readonly small: HTMLCanvasElement, private readonly strip: HTMLCanvasElement, private readonly big: HTMLCanvasElement) {
    this.g = small.getContext('2d')!;
    this.c = strip.getContext('2d')!;
    this.b = big.getContext('2d')!;
  }
  free(): void {
    this.full = null;
    this.shown = sheetOf(1);
  }
  /** Norte arriba, así que las dos direcciones del mundo van al revés. */
  private at(x: number, z: number): [number, number] {
    return [(HALF - x) * K, (HALF - z) * K];
  }

  build(w: World): void {
    const full = sheetOf(N), g = full.getContext('2d')!, img = g.createImageData(N, N), d = img.data, h = w.height, kind = w.kind;
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const c = z * N + x, o = ((N - 1 - z) * N + N - 1 - x) * 4, y = h[c]!, e = h[z * N + Math.min(N - 1, x + 1)]!, f = h[Math.min(N - 1, z + 1) * N + x]!;
      const dx = e - y, dz = f - y, wet = y < w.waterY, shade = clamp(1 + (dx - dz) * 0.09, 0.66, 1.12);
      // Curvas de nivel cada 10 m, y más gruesas cada 50.
      const hi = Math.max(y, e, f), lo = Math.min(y, e, f), steep = hi - lo > 6, line = wet ? 0 : Math.floor(hi / 50) !== Math.floor(lo / 50) ? 0.75 : !steep && Math.floor(hi / 10) !== Math.floor(lo / 10) ? 0.3 : 0;
      for (let i = 0; i < 3; i++) {
        let v = RED[i]!;
        for (let q = 0; q < 3; q++) v += (TINT[q]![i]! - v) * (kind[c * 4 + q]! / 255);
        v = wet ? SEA[i]! * (1 + Math.max(y, -14) * 0.012) : (PAPER[i]! * 0.35 + v * 0.65) * shade;
        d[o + i] = v + (CONTOUR[i]! - v) * line;
      }
      d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    this.full = full;
    this.shown = sheetOf(N);
    this.last = [1e9, 1e9];
    this.known = 0;
    this.seen.fill(0);
  }

  /** Pasa a la carta visible un círculo de la completa, con el borde deshecho. */
  private reveal(x: number, z: number, r: number): void {
    if (!this.full) return;
    const [mx, my] = this.at(x, z), R = Math.ceil(r * K), t = sheetOf(R * 2), g = t.getContext('2d')!, fade = g.createRadialGradient(R, R, R * 0.55, R, R, R);
    g.drawImage(this.full, -Math.round(mx - R), -Math.round(my - R));
    fade.addColorStop(0, '#000'); fade.addColorStop(1, '#0000');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = fade;
    g.fillRect(0, 0, R * 2, R * 2);
    this.shown.getContext('2d')!.drawImage(t, Math.round(mx - R), Math.round(my - R));
    const cell = SIDE / 64;
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) if (!this.seen[j * 64 + i] && Math.hypot((i + 0.5) * cell - HALF - x, (j + 0.5) * cell - HALF - z) < r * 0.8 + cell * 0.4) { this.seen[j * 64 + i] = 1; this.known += 1 / 4096; }
  }
  /** Al llegar a un hito se levanta el plano de toda la zona. */
  survey(x: number, z: number): void {
    this.reveal(x, z, SURVEY);
  }
  private follow(r: Race): void {
    const c = r.racers[0]!.car, [ax, az] = this.last;
    if (Math.hypot(c.x - ax, c.z - az) < 28) return;
    this.reveal(c.x, c.z, SIGHT);
    if (ax < 1e8) {
      const g = this.shown.getContext('2d')!, a = this.at(ax, az), b = this.at(c.x, c.z);
      // La ruta propia, en rojo; un regreso a lugar firme no se une.
      if (Math.hypot(c.x - ax, c.z - az) < 90) { g.strokeStyle = '#c8281e'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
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
    g.drawImage(this.shown, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // Cuadrícula de un kilómetro: es lo único impreso en el papel.
    g.strokeStyle = 'rgba(60,90,120,.3)'; g.lineWidth = 1;
    g.beginPath();
    for (let m = -4000; m <= 4000; m += 1000) { g.moveTo(X(m), 0); g.lineTo(X(m), S); g.moveTo(0, Y(m)); g.lineTo(S, Y(m)); }
    g.stroke();
    const big = all ? 1.35 : 1;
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
    // De los rivales solo se sabe si están cerca: como el polvo que se ve en el horizonte.
    r.racers.forEach((a, n) => { if (n && !a.out && Math.hypot(a.car.x - me.x, a.car.z - me.z) < 900) { g.fillStyle = '#2e6bff'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(X(a.car.x), Y(a.car.z), 6 * big, 0, 7); g.fill(); g.stroke(); } });
    axes(me, M);
    g.save();
    g.translate(X(me.x), Y(me.z));
    g.rotate(-Math.atan2(M[6]!, M[8]!));
    g.scale(big, big);
    g.fillStyle = '#ff2d55'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 6); g.lineTo(-10, 11); g.closePath(); g.stroke(); g.fill();
    g.restore();
  }

  draw(r: Race, open: boolean): void {
    this.follow(r);
    const c = r.racers[0]!.car, S = this.small.width;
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
/** Lo que se lee debajo de la brújula, como en un libro de ruta. */
export function heading(r: Race): string {
  const c = r.racers[0]!.car, h = r.track.world!.hitos[r.trek!.next];
  if (!h) return 'Meta';
  const { cap, far } = bearing(c.x, c.z, h.x, h.z);
  return `${h.name} · rumbo ${String(Math.round(cap) % 360).padStart(3, '0')} · ${far > 950 ? `${(far / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(far / 10) * 10} m`}`;
}
