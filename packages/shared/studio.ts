// RASTER Estudio v0 (Etapa 8, D-049): que un bar, una marca o un artista proyecte su logo sin
// programar. Un "arte" es solo datos (D-011): una imagen subida + un efecto + color, tamaño,
// intensidad y fondo. El servidor guarda imágenes y artes; la pantalla y la vista previa del panel
// dibujan el arte con la misma cuenta (`studio-render.ts`), como muro de LED.

import { isLottie } from './lottie.ts';
import { crossed, parseHHMM, VISUAL_SCENES, type VisualScene } from './visual.ts';

export type ArtEffect = 'pulso' | 'agudos' | 'glitch' | 'particulas' | 'barrido' | 'ola';
export const ART_EFFECTS: readonly ArtEffect[] = ['pulso', 'agudos', 'glitch', 'particulas', 'barrido', 'ola'];
export const ART_EFFECT_NAME: Record<ArtEffect, string> = {
  pulso: 'Pulso con el bajo',
  agudos: 'Color con los agudos',
  glitch: 'Glitch',
  particulas: 'Partículas',
  barrido: 'Barrido raster',
  ola: 'Ola',
};

/** 'original' respeta los colores de la imagen; los demás la pintan con un color de la marca. */
export type ArtColor = 'original' | 'blanco' | 'azul' | 'magenta' | 'rojo' | 'verde';
export const ART_COLORS: readonly ArtColor[] = ['original', 'blanco', 'azul', 'magenta', 'rojo', 'verde'];
export const ART_COLOR_NAME: Record<ArtColor, string> = {
  original: 'Sus colores',
  blanco: 'Blanco',
  azul: 'Azul',
  magenta: 'Magenta',
  rojo: 'Rojo',
  verde: 'Verde',
};

/** Detrás del logo: negro o una de las escenas de RASTER VISUAL (más tenue). */
export type ArtBackground = 'negro' | VisualScene;
export const ART_BACKGROUNDS: readonly ArtBackground[] = ['negro', ...VISUAL_SCENES];

/** Una imagen subida (logo, afiche…). El archivo queda en los datos de RASTER (estudio/<id>). */
export interface StudioAsset {
  id: string;
  name: string;
  mime: StudioMime;
  bytes: number;
}

export interface StudioArt {
  id: string;
  name: string;
  /** Id de la imagen (null = solo texto, un cartel). */
  asset: string | null;
  /** Texto del cartel (debajo de la imagen, o solo). Hasta 48 letras; si no cabe, corre. */
  texto: string;
  effect: ArtEffect;
  color: ArtColor;
  /** Alto del logo, en % del alto de la pared (20–95). */
  size: number;
  /** Cuánto se mueve con la música (0–100). */
  intensity: number;
  fondo: ArtBackground;
  /** Horario (opcional, "HH:MM"): a la hora `desde` sale este arte en la pared y a la hora `hasta` vuelven las escenas. */
  desde: string | null;
  hasta: string | null;
  /** Cuenta regresiva hasta esta hora ("HH:MM"), en un renglón debajo del texto. null = sin cuenta. */
  cuenta: string | null;
}

export interface StudioState {
  assets: StudioAsset[];
  arts: StudioArt[];
}

/** 'application/json' es una animación Lottie (After Effects). */
export type StudioMime = 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp' | 'video/mp4' | 'video/webm' | 'application/json';

export const MAX_ASSETS = 24;
export const MAX_ARTS = 24;
/** Tamaño máximo de una imagen subida. Un logo pesa mucho menos; un afiche grande entra. */
export const MAX_ASSET_BYTES = 3 * 1024 * 1024;
/** Tamaño máximo de un video (un loop corto; en la pared se ve a 160 × 90 celdas). */
export const MAX_VIDEO_BYTES = 40 * 1024 * 1024;
export const STUDIO_ID = /^[a-z0-9]{4,16}$/;
export const ART_TEXT_MAX = 48;
export const MIME_EXT: Record<StudioMime, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'application/json': 'json' };

/** ¿Es un video? */
export const isVideo = (mime: StudioMime): boolean => mime.startsWith('video/');
/** ¿Es una animación Lottie? */
export const isLottieMime = (mime: StudioMime): boolean => mime === 'application/json';
/** ¿Se mueve? (video, GIF animado o Lottie: la pantalla lo redibuja cuadro a cuadro). */
export const isMoving = (mime: StudioMime): boolean => isVideo(mime) || mime === 'image/gif' || isLottieMime(mime);

