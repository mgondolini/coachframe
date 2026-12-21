-- Coach di riferimento per tema (ST-05, ST-06, A-01, A-05, A-13, S-03).
-- Prima ogni cliente aveva un solo coach (clients.coach_id); ora ne ha uno per tema.
-- I temi sono quelli della bacheca (A-11, A-12): la fase 3 riusa la tabella topics.

-- ---------------------------------------------------------------------------
-- Temi: nome, colore da una palette di 6, posizione, archiviato.
-- ---------------------------------------------------------------------------
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 30),
  color text not null check (color in ('wisteria', 'peach', 'aqua', 'butter', 'sky', 'rose')),
  position integer not null default 0,
  archived boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

comment on table public.topics is 'Temi della bacheca e dei coach di riferimento.';

create unique index topics_name_key on public.topics (lower(btrim(name)));
create index topics_created_by_idx on public.topics (created_by);

alter table public.topics enable row level security;

create policy "topics: lettura per gli utenti attivi"
on public.topics for select
to authenticated
using ((select private.is_active()));

create policy "topics: creazione da parte dello staff"
on public.topics for insert
to authenticated
with check ((select private.is_staff()));

create policy "topics: modifica da parte dello staff"
on public.topics for update
to authenticated
using ((select private.is_staff()))
with check ((select private.is_staff()));

revoke all on public.topics from anon, authenticated;
grant select on public.topics to authenticated;
grant insert (name, color, position, archived) on public.topics to authenticated;
grant update (name, color, position, archived) on public.topics to authenticated;

insert into public.topics (name, color, position, created_by)
values ('Marketing', 'wisteria', 1, null), ('Vendite', 'peach', 2, null);

