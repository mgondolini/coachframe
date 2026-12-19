-- ---------------------------------------------------------------------------
-- Team (A-13, A-14, ST-06) e Impostazioni studio (A-15, A-16).
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- staff_invites: inviti su WhatsApp per le coach (A-14). Una riga per link: un nuovo link
-- annulla il precedente. Il token in chiaro non si salva mai. Solo l'admin.
-- ---------------------------------------------------------------------------
create table public.staff_invites (
  id uuid primary key default gen_random_uuid(),
  first_name text not null check (char_length(first_name) between 1 and 50),
  last_name text not null check (char_length(last_name) between 1 and 50),
  phone text not null check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  role public.user_role not null check (role in ('admin', 'coach')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  sent_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  -- L'account creato con questo invito.
  user_id uuid references public.profiles (id) on delete set null,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (expires_at > sent_at)
);

comment on table public.staff_invites is 'Inviti WhatsApp delle coach. Il token in chiaro non si salva mai.';

create index staff_invites_user_id_idx on public.staff_invites (user_id);
create index staff_invites_created_by_idx on public.staff_invites (created_by);
-- Al massimo un invito aperto per cellulare.
create unique index staff_invites_one_open_idx
on public.staff_invites (phone)
where used_at is null and revoked_at is null;

alter table public.staff_invites enable row level security;

revoke all on public.staff_invites from anon, authenticated;
-- L'hash non si legge dal client: serve solo al server, con la secret key.
grant select (
  id, first_name, last_name, phone, role, sent_at, expires_at, used_at, revoked_at, user_id,
  created_by, created_at
) on public.staff_invites to authenticated;
grant insert (first_name, last_name, phone, role, token_hash, expires_at)
  on public.staff_invites to authenticated;
grant update (revoked_at) on public.staff_invites to authenticated;

create policy "staff_invites: lettura solo admin"
on public.staff_invites for select
to authenticated
using ((select private.is_admin()));

create policy "staff_invites: creazione solo admin"
on public.staff_invites for insert
to authenticated
with check ((select private.is_admin()));

create policy "staff_invites: annullamento solo admin"
on public.staff_invites for update
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

-- Nuovo invito per una coach (A-14).
create function public.create_staff_invite(
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_role public.user_role,
  p_token_hash text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not (select private.is_admin()) then
    raise exception 'Operazione riservata all''admin.' using errcode = 'insufficient_privilege';
  end if;

  insert into public.staff_invites (first_name, last_name, phone, role, token_hash, expires_at)
  values (p_first_name, p_last_name, p_phone, p_role, p_token_hash, p_expires_at)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.create_staff_invite(text, text, text, public.user_role, text, timestamptz)
  from public, anon;
grant execute on function public.create_staff_invite(text, text, text, public.user_role, text, timestamptz)
  to authenticated;

-- "Invia nuovo link": annulla l'invito aperto e ne crea uno con gli stessi dati (N-02).
create function public.renew_staff_invite(
  p_invite_id uuid,
  p_token_hash text,
  p_expires_at timestamptz
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old record;
  v_id uuid;
begin
  if not (select private.is_admin()) then
    raise exception 'Operazione riservata all''admin.' using errcode = 'insufficient_privilege';
  end if;

  select first_name, last_name, phone, role into v_old
  from public.staff_invites
  where id = p_invite_id and used_at is null and revoked_at is null
  for update;
  if not found then
    raise exception 'Invito non trovato.' using errcode = 'no_data_found';
  end if;

  update public.staff_invites set revoked_at = now() where id = p_invite_id;

  insert into public.staff_invites (first_name, last_name, phone, role, token_hash, expires_at)
  values (v_old.first_name, v_old.last_name, v_old.phone, v_old.role, p_token_hash, p_expires_at)
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.renew_staff_invite(uuid, text, timestamptz) from public, anon;
grant execute on function public.renew_staff_invite(uuid, text, timestamptz) to authenticated;

-- Registrazione della coach dal link (A-14, N-07). Il ruolo viene dall'invito, mai dalla
-- registrazione (ST-04). Solo con la secret key, nella stessa transazione.
create function public.activate_staff_invite(
  p_token_hash text,
  p_user_id uuid,
  p_first_name text,
  p_last_name text,
  p_avatar_path text
)
returns public.user_role
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_invite record;
begin
  select id, role into v_invite
  from public.staff_invites
  where token_hash = p_token_hash
    and used_at is null
    and revoked_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Invito non valido.' using errcode = 'P0001';
  end if;

  update public.staff_invites set used_at = now(), user_id = p_user_id where id = v_invite.id;

  -- Il profilo appena creato dal trigger su auth.users ha sempre il ruolo client.
  update public.profiles
  set role = v_invite.role,
      first_name = p_first_name,
      last_name = p_last_name,
      avatar_path = p_avatar_path
  where id = p_user_id and role = 'client'
    and not exists (select 1 from public.clients c where c.user_id = p_user_id);

  if not found then
    raise exception 'Profilo del nuovo utente non trovato.' using errcode = 'P0001';
  end if;

  return v_invite.role;
end;
$$;

revoke all on function public.activate_staff_invite(text, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.activate_staff_invite(text, uuid, text, text, text)
  to service_role;

-- Disattiva o riattiva una coach (A-13, ST-06, S-07). Il blocco in Supabase Auth lo fa il
-- server subito dopo, con la secret key. Una coach che è coach di riferimento di qualche
-- cliente non si disattiva: prima l'admin li riassegna. L'admin non disattiva sé stessa.
create function public.set_staff_disabled(p_user_id uuid, p_disabled boolean, p_actor_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status public.account_status := case when p_disabled then 'disabled' else 'active' end;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and role = 'admin' and status = 'active'
  ) then
    raise exception 'Operazione riservata all''admin.' using errcode = 'insufficient_privilege';
  end if;
  if p_user_id = p_actor_id then
    raise exception 'Non puoi disattivare il tuo account.' using errcode = 'P0001', hint = 'self';
  end if;

  perform 1 from public.profiles
  where id = p_user_id and role in ('admin', 'coach')
  for update;
  if not found then
    raise exception 'Persona del team non trovata.' using errcode = 'no_data_found';
  end if;

  if p_disabled and exists (select 1 from public.clients where coach_id = p_user_id) then
    raise exception 'Prima riassegna i suoi clienti.' using errcode = 'P0001', hint = 'has_clients';
  end if;

  update public.profiles set status = v_status where id = p_user_id;
end;
$$;

revoke all on function public.set_staff_disabled(uuid, boolean, uuid)
  from public, anon, authenticated;
grant execute on function public.set_staff_disabled(uuid, boolean, uuid) to service_role;

-- Una coach disattivata non diventa coach di riferimento (ST-06): vale anche per le
-- modifiche dirette alla tabella.
create function private.check_client_coach_active()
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
    raise exception 'La coach di riferimento deve essere attiva.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function private.check_client_coach_active() from public;

create trigger clients_coach_active
before insert or update of coach_id on public.clients
for each row
execute function private.check_client_coach_active();

-- ---------------------------------------------------------------------------
-- Storage: logo dello studio (A-16). Pubblico: si vede anche prima del login.
-- Lo carica, cambia e toglie solo l'admin.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', true, 2097152, array['image/png', 'image/jpeg', 'image/webp']);

-- I file si leggono dall'indirizzo pubblico; questa serve all'admin per sostituirli e toglierli.
create policy "branding: lettura per l'admin"
on storage.objects for select
to authenticated
using (bucket_id = 'branding' and (select private.is_admin()));

create policy "branding: caricamento solo admin"
on storage.objects for insert
to authenticated
with check (bucket_id = 'branding' and (select private.is_admin()));

create policy "branding: modifica solo admin"
on storage.objects for update
to authenticated
using (bucket_id = 'branding' and (select private.is_admin()));

create policy "branding: eliminazione solo admin"
on storage.objects for delete
to authenticated
using (bucket_id = 'branding' and (select private.is_admin()));

-- Il logo è un file del bucket branding, non un indirizzo qualsiasi.
alter table public.app_settings
  add constraint app_settings_logo_path_check
  check (logo_path is null or logo_path ~ '^logo-[0-9a-z-]+\.(png|jpe?g|webp)$');
