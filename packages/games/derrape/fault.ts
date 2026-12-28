// DAKART: de quién fue la culpa de un choque entre dos carros, y cuántos segundos cuesta (D-182). Solo se castiga lo
// que está claro: si los dos venían al encuentro, si el golpeado se atravesó o frenó de golpe, si a quien pegó lo
// empujaron o venía por el aire, no hay penalización.

import type { Race, Racer } from './race.ts';
import { axes } from './physics.ts';
import { storm } from './tale.ts';

export type Cause = 'atras' | 'lado' | 'frente';
export interface Verdict { /** Quién tuvo la culpa, y a quién le pegó. */ who: number; con: number; s: number; why: Cause }
export const CAUSES: Record<Cause, string> = { atras: 'golpe por detrás', lado: 'golpe de lado', frente: 'choque de frente' };
/** Segundos que puede costar un golpe. */
export const FINES = [5, 10, 20] as const;

/** Cada cuántos pasos se apunta por dónde va cada carro, y cuántos apuntes se guardan: ocho décimas de segundo. */
const BEAT = 12, KEPT = 8, AGO = 6;
export const TRAIL = KEPT * 2;
/** Los primeros segundos nadie paga: salen todos juntos. */
const START = 6;
/** Desde qué rapidez de encuentro (m/s) deja de ser un roce de carrera: por detrás o de frente, y de lado. */
const BUMP = 7, SIDE = 4.5;
/** Qué parte del encuentro tuvo que poner uno solo para que la culpa sea suya. */
const ALONE = 0.8;
/** Cuánto (m/s) tuvo que cambiar el golpeado hacia el otro, en las últimas seis décimas, para que haya duda. */
const SUDDEN = 4;

/** Apunta la velocidad de todos. Va una vez por paso, antes de mirar los choques. */
export function trail(r: Race): void {
  if (r.steps % BEAT) return;
  const i = ((r.steps / BEAT) % KEPT) * 2;
  for (const a of r.racers) { a.trail[i] = a.car.vx; a.trail[i + 1] = a.car.vz; }
}
const M = new Float64Array(9);
/** Cuánto cambió su velocidad hacia (ux, uz) en las últimas seis décimas. */
function swerve(r: Race, a: Racer, ux: number, uz: number): number {
  const i = ((Math.floor(r.steps / BEAT) + KEPT - AGO) % KEPT) * 2;
  return (a.car.vx - a.trail[i]!) * ux + (a.car.vz - a.trail[i + 1]!) * uz;
}

/** Juzga un choque justo antes de que se empujen. `n` va del carro `i` al `j`. null = nadie paga. */
export function judge(r: Race, i: number, j: number, nx: number, nz: number): Verdict | null {
  const a = r.racers[i]!, b = r.racers[j]!, fa = a.car.vx * nx + a.car.vz * nz, fb = -(b.car.vx * nx + b.car.vz * nz), hit = fa + fb;
  if (hit < SIDE || r.time < a.judged || r.time < b.judged) return null;
  // Un mismo golpe dura varios pasos: se mira el primero y los que siguen no abren otro caso.
  a.judged = b.judged = r.time + 1.5;
  // De frente o por detrás, la culpa es de quien trae la velocidad. De lado los dos van para adelante y eso no dice nada: es de quien se le tiró al otro.
  const v = (c: Racer): number => Math.hypot(c.car.vx, c.car.vz) || 1, front = Math.max(fa / v(a), fb / v(b)) > 0.7, ta = swerve(r, a, nx, nz), tb = swerve(r, b, -nx, -nz);
  const mine = front ? fa >= fb : ta >= tb, who = mine ? i : j, con = mine ? j : i, p = mine ? a : b, q = mine ? b : a, k = mine ? 1 : -1, ux = nx * k, uz = nz * k, P = p.car, Q = q.car;
  const went = mine ? ta : tb, came = mine ? tb : ta;
  if (r.time < START || p.finish || q.finish || p.out || q.out || p.sos || (r.tale && storm(r.tale, r.time) > 0.6)) return null;
  if (P.air > 0.25 || Q.air > 0.25) return null;
  // A cualquiera de los dos lo acababa de empujar otro: es un choque en cadena.
  if ((p.blame !== con && r.time - p.blameT < 1.2) || (q.blame !== who && r.time - q.blameT < 1.2)) return null;
  if (front) {
    if (hit < BUMP || Math.max(fa, fb) < ALONE * hit) return null;
    // El golpeado se le vino encima: frenó de golpe, chocó con algo o le cerró el paso.
    if (came > SUDDEN && came > went) return null;
    // Se le atravesó: iba cruzando por delante.
    if (Math.abs(Q.vx * P.vz - Q.vz * P.vx) / v(p) > Math.max(4, 0.35 * v(q))) return null;
    // Si el otro también se movió hacia él hay duda, y si los dos giraban para el mismo lado iban en una curva.
  } else if (went < SIDE * 0.75 || came > went * 0.25 || came < -3) return null;
  axes(Q, M);
  const face = M[6]! * ux + M[8]! * uz, why: Cause = face > 0.6 ? 'atras' : face < -0.6 ? 'frente' : 'lado';
  const s = front ? (hit < 10 ? 5 : hit < 17 ? 10 : 20) : hit < 7.5 ? 5 : 10;
  a.judged = b.judged = r.time + 5;
  return { who, con, s, why };
}
