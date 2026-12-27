// DAKART: el modo historia. Nueve carreras seguidas; se avanza llegando entre los primeros, y cada
// una da hasta tres estrellas. Lo ganado se guarda en el equipo (lo hace la pantalla).

import { CARS, type CarSpec } from './cars.ts';
import { MAPS, TREK_IDS } from './maps.ts';
import type { Level, Race } from './race.ts';

export interface Goal { text: string; done: (r: Race) => boolean }
export interface Chapter { map: string; before: string[]; after: string; goal: Goal }

/** Puesto con el que se pasa, según la dificultad. */
export const PASS: Record<Level, number> = { facil: 5, normal: 3, dificil: 2 };

const downs = (n: number): Goal => ({ text: `Deja fuera a ${n} rival${n > 1 ? 'es' : ''}`, done: (r) => r.tally.downs >= n });
const drift = (n: number): Goal => ({ text: `Derrapa ${n} metros en total`, done: (r) => r.tally.drift >= n });
const whole: Goal = { text: 'Llega sin golpes fuertes', done: (r) => r.tally.clean };
const alive: Goal = { text: 'Llega con más de medio carro sano', done: (r) => r.racers[0]!.health > 50 };
const flight = (s: number): Goal => ({ text: `Haz un salto de ${String(s).replace('.', ',')} segundos`, done: (r) => r.tally.bestJump >= s });
const near = (n: number): Goal => ({ text: `Pásale rozando a ${n} peligros`, done: (r) => r.tally.near >= n });

export const STORY: readonly Chapter[] = [
  {
    map: 'bosque',
    before: ['La Travesía sale una vez al año. Ocho carros, nueve tierras, ningún reglamento.', 'El que llegue primero al otro lado se queda con la ciudad por una noche. Empieza en el barro, como todo.'],
    after: 'Los árboles se acaban. Adelante la tierra es roja y no llueve hace años.',
    goal: drift(120),
  },
  {
    map: 'canon',
    before: ['La Garganta roja se come dos carros por temporada.', 'Los vacíos se pasan con impulso. Si dudas, ya te caíste.'],
    after: 'Un mecánico te deja las llaves de la Avispa. "Ella sabe más que tú", dice.',
    goal: flight(1.4),
  },
  {
    map: 'costa',
    before: ['El mar está bravo y la carretera va pegada al agua.', 'Cuando la ola se recoge, hay un segundo de vía limpia. Ese es el tuyo.'],
    after: 'Sal en los frenos. Sal en el horizonte también.',
    goal: whole,
  },
  {
    map: 'sal',
    before: ['En el Mar de sal no manda la organización: mandan los chatarreros.', 'El Tuerto y Óxido no vienen a ganar. Vienen a que no ganes tú.'],
    after: 'Le quitas un Sapo a la arena. Todavía prende.',
    goal: downs(1),
  },
  {
    map: 'selva',
    before: ['La carretera cruza el río cuatro veces. El río no estaba avisado.', 'Algo grande camina entre los árboles. No le interesan los carros; solo los pisa.'],
    after: 'Encuentras el Buitre debajo de las hojas, con las púas todavía afiladas.',
    goal: near(2),
  },
  {
    map: 'nieve',
    before: ['El Paso helado se abre cuatro horas al año y ya van tres.', 'La montaña se viene detrás. No mires el espejo.'],
    after: 'El último pueblo antes de las máquinas. Nadie sale a saludar.',
    goal: alive,
  },
  {
    map: 'refineria',
    before: ['La refinería trabaja sola desde hace diez años.', 'Las prensas tienen ritmo. Apréndetelo en la primera y vas a pasar todas.'],
    after: 'Un Toro sin dueño, con el tanque lleno. Eso no es suerte: es una invitación.',
    goal: downs(2),
  },
  {
    map: 'volcan',
    before: ['Bajar es más rápido que subir. La lava piensa lo mismo.', 'Cuando la vía se marque en rojo, no estés ahí.'],
    after: 'Se ven las luces. La ciudad ya sabe que vienes.',
    goal: flight(1.6),
  },
  {
    map: 'ciudad',
    before: ['Última noche. Todo lo que intentó pararte viene a despedirse, a la vez.', 'El Demoledor sale detrás de todos. Nadie le ha ganado porque nadie le ha seguido corriendo.'],
    after: 'La ciudad se apaga para verte pasar. Por una noche es tuya, y el Cometa también.',
    goal: downs(2),
  },
];

