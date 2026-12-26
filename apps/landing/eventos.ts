// "Eventos de DAKART" en la web (D-151): crear, ver y cancelar carreras con hora. Solo cuentas moderadoras. Quien decide es
// la base (RLS de `dakart_events`): esta página manda el cambio y comprueba que de verdad quedó hecho.

import { NAME_MAX, NOTE_MAX, parseEvents, SPONSOR_MAX, SPONSORS, type DakartEvent } from '../../packages/games/derrape/event.ts';
import { newCode } from '../../packages/games/derrape/wire.ts';
import { activeSession, el, env, headers, loginForm, saveSession, type Session } from './nube.ts';
import { isModerator } from './revisar.ts';

export const LANDS: Record<string, string> = { travesia: 'Travesía: del mar al páramo', nevado: 'Nevado: del frailejón al hielo', duna: 'La Gran Duna: desierto hasta el mar' };
export const LEVELS: Record<string, string> = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' };
const COLUMNS = 'id,code,name,map,level,starts_at,note,sponsors,status';
export type Draft = Omit<DakartEvent, 'code'>;
export type Saved = DakartEvent & { id: string };
/** Por qué no se pudo: falta la tabla, no hay permiso u otra cosa. */
export class EventError extends Error {}

/** Lo que falta para poder crearlo, en palabras; vacío si está bien. */
export function problem(d: Draft, now = Date.now()): string {
  if (d.name.trim().length < 3) return 'Ponle un nombre de tres letras o más.';
  if (!Number.isFinite(d.at)) return 'Escoge el día y la hora.';
  if (d.at < now + 5 * 60_000) return 'La hora tiene que ser al menos cinco minutos después de ahora.';
  if (d.at > now + 366 * 86_400_000) return 'Falta más de un año: revisa la fecha.';
  return '';
}
const why = (status: number): string => (status === 404 ? 'Falta crear la tabla de eventos en la base (supabase/migrations/20261226_dakart_eventos.sql).' : status === 401 || status === 403 ? 'Tu cuenta no puede crear eventos, o la sesión se cerró. Entra otra vez.' : 'No se pudo guardar. Prueba otra vez.');
const json = (key: string, s: Session) => ({ ...headers(key, s.token), 'Content-Type': 'application/json', Prefer: 'return=representation' });
/** Las filas que trae la base, con su número y ya limpias. */
const saved = (rows: unknown): Saved[] => (Array.isArray(rows) ? rows : []).flatMap((r: { id?: unknown }) => parseEvents([r]).map((e) => ({ ...e, id: String(r.id) }))).sort((a, b) => a.at - b.at);

export async function listEvents(url: string, key: string, s: Session, http: typeof fetch = fetch, now = Date.now()): Promise<Saved[]> {
  const res = await http(`${url}/rest/v1/dakart_events?select=${COLUMNS}&status=eq.programado&starts_at=gt.${new Date(now - 3_600_000).toISOString()}&order=starts_at.asc&limit=50`, { headers: headers(key, s.token) });
  if (!res.ok) throw new EventError(why(res.status));
  return saved(await res.json());
}
export async function createEvent(url: string, key: string, s: Session, d: Draft, http: typeof fetch = fetch): Promise<Saved> {
  // El código sale al azar. Si justo ya existe, se prueba con otro.
  for (let i = 0; ; i++) {
    const res = await http(`${url}/rest/v1/dakart_events?select=${COLUMNS}`, { method: 'POST', headers: json(key, s), body: JSON.stringify({ code: newCode(), name: d.name.trim(), map: d.map, level: d.level, starts_at: new Date(d.at).toISOString(), note: d.note.trim(), sponsors: d.sponsors }) });
    if (res.status === 409 && i < 3) continue;
    const [e] = res.ok ? saved(await res.json()) : [];
    if (!e) throw new EventError(why(res.status));
    return e;
  }
}
export async function cancelEvent(url: string, key: string, s: Session, id: string, http: typeof fetch = fetch): Promise<boolean> {
  const res = await http(`${url}/rest/v1/dakart_events?id=eq.${encodeURIComponent(id)}&select=id,status`, { method: 'PATCH', headers: json(key, s), body: JSON.stringify({ status: 'cancelado' }) }).catch(() => null);
  const rows: unknown = res?.ok ? await res.json().catch(() => null) : null;
  return Array.isArray(rows) && (rows[0] as { status?: unknown } | undefined)?.status === 'cancelado';
}
/** Los enlaces que se reparten: para correr y para solo mirar. */
export const linksOf = (code: string, origin: string): { run: string; watch: string } => { const base = `${origin}/jugar/invitados/derrape/`; return { run: `${base}?sala=${code}`, watch: `${base}?ver=${code}` }; };
const whenText = (at: number): string => new Date(at).toLocaleString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });

function field<T extends HTMLElement>(name: string, input: T, hint = ''): T {
  const l = el('label', '', name);
  l.append(input);
  if (hint) l.append(el('small', 'pub-hint', hint));
  return input;
}
const choice = (o: Record<string, string>): HTMLSelectElement => { const s = el('select'); for (const [v, t] of Object.entries(o)) s.append(new Option(t, v)); return s; };

