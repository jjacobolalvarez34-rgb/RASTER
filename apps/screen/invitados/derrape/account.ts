// DAKART: la cuenta de RASTER dentro del juego (D-166). La misma sesión que usan la web y PULSO. Jugar nunca la pide: sin
// internet o sin cuenta, todo se guarda en este equipo como siempre.

import { readCareer } from '../../../../packages/games/derrape/career.ts';
import { join, same, type Look, type Save } from '../../../../packages/games/derrape/save.ts';
import { readProgress } from '../../../../packages/games/derrape/story.ts';
import { cleanName } from '../../../../packages/games/derrape/wire.ts';

export interface Session { token: string; refresh: string; expires: number; uid: string }
interface Cloud { url: string; key: string }
/** Lo que la cuenta necesita del juego. */
export interface Home {
  /** Lo que hay ahora en este equipo. */
  read(): Save;
  /** Pone lo que quedó después de juntar. */
  write(s: Save): void;
  /** Se puede cambiar lo de aquí: no hay una carrera en curso. */
  ready(): boolean;
  /** El nombre todavía es uno de los que pone el juego. */
  unnamed(): boolean;
  changed(): void;
}
/** La sesión que comparten la web, PULSO y DAKART. */
const SESSION = 'raster-web-sesion', LAST = 'derrape-nube';
const TABLE = '/rest/v1/dakart_profiles', FIELDS = 'name,look,progress,rally';
class Refused extends Error { readonly status: number; constructor(text: string, status = 0) { super(text); this.status = status; } }

export const goodCloud = (v: unknown): Cloud | null => {
  const c = (v ?? {}) as Partial<Cloud>;
  return typeof c.url === 'string' && /^https:\/\//.test(c.url) && typeof c.key === 'string' && c.key.length > 10 && !c.key.startsWith('sb_secret_') ? { url: c.url.replace(/\/+$/, ''), key: c.key } : null;
};
export function sessionOf(v: unknown, now: number): Session | null {
  const j = (v ?? {}) as { access_token?: unknown; refresh_token?: unknown; expires_in?: unknown; user?: { id?: unknown } };
  if (typeof j.access_token !== 'string' || typeof j.refresh_token !== 'string' || typeof j.user?.id !== 'string') return null;
  return { token: j.access_token, refresh: j.refresh_token, uid: j.user.id, expires: now + Math.min(86400, Math.max(60, Number(j.expires_in) || 3600)) * 1000 };
}
/** Lo que contestó la nube, dicho para la gente. */
export function sayWhy(status: number, v: unknown): string {
  const j = (v ?? {}) as Record<string, unknown>, code = String(j.error_code ?? j.code ?? j.error ?? ''), text = String(j.msg ?? j.message ?? j.error_description ?? '');
  if (/invalid_credentials|invalid_grant/.test(code) || /invalid login/i.test(text)) return 'Correo o contraseña incorrectos.';
  if (/not_confirmed/.test(code) || /not confirmed/i.test(text)) return 'Falta confirmar el correo: abre el mensaje que te llegó y toca el enlace.';
  if (/already_exists/.test(code) || /already registered/i.test(text)) return 'Ya hay una cuenta con ese correo. Entra con tu contraseña.';
  if (/weak_password/.test(code)) return 'Esa contraseña es muy corta: usa al menos 6 caracteres.';
  if (status === 429) return 'Demasiados intentos seguidos. Espera un minuto.';
  if (/validation_failed|email_address_invalid/.test(code)) return 'Ese correo no parece válido.';
  if (/signup_disabled/.test(code)) return 'Por ahora no se pueden crear cuentas.';
  if (code === '42501') return 'La cuenta no aceptó ese nombre. Prueba con otro.';
  if (status === 401) return 'La sesión se cerró. Entra otra vez.';
  return 'No se pudo ahora. Prueba otra vez en un rato.';
}
/** Lee una fila de la cuenta sin confiar en ella. */
export function readSave(v: unknown): Save | null {
  if (!v || typeof v !== 'object') return null;
  const q = v as { name?: unknown; look?: Partial<Look> | null; progress?: unknown; rally?: unknown; next?: unknown }, l = q.look ?? {};
  const text = (s: unknown): string => (typeof s === 'string' ? s : '');
  return {
    look: { name: cleanName(text(q.name)), car: text(l.car), paint: Number.isInteger(l.paint) ? l.paint! : 0, land: text(l.land), tunes: l.tunes && typeof l.tunes === 'object' ? l.tunes : {} },
    progress: readProgress(JSON.stringify(q.progress ?? null)), rally: readCareer(JSON.stringify(q.rally ?? null)),
    // El de 2027 va dentro del mismo campo, para no cambiar la tabla de la cuenta (D-210).
    next: readCareer(JSON.stringify(q.next ?? (q.rally as { next?: unknown } | null)?.next ?? null)),
  };
}