-- ---------------------------------------------------------------------------
-- Temi seguiti da ogni coach.
-- ---------------------------------------------------------------------------
create table public.coach_topics (
  coach_id uuid not null references public.profiles (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (coach_id, topic_id)
);

comment on table public.coach_topics is 'Temi che segue ogni coach: proposti come coach di riferimento.';

create index coach_topics_topic_id_idx on public.coach_topics (topic_id);

alter table public.coach_topics enable row level security;

create policy "coach_topics: lettura per lo staff"
on public.coach_topics for select
to authenticated
using ((select private.is_staff()));

create policy "coach_topics: aggiunta solo admin"
on public.coach_topics for insert
to authenticated
with check ((select private.is_admin()));

create policy "coach_topics: rimozione solo admin"
on public.coach_topics for delete
to authenticated
using ((select private.is_admin()));

revoke all on public.coach_topics from anon, authenticated;
grant select on public.coach_topics to authenticated;
grant insert (coach_id, topic_id) on public.coach_topics to authenticated;
grant delete on public.coach_topics to authenticated;

-- ---------------------------------------------------------------------------
-- Coach di riferimento: per ogni cliente e tema un solo coach. Lo stesso coach può
-- esserlo per più temi dello stesso cliente.
-- ---------------------------------------------------------------------------
create table public.client_coaches (
  client_id uuid not null references public.clients (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete restrict,
  coach_id uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  constraint client_coaches_client_topic_key unique (client_id, topic_id)
);

comment on table public.client_coaches is
  'Coach di riferimento di ogni cliente, uno per tema. Le modifiche le fa solo l''admin.';

create index client_coaches_topic_id_idx on public.client_coaches (topic_id);
create index client_coaches_coach_id_idx on public.client_coaches (coach_id);
create index client_coaches_created_by_idx on public.client_coaches (created_by);

alter table public.client_coaches enable row level security;

create policy "client_coaches: lettura per lo staff o del proprio cliente"
on public.client_coaches for select
to authenticated
using (
  (select private.is_staff())
  or (
    (select private.is_active())
    and client_id in (select c.id from public.clients c where c.user_id = (select auth.uid()))
  )
);

create policy "client_coaches: aggiunta solo admin"
on public.client_coaches for insert
to authenticated
with check ((select private.is_admin()));

create policy "client_coaches: modifica solo admin"
on public.client_coaches for update
to authenticated
using ((select private.is_admin()))
with check ((select private.is_admin()));

create policy "client_coaches: rimozione solo admin"
on public.client_coaches for delete
to authenticated
using ((select private.is_admin()));

revoke all on public.client_coaches from anon, authenticated;
grant select on public.client_coaches to authenticated;
grant insert (client_id, topic_id, coach_id) on public.client_coaches to authenticated;
grant update (coach_id, created_at, created_by) on public.client_coaches to authenticated;
grant delete on public.client_coaches to authenticated;

-- Il coach di riferimento è una persona dello staff con l'account attivo.
create function private.check_client_coach_staff()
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
    raise exception 'Il coach di riferimento deve avere un account di staff attivo.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function private.check_client_coach_staff() from public;

create trigger client_coaches_check_staff
before insert or update of coach_id on public.client_coaches
for each row execute function private.check_client_coach_staff();

-- ---------------------------------------------------------------------------
-- Passaggio dei dati: il coach di oggi diventa di riferimento per ogni tema attivo.
-- Lo staff attivo segue all'inizio tutti i temi; l'admin poi li corregge dal Team.
-- ---------------------------------------------------------------------------
insert into public.client_coaches (client_id, topic_id, coach_id, created_by)
select c.id, t.id, c.coach_id, null
from public.clients c
cross join public.topics t
where not t.archived;

insert into public.coach_topics (coach_id, topic_id)
select p.id, t.id
from public.profiles p
cross join public.topics t
where p.role in ('admin', 'coach') and p.status = 'active' and not t.archived;

do $$
declare
  v_expected bigint;
  v_found bigint;
begin
  select count(*) * (select count(*) from public.topics where not archived)
  into v_expected
  from public.clients;

  select count(*) into v_found
  from public.client_coaches cc
  join public.clients c on c.id = cc.client_id and c.coach_id = cc.coach_id;

  if v_found <> v_expected then
    raise exception 'Passaggio dei coach di riferimento incompleto: % righe su %.',
      v_found, v_expected;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Via clients.coach_id: vista, funzioni e trigger che lo usavano.
-- ---------------------------------------------------------------------------
drop trigger clients_check_coach on public.clients;
drop trigger clients_coach_active on public.clients;
drop function private.check_client_coach();
drop function private.check_client_coach_active();
drop function public.change_client_coach(uuid, uuid);
drop function public.my_coach_contact();
drop function private.my_coach_contact();

drop view public.clients_staff;

alter table public.clients drop column coach_id;

create view public.clients_staff
with (security_invoker = true)
as
select
  c.id, c.user_id, c.first_name, c.last_name, c.phone, c.birth_date, c.account_status,
  c.phase, c.phase_stopped_at, c.activated_at, c.created_by, c.created_at, c.updated_at,
  private.client_internal_note(c.id) as internal_note,
  c.email
from public.clients c;

revoke all on public.clients_staff from anon, authenticated;
grant select on public.clients_staff to authenticated;

-- ---------------------------------------------------------------------------
-- Chi crea un cliente ne diventa coach di riferimento per i temi che segue (1F).
-- La scrittura su client_coaches è dell'admin: questa funzione la fa per lo staff, solo
-- per un cliente che non ha ancora coach.
-- ---------------------------------------------------------------------------
create function private.assign_creator_coach(p_client_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from public.client_coaches where client_id = p_client_id) then
    return;
  end if;

  insert into public.client_coaches (client_id, topic_id, coach_id, created_by)
  select p_client_id, ct.topic_id, v_actor, v_actor
  from public.coach_topics ct
  join public.topics t on t.id = ct.topic_id and not t.archived
  where ct.coach_id = v_actor;
end;
$$;

revoke all on function private.assign_creator_coach(uuid) from public;
grant execute on function private.assign_creator_coach(uuid) to authenticated;

create or replace function public.create_client(
  p_first_name text,
  p_last_name text,
  p_phone text,
  p_email text default null,
  p_token_hash text default null,
  p_expires_at timestamptz default null
)
returns uuid
language plpgsql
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

  insert into public.clients (first_name, last_name, phone, email)
  values (p_first_name, p_last_name, p_phone, v_email)
  returning id into v_client_id;

  perform private.assign_creator_coach(v_client_id);

  insert into public.client_events (client_id, type, actor_id, details)
  values (v_client_id, 'created', v_actor, '{}'::jsonb);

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

-- ---------------------------------------------------------------------------
-- Coach di riferimento per un tema: assegna o cambia, poi toglie. Solo l'admin (S-03).
-- Ogni modifica va nello storico con il nome del tema di quel momento.
-- ---------------------------------------------------------------------------
create function public.set_client_coach(p_client_id uuid, p_topic_id uuid, p_coach_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_old uuid;
  v_topic text;
begin
  if not (select private.is_admin()) then
    raise exception 'Solo l''admin cambia i coach di riferimento.'
      using errcode = 'insufficient_privilege';
  end if;

  perform 1 from public.clients where id = p_client_id for update;
  if not found then
    raise exception 'Cliente non trovato.' using errcode = 'no_data_found';
  end if;
  select name into v_topic from public.topics where id = p_topic_id;
  if v_topic is null then
    raise exception 'Tema non trovato.' using errcode = 'no_data_found', hint = 'topic';
  end if;

  select coach_id into v_old
  from public.client_coaches
  where client_id = p_client_id and topic_id = p_topic_id;
  if v_old = p_coach_id then
    return;
  end if;

  insert into public.client_coaches (client_id, topic_id, coach_id)
  values (p_client_id, p_topic_id, p_coach_id)
  on conflict (client_id, topic_id)
  do update set coach_id = excluded.coach_id, created_at = now(), created_by = auth.uid();

  insert into public.client_events (client_id, type, actor_id, details)
  values (
    p_client_id, 'coach_changed', (select auth.uid()),
    jsonb_build_object('topic_id', p_topic_id, 'topic', v_topic, 'from', v_old, 'to', p_coach_id)
  );
end;
$$;

revoke all on function public.set_client_coach(uuid, uuid, uuid) from public, anon;
grant execute on function public.set_client_coach(uuid, uuid, uuid) to authenticated;

create function public.remove_client_coach(p_client_id uuid, p_topic_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_old uuid;
  v_topic text;
begin
  if not (select private.is_admin()) then
    raise exception 'Solo l''admin cambia i coach di riferimento.'
      using errcode = 'insufficient_privilege';
  end if;

  delete from public.client_coaches
  where client_id = p_client_id and topic_id = p_topic_id
  returning coach_id into v_old;
  if v_old is null then
    return;
  end if;

  select name into v_topic from public.topics where id = p_topic_id;
  insert into public.client_events (client_id, type, actor_id, details)
  values (
    p_client_id, 'coach_changed', (select auth.uid()),
    jsonb_build_object('topic_id', p_topic_id, 'topic', v_topic, 'from', v_old, 'to', null)
  );
end;
$$;

revoke all on function public.remove_client_coach(uuid, uuid) from public, anon;
grant execute on function public.remove_client_coach(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Temi seguiti da un coach: l'elenco completo li sostituisce. Solo l'admin.
-- ---------------------------------------------------------------------------
create function public.set_coach_topics(p_coach_id uuid, p_topic_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'Solo l''admin sceglie i temi dei coach.'
      using errcode = 'insufficient_privilege';
  end if;
  if not exists (
    select 1 from public.profiles where id = p_coach_id and role in ('admin', 'coach')
  ) then
    raise exception 'Persona del team non trovata.' using errcode = 'no_data_found';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_topic_ids, '{}')) as ids (id)
    where not exists (select 1 from public.topics t where t.id = ids.id and not t.archived)
  ) then
    raise exception 'Tema non trovato.' using errcode = 'no_data_found', hint = 'topic';
  end if;

  delete from public.coach_topics
  where coach_id = p_coach_id and topic_id <> all (coalesce(p_topic_ids, '{}'));

  insert into public.coach_topics (coach_id, topic_id)
  select p_coach_id, id from unnest(coalesce(p_topic_ids, '{}')) as ids (id)
  on conflict do nothing;
end;
$$;

revoke all on function public.set_coach_topics(uuid, uuid[]) from public, anon;
grant execute on function public.set_coach_topics(uuid, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Disattivazione dello staff (ST-06): non finché è di riferimento per qualche cliente.
-- ---------------------------------------------------------------------------
create or replace function public.set_staff_disabled(
  p_user_id uuid,
  p_disabled boolean,
  p_actor_id uuid
)
returns void
language plpgsql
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

  if p_disabled and exists (select 1 from public.client_coaches where coach_id = p_user_id) then
    raise exception 'Prima riassegna i suoi clienti.' using errcode = 'P0001', hint = 'has_clients';
  end if;

  update public.profiles set status = v_status where id = p_user_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- I coach del cliente che chiede (S-03): per tema, nome, avatar e cellulare per WhatsApp.
-- Il cliente non legge i profili dello staff: passa da qui.
-- ---------------------------------------------------------------------------
create function private.my_coaches()
returns table (
  topic_name text,
  topic_color text,
  first_name text,
  last_name text,
  avatar_path text,
  phone text
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.name, t.color, p.first_name, p.last_name, p.avatar_path, p.phone
  from public.clients c
  join public.client_coaches cc on cc.client_id = c.id
  join public.topics t on t.id = cc.topic_id
  join public.profiles p on p.id = cc.coach_id
  where c.user_id = (select auth.uid()) and (select private.is_active())
  order by t.position, t.name;
$$;

revoke all on function private.my_coaches() from public;
grant execute on function private.my_coaches() to authenticated;

create function public.my_coaches()
returns table (
  topic_name text,
  topic_color text,
  first_name text,
  last_name text,
  avatar_path text,
  phone text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.my_coaches();
$$;

revoke all on function public.my_coaches() from public, anon;
grant execute on function public.my_coaches() to authenticated;
