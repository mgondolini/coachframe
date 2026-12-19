-- Accesso: profili utente, impostazioni dell'app e funzioni per le policy.
-- Requisiti: ST-04 (ruolo solo lato server), S-01 (is_admin, is_staff), S-07 (account disattivati).

-- ---------------------------------------------------------------------------
-- Schema privato: funzioni usate dalle policy, non esposte dall'API.
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Tipi
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('admin', 'coach', 'client');
create type public.account_status as enum ('active', 'disabled');

-- ---------------------------------------------------------------------------
-- Aggiorna updated_at a ogni modifica
-- ---------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: un profilo per ogni utente di auth.users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'client',
  status public.account_status not null default 'active',
  first_name text not null default '' check (char_length(first_name) <= 50),
  last_name text not null default '' check (char_length(last_name) <= 50),
  email text not null,
  avatar_path text,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Utenti: dati del profilo, ruolo e stato. Ruolo e stato si cambiano solo lato server.';
comment on column public.profiles.status is 'disabled: nessuna sessione nuova e nessun accesso dalle policy (S-07).';

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Funzioni per le policy (S-01). security definer: leggono profiles senza passare dalla RLS,
-- così una policy su profiles può usarle senza ricorsione.
-- ---------------------------------------------------------------------------
create function private.is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and status = 'active'
  );
$$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and status = 'active'
  );
$$;

create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('admin', 'coach') and status = 'active'
  );
$$;

revoke all on function private.is_active(), private.is_admin(), private.is_staff() from public;
grant execute on function private.is_active(), private.is_admin(), private.is_staff() to authenticated;

-- ---------------------------------------------------------------------------
-- Profilo creato in automatico per ogni nuovo utente. Il ruolo è sempre 'client':
-- i metadati della registrazione non possono sceglierlo (ST-04).
-- ---------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, first_name, last_name)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'first_name', ''), 50),
    left(coalesce(new.raw_user_meta_data ->> 'last_name', ''), 50)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

-- L'email del profilo segue quella di auth.users (che si cambia con conferma via email).
create function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
after update of email on auth.users
for each row
when (old.email is distinct from new.email)
execute function private.handle_user_email_change();

revoke all on function private.handle_new_user(), private.handle_user_email_change() from public;

-- ---------------------------------------------------------------------------
-- RLS di profiles
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- L'utente cambia solo i propri dati anagrafici: ruolo, stato, email e ultimo accesso no.
grant update (first_name, last_name, avatar_path) on public.profiles to authenticated;

-- Il proprio profilo si legge sempre, anche da disattivati: serve al server per negare l'accesso.
create policy "profiles: lettura del proprio profilo o dello staff"
on public.profiles for select
to authenticated
using (id = (select auth.uid()) or (select private.is_staff()));

create policy "profiles: modifica del proprio profilo se attivo"
on public.profiles for update
to authenticated
using (id = (select auth.uid()) and (select private.is_active()))
with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- app_settings: una sola riga con nome dell'app e logo (A-15, A-16)
-- ---------------------------------------------------------------------------
create table public.app_settings (
  id uuid primary key default gen_random_uuid(),
  -- Sempre true e unico: impedisce una seconda riga.
  singleton boolean not null default true unique check (singleton),
  app_name text not null default 'Coachframe' check (char_length(app_name) between 1 and 30),
  logo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.app_settings is 'Impostazioni dello studio: una sola riga. La modifica solo l''admin.';

create trigger app_settings_set_updated_at
before update on public.app_settings
for each row execute function private.set_updated_at();

insert into public.app_settings default values;

alter table public.app_settings enable row level security;

revoke all on public.app_settings from anon, authenticated;
-- Il nome serve anche prima del login (pagina di accesso, manifest della PWA).
grant select on public.app_settings to anon, authenticated;
grant update (app_name, logo_path) on public.app_settings to authenticated;

create policy "app_settings: lettura per tutti"
on public.app_settings for select
to anon, authenticated
using (true);

create policy "app_settings: modifica solo admin"
on public.app_settings for update
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));
