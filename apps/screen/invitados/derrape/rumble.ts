// DAKART: lo que el control le devuelve a la mano (D-156). La vibración sale de lo que le pasa al carro: golpes, caídas,
// cambios, el piso y las llantas que patinan. En el control de PS5, además, los gatillos se ponen duros: el acelerador pesa
// en primera y se suelta al subir de marcha; el freno empuja, y tiembla si las llantas se bloquean.

import { clamp } from '../../../../packages/games/derrape/util.ts';
import { RED, type Car, type CarInput } from '../../../../packages/games/derrape/physics.ts';
import type { RaceEvent } from '../../../../packages/games/derrape/race.ts';
import type { Surface } from '../../../../packages/games/derrape/maps.ts';

/** Los dos motores del control (grave y fino) y los de los gatillos, de 0 a 1. */
export interface Feel { strong: number; weak: number; left: number; right: number }
/** Qué tanto raspa cada piso. */
export const ROUGH: Record<Surface, number> = { asfalto: 0.02, metal: 0.12, roca: 0.42, grava: 0.5, sal: 0.14, arena: 0.24, barro: 0.32, pasto: 0.28, nieve: 0.14, hielo: 0.05, agua: 0.45 };
/** Nada, suave y fuerte. */
export const FORCE = [0, 0.5, 1] as const;

export class Touch {
  private kick = 0;
  private click = 0;
  private gear = 0;
  private air = 0;
  private comp = [0, 0, 0, 0];
  reset(): void { this.kick = this.click = this.gear = this.air = 0; }
  on(e: RaceEvent): void {
    const hit = (v: number): void => { this.kick = Math.max(this.kick, v); };
    if (e.type === 'choque' && e.who === 0) hit(clamp((e.hard - 2) / 12, 0.15, 1));
    else if (e.type === 'temblor') hit(0.5 + e.force * 0.5);
    else if (e.type === 'pincha') hit(0.9);
    else if (e.type === 'quema') { if (!e.who) hit(0.3); }
    else if (e.type === 'explota') hit(e.who === 0 ? 1 : 0.3);
    else if ((e.type === 'rompe' || e.type === 'parte') && e.who === 0) hit(0.45);
    else if (e.type === 'cuenta') this.click = e.n === 0 ? 1 : 0.6;
  }
  feel(c: Car, inp: CarInput, dt: number): Feel {
    if (c.gear !== this.gear) { if (this.gear) this.click = 1; this.gear = c.gear; }
    // Cayó: pega según cuánto estuvo arriba.
    if (this.air > 0.25 && c.air < this.air * 0.5) this.kick = Math.max(this.kick, clamp(this.air / 1.4, 0.25, 1));
    this.air = c.air;
    const v = clamp(c.speed / 32, 0, 1);
    let bump = 0, rough = 0, slip = 0, on = 0;
    c.wheels.forEach((w, i) => {
      bump += Math.abs(w.comp - this.comp[i]!); this.comp[i] = w.comp;
      if (!w.on) return;
      on++; rough += ROUGH[w.surface]; slip = Math.max(slip, w.slip);
    });
    const shake = clamp(bump / 4 / Math.max(dt, 0.001) / 1.1, 0, 1) * v, skid = on ? clamp(slip - 1, 0, 1) : 0;
    const f: Feel = {
      strong: Math.max(this.kick, shake * 0.55, c.boost * 0.22),
      weak: Math.max(this.kick * 0.7, this.click * 0.45, (on ? rough / on : 0) * v * 0.6, skid * 0.35 * v, c.scrape * 0.6, c.boost * 0.3),
      left: inp.brake > 0.2 && c.speed > 4 ? skid * 0.7 : 0,
      right: Math.max(this.click * 0.8, inp.gas > 0.2 && on ? skid * 0.35 : 0, inp.gas > 0.2 && c.rpm > RED ? 0.4 : 0),
    };
    this.kick *= Math.exp(-dt * 8); this.click *= Math.exp(-dt * 22);
    return f;
  }
}

/** Manda la vibración a un control, sin repetir y máximo unas quince veces por segundo. */
export class Motors {
  private at = 0;
  private busy: GamepadHapticActuator | null = null;
  send(p: Gamepad, f: Feel, force: number, now: number): void {
    const m = p.vibrationActuator;
    if (!m?.playEffect) return;
    if (this.busy && this.busy !== m) this.stop();
    const k = (v: number): number => Math.round(clamp(v * force, 0, 1) * 50) / 50, strongMagnitude = k(f.strong), weakMagnitude = k(f.weak), leftTrigger = k(f.left), rightTrigger = k(f.right);
    if (!(strongMagnitude + weakMagnitude + leftTrigger + rightTrigger)) return this.stop();
    if (now - this.at < 65) return;
    this.at = now; this.busy = m;
    // Dura más que el siguiente envío, para que no se corte; si el juego se traba, se apaga sola.
    const long = { duration: 160, startDelay: 0, strongMagnitude, weakMagnitude }, kinds = (m as { effects?: readonly string[] }).effects;
    if (kinds?.includes('trigger-rumble')) m.playEffect('trigger-rumble', { ...long, leftTrigger, rightTrigger }).catch(() => {});
    else m.playEffect('dual-rumble', long).catch(() => {});
  }
  stop(): void {
    const m = this.busy;
    this.busy = null; this.at = 0;
    if (m) (m.reset?.() ?? Promise.resolve()).catch(() => {});
  }
}

