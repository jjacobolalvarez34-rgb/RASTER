# Sitio web de RASTER

Sitio estático: se compila y la carpeta resultante se sube tal cual a cualquier hosting (Netlify, Vercel, Cloudflare Pages, GitHub Pages o un hosting compartido). No necesita servidor ni base de datos.

## Publicar

1. Copia `.env.example` como `.env` en esta carpeta y llena:
   - `VITE_SITE_URL`: la dirección del sitio cuando exista el dominio (por ejemplo `https://raster.mamutherd.com`). Se usa en los metadatos para compartir. Si queda vacía, no se inventa.
   - `VITE_CONTACT_URL`: a dónde lleva "Quiero una demo": `mailto:correo@...`, `https://wa.me/57...` o un formulario. Si queda vacía, el botón final dice "Muy pronto".
2. Para que la página de descargas tenga los archivos, compila antes los instaladores:
   - Windows: `dist/desktop/` (ver `apps/desktop`).
   - Android: `dist/android/` (ver `apps/android/LEEME.md`).
3. `pnpm --filter @raster/landing build` deja todo en `dist/landing/`, con los instaladores copiados a `dist/landing/descargas/archivos/`.
4. Sube el contenido de `dist/landing/` al hosting.

Los instaladores pesan entre 17 y 122 MB. Si el hosting limita el tamaño, súbelos a un lugar de descargas (por ejemplo, las versiones de GitHub) y cambia los enlaces.

## Ver mientras se trabaja

`pnpm --filter @raster/landing dev:web` y abre `http://localhost:5180/`.

## Qué tiene

- Fondo vivo: el mismo muro de LED de la pantalla de RASTER (`packages/brand/backdrop.ts`).
- Cada sección "se proyecta" al bajar: un haz la dibuja de arriba abajo. Con "reducir movimiento" se ve quieta.
- Página de descargas: Windows (instalador y portable) y Android (celular, proyector y universal), con tamaño. Desde un Android salen primero los APK.
- Fuentes locales (sin Google Fonts), funciona sin internet.
- Imagen para compartir: `public/compartir.png`.
