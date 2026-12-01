// Bucle del juego a paso fijo.
//
// En Windows, setInterval no es puntual (resolución de ~15,6 ms y picos con carga):
// pedir 60 por segundo da en la práctica ~28. Por eso la simulación avanza en
// pasos EXACTOS de 1/hz segundos y, cada vez que el temporizador despierta, se
// hacen los pasos que tocan según el tiempo real (acumulador). Resultado: la
// simulación es determinista y va a la velocidad correcta aunque el temporizador
// se atrase. Ver D-008.

export interface LoopStats {
  /** Veces que despertó el temporizador desde el último reporte. */
  wakes: number;
  /** Pasos de simulación hechos desde el último reporte. */
  steps: number;
  /** Intervalo real promedio entre despertares, en ms. */
  avgWakeMs: number;
  /** Intervalo real más largo entre despertares, en ms. */
  maxWakeMs: number;
}

/** Si el proceso se congela, no se recupera más de esto (evita saltos enormes). */
const MAX_CATCHUP_STEPS = 10;

export function startLoop(
  hz: number,
  /** Un paso de simulación de `dt` segundos (siempre 1/hz). */
  onStep: (dt: number, now: number) => void,
  /** Después de los pasos de cada despertar (para mandar la foto una sola vez). */
  onWake: (now: number) => void,
): { stop: () => void; stats: () => LoopStats } {
  const stepMs = 1000 / hz;
  const dt = 1 / hz;
  let last = performance.now();
  let acc = 0;
  let wakes = 0;
  let steps = 0;
  let sum = 0;
  let max = 0;

  const timer = setInterval(() => {
    const t = performance.now();
    const elapsed = t - last;
    last = t;
    wakes++;
    sum += elapsed;
    if (elapsed > max) max = elapsed;

    acc += elapsed;
    let n = Math.floor(acc / stepMs);
    acc -= n * stepMs;
    if (n > MAX_CATCHUP_STEPS) {
      n = MAX_CATCHUP_STEPS;
      acc = 0;
    }
    const now = Date.now();
    for (let i = 0; i < n; i++) onStep(dt, now);
    steps += n;
    onWake(now);
  }, stepMs);

  return {
    stop: () => clearInterval(timer),
    stats: () => {
      const s = { wakes, steps, avgWakeMs: wakes ? sum / wakes : 0, maxWakeMs: max };
      wakes = 0;
      steps = 0;
      sum = 0;
      max = 0;
      return s;
    },
  };
}
