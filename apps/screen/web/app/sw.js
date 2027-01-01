// RASTER instalado (D-180): lo que ya se abrió una vez se abre sin internet, y con internet siempre manda lo último
// publicado. La compilación cambia las dos constantes de abajo (vite.web.config.ts): VERSION y la lista de FILES.
const VERSION = '__VERSION__';
// eslint-disable-next-line no-undef -- la escribe la compilación
const FILES = __FILES__;
const CORE = `raster-${VERSION}`;
/** Los juegos grandes (PULSO, las voces de DAKART) se guardan al abrirlos, no al instalar: son decenas de megas. */
const USED = 'raster-usado';
const HOME = new URL('./', self.location).pathname;
/** Cuánto se espera a una red que no contesta antes de abrir lo guardado. */
const WAIT = 4000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CORE).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'no-cache' }))))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('raster-') && k !== CORE && k !== USED) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

/** Con qué nombre se guarda: Cloudflare manda `juego/index.html` a `juego/`, y las dos son la misma página. */
const nameOf = (request) => {
  const url = new URL(request.url);
  return url.origin + url.pathname.replace(/\/index\.html$/, '/');
};
/** Lo guardado, venga de la instalación o del uso. */
async function saved(request) {
  const name = nameOf(request);
  return (await (await caches.open(CORE)).match(name)) ?? (await (await caches.open(USED)).match(name));
}
async function keep(request, answer) {
  // Solo respuestas enteras; si no hay espacio, se juega igual.
  if (answer.status !== 200 || answer.type !== 'basic') return;
  await (await caches.open(USED)).put(nameOf(request), answer).catch(() => {});
}
/** Lo que no cambia de nombre al publicar: primero la red (que casi siempre contesta "es el mismo"), y si no hay, lo guardado. */
async function fresh(event) {
  const { request } = event;
  const old = await saved(request);
  const net = fetch(request.mode === 'navigate' ? request : new Request(request, { cache: 'no-cache' })).then((r) => {
    event.waitUntil(keep(request, r.clone()));
    return r;
  });
  if (!old) return net;
  event.waitUntil(net.catch(() => {}));
  // Cloudflare redirige `juego/index.html` a `juego/`: eso no es una falla. Se entrega tal cual y el navegador pide la otra,
  // que sí trae lo último. Si se contestara lo guardado, el juego se quedaría para siempre en la versión vieja.
  return Promise.race([net.then((r) => (r.ok || r.type === 'opaqueredirect' ? r : old), () => old), new Promise((ok) => setTimeout(ok, WAIT, old))]);
}
/** Videos y audios piden pedazos: sin red se cortan de lo guardado. */
async function piece(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const old = await saved(request);
    if (!old) throw error;
    const all = await old.blob();
    const [, from, to] = /bytes=(\d+)-(\d*)/.exec(request.headers.get('range')) ?? [0, 0, ''];
    const end = to ? Math.min(Number(to), all.size - 1) : all.size - 1;
    return new Response(all.slice(Number(from), end + 1, all.type), {
      status: 206,
      headers: { 'Content-Type': old.headers.get('Content-Type') ?? '', 'Content-Range': `bytes ${from}-${end}/${all.size}`, 'Accept-Ranges': 'bytes' },
    });
  }
}
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // Las salas, las cuentas y la búsqueda de canciones no se tocan: van directo a la red.
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(HOME)) return;
  if (request.headers.has('range')) return event.respondWith(piece(request));
  // Los archivos con huella en el nombre nunca cambian.
  if (url.pathname.startsWith(`${HOME}assets/`)) {
    return event.respondWith(saved(request).then((old) => old ?? fetch(request).then((r) => {
      event.waitUntil(keep(request, r.clone()));
      return r;
    })));
  }
  event.respondWith(fresh(event));
});
