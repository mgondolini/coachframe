-- "Aggiungi cliente" (A-02, N-01…N-05): email facoltativa ma unica, coach di riferimento = chi
-- crea il cliente, e cliente + invito + storico nella stessa transazione.

-- ---------------------------------------------------------------------------
-- Email dei clienti: facoltativa, ma non la stessa su due clienti. È già minuscola (check).
-- ---------------------------------------------------------------------------
create unique index clients_email_unique_idx on public.clients (email) where email is not null;

-- ---------------------------------------------------------------------------
-- Creazione: sostituisce create_client. La coach di riferimento è chi crea il cliente
-- (l'admin la cambia dalla scheda). Con p_token_hash crea anche l'invito: stato "invited".
-- ---------------------------------------------------------------------------
drop function public.create_client(text, text, text, text, uuid);

create function public.create_client(
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_email text default null,
  p_token_hash text default null,
  p_expires_at timestamptz default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_client_id uuid;
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  if (p_token_hash is null) <> (p_expires_at is null) then
    raise exception 'Invito incompleto.' using errcode = 'invalid_parameter_value';
  end if;
  -- L'email non deve essere già di un account (un altro cliente lo blocca l'indice unico).
  if v_email is not null and private.email_taken_by_other(v_email, null) then
    raise exception 'Email già usata da un altro account.'
      using errcode = 'unique_violation', hint = 'email_taken';
  end if;

  insert into public.clients (first_name, last_name, phone, email, coach_id)
  values (p_first_name, p_last_name, p_phone, v_email, v_actor)
  returning id into v_client_id;

  insert into public.client_events (client_id, type, actor_id, details)
  values (v_client_id, 'created', v_actor, jsonb_build_object('coach_id', v_actor));

  if p_token_hash is not null then
    insert into public.client_invites (client_id, token_hash, expires_at)
    values (v_client_id, p_token_hash, p_expires_at);

    update public.clients set account_status = 'invited' where id = v_client_id;

    insert into public.client_events (client_id, type, actor_id, details)
    values (
      v_client_id, 'invite_sent', v_actor,
      jsonb_build_object('expires_at', p_expires_at, 'purpose', 'activation')
    );
  end if;

  return v_client_id;
end;
$$;

revoke all on function public.create_client(text, text, text, text, text, timestamptz)
  from public, anon;
grant execute on function public.create_client(text, text, text, text, text, timestamptz)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Security Advisor: rls_auto_enable() (creata da Supabase sul progetto ospitato, per accendere
-- la RLS sulle nuove tabelle) non va chiamata dall'API. Solo se esiste: in locale non c'è.
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
