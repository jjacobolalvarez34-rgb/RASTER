// Resolución automática: baja el tamaño del dibujo solo si es la tarjeta la que no alcanza, y lo devuelve
// apenas puede. Un tirón suelto (un golpe, otro programa) no cuenta.

/** Lo que dura cada medida (ms). */
const WINDOW = 1500;
/** Por debajo de esta parte de la pantalla se ven los cuadritos: la automática no pasa de aquí. */
const LEAST = 0.55;

export class Pace {
  scale = 1;
  /** Promedio de la última medida, sin los tirones sueltos (ms por cuadro). */
  mean = 16;
  private readonly ms: number[] = [];
  private spent = 0;
  private waits = 0;
  private slow = 0;
  private fine = 0;
  /** Medidas que faltan para volver a intentar subir, y cuántas esperar si vuelve a fallar. */
  private rest = 0;
  private wait = 8;
  private since = 99;

  /** Vuelve a empezar con la calidad `base` (la parte de la pantalla que dibuja). */
  reset(): void { this.scale = 1; this.clear(); this.slow = this.fine = this.rest = 0; this.wait = 8; this.since = 99; }
  /** En la última medida al equipo le sobraba. */
  get easy(): boolean { return this.scale === 1 && this.mean < 21; }
  clear(): void { this.ms.length = 0; this.spent = this.waits = 0; }

  /**
   * Un cuadro más. `waited`: hubo que esperar a la tarjeta. Devuelve si terminó una medida y, cuando ya no hay
   * más tamaño que quitar y sigue muy lento, 'menos' para pasar a una calidad más liviana.
   */
  feed(ms: number, waited: boolean, base: number): '' | 'medida' | 'menos' {
    this.ms.push(ms);
    this.spent += ms;
    if (waited) this.waits++;
    if (this.spent < WINDOW) return '';
    const sorted = [...this.ms].sort((a, b) => a - b), mid = sorted[sorted.length >> 1]!, calm = sorted.filter((v) => v <= mid * 2.5);
    this.mean = calm.reduce((a, b) => a + b, 0) / calm.length;
    const gpu = this.waits / this.ms.length, floor = Math.min(1, Math.max(0.7, LEAST / base));
    this.clear();
    this.since++;
    if (this.rest > 0) this.rest--;
    const late = this.mean > 30 && gpu > 0.4;
    this.slow = late ? this.slow + 1 : 0;
    this.fine = !late && (this.mean < 21 || gpu < 0.15) ? this.fine + 1 : 0;
    if (this.slow >= 2) {
      // Si se cayó recién subida, la próxima se demora el doble en volver a probar.
      if (this.since <= 6) { this.rest = this.wait; this.wait = Math.min(64, this.wait * 2); this.since = 99; }
      if (this.scale > floor + 0.01) { this.scale = Math.max(floor, this.scale - 0.1); this.slow = 0; }
      else if (this.mean > 40 && this.slow >= 4) { this.slow = 0; return 'menos'; }
    } else if (this.fine >= 2 && this.rest === 0 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.1);
      this.fine = 0;
      this.since = 0;
    }
    return 'medida';
  }
}

/**
 * Con qué calidad sale la próxima carrera. Cada salida vuelve a probar la mejor; si ya quedó corta dos veces se queda en la
 * que iba, y sube de a una cuando sobra: un rato de calor no puede dejar el juego feo hasta cerrarlo.
 */
export function nextTry<T>(order: readonly T[], best: T, now: T, drops: number, easy: boolean): T {
  return drops < 2 ? best : easy ? order[Math.min(order.indexOf(best), order.indexOf(now) + 1)]! : now;
}

/** ¿El equipo alcanza a calcular el sonido? Si no, el reloj del sonido se queda atrás del de verdad, y cada hueco es un chasquido. */
export class Ear {
  private low = Infinity;
  private was = Infinity;
  private since = 0;
  private strikes = 0;
  /** Con la hora de verdad y la del sonido, en milisegundos. Devuelve si toca aligerarlo: tres segundos malos seguidos, o casi. */
  feed(now: number, heard: number): boolean {
    this.low = Math.min(this.low, now - heard);
    if (now - this.since < 1000) return false;
    // Un segundo larguísimo es la página dormida o cargando, no el sonido.
    const fair = now - this.since < 1600, lost = this.low - this.was;
    this.was = this.low; this.low = Infinity; this.since = now;
    if (!fair) return false;
    this.strikes = lost > 20 ? this.strikes + 1 : Math.max(0, this.strikes - 0.25);
    if (this.strikes < 3) return false;
    this.strikes = 0;
    return true;
  }
}