function form(save: (d: Draft) => Promise<void>): HTMLFormElement {
  const f = el('form', 'pub-form'), msg = el('p', 'pub-hint'), send = el('button', 'btn btn-red', 'Crear evento');
  f.dataset.testid = 'event-form';
  msg.setAttribute('role', 'status');
  const name = field('Nombre', Object.assign(el('input'), { type: 'text', required: true, maxLength: NAME_MAX, placeholder: 'Copa del Polvo' }));
  const when = field('Día y hora de la salida', Object.assign(el('input'), { type: 'datetime-local', required: true }), 'En la hora de este computador. Cada quien la ve en la suya.');
  const map = field('Tierra', choice(LANDS)), level = field('Dificultad', choice(LEVELS));
  level.value = 'normal';
  const note = field('Qué cuentan los presentadores (opcional)', Object.assign(el('textarea'), { maxLength: NOTE_MAX, rows: 3 }), 'Sale en letras durante la previa.');
  const by = field('Patrocinadores (opcional)', Object.assign(el('input'), { type: 'text', maxLength: SPONSORS * (SPONSOR_MAX + 2) }), `Hasta ${SPONSORS}, separados por comas. Solo nombres que ya dieron su permiso.`);
  send.type = 'submit';
  f.append(...[name, when, map, level, note, by].map((i) => i.closest('label')!), send, msg);
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d: Draft = { name: name.value, map: map.value, level: level.value, at: new Date(when.value).getTime(), note: note.value, sponsors: by.value.split(',').map((v) => v.trim().slice(0, SPONSOR_MAX)).filter(Boolean).slice(0, SPONSORS) };
    msg.textContent = problem(d) || 'Guardando…';
    if (problem(d)) return;
    send.disabled = true;
    save(d).then(() => { f.reset(); level.value = 'normal'; msg.textContent = 'Listo: ya quedó programado.'; }, (x: unknown) => (msg.textContent = x instanceof EventError ? x.message : 'No se pudo guardar. Prueba otra vez.')).finally(() => (send.disabled = false));
  });
  return f;
}
function row(e: Saved, cancel: () => Promise<boolean>): HTMLLIElement {
  const li = el('li', 'rv-card'), acts = el('div', 'rv-acts'), msg = el('p', 'rv-msg'), links = linksOf(e.code, location.origin);
  li.dataset.testid = 'event-card';
  msg.setAttribute('role', 'status');
  const act = (text: string, go: (b: HTMLButtonElement) => void): void => { const b = el('button', 'btn', text); b.type = 'button'; b.addEventListener('click', () => go(b)); acts.append(b); };
  const copy = (text: string, url: string): void => act(text, () => void navigator.clipboard.writeText(url).then(() => (msg.textContent = 'Enlace copiado.'), () => (msg.textContent = url)));
  copy('Copiar enlace para correr', links.run);
  copy('Copiar enlace para ver', links.watch);
  let sure = false;
  act('Cancelar evento', (b) => {
    if (!sure) { sure = true; b.textContent = 'Sí, cancelar'; msg.textContent = 'Deja de salir en el juego. No se puede deshacer.'; return; }
    b.disabled = true;
    void cancel().then((ok) => { if (ok) { li.classList.add('is-done'); acts.remove(); msg.textContent = 'Cancelado.'; } else { b.disabled = false; msg.textContent = 'No se pudo cancelar. Prueba otra vez.'; } });
  });
  li.append(el('p', 'rv-kind', whenText(e.at)), el('h2', 'rv-title', e.name), el('p', 'rv-fact', `${LANDS[e.map]} · ${LEVELS[e.level]} · código ${e.code}`));
  if (e.sponsors.length) li.append(el('p', 'rv-fact', `Apoyan: ${e.sponsors.join(', ')}`));
  if (e.note) li.append(el('p', 'rv-text', e.note));
  li.append(acts, msg);
  return li;
}

export function mountEvents(host: HTMLElement): void {
  const { url, key } = env();
  if (!url || !key) { host.replaceChildren(el('p', 'community-state', 'La comunidad todavía no está conectada en esta página.')); return; }
  const show = async (): Promise<void> => {
    const s = await activeSession(url, key);
    if (!s) { host.replaceChildren(loginForm('Entra con tu cuenta de moderador.', () => void show())); return; }
    const state = el('p', 'community-state', 'Cargando…'), out = el('button', 'btn mine-out', 'Salir de la cuenta');
    state.setAttribute('role', 'status');
    out.type = 'button';
    out.addEventListener('click', () => { saveSession(null); void show(); });
    host.replaceChildren(state);
    try {
      if (!(await isModerator(url, key, s))) { state.textContent = 'Esta cuenta no puede crear eventos. Entra con una cuenta de moderador.'; host.append(out); return; }
      const list = el('ul', 'rv-list');
      list.style.marginTop = '24px';
      const session = async (): Promise<Session> => { const n = await activeSession(url, key); if (!n) throw new EventError('La sesión se cerró: recarga la página y entra otra vez.'); return n; };
      const load = async (): Promise<void> => {
        const all = await listEvents(url, key, await session());
        state.textContent = all.length ? (all.length === 1 ? 'Hay un evento programado.' : `Hay ${all.length} eventos programados.`) : 'No hay eventos programados.';
        list.replaceChildren(...all.map((e) => row(e, async () => cancelEvent(url, key, await session(), e.id))));
      };
      await load();
      host.append(form(async (d) => { await createEvent(url, key, await session(), d); await load(); }), list, out);
    } catch (x) {
      state.textContent = x instanceof EventError ? x.message : 'No se pudo cargar ahora. Prueba otra vez en un rato.';
      host.append(out);
    }
  };
  void show();
}

const host = typeof document === 'undefined' ? null : document.getElementById('events');
if (host) mountEvents(host);
