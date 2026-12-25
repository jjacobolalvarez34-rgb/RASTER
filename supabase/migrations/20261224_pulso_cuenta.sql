-- RASTER: la cuenta dentro de PULSO (D-122). Perfil con progreso, niveles guardados y publicaciones.
--
-- Reglas:
--   - Una sola cuenta: la de RASTER, gratis. No hace falta Pro para nada de esto.
--   - Perfil (pulso_profiles): uno por cuenta. Lo escribe su dueño. En público solo se ve lo que devuelve pulso_perfil():
--     nombre, dibujo, puntos, logros y desde cuándo. Nunca el correo, ni el id de la cuenta, ni los récords por canción.
--   - Los puntos los manda el juego de cada quien: sirven para el nivel del perfil, no para una tabla de ganadores.
--   - Niveles guardados (pulso_drafts): privados, hasta 40 por cuenta y 700 KB cada uno. Nunca guardan la música.
--   - Publicaciones de PULSO: posts con kind = 'pulso'. Con texto o con un nivel publicado salen al instante (5 por hora);
--     con imagen esperan revisión.
-- Solo agrega: lo que ya existe sigue igual. Se puede correr varias veces.

-- ─── Perfil ───
create table if not exists public.pulso_profiles (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 16),
  avatar smallint not null default 0 check (avatar between 0 and 20),
  score bigint not null default 0 check (score between 0 and 1000000000000),
  games integer not null default 0 check (games between 0 and 10000000),
  lit bigint not null default 0 check (lit between 0 and 10000000000),
  bosses integer not null default 0 check (bosses between 0 and 10000000),
  best jsonb not null default '{}'::jsonb check (jsonb_typeof(best) = 'object' and octet_length(best::text) <= 120000),
  seals text[] not null default '{}' check (cardinality(seals) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.pulso_profiles enable row level security;

drop policy if exists "Perfil PULSO: ver el propio" on public.pulso_profiles;
create policy "Perfil PULSO: ver el propio" on public.pulso_profiles
  for select to authenticated
  using ((select auth.uid()) = owner or (select public.es_moderador()));

drop policy if exists "Perfil PULSO: crear el propio" on public.pulso_profiles;
create policy "Perfil PULSO: crear el propio" on public.pulso_profiles
  for insert to authenticated
  with check ((select auth.uid()) = owner and (select public.comunidad_texto_limpio(name)));

drop policy if exists "Perfil PULSO: cambiar el propio" on public.pulso_profiles;
create policy "Perfil PULSO: cambiar el propio" on public.pulso_profiles
  for update to authenticated
  using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner and (select public.comunidad_texto_limpio(name)));

drop policy if exists "Perfil PULSO: borrar el propio" on public.pulso_profiles;
create policy "Perfil PULSO: borrar el propio" on public.pulso_profiles
  for delete to authenticated
  using ((select auth.uid()) = owner);

create or replace function public.pulso_tocar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- La dirección pública y el dueño no cambian nunca.
create or replace function public.pulso_perfil_fijo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.id := old.id;
  new.owner := old.owner;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists pulso_perfil_fijo on public.pulso_profiles;
create trigger pulso_perfil_fijo before update on public.pulso_profiles
  for each row execute function public.pulso_perfil_fijo();

