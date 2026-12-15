-- RASTER: posts de la comunidad (D-090, diseño en docs/diseno/COMUNIDAD-POSTS.md). Además de las
-- creaciones (community_items) y los niveles de PULSO (pulso_levels), la gente publica entradas,
-- comenta, reacciona y reporta.
--
-- Reglas:
--   - Tipos de post: "pregunta" (solo texto, cualquier cuenta, sale al instante), "pared" (de 1 a 4
--     fotos de cómo quedó en su pared, con Pro, siempre en revisión) y "aviso" (solo moderadores).
--   - Comentarios: en posts, creaciones y niveles publicados. Cualquier cuenta, hasta 280
--     caracteres, sin vínculos, hasta 20 por hora. Salen al instante.
--   - Reacciones: un pixel rojo, verde o azul; una por cuenta y por cosa. Los conteos los da una
--     función: nadie lee de quién es cada reacción.
--   - Reportes: uno por cuenta y por cosa. Con 3 reportes de cuentas distintas, el post o el
--     comentario se oculta hasta que un moderador lo mire.
--   - Palabras prohibidas: lista en la base (community_blocked_words), solo la llenan moderadores
--     desde el panel de Supabase. Lo que las tenga no entra.
--   - Lo que cambia contadores y estados lo hacen funciones de la base, no la gente.

-- ─── Palabras prohibidas ───
create table if not exists public.community_blocked_words (
  word text primary key check (char_length(word) between 2 and 40 and word = lower(word))
);
alter table public.community_blocked_words enable row level security;
-- Sin políticas: nadie la lee ni la escribe desde la API; solo las funciones de abajo y el panel.

create or replace function public.comunidad_texto_limpio(t text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.community_blocked_words w
    where lower(t) ~ ('(^|[^[:alnum:]])' || w.word || '($|[^[:alnum:]])')
  );
$$;
revoke execute on function public.comunidad_texto_limpio(text) from public;
grant execute on function public.comunidad_texto_limpio(text) to authenticated;

-- ─── Posts ───
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('pregunta', 'pared', 'aviso')),
  author text not null check (char_length(author) between 1 and 40),
  title text not null check (char_length(title) between 3 and 80),
  body text not null default '' check (char_length(body) <= 1000),
  -- Las fotos van en el depósito "comunidad", en <cuenta>/paredes/<archivo>.jpg.
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  game text not null default '' check (char_length(game) <= 40),
  status text not null default 'revision' check (status in ('revision', 'publicado', 'oculto', 'rechazado')),
  review_note text not null default '' check (char_length(review_note) <= 200),
  answer_id uuid,
  comments integer not null default 0 check (comments >= 0),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  -- Como mucho un vínculo en el texto.
  constraint community_posts_un_vinculo check (body !~* '(https?://|www\.).*(https?://|www\.)'),
  constraint community_posts_fotos check (
    (kind = 'pared' and cardinality(photos) between 1 and 4) or (kind <> 'pared' and cardinality(photos) = 0)
  )
);

create index if not exists community_posts_published on public.community_posts (kind, status, published_at desc);
create index if not exists community_posts_owner on public.community_posts (owner, created_at desc);
alter table public.community_posts enable row level security;

create or replace function public.comunidad_posts_recientes(k text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.community_posts p
  where p.owner = (select auth.uid()) and p.kind = k
    and (p.created_at > now() - interval '1 hour' or (k = 'pared' and p.status = 'revision'));
$$;
revoke execute on function public.comunidad_posts_recientes(text) from public;
grant execute on function public.comunidad_posts_recientes(text) to authenticated;

drop policy if exists "Posts: ver lo publicado" on public.community_posts;
create policy "Posts: ver lo publicado" on public.community_posts
  for select to anon, authenticated
  using (status = 'publicado');

drop policy if exists "Posts: ver lo propio" on public.community_posts;
create policy "Posts: ver lo propio" on public.community_posts
  for select to authenticated
  using ((select auth.uid()) = owner or (select public.es_moderador()));

drop policy if exists "Posts: publicar" on public.community_posts;
create policy "Posts: publicar" on public.community_posts
  for insert to authenticated
  with check (
    (select auth.uid()) = owner
    and answer_id is null
    and comments = 0
    and review_note = ''
    and (select public.comunidad_texto_limpio(title || ' ' || body || ' ' || author))
    and (
      -- Pregunta: sale al instante, hasta 5 por hora.
      (kind = 'pregunta' and status = 'publicado' and (select public.comunidad_posts_recientes('pregunta')) < 5)
      -- Mi pared: con Pro, en revisión, fotos solo de la carpeta propia, hasta 5 en revisión.
      or (
        kind = 'pared' and status = 'revision' and (select public.es_pro())
        and (select public.comunidad_posts_recientes('pared')) < 5
        and not exists (select 1 from unnest(photos) f where f not like ((select auth.uid())::text || '/paredes/%.jpg') or char_length(f) > 200)
      )
      -- Aviso: solo moderadores.
      or (kind = 'aviso' and (select public.es_moderador()))
    )
  );

drop policy if exists "Posts: revisar" on public.community_posts;
create policy "Posts: revisar" on public.community_posts
  for update to authenticated
  using ((select public.es_moderador()))
  with check ((select public.es_moderador()));

drop policy if exists "Posts: borrar lo propio" on public.community_posts;
create policy "Posts: borrar lo propio" on public.community_posts
  for delete to authenticated
  using ((select auth.uid()) = owner or (select public.es_moderador()));

create or replace function public.comunidad_post_fecha()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'publicado' and (tg_op = 'INSERT' or old.status is distinct from 'publicado') then
    new.published_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists comunidad_post_fecha on public.community_posts;
create trigger comunidad_post_fecha before insert or update on public.community_posts
  for each row execute function public.comunidad_post_fecha();

-- ─── Comentarios ───
create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  target_kind text not null check (target_kind in ('post', 'item', 'nivel')),
  target_id uuid not null,
  author text not null check (char_length(author) between 1 and 40),
  body text not null check (char_length(body) between 1 and 280 and body !~* '(https?://|www\.)'),
  status text not null default 'publicado' check (status in ('publicado', 'oculto')),
  created_at timestamptz not null default now()
);

