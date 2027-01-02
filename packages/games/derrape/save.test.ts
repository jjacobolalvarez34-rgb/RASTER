import { describe, expect, it } from 'vitest';
import { newCareer, readCareer } from './career.ts';
import { best, gained, join, same, type Save } from './save.ts';
import { newProgress, type Progress } from './story.ts';

const prog = (o: Partial<Progress>): Progress => ({ ...newProgress(), ...o });
const save = (o: Partial<Save> = {}): Save => ({ look: { name: 'Ana', car: 'colibri', paint: 0, land: 'co', tunes: {} }, progress: newProgress(), rally: null, next: null, ...o });

describe('DAKART: juntar este equipo con la cuenta', () => {
  it('se queda con lo mejor de los dos', () => {
    const p = best(prog({ days: 3, stars: { bosque: 2 }, best: { bosque: 4 }, times: { sal: 90 } }), prog({ days: 5, stars: { bosque: 1, canon: 3 }, best: { bosque: 2 }, times: { sal: 80, nevado: 600 } }));
    expect(p).toEqual({ days: 5, stars: { bosque: 2, canon: 3 }, best: { bosque: 2 }, times: { sal: 80, nevado: 600 } });
  });
  it('la primera vez sube todo lo que hay aquí', () => {
    const here = save({ progress: prog({ days: 4 }), rally: newCareer('iguana') });
    expect(join(here, null, null)).toEqual(here);
  });
  it('en un equipo nuevo trae todo lo de la cuenta', () => {
    const cloud = save({ look: { name: 'Beto', car: 'sapo', paint: 3, land: 'mx', tunes: {} }, progress: prog({ days: 6 }), rally: newCareer('sapo') });
    expect(join(save(), null, cloud)).toEqual(cloud);
  });
  it('al entrar con otra cuenta no se lleva lo de la anterior', () => {
    const old = save({ progress: prog({ days: 9, times: { sal: 70 } }), rally: { ...newCareer('toro'), stage: 9 } });
    const other = save({ look: { name: 'Beto', car: 'sapo', paint: 3, land: 'mx', tunes: {} }, progress: prog({ days: 1 }) });
    expect(join(old, old, other)).toEqual({ ...other, rally: null });
    // Y si esa otra cuenta es nueva, sus marcas empiezan limpias.
    expect(join(old, old, null).progress).toEqual(newProgress());
  });
  it('lo ganado desde la última vez sí se suma', () => {
    const last = prog({ days: 2, times: { sal: 90 } });
    expect(gained(prog({ days: 3, times: { sal: 90 } }), last)).toEqual(prog({ days: 3 }));
  });
  it('del rally vale el que siguió, y si siguieron los dos, el que va más lejos', () => {
    const a = newCareer('colibri'), here = { ...a, stage: 2 }, cloud = { ...a, stage: 4 };
    expect(join(save({ rally: here }), save({ rally: a }), save({ rally: a })).rally).toBe(here);
    expect(join(save({ rally: a }), save({ rally: a }), save({ rally: cloud })).rally).toBe(cloud);
    expect(join(save({ rally: here }), save({ rally: a }), save({ rally: cloud })).rally).toBe(cloud);
    expect(join(save({ rally: cloud }), save({ rally: a }), save({ rally: here })).rally).toBe(cloud);
  });
  it('un rally empezado de nuevo aquí no lo pisa el viejo de la cuenta', () => {
    const old = { ...newCareer('colibri'), stage: 7 }, again = newCareer('sapo');
    expect(join(save({ rally: again }), save({ rally: old }), save({ rally: old })).rally).toBe(again);
  });
  it('los dos rallys van cada uno por su lado, y lo guardado antes es del de 2026', () => {
    const a = newCareer('toro', 2027), here = save({ rally: { ...newCareer('sapo'), stage: 3 }, next: { ...a, stage: 2 } });
    expect(join(here, save(), save({ next: { ...a, stage: 5 } }))).toMatchObject({ rally: { year: 2026, stage: 3 }, next: { year: 2027, stage: 5 } });
    expect(readCareer('{"v":1,"car":"mula","stage":9}')).toMatchObject({ year: 2026, stage: 9 });
    expect(readCareer('{"v":1,"car":"mula","year":2027,"stage":14}')).toMatchObject({ year: 2027, stage: 10 });
  });
  it('el orden en que la base devuelve las llaves no cuenta como cambio', () => {
    expect(same({ a: 1, b: { c: [1, 2], d: 2 } }, { b: { d: 2, c: [1, 2] }, a: 1 })).toBe(true);
    expect(same([1, 2], [2, 1])).toBe(false);
  });
});
