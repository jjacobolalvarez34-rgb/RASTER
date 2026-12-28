# RASTER en línea con Supabase (D-018)

RASTER funciona completo **sin internet y sin cuentas**. Lo en línea es la versión paga y se suma encima; nunca se exige cuenta para jugar.

La partida **no pasa por Supabase**: el celular sigue hablando con el servidor de RASTER. Supabase guarda cuentas, lugares, resultados y la suscripción.

## Qué hay aquí

- **Aplicadas en la base, en este orden:** `migrations/20261204_perfiles.sql` (perfiles con plan y tipo de cuenta, D-027), `migrations/20261214_lugares.sql` (lugares en la nube, D-060), `migrations/20261214_resultados.sql` (resultados en la nube, D-061) y `migrations/20261214_comunidad.sql` (comunidad y moderadores, D-063). Las tres últimas se aplicaron el 2026-12-14 con el sí del dueño, por conexión directa a la base con `SUPABASE_DB_PASSWORD` de `.env.local` (nunca se imprime ni se sube).
- **Aplicada el 2026-12-26, con el sí del dueño:** `migrations/20261226_dakart_eventos.sql` (eventos de DAKART, D-151). Comprobado: cualquiera los lee, solo una cuenta moderadora escribe.
- **Aplicada el 2026-12-27:** `migrations/20261227_dakart_cuenta.sql` (lo que guarda la cuenta en DAKART, D-166). Comprobado: cada cuenta ve y escribe solo lo suyo.
- **Aplicada el 2026-12-28, con el sí del dueño:** `migrations/20261228_avisos.sql` (avisos a las aplicaciones, D-181). Comprobado: cualquiera los lee, solo una cuenta moderadora publica y retira. El dueño dio permiso permanente para crear tablas nuevas.
- **Moderadores de la comunidad:** `update public.profiles set moderador = true where id = '<id de la cuenta>';` en SQL Editor (la app no lo puede cambiar). La cuenta del dueño ya lo es, y está en Pro para probar.
- `migrations/20261204000000_inicial.sql`: el diseño inicial; **no aplicar** (sus `profiles` y `venues` los reemplazan los dos archivos de arriba). Queda de referencia para resultados y suscripción.
  - `profiles`: una por cuenta. Guarda el nombre y el plan: `gratis` o `pro`.
  - `venues`: los lugares de cada cuenta (un bar, una casa, un evento), con su calibración del proyector.
  - `match_results`: resultados de partidas por lugar (la tabla de la noche y los récords en la nube).
  - `subscriptions`: la suscripción. Solo la escribe el servidor y el plan del perfil la sigue solo.
- Todas las tablas tienen RLS: cada cuenta ve y cambia solo lo suyo. Nadie puede subirse el plan a mano.
- `packages/shared/online.ts`: lee la configuración. Sin dirección y clave, todo queda apagado.

## Pasos cuando crees el proyecto (dueño)

1. Crea el correo del proyecto y con él una cuenta en supabase.com.
2. Crea un proyecto nuevo (región: la más cercana, por ejemplo São Paulo) y guarda la contraseña de la base en un lugar seguro.
3. En el proyecto: **SQL Editor > New query**, pega el contenido de `migrations/20261204_perfiles.sql` y ejecútalo; después, igual, `migrations/20261214_lugares.sql` y `migrations/20261214_resultados.sql`. También sirve la CLI de Supabase (`supabase link` y `supabase db push`), o me pides que lo aplique con el conector de Supabase.
4. En **Project Settings > API** copia la **Project URL** y la clave pública (**anon** o **publishable**).
5. Ponlas en un archivo `.env` en la raíz del repo (está ignorado por git, nunca se sube):

   ```
   RASTER_SUPABASE_URL=https://TU-PROYECTO.supabase.co
   RASTER_SUPABASE_ANON_KEY=la-clave-publica
   VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
   VITE_SUPABASE_ANON_KEY=la-clave-publica
   ```

6. En **Authentication > Providers** deja activo el correo con contraseña (así entran la app y la web). Más adelante se puede sumar Google.

La clave **service_role** (la secreta) nunca va en el repo ni en las apps. Solo la usa el servidor que recibe los avisos del proveedor de pagos.

## Lo que falta construir (en este orden)

1. **Cuenta** en el inicio: entrar con el correo (enlace mágico), ver el plan y el nombre.
2. **Lugares sincronizados** [construido 2026-12-14, D-060]: en Inicio > Cuenta, con Pro, "Guardar este lugar" y "Traer de la nube". Migración aplicada.
3. **Resultados en la nube** [construido 2026-12-14, D-061]: al terminar una partida, si hay sesión y plan `pro`, se anota en `match_results`; sin internet se guarda en la pantalla y se sube después. Migración aplicada.
3d. **Posts de la comunidad** [construidos 2026-12-15, D-090]: `community_posts` (pregunta, pared con fotos, aviso), `community_comments`, `community_reactions`, `community_reports` y `community_blocked_words`. Para aprobar una pared: en `community_posts`, `status` a `publicado`. Para prohibir una palabra: agregarla en minúsculas a `community_blocked_words`. Migración aplicada.
3c. **Niveles de PULSO** [construida 2026-12-15, D-089]: tabla `pulso_levels` (solo texto: título, artista, letra LRC; nunca el audio). Ver lo publicado: cualquiera; publicar: cualquier cuenta, siempre en revisión, hasta 10 en revisión. `pulso_bajada` suma descargas. Migración aplicada.
3e. **Música en los niveles de PULSO** [construida y aplicada 2026-12-24, D-114]: `migrations/20261224_pulso_musica.sql`. Depósito privado `pulso-musica` y columnas `audio_path`, `permission` y `look` en `pulso_levels`.
   - **Autorizar una cuenta para subir música:** en SQL Editor, `update public.profiles set musica = true where id = '<id de la cuenta>';` (el id está en Authentication > Users). Para quitarle el permiso, `false`. Los moderadores ya pueden.
   - **Aprobar un nivel:** en la web, `/comunidad/revisar/`, con una cuenta de moderador (D-115): se oye la música, se baja para probarlo y se aprueba o no. También salen ahí las paredes y los artes. A mano: Table Editor > `pulso_levels`, `status` a `publicado`.
   - **Espacio:** el plan gratis trae 1 GB de archivos y 5 GB de bajadas. Con canciones de 5 MB son unas 200 canciones y unas 1000 descargas.
3f. **Cuenta de PULSO** [construida y aplicada 2026-12-24, D-122]: `migrations/20261224_pulso_cuenta.sql`. Tablas `pulso_profiles` (perfil, puntos y logros) y `pulso_drafts` (niveles guardados, privados, hasta 40 por cuenta). Publicaciones de PULSO en `community_posts` con `kind = 'pulso'`: las que llevan imagen quedan en revisión y se aprueban en `/pulso/revisar/`.
3b. **Comunidad** [construida 2026-12-14, D-063]: tabla `community_items` y depósito privado `comunidad` (archivos `.raster` y vistas previas JPEG, una carpeta por cuenta). Ver lo publicado: cualquiera; publicar: Pro, siempre en revisión; sale cuando un moderador lo aprueba. Migración aplicada.
4. **Suscripción:** elegir el proveedor de pagos (pendiente del dueño). Su aviso (webhook) escribe `subscriptions` con la clave de servicio.
5. **Jugar desde fuera de la red local:** un servidor de RASTER publicado en la nube (no Supabase), para celulares con datos móviles.
