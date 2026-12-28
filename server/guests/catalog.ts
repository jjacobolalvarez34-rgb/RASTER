// Catálogo de juegos invitados (D-016): juegos web de otras personas, guardados en
// apps/screen/public/invitados/<id>/ con un raster.json que dice qué tecla aprieta
// cada botón del celular. El juego no necesita cambios.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACTIONS, GUEST_PAD_BUTTONS, type Action, type GuestButton, type GuestGame, type GuestPadButton } from '@raster/shared';

const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,40}$/;
const SAFE_ENTRY = /^[\w./-]+\.html?$/;

/** Valida un raster.json. Devuelve el juego o un error legible. */
export function parseGuest(id: string, raw: unknown): GuestGame | string {
  if (!SAFE_ID.test(id)) return 'la carpeta debe llamarse en minúsculas, números y guiones';
  if (!raw || typeof raw !== 'object') return 'raster.json vacío o mal escrito';
  const r = raw as Record<string, unknown>;
  if (typeof r.name !== 'string' || !r.name.trim()) return 'falta "name"';
  const entry = typeof r.entry === 'string' ? r.entry : 'index.html';
  if (!SAFE_ENTRY.test(entry) || entry.includes('..')) return '"entry" debe ser un .html dentro de la carpeta';
  const players = typeof r.players === 'number' && r.players >= 1 && r.players <= 8 ? Math.floor(r.players) : 1;
  if (!Array.isArray(r.buttons) || r.buttons.length === 0) return 'faltan "buttons"';
  const buttons: GuestButton[] = [];
  for (const b of r.buttons as Record<string, unknown>[]) {
    if (!b || !ACTIONS.includes(b.action as Action)) return `botón con "action" inválida (usa: ${ACTIONS.join(', ')})`;
    if (typeof b.code !== 'string' || typeof b.key !== 'string') return 'cada botón necesita "code" y "key" de teclado';
    if (buttons.some((x) => x.action === b.action)) return `"action" repetida: ${b.action}`;
    buttons.push({
      action: b.action as Action,
      code: b.code,
      key: b.key,
      label: typeof b.label === 'string' && b.label.trim() ? b.label.trim().slice(0, 16) : String(b.action),
    });
  }
  let pad: Partial<Record<GuestPadButton, string>> | undefined;
  if (r.pad !== undefined) {
    if (!r.pad || typeof r.pad !== 'object' || Array.isArray(r.pad)) return '"pad" debe ser un objeto: { "a": "Space", "rb": "KeyX", … }';
    pad = {};
    for (const [btn, code] of Object.entries(r.pad as Record<string, unknown>)) {
      if (!GUEST_PAD_BUTTONS.includes(btn as GuestPadButton)) return `"pad" con un botón que no existe: ${btn} (usa: ${GUEST_PAD_BUTTONS.join(', ')})`;
      if (typeof code !== 'string' || !/^[A-Za-z0-9]{2,20}$/.test(code)) return `"pad.${btn}" debe ser un código de tecla, ej. "Space" o "KeyX"`;
      pad[btn as GuestPadButton] = code;
    }
  }
  return {
    id,
    name: r.name.trim().slice(0, 40),
    ...(typeof r.author === 'string' ? { author: r.author.trim().slice(0, 40) } : {}),
    entry,
    players,
    buttons,
    ...(r.gestures === true ? { gestures: true } : {}),
    ...(pad ? { pad } : {}),
    ...(r.padEvents === true ? { padEvents: true } : {}),
    ...(r.touch === true ? { touch: true } : {}),
    ...(typeof r.controls === 'string' && r.controls.trim() ? { controls: r.controls.trim().slice(0, 200) } : {}),
  };
}

/**
 * Lee todos los juegos invitados de la carpeta. Los que tienen errores se avisan y se saltan.
 * `sourceDirs`: en desarrollo, otras carpetas donde puede estar la página del juego (los que
 * vienen con RASTER escritos en TypeScript, como RISCO, tienen la página fuera de public/).
 */
export function loadGuests(dir: string, warn: (msg: string) => void = console.warn, sourceDirs: string[] = [], opts: { tests?: boolean } = {}): GuestGame[] {
  if (!existsSync(dir)) return [];
  const games: GuestGame[] = [];
  for (const id of readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
    const file = join(dir, id, 'raster.json');
    if (!existsSync(file)) continue;
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      warn(`Juego invitado "${id}": raster.json no es JSON válido`);
      continue;
    }
    // "soloPruebas": juegos que existen para las pruebas (la demo Salto); no salen en el catálogo.
    if ((raw as { soloPruebas?: unknown })?.soloPruebas === true && !opts.tests) continue;
    const game = parseGuest(id, raw);
    if (typeof game === 'string') warn(`Juego invitado "${id}": ${game}`);
    else if (![dir, ...sourceDirs].some((d) => existsSync(join(d, id, game.entry)))) warn(`Juego invitado "${id}": no está ${game.entry}`);
    else games.push(game);
  }
  return games.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}
