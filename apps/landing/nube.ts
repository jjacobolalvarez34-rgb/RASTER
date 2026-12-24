// Lo que comparten las páginas de la comunidad en la web (D-088, D-089, D-090): la dirección de
// Supabase, firmar archivos del depósito privado y la sesión con la cuenta de RASTER (correo y
// contraseña, como en la app). La sesión vive en sessionStorage: se cierra con la pestaña.

export const env = () => ({ url: String(import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, ''), key: String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim() });
export const headers = (key: string, token = key) => ({ apikey: key, Authorization: `Bearer ${token}` });

/** Firma rutas de un depósito privado (por omisión, "comunidad"): firmas de una hora. */
export async function signPaths(base: string, key: string, paths: string[], http: typeof fetch = fetch, bucket = 'comunidad', token = key): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!paths.length) return out;
  const s = await http(`${base}/storage/v1/object/sign/${bucket}`, {
    method: 'POST',
    headers: { ...headers(key, token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: 3600, paths }),
  }).catch(() => null);
  const signed: unknown = s?.ok ? await s.json().catch(() => null) : null;
  if (Array.isArray(signed)) {
    for (const x of signed as { path?: string; signedURL?: string; error?: string | null }[]) {
      if (x.path && x.signedURL && !x.error) out.set(x.path, `${base}/storage/v1${x.signedURL}`);
    }
  }
  return out;
}

// ─── Sesión ───

export interface Session {
  token: string;
  refresh: string;
  /** Cuándo vence el token, en ms. */
  expires: number;
  uid: string;
}

const SESSION_KEY = 'raster-web-sesion';
const SIGNATURE_KEY = 'raster-web-firma';

/** La sesión que devuelve Supabase al entrar o renovar. null si falta algo. */
export function parseSession(v: unknown, now = Date.now()): Session | null {
  const j = (v ?? {}) as Record<string, unknown>;
  const user = (j.user ?? {}) as Record<string, unknown>;
  if (typeof j.access_token !== 'string' || typeof j.refresh_token !== 'string' || typeof user.id !== 'string') return null;
  const secs = Math.max(60, Math.min(86_400, Number(j.expires_in) || 3600));
  return { token: j.access_token, refresh: j.refresh_token, expires: now + secs * 1000, uid: user.id };
}

const store = (): Storage | null => (typeof sessionStorage === 'undefined' ? null : sessionStorage);

export function loadSession(): Session | null {
  try {
    const s = JSON.parse(store()?.getItem(SESSION_KEY) ?? 'null') as Session | null;
    return s && typeof s.token === 'string' && typeof s.refresh === 'string' && typeof s.uid === 'string' ? s : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session | null): void {
  if (s) store()?.setItem(SESSION_KEY, JSON.stringify(s));
  else store()?.removeItem(SESSION_KEY);
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('raster-sesion'));
}

/** La firma con la que la persona comenta (se recuerda en este navegador). */
export function signature(): string {
  try {
    return (localStorage.getItem(SIGNATURE_KEY) ?? '').slice(0, 40);
  } catch {
    return '';
  }
}

export function rememberSignature(v: string): void {
  try {
    localStorage.setItem(SIGNATURE_KEY, v.trim().slice(0, 40));
  } catch {
    // Sin almacenamiento: se vuelve a escribir la próxima vez.
  }
}

/** Entrar con la cuenta de RASTER. */
export async function signIn(url: string, key: string, email: string, password: string, http: typeof fetch = fetch): Promise<{ session: Session } | { error: string }> {
  const res = await http(`${url.replace(/\/+$/, '')}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  }).catch(() => null);
  if (!res) return { error: 'No hay conexión. Prueba otra vez.' };
  const session = parseSession(await res.json().catch(() => null));
  if (!res.ok || !session) return { error: res.status === 400 ? 'Correo o contraseña incorrectos (o falta confirmar el correo).' : 'No se pudo entrar ahora.' };
  return { session };
}

/** La sesión lista para usar: si está por vencer, se renueva. null si no hay o no se pudo. */
export async function activeSession(url: string, key: string, http: typeof fetch = fetch, now = Date.now()): Promise<Session | null> {
  const s = loadSession();
  if (!s) return null;
  if (s.expires - now > 60_000) return s;
  const res = await http(`${url.replace(/\/+$/, '')}/auth/v1/token?grant_type=refresh_token`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: s.refresh }),
  }).catch(() => null);
  const next = res?.ok ? parseSession(await res.json().catch(() => null), now) : null;
  saveSession(next);
  return next;
}

// ─── Formulario de entrar ───

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/** Un formulario chico para entrar. Al entrar guarda la sesión y llama a onDone. */
export function loginForm(lead: string, onDone: (s: Session) => void): HTMLFormElement {
  const { url, key } = env();
  const f = el('form', 'pub-form login-box');
  f.dataset.testid = 'login-box';
  const email = el('input');
  Object.assign(email, { type: 'email', name: 'email', autocomplete: 'email', required: true, maxLength: 120 });
  const pass = el('input');
  Object.assign(pass, { type: 'password', name: 'pass', autocomplete: 'current-password', required: true, maxLength: 120 });
  const l1 = el('label', '', 'Correo');
  l1.append(email);
  const l2 = el('label', '', 'Contraseña');
  l2.append(pass);
  const btn = el('button', 'btn btn-red', 'Entrar');
  btn.type = 'submit';
  const msg = el('p', 'pub-hint');
  msg.setAttribute('role', 'status');
  msg.textContent = '¿No tienes cuenta? Créala gratis en RASTER: Inicio > Cuenta.';
  f.append(el('p', 'pub-label', lead), l1, l2, btn, msg);
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    msg.textContent = 'Entrando…';
    btn.disabled = true;
    void signIn(url, key, email.value, pass.value).then((r) => {
      btn.disabled = false;
      if ('error' in r) {
        msg.textContent = r.error;
        return;
      }
      saveSession(r.session);
      onDone(r.session);
    });
  });
  return f;
}
