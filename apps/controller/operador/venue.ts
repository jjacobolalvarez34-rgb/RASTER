// "Tu lugar en números" (panel del operador): partidas, gente, quién vuelve, horas pico y qué juego
// se juega más, de las últimas 7 o 30 noches. Lo cuenta el servidor en este computador, sin nombres
// (server/stats/stats.ts); el panel solo lo pide y lo dibuja.

import type { Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents, VenueSummary } from '@raster/shared';

const GAME_NAME: Record<string, string> = { estela: 'SLATER.IO', trazo: 'STICKBRAWL', oruga: 'TANKS TANKS', risco: 'RISCO', derrape: 'DAKART', pulso: 'PULSO', apagon: 'APAGÓN' };
/** Las horas en orden de noche: del mediodía a las 11 de la mañana siguiente. */
const NIGHT_HOURS = [...Array(24).keys()].map((i) => (i + 12) % 24);

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (className) e.className = className;
  return e;
}

const hourLabel = (h: number) => (h === 0 ? '12 a. m.' : h < 12 ? `${h} a. m.` : h === 12 ? '12 p. m.' : `${h - 12} p. m.`);
const dayLabel = (night: string) => {
  const [y, m, d] = night.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });
};

/** Barras horizontales: nombre, barra y número. */
function bars(rows: { label: string; value: number; note?: string }[]): HTMLElement[] {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return rows.map((r) => {
    const li = el('li');
    const bar = el('span', '', 'venue-bar');
    bar.style.setProperty('--w', `${Math.round((r.value / max) * 100)}%`);
    li.append(el('span', r.label, 'venue-name'), bar, el('span', r.note ?? String(r.value), 'venue-num'));
    return li;
  });
}

export function setupVenue(socket: Socket<ServerToClientEvents, ClientToServerEvents>, confirm: (title: string, text: string, ok: string, action: () => void) => void): { refresh(): void } {
  let days = 7;
  const render = (s: VenueSummary | null) => {
    const box = $('venue-block');
    if (!s) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const empty = s.matches === 0 && s.players === 0;
    $('venue-empty').hidden = !empty;
    $('venue-data').hidden = empty;
    const tot = $('venue-totals');
    tot.replaceChildren(
      ...([
        ['Partidas', String(s.matches)],
        ['Personas', String(s.players)],
        ['Volvieron', s.players ? `${s.returning} (${Math.round((s.returning / s.players) * 100)} %)` : '0'],
        ['Hora pico', s.peakHour === null ? '—' : hourLabel(s.peakHour)],
      ] as const).map(([k, v]) => {
        const d = el('div');
        d.append(el('dt', k), el('dd', v));
        return d;
      }),
    );
    $('venue-games').replaceChildren(...bars(s.byGame.map((g) => ({ label: GAME_NAME[g.game] ?? g.game.toUpperCase(), value: g.matches }))));
    // Por hora: solo el tramo con algo (más una hora a cada lado), en orden de noche.
    const used = NIGHT_HOURS.map((h, i) => (s.hours[h]! > 0 ? i : -1)).filter((i) => i >= 0);
    const from = Math.max(0, (used[0] ?? 6) - 1), to = Math.min(23, (used.at(-1) ?? 12) + 1);
    const hmax = Math.max(1, ...s.hours);
    $('venue-hours').replaceChildren(
      ...NIGHT_HOURS.slice(from, to + 1).map((h) => {
        const col = el('div', '', `venue-hour${h === s.peakHour ? ' is-peak' : ''}`);
        col.title = `${hourLabel(h)}: ${s.hours[h]} ${s.hours[h] === 1 ? 'partida' : 'partidas'}`;
        const fill = el('span');
        fill.style.setProperty('--h', `${Math.round((s.hours[h]! / hmax) * 100)}%`);
        col.append(fill, el('small', h % 12 === 0 ? (h === 0 ? '12a' : '12p') : String(h % 12)));
        return col;
      }),
    );
    $('venue-nights').replaceChildren(
      ...bars(
        [...s.nights].reverse().map((n) => ({ label: dayLabel(n.night), value: n.matches, note: `${n.matches} · ${n.players} ${n.players === 1 ? 'persona' : 'personas'}` })),
      ),
    );
  };
  const refresh = (clear = false) => socket.emit('operator:stats', { days, clear }, render);
  for (const b of document.querySelectorAll<HTMLButtonElement>('#venue-range button'))
    b.addEventListener('click', () => {
      days = Number(b.dataset.days) === 30 ? 30 : 7;
      for (const o of document.querySelectorAll<HTMLButtonElement>('#venue-range button')) o.setAttribute('aria-pressed', String(o === b));
      refresh();
    });
  $('venue-refresh').addEventListener('click', () => refresh());
  $('venue-clear').addEventListener('click', () =>
    confirm('¿Borrar los datos del lugar?', 'Se borran las partidas, horas y visitas de todas las noches guardadas en este computador.', 'Borrar', () => refresh(true)),
  );
  return { refresh: () => refresh() };
}
