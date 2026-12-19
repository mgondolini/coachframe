-- ---------------------------------------------------------------------------
-- Lo staff può cambiare anche l'email di un cliente con account (A-04): è quella con cui
-- il cliente entra. La funzione aggiorna scheda e profilo e restituisce l'utente, così il
-- server cambia subito l'email in Supabase Auth.
-- ---------------------------------------------------------------------------

-- Email già usata da un altro account? Legge auth.users, quindi security definer; risponde
-- solo allo staff, così un cliente non può scoprire quali email sono registrate.
create function private.email_taken_by_other(p_email text, p_user_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  return exists (
    select 1 from auth.users
    where lower(email) = lower(p_email) and id is distinct from p_user_id
  );
end;
$$;

revoke all on function private.email_taken_by_other(text, uuid) from public;
grant execute on function private.email_taken_by_other(text, uuid) to authenticated;

-- La scheda porta al profilo anche l'email, non solo nome e cognome.
create or replace function private.sync_profile_from_client()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set first_name = new.first_name,
      last_name = new.last_name,
      email = coalesce(new.email, email)
  where id = new.user_id
    and (first_name, last_name, email)
      is distinct from (new.first_name, new.last_name, coalesce(new.email, email));
  return new;
end;
$$;

drop trigger clients_sync_profile on public.clients;
create trigger clients_sync_profile
after update of first_name, last_name, email on public.clients
for each row
when (
  new.user_id is not null
  and (old.first_name, old.last_name, old.email)
    is distinct from (new.first_name, new.last_name, new.email)
)
execute function private.sync_profile_from_client();

-- Restituisce l'utente del cliente quando la sua email di accesso è cambiata, altrimenti null.
drop function public.update_client_details(uuid, text, text, text, text, date);

create function public.update_client_details(
  p_client_id uuid,
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_email text,
  p_birth_date date
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old record;
  v_email text := lower(p_email);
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

  if v_old.first_name is distinct from p_first_name then v_fields := array_append(v_fields, 'first_name'); end if;
  if v_old.last_name is distinct from p_last_name then v_fields := array_append(v_fields, 'last_name'); end if;
  if v_old.phone is distinct from p_phone then v_fields := array_append(v_fields, 'phone'); end if;
  if v_old.email is distinct from v_email then v_fields := array_append(v_fields, 'email'); end if;
  if v_old.birth_date is distinct from p_birth_date then v_fields := array_append(v_fields, 'birth_date'); end if;

  if cardinality(v_fields) = 0 then
    return null;
  end if;

  -- Un cliente con account entra con questa email: deve averla, e solo lui.
  if v_old.user_id is not null and 'email' = any (v_fields) then
    if v_email is null then
      raise exception 'Email obbligatoria per un cliente con account.' using errcode = 'check_violation';
    end if;
    if private.email_taken_by_other(v_email, v_old.user_id) then
      raise exception 'Email già usata da un altro account.'
        using errcode = 'unique_violation', hint = 'email_taken';
    end if;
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

  return case when 'email' = any (v_fields) then v_old.user_id end;
end;
$$;

revoke all on function public.update_client_details(uuid, text, text, text, text, date)
  from public, anon;
grant execute on function public.update_client_details(uuid, text, text, text, text, date)
  to authenticated;
