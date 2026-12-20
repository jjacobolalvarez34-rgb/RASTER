import { describe, expect, it } from 'vitest';
import { parsePosts } from './community.ts';

const ID = '0f0e0d0c-0b0a-4908-8706-050403020100';
const UID = '11111111-2222-4333-8444-555555555555';

describe('Comunidad en la app: Paredes y Preguntas (D-102)', () => {
  it('limpia lo que llega: tipo, id y fotos válidas; textos cortados', () => {
    const posts = parsePosts([
      { id: ID, kind: 'pared', title: '  Así   quedó ', author: 'Bar', body: 'x'.repeat(1500), photos: [`${UID}/paredes/a.jpg`, '../../secreto', `${UID}/otra/b.jpg`], game: 'TRAZO', comments: 3, published_at: '2026-12-18' },
      { id: ID, kind: 'aviso', title: 'Aviso del equipo' },
      { id: 'malo', kind: 'pregunta', title: 'x' },
      { id: ID, kind: 'pregunta', title: '¿Cómo calzo el proyector?', comments: -4 },
    ]);
    expect(posts).toHaveLength(2);
    expect(posts[0]).toMatchObject({ kind: 'pared', title: 'Así quedó', photos: [`${UID}/paredes/a.jpg`], game: 'TRAZO', comments: 3 });
    expect(posts[0]!.body).toHaveLength(1000);
    expect(posts[1]).toMatchObject({ kind: 'pregunta', comments: 0, photos: [] });
    expect(parsePosts(null)).toEqual([]);
  });
});
