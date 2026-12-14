-- RASTER: la comunidad (D-063, modo en línea D-018). La gente publica sus creaciones como archivos
-- .raster (por ahora, artes del Estudio) y otros las traen a su RASTER.
--
-- Reglas:
--   - Ver lo publicado: cualquiera, con o sin cuenta (es la vitrina; también sirve para la web).
--   - Publicar: con cuenta Pro (public.es_pro(), de 20261214_lugares.sql). Todo entra "en revisión".
--   - Nada sale al público sin que un moderador lo apruebe. Moderador es quien tiene
--     profiles.moderador = true; eso solo se cambia desde la base, nunca desde la app.
--   - Cada quien ve y borra lo suyo (también lo que está en revisión o fue rechazado).
--   - Los archivos van en el depósito privado "comunidad", en una carpeta por cuenta
--     (<id de la cuenta>/<archivo>); se pueden leer solo si su publicación está aprobada,
--     si son propios o si quien lee es moderador.

alter table public.profiles add column if not exists moderador boolean not null default false;

create or replace function public.es_moderador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.moderador);
$$;

revoke execute on function public.es_moderador() from public;
grant execute on function public.es_moderador() to anon, authenticated;

create table if not exists public.community_items (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('arte')),
  title text not null check (char_length(title) between 1 and 60),
  description text not null default '' check (char_length(description) <= 280),
  author text not null check (char_length(author) between 1 and 40),
  -- imagen, video, animación (Lottie o GIF) o cartel (solo texto)
  media text not null check (media in ('imagen', 'video', 'animacion', 'cartel')),
  -- licencia que declara quien publica (D-035)
  license text not null check (license in ('cc-by', 'cc0', 'raster')),
  file_path text not null unique check (char_length(file_path) <= 200),
  preview_path text check (char_length(preview_path) <= 200),
  bytes integer not null check (bytes > 0 and bytes <= 47185920),
  status text not null default 'revision' check (status in ('revision', 'publicado', 'rechazado')),
  review_note text not null default '' check (char_length(review_note) <= 200),
  downloads integer not null default 0 check (downloads >= 0),
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create index if not exists community_items_published on public.community_items (status, published_at desc);
create index if not exists community_items_owner on public.community_items (owner, created_at desc);
alter table public.community_items enable row level security;

drop policy if exists "Comunidad: ver lo publicado" on public.community_items;
create policy "Comunidad: ver lo publicado" on public.community_items
  for select to anon, authenticated
  using (status = 'publicado');

drop policy if exists "Comunidad: ver lo propio" on public.community_items;
create policy "Comunidad: ver lo propio" on public.community_items
  for select to authenticated
  using ((select auth.uid()) = owner or (select public.es_moderador()));

-- Publicar: Pro, a nombre propio, siempre en revisión y sin descargas; hasta 10 en revisión a la vez.
drop policy if exists "Comunidad: publicar con Pro" on public.community_items;
create policy "Comunidad: publicar con Pro" on public.community_items
  for insert to authenticated
  with check (
    (select auth.uid()) = owner
    and (select public.es_pro())
    and status = 'revision'
    and downloads = 0
    and review_note = ''
    and published_at is null
    and split_part(file_path, '/', 1) = (select auth.uid())::text
    and (preview_path is null or split_part(preview_path, '/', 1) = (select auth.uid())::text)
    and (select count(*) from public.community_items c where c.owner = (select auth.uid()) and c.status = 'revision') < 10
  );

-- Revisar (aprobar o rechazar): solo moderadores.
drop policy if exists "Comunidad: revisar" on public.community_items;
create policy "Comunidad: revisar" on public.community_items
  for update to authenticated
  using ((select public.es_moderador()))
  with check ((select public.es_moderador()));

drop policy if exists "Comunidad: borrar lo propio" on public.community_items;
create policy "Comunidad: borrar lo propio" on public.community_items
  for delete to authenticated
  using ((select auth.uid()) = owner or (select public.es_moderador()));

-- Al aprobar se anota la fecha de publicación.
create or replace function public.comunidad_fecha()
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

drop trigger if exists comunidad_fecha on public.community_items;
create trigger comunidad_fecha before update on public.community_items
  for each row execute function public.comunidad_fecha();

-- Contar una descarga (cualquiera puede sumar una, y solo a lo publicado).
create or replace function public.comunidad_bajada(item uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.community_items set downloads = downloads + 1 where id = item and status = 'publicado';
$$;

revoke execute on function public.comunidad_bajada(uuid) from public;
grant execute on function public.comunidad_bajada(uuid) to anon, authenticated;

-- Depósito de archivos: privado, hasta 45 MB por archivo, solo .raster y vistas previas JPEG.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comunidad', 'comunidad', false, 47185920, array['application/x-raster', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Comunidad: subir a la carpeta propia" on storage.objects;
create policy "Comunidad: subir a la carpeta propia" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'comunidad' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.es_pro()));

drop policy if exists "Comunidad: leer archivos" on storage.objects;
create policy "Comunidad: leer archivos" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'comunidad'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.es_moderador())
      or exists (select 1 from public.community_items c where c.status = 'publicado' and (c.file_path = name or c.preview_path = name))
    )
  );

drop policy if exists "Comunidad: borrar archivos propios" on storage.objects;
create policy "Comunidad: borrar archivos propios" on storage.objects
  for delete to authenticated
  using (bucket_id = 'comunidad' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.es_moderador())));
