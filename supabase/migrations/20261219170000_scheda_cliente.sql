-- Scheda cliente (A-03…A-05): modifica dei dati, nota interna, coach di riferimento, fase del
-- percorso, account disattivato e riattivato, nuovo link per chi ha dimenticato la password.
-- Ogni azione è una funzione che cambia il cliente e scrive lo storico nella stessa transazione.

alter type public.client_event_type add value if not exists 'details_updated';
alter type public.client_event_type add value if not exists 'note_updated';
alter type public.client_event_type add value if not exists 'account_disabled';
alter type public.client_event_type add value if not exists 'account_enabled';
alter type public.client_event_type add value if not exists 'password_reset';

-- Il cliente legge il proprio storico, ma non sa quando lo staff aggiorna la nota interna.
drop policy "client_events: lettura per lo staff o del proprio cliente" on public.client_events;

create policy "client_events: lettura per lo staff o del proprio cliente"
on public.client_events for select
to authenticated
using (
  (select private.is_staff())
  or (
    type::text <> 'note_updated'
    and exists (
      select 1 from public.clients c
      where c.id = client_events.client_id
        and c.user_id = (select auth.uid())
        and (select private.is_active())
    )
  )
);

-- ---------------------------------------------------------------------------
-- Nome, cognome ed email restano allineati tra profilo (li cambia il cliente dal Profilo)
-- e scheda cliente (li cambia lo staff). La condizione "is distinct from" ferma il rimbalzo.
-- ---------------------------------------------------------------------------
create function private.sync_client_from_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.clients
  set first_name = new.first_name,
      last_name = new.last_name,
      email = lower(new.email)
  where user_id = new.id
    and (first_name, last_name, email)
      is distinct from (new.first_name, new.last_name, lower(new.email))
    and char_length(new.first_name) between 1 and 50;
  return new;
end;
$$;

create trigger profiles_sync_client
after update of first_name, last_name, email on public.profiles
for each row
when (
  (old.first_name, old.last_name, old.email) is distinct from (new.first_name, new.last_name, new.email)
)
execute function private.sync_client_from_profile();

create function private.sync_profile_from_client()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set first_name = new.first_name, last_name = new.last_name
  where id = new.user_id
    and (first_name, last_name) is distinct from (new.first_name, new.last_name);
  return new;
end;
$$;

create trigger clients_sync_profile
after update of first_name, last_name on public.clients
for each row
when (
  new.user_id is not null
  and (old.first_name, old.last_name) is distinct from (new.first_name, new.last_name)
)
execute function private.sync_profile_from_client();

revoke all on function private.sync_client_from_profile(), private.sync_profile_from_client()
  from public;

