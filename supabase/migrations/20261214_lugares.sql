-- RASTER: lugares en la nube (D-060, modo en línea D-018). Con la cuenta Pro, la calibración de un
-- lugar (todos sus montajes) se guarda aquí y se trae en otro equipo. Cada quien ve y borra solo
-- lo suyo; guardar o cambiar es solo con plan Pro (lo dice la tabla de perfiles, que la app no
-- puede cambiar). Reemplaza la tabla "venues" de 20261204000000_inicial.sql, que nunca se aplicó.

create table if not exists public.venues (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  data jsonb not null check (pg_column_size(data) <= 1048576),
  updated_at timestamptz not null default now(),
  unique (owner, name)
);

alter table public.venues enable row level security;

-- ¿Esta cuenta es Pro? (security definer: lee el perfil sin abrir la tabla a nadie)
create or replace function public.es_pro()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.plan = 'pro');
$$;

revoke execute on function public.es_pro() from public, anon;
grant execute on function public.es_pro() to authenticated;

drop policy if exists "Lugares: ver los propios" on public.venues;
create policy "Lugares: ver los propios" on public.venues
  for select to authenticated
  using ((select auth.uid()) = owner);

drop policy if exists "Lugares: borrar los propios" on public.venues;
create policy "Lugares: borrar los propios" on public.venues
  for delete to authenticated
  using ((select auth.uid()) = owner);

drop policy if exists "Lugares: guardar con Pro" on public.venues;
create policy "Lugares: guardar con Pro" on public.venues
  for insert to authenticated
  with check ((select auth.uid()) = owner and (select public.es_pro()));

drop policy if exists "Lugares: cambiar con Pro" on public.venues;
create policy "Lugares: cambiar con Pro" on public.venues
  for update to authenticated
  using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner and (select public.es_pro()));