export class Account {
  session: Session | null = null;
  /** Lo último que pasó, para la pantalla de la cuenta. */
  note = '';
  busy = false;
  /** Ya se juntó con la cuenta en esta visita. */
  safe = false;
  private readonly home: Home;
  private cloud: Cloud | null = null;
  private renewing: Promise<Session> | null = null;
  private running: Promise<void> | null = null;
  private again = false;
  private waiting = false;
  private timer = 0;

  constructor(home: Home) {
    this.home = home;
    this.session = this.stored();
    // La web o PULSO, en otra pestaña, entraron o salieron.
    addEventListener('storage', (e) => { if (e.key !== SESSION) return; const was = this.session?.uid; this.session = this.stored(); if (this.session?.uid !== was) { this.safe = false; this.home.changed(); void this.sync(); } });
  }
  get on(): boolean { return !!this.session; }

  /** Entra o crea la cuenta. La contraseña no se guarda en ninguna parte. */
  async enter(mail: string, pass: string, fresh: boolean): Promise<boolean> {
    if (this.busy) return false;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail.trim())) return this.say('Escribe tu correo completo.');
    if (pass.length < 6) return this.say('La contraseña tiene al menos 6 caracteres.');
    this.busy = true;
    this.say(fresh ? 'Creando la cuenta…' : 'Entrando…');
    try {
      const s = sessionOf(await this.ask(fresh ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', { body: { email: mail.trim(), password: pass } }), Date.now());
      if (!s) return this.say('Te mandamos un correo. Toca el enlace que trae y después entra aquí.');
      this.keep(s);
      this.note = '';
      await this.sync();
      return true;
    } catch (e) { return this.say((e as Error).message); } finally { this.busy = false; this.home.changed(); }
  }
  leave(): void {
    const s = this.session;
    this.keep(null);
    this.say('Saliste de la cuenta. Lo de este equipo se queda aquí.');
    if (s) void this.ask('/auth/v1/logout?scope=local', { method: 'POST', token: s.token }).catch(() => undefined);
  }
  /** Algo cambió en este equipo: se sube en un momento, junto con lo que cambie mientras tanto. */
  touch(): void { if (!this.session) return; clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.sync(), 1500); }
  /** Junta lo de este equipo con la cuenta. Si ya se está haciendo, se repite al terminar. */
  sync(): Promise<void> {
    if (!this.session) return Promise.resolve();
    if (!this.home.ready()) { this.waiting = true; return Promise.resolve(); }
    if (this.running) { this.again = true; return this.running; }
    return (this.running = this.merge().then(() => { this.safe = true; this.note = ''; }, (e: Error) => { this.safe = false; this.note = e.message; }).finally(() => {
      this.running = null;
      this.home.changed();
      if (this.again) { this.again = false; void this.sync(); }
    }));
  }

  /** Terminó la carrera y se volvió al menú: lo que quedó esperando se guarda ahora. */
  back(): void { if (this.waiting) { this.waiting = false; this.touch(); } }

  private async merge(): Promise<void> {
    const s = await this.live(), rows = (await this.ask(`${TABLE}?select=${FIELDS}&owner=eq.${s.uid}`, { token: s.token })) as unknown[], cloud = readSave(rows[0]);
    let last = this.last(s.uid);
    // La fila ya no está: se vuelve a subir todo.
    if (!cloud && last.mine) last = { mine: false, save: null };
    const here = this.home.read(), named = !cloud && this.home.unnamed() ? await this.pulsoName(s) : '';
    const out = join(named ? { ...here, look: { ...here.look, name: named } } : here, last.save, cloud), { name, ...look } = out.look;
    await this.ask(`${TABLE}?on_conflict=owner`, { token: s.token, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { owner: s.uid, name, look, progress: out.progress, rally: out.next ? { ...out.rally, next: out.next } : out.rally } });
    if (this.session?.uid !== s.uid) return;
    // Salió a correr mientras tanto: lo de aquí se junta al volver, con la cuenta ya al día.
    if (!this.home.ready()) { this.waiting = true; return; }
    // Lo que se haya hecho mientras contestaba la nube se suma encima, y sube en la vuelta que sigue.
    const end = join(this.home.read(), here, out);
    this.home.write(end);
    try { localStorage.setItem(LAST, JSON.stringify({ uid: s.uid, name, look, progress: out.progress, rally: out.rally, next: out.next })); } catch { /* sin espacio */ }
    if (!same(end, out)) this.again = true;
  }
  /** Quien ya tiene nombre en PULSO entra aquí con el mismo. */
  private async pulsoName(s: Session): Promise<string> {
    try { const n = ((await this.ask(`/rest/v1/pulso_profiles?select=name&owner=eq.${s.uid}`, { token: s.token })) as { name?: string }[])[0]?.name; return n ? cleanName(n) : ''; } catch { return ''; }
  }
  private last(uid: string): { mine: boolean; save: Save | null } {
    try { const v = JSON.parse(localStorage.getItem(LAST) ?? 'null') as { uid?: string } | null; return v ? { mine: v.uid === uid, save: readSave(v) } : { mine: false, save: null }; } catch { return { mine: false, save: null }; }
  }
  private say(text: string): false { this.note = text; this.home.changed(); return false; }
  private stored(): Session | null {
    try { const s = JSON.parse(localStorage.getItem(SESSION) ?? 'null') as Session | null; return s && typeof s.token === 'string' && typeof s.refresh === 'string' && typeof s.uid === 'string' ? s : null; } catch { return null; }
  }
  private keep(s: Session | null): void {
    this.session = s; this.safe = false;
    try { if (s) localStorage.setItem(SESSION, JSON.stringify(s)); else localStorage.removeItem(SESSION); } catch { /* sin almacenamiento */ }
  }
  /** La sesión lista para usar. Si está por vencer se renueva, una sola vez aunque la pidan varios. */
  private live(): Promise<Session> {
    const s = (this.session = this.stored());
    if (!s) return Promise.reject(new Refused('Entra con tu cuenta primero.'));
    if (s.expires - Date.now() > 60_000) return Promise.resolve(s);
    return (this.renewing ??= this.ask('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.refresh } }).then((j) => {
      const n = sessionOf(j, Date.now());
      if (!n) throw new Refused('La sesión se cerró. Entra otra vez.');
      this.keep(n);
      return n;
    }).catch((e: Refused) => {
      // Otra pestaña pudo renovarla primero: entonces sirve la que dejó.
      const other = this.stored();
      if (other && other.token !== s.token && other.expires - Date.now() > 60_000) return (this.session = other);
      if (e.status >= 400 && e.status < 500 && e.status !== 429) { this.keep(null); throw new Refused('La sesión se cerró. Entra otra vez.'); }
      throw e;
    }).finally(() => { this.renewing = null; }));
  }
  private async where(): Promise<Cloud> {
    if (this.cloud) return this.cloud;
    // Al compilarlo, o la que publica la web (la misma que lee PULSO).
    const own = goodCloud({ url: String(import.meta.env.VITE_SUPABASE_URL ?? '').trim(), key: String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim() });
    if (own) return (this.cloud = own);
    const site = String(import.meta.env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, '');
    for (const base of [site, /^\/jugar\//.test(location.pathname) ? location.origin : ''].filter(Boolean)) {
      try { const c = goodCloud(await (await fetch(`${base}/pulso/nube.json`, { signal: AbortSignal.timeout(6000) })).json()); if (c) return (this.cloud = c); } catch { /* la que sigue */ }
    }
    throw new Refused('No hay conexión. Prueba otra vez.');
  }
  private async ask(path: string, o: { body?: unknown; method?: string; token?: string; headers?: Record<string, string> } = {}): Promise<unknown> {
    const c = await this.where();
    let r: Response;
    try {
      r = await fetch(c.url + path, {
        method: o.method ?? (o.body ? 'POST' : 'GET'), signal: AbortSignal.timeout(15_000), body: o.body ? JSON.stringify(o.body) : undefined,
        headers: { apikey: c.key, ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}), ...(o.body ? { 'Content-Type': 'application/json' } : {}), ...o.headers },
      });
    } catch { throw new Refused('No hay conexión. Prueba otra vez.'); }
    const j: unknown = await r.json().catch(() => null);
    if (!r.ok) throw new Refused(sayWhy(r.status, j), r.status);
    return j;
  }
}
