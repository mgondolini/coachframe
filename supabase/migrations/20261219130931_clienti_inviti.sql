-- Clienti, inviti WhatsApp e storico del percorso.
-- Requisiti: ST-01…ST-05, N-01…N-07, P-01, S-03, S-07.

-- ---------------------------------------------------------------------------
-- Tipi
-- ---------------------------------------------------------------------------
-- "Invito scaduto" non si salva: si calcola dalla scadenza dell'ultimo invito.
create type public.client_account_status as enum ('to_invite', 'invited', 'active', 'disabled');
create type public.client_phase as enum ('in_progress', 'paused', 'completed');
create type public.client_event_type as enum (
  'created',
  'invite_sent',
  'activated',
  'phase_changed',
  'coach_changed',
  'module_unlocked',
  'module_locked'
);

-- ---------------------------------------------------------------------------
-- clients: il cliente esiste da quando la coach lo crea; user_id arriva all'attivazione.
-- ---------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles (id) on delete set null,
  first_name text not null check (char_length(first_name) between 1 and 50),
  last_name text not null default '' check (char_length(last_name) <= 50),
  -- Formato internazionale, es. +393331234567: serve al link wa.me.
  phone text not null unique check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  birth_date date,
  account_status public.client_account_status not null default 'to_invite',
  -- Vuota finché l'account non è attivo: all'attivazione diventa In percorso.
  phase public.client_phase,
  -- Data di pausa o conclusione (ST-03).
  phase_stopped_at timestamptz,
  coach_id uuid not null references public.profiles (id) on delete restrict,
  -- Solo per lo staff: i clienti non la leggono mai (vista clients_staff).
  internal_note text not null default '' check (char_length(internal_note) <= 5000),
  activated_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.clients is 'Clienti del percorso. La nota interna si legge solo da clients_staff.';

create index clients_coach_id_idx on public.clients (coach_id);
create index clients_created_by_idx on public.clients (created_by);

create trigger clients_set_updated_at
before update on public.clients
for each row execute function private.set_updated_at();

-- La coach di riferimento deve essere dello staff; la cambia solo l'admin (S-03, ST-05).
create function private.check_client_coach()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.profiles
    where id = new.coach_id and role in ('admin', 'coach') and status = 'active'
  ) then
    raise exception 'La coach di riferimento deve essere una coach attiva.'
      using errcode = 'check_violation';
  end if;

  if tg_op = 'UPDATE'
    and new.coach_id is distinct from old.coach_id
    and (select auth.uid()) is not null
    and not (select private.is_admin())
  then
    raise exception 'Solo l''admin cambia la coach di riferimento.'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

revoke all on function private.check_client_coach() from public;

create trigger clients_check_coach
before insert or update of coach_id on public.clients
for each row execute function private.check_client_coach();

alter table public.clients enable row level security;

revoke all on public.clients from anon, authenticated;
-- Tutte le colonne tranne internal_note.
grant select (
  id, user_id, first_name, last_name, phone, birth_date, account_status, phase,
  phase_stopped_at, coach_id, activated_at, created_by, created_at, updated_at
) on public.clients to authenticated;
grant insert (first_name, last_name, phone, birth_date, coach_id, internal_note)
  on public.clients to authenticated;
grant update (
  first_name, last_name, phone, birth_date, coach_id, internal_note,
  account_status, phase, phase_stopped_at
) on public.clients to authenticated;

create policy "clients: lettura per lo staff o del proprio cliente"
on public.clients for select
to authenticated
using (
  (select private.is_staff())
  or (user_id = (select auth.uid()) and (select private.is_active()))
);

create policy "clients: creazione da parte dello staff"
on public.clients for insert
to authenticated
with check ((select private.is_staff()));

