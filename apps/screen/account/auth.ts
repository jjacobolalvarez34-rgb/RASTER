// Cuenta de RASTER (D-027): inicio de sesión con Supabase Auth hablando directo con su API
// (sin la librería de Supabase: son cinco llamadas y así no se suma peso a la pantalla).
//
// RASTER funciona sin internet (D-018): la cuenta es opcional. Sin conexión, sin configuración o
// si Supabase no responde, todo lo demás sigue igual.
//
// La URL y la clave pública salen de VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY
// (.env.local en la raíz, que git ignora). La clave pública está hecha para ir en la app; lo que
// protege los datos son las reglas de la base (cada quien lee solo su perfil).

export type Plan = 'gratis' | 'pro';

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** Segundos desde 1970 en que vence el acceso. */
  expiresAt: number;
  userId: string;
  email: string;
}

export interface Profile {
  plan: Plan;
  /** personal, lugar o evento. */
  accountType: string;
  /** false si la tabla de perfiles todavía no existe en Supabase (se asume gratis). */
  fromServer: boolean;
}

export class AuthError extends Error {}

const STORE_KEY = 'raster.sesion';
/** El último plan que dijo la base: sin internet se usa este (así las partidas se siguen anotando). */
const PLAN_KEY = 'raster.plan';

/** Mensajes de Supabase en español y en palabras de la gente. */
export function friendlyError(status: number, body: Record<string, unknown> | null): string {
  const code = String(body?.error_code ?? body?.error ?? body?.code ?? '');
  const msg = String(body?.msg ?? body?.error_description ?? body?.message ?? '');
  if (code === 'invalid_credentials' || code === 'invalid_grant' || /invalid login/i.test(msg)) return 'Correo o contraseña incorrectos.';
  if (code === 'email_not_confirmed' || /not confirmed/i.test(msg)) return 'Falta confirmar el correo: revisa tu bandeja (y la de spam) y toca el enlace.';
  if (code === 'user_already_exists' || /already registered/i.test(msg)) return 'Ya hay una cuenta con ese correo. Entra con tu contraseña.';
  if (code === 'weak_password' || /password should be/i.test(msg)) return 'La contraseña es muy corta: usa al menos 6 caracteres.';
  if (code === 'validation_failed' || /invalid.*email|email.*invalid/i.test(msg)) return 'Ese correo no parece válido.';
  if (code === 'over_email_send_rate_limit' || status === 429) return 'Demasiados intentos seguidos. Espera un minuto y prueba otra vez.';
  if (code === 'signup_disabled') return 'Por ahora no se pueden crear cuentas nuevas.';
  // Datos en la nube (lugares, D-060): las reglas de la base dicen que no, o la tabla no existe todavía.
  if (code === '42501' || /row-level security/i.test(msg)) return 'Esto es de Pro: con tu plan no se puede guardar en la nube.';
  if (code === 'PGRST205' || code === '42P01' || /could not find the table/i.test(msg)) return 'La nube todavía no está lista para esto (falta preparar la base de datos).';
  return msg ? `No se pudo: ${msg}` : `No se pudo (error ${status}).`;
}

export function isEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
}

interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export class Auth {
  private current: Session | null;

  constructor(
    private readonly url: string,
    private readonly key: string,
    private readonly store: Storage = localStorage,
    private readonly now: () => number = () => Date.now() / 1000,
    private readonly http: typeof fetch = (...a) => fetch(...a),
  ) {
    this.url = url.replace(/\/+$/, '');
    try {
      this.current = JSON.parse(this.store.getItem(STORE_KEY) ?? 'null') as Session | null;
    } catch {
      this.current = null;
    }
  }

  /** La dirección de Supabase (sin barra al final). */
  get baseUrl(): string {
    return this.url;
  }

  /** Si la app sabe a qué Supabase hablar. */
  get configured(): boolean {
    return !!this.url && !!this.key;
  }

  get session(): Session | null {
    return this.current;
  }

  private save(s: Session | null): void {
    this.current = s;
    if (s) this.store.setItem(STORE_KEY, JSON.stringify(s));
    else this.store.removeItem(STORE_KEY);
  }

  private async call(path: string, init: { method?: string; body?: unknown; token?: string; headers?: Record<string, string> } = {}): Promise<Record<string, unknown>> {
    let res: Response;
    try {
      res = await this.http(this.url + path, {
        method: init.method ?? 'POST',
        headers: {
          apikey: this.key,
          'Content-Type': 'application/json',
          ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
          ...init.headers,
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      });
    } catch {
      throw new AuthError('Sin conexión a internet. RASTER funciona igual; la cuenta se usa cuando haya internet.');
    }
    const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) throw new AuthError(friendlyError(res.status, body));
    return body ?? {};
  }

  private fromTokens(b: Record<string, unknown>): Session {
    const user = (b.user ?? {}) as Record<string, unknown>;
    return {
      accessToken: String(b.access_token),
      refreshToken: String(b.refresh_token),
      expiresAt: Number(b.expires_at ?? this.now() + Number(b.expires_in ?? 3600)),
      userId: String(user.id ?? ''),
      email: String(user.email ?? ''),
    };
  }

  async signIn(email: string, password: string): Promise<Session> {
    const b = await this.call('/auth/v1/token?grant_type=password', { body: { email: email.trim(), password } });
    const s = this.fromTokens(b);
    this.save(s);
    return s;
  }

  /** Crea la cuenta. Si Supabase pide confirmar el correo, no hay sesión todavía. */
  async signUp(email: string, password: string): Promise<{ session: Session | null }> {
    const b = await this.call('/auth/v1/signup', { body: { email: email.trim(), password } });
    if (b.access_token) {
      const s = this.fromTokens(b);
      this.save(s);
      return { session: s };
    }
    return { session: null };
  }

  async signOut(): Promise<void> {
    const s = this.current;
    this.save(null);
    if (s) await this.call('/auth/v1/logout', { token: s.accessToken }).catch(() => undefined);
  }

  /** Sesión vigente: la renueva si está por vencer. Sin internet devuelve la guardada. */
  async fresh(): Promise<Session | null> {
    const s = this.current;
    if (!s) return null;
    if (s.expiresAt - this.now() > 60) return s;
    try {
      const b = await this.call('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: s.refreshToken } });
      const n = this.fromTokens(b);
      this.save(n);
      return n;
    } catch (e) {
      // Sin internet se queda la sesión guardada; si Supabase la rechazó, se cierra.
      if (e instanceof AuthError && !/Sin conexión/.test(e.message)) this.save(null);
      return this.current;
    }
  }

  /** Una llamada a la base con la sesión (para los datos en la nube). Sin sesión, avisa. */
  async rest(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<unknown> {
    const s = await this.fresh();
    if (!s) throw new AuthError('Entra a tu cuenta primero.');
    return this.call(path, { method: 'GET', ...init, token: s.accessToken });
  }

  /** Una llamada a la base con la sesión si hay, o como visitante (lo público, como la comunidad). */
  async api(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<unknown> {
    const s = await this.fresh();
    return this.call(path, { method: 'GET', ...init, token: s?.accessToken ?? this.key });
  }

  /** Archivos (subir o bajar del depósito): la respuesta tal cual; los errores, en español. */
  async raw(path: string, init: { method?: string; body?: BodyInit; headers?: Record<string, string> } = {}): Promise<Response> {
    const s = await this.fresh();
    let res: Response;
    try {
      res = await this.http(this.url + path, {
        method: init.method ?? 'GET',
        headers: { apikey: this.key, Authorization: `Bearer ${s?.accessToken ?? this.key}`, ...init.headers },
        body: init.body,
      });
    } catch {
      throw new AuthError('Sin conexión a internet. RASTER funciona igual; la comunidad se usa cuando haya internet.');
    }
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (res.status === 413 || /maximum allowed size|too large/i.test(String(body?.message ?? ''))) throw new AuthError('El archivo es demasiado grande para la comunidad.');
      throw new AuthError(friendlyError(res.status, body));
    }
    return res;
  }

  /** Plan y tipo de cuenta. Si la tabla de perfiles no existe todavía, es gratis y personal. */
  async profile(): Promise<Profile> {
    const s = await this.fresh();
    const fallback: Profile = { plan: 'gratis', accountType: 'personal', fromServer: false };
    if (!s) return fallback;
    try {
      const rows = (await this.call(`/rest/v1/profiles?select=plan,account_type&id=eq.${encodeURIComponent(s.userId)}`, {
        method: 'GET',
        token: s.accessToken,
      })) as unknown as { plan?: string; account_type?: string }[];
      const row = Array.isArray(rows) ? rows[0] : undefined;
      if (!row) return fallback;
      const plan: Plan = row.plan === 'pro' ? 'pro' : 'gratis';
      this.store.setItem(PLAN_KEY, `${s.userId}:${plan}`);
      return { plan, accountType: row.account_type ?? 'personal', fromServer: true };
    } catch (e) {
      // Sin internet: el último plan conocido de esta misma cuenta. Si la base contestó que no, gratis.
      const offline = e instanceof AuthError && /Sin conexión/.test(e.message);
      return offline && this.store.getItem(PLAN_KEY) === `${s.userId}:pro` ? { ...fallback, plan: 'pro' } : fallback;
    }
  }
}

export const ACCOUNT_TYPE_NAME: Record<string, string> = { personal: 'Personal', lugar: 'Lugar (bar o local)', evento: 'Eventos' };
export const PLAN_NAME: Record<Plan, string> = { gratis: 'Gratis', pro: 'Pro' };
