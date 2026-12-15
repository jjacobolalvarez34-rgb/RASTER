-- RASTER: la comunidad de PULSO (D-089). Niveles como los mapas de osu!: título, artista y la letra
-- sincronizada (LRC). Sin audio (derechos de autor): quien lo baja juega con la base generada de
-- PULSO o carga el audio de la canción. Ver docs/juegos/PULSO-COMUNIDAD.md.
--
-- Reglas:
--   - Ver lo publicado: cualquiera, con o sin cuenta (la web).
--   - Publicar: cualquier cuenta (no hace falta Pro). Todo entra "en revisión"; hasta 10 a la vez.
--   - Aprobar o rechazar: solo moderadores (public.es_moderador(), de 20261214_comunidad.sql).
--   - Cada quien ve y borra lo suyo.
--   - Las descargas las suma una función de la base, solo en lo publicado.

create table if not exists public.pulso_levels (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  artist text not null default '' check (char_length(artist) <= 60),
  author text not null check (char_length(author) between 1 and 40),
  lyrics text not null check (char_length(lyrics) between 10 and 20000),
  lines integer not null check (lines between 4 and 400),
  words integer not null check (words between 4 and 6000),
  duration_s integer not null check (duration_s between 10 and 900),
  difficulty text not null check (difficulty in ('facil', 'normal', 'dificil', 'extremo')),
  status text not null default 'revision' check (status in ('revision', 'publicado', 'rechazado')),
  review_note text not null default '' check (char_length(review_note) <= 200),
  downloads integer not null default 0 check (downloads >= 0),
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create index if not exists pulso_levels_published on public.pulso_levels (status, published_at desc);
create index if not exists pulso_levels_owner on public.pulso_levels (owner, created_at desc);
alter table public.pulso_levels enable row level security;

drop policy if exists "PULSO: ver lo publicado" on public.pulso_levels;
create policy "PULSO: ver lo publicado" on public.pulso_levels
  for select to anon, authenticated
  using (status = 'publicado');

drop policy if exists "PULSO: ver lo propio" on public.pulso_levels;
create policy "PULSO: ver lo propio" on public.pulso_levels
  for select to authenticated
  using ((select auth.uid()) = owner or (select public.es_moderador()));

-- Cuántos niveles tiene en revisión quien llama (función aparte: una regla no puede consultar su
-- propia tabla; ver 20261214_comunidad_arreglo.sql).
create or replace function public.pulso_en_revision()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.pulso_levels l
  where l.owner = (select auth.uid()) and l.status = 'revision';
$$;

revoke execute on function public.pulso_en_revision() from public;
grant execute on function public.pulso_en_revision() to authenticated;

drop policy if exists "PULSO: publicar" on public.pulso_levels;
create policy "PULSO: publicar" on public.pulso_levels
  for insert to authenticated
  with check (
    (select auth.uid()) = owner
    and status = 'revision'
    and downloads = 0
    and review_note = ''
    and published_at is null
    and (select public.pulso_en_revision()) < 10
  );

drop policy if exists "PULSO: revisar" on public.pulso_levels;
create policy "PULSO: revisar" on public.pulso_levels
  for update to authenticated
  using ((select public.es_moderador()))
  with check ((select public.es_moderador()));

drop policy if exists "PULSO: borrar lo propio" on public.pulso_levels;
create policy "PULSO: borrar lo propio" on public.pulso_levels
  for delete to authenticated
  using ((select auth.uid()) = owner or (select public.es_moderador()));

-- Al aprobar se anota la fecha de publicación.
create or replace function public.pulso_fecha()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'publicado' and old.status is distinct from 'publicado' then
    new.published_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists pulso_fecha on public.pulso_levels;
create trigger pulso_fecha before update on public.pulso_levels
  for each row execute function public.pulso_fecha();

-- Contar una descarga (cualquiera puede sumar una, y solo a lo publicado).
create or replace function public.pulso_bajada(nivel uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.pulso_levels set downloads = downloads + 1 where id = nivel and status = 'publicado';
$$;

revoke execute on function public.pulso_bajada(uuid) from public;
grant execute on function public.pulso_bajada(uuid) to anon, authenticated;