/**
 * Qué archivo es mirando sus primeros bytes (no el nombre ni lo que diga quien lo sube). Solo PNG,
 * JPEG, GIF, WebP y videos MP4 o WebM: SVG no, porque puede llevar código adentro.
 */
export function sniffImage(b: Uint8Array): StudioMime | null {
  const at = (i: number, ...v: number[]) => v.every((x, k) => b[i + k] === x);
  if (b.length >= 8 && at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (b.length >= 3 && at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (b.length >= 6 && (at(0, 0x47, 0x49, 0x46, 0x38, 0x37, 0x61) || at(0, 0x47, 0x49, 0x46, 0x38, 0x39, 0x61))) return 'image/gif';
  if (b.length >= 12 && at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  if (b.length >= 12 && at(4, 0x66, 0x74, 0x79, 0x70)) return 'video/mp4'; // "ftyp"
  if (b.length >= 4 && at(0, 0x1a, 0x45, 0xdf, 0xa3)) return 'video/webm'; // EBML
  return null;
}

/** Como `sniffImage`, y además animaciones Lottie (un JSON que se lee entero para revisarlo). */
export function sniffAsset(b: Uint8Array): StudioMime | null {
  return sniffImage(b) ?? (b.length <= MAX_ASSET_BYTES && isLottie(b) ? 'application/json' : null);
}

/** Nombre limpio (sin caracteres de control), de 1 a 32 letras. */
export function cleanStudioName(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  // eslint-disable-next-line no-control-regex
  const s = v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 32).trim();
  return s || fallback;
}

/** Arte nuevo con valores que se ven bien de entrada. */
export function newArt(id: string, asset: string | null, name = 'Mi arte', texto = ''): StudioArt {
  return { id, name, asset, texto, effect: 'pulso', color: 'original', size: 55, intensity: 60, fondo: 'negro', desde: null, hasta: null, cuenta: null };
}

/**
 * Plantillas listas para un bar: un toque y queda un arte armado que solo hay que ajustar (el texto,
 * la hora). Son datos como cualquier arte; la imagen se le puede poner después.
 */
export interface ArtTemplate {
  id: string;
  name: string;
  /** Para qué sirve y qué conviene cambiar. */
  how: string;
  art: Pick<StudioArt, 'texto' | 'effect' | 'color' | 'size' | 'intensity' | 'fondo' | 'cuenta'>;
}
export const ART_TEMPLATES: readonly ArtTemplate[] = [
  { id: 'bienvenida', name: 'Bienvenida', how: 'Para recibir a la gente. Cambia el texto por el nombre del lugar.', art: { texto: 'BIENVENIDOS', effect: 'barrido', color: 'blanco', size: 55, intensity: 50, fondo: 'negro', cuenta: null } },
  { id: 'hora-feliz', name: 'Hora feliz', how: 'Cuenta hasta que empieza. Pon la hora en "Cuenta regresiva".', art: { texto: 'HORA FELIZ EN', effect: 'agudos', color: 'magenta', size: 60, intensity: 60, fondo: 'latido', cuenta: '18:00' } },
  { id: 'promo', name: 'Promo', how: 'Una oferta corta. Si el texto es largo, corre.', art: { texto: '2X1 HASTA LAS 12', effect: 'glitch', color: 'rojo', size: 60, intensity: 55, fondo: 'negro', cuenta: null } },
  { id: 'cumple', name: 'Cumpleaños', how: 'Escribe el nombre después de FELIZ CUMPLE.', art: { texto: 'FELIZ CUMPLE', effect: 'particulas', color: 'verde', size: 60, intensity: 70, fondo: 'ecualizador', cuenta: null } },
  { id: 'cuenta', name: 'Cuenta regresiva', how: 'Para año nuevo o el inicio de un show. Pon la hora.', art: { texto: 'FALTAN', effect: 'pulso', color: 'blanco', size: 70, intensity: 60, fondo: 'marea', cuenta: '00:00' } },
  { id: 'karaoke', name: 'Karaoke', how: 'Anuncia la noche de karaoke o la banda.', art: { texto: 'KARAOKE ESTA NOCHE', effect: 'ola', color: 'azul', size: 60, intensity: 60, fondo: 'negro', cuenta: null } },
  { id: 'ultima', name: 'Última ronda', how: 'Para avisar que se cierra la barra.', art: { texto: 'ÚLTIMA RONDA', effect: 'pulso', color: 'rojo', size: 65, intensity: 50, fondo: 'negro', cuenta: null } },
  { id: 'wifi', name: 'Wifi', how: 'Cambia el nombre de la red y la clave.', art: { texto: 'WIFI: MI RED  CLAVE: 1234', effect: 'barrido', color: 'blanco', size: 45, intensity: 30, fondo: 'negro', cuenta: null } },
];

/** Un arte nuevo armado con una plantilla (con la imagen que se quiera, o solo texto). */
export function artFromTemplate(id: string, tpl: ArtTemplate, asset: string | null = null): StudioArt {
  return { ...newArt(id, asset, tpl.name), ...tpl.art };
}

/** Texto limpio para el cartel: una línea, sin caracteres de control, hasta 48 letras. */
export function cleanArtText(v: unknown): string {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return [...v.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim()].slice(0, ART_TEXT_MAX).join('').trim();
}

/** Valida y limpia un arte que llega del panel. null si algo no sirve (la imagen se revisa aparte). */
export function cleanArt(raw: unknown): StudioArt | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !STUDIO_ID.test(r.id)) return null;
  if (r.asset !== null && (typeof r.asset !== 'string' || !STUDIO_ID.test(r.asset))) return null;
  const texto = cleanArtText(r.texto);
  // Un arte necesita imagen, texto o cuenta regresiva.
  if (r.asset === null && !texto && !r.cuenta) return null;
  if (!ART_EFFECTS.includes(r.effect as ArtEffect)) return null;
  if (!ART_COLORS.includes(r.color as ArtColor)) return null;
  if (!ART_BACKGROUNDS.includes(r.fondo as ArtBackground)) return null;
  const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v) : null);
  const size = num(r.size, 20, 95), intensity = num(r.intensity, 0, 100);
  if (size === null || intensity === null) return null;
  const hora = (v: unknown) => (v === undefined || v === null || v === '' ? null : parseHHMM(v) === null ? undefined : (v as string));
  const desde = hora(r.desde), hasta = hora(r.hasta), cuenta = hora(r.cuenta);
  if (desde === undefined || hasta === undefined || cuenta === undefined) return null;
  return {
    id: r.id,
    name: cleanStudioName(r.name, 'Mi arte'),
    asset: r.asset,
    texto,
    effect: r.effect as ArtEffect,
    color: r.color as ArtColor,
    size,
    intensity,
    fondo: r.fondo as ArtBackground,
    desde,
    hasta,
    cuenta,
  };
}

