// La tarjeta del jugador (Etapa 10, D-067, docs/PERFIL.md): cómo te ve la pared. Como la Placa de
// Prodigia, el perfil guarda nombres cortos (slugs) y el dibujo de cada uno vive en el código. Todo
// sale de un catálogo hecho por RASTER, así nada de lo que elige un jugador rompe la marca ni la
// regla de calma (D-054): colores de la marca, fondo oscuro, sin destellos.
//
// El celular manda su tarjeta; el servidor la pasa por validateCard() antes de que la pantalla la
// vea. Lo que no cuadra se cambia por el valor de base.

/** El avatar es una grilla de 12×12 píxeles. */
export const AVATAR_SIZE = 12;
const CELLS = AVATAR_SIZE * AVATAR_SIZE;

/**
 * Las tintas del avatar (índice = carácter en la cadena). 0 es vacío; 1 es el color de la mesa del
 * jugador, así el avatar siempre dice de quién es. Las otras son neutras de la marca.
 */
export const AVATAR_INKS = ['vacío', 'tu color', 'blanco', 'gris', 'sombra'] as const;
export const INK_COUNT = AVATAR_INKS.length;
/** Colores fijos de las tintas 2 a 4 (docs/marca/tokens.css: white, gray, line). */
export const INK_HEX = ['', '', '#F2F2F2', '#9A9A9A', '#2A2A30'] as const;

export type FrameId = 'liso' | 'doble' | 'esquinas' | 'punteado' | 'escalera';
export type FontId = 'unbounded' | 'plex' | 'pixel';
export type BannerId = 'liso' | 'tramado' | 'barrido';
export type EntranceId = 'barrido' | 'pixeles' | 'caida';

export interface PlayerCard {
  /** 144 caracteres de '0' a '4' (fila por fila). */
  avatar: string;
  frame: FrameId;
  font: FontId;
  banner: BannerId;
  entrance: EntranceId;
  /** Hasta 3 insignias a la vista, solo de las que el jugador tiene. */
  badges: string[];
}

export interface CardPiece<T extends string = string> {
  id: T;
  label: string;
}

export const FRAMES: CardPiece<FrameId>[] = [
  { id: 'liso', label: 'Liso' },
  { id: 'doble', label: 'Doble' },
  { id: 'esquinas', label: 'Esquinas' },
  { id: 'punteado', label: 'Punteado' },
  { id: 'escalera', label: 'Escalera' },
];

export const FONTS: CardPiece<FontId>[] = [
  { id: 'unbounded', label: 'Unbounded' },
  { id: 'plex', label: 'Plex Mono' },
  { id: 'pixel', label: 'Píxeles' },
];

export const BANNERS: CardPiece<BannerId>[] = [
  { id: 'liso', label: 'Muro liso' },
  { id: 'tramado', label: 'Tramado' },
  { id: 'barrido', label: 'Barrido' },
];

export const ENTRANCES: CardPiece<EntranceId>[] = [
  { id: 'barrido', label: 'Barrido' },
  { id: 'pixeles', label: 'Se arma por píxeles' },
  { id: 'caida', label: 'Cae' },
];

export interface Badge {
  id: string;
  label: string;
  game: string;
  /** Cómo se consigue (se muestra apagada hasta tenerla). */
  how: string;
}

/** Primera lista de logros (docs/PERFIL.md). Se ganan jugando: los da el servidor, nunca el celular. */
export const BADGES: Badge[] = [
  { id: 'ultimo-en-pie', label: 'Último en pie', game: 'SLATER.IO', how: 'Gana una ronda de SLATER.IO con 4 jugadores o más.' },
  { id: 'oleada-10', label: 'Oleada 10', game: 'STICKBRAWL', how: 'Llega a la oleada 10 en STICKBRAWL cooperativo.' },
  { id: 'juntos', label: 'Juntos contra la máquina', game: 'TANKS TANKS', how: 'Gana en equipo contra la máquina en TANKS TANKS.' },
  { id: 'cumbre', label: 'Cumbre', game: 'RISCO', how: 'Termina la Subida de RISCO.' },
  { id: 'sin-mojarse', label: 'Sin mojarse', game: 'RISCO', how: 'Pasa una sala de RISCO sin perder vida.' },
  { id: 'partida-limpia', label: 'Partida limpia', game: 'PULSO', how: 'Termina una canción de PULSO sin chocar.' },
  { id: 'pionero', label: 'Pionero', game: 'RASTER', how: 'Ten una cuenta creada antes de RASTER 1.0.' },
];
export const MAX_BADGES_SHOWN = 3;

