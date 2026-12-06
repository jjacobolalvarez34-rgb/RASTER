// node:fs para la versión web: archivos en memoria que se guardan en el navegador (localStorage),
// así la calibración, la tabla de la noche y las visuales siguen ahí al volver a abrir la página.
import { dirname, normalize } from './path.ts';

const KEY = 'raster-web-fs:';
const files = new Map<string, string>();
const dirs = new Set<string>(['/']);

function addDirs(p: string): void {
  for (let d = dirname(p); !dirs.has(d); d = dirname(d)) dirs.add(d);
}
try {
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k?.startsWith(KEY)) continue;
    const p = k.slice(KEY.length);
    files.set(p, localStorage.getItem(k) ?? '');
    addDirs(p);
  }
} catch {
  /* sin localStorage (modo privado): solo en memoria */
}

const enoent = (p: string) => Object.assign(new Error(`ENOENT: no such file or directory, '${p}'`), { code: 'ENOENT' });
const text = (data: unknown): string => (typeof data === 'string' ? data : data instanceof Uint8Array ? new TextDecoder().decode(data) : String(data));

/** Archivos que vienen con la página (manifiestos de juegos): no se guardan en el navegador. */
export function seedFile(path: string, content: string): void {
  const p = normalize(path);
  files.set(p, content);
  addDirs(p);
}

export function existsSync(path: string): boolean {
  const p = normalize(path);
  return files.has(p) || dirs.has(p);
}
export function mkdirSync(path: string): void {
  const p = normalize(path);
  dirs.add(p);
  addDirs(p);
}
export function readFileSync(path: string, enc?: unknown): string | Uint8Array {
  const p = normalize(path);
  const v = files.get(p);
  if (v === undefined) throw enoent(p);
  return enc ? v : new TextEncoder().encode(v);
}
export function writeFileSync(path: string, data: unknown): void {
  const p = normalize(path);
  const v = text(data);
  files.set(p, v);
  addDirs(p);
  try {
    localStorage.setItem(KEY + p, v);
  } catch {
    /* lleno o bloqueado: queda en memoria */
  }
}
export function rmSync(path: string): void {
  const p = normalize(path);
  for (const f of [...files.keys()])
    if (f === p || f.startsWith(`${p}/`)) {
      files.delete(f);
      try {
        localStorage.removeItem(KEY + f);
      } catch {
        /* nada */
      }
    }
  for (const d of [...dirs]) if (d === p || d.startsWith(`${p}/`)) dirs.delete(d);
}
interface Dirent {
  name: string;
  isDirectory(): boolean;
  isFile(): boolean;
}
export function readdirSync(path: string, opts?: { withFileTypes?: boolean }): (string | Dirent)[] {
  const p = normalize(path);
  if (!dirs.has(p)) throw enoent(p);
  const pre = p === '/' ? '/' : `${p}/`;
  const names = new Map<string, boolean>();
  for (const f of files.keys()) if (f.startsWith(pre)) names.set(f.slice(pre.length).split('/')[0]!, f.slice(pre.length).includes('/'));
  for (const d of dirs) if (d.startsWith(pre) && d !== p) names.set(d.slice(pre.length).split('/')[0]!, true);
  const list = [...names].sort(([a], [b]) => a.localeCompare(b));
  return opts?.withFileTypes ? list.map(([name, dir]) => ({ name, isDirectory: () => dir, isFile: () => !dir })) : list.map(([n]) => n);
}
export function statSync(path: string) {
  const p = normalize(path);
  if (!existsSync(p)) throw enoent(p);
  const dir = dirs.has(p) && !files.has(p);
  return { isDirectory: () => dir, isFile: () => !dir, size: files.get(p)?.length ?? 0, mtimeMs: 0 };
}
let tmp = 0;
export function mkdtempSync(prefix: string): string {
  const p = `${prefix}${Date.now().toString(36)}${tmp++}`;
  mkdirSync(p);
  return p;
}
export function renameSync(from: string, to: string): void {
  const v = files.get(normalize(from));
  if (v === undefined) throw enoent(from);
  writeFileSync(to, v);
  rmSync(from);
}
export default { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync, mkdtempSync, renameSync };
