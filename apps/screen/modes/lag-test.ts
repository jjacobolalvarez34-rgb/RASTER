// Prueba de retraso (pedido del dueño: "mucho retraso con el celular conectado al proyector").
// Un reloj en milisegundos y un cuadro que salta de lado con cada botón (celular, mando o teclado):
// se filma el celular y la pared en la misma toma y se cuentan los cuadros entre el toque y el salto.
// Además muestra lo que RASTER mide por su lado (cuánto tarda en dibujar y la ida y vuelta con el
// servidor), para saber si el retraso está aquí o en el cable y el proyector. Guía:
// docs/producto/GUIA-PROYECTOR.md.
//
// Reglas de calma (D-054): nada destella; el cuadro cambia de lugar, no de luz.

/** Promedio y peor de una lista de tiempos (ms). */
export function frameStats(durations: readonly number[]): { avg: number; worst: number; fps: number } {
  if (!durations.length) return { avg: 0, worst: 0, fps: 0 };
  const sum = durations.reduce((a, b) => a + b, 0);
  const avg = sum / durations.length;
  return { avg, worst: Math.max(...durations), fps: avg > 0 ? 1000 / avg : 0 };
}

export interface LagTestOptions {
  /** Ida y vuelta con el servidor: llama a `done` cuando el servidor responde. */
  ping: (done: () => void) => void;
  /** Se cerró (Esc, B o el botón). */
  onClose: () => void;
}

export class LagTest {
  readonly el: HTMLElement;
  private readonly box: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly countEl: HTMLElement;
  private readonly whoEl: HTMLElement;
  private readonly drawEl: HTMLElement;
  private readonly netEl: HTMLElement;
  private side = 0;
  private presses = 0;
  private raf = 0;
  private pingTimer = 0;
  private lastFrame = 0;
  private frames: number[] = [];
  private nextStats = 0;
  private net: number[] = [];

  constructor(parent: HTMLElement, private readonly opts: LagTestOptions) {
    this.el = document.createElement('section');
    this.el.className = 'lagtest';
    this.el.hidden = true;
    this.el.dataset.testid = 'lagtest';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Prueba de retraso');
    this.el.innerHTML = `<header class="lagtest-head">
        <p class="lagtest-kicker">RASTER · Prueba de retraso</p>
        <button type="button" class="lagtest-x" data-act="close">Salir (Esc o B)</button>
      </header>
      <p class="lagtest-help">Aprieta cualquier botón del celular, del mando o del teclado: el cuadro salta de lado. Filma el celular y la pared juntos (en cámara lenta, si se puede) y cuenta los cuadros del video entre el toque y el salto.</p>
      <div class="lagtest-stage"><div class="lagtest-box" data-testid="lagtest-box"></div></div>
      <p class="lagtest-clock" aria-hidden="true">00000</p>
      <dl class="lagtest-stats">
        <div><dt>Toques</dt><dd data-k="count" data-testid="lagtest-count">0</dd></div>
        <div><dt>Último</dt><dd data-k="who">—</dd></div>
        <div><dt>RASTER dibuja</dt><dd data-k="draw">…</dd></div>
        <div><dt>Servidor (ida y vuelta)</dt><dd data-k="net">…</dd></div>
      </dl>`;
    parent.append(this.el);
    this.box = this.el.querySelector('.lagtest-box')!;
    this.clock = this.el.querySelector('.lagtest-clock')!;
    this.countEl = this.el.querySelector('[data-k="count"]')!;
    this.whoEl = this.el.querySelector('[data-k="who"]')!;
    this.drawEl = this.el.querySelector('[data-k="draw"]')!;
    this.netEl = this.el.querySelector('[data-k="net"]')!;
    this.el.querySelector('[data-act="close"]')!.addEventListener('click', () => this.close());
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(): void {
    if (this.isOpen) return;
    this.el.hidden = false;
    this.presses = 0;
    this.countEl.textContent = '0';
    this.whoEl.textContent = '—';
    this.frames = [];
    this.net = [];
    this.lastFrame = 0;
    this.nextStats = performance.now() + 500;
    const loop = (now: number) => {
      if (this.lastFrame) {
        this.frames.push(now - this.lastFrame);
        if (this.frames.length > 120) this.frames.shift();
      }
      this.lastFrame = now;
      this.clock.textContent = String(Math.floor(now) % 100000).padStart(5, '0');
      if (now >= this.nextStats) {
        this.nextStats = now + 500;
        const s = frameStats(this.frames);
        this.drawEl.textContent = s.fps ? `${Math.round(s.fps)} cuadros/s · ${s.avg.toFixed(1)} ms (peor ${Math.round(s.worst)} ms)` : '…';
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    const tick = () => {
      const t0 = performance.now();
      this.opts.ping(() => {
        this.net.push(performance.now() - t0);
        if (this.net.length > 10) this.net.shift();
        const sorted = [...this.net].sort((a, b) => a - b);
        this.netEl.textContent = `${Math.round(sorted[Math.floor(sorted.length / 2)]!)} ms`;
      });
    };
    tick();
    this.pingTimer = window.setInterval(tick, 1000);
  }

  close(): void {
    if (!this.isOpen) return;
    this.el.hidden = true;
    cancelAnimationFrame(this.raf);
    clearInterval(this.pingTimer);
    this.opts.onClose();
  }

  /** Se apretó un botón: el cuadro salta al otro lado. `who` dice de dónde vino ("Celular de Ana"). */
  hit(who: string): void {
    if (!this.isOpen) return;
    this.side = 1 - this.side;
    this.box.classList.toggle('is-right', this.side === 1);
    this.presses++;
    this.countEl.textContent = String(this.presses);
    this.whoEl.textContent = who;
  }
}
