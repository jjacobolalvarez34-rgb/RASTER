-- RASTER: eventos de DAKART (D-151). Una carrera con nombre y hora. La crea, la cambia y la cancela solo una cuenta
-- moderadora; cualquiera puede leer las programadas, porque el juego las muestra sin cuenta.

create table if not exists public.dakart_events (
  id uuid primary key default gen_random_uuid(),
  owner uuid default auth.uid() references auth.users (id) on delete set null,
  -- El código de la sala: cinco letras, sin las que se confunden al leerlas.
  code text not null unique check (code ~ '^[ACDEFHJKLMNPRTUVWXY]{5}$'),
  name text not null check (char_length(name) between 3 and 40),
  map text not null check (map in ('travesia', 'nevado', 'duna')),
  level text not null default 'normal' check (level in ('facil', 'normal', 'dificil')),
  starts_at timestamptz not null,
  note text not null default '' check (char_length(note) <= 200),
  sponsors text[] not null default '{}' check (cardinality(sponsors) <= 4 and char_length(array_to_string(sponsors, '')) <= 120),
  status text not null default 'programado' check (status in ('programado', 'cancelado')),
  created_at timestamptz not null default now()
);

create index if not exists dakart_events_agenda on public.dakart_events (status, starts_at);
alter table public.dakart_events enable row level security;

drop policy if exists "Eventos: ver los programados" on public.dakart_events;
create policy "Eventos: ver los programados" on public.dakart_events
  for select to anon, authenticated
  using (status = 'programado' or (select public.es_moderador()));

drop policy if exists "Eventos: crear" on public.dakart_events;
create policy "Eventos: crear" on public.dakart_events
  for insert to authenticated
  with check ((select public.es_moderador()) and (select auth.uid()) = owner and starts_at > now());

drop policy if exists "Eventos: cambiar" on public.dakart_events;
create policy "Eventos: cambiar" on public.dakart_events
  for update to authenticated
  using ((select public.es_moderador()))
  with check ((select public.es_moderador()));

-- Quién lo creó no se muestra: la lectura es por columnas.
revoke all on public.dakart_events from anon, authenticated;
grant select (id, code, name, map, level, starts_at, note, sponsors, status) on public.dakart_events to anon, authenticated;
grant insert (code, name, map, level, starts_at, note, sponsors) on public.dakart_events to authenticated;
grant update (name, map, level, starts_at, note, sponsors, status) on public.dakart_events to authenticated;
