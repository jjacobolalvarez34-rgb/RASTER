# Sitio web de RASTER

Sitio estático: se compila y la carpeta resultante se sube tal cual a cualquier hosting (Netlify, Vercel, Cloudflare Pages, GitHub Pages o un hosting compartido). No necesita servidor ni base de datos.

## Publicar

1. Copia `.env.example` como `.env` en esta carpeta y llena:
   - `VITE_SITE_URL`: la dirección del sitio cuando exista el dominio (por ejemplo `https://raster.mamutherd.com`). Se usa en los metadatos para compartir. Si queda vacía, no se inventa.
   - `VITE_WHATSAPP`: el número de WhatsApp con código de país, solo dígitos. El botón "Escríbenos" del final abre el chat con un mensaje ya escrito.
   - `VITE_CONTACT_URL`: si no hay WhatsApp, a dónde lleva "Escríbenos": `mailto:correo@...` o un formulario. Sin ninguna de las dos, el botón dice "Muy pronto".
   - `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`: los mismos valores de la app (en el `.env.local` de la raíz). Con ellas, la página `/comunidad/` muestra lo publicado en la comunidad; sin ellas dice que la comunidad se ve dentro de RASTER. La clave es la pública (las reglas de la base solo dejan ver lo aprobado), pero no se sube a git.
2. Para que la página de descargas tenga los archivos, compila antes los instaladores:
   - Windows: `dist/desktop/` (ver `apps/desktop`).
   - Android: `dist/android/` (ver `apps/android/LEEME.md`).
3. `pnpm --filter @raster/landing build` deja todo en `dist/landing/`, con los instaladores copiados a `dist/landing/descargas/archivos/` y la versión web de RASTER en `dist/landing/jugar/` (D-044; botón "Probar en el navegador").
4. Sube el contenido de `dist/landing/` al hosting.

Los instaladores pesan entre 17 y 122 MB. Si el hosting limita el tamaño, súbelos a un lugar de descargas (por ejemplo, las versiones de GitHub) y cambia los enlaces.

## Publicar en Cloudflare como Worker (desde GitHub, ya no se usa)

- Build command: `pnpm run build`. Deploy command: `npx wrangler deploy`. Son los que Cloudflare propone; el resto sale de `wrangler.jsonc` (D-155).
- Las variables `VITE_` de arriba van en Settings > Build > Build variables and secrets. Después de ponerlas hay que volver a compilar.

## Publicar en Cloudflare Pages (desde GitHub, lo que se usa hoy)

La web está en `https://rastermamut.pages.dev` y se vuelve a compilar sola con cada cambio en `main`.

- Framework preset: `None`.
- Build command: `npx -y pnpm@10 install --no-frozen-lockfile && npx -y pnpm@10 --filter @raster/landing build`
- Build output directory: `dist/landing`. Root directory: vacío (la raíz del repositorio).
- Variables: `NODE_VERSION=22`, `SKIP_DEPENDENCY_INSTALL=1` (la instalación la hace el comando de arriba), `VITE_SITE_URL`, `VITE_WHATSAPP`, `VITE_CONTACT_URL`, `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (ver arriba).
- Los instaladores no están en git y Cloudflare no acepta archivos de más de 25 MB: la página de descargas los baja directo de las versiones publicadas en GitHub (`releases.ts`). Busca la versión más nueva que trae instaladores de RASTER (se salta la publicación "juegos" del catálogo) y cada botón baja su archivo sin abrir GitHub. `VITE_RELEASE_REPO` ("cuenta/nombre") cambia el repositorio; por defecto `jjacobolalvarez34-rgb/RASTER`.

## Ver mientras se trabaja

`pnpm --filter @raster/landing dev:web` y abre `http://localhost:5180/`.

## Qué tiene

- Fondo vivo: el mismo muro de LED de la pantalla de RASTER (`packages/brand/backdrop.ts`).
- Cada sección "se proyecta" al bajar: un haz la dibuja de arriba abajo. Con "reducir movimiento" se ve quieta.
- Animaciones (`motion.ts` y `motion.css`, D-026), siempre activas, con el lenguaje de RASTER: entrada con la línea del proyector que se abre y el logo que cae con rojo y azul separados (destello y temblor), títulos que se dibujan por franjas, kickers que se escriben con cursor, contenido que entra como señal, cintas de texto gigante que corren con el scroll, portada con profundidad al bajar, tarjetas que se inclinan hacia el mouse, botones con imán, haz que sigue al mouse, líneas de barrido, barra de avance RGB y transición por franjas entre inicio y descargas.
- Página de descargas: Windows (instalador y portable) y Android (celular, proyector y universal), con tamaño. Desde un Android salen primero los APK.
- Fuentes locales (sin Google Fonts), funciona sin internet.
- Imagen para compartir: `public/compartir.png`.