create policy "clients: modifica da parte dello staff"
on public.clients for update
to authenticated
using ((select private.is_staff()))
with check ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- Vista per lo staff con la nota interna. security_invoker: valgono RLS e permessi
-- di chi interroga; la nota passa da una funzione che la restituisce solo allo staff.
-- ---------------------------------------------------------------------------
create function private.client_internal_note(p_client_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select c.internal_note
  from public.clients c
  where c.id = p_client_id and (select private.is_staff());
$$;

revoke all on function private.client_internal_note(uuid) from public;
grant execute on function private.client_internal_note(uuid) to authenticated;

create view public.clients_staff
with (security_invoker = true)
as
select
  c.id, c.user_id, c.first_name, c.last_name, c.phone, c.birth_date, c.account_status,
  c.phase, c.phase_stopped_at, c.coach_id, c.activated_at, c.created_by, c.created_at,
  c.updated_at,
  private.client_internal_note(c.id) as internal_note
from public.clients c;

comment on view public.clients_staff is 'Clienti con la nota interna: la nota è valorizzata solo per lo staff.';

revoke all on public.clients_staff from anon, authenticated;
grant select on public.clients_staff to authenticated;

-- ---------------------------------------------------------------------------
-- client_invites: link monouso, salvato solo come hash SHA-256 del token (N-02, N-07).
-- ---------------------------------------------------------------------------
create table public.client_invites (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (expires_at > sent_at)
);

comment on table public.client_invites is 'Inviti WhatsApp. Il token in chiaro non si salva mai.';

create index client_invites_client_id_idx on public.client_invites (client_id, created_at desc);
create index client_invites_created_by_idx on public.client_invites (created_by);
-- Al massimo un invito aperto per cliente: uno nuovo annulla il precedente.
create unique index client_invites_one_open_idx
on public.client_invites (client_id)
where used_at is null and revoked_at is null;

alter table public.client_invites enable row level security;

revoke all on public.client_invites from anon, authenticated;
-- L'hash non si legge dal client: serve solo al server, con la secret key.
grant select (id, client_id, sent_at, expires_at, used_at, revoked_at, created_by, created_at)
  on public.client_invites to authenticated;
grant insert (client_id, token_hash, expires_at) on public.client_invites to authenticated;
grant update (revoked_at) on public.client_invites to authenticated;

create policy "client_invites: lettura per lo staff o del proprio cliente"
on public.client_invites for select
to authenticated
using (
  (select private.is_staff())
  or exists (
    select 1 from public.clients c
    where c.id = client_id and c.user_id = (select auth.uid())
  )
);

create policy "client_invites: creazione da parte dello staff"
on public.client_invites for insert
to authenticated
with check ((select private.is_staff()));

create policy "client_invites: annullamento da parte dello staff"
on public.client_invites for update
to authenticated
using ((select private.is_staff()))
with check ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- client_events: storico del percorso (ST-02). actor_id vuoto = automatico.
-- ---------------------------------------------------------------------------
create table public.client_events (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  type public.client_event_type not null,
  details jsonb not null default '{}'::jsonb,
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.client_events is 'Storico del percorso: invito, attivazione, fase, coach, moduli.';

create index client_events_client_id_idx on public.client_events (client_id, created_at desc);
create index client_events_actor_id_idx on public.client_events (actor_id);

alter table public.client_events enable row level security;

revoke all on public.client_events from anon, authenticated;
grant select on public.client_events to authenticated;
grant insert (client_id, type, details, actor_id) on public.client_events to authenticated;

create policy "client_events: lettura per lo staff o del proprio cliente"
on public.client_events for select
to authenticated
using (
  (select private.is_staff())
  or exists (
    select 1 from public.clients c
    where c.id = client_id and c.user_id = (select auth.uid())
  )
);

-- Lo staff scrive eventi solo a proprio nome.
create policy "client_events: scrittura da parte dello staff"
on public.client_events for insert
to authenticated
with check ((select private.is_staff()) and actor_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Creazione del cliente con il suo evento nello storico, in una transazione.
-- security invoker: valgono RLS e permessi dello staff che la chiama.
-- ---------------------------------------------------------------------------
create function public.create_client(
  p_first_name text,
  p_phone text,
  p_coach_id uuid
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_client_id uuid;
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;

  insert into public.clients (first_name, phone, coach_id)
  values (p_first_name, p_phone, p_coach_id)
  returning id into v_client_id;

  insert into public.client_events (client_id, type, actor_id, details)
  values (v_client_id, 'created', (select auth.uid()), jsonb_build_object('coach_id', p_coach_id));

  return v_client_id;
end;
$$;

revoke all on function public.create_client(text, text, uuid) from public, anon;
grant execute on function public.create_client(text, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Nuovo invito: annulla quello aperto, salva l'hash, stato Invito inviato, storico.
-- ---------------------------------------------------------------------------
create function public.create_client_invite(
  p_client_id uuid,
  p_token_hash text,
  p_expires_at timestamptz
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status public.client_account_status;
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;

  select account_status into v_status
  from public.clients
  where id = p_client_id
  for update;

  if not found then
    raise exception 'Cliente non trovato.' using errcode = 'no_data_found';
  end if;
  if v_status in ('active', 'disabled') then
    raise exception 'Il cliente ha già un account.' using errcode = 'P0001';
  end if;

  update public.client_invites
  set revoked_at = now()
  where client_id = p_client_id and used_at is null and revoked_at is null;

  insert into public.client_invites (client_id, token_hash, expires_at)
  values (p_client_id, p_token_hash, p_expires_at);

  update public.clients set account_status = 'invited' where id = p_client_id;

  insert into public.client_events (client_id, type, actor_id, details)
  values (
    p_client_id, 'invite_sent', (select auth.uid()),
    jsonb_build_object('expires_at', p_expires_at)
  );
end;
$$;

revoke all on function public.create_client_invite(uuid, text, timestamptz) from public, anon;
grant execute on function public.create_client_invite(uuid, text, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- Attivazione dall'invito (N-07): verifica l'hash, segna il link come usato, collega
-- l'utente al cliente, account Attivo e fase In percorso, profilo e storico.
-- Tutto in una transazione. Solo il server, con la secret key.
-- ---------------------------------------------------------------------------
create function public.activate_client_invite(
  p_token_hash text,
  p_user_id uuid,
  p_first_name text,
  p_last_name text,
  p_avatar_path text
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_invite_id uuid;
  v_client_id uuid;
begin
  select i.id, i.client_id into v_invite_id, v_client_id
  from public.client_invites i
  join public.clients c on c.id = i.client_id
  where i.token_hash = p_token_hash
    and i.used_at is null
    and i.revoked_at is null
    and i.expires_at > now()
    and c.user_id is null
    and c.account_status = 'invited'
  for update of i, c;

  if not found then
    raise exception 'Invito non valido.' using errcode = 'P0001';
  end if;

  update public.client_invites set used_at = now() where id = v_invite_id;

  update public.clients
  set user_id = p_user_id,
      account_status = 'active',
      phase = 'in_progress',
      activated_at = now(),
      first_name = p_first_name,
      last_name = p_last_name
  where id = v_client_id;

  update public.profiles
  set first_name = p_first_name, last_name = p_last_name, avatar_path = p_avatar_path
  where id = p_user_id and role = 'client';

  if not found then
    raise exception 'Profilo del nuovo utente non trovato.' using errcode = 'P0001';
  end if;

  insert into public.client_events (client_id, type, actor_id, details)
  values
    (v_client_id, 'activated', p_user_id, '{}'::jsonb),
    (v_client_id, 'phase_changed', null, jsonb_build_object('to', 'in_progress'));

  return v_client_id;
end;
$$;

revoke all on function public.activate_client_invite(text, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.activate_client_invite(text, uuid, text, text, text)
  to service_role;

-- ---------------------------------------------------------------------------
-- Storage: avatar (P-01). Privato: lo leggono gli utenti attivi, ognuno scrive solo
-- nella propria cartella <user_id>/. Le immagini arrivano già ritagliate a 512 px.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "avatars: lettura per gli utenti attivi"
on storage.objects for select
to authenticated
using (bucket_id = 'avatars' and (select private.is_active()));

create policy "avatars: caricamento nella propria cartella"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_active())
);

create policy "avatars: modifica nella propria cartella"
on storage.objects for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_active())
);

create policy "avatars: eliminazione nella propria cartella"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (select private.is_active())
);
