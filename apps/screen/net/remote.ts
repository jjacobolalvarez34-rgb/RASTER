// Pantalla remota (D-074): un amigo de otra casa juega en la misma sala por una VPN (Tailscale,
// ZeroTier, Radmin…). Su pantalla se conecta al servidor del anfitrión por la dirección de la VPN,
// entra a la sala que ya existe con su código, dibuja la partida y sus mandos y su teclado juegan
// como si estuvieran allá. No mueve la calibración del anfitrión y muestra cuánto tarda la red.
//
// Se abre de dos formas:
//   - desde su propio RASTER: `?servidor=100.101.5.9:3001&sala=ABCD` (la pantalla sale de su equipo
//     y solo la conexión va al anfitrión);
//   - desde un navegador, sin instalar nada: `http://100.101.5.9:3001/?sala=ABCD&remota=1`.

import type { CalibrationState } from '@raster/shared';

export interface RemoteTarget {
  /** Servidor al que conectarse (null: el de siempre). */
  serverUrl: string | null;
  /** Sala a la que entrar (null: la guardada o una nueva). */
  room: string | null;
  /** Es la pantalla de otra casa: no guarda la sala, no calibra, mide la red. */
  remote: boolean;
  /** Dirección del anfitrión para mostrar ("100.101.5.9"). */
  host: string | null;
}

/** Lee la dirección: `servidor` (IP o IP:puerto; sin puerto, `defaultPort`), `sala` y `remota`. */
export function parseRemote(search: string, defaultPort: number): RemoteTarget {
  const p = new URLSearchParams(search);
  const room = (p.get('sala') ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || null;
  const raw = (p.get('servidor') ?? '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  if (raw && /^[a-z0-9.-]+(:\d{1,5})?$/i.test(raw)) {
    const [host, port] = raw.split(':') as [string, string | undefined];
    return { serverUrl: `http://${host}:${port ?? defaultPort}`, room, remote: true, host };
  }
  const remote = p.get('remota') === '1';
  return { serverUrl: null, room, remote, host: remote && typeof location !== 'undefined' ? location.hostname : null };
}

/**
 * Lo que la pantalla remota toma de la calibración del anfitrión: nada que deforme su imagen (las
 * esquinas, recortes y máscaras son de la pared de allá). Las caras y los objetos sí quedan: son el
 * mapa del juego.
 */
export function remoteCalibration(state: CalibrationState): CalibrationState {
  return { ...state, corners: null, masks: [], cuts: [], mesh: null, editing: false, pattern: false, scan: false, mapping: false, mapSel: null };
}

/** Ida y vuelta: la mediana de las últimas muestras (un pico suelto no asusta). */
export class PingMeter {
  private samples: number[] = [];

  add(ms: number): void {
    this.samples.push(ms);
    if (this.samples.length > 7) this.samples.shift();
  }

  get ms(): number | null {
    if (!this.samples.length) return null;
    const s = [...this.samples].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)]!;
  }

  /** Cómo se va a sentir: hasta 80 ms bien, hasta 150 se nota un poco, más ya se siente. */
  get quality(): 'buena' | 'regular' | 'mala' | null {
    const ms = this.ms;
    if (ms === null) return null;
    return ms <= 80 ? 'buena' : ms <= 150 ? 'regular' : 'mala';
  }
}

/** Mide cada 2 s y lo muestra en `el` ("Conectado a 100.101.5.9 · 42 ms"). Devuelve cómo pararlo. */
export function startPing(ping: (done: () => void) => void, el: HTMLElement, host: string | null): () => void {
  const meter = new PingMeter();
  const tick = () => {
    const t0 = performance.now();
    ping(() => {
      meter.add(performance.now() - t0);
      const ms = meter.ms;
      el.dataset.quality = meter.quality ?? '';
      el.textContent = `${host ? `Conectado a ${host}` : 'Pantalla remota'} · ${ms === null ? '…' : `${Math.round(ms)} ms`}`;
    });
  };
  tick();
  const id = window.setInterval(tick, 2000);
  return () => clearInterval(id);
}
