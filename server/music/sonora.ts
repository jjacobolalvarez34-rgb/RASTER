/**
 * Música con Sonora (D-096): el reproductor del dueño, dentro de RASTER.
 *
 * RASTER de escritorio trae `sonora.exe` en sus recursos. La primera vez que alguien abre el
 * panel de música, el servidor lo abre con `--raster=<archivo>`: Sonora arranca en la bandeja,
 * sin ventana, y escribe en ese archivo el puerto y la clave de su puente (solo 127.0.0.1).
 * Desde ahí se le pregunta qué suena y se le mandan órdenes. Si Sonora ya estaba abierto, el
 * mismo archivo llega por su instancia única y la ventana no se le cruza al juego.
 *
 * Se apaga con `RASTER_MUSICA=0` (pensado para cuando RASTER se cobre: Sonora usa YouTube).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { MusicOrder, MusicState, StoreApp } from '@raster/shared';

export const MUSIC_ORDERS: readonly MusicOrder[] = ['pausa', 'siguiente', 'anterior', 'volumen', 'mostrar', 'esconder'];
/** Las que además entiende Sonora web, en la pantalla (D-108). */
export const WEB_ORDERS: readonly MusicOrder[] = [...MUSIC_ORDERS, 'poner'];

interface Bridge {
  port: number;
  key: string;
  pid: number;
}

export interface SonoraOptions {
  /** Dónde está sonora.exe (null: no hay, la música no está). */
  exe: string | null;
  /** Carpeta de datos de RASTER (ahí va el archivo del puente). */
  dataDir: string;
  /** Para pruebas. */
  http?: typeof fetch;
  run?: (exe: string, args: string[]) => ChildProcess;
  wait?: (ms: number) => Promise<void>;
}

/** Lee el archivo del puente; null si no está o no se entiende. */
export function readBridge(text: string): Bridge | null {
  try {
    const v = JSON.parse(text) as Partial<Bridge>;
    if (typeof v.port !== 'number' || !Number.isInteger(v.port) || v.port < 1 || v.port > 65535) return null;
    if (typeof v.key !== 'string' || !/^[0-9a-f]{16,64}$/.test(v.key)) return null;
    return { port: v.port, key: v.key, pid: typeof v.pid === 'number' ? v.pid : 0 };
  } catch {
    return null;
  }
}

/** Lo que manda Sonora, limpio (nada de lo que venga se usa sin revisar). */
export function cleanState(raw: unknown): MusicState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : null);
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  const cover = text(r.cover, 600);
  return {
    available: true,
    title: text(r.title, 200),
    artists: text(r.artists, 200),
    cover: cover && /^https:\/\//.test(cover) ? cover : null,
    playing: r.playing === true,
    positionMs: Math.round(num(r.positionMs)),
    durationMs: Math.round(num(r.durationMs)),
    volume: Math.min(1, num(r.volume)),
    muted: r.muted === true,
    hasNext: r.hasNext === true,
    hasPrevious: r.hasPrevious === true,
  };
}

/** Cómo sale Sonora en la tienda (D-097): viene con RASTER, así que se abre, no se baja. */
export function sonoraApp(installed: boolean): StoreApp {
  return {
    id: 'sonora',
    name: 'Sonora',
    description: installed
      ? 'Música de fondo para el lugar. Suena detrás de los juegos y se maneja encima de todo con F2 o LB + RB.'
      : 'Música de fondo para el lugar. Viene con la app de RASTER: en esta copia no está.',
    ready: installed,
  };
}

export const NO_MUSIC: MusicState = {
  available: false,
  title: null,
  artists: null,
  cover: null,
  playing: false,
  positionMs: 0,
  durationMs: 0,
  volume: 1,
  muted: false,
  hasNext: false,
  hasPrevious: false,
};

export class Sonora {
  private bridge: Bridge | null = null;
  private child: ChildProcess | null = null;
  private starting: Promise<boolean> | null = null;
  private readonly file: string;
  private readonly http: typeof fetch;
  private readonly wait: (ms: number) => Promise<void>;

  constructor(private readonly opt: SonoraOptions) {
    this.file = join(opt.dataDir, 'sonora-puente.json');
    this.http = opt.http ?? fetch;
    this.wait = opt.wait ?? ((ms) => new Promise((ok) => setTimeout(ok, ms)));
  }

  /** ¿Hay Sonora en este equipo? */
  get installed(): boolean {
    return !!this.opt.exe && process.env.RASTER_MUSICA !== '0';
  }

  /** Abre Sonora (si hace falta) y espera su puente, hasta 25 s. */
  ensure(): Promise<boolean> {
    if (this.bridge) return Promise.resolve(true);
    if (!this.installed) return Promise.resolve(false);
    this.starting ??= this.launch().finally(() => (this.starting = null));
    return this.starting;
  }

  private async launch(): Promise<boolean> {
    rmSync(this.file, { force: true });
    const args = [`--raster=${this.file}`];
    try {
      const run = this.opt.run ?? ((exe, a) => spawn(exe, a, { stdio: 'ignore', windowsHide: true }));
      const child = run(this.opt.exe!, args);
      child.on('error', () => undefined);
      child.on('exit', () => {
        if (this.child === child) this.child = null;
      });
      this.child = child;
    } catch {
      return false;
    }
    for (let i = 0; i < 100; i++) {
      await this.wait(250);
      if (!existsSync(this.file)) continue;
      const b = readBridge(readFileSync(this.file, 'utf8'));
      if (b && (await this.ping(b))) {
        this.bridge = b;
        return true;
      }
    }
    return false;
  }

  private async ping(b: Bridge): Promise<boolean> {
    return (await this.call(b, 'GET', '/estado')) !== null;
  }

  private async call(b: Bridge, method: 'GET' | 'POST', path: string): Promise<unknown> {
    try {
      const res = await this.http(`http://127.0.0.1:${b.port}${path}`, { method, headers: { 'x-raster': b.key }, signal: AbortSignal.timeout(1500) });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }

  /** Qué suena ahora. Si Sonora se cerró, lo dice y la próxima vez se vuelve a abrir. */
  async state(): Promise<MusicState> {
    if (!this.bridge) return NO_MUSIC;
    const raw = await this.call(this.bridge, 'GET', '/estado');
    if (raw === null) {
      this.bridge = null;
      return NO_MUSIC;
    }
    return cleanState(raw) ?? NO_MUSIC;
  }

  /** Una orden: pausa, siguiente, anterior, volumen (0 a 1), mostrar o esconder la ventana. */
  async order(order: MusicOrder, value?: number): Promise<boolean> {
    if (!MUSIC_ORDERS.includes(order)) return false;
    if (!(await this.ensure()) || !this.bridge) return false;
    let path = `/orden/${order}`;
    if (order === 'volumen') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return false;
      path += `?v=${Math.min(1, Math.max(0, value)).toFixed(2)}`;
    }
    return (await this.call(this.bridge, 'POST', path)) !== null;
  }

  /** Al cerrar RASTER: si lo abrió RASTER, Sonora se cierra con él. */
  async close(): Promise<void> {
    if (this.bridge && this.child && this.child.exitCode === null) await this.call(this.bridge, 'POST', '/orden/salir');
    this.bridge = null;
    rmSync(this.file, { force: true });
  }
}
