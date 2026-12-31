// "Avisos" en la web (D-181): escribir y retirar los mensajes que salen en las aplicaciones, y cerrarlas si hace falta. Solo
// cuentas moderadoras. Quien decide es la base (RLS de `app_notices`): esta página manda el cambio y comprueba que quedó.

import { BODY_MAX, isLink, isVersion, LINK_MAX, NOTICE_COLUMNS, parseNotices, TITLE_MAX, type Notice, type NoticeKind, type NoticePlace } from '../../packages/shared/notices.ts';
import { activeSession, el, env, headers, loginForm, saveSession, type Session } from './nube.ts';
import { isModerator } from './revisar.ts';

export const KINDS: Record<NoticeKind, string> = { aviso: 'Un aviso: se lee y se cierra', cierre: 'Cerrar: no deja entrar hasta que lo retires' };
export const APPS: Record<string, string> = { raster: 'Todo RASTER', derrape: 'Solo DAKART', pulso: 'Solo PULSO', apagon: 'Solo APAGÓN', risco: 'Solo RISCO', trazo: 'Solo STICKBRAWL', oruga: 'Solo TANKS TANKS', estela: 'Solo SLATER.IO' };
export const PLACES: Record<NoticePlace, string> = { todas: 'En todas partes', instalada: 'Solo donde está instalado', web: 'Solo en la página' };
export type Draft = Omit<Notice, 'id'>;
export class NoticeError extends Error {}

/** Lo que falta para poder publicarlo, en palabras; vacío si está bien. */
export function problem(d: Draft, now = Date.now()): string {
  if (d.title.trim().length < 3) return 'Ponle un título de tres letras o más.';
  if (d.kind === 'cierre' && d.body.trim().length < 10) return 'Explica por qué está cerrado: es lo único que va a ver la gente.';
  if (d.link && !isLink(d.link)) return 'El enlace tiene que empezar por https:// y no llevar espacios.';
  if (d.upTo && !isVersion(d.upTo)) return 'La versión va con tres números, como 0.6.4.';
  if (d.upTo && d.place === 'web') return 'La página siempre es la última versión: quita la versión o escoge otro lugar.';
  if (d.ends !== null && !(d.ends > now)) return 'La fecha de cierre ya pasó.';
  return '';
}
const why = (status: number): string => (status === 404 ? 'Falta crear la tabla de avisos en la base (supabase/migrations/20261228_avisos.sql).' : status === 401 || status === 403 ? 'Tu cuenta no puede publicar avisos, o la sesión se cerró. Entra otra vez.' : 'No se pudo guardar. Prueba otra vez.');
const json = (key: string, s: Session) => ({ ...headers(key, s.token), 'Content-Type': 'application/json', Prefer: 'return=representation' });

export async function listNotices(url: string, key: string, s: Session, http: typeof fetch = fetch): Promise<Notice[]> {
  const res = await http(`${url}/rest/v1/app_notices?select=${NOTICE_COLUMNS}&status=eq.activo&order=created_at.desc&limit=30`, { headers: headers(key, s.token) });
  if (!res.ok) throw new NoticeError(why(res.status));
  return parseNotices(await res.json());
}
export async function createNotice(url: string, key: string, s: Session, d: Draft, http: typeof fetch = fetch): Promise<Notice> {
  const body = { kind: d.kind, app: d.app, place: d.place, title: d.title.trim(), body: d.body.trim(), link: d.link, up_to: d.upTo, ends_at: d.ends === null ? null : new Date(d.ends).toISOString() };
  const res = await http(`${url}/rest/v1/app_notices?select=${NOTICE_COLUMNS}`, { method: 'POST', headers: json(key, s), body: JSON.stringify(body) });
  const [n] = res.ok ? parseNotices(await res.json()) : [];
  if (!n) throw new NoticeError(why(res.status));
  return n;
}
export async function retireNotice(url: string, key: string, s: Session, id: string, http: typeof fetch = fetch): Promise<boolean> {
  const res = await http(`${url}/rest/v1/app_notices?id=eq.${encodeURIComponent(id)}&select=id,status`, { method: 'PATCH', headers: json(key, s), body: JSON.stringify({ status: 'retirado' }) }).catch(() => null);
  const rows: unknown = res?.ok ? await res.json().catch(() => null) : null;
  return Array.isArray(rows) && (rows[0] as { status?: unknown } | undefined)?.status === 'retirado';
}

function field<T extends HTMLElement>(name: string, input: T, hint = ''): T {
  const l = el('label', '', name);
  l.append(input);
  if (hint) l.append(el('small', 'pub-hint', hint));
  return input;
}
const choice = (o: Record<string, string>): HTMLSelectElement => { const s = el('select'); for (const [v, t] of Object.entries(o)) s.append(new Option(t, v)); return s; };

