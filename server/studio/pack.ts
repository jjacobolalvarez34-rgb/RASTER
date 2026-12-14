// Archivos .raster del servidor (D-063): arma el de un arte del Estudio o el del lugar, y abre los
// que llegan (del panel, de la pantalla o bajados de la comunidad). Todo pasa por las mismas
// revisiones que el resto: el Estudio reconoce cada archivo por sus bytes y limpia el arte, y el
// lugar se valida como el que viene de la nube.

import { decodePack, encodePack, type PackKind } from '@raster/shared';
import type { CalibrationStore } from '../calibration/store.ts';
import type { StudioStore } from './studio.ts';

/** El archivo de un arte del Estudio (con su imagen, video o animación), o null si no existe. */
export function artPack(studio: StudioStore, id: string, author = ''): { name: string; bytes: Uint8Array } | null {
  const art = studio.get().arts.find((a) => a.id === id);
  if (!art) return null;
  const file = art.asset ? studio.readAsset(art.asset) : null;
  if (art.asset && !file) return null;
  // El horario es de este lugar: no viaja.
  const data: Partial<typeof art> = { ...art };
  delete data.id;
  delete data.asset;
  delete data.desde;
  delete data.hasta;
  const bytes = encodePack({ kind: 'arte', name: art.name, author, created: new Date().toISOString(), data, files: file ? [new Uint8Array(file.data)] : [] });
  return { name: art.name, bytes };
}

/** El archivo del lugar entero (todos los montajes). */
export function venuePack(calibration: CalibrationStore, author = ''): { name: string; bytes: Uint8Array } {
  const { venue, data } = calibration.exportVenue();
  return { name: venue, bytes: encodePack({ kind: 'lugar', name: venue, author, created: new Date().toISOString(), data, files: [] }) };
}

export type OpenResult =
  | { ok: true; kind: PackKind; name: string; author: string; changed: 'studio' | 'calibration' }
  | { ok: false; error: string; confirm?: boolean };

/**
 * Abre un archivo .raster. Un lugar reemplaza la calibración de este equipo: solo se aplica con
 * `replaceVenue` (quien lo abre lo confirmó); si no, se contesta pidiendo confirmar.
 */
export function openPack(bytes: Uint8Array, stores: { studio: StudioStore; calibration: CalibrationStore }, replaceVenue = false): OpenResult {
  const p = decodePack(bytes);
  if (typeof p === 'string') return { ok: false, error: p };
  if (p.kind === 'arte') {
    if (p.files.length > 1) return { ok: false, error: 'El archivo no trae un arte que sirva.' };
    const art = stores.studio.importArt({ ...(p.data as object), name: (p.data as { name?: unknown })?.name ?? p.name }, p.files[0] ?? null);
    if (typeof art === 'string') return { ok: false, error: art };
    return { ok: true, kind: 'arte', name: art.name, author: p.author, changed: 'studio' };
  }
  if (!replaceVenue) return { ok: false, confirm: true, error: `"${p.name}" es un lugar: reemplaza la calibración de este equipo (todos sus montajes).` };
  if (!stores.calibration.importVenue(p.data)) return { ok: false, error: 'El archivo no trae un lugar que sirva.' };
  return { ok: true, kind: 'lugar', name: p.name, author: p.author, changed: 'calibration' };
}