/**
 * Llave de insignias (D-099): 32 letras hexadecimales al azar que guarda cada celular. El servidor
 * anota las insignias que da con la huella de esta llave, nunca con la llave misma.
 */
export function isBadgeKey(v: unknown): v is string {
  return typeof v === 'string' && /^[a-f0-9]{32}$/.test(v);
}

/** Solo ids de insignias que existen, sin repetir. */
export function cleanBadges(raw: unknown): string[] {
  return Array.isArray(raw) ? [...new Set(raw.filter((b): b is string => typeof b === 'string' && BADGES.some((x) => x.id === b)))] : [];
}

// Avatares de muestra (leyenda: . vacío, P tu color, W blanco, G gris, S sombra).
const art = (rows: string[]) =>
  rows
    .join('')
    .replace(/\./g, '0')
    .replace(/P/g, '1')
    .replace(/W/g, '2')
    .replace(/G/g, '3')
    .replace(/S/g, '4');

export const SAMPLE_AVATARS: { id: string; label: string; avatar: string }[] = [
  {
    id: 'carita',
    label: 'Carita',
    avatar: art(['....PPPP....', '..PPPPPPPP..', '.PPPPPPPPPP.', '.PPSSPPSSPP.', 'PPPSSPPSSPPP', 'PPPPPPPPPPPP', 'PPPPPPPPPPPP', 'PPSPPPPPPSPP', '.PPSSSSSSPP.', '.PPPSSSSPPP.', '..PPPPPPPP..', '....PPPP....']),
  },
  {
    id: 'gato',
    label: 'Gato',
    avatar: art(['.P........P.', '.PP......PP.', '.PPP....PPP.', '.PPPPPPPPPP.', 'PPPPPPPPPPPP', 'PPWWPPPPWWPP', 'PPWSPPPPWSPP', 'PPPPPPPPPPPP', 'PPPPPGGPPPPP', '.PPPPPPPPPP.', '..PPPPPPPP..', '...PPPPPP...']),
  },
  {
    id: 'rayo',
    label: 'Rayo',
    avatar: art(['......PPPP..', '.....PPPP...', '....PPPP....', '...PPPP.....', '..PPPPPPPP..', '.PPPPPPPP...', '.....PPPP...', '....PPPP....', '...PPPP.....', '..PPP.......', '.PP.........', '.P..........']),
  },
  {
    id: 'corona',
    label: 'Corona',
    avatar: art(['............', 'P....PP....P', 'PP...PP...PP', 'PPP.PPPP.PPP', 'PPPPPPPPPPPP', 'PPPPPPPPPPPP', 'PPWPPWWPPWPP', 'PPPPPPPPPPPP', 'PPPPPPPPPPPP', 'GGGGGGGGGGGG', 'GGGGGGGGGGGG', '............']),
  },
  {
    id: 'fantasma',
    label: 'Fantasma',
    avatar: art(['....PPPP....', '..PPPPPPPP..', '.PPPPPPPPPP.', '.PWWPPPPWWP.', 'PPWSPPPPWSPP', 'PPPPPPPPPPPP', 'PPPPPPPPPPPP', 'PPPPPPPPPPPP', 'PPPPPPPPPPPP', 'PPPPPPPPPPPP', 'PP.PPP.PPP.P', 'P...P...P...']),
  },
  {
    id: 'robot',
    label: 'Robot',
    avatar: art(['.....GG.....', '.....GG.....', '..PPPPPPPP..', '..PWWPPWWP..', '..PWSPPWSP..', '..PPPPPPPP..', '..PPSSSSPP..', '..PPPPPPPP..', '....PPPP....', '.PPPPPPPPPP.', '.P.PPPPPP.P.', '...PP..PP...']),
  },
];

export const DEFAULT_CARD: PlayerCard = {
  avatar: SAMPLE_AVATARS[0]!.avatar,
  frame: 'liso',
  font: 'plex',
  banner: 'liso',
  entrance: 'barrido',
  badges: [],
};

const pick = <T extends string>(list: CardPiece<T>[], v: unknown, base: T): T => (list.some((p) => p.id === v) ? (v as T) : base);