create index if not exists community_comments_target on public.community_comments (target_kind, target_id, created_at);
create index if not exists community_comments_owner on public.community_comments (owner, created_at desc);
alter table public.community_comments enable row level security;

-- ─── ¿Está publicado? (para comentar, reaccionar y reportar) ───
create or replace function public.comunidad_publicado(k text, target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case k
    when 'post' then exists (select 1 from public.community_posts p where p.id = target and p.status = 'publicado')
    when 'item' then exists (select 1 from public.community_items c where c.id = target and c.status = 'publicado')
    when 'nivel' then exists (select 1 from public.pulso_levels l where l.id = target and l.status = 'publicado')
    when 'comentario' then exists (select 1 from public.community_comments c where c.id = target and c.status = 'publicado')
    else false
  end;
$$;

-- (La función se crea después de la tabla de comentarios porque la nombra.)
revoke execute on function public.comunidad_publicado(text, uuid) from public;
grant execute on function public.comunidad_publicado(text, uuid) to anon, authenticated;

create or replace function public.comunidad_comentarios_hora()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.community_comments c
  where c.owner = (select auth.uid()) and c.created_at > now() - interval '1 hour';
$$;
revoke execute on function public.comunidad_comentarios_hora() from public;
grant execute on function public.comunidad_comentarios_hora() to authenticated;

drop policy if exists "Comentarios: ver lo publicado" on public.community_comments;
create policy "Comentarios: ver lo publicado" on public.community_comments
  for select to anon, authenticated
  using (status = 'publicado');

drop policy if exists "Comentarios: ver lo propio" on public.community_comments;
create policy "Comentarios: ver lo propio" on public.community_comments
  for select to authenticated
  using ((select auth.uid()) = owner or (select public.es_moderador()));

drop policy if exists "Comentarios: escribir" on public.community_comments;
create policy "Comentarios: escribir" on public.community_comments
  for insert to authenticated
  with check (
    (select auth.uid()) = owner
    and status = 'publicado'
    and (select public.comunidad_publicado(target_kind, target_id))
    and (select public.comunidad_comentarios_hora()) < 20
    and (select public.comunidad_texto_limpio(body || ' ' || author))
  );

drop policy if exists "Comentarios: revisar" on public.community_comments;
create policy "Comentarios: revisar" on public.community_comments
  for update to authenticated
  using ((select public.es_moderador()))
  with check ((select public.es_moderador()));

drop policy if exists "Comentarios: borrar lo propio" on public.community_comments;
create policy "Comentarios: borrar lo propio" on public.community_comments
  for delete to authenticated
  using ((select auth.uid()) = owner or (select public.es_moderador()));

-- Cuántos comentarios tiene cada post (para la lista).
create or replace function public.comunidad_contar_comentarios()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t uuid := coalesce(new.target_id, old.target_id);
  k text := coalesce(new.target_kind, old.target_kind);
begin
  if k = 'post' then
    update public.community_posts p
      set comments = (select count(*) from public.community_comments c where c.target_kind = 'post' and c.target_id = t and c.status = 'publicado')
      where p.id = t;
  end if;
  return null;
end;
$$;

drop trigger if exists comunidad_contar_comentarios on public.community_comments;
create trigger comunidad_contar_comentarios after insert or update of status or delete on public.community_comments
  for each row execute function public.comunidad_contar_comentarios();

-- "La que sirvió": quien hizo la pregunta marca un comentario de su post (o lo desmarca con null).
create or replace function public.comunidad_respuesta(post uuid, comentario uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if comentario is not null and not exists (
    select 1 from public.community_comments c
    where c.id = comentario and c.target_kind = 'post' and c.target_id = post and c.status = 'publicado'
  ) then
    return false;
  end if;
  update public.community_posts p set answer_id = comentario
    where p.id = post and p.kind = 'pregunta' and p.owner = (select auth.uid());
  return found;
end;
$$;
revoke execute on function public.comunidad_respuesta(uuid, uuid) from public;
grant execute on function public.comunidad_respuesta(uuid, uuid) to authenticated;

-- ─── Reacciones ───
create table if not exists public.community_reactions (
  target_kind text not null check (target_kind in ('post', 'item', 'nivel')),
  target_id uuid not null,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  color text not null check (color in ('r', 'g', 'b')),
  created_at timestamptz not null default now(),
  primary key (target_kind, target_id, owner)
);
alter table public.community_reactions enable row level security;

drop policy if exists "Reacciones: ver las propias" on public.community_reactions;
create policy "Reacciones: ver las propias" on public.community_reactions
  for select to authenticated
  using ((select auth.uid()) = owner);

drop policy if exists "Reacciones: poner" on public.community_reactions;
create policy "Reacciones: poner" on public.community_reactions
  for insert to authenticated
  with check ((select auth.uid()) = owner and (select public.comunidad_publicado(target_kind, target_id)));

drop policy if exists "Reacciones: cambiar la propia" on public.community_reactions;
create policy "Reacciones: cambiar la propia" on public.community_reactions
  for update to authenticated
  using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner);

drop policy if exists "Reacciones: quitar la propia" on public.community_reactions;
create policy "Reacciones: quitar la propia" on public.community_reactions
  for delete to authenticated
  using ((select auth.uid()) = owner);

-- Conteos de varias cosas a la vez (hasta 60), y cuál puso quien pregunta.
create or replace function public.comunidad_reacciones(k text, ids uuid[])
returns table (target_id uuid, r integer, g integer, b integer, mine text)
language sql
stable
security definer
set search_path = ''
as $$
  select x.id,
    count(*) filter (where re.color = 'r')::integer,
    count(*) filter (where re.color = 'g')::integer,
    count(*) filter (where re.color = 'b')::integer,
    max(re.color) filter (where re.owner = (select auth.uid()))
  from unnest(ids[1:60]) as x(id)
  left join public.community_reactions re on re.target_kind = k and re.target_id = x.id
  group by x.id;
$$;
revoke execute on function public.comunidad_reacciones(text, uuid[]) from public;
grant execute on function public.comunidad_reacciones(text, uuid[]) to anon, authenticated;

-- ─── Reportes ───
create table if not exists public.community_reports (
  target_kind text not null check (target_kind in ('post', 'comentario')),
  target_id uuid not null,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (target_kind, target_id, owner)
);
alter table public.community_reports enable row level security;

drop policy if exists "Reportes: hacer" on public.community_reports;
create policy "Reportes: hacer" on public.community_reports
  for insert to authenticated
  with check ((select auth.uid()) = owner and (select public.comunidad_publicado(target_kind, target_id)));

drop policy if exists "Reportes: ver" on public.community_reports;
create policy "Reportes: ver" on public.community_reports
  for select to authenticated
  using ((select auth.uid()) = owner or (select public.es_moderador()));

drop policy if exists "Reportes: borrar" on public.community_reports;
create policy "Reportes: borrar" on public.community_reports
  for delete to authenticated
  using ((select public.es_moderador()));

-- Con 3 reportes de cuentas distintas se oculta (los avisos no).
create or replace function public.comunidad_reportado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.community_reports r where r.target_kind = new.target_kind and r.target_id = new.target_id) >= 3 then
    if new.target_kind = 'post' then
      update public.community_posts p set status = 'oculto' where p.id = new.target_id and p.status = 'publicado' and p.kind <> 'aviso';
    else
      update public.community_comments c set status = 'oculto' where c.id = new.target_id and c.status = 'publicado';
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists comunidad_reportado on public.community_reports;
create trigger comunidad_reportado after insert on public.community_reports
  for each row execute function public.comunidad_reportado();

-- ─── Fotos de "Mi pared": se leen cuando su post está publicado ───
drop policy if exists "Comunidad: leer archivos" on storage.objects;
create policy "Comunidad: leer archivos" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'comunidad'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.es_moderador())
      or exists (select 1 from public.community_items c where c.status = 'publicado' and (c.file_path = name or c.preview_path = name))
      or exists (select 1 from public.community_posts p where p.status = 'publicado' and name = any (p.photos))
    )
  );
