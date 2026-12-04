-- RASTER: perfiles de cuenta (D-027). Un perfil por usuario de Supabase Auth, con su plan y su tipo
-- de cuenta. Cada quien solo puede LEER su perfil; el plan se cambia desde el panel de Supabase
-- (o, más adelante, desde el cobro), nunca desde la app.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  plan text not null default 'gratis' check (plan in ('gratis', 'pro')),
  account_type text not null default 'personal' check (account_type in ('personal', 'lugar', 'evento')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Cada quien lee su perfil" on public.profiles;
create policy "Cada quien lee su perfil" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

-- Al crear una cuenta se crea su perfil (gratis, personal).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Cuentas que ya existían antes de esta tabla.
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;
