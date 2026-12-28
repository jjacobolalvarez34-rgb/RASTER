-- RASTER: avisos para las aplicaciones (D-181). Un mensaje, o el cierre de la aplicación o de un juego, sin sacar versión
-- nueva. Los escribe solo una cuenta moderadora; cualquiera lee los activos, porque RASTER los muestra sin cuenta.
-- Solo agrega: lo que ya existe sigue igual. Se puede correr varias veces.

create table if not exists public.app_notices (
  id uuid primary key default gen_random_uuid(),
  owner uuid default auth.uid() references auth.users (id) on delete set null,
  -- aviso: se lee y se cierra. cierre: no deja entrar hasta que se retire.
  kind text not null check (kind in ('aviso', 'cierre')),
  -- 'raster' es todo; si no, el nombre corto de un juego del catálogo.
  app text not null default 'raster' check (app ~ '^[a-z0-9-]{2,30}$'),
  place text not null default 'todas' check (place in ('todas', 'instalada', 'web')),
  title text not null check (char_length(btrim(title)) between 3 and 60),
  body text not null default '' check (char_length(body) <= 400),
  link text not null default '' check (link = '' or (link ~ '^https://[^\s"<>]+$' and char_length(link) <= 200)),
  -- Solo versiones instaladas hasta esta, inclusive. Vacío: todas.
  up_to text not null default '' check (up_to ~ '^(\d{1,3}\.\d{1,3}\.\d{1,3})?$'),
  ends_at timestamptz,
  status text not null default 'activo' check (status in ('activo', 'retirado')),
  created_at timestamptz not null default now()
);

create index if not exists app_notices_activos on public.app_notices (status, created_at desc);
alter table public.app_notices enable row level security;

drop policy if exists "Avisos: ver los activos" on public.app_notices;
create policy "Avisos: ver los activos" on public.app_notices
  for select to anon, authenticated
  using (status = 'activo' or (select public.es_moderador()));

drop policy if exists "Avisos: crear" on public.app_notices;
create policy "Avisos: crear" on public.app_notices
  for insert to authenticated
  with check ((select public.es_moderador()) and (select auth.uid()) = owner);

drop policy if exists "Avisos: retirar" on public.app_notices;
create policy "Avisos: retirar" on public.app_notices
  for update to authenticated
  using ((select public.es_moderador()))
  with check ((select public.es_moderador()));

-- Quién lo escribió no se muestra, y uno publicado no se cambia: se retira y se hace otro.
revoke all on public.app_notices from anon, authenticated;
grant select (id, kind, app, place, title, body, link, up_to, ends_at, status, created_at) on public.app_notices to anon, authenticated;
grant insert (kind, app, place, title, body, link, up_to, ends_at) on public.app_notices to authenticated;
grant update (status) on public.app_notices to authenticated;