// ---- Gatillos del control de PS5 ----
// El formato de los efectos es el que publicó Nielk1 (gist 6d54cc2c00d2201ccb8c2720ad7538db): un modo y diez datos por gatillo.
type Effect = number[];
const pad = (e: number[]): Effect => [...e, ...Array<number>(11 - e.length).fill(0)];
export const LOOSE: Effect = pad([0x05]);
/** Diez zonas del recorrido, con una fuerza de 0 a 8 en cada una. Con `hz`, en vez de empujar tiembla. */
export function zones(force: readonly number[], hz = 0): Effect {
  let on = 0, bits = 0;
  force.forEach((f, i) => { if (f > 0) { on |= 1 << i; bits += (Math.min(8, Math.round(f)) - 1) * 2 ** (3 * i); } });
  if (!on) return LOOSE;
  return pad([hz ? 0x26 : 0x21, on & 255, on >> 8, bits % 256, Math.floor(bits / 256) % 256, Math.floor(bits / 65536) % 256, Math.floor(bits / 16777216) % 256, 0, 0, hz]);
}
/** Cuánto pesa el acelerador en cada marcha, de primera a sexta. */
const WEIGHT = [0, 7, 5, 4, 3, 2, 1];
const from = (first: number, force: number): number[] => Array.from({ length: 10 }, (_, i) => (i < first ? 0 : force));
const BRAKE = zones([0, 0, 1, 2, 3, 4, 5, 6, 6, 6]);
/** Lo que se siente en primera: para probarlo desde el menú. */
export const FIRST_GEAR: [Effect, Effect] = [BRAKE, zones(from(1, WEIGHT[1]!))];
/** [freno, acelerador]. `shifts`: los gatillos son para los cambios, y se sienten como un botón con tope. */
export function triggers(c: Car, inp: CarInput, shifts: boolean): [Effect, Effect] {
  if (shifts) { const stop = zones([0, 0, 0, 6, 6, 0, 0, 0, 0, 0]); return [stop, stop]; }
  const locked = inp.brake > 0.3 && c.speed > 5 && c.wheels.some((w) => w.on && w.slip > 1.25);
  // Mientras entra el cambio se suelta un instante, como al pisar el embrague.
  return [locked ? zones(from(1, 4), 28) : BRAKE, c.shift > 0 ? LOOSE : c.rpm > RED ? zones(from(2, 3), 40) : zones(from(1, WEIGHT[clamp(c.gear, 1, 6)]!))];
}
/** El informe 0x02 del DualSense por cable: solo prende los permisos de los gatillos, así no toca ni luces ni vibración. */
export function report([left, right]: readonly [Effect, Effect]): Uint8Array<ArrayBuffer> {
  const d = new Uint8Array(47);
  d[0] = 0x04 | 0x08;
  d.set(right, 10); d.set(left, 21);
  return d;
}

interface HidDevice { opened: boolean; vendorId: number; productId: number; collections: readonly { outputReports?: readonly { reportId?: number }[] }[]; open(): Promise<void>; sendReport(id: number, data: BufferSource): Promise<void> }
interface Hid { getDevices(): Promise<HidDevice[]>; requestDevice(o: { filters: { vendorId: number; productId: number }[] }): Promise<HidDevice[]> }
/** DualSense y DualSense Edge. */
export const SONY = [{ vendorId: 0x054c, productId: 0x0ce6 }, { vendorId: 0x054c, productId: 0x0df2 }];
const hid = (): Hid | null => (navigator as unknown as { hid?: Hid }).hid ?? null;
/** Por Bluetooth el control ofrece el informe 0x31. Escribirle así puede dejar al juego sin leer los botones: ahí no se toca. */
export const wireless = (d: Pick<HidDevice, 'collections'>): boolean => d.collections.some((c) => c.outputReports?.some((r) => r.reportId === 0x31));

export class Triggers {
  private dev: HidDevice | null = null;
  private was = '';
  private sending = false;
  state: 'no' | 'libre' | 'cable' | 'listo' = hid() ? 'libre' : 'no';
  /** Toma el control si ya hay permiso. En la app de PC siempre lo hay; en el navegador, desde la segunda vez. */
  async find(): Promise<void> { await this.take(await hid()?.getDevices().catch(() => []) ?? []); }
  /** Pide permiso. El navegador solo deja con un clic o una tecla. */
  async ask(): Promise<void> { await this.take(await hid()?.requestDevice({ filters: SONY }).catch(() => []) ?? []); }
  private async take(list: HidDevice[]): Promise<void> {
    const mine = list.filter((d) => SONY.some((s) => s.vendorId === d.vendorId && s.productId === d.productId)), d = mine.find((q) => !wireless(q));
    if (!d) { this.dev = null; if (hid()) this.state = mine.length ? 'cable' : 'libre'; return; }
    try { if (!d.opened) await d.open(); this.dev = d; this.was = ''; this.state = 'listo'; } catch { this.dev = null; this.state = 'libre'; }
  }
  set(e: readonly [Effect, Effect]): void {
    const now = e.join();
    if (!this.dev || this.sending || now === this.was) return;
    this.was = now; this.sending = true;
    this.dev.sendReport(0x02, report(e)).catch(() => { this.dev = null; this.state = 'libre'; }).finally(() => { this.sending = false; });
  }
  /** Los efectos se quedan puestos hasta que se quitan. */
  free(): void { if (this.was && !this.sending) this.set([LOOSE, LOOSE]); }
}