/** ¿Es un avatar bien formado y con algo dibujado? */
export function isAvatar(v: unknown): v is string {
  return typeof v === 'string' && v.length === CELLS && /^[0-4]+$/.test(v) && /[1-4]/.test(v);
}

/**
 * Lo que llega de un celular se revisa contra el catálogo. `owned`: las insignias que el jugador
 * de verdad tiene (sin cuenta, ninguna). Nunca falla: lo raro se cambia por el valor de base.
 */
export function validateCard(raw: unknown, owned: readonly string[] = []): PlayerCard {
  const r = (raw ?? {}) as Record<string, unknown>;
  const badges = Array.isArray(r.badges) ? [...new Set(r.badges.filter((b): b is string => typeof b === 'string' && owned.includes(b) && BADGES.some((x) => x.id === b)))].slice(0, MAX_BADGES_SHOWN) : [];
  return {
    avatar: isAvatar(r.avatar) ? r.avatar : DEFAULT_CARD.avatar,
    frame: pick(FRAMES, r.frame, DEFAULT_CARD.frame),
    font: pick(FONTS, r.font, DEFAULT_CARD.font),
    banner: pick(BANNERS, r.banner, DEFAULT_CARD.banner),
    entrance: pick(ENTRANCES, r.entrance, DEFAULT_CARD.entrance),
    badges,
  };
}

/** Las celdas del avatar como números (0 a 4). */
export function avatarCells(avatar: string): number[] {
  const ok = isAvatar(avatar) ? avatar : DEFAULT_CARD.avatar;
  return Array.from(ok, (c) => c.charCodeAt(0) - 48);
}

export function encodeAvatar(cells: readonly number[]): string {
  return Array.from({ length: CELLS }, (_, i) => {
    const v = cells[i] ?? 0;
    return String(Number.isInteger(v) && v >= 0 && v < INK_COUNT ? v : 0);
  }).join('');
}

/** Pinta una celda (devuelve el avatar nuevo). Fuera de la grilla no cambia nada. */
export function paintAvatar(avatar: string, x: number, y: number, ink: number): string {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= AVATAR_SIZE || y >= AVATAR_SIZE) return avatar;
  const cells = avatarCells(avatar);
  cells[y * AVATAR_SIZE + x] = ink;
  return encodeAvatar(cells);
}

export interface CardOption {
  id: string;
  label: string;
  selected: boolean;
  /** false: todavía no se tiene (se muestra apagada con `how`). */
  owned: boolean;
  how?: string;
}

export interface CardSection {
  key: 'frame' | 'font' | 'banner' | 'entrance' | 'badges';
  label: string;
  options: CardOption[];
}

/** Lo que muestra el editor "Mi tarjeta", sección por sección (como editorPlaca.ts de Prodigia). */
export function cardOptions(card: PlayerCard, owned: readonly string[] = []): CardSection[] {
  const sec = <T extends string>(key: CardSection['key'], label: string, list: CardPiece<T>[], cur: T): CardSection => ({
    key,
    label,
    options: list.map((p) => ({ id: p.id, label: p.label, selected: p.id === cur, owned: true })),
  });
  return [
    sec('frame', 'Marco', FRAMES, card.frame),
    sec('font', 'Letra del nombre', FONTS, card.font),
    sec('banner', 'Fondo', BANNERS, card.banner),
    sec('entrance', 'Entrada', ENTRANCES, card.entrance),
    {
      key: 'badges',
      label: 'Insignias',
      options: BADGES.map((b) => ({ id: b.id, label: b.label, selected: card.badges.includes(b.id), owned: owned.includes(b.id), how: b.how })),
    },
  ];
}

/** Elegir una pieza (las insignias se prenden y apagan; hasta 3, solo las que se tienen). */
export function choosePiece(card: PlayerCard, key: CardSection['key'], id: string, owned: readonly string[] = []): PlayerCard {
  if (key === 'badges') {
    const on = card.badges.includes(id);
    const next = on ? card.badges.filter((b) => b !== id) : [...card.badges, id];
    return validateCard({ ...card, badges: next }, owned);
  }
  return validateCard({ ...card, [key]: id }, owned);
}

/** Comparar dos tarjetas (para no mandar lo mismo dos veces). */
export function sameCard(a: PlayerCard, b: PlayerCard): boolean {
  return a.avatar === b.avatar && a.frame === b.frame && a.font === b.font && a.banner === b.banner && a.entrance === b.entrance && a.badges.join() === b.badges.join();
}
