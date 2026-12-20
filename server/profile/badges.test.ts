import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { validateCard } from '@raster/shared';
import { BadgeLedger, badgeHash, estelaAwards, MAX_KEYS, orugaAwards, trazoAwards } from './badges.ts';

const KEY = 'ab'.repeat(16);
const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'raster-insignias-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('Insignias (D-099): el registro del servidor', () => {
  it('solo acepta llaves de 32 hexadecimales y guarda su huella, no la llave', () => {
    expect(badgeHash('corta')).toBeNull();
    expect(badgeHash(KEY.toUpperCase())).toBeNull();
    expect(badgeHash(42)).toBeNull();
    const h = badgeHash(KEY)!;
    expect(h).toMatch(/^[a-f0-9]{64}$/);
    expect(h).not.toContain(KEY);
  });

  it('anota una insignia una sola vez y nada que no exista', () => {
    const l = new BadgeLedger(null);
    const h = badgeHash(KEY);
    expect(l.award(h, 'oleada-10')).toBe(true);
    expect(l.award(h, 'oleada-10')).toBe(false);
    expect(l.award(h, 'inventada')).toBe(false);
    expect(l.award(null, 'juntos')).toBe(false);
    expect(l.owned(h)).toEqual(['oleada-10']);
    expect(l.owned(undefined)).toEqual([]);
  });

  it('se guarda en el archivo y se lee al volver a abrir; un archivo roto no tumba nada', async () => {
    const file = join(tmp(), 'insignias.json');
    const l = new BadgeLedger(file);
    const h = badgeHash(KEY)!;
    l.award(h, 'juntos');
    await l.save();
    expect(readFileSync(file, 'utf8')).not.toContain(KEY);
    expect(new BadgeLedger(file).owned(h)).toEqual(['juntos']);
    writeFileSync(file, '{roto');
    expect(new BadgeLedger(file).owned(h)).toEqual([]);
  });

  it('no crece sin límite: sale el celular más viejo', () => {
    const l = new BadgeLedger(null);
    const first = 'f'.repeat(64);
    l.award(first, 'juntos');
    for (let i = 0; i < MAX_KEYS; i++) l.award(i.toString(16).padStart(64, '0'), 'juntos');
    expect(l.owned(first)).toEqual([]);
  });

  it('la tarjeta solo muestra las que el servidor dio', () => {
    const l = new BadgeLedger(null);
    const h = badgeHash(KEY);
    l.award(h, 'oleada-10');
    const card = validateCard({ badges: ['oleada-10', 'cumbre'] }, l.owned(h));
    expect(card.badges).toEqual(['oleada-10']);
  });
});

describe('Insignias (D-099): cuándo se ganan', () => {
  it('SLATER.IO: "Último en pie" a quien ganó una ronda, solo con 4 personas o más', () => {
    const three = [
      { humans: ['a'], wins: 2 },
      { humans: ['b'], wins: 1 },
      { humans: ['c'], wins: 0 },
      { humans: [], wins: 3 }, // un bot no cuenta
    ];
    expect(estelaAwards(three)).toEqual([]);
    const four = [...three, { humans: ['d', 'e'], wins: 1 }];
    expect(estelaAwards(four).map((x) => x.playerId)).toEqual(['a', 'b', 'd', 'e']);
    expect(estelaAwards(four).every((x) => x.badge === 'ultimo-en-pie')).toBe(true);
    // Cuatro pestañas del mismo celular (misma llave) son una sola persona: no alcanza.
    expect(estelaAwards(four, () => 'misma-llave')).toEqual([]);
    // Cuatro llaves distintas sí.
    expect(estelaAwards(four, (id) => `llave-${id}`)).toHaveLength(4);
  });

  it('STICKBRAWL: "Oleada 10" solo en cooperativo y ganando', () => {
    expect(trazoAwards('coop', true, ['a', 'b'])).toEqual([
      { playerId: 'a', badge: 'oleada-10' },
      { playerId: 'b', badge: 'oleada-10' },
    ]);
    expect(trazoAwards('coop', false, ['a'])).toEqual([]);
    expect(trazoAwards('vs', true, ['a'])).toEqual([]);
  });

  it('TANKS TANKS: "Juntos contra la máquina" solo por equipos y si ganan las personas', () => {
    expect(orugaAwards(true, true, ['a'])).toEqual([{ playerId: 'a', badge: 'juntos' }]);
    expect(orugaAwards(true, false, ['a'])).toEqual([]);
    expect(orugaAwards(false, true, ['a'])).toEqual([]);
  });
});
