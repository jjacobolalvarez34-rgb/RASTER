-- RASTER en línea (D-018): cuentas, lugares, resultados y suscripción.
-- Se aplica en el proyecto de Supabase cuando exista (ver supabase/LEEME.md).
--
-- Regla de oro: el juego NO pasa por aquí. La partida corre en el servidor de RASTER
-- (local o publicado). Supabase solo guarda cuentas y datos.
--
-- Seguridad: todas las tablas con RLS. Cada cuenta ve y cambia solo lo suyo. La suscripción
-- solo la escribe el servidor (clave de servicio, desde el aviso del proveedor de pagos).

-- ─── Perfiles (uno por cuenta) ───────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 40),
  -- 'gratis': solo lo de siempre (sin internet). 'pro': lo en línea. Lo decide la suscripción.
  plan text not null default 'gratis' check (plan in ('gratis', 'pro')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "perfil: ver el propio" on public.profiles
  for select using (auth.uid() = id);

-- El nombre sí lo cambia la persona; el plan no (lo cambia la suscripción, más abajo).
create policy "perfil: cambiar el propio" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
revoke update on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;

-- Al crear una cuenta, se crea su perfil.
create function public.crear_perfil() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

create trigger al_crear_cuenta
  after insert on auth.users
  for each row execute function public.crear_perfil();

-- ─── Lugares (un bar, una casa, un evento) ───────────────────────────────────
create table public.venues (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  -- La calibración del proyector (esquinas, máscaras, efectos), igual que la guarda el servidor.
  calibration jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index venues_owner on public.venues (owner);
alter table public.venues enable row level security;

create policy "lugares: todo sobre los propios" on public.venues
  for all using (auth.uid() = owner) with check (auth.uid() = owner);

-- ─── Resultados (tabla de la noche y récords en la nube) ────────────────────
create table public.match_results (
  id bigint generated always as identity primary key,
  venue_id uuid not null references public.venues (id) on delete cascade,
  game text not null check (char_length(game) <= 40),
  played_at timestamptz not null default now(),
  -- [{ "name": "Mesa 3", "color": "red", "points": 12, "roundWins": 2, "won": true }, ...]
  players jsonb not null check (jsonb_typeof(players) = 'array')
);

create index match_results_venue on public.match_results (venue_id, played_at desc);
alter table public.match_results enable row level security;

create policy "resultados: ver los de mis lugares" on public.match_results
  for select using (exists (select 1 from public.venues v where v.id = venue_id and v.owner = auth.uid()));

create policy "resultados: anotar en mis lugares" on public.match_results
  for insert with check (exists (select 1 from public.venues v where v.id = venue_id and v.owner = auth.uid()));

-- ─── Suscripción (versión paga) ──────────────────────────────────────────────
create table public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null check (status in ('activa', 'vencida', 'cancelada')),
  -- Proveedor de pagos (pendiente de elegir, D-018) y su identificador del cliente.
  provider text,
  provider_customer text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

-- Solo lectura para la persona: la escribe el servidor con la clave de servicio.
create policy "suscripción: ver la propia" on public.subscriptions
  for select using (auth.uid() = user_id);

-- Cuando cambia la suscripción, el plan del perfil la sigue.
create function public.seguir_suscripcion() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles
     set plan = case when new.status = 'activa' and (new.current_period_end is null or new.current_period_end > now())
                     then 'pro' else 'gratis' end
   where id = new.user_id;
  return new;
end;
$$;

create trigger al_cambiar_suscripcion
  after insert or update on public.subscriptions
  for each row execute function public.seguir_suscripcion();