-- ---------------------------------------------------------------------------
-- Dati del cliente (A-04, "Modifica"). L'email di un cliente con account la cambia solo lui,
-- dal Profilo, perché è quella con cui entra: qui si ignora.
-- ---------------------------------------------------------------------------
create function public.update_client_details(
  p_client_id uuid,
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_email text,
  p_birth_date date
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old record;
  v_email text;
  v_fields text[] := '{}';
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  if p_birth_date is not null and (p_birth_date < date '1900-01-01' or p_birth_date > current_date)
  then
    raise exception 'Data di nascita non valida.' using errcode = 'check_violation';
  end if;

  -- Colonne esplicite: la nota interna non è leggibile dalla tabella.
  select user_id, first_name, last_name, phone, email, birth_date into v_old
  from public.clients
  where id = p_client_id
  for update;
  if not found then
    raise exception 'Cliente non trovato.' using errcode = 'no_data_found';
  end if;

  v_email := case when v_old.user_id is null then lower(p_email) else v_old.email end;

  if v_old.first_name is distinct from p_first_name then v_fields := array_append(v_fields, 'first_name'); end if;
  if v_old.last_name is distinct from p_last_name then v_fields := array_append(v_fields, 'last_name'); end if;
  if v_old.phone is distinct from p_phone then v_fields := array_append(v_fields, 'phone'); end if;
  if v_old.email is distinct from v_email then v_fields := array_append(v_fields, 'email'); end if;
  if v_old.birth_date is distinct from p_birth_date then v_fields := array_append(v_fields, 'birth_date'); end if;

  if cardinality(v_fields) = 0 then
    return;
  end if;

  update public.clients
  set first_name = p_first_name,
      last_name = p_last_name,
      phone = p_phone,
      email = v_email,
      birth_date = p_birth_date
  where id = p_client_id;

  insert into public.client_events (client_id, type, actor_id, details)
  values (p_client_id, 'details_updated', (select auth.uid()), jsonb_build_object('fields', v_fields));
end;
$$;

revoke all on function public.update_client_details(uuid, text, text, text, text, date)
  from public, anon;
grant execute on function public.update_client_details(uuid, text, text, text, text, date)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Nota interna sul pacchetto (A-04). Lo storico non riporta il testo.
-- ---------------------------------------------------------------------------
create function public.update_client_note(p_client_id uuid, p_note text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;

  -- La nota si legge solo con private.client_internal_note: la colonna non è leggibile.
  if private.client_internal_note(p_client_id) is not distinct from p_note then
    return;
  end if;

  update public.clients set internal_note = p_note where id = p_client_id;
  if not found then
    raise exception 'Cliente non trovato.' using errcode = 'no_data_found';
  end if;

  insert into public.client_events (client_id, type, actor_id)
  values (p_client_id, 'note_updated', (select auth.uid()));
end;
$$;

revoke all on function public.update_client_note(uuid, text) from public, anon;
grant execute on function public.update_client_note(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Coach di riferimento (ST-05): solo l'admin. Anche il trigger clients_check_coach lo impone.
-- ---------------------------------------------------------------------------
create function public.change_client_coach(p_client_id uuid, p_coach_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old_coach uuid;
begin
  if not (select private.is_admin()) then
    raise exception 'Solo l''admin cambia la coach di riferimento.'
      using errcode = 'insufficient_privilege';
  end if;

  select coach_id into v_old_coach from public.clients where id = p_client_id for update;
  if not found then
    raise exception 'Cliente non trovato.' using errcode = 'no_data_found';
  end if;
  if v_old_coach = p_coach_id then
    return;
  end if;

  update public.clients set coach_id = p_coach_id where id = p_client_id;

  insert into public.client_events (client_id, type, actor_id, details)
  values (
    p_client_id, 'coach_changed', (select auth.uid()),
    jsonb_build_object('from', v_old_coach, 'to', p_coach_id)
  );
end;
$$;

revoke all on function public.change_client_coach(uuid, uuid) from public, anon;
grant execute on function public.change_client_coach(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Fase del percorso (A-05): In percorso → In pausa → In percorso, e Concluso da entrambe.
-- Un percorso concluso si può riprendere. La data di pausa o conclusione serve a ST-03.
-- ---------------------------------------------------------------------------
create function public.set_client_phase(p_client_id uuid, p_phase public.client_phase)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old public.client_phase;
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;

  select phase into v_old from public.clients where id = p_client_id for update;
  if not found then
    raise exception 'Cliente non trovato.' using errcode = 'no_data_found';
  end if;
  if v_old is null
    or v_old = p_phase
    or (v_old = 'completed' and p_phase = 'paused')
  then
    raise exception 'Cambio di fase non consentito.' using errcode = 'P0001';
  end if;

  update public.clients
  set phase = p_phase,
      phase_stopped_at = case when p_phase = 'in_progress' then null else now() end
  where id = p_client_id;

  insert into public.client_events (client_id, type, actor_id, details)
  values (
    p_client_id, 'phase_changed', (select auth.uid()),
    jsonb_build_object('from', v_old, 'to', p_phase)
  );
end;
$$;

revoke all on function public.set_client_phase(uuid, public.client_phase) from public, anon;
grant execute on function public.set_client_phase(uuid, public.client_phase) to authenticated;

-- ---------------------------------------------------------------------------
-- Account Disattivato o Attivo (A-05, S-07): stato del cliente e del profilo insieme.
-- Lo stato del profilo non lo scrive lo staff: questa funzione la chiama il server con la
-- secret key, dopo aver controllato il ruolo, e insieme blocca o sblocca l utente in Auth.
-- ---------------------------------------------------------------------------
create function public.set_client_account_disabled(
  p_client_id uuid,
  p_disabled boolean,
  p_actor_id uuid
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_status public.client_account_status;
  v_user_id uuid;
  v_target public.client_account_status;
  v_event public.client_event_type;
begin
  if p_disabled then
    v_target := 'disabled';
    v_event := 'account_disabled';
  else
    v_target := 'active';
    v_event := 'account_enabled';
  end if;

  select account_status, user_id into v_status, v_user_id
  from public.clients
  where id = p_client_id
  for update;

  if not found then
    raise exception 'Cliente non trovato.' using errcode = 'no_data_found';
  end if;
  if v_user_id is null or v_status = v_target then
    raise exception 'Cambio di stato non consentito.' using errcode = 'P0001';
  end if;

  update public.clients set account_status = v_target where id = p_client_id;

  update public.profiles
  set status = (v_target::text)::public.account_status
  where id = v_user_id;

  insert into public.client_events (client_id, type, actor_id)
  values (p_client_id, v_event, p_actor_id);

  return v_user_id;
end;
$$;

revoke all on function public.set_client_account_disabled(uuid, boolean, uuid)
  from public, anon, authenticated;
grant execute on function public.set_client_account_disabled(uuid, boolean, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Nuovo link (N-02): ora vale anche per un cliente attivo che ha dimenticato la password.
-- Per lui lo stato resta Attivo; un account disattivato non riceve link.
-- ---------------------------------------------------------------------------
create or replace function public.create_client_invite(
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
  if v_status = 'disabled' then
    raise exception 'Account disattivato.' using errcode = 'P0001';
  end if;

  update public.client_invites
  set revoked_at = now()
  where client_id = p_client_id and used_at is null and revoked_at is null;

  insert into public.client_invites (client_id, token_hash, expires_at)
  values (p_client_id, p_token_hash, p_expires_at);

  if v_status <> 'active' then
    update public.clients set account_status = 'invited' where id = p_client_id;
  end if;

  insert into public.client_events (client_id, type, actor_id, details)
  values (
    p_client_id, 'invite_sent', (select auth.uid()),
    jsonb_build_object('expires_at', p_expires_at, 'purpose',
      case when v_status = 'active' then 'password' else 'activation' end)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Uso del link per scegliere una nuova password: segna il link come usato e scrive lo
-- storico. La password la imposta il server con la secret key. Solo il server.
-- ---------------------------------------------------------------------------
create function public.use_password_invite(p_token_hash text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_invite_id uuid;
  v_client_id uuid;
  v_user_id uuid;
begin
  select i.id, c.id, c.user_id into v_invite_id, v_client_id, v_user_id
  from public.client_invites i
  join public.clients c on c.id = i.client_id
  where i.token_hash = p_token_hash
    and i.used_at is null
    and i.revoked_at is null
    and i.expires_at > now()
    and c.user_id is not null
    and c.account_status = 'active'
  for update of i, c;

  if not found then
    raise exception 'Invito non valido.' using errcode = 'P0001';
  end if;

  update public.client_invites set used_at = now() where id = v_invite_id;

  insert into public.client_events (client_id, type, actor_id)
  values (v_client_id, 'password_reset', v_user_id);

  return v_user_id;
end;
$$;

revoke all on function public.use_password_invite(text) from public, anon, authenticated;
grant execute on function public.use_password_invite(text) to service_role;
