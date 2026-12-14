-- Arreglo de la comunidad (2026-12-14): al publicar salía
-- "infinite recursion detected in policy for relation community_items".
-- Causa: la regla "publicar con Pro" contaba las publicaciones en revisión con una consulta a la
-- misma tabla community_items, y Postgres no deja que una regla de una tabla se consulte a sí misma.
-- Arreglo: la cuenta la hace una función aparte (security definer, como es_moderador), que lee la
-- tabla sin pasar por sus reglas y solo cuenta lo de quien llama.

create or replace function public.comunidad_en_revision()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.community_items c
  where c.owner = (select auth.uid()) and c.status = 'revision';
$$;

revoke execute on function public.comunidad_en_revision() from public;
grant execute on function public.comunidad_en_revision() to authenticated;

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
    and (select public.comunidad_en_revision()) < 10
  );
