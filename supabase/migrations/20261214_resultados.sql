-- RASTER: resultados en la nube (D-061, modo en línea D-018). Con la cuenta Pro, cada partida que
-- termina en una pantalla se anota aquí: lugar, juego, cuándo y los jugadores con sus puntos.
-- Cada quien ve y borra lo suyo; anotar es solo con plan Pro (public.es_pro(), de
-- 20261214_lugares.sql, que va antes). Reemplaza "match_results" de 20261204000000_inicial.sql,
-- que nunca se aplicó: aquí el lugar va por nombre (el mismo de la tabla venues), sin depender de
-- que el lugar se haya guardado en la nube.

create table if not exists public.match_results (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venue text not null check (char_length(venue) between 1 and 60),
  game text not null check (char_length(game) between 1 and 40),
  played_at timestamptz not null default now(),
  -- [{ "name": "Mesa 3", "points": 12, "roundWins": 2, "won": true }, ...]
  players jsonb not null check (jsonb_typeof(players) = 'array' and jsonb_array_length(players) <= 16 and pg_column_size(players) <= 8192)
);

create index if not exists match_results_owner on public.match_results (owner, played_at desc);
alter table public.match_results enable row level security;

drop policy if exists "Resultados: ver los propios" on public.match_results;
create policy "Resultados: ver los propios" on public.match_results
  for select to authenticated
  using ((select auth.uid()) = owner);

drop policy if exists "Resultados: borrar los propios" on public.match_results;
create policy "Resultados: borrar los propios" on public.match_results
  for delete to authenticated
  using ((select auth.uid()) = owner);

drop policy if exists "Resultados: anotar con Pro" on public.match_results;
create policy "Resultados: anotar con Pro" on public.match_results
  for insert to authenticated
  with check ((select auth.uid()) = owner and (select public.es_pro()));
