-- Chat (C-01, C-02, C-03, S-05, ST-03, ST-05): conversazioni "coach e cliente", dirette tra
-- due persone, gruppi e annunci. Le legge solo chi ne è membro, senza eccezioni per lo staff:
-- coach e admin non aprono le chat dirette tra partecipanti, né le chat coach degli altri.

-- ---------------------------------------------------------------------------
-- Conversazioni
-- ---------------------------------------------------------------------------
create type public.conversation_type as enum ('coach', 'direct', 'group', 'announcements');

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  type public.conversation_type not null,
  -- Solo gruppi e annunci hanno un titolo: le altre prendono il nome delle persone.
  title text check (title is null or char_length(btrim(title)) between 1 and 80),
  -- Chat coach: una per ogni coppia cliente e coach di riferimento (ST-05). Se il coach viene
  -- eliminato la chat resta al cliente, in sola lettura.
  client_id uuid references public.clients (id) on delete cascade,
  coach_id uuid references public.profiles (id) on delete set null,
  -- Chat diretta: i due id in ordine, così ogni coppia ha una sola chat (C-01).
  direct_key text unique,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  constraint conversations_coach_by_type check ((type = 'coach') = (client_id is not null)),
  constraint conversations_direct_by_type check ((type = 'direct') = (direct_key is not null)),
  constraint conversations_title_by_type check ((type in ('group', 'announcements')) = (title is not null)),
  constraint conversations_client_coach_key unique (client_id, coach_id)
);

comment on table public.conversations is
  'Conversazioni della chat. Le leggono solo i membri; si creano solo con le funzioni.';

create index conversations_coach_id_idx on public.conversations (coach_id);
create index conversations_created_by_idx on public.conversations (created_by);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  muted boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

comment on table public.conversation_members is
  'Membri delle conversazioni, con l''ultimo messaggio letto e il silenziamento.';

create index conversation_members_user_id_idx on public.conversation_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid default auth.uid() references public.profiles (id) on delete set null,
  body text not null default '' check (char_length(body) <= 2000),
  -- Allegato facoltativo nel bucket chat-attachments: <conversazione>/<mittente>/<file>.
  -- Tipo e dimensione li prende il database dallo storage, non da chi scrive.
  attachment_path text check (char_length(attachment_path) <= 300),
  attachment_name text check (char_length(attachment_name) between 1 and 200),
  attachment_type text check (
    attachment_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf')
  ),
  attachment_size integer check (attachment_size between 1 and 10485760),
  created_at timestamptz not null default now(),
  constraint messages_content_check check (
    char_length(btrim(body)) >= 1 or attachment_path is not null
  ),
  constraint messages_attachment_check check (
    num_nonnulls(attachment_path, attachment_name, attachment_type, attachment_size) in (0, 4)
  )
);

comment on table public.messages is
  'Messaggi della chat, fino a 2.000 caratteri, con un allegato facoltativo.';

create index messages_conversation_idx on public.messages (conversation_id, created_at desc, id desc);
create index messages_sender_id_idx on public.messages (sender_id);

-- ---------------------------------------------------------------------------
-- Chi è membro, e chi può scrivere
-- ---------------------------------------------------------------------------
create function private.is_member(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.is_active())
    and exists (
      select 1 from public.conversation_members m
      where m.conversation_id = p_conversation_id and m.user_id = (select auth.uid())
    );
$$;

revoke all on function private.is_member(uuid) from public;
grant execute on function private.is_member(uuid) to authenticated;

create function public.is_member(conversation_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.is_member(conversation_id);
$$;

revoke all on function public.is_member(uuid) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;

-- Cliente In pausa o Concluso (ST-03): scrive solo con i coach di riferimento.
create function private.is_stopped_client()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.clients c
    where c.user_id = (select auth.uid()) and c.phase in ('paused', 'completed')
  );
$$;

revoke all on function private.is_stopped_client() from public;
grant execute on function private.is_stopped_client() to authenticated;

