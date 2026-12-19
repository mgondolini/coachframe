-- Email del cliente: si inserisce nella modale "Invita cliente" insieme a nome, cognome e
-- cellulare, arriva precompilata nella registrazione e alla fine diventa quella dell'account.

alter table public.clients
  add column email text
    check (
      email is null
      or (
        char_length(email) <= 254
        and email = lower(email)
        and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
      )
    );

comment on column public.clients.email is
  'Email del cliente, in minuscolo. Non unica: l''unicità degli account la garantisce Auth.';

grant select (email) on public.clients to authenticated;
grant insert (email) on public.clients to authenticated;
grant update (email) on public.clients to authenticated;

-- Vista per lo staff: la nuova colonna va in fondo (create or replace non riordina).
create or replace view public.clients_staff
with (security_invoker = true)
as
select
  c.id, c.user_id, c.first_name, c.last_name, c.phone, c.birth_date, c.account_status,
  c.phase, c.phase_stopped_at, c.coach_id, c.activated_at, c.created_by, c.created_at,
  c.updated_at,
  private.client_internal_note(c.id) as internal_note,
  c.email
from public.clients c;

-- ---------------------------------------------------------------------------
-- Creazione: ora con cognome ed email.
-- ---------------------------------------------------------------------------
drop function public.create_client(text, text, uuid);

create function public.create_client(
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_email text,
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

  insert into public.clients (first_name, last_name, phone, email, coach_id)
  values (p_first_name, p_last_name, p_phone, lower(p_email), p_coach_id)
  returning id into v_client_id;

  insert into public.client_events (client_id, type, actor_id, details)
  values (v_client_id, 'created', (select auth.uid()), jsonb_build_object('coach_id', p_coach_id));

  return v_client_id;
end;
$$;

revoke all on function public.create_client(text, text, text, text, uuid) from public, anon;
grant execute on function public.create_client(text, text, text, text, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Attivazione: salva anche l'email scelta dal cliente per l'account.
-- ---------------------------------------------------------------------------
drop function public.activate_client_invite(text, uuid, text, text, text);

create function public.activate_client_invite(
  p_token_hash text,
  p_user_id uuid,
  p_first_name text,
  p_last_name text,
  p_email text,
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
      last_name = p_last_name,
      email = lower(p_email)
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

revoke all on function public.activate_client_invite(text, uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.activate_client_invite(text, uuid, text, text, text, text)
  to service_role;
