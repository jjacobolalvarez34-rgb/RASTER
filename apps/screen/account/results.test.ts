import { describe, expect, it } from 'vitest';
import { Auth } from './auth.ts';
import { ResultsCloud } from './results.ts';

class Mem {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

/** Una base de mentira con el plan, la red prendida o apagada y lo que se subió. */
function setup(plan: 'pro' | 'gratis') {
  const store = new Mem();
  store.setItem('raster.sesion', JSON.stringify({ accessToken: 'A', refreshToken: 'R', expiresAt: 10_000, userId: 'u1', email: 'a@b.co' }));
  const net = { on: true, uploaded: [] as unknown[], rows: [] as unknown[] };
  const http = (async (url: string | URL | Request, init?: RequestInit) => {
    if (!net.on) throw new TypeError('Failed to fetch');
    const path = String(url);
    if (path.includes('/profiles')) return new Response(JSON.stringify([{ plan, account_type: 'lugar' }]), { status: 200 });
    if (init?.method === 'POST') {
      net.uploaded.push(...(JSON.parse(String(init.body)) as unknown[]));
      return new Response(null, { status: 201 });
    }
    return new Response(JSON.stringify(net.rows), { status: 200 });
  }) as typeof fetch;
  const auth = new Auth('https://x.supabase.co', 'k', store, () => 0, http);
  return { results: new ResultsCloud(auth, store), net, store };
}

const match = (points: number, name = 'Mesa 1') => ({ game: 'estela' as const, at: '2026-12-14T03:00:00Z', players: [{ name, points, roundWins: 2, won: true }] });

describe('resultados en la nube (D-061)', () => {
  it('con Pro se sube cada partida, con el lugar', async () => {
    const { results, net } = setup('pro');
    await results.record(match(12), 'Bar Uno');
    expect(net.uploaded).toEqual([{ venue: 'Bar Uno', game: 'estela', played_at: '2026-12-14T03:00:00Z', players: [{ name: 'Mesa 1', points: 12, roundWins: 2, won: true }] }]);
    expect(results.pending).toBe(0);
  });

  it('sin internet se guardan y se suben después (con el último plan conocido)', async () => {
    const { results, net } = setup('pro');
    await results.record(match(1), 'Bar Uno'); // aprende que es Pro
    net.on = false;
    await results.record(match(2), 'Bar Uno');
    await results.record(match(3), 'Bar Uno');
    expect(results.pending).toBe(2);
    net.on = true;
    expect(await results.flush()).toBe(2);
    expect(results.pending).toBe(0);
    expect(net.uploaded).toHaveLength(3);
  });

  it('con Gratis no se anota nada', async () => {
    const { results, net } = setup('gratis');
    await results.record(match(5), 'Bar Uno');
    expect(net.uploaded).toHaveLength(0);
    expect(results.pending).toBe(0);
  });

  it('los mejores: uno por persona y juego, de mayor a menor', async () => {
    const { results, net } = setup('pro');
    net.rows = [
      { venue: 'Bar Uno', game: 'estela', played_at: 'b', players: [{ name: 'Ana', points: 9 }, { name: 'Leo', points: 4 }] },
      { venue: 'Bar Dos', game: 'estela', played_at: 'a', players: [{ name: 'ana ', points: 15 }] },
      { venue: 'Bar Uno', game: 'trazo', played_at: 'c', players: [{ name: 'Ana', points: 7 }] },
    ];
    const best = await results.best(3);
    expect(best.map((b) => [b.name, b.game, b.points])).toEqual([
      ['ana ', 'estela', 15],
      ['Ana', 'trazo', 7],
      ['Leo', 'estela', 4],
    ]);
  });
});