-- Perché chi guarda non può scrivere, o null se può.
--   announcements: negli annunci scrive solo lo staff;
--   former_coach: il coach non è più di riferimento per nessun tema, la chat è nello storico;
--   stopped: cliente In pausa o Concluso, fuori dalle chat con i coach di riferimento;
--   no_peer: l'altra persona della chat diretta non c'è più.
create function private.chat_read_only_reason(p_conversation_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not private.is_member(c.id) then 'not_member'
    when c.type = 'announcements' and not (select private.is_staff()) then 'announcements'
    when c.type = 'coach' and not exists (
      select 1 from public.client_coaches cc
      where cc.client_id = c.client_id and cc.coach_id = c.coach_id
    ) then 'former_coach'
    when c.type = 'coach' then null
    when (select private.is_stopped_client()) then 'stopped'
    when c.type = 'direct' and (
      select count(*) from public.conversation_members m where m.conversation_id = c.id
    ) < 2 then 'no_peer'
    else null
  end
  from public.conversations c
  where c.id = p_conversation_id;
$$;

revoke all on function private.chat_read_only_reason(uuid) from public;
grant execute on function private.chat_read_only_reason(uuid) to authenticated;

create function private.can_write(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_member(p_conversation_id)
    and private.chat_read_only_reason(p_conversation_id) is null;
$$;

revoke all on function private.can_write(uuid) from public;
grant execute on function private.can_write(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: solo i membri (S-05). Le scritture di conversazioni e membri passano dalle funzioni;
-- i messaggi si inseriscono con sender_id = auth.uid() dove si può scrivere.
-- ---------------------------------------------------------------------------
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

create policy "conversations: solo i membri"
on public.conversations for select
to authenticated
using ((select private.is_member(id)));

create policy "conversation_members: solo i membri della conversazione"
on public.conversation_members for select
to authenticated
using ((select private.is_member(conversation_id)));

create policy "messages: lettura solo per i membri"
on public.messages for select
to authenticated
using ((select private.is_member(conversation_id)));

create policy "messages: invio dei membri che possono scrivere"
on public.messages for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and (select private.can_write(conversation_id))
);

revoke all on public.conversations from anon, authenticated;
revoke all on public.conversation_members from anon, authenticated;
revoke all on public.messages from anon, authenticated;
grant select on public.conversations to authenticated;
grant select on public.conversation_members to authenticated;
grant select on public.messages to authenticated;
grant insert (conversation_id, sender_id, body, attachment_path, attachment_name)
  on public.messages to authenticated;

-- Allegato: il file deve essere nella cartella della conversazione e di chi scrive, già
-- caricato. Tipo e dimensione vengono dallo storage.
create function private.prepare_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_metadata jsonb;
begin
  new.body := btrim(new.body);
  new.created_at := clock_timestamp();
  new.attachment_type := null;
  new.attachment_size := null;
  if new.attachment_path is not null then
    if split_part(new.attachment_path, '/', 1) <> new.conversation_id::text
      or split_part(new.attachment_path, '/', 2) <> new.sender_id::text then
      raise exception 'Allegato non valido.' using errcode = 'check_violation', hint = 'attachment';
    end if;
    select o.metadata into v_metadata
    from storage.objects o
    where o.bucket_id = 'chat-attachments' and o.name = new.attachment_path;
    if v_metadata is null then
      raise exception 'Allegato non trovato.' using errcode = 'check_violation', hint = 'attachment';
    end if;
    new.attachment_type := v_metadata ->> 'mimetype';
    new.attachment_size := (v_metadata ->> 'size')::integer;
  end if;
  return new;
end;
$$;

create trigger messages_prepare
before insert on public.messages
for each row execute function private.prepare_message();

-- Dopo l'invio: la conversazione sale in cima all'elenco, e chi scrive l'ha letta.
create function private.after_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  update public.conversation_members
  set last_read_at = greatest(last_read_at, new.created_at)
  where conversation_id = new.conversation_id and user_id = new.sender_id;
  return null;
end;
$$;

create trigger messages_after_insert
after insert on public.messages
for each row execute function private.after_message();

revoke all on function private.prepare_message(), private.after_message() from public;

-- ---------------------------------------------------------------------------
-- Chat "coach e cliente" (ST-05): una per ogni coach di riferimento, all'attivazione
-- dell'account o quando l'admin aggiunge il coach.
-- ---------------------------------------------------------------------------
create function private.ensure_coach_chat(p_client_id uuid, p_coach_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_id uuid;
begin
  select user_id into v_user_id from public.clients where id = p_client_id;
  if v_user_id is null or p_coach_id is null then
    return null;
  end if;
  insert into public.conversations (type, client_id, coach_id, created_by)
  values ('coach', p_client_id, p_coach_id, null)
  on conflict (client_id, coach_id) do nothing;
  select id into v_id
  from public.conversations
  where client_id = p_client_id and coach_id = p_coach_id;
  insert into public.conversation_members (conversation_id, user_id)
  values (v_id, v_user_id), (v_id, p_coach_id)
  on conflict do nothing;
  return v_id;
end;
$$;

revoke all on function private.ensure_coach_chat(uuid, uuid) from public;

create function private.client_coach_chat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.ensure_coach_chat(new.client_id, new.coach_id);
  return null;
end;
$$;

create trigger client_coaches_chat
after insert or update of coach_id on public.client_coaches
for each row execute function private.client_coach_chat();

create function private.client_activated_chat()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.ensure_coach_chat(new.id, cc.coach_id)
  from (select distinct coach_id from public.client_coaches where client_id = new.id) cc;
  return null;
end;
$$;

create trigger clients_activated_chat
after update of user_id on public.clients
for each row
when (new.user_id is not null and new.user_id is distinct from old.user_id)
execute function private.client_activated_chat();

revoke all on function private.client_coach_chat(), private.client_activated_chat() from public;

-- Le chat dei clienti già attivi.
select private.ensure_coach_chat(cc.client_id, cc.coach_id)
from (select distinct client_id, coach_id from public.client_coaches) cc
join public.clients c on c.id = cc.client_id and c.user_id is not null;

-- ---------------------------------------------------------------------------
-- Persone della chat: i clienti non leggono i profili degli altri, ma vedono i membri delle
-- proprie conversazioni e le persone a cui possono scrivere.
-- ---------------------------------------------------------------------------
create function private.chat_person(p_user_id uuid)
returns table (first_name text, last_name text, avatar_path text, is_staff boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.first_name, p.last_name, p.avatar_path, p.role in ('admin', 'coach')
  from public.profiles p
  where p.id = p_user_id
    and (select private.is_active())
    and (
      p.id = (select auth.uid())
      or exists (
        select 1
        from public.conversation_members mine
        join public.conversation_members other on other.conversation_id = mine.conversation_id
        where mine.user_id = (select auth.uid()) and other.user_id = p.id
      )
      or exists (
        select 1 from public.messages m
        join public.conversation_members mine
          on mine.conversation_id = m.conversation_id and mine.user_id = (select auth.uid())
        where m.sender_id = p.id
      )
    );
$$;

revoke all on function private.chat_person(uuid) from public;
grant execute on function private.chat_person(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Elenco delle chat (C-05): una riga per conversazione, con l'altra persona (chat coach e
-- dirette), i temi del coach, l'ultimo messaggio e i non letti. p_conversation_id per una sola.
-- ---------------------------------------------------------------------------
create function private.my_conversations(p_conversation_id uuid)
returns table (
  id uuid,
  type public.conversation_type,
  title text,
  coach_id uuid,
  peer_id uuid,
  peer_first_name text,
  peer_last_name text,
  peer_avatar_path text,
  peer_is_staff boolean,
  topic_ids uuid[],
  topic_names text[],
  member_count integer,
  read_only_reason text,
  muted boolean,
  last_message_at timestamptz,
  last_body text,
  last_has_attachment boolean,
  last_sender_id uuid,
  last_sender_first_name text,
  unread_count integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id, c.type, c.title, c.coach_id,
    peer.id, peer.first_name, peer.last_name, peer.avatar_path, peer.role in ('admin', 'coach'),
    coalesce(topics.ids, '{}'), coalesce(topics.names, '{}'),
    (select count(*)::integer from public.conversation_members x where x.conversation_id = c.id),
    private.chat_read_only_reason(c.id),
    me.muted,
    c.last_message_at,
    left(last.body, 160), last.attachment_path is not null, last.sender_id, sender.first_name,
    (
      select count(*)::integer from public.messages m
      where m.conversation_id = c.id
        and m.created_at > me.last_read_at
        and m.sender_id is distinct from me.user_id
    ),
    c.created_at
  from public.conversation_members me
  join public.conversations c on c.id = me.conversation_id
  left join lateral (
    select p.* from public.conversation_members o
    join public.profiles p on p.id = o.user_id
    where c.type in ('coach', 'direct') and o.conversation_id = c.id and o.user_id <> me.user_id
    limit 1
  ) peer on true
  left join lateral (
    select array_agg(t.id order by t.position, t.name) as ids,
      array_agg(t.name order by t.position, t.name) as names
    from public.client_coaches cc
    join public.topics t on t.id = cc.topic_id
    where c.type = 'coach' and cc.client_id = c.client_id and cc.coach_id = c.coach_id
  ) topics on true
  left join lateral (
    select m.body, m.attachment_path, m.sender_id
    from public.messages m
    where m.conversation_id = c.id
    order by m.created_at desc, m.id desc
    limit 1
  ) last on true
  left join public.profiles sender on sender.id = last.sender_id
  where me.user_id = (select auth.uid())
    and (select private.is_active())
    and (p_conversation_id is null or c.id = p_conversation_id)
  order by coalesce(c.last_message_at, c.created_at) desc, c.id;
$$;

revoke all on function private.my_conversations(uuid) from public;
grant execute on function private.my_conversations(uuid) to authenticated;

create function public.my_conversations(p_conversation_id uuid default null)
returns table (
  id uuid,
  type public.conversation_type,
  title text,
  coach_id uuid,
  peer_id uuid,
  peer_first_name text,
  peer_last_name text,
  peer_avatar_path text,
  peer_is_staff boolean,
  topic_ids uuid[],
  topic_names text[],
  member_count integer,
  read_only_reason text,
  muted boolean,
  last_message_at timestamptz,
  last_body text,
  last_has_attachment boolean,
  last_sender_id uuid,
  last_sender_first_name text,
  unread_count integer,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.my_conversations(p_conversation_id);
$$;

revoke all on function public.my_conversations(uuid) from public, anon;
grant execute on function public.my_conversations(uuid) to authenticated;

-- Totale dei messaggi da leggere, per il badge del menu (C-05).
create function public.chat_unread_count()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::integer
  from public.messages m
  join public.conversation_members me
    on me.conversation_id = m.conversation_id and me.user_id = (select auth.uid())
  where m.created_at > me.last_read_at
    and m.sender_id is distinct from me.user_id;
$$;

revoke all on function public.chat_unread_count() from public, anon;
grant execute on function public.chat_unread_count() to authenticated;

-- Messaggi di una conversazione, dal più recente, a blocchi; oppure uno solo (tempo reale).
create function public.chat_messages(
  p_conversation_id uuid,
  p_before_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 30,
  p_message_id uuid default null
)
returns table (
  id uuid,
  sender_id uuid,
  body text,
  attachment_path text,
  attachment_name text,
  attachment_type text,
  attachment_size integer,
  created_at timestamptz,
  sender_first_name text,
  sender_last_name text,
  sender_avatar_path text,
  sender_is_staff boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    m.id, m.sender_id, m.body, m.attachment_path, m.attachment_name, m.attachment_type,
    m.attachment_size, m.created_at,
    s.first_name, s.last_name, s.avatar_path, coalesce(s.is_staff, false)
  from public.messages m
  left join lateral private.chat_person(m.sender_id) s on true
  where m.conversation_id = p_conversation_id
    and (p_message_id is null or m.id = p_message_id)
    and (p_before_at is null or (m.created_at, m.id) < (p_before_at, p_before_id))
  order by m.created_at desc, m.id desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

revoke all on function public.chat_messages(uuid, timestamptz, uuid, integer, uuid) from public, anon;
grant execute on function public.chat_messages(uuid, timestamptz, uuid, integer, uuid) to authenticated;

-- Membri di una conversazione, per l'intestazione dei gruppi e la loro modifica.
create function public.chat_members(p_conversation_id uuid)
returns table (user_id uuid, first_name text, last_name text, avatar_path text, is_staff boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.user_id, p.first_name, p.last_name, p.avatar_path, p.is_staff
  from public.conversation_members m
  cross join lateral private.chat_person(m.user_id) p
  where m.conversation_id = p_conversation_id
  order by p.is_staff desc, p.first_name, p.last_name;
$$;

revoke all on function public.chat_members(uuid) from public, anon;
grant execute on function public.chat_members(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- "Nuova chat" (C-01): coach e partecipanti attivi, filtrati per nome, con la chat che c'è
-- già con ognuno. Le stesse persone si scelgono come membri dei gruppi.
-- ---------------------------------------------------------------------------
create function private.chat_candidates(p_query text, p_limit integer)
returns table (
  id uuid,
  first_name text,
  last_name text,
  avatar_path text,
  is_staff boolean,
  conversation_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.first_name, p.last_name, p.avatar_path, p.role in ('admin', 'coach'),
    coalesce(
      (
        select c.id from public.conversations c
        join public.clients cl on cl.id = c.client_id
        where c.type = 'coach'
          and private.is_member(c.id)
          and (
            cl.user_id = (select auth.uid()) and c.coach_id = p.id
            or cl.user_id = p.id and c.coach_id = (select auth.uid())
          )
          and exists (
            select 1 from public.client_coaches cc
            where cc.client_id = c.client_id and cc.coach_id = c.coach_id
          )
        limit 1
      ),
      (
        select c.id from public.conversations c
        where c.direct_key = least(p.id, (select auth.uid()))::text
          || ':' || greatest(p.id, (select auth.uid()))::text
      )
    )
  from public.profiles p
  where (select private.is_active())
    and p.id <> (select auth.uid())
    and private.is_mentionable(p.id)
    and (
      coalesce(btrim(p_query), '') = ''
      or (p.first_name || ' ' || p.last_name) ilike
        '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    )
  order by p.role in ('admin', 'coach') desc, p.first_name, p.last_name, p.id
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

revoke all on function private.chat_candidates(text, integer) from public;
grant execute on function private.chat_candidates(text, integer) to authenticated;

create function public.chat_candidates(p_query text default '', p_limit integer default 50)
returns table (
  id uuid,
  first_name text,
  last_name text,
  avatar_path text,
  is_staff boolean,
  conversation_id uuid
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.chat_candidates(p_query, p_limit);
$$;

revoke all on function public.chat_candidates(text, integer) from public, anon;
grant execute on function public.chat_candidates(text, integer) to authenticated;

-- Apre la chat con una persona (S-05): con il proprio coach di riferimento è la chat coach;
-- con gli altri la chat diretta, che si riusa se c'è già.
create function private.start_direct_chat(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_key text;
  v_id uuid;
begin
  if not (select private.is_active()) or (select private.is_stopped_client()) then
    raise exception 'Non puoi aprire nuove chat.' using errcode = 'insufficient_privilege';
  end if;
  if p_user_id is null or p_user_id = v_me or not private.is_mentionable(p_user_id) then
    raise exception 'Persona non trovata.' using errcode = 'no_data_found';
  end if;

  select c.id into v_id
  from public.conversations c
  join public.clients cl on cl.id = c.client_id
  join public.client_coaches cc on cc.client_id = c.client_id and cc.coach_id = c.coach_id
  where c.type = 'coach'
    and (
      cl.user_id = v_me and c.coach_id = p_user_id
      or cl.user_id = p_user_id and c.coach_id = v_me
    )
  limit 1;
  if v_id is not null then
    return v_id;
  end if;

  v_key := least(p_user_id, v_me)::text || ':' || greatest(p_user_id, v_me)::text;
  insert into public.conversations (type, direct_key)
  values ('direct', v_key)
  on conflict (direct_key) do nothing;
  select id into v_id from public.conversations where direct_key = v_key;
  insert into public.conversation_members (conversation_id, user_id)
  values (v_id, v_me), (v_id, p_user_id)
  on conflict do nothing;
  return v_id;
end;
$$;

revoke all on function private.start_direct_chat(uuid) from public;
grant execute on function private.start_direct_chat(uuid) to authenticated;

create function public.start_direct_chat(user_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.start_direct_chat(user_id);
$$;

revoke all on function public.start_direct_chat(uuid) from public, anon;
grant execute on function public.start_direct_chat(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Gruppi e annunci: li crea e li modifica lo staff. Chi li modifica ne resta membro.
-- ---------------------------------------------------------------------------
create function private.replace_chat_members(p_conversation_id uuid, p_user_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  select coalesce(array_agg(distinct x), '{}')
  into v_ids
  from unnest(coalesce(p_user_ids, '{}')) as x
  where x <> (select auth.uid());

  if cardinality(v_ids) > 500 then
    raise exception 'Troppi membri.' using errcode = 'check_violation', hint = 'members';
  end if;
  -- Si aggiungono solo persone che si possono contattare; chi era già membro può restare.
  select coalesce(array_agg(x), '{}')
  into v_ids
  from unnest(v_ids) as x
  where private.is_mentionable(x)
    or exists (
      select 1 from public.conversation_members m
      where m.conversation_id = p_conversation_id and m.user_id = x
    );

  delete from public.conversation_members
  where conversation_id = p_conversation_id
    and user_id <> (select auth.uid())
    and user_id <> all (v_ids);

  insert into public.conversation_members (conversation_id, user_id)
  select p_conversation_id, x from unnest(v_ids || (select auth.uid())) as x
  on conflict do nothing;
end;
$$;

revoke all on function private.replace_chat_members(uuid, uuid[]) from public;

create function private.create_group_chat(
  p_type public.conversation_type, p_title text, p_member_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not (select private.is_staff()) then
    raise exception 'Solo lo staff crea gruppi e annunci.' using errcode = 'insufficient_privilege';
  end if;
  if p_type not in ('group', 'announcements') then
    raise exception 'Tipo di chat non valido.' using errcode = 'check_violation';
  end if;
  insert into public.conversations (type, title)
  values (p_type, btrim(p_title))
  returning id into v_id;
  perform private.replace_chat_members(v_id, p_member_ids);
  return v_id;
end;
$$;

create function private.update_group_chat(
  p_conversation_id uuid, p_title text, p_member_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_staff()) or not private.is_member(p_conversation_id) then
    raise exception 'Solo lo staff modifica gruppi e annunci.' using errcode = 'insufficient_privilege';
  end if;
  update public.conversations
  set title = btrim(p_title)
  where id = p_conversation_id and type in ('group', 'announcements');
  if not found then
    raise exception 'Gruppo non trovato.' using errcode = 'no_data_found';
  end if;
  perform private.replace_chat_members(p_conversation_id, p_member_ids);
end;
$$;

revoke all on function private.create_group_chat(public.conversation_type, text, uuid[]) from public;
revoke all on function private.update_group_chat(uuid, text, uuid[]) from public;
grant execute on function private.create_group_chat(public.conversation_type, text, uuid[]) to authenticated;
grant execute on function private.update_group_chat(uuid, text, uuid[]) to authenticated;

create function public.create_group_chat(
  p_type public.conversation_type, p_title text, p_member_ids uuid[] default '{}'
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.create_group_chat(p_type, p_title, p_member_ids);
$$;

create function public.update_group_chat(
  p_conversation_id uuid, p_title text, p_member_ids uuid[] default '{}'
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.update_group_chat(p_conversation_id, p_title, p_member_ids);
$$;

revoke all on function public.create_group_chat(public.conversation_type, text, uuid[]) from public, anon;
revoke all on function public.update_group_chat(uuid, text, uuid[]) from public, anon;
grant execute on function public.create_group_chat(public.conversation_type, text, uuid[]) to authenticated;
grant execute on function public.update_group_chat(uuid, text, uuid[]) to authenticated;

-- Letta fino ad adesso.
create function private.mark_conversation_read(p_conversation_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.conversation_members
  set last_read_at = clock_timestamp()
  where conversation_id = p_conversation_id
    and user_id = (select auth.uid())
    and (select private.is_active());
$$;

revoke all on function private.mark_conversation_read(uuid) from public;
grant execute on function private.mark_conversation_read(uuid) to authenticated;

create function public.mark_conversation_read(p_conversation_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.mark_conversation_read(p_conversation_id);
$$;

revoke all on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Allegati (C-03): bucket privato, immagini e PDF fino a 10 MB, aperti con link firmati.
-- Percorso: <conversazione>/<mittente>/<file>. Si legge da membri, si carica dove si scrive.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-attachments', 'chat-attachments', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
);

-- La prima cartella del percorso come id della conversazione, o null se non lo è.
create function private.chat_folder(p_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return split_part(p_name, '/', 1)::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

revoke all on function private.chat_folder(text) from public;
grant execute on function private.chat_folder(text) to authenticated;

create policy "chat-attachments: lettura per i membri"
on storage.objects for select
to authenticated
using (
  bucket_id = 'chat-attachments'
  and (select private.is_member(private.chat_folder(name)))
);

create policy "chat-attachments: caricamento dove si scrive"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'chat-attachments'
  and split_part(name, '/', 2) = (select auth.uid())::text
  and (select private.can_write(private.chat_folder(name)))
);

-- ---------------------------------------------------------------------------
-- Tempo reale: i nuovi messaggi, a chi li può leggere.
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.messages;
