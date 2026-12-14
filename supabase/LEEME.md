# RASTER en línea con Supabase (D-018)

RASTER funciona completo **sin internet y sin cuentas**. Lo en línea es la versión paga y se suma encima; nunca se exige cuenta para jugar.

La partida **no pasa por Supabase**: el celular sigue hablando con el servidor de RASTER. Supabase guarda cuentas, lugares, resultados y la suscripción.

## Qué hay aquí

- **Aplicada en la base:** `migrations/20261204_perfiles.sql` (perfiles con plan y tipo de cuenta, D-027).
- **Por aplicar (necesita el sí del dueño), en este orden:** `migrations/20261214_lugares.sql` (lugares en la nube, D-060) y `migrations/20261214_resultados.sql` (resultados en la nube, D-061). Se pega en SQL Editor > New query y se ejecuta, o se pide que la aplique Claude.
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

6. En **Authentication > Providers** deja activo el correo (con enlace mágico, sin contraseña). Más adelante se puede sumar Google.

La clave **service_role** (la secreta) nunca va en el repo ni en las apps. Solo la usa el servidor que recibe los avisos del proveedor de pagos.

## Lo que falta construir (en este orden)

1. **Cuenta** en el inicio: entrar con el correo (enlace mágico), ver el plan y el nombre.
2. **Lugares sincronizados** [construido 2026-12-14, D-060]: en Inicio > Cuenta, con Pro, "Guardar este lugar" y "Traer de la nube". Falta aplicar su migración.
3. **Resultados en la nube** [construido 2026-12-14, D-061]: al terminar una partida, si hay sesión y plan `pro`, se anota en `match_results`; sin internet se guarda en la pantalla y se sube después. Falta aplicar su migración.
4. **Suscripción:** elegir el proveedor de pagos (pendiente del dueño). Su aviso (webhook) escribe `subscriptions` con la clave de servicio.
5. **Jugar desde fuera de la red local:** un servidor de RASTER publicado en la nube (no Supabase), para celulares con datos móviles.