-- Lo que ve cualquiera de un perfil.
create or replace function public.pulso_perfil(perfil uuid)
returns table (id uuid, name text, avatar smallint, score bigint, games integer, lit bigint, bosses integer, seals text[], created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.name, p.avatar, p.score, p.games, p.lit, p.bosses, p.seals, p.created_at
  from public.pulso_profiles p where p.id = perfil;
$$;
revoke execute on function public.pulso_perfil(uuid) from public;
grant execute on function public.pulso_perfil(uuid) to anon, authenticated;

-- ─── Quién hizo cada nivel y cada publicación ───
alter table public.pulso_levels add column if not exists profile uuid references public.pulso_profiles (id) on delete set null;
alter table public.community_posts add column if not exists profile uuid references public.pulso_profiles (id) on delete set null;
create index if not exists pulso_levels_profile on public.pulso_levels (profile, published_at desc) where profile is not null;
create index if not exists community_posts_profile on public.community_posts (profile) where profile is not null;

-- El perfil lo pone la base con la cuenta de quien publica: no se puede firmar con el de otra persona.
create or replace function public.pulso_poner_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.profile := (select p.id from public.pulso_profiles p where p.owner = new.owner);
  end if;
  return new;
end;
$$;
revoke execute on function public.pulso_poner_perfil() from public, anon, authenticated;

drop trigger if exists pulso_poner_perfil on public.pulso_levels;
create trigger pulso_poner_perfil before insert on public.pulso_levels
  for each row execute function public.pulso_poner_perfil();

-- Al crear el perfil, lo que esa cuenta ya había publicado queda con su nombre enlazado.
create or replace function public.pulso_perfil_nuevo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.pulso_levels l set profile = new.id where l.owner = new.owner and l.profile is null;
  return null;
end;
$$;
revoke execute on function public.pulso_perfil_nuevo() from public, anon, authenticated;

drop trigger if exists pulso_perfil_nuevo on public.pulso_profiles;
create trigger pulso_perfil_nuevo after insert on public.pulso_profiles
  for each row execute function public.pulso_perfil_nuevo();

-- ─── Niveles guardados en la cuenta (privados) ───
create table if not exists public.pulso_drafts (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  artist text not null default '' check (char_length(artist) <= 60),
  -- El mismo contenido de un archivo .pulso, sin la música.
  data jsonb not null check (jsonb_typeof(data) = 'object' and not (data ? 'audio') and octet_length(data::text) <= 720000),
  -- La canción usa un audio propio: en otro equipo hay que volver a elegirlo.
  needs_audio boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pulso_drafts_owner on public.pulso_drafts (owner, updated_at desc);
alter table public.pulso_drafts enable row level security;

create or replace function public.pulso_guardados()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.pulso_drafts d where d.owner = (select auth.uid());
$$;
revoke execute on function public.pulso_guardados() from public;
grant execute on function public.pulso_guardados() to authenticated;

drop policy if exists "Guardados: ver los propios" on public.pulso_drafts;
create policy "Guardados: ver los propios" on public.pulso_drafts
  for select to authenticated using ((select auth.uid()) = owner);

drop policy if exists "Guardados: guardar" on public.pulso_drafts;
create policy "Guardados: guardar" on public.pulso_drafts
  for insert to authenticated
  with check ((select auth.uid()) = owner and (select public.pulso_guardados()) < 40);

drop policy if exists "Guardados: cambiar los propios" on public.pulso_drafts;
create policy "Guardados: cambiar los propios" on public.pulso_drafts
  for update to authenticated
  using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);

drop policy if exists "Guardados: borrar los propios" on public.pulso_drafts;
create policy "Guardados: borrar los propios" on public.pulso_drafts
  for delete to authenticated using ((select auth.uid()) = owner);

drop trigger if exists pulso_guardado_fecha on public.pulso_drafts;
create trigger pulso_guardado_fecha before update on public.pulso_drafts
  for each row execute function public.pulso_tocar();

-- ─── Publicaciones de PULSO ───
alter table public.community_posts add column if not exists level_id uuid references public.pulso_levels (id) on delete set null;

alter table public.community_posts drop constraint if exists community_posts_kind_check;
alter table public.community_posts add constraint community_posts_kind_check
  check (kind in ('pregunta', 'pared', 'aviso', 'pulso'));
alter table public.community_posts drop constraint if exists community_posts_fotos;
alter table public.community_posts add constraint community_posts_fotos check (
  case kind when 'pared' then cardinality(photos) between 1 and 4 when 'pulso' then cardinality(photos) <= 1 else cardinality(photos) = 0 end
);
alter table public.community_posts drop constraint if exists community_posts_nivel;
alter table public.community_posts add constraint community_posts_nivel check (level_id is null or kind = 'pulso');

drop trigger if exists pulso_poner_perfil on public.community_posts;
create trigger pulso_poner_perfil before insert on public.community_posts
  for each row when (new.kind = 'pulso') execute function public.pulso_poner_perfil();

-- Las demás clases de post siguen con su regla de siempre; esta se suma.
drop policy if exists "Posts: publicar en PULSO" on public.community_posts;
create policy "Posts: publicar en PULSO" on public.community_posts
  for insert to authenticated
  with check (
    kind = 'pulso'
    and (select auth.uid()) = owner
    and answer_id is null
    and comments = 0
    and review_note = ''
    and game = ''
    and (select public.comunidad_texto_limpio(title || ' ' || body || ' ' || author))
    and (select public.comunidad_posts_recientes('pulso')) < 5
    and (level_id is null or (select public.comunidad_publicado('nivel', level_id)))
    and (
      (cardinality(photos) = 0 and status = 'publicado')
      or (cardinality(photos) = 1 and status = 'revision'
        and photos[1] ~ ('^' || (select auth.uid())::text || '/pulso/[0-9a-f-]{36}\.jpg$'))
    )
  );

-- Imágenes de las publicaciones: cualquier cuenta, solo en su carpeta "pulso".
drop policy if exists "PULSO imágenes: subir a la carpeta propia" on storage.objects;
create policy "PULSO imágenes: subir a la carpeta propia" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'comunidad'
    and name ~ ('^' || (select auth.uid())::text || '/pulso/[0-9a-f-]{36}\.jpg$')
    and (select public.comunidad_posts_recientes('pulso')) < 5
  );