/**
 * Horario de los artes: qué hacer al pasar del minuto `prev` al `now` (minutos del día). Si se pasa
 * por el `desde` de un arte, sale ese arte (y se prenden las visuales); si se pasa por el `hasta`
 * del que se está mostrando, vuelven las escenas. null = nada que hacer. Como el horario de la
 * noche, actúa solo al pasar por la hora: lo que el operador cambie a mano entre medio se respeta.
 */
export function artScheduleAction(arts: readonly Pick<StudioArt, 'id' | 'desde' | 'hasta'>[], prev: number, now: number, showing: string | null): { on: true; art: string } | { art: null } | null {
  for (const a of arts) {
    const d = parseHHMM(a.desde);
    if (d !== null && crossed(prev, now, d)) return { on: true, art: a.id };
  }
  const cur = showing ? arts.find((a) => a.id === showing) : undefined;
  const h = cur ? parseHHMM(cur.hasta) : null;
  if (h !== null && crossed(prev, now, h)) return { art: null };
  return null;
}

/** Cuánto falta para la hora `hhmm` (segundos, 0 a 24 h). Si pasó hace menos de 10 min, negativo. */
export function secondsUntil(hhmm: string, now: Date): number | null {
  const m = parseHHMM(hhmm);
  if (m === null) return null;
  const nowS = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  let d = (m * 60 - nowS + 86400) % 86400;
  if (d > 86400 - 600) d -= 86400; // recién pasó: se muestra "¡YA!" un rato
  return d;
}

/** La cuenta como se ve en la pared: "H:MM:SS", "MM:SS" o "¡YA!". */
export function countdownText(hhmm: string, now: Date): string {
  const d = secondsUntil(hhmm, now);
  if (d === null) return '';
  if (d <= 0) return '¡YA!';
  const h = Math.floor(d / 3600), m = Math.floor((d % 3600) / 60), s = d % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
}

/** El texto que se dibuja ahora: el del arte y, si tiene cuenta, la cuenta en su propio renglón. */
export function artText(art: Pick<StudioArt, 'texto' | 'cuenta'>, now: Date): string {
  if (!art.cuenta) return art.texto;
  const c = countdownText(art.cuenta, now);
  return art.texto ? `${art.texto}\n${c}` : c;
}