export interface Progress {
  /** Estrellas por mapa (0 a 3) y mejor puesto. */
  stars: Record<string, number>;
  best: Record<string, number>;
  /** Mejor tiempo en contrarreloj. */
  times: Record<string, number>;
  /** Hasta qué etapa del rally ha llegado alguna vez: empezar otro rally no le quita los carros a nadie. */
  days: number;
}
export const newProgress = (): Progress => ({ stars: {}, best: {}, times: {}, days: 0 });
/** Lee lo guardado sin confiar en ello: lo que no sirva, se ignora. */
export function readProgress(text: string | null): Progress {
  const p = newProgress();
  try {
    const raw = JSON.parse(text ?? '') as Partial<Progress>;
    for (const m of MAPS) {
      const s = Number(raw.stars?.[m.id]), b = Number(raw.best?.[m.id]), t = Number(raw.times?.[m.id]);
      if (s >= 0 && s <= 3) p.stars[m.id] = Math.floor(s);
      if (b >= 1 && b <= 8) p.best[m.id] = Math.floor(b);
      if (t > 20 && t < 3600) p.times[m.id] = t;
    }
    const days = Number(raw.days);
    if (days >= 0 && days <= CARS.length) p.days = Math.floor(days);
    for (const id of TREK_IDS) { const t = Number(raw.times?.[id]); if (t > 60 && t < 14400) p.times[id] = t; }
  } catch {
    /* vacío o dañado: se empieza de cero */
  }
  return p;
}

export const passed = (p: Progress, map: string): boolean => p.stars[map] !== undefined;
/** Hasta qué capítulo se puede jugar. */
export function open(p: Progress): number {
  let n = 0;
  while (n < STORY.length - 1 && passed(p, STORY[n]!.map)) n++;
  return n;
}
export const carOpen = (p: Progress, id: string): boolean => {
  const c = CARS.find((v) => v.id === id);
  return !!c && (!c.day || p.days >= c.day || (!!c.after && passed(p, c.after)));
};
/** El carro que entrega una etapa del rally (la primera es la 1). */
export const prizeOf = (day: number): CarSpec | undefined => CARS.find((c) => c.day === day);
/** Apunta que ya se pasaron `day` etapas y devuelve el carro que eso abre, si no lo tenía. */
export function reach(p: Progress, day: number): string | null {
  const c = prizeOf(day), news = !!c && !carOpen(p, c.id);
  p.days = Math.max(p.days, day);
  return news ? c.id : null;
}

export interface Verdict { pass: boolean; stars: number; won: boolean; goal: boolean; car: string | null }
/** Califica una carrera terminada y la apunta. Primera estrella: pasar. Segunda: ganar. Tercera: el reto. */
export function judge(p: Progress, r: Race): Verdict {
  const map = r.track.map.id, chapter = STORY.find((c) => c.map === map)!;
  const pass = !r.racers[0]!.out && r.place <= PASS[r.level], won = r.place === 1, goal = pass && chapter.goal.done(r);
  const stars = pass ? 1 + (won ? 1 : 0) + (goal ? 1 : 0) : 0;
  const gift = CARS.find((c) => c.after === map), news = pass && !!gift && !carOpen(p, gift.id);
  if (pass) {
    p.stars[map] = Math.max(p.stars[map] ?? 0, stars);
    p.best[map] = Math.min(p.best[map] ?? 8, r.place);
  }
  return { pass, stars, won, goal, car: news ? gift.name : null };
}
