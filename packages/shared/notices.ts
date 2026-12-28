// Avisos a las aplicaciones sin sacar versión nueva (D-181): qué trae cada uno y a quién le toca.
// Lo usan la pantalla (los muestra) y la página de moderadores (los escribe).

export const NOTICE_COLUMNS = 'id,kind,app,place,title,body,link,up_to,ends_at,created_at';
export const TITLE_MAX = 60, BODY_MAX = 400, LINK_MAX = 200;
export type NoticeKind = 'aviso' | 'cierre';
export type NoticePlace = 'todas' | 'instalada' | 'web';

export interface Notice {
  id: string;
  /** `aviso`: se lee y se cierra. `cierre`: no deja entrar hasta que se retire. */
  kind: NoticeKind;
  /** 'raster' es todo; si no, el id de un juego del catálogo. */
  app: string;
  place: NoticePlace;
  title: string;
  body: string;
  /** Vacío o https. */
  link: string;
  /** Solo versiones instaladas hasta esta, inclusive. Vacío: todas. */
  upTo: string;
  /** Hasta cuándo sale (ms); null: hasta que se retire. */
  ends: number | null;
}

export const isVersion = (v: string): boolean => /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v);
export const isLink = (v: string): boolean => v.length <= LINK_MAX && /^https:\/\/[^\s"<>]+$/.test(v);

/** Lo que manda la base, revisado. Una fila rara se descarta: nunca puede cerrar RASTER por accidente. */
export function parseNotices(rows: unknown): Notice[] {
  return (Array.isArray(rows) ? rows : []).flatMap((r: Record<string, unknown> | null): Notice[] => {
    const t = (k: string): string => (typeof r?.[k] === 'string' ? r[k].trim() : '');
    const kind = t('kind'), place = t('place'), link = t('link'), upTo = t('up_to'), ends = r?.ends_at == null ? null : Date.parse(t('ends_at'));
    if (!t('id') || !t('title') || !t('app') || (kind !== 'aviso' && kind !== 'cierre') || (place !== 'todas' && place !== 'instalada' && place !== 'web')) return [];
    if ((upTo && !isVersion(upTo)) || Number.isNaN(ends)) return [];
    return [{ id: t('id'), kind, app: t('app'), place, title: t('title').slice(0, TITLE_MAX), body: t('body').slice(0, BODY_MAX), link: isLink(link) ? link : '', upTo, ends }];
  });
}

const over = (a: string, b: string): boolean => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i]! > y[i]!;
  return false;
};

export interface Where {
  app: string;
  web: boolean;
  /** La versión instalada; null si no se sabe o es la web, que siempre es la última. */
  version: string | null;
  now: number;
}

/** Los que le tocan a esta aplicación, con los cierres primero. */
export function noticesFor(all: Notice[], w: Where): Notice[] {
  return all
    .filter((n) => n.app === w.app && (n.place === 'todas' || (n.place === 'web') === w.web) && (n.ends === null || w.now < n.ends))
    // Con "hasta la versión X" solo entra quien de verdad se sabe que tiene esa o una anterior.
    .filter((n) => !n.upTo || (!w.web && w.version !== null && isVersion(w.version) && !over(w.version, n.upTo)))
    .sort((a, b) => Number(b.kind === 'cierre') - Number(a.kind === 'cierre'));
}
