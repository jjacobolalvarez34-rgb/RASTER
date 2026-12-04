# RASTER en línea con Supabase (D-018)

RASTER funciona completo **sin internet y sin cuentas**. Lo en línea es la versión paga y se suma encima; nunca se exige cuenta para jugar.

La partida **no pasa por Supabase**: el celular sigue hablando con el servidor de RASTER. Supabase guarda cuentas, lugares, resultados y la suscripción.

## Qué hay aquí

- `migrations/20261204000000_inicial.sql`: las tablas y sus reglas de seguridad.
  - `profiles`: una por cuenta. Guarda el nombre y el plan: `gratis` o `pro`.
  - `venues`: los lugares de cada cuenta (un bar, una casa, un evento), con su calibración del proyector.
  - `match_results`: resultados de partidas por lugar (la tabla de la noche y los récords en la nube).
  - `subscriptions`: la suscripción. Solo la escribe el servidor y el plan del perfil la sigue solo.
- Todas las tablas tienen RLS: cada cuenta ve y cambia solo lo suyo. Nadie puede subirse el plan a mano.
- `packages/shared/online.ts`: lee la configuración. Sin dirección y clave, todo queda apagado.

## Pasos cuando crees el proyecto (dueño)

1. Crea el correo del proyecto y con él una cuenta en supabase.com.
2. Crea un proyecto nuevo (región: la más cercana, por ejemplo São Paulo) y guarda la contraseña de la base en un lugar seguro.
3. En el proyecto: **SQL Editor > New query**, pega el contenido de `migrations/20261204000000_inicial.sql` y ejecútalo. También sirve la CLI de Supabase (`supabase link` y `supabase db push`), o me pides que lo aplique con el conector de Supabase.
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
2. **Lugares sincronizados:** al calibrar, subir la calibración al lugar; en otro aparato, bajarla.
3. **Resultados en la nube:** al terminar una partida, si hay sesión y plan `pro`, anotar en `match_results`. Si no hay internet, se guarda local y se sube después.
4. **Suscripción:** elegir el proveedor de pagos (pendiente del dueño). Su aviso (webhook) escribe `subscriptions` con la clave de servicio.
5. **Jugar desde fuera de la red local:** un servidor de RASTER publicado en la nube (no Supabase), para celulares con datos móviles.
