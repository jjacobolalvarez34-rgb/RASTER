-- RASTER: la cuenta dentro de DAKART (D-166). Una fila por cuenta con lo que se ha ganado y cómo corre cada quien.
--
-- Reglas:
--   - Una sola cuenta: la de RASTER, gratis. Jugar nunca la pide.
--   - Cada quien ve, escribe y borra solo lo suyo. Nadie más lo puede leer.
--   - Lo manda el juego de cada quien: sirve para seguir en otro equipo, no para una tabla de ganadores.
-- Solo agrega: lo que ya existe sigue igual. Se puede correr varias veces.

create table if not exists public.dakart_profiles (
  owner uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 14),
  -- Carro, color, país y puesta a punto.
  look jsonb not null default '{}'::jsonb check (jsonb_typeof(look) = 'object' and octet_length(look::text) <= 12000),
  -- Etapas pasadas, estrellas, puestos y mejores tiempos.
  progress jsonb not null default '{}'::jsonb check (jsonb_typeof(progress) = 'object' and octet_length(progress::text) <= 12000),
  -- El rally que va en curso, o nada.
  rally jsonb check (rally is null or (jsonb_typeof(rally) = 'object' and octet_length(rally::text) <= 60000)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.dakart_profiles enable row level security;

drop policy if exists "DAKART: ver lo propio" on public.dakart_profiles;
create policy "DAKART: ver lo propio" on public.dakart_profiles
  for select to authenticated using ((select auth.uid()) = owner);

drop policy if exists "DAKART: crear lo propio" on public.dakart_profiles;
create policy "DAKART: crear lo propio" on public.dakart_profiles
  for insert to authenticated
  with check ((select auth.uid()) = owner and (select public.comunidad_texto_limpio(name)));

drop policy if exists "DAKART: cambiar lo propio" on public.dakart_profiles;
create policy "DAKART: cambiar lo propio" on public.dakart_profiles
  for update to authenticated
  using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner and (select public.comunidad_texto_limpio(name)));

drop policy if exists "DAKART: borrar lo propio" on public.dakart_profiles;
create policy "DAKART: borrar lo propio" on public.dakart_profiles
  for delete to authenticated using ((select auth.uid()) = owner);

revoke all on public.dakart_profiles from anon, authenticated;
grant select, insert, update, delete on public.dakart_profiles to authenticated;

create or replace function public.dakart_perfil_fijo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.owner := old.owner;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists dakart_perfil_fijo on public.dakart_profiles;
create trigger dakart_perfil_fijo before update on public.dakart_profiles
  for each row execute function public.dakart_perfil_fijo();
