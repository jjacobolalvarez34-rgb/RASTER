-- RASTER: niveles de PULSO con la música adentro (D-114). Solo de cuentas autorizadas y con el permiso anotado.
--
-- Reglas:
--   - Subir música: moderadores y cuentas con profiles.musica = true. Eso solo se cambia desde la base:
--       update public.profiles set musica = true where id = '<id de la cuenta>';
--   - Un nivel con música dice quién dio el permiso (permission); sale en su página.
--   - El audio va en el depósito privado "pulso-musica", en una carpeta por cuenta. Se lee si el nivel está
--     publicado, si es propio o si quien lee es moderador.
--   - Un audio ya publicado no se puede cambiar ni borrar sin quitar antes el nivel: lo aprobado es lo que se baja.
--   - Las luces hechas a mano (look) las puede traer cualquier nivel.
-- Se puede correr varias veces.

alter table public.profiles add column if not exists musica boolean not null default false;

create or replace function public.puede_subir_musica()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and (p.musica or p.moderador));
$$;

revoke execute on function public.puede_subir_musica() from public;
grant execute on function public.puede_subir_musica() to anon, authenticated;

alter table public.pulso_levels add column if not exists audio_path text;
alter table public.pulso_levels add column if not exists permission text not null default '';
alter table public.pulso_levels add column if not exists look jsonb;

alter table public.pulso_levels drop constraint if exists pulso_levels_audio_check;
alter table public.pulso_levels add constraint pulso_levels_audio_check
  check (audio_path is null or (
    audio_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp3|m4a|ogg|webm)$'
    and char_length(btrim(permission)) >= 3));
alter table public.pulso_levels drop constraint if exists pulso_levels_permission_check;
alter table public.pulso_levels add constraint pulso_levels_permission_check
  check (char_length(permission) <= 120);
alter table public.pulso_levels drop constraint if exists pulso_levels_look_check;
alter table public.pulso_levels add constraint pulso_levels_look_check
  check (look is null or coalesce(
    jsonb_typeof(look) = 'object' and jsonb_typeof(look -> 'objs') = 'array'
    and jsonb_array_length(look -> 'objs') between 1 and 2000
    and octet_length(look::text) <= 300000, false));

create index if not exists pulso_levels_audio on public.pulso_levels (audio_path) where audio_path is not null;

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
    and (audio_path is null or (
      split_part(audio_path, '/', 1) = (select auth.uid())::text
      and (select public.puede_subir_musica())))
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pulso-musica', 'pulso-musica', false, 15728640, array['audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/webm'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ¿Ese audio es de un nivel publicado? (función aparte para que la regla no dependa de lo que ve cada cuenta)
create or replace function public.pulso_audio_publicado(ruta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.pulso_levels l where l.audio_path = ruta and l.status = 'publicado');
$$;

revoke execute on function public.pulso_audio_publicado(text) from public;
grant execute on function public.pulso_audio_publicado(text) to anon, authenticated;

drop policy if exists "PULSO música: subir a la carpeta propia" on storage.objects;
create policy "PULSO música: subir a la carpeta propia" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'pulso-musica' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.puede_subir_musica()));

drop policy if exists "PULSO música: leer" on storage.objects;
create policy "PULSO música: leer" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'pulso-musica'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.es_moderador())
      or public.pulso_audio_publicado(name)
    )
  );

drop policy if exists "PULSO música: borrar" on storage.objects;
create policy "PULSO música: borrar" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pulso-musica'
    and ((select public.es_moderador()) or ((storage.foldername(name))[1] = (select auth.uid())::text and not public.pulso_audio_publicado(name)))
  );
