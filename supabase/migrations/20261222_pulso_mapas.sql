-- RASTER: niveles de PULSO hechos con el editor (D-106). Un nivel puede traer su mapa (las piezas y los
-- disparadores, sin audio) además de la letra, o solo el mapa. Lo ya publicado sigue igual.
-- Se puede correr varias veces.

alter table public.pulso_levels add column if not exists map jsonb;
alter table public.pulso_levels add column if not exists base text;
alter table public.pulso_levels add column if not exists pieces integer not null default 0;

-- Con mapa, la letra es opcional.
alter table public.pulso_levels drop constraint if exists pulso_levels_lyrics_check;
alter table public.pulso_levels add constraint pulso_levels_lyrics_check
  check (char_length(lyrics) <= 20000 and (map is not null or char_length(lyrics) >= 10));
alter table public.pulso_levels drop constraint if exists pulso_levels_lines_check;
alter table public.pulso_levels add constraint pulso_levels_lines_check
  check (lines between 0 and 400 and (map is not null or lines >= 4));
alter table public.pulso_levels drop constraint if exists pulso_levels_words_check;
alter table public.pulso_levels add constraint pulso_levels_words_check
  check (words between 0 and 6000 and (map is not null or words >= 4));

-- El mapa: un nivel versión 2 de tamaño razonable, terminado por quien lo hizo.
alter table public.pulso_levels drop constraint if exists pulso_levels_map_check;
alter table public.pulso_levels add constraint pulso_levels_map_check
  check (map is null or coalesce(
    jsonb_typeof(map) = 'object' and jsonb_typeof(map -> 'objs') = 'array'
    and jsonb_array_length(map -> 'objs') between 10 and 4000
    and map -> 'pasado' = '1'::jsonb
    and octet_length(map::text) <= 450000, false));
alter table public.pulso_levels drop constraint if exists pulso_levels_base_check;
alter table public.pulso_levels add constraint pulso_levels_base_check
  check (base is null or (map is not null and base ~ '^[a-z0-9-]{1,24}$'));
alter table public.pulso_levels drop constraint if exists pulso_levels_pieces_check;
alter table public.pulso_levels add constraint pulso_levels_pieces_check
  check (pieces between 0 and 4000 and (map is not null) = (pieces > 0));
