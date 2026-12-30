// APAGÓN: los retratos de los edificios. Los dibuja otro hilo (thumb.worker.ts) apenas abre el juego.
const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const made = new Map<string, string>(); let wake: (() => void) | null = null, wait = 0;
const worker = new Worker(new URL('./thumb.worker.ts', import.meta.url), { type: 'module' });
worker.onmessage = (e: MessageEvent<[string, Blob]>) => { made.set(e.data[0], URL.createObjectURL(e.data[1])); clearTimeout(wait); wait = window.setTimeout(() => { wake?.(); }, 120); };
/** A quién avisar cuando lleguen retratos nuevos. */
export function onThumbs(f: () => void): void { wake = f; }
export function thumb(id: string): string { return made.get(id) ?? EMPTY; }