function form(save: (d: Draft) => Promise<void>): HTMLFormElement {
  const f = el('form', 'pub-form'), msg = el('p', 'pub-hint'), send = el('button', 'btn btn-red', 'Publicar');
  f.dataset.testid = 'notice-form';
  msg.setAttribute('role', 'status');
  const kind = field('Qué es', choice(KINDS)), app = field('Para qué', choice(APPS)), place = field('Dónde', choice(PLACES));
  const title = field('Título', Object.assign(el('input'), { type: 'text', required: true, maxLength: TITLE_MAX, placeholder: 'Este sábado hay copa de DAKART' }));
  const body = field('Mensaje', Object.assign(el('textarea'), { maxLength: BODY_MAX, rows: 4 }), 'Corto: se lee de pie frente a la pantalla.');
  const link = field('Enlace (opcional)', Object.assign(el('input'), { type: 'url', maxLength: LINK_MAX, placeholder: 'https://' }));
  const upTo = field('Solo hasta la versión (opcional)', Object.assign(el('input'), { type: 'text', maxLength: 11, placeholder: '0.6.4' }), 'Le sale a quien tenga esa o una anterior. Sirve para pedir que actualicen.');
  const ends = field('Hasta cuándo (opcional)', Object.assign(el('input'), { type: 'datetime-local' }), 'Vacío: hasta que lo retires.');
  send.type = 'submit';
  f.append(...[kind, app, place, title, body, link, upTo, ends].map((i) => i.closest('label')!), send, msg);
  let sure = false;
  const calm = (): void => { sure = false; send.textContent = 'Publicar'; };
  f.addEventListener('input', () => { calm(); msg.textContent = ''; });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const d: Draft = { kind: kind.value as NoticeKind, app: app.value, place: place.value as NoticePlace, title: title.value, body: body.value, link: link.value.trim(), upTo: upTo.value.trim(), ends: ends.value ? new Date(ends.value).getTime() : null };
    const bad = problem(d);
    if (bad) { msg.textContent = bad; return; }
    if (d.kind === 'cierre' && !sure) {
      sure = true;
      send.textContent = 'Sí, cerrar';
      msg.textContent = `Se cierra ${d.app === 'raster' ? 'RASTER completo' : APPS[d.app]!.replace('Solo ', '')}${d.upTo ? `, versiones hasta la ${d.upTo}` : ''}, ${PLACES[d.place].toLowerCase()}. Nadie podrá entrar mientras tenga internet. Toca otra vez para confirmar.`;
      return;
    }
    msg.textContent = 'Publicando…';
    send.disabled = true;
    save(d).then(() => { f.reset(); msg.textContent = 'Listo. A quien lo tenga abierto le puede tardar 15 minutos.'; }, (x: unknown) => (msg.textContent = x instanceof NoticeError ? x.message : 'No se pudo guardar. Prueba otra vez.')).finally(() => { send.disabled = false; calm(); });
  });
  return f;
}
function row(n: Notice, retire: () => Promise<boolean>): HTMLLIElement {
  const li = el('li', 'rv-card'), acts = el('div', 'rv-acts'), msg = el('p', 'rv-msg'), b = el('button', 'btn', 'Retirar');
  li.dataset.testid = 'notice-card';
  msg.setAttribute('role', 'status');
  b.type = 'button';
  b.addEventListener('click', () => {
    b.disabled = true;
    void retire().then((ok) => { if (ok) { li.classList.add('is-done'); acts.remove(); msg.textContent = 'Retirado.'; } else { b.disabled = false; msg.textContent = 'No se pudo retirar. Prueba otra vez.'; } });
  });
  acts.append(b);
  const until = n.ends === null ? '' : ` · ${n.ends > Date.now() ? 'hasta' : 'venció'} ${new Date(n.ends).toLocaleString('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}`;
  li.append(el('p', 'rv-kind', n.kind === 'cierre' ? 'Cerrado' : 'Aviso'), el('h2', 'rv-title', n.title), el('p', 'rv-fact', `${APPS[n.app] ?? n.app} · ${PLACES[n.place]}${n.upTo ? ` · hasta la ${n.upTo}` : ''}${until}`));
  if (n.body) li.append(el('p', 'rv-text', n.body));
  if (n.link) li.append(el('p', 'rv-fact', n.link));
  li.append(acts, msg);
  return li;
}

export function mountNotices(host: HTMLElement): void {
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
      if (!(await isModerator(url, key, s))) { state.textContent = 'Esta cuenta no puede publicar avisos. Entra con una cuenta de moderador.'; host.append(out); return; }
      const list = el('ul', 'rv-list');
      list.style.marginTop = '24px';
      const session = async (): Promise<Session> => { const n = await activeSession(url, key); if (!n) throw new NoticeError('La sesión se cerró: recarga la página y entra otra vez.'); return n; };
      const load = async (): Promise<void> => {
        const all = await listNotices(url, key, await session());
        state.textContent = all.length ? (all.length === 1 ? 'Hay un aviso puesto.' : `Hay ${all.length} avisos puestos.`) : 'No hay ningún aviso puesto.';
        list.replaceChildren(...all.map((n) => row(n, async () => retireNotice(url, key, await session(), n.id))));
      };
      await load();
      host.append(form(async (d) => { await createNotice(url, key, await session(), d); await load(); }), list, out);
    } catch (x) {
      state.textContent = x instanceof NoticeError ? x.message : 'No se pudo cargar ahora. Prueba otra vez en un rato.';
      host.append(out);
    }
  };
  void show();
}

const host = typeof document === 'undefined' ? null : document.getElementById('notices');
if (host) mountNotices(host);
