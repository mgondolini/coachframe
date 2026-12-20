-- Chat, seconda parte (C-04, C-05, C-06, NT-01, NT-03, H-01): canali privati di Realtime per
-- online, "sta scrivendo" e "Letto" (Presence e Broadcast, senza scritture), silenziamento,
-- segnalazioni allo staff, notifiche dei messaggi, ricerca e ultimo messaggio dei coach.

-- ---------------------------------------------------------------------------
-- Canali privati di Realtime (Authorization): "chat:<conversazione>" solo per i membri,
-- "online" per gli account attivi. Le altre chat restano inaccessibili anche dall'API.
-- ---------------------------------------------------------------------------
create function private.realtime_topic_allowed(p_topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_topic = 'online' then (select private.is_active())
    when p_topic like 'chat:%' then private.is_member(private.chat_folder(substr(p_topic, 6)))
    else false
  end;
$$;

revoke all on function private.realtime_topic_allowed(text) from public;
grant execute on function private.realtime_topic_allowed(text) to authenticated;

create policy "realtime: canali della chat, ricezione"
on realtime.messages for select
to authenticated
using (
  extension in ('broadcast', 'presence')
  and (select private.realtime_topic_allowed((select realtime.topic())))
);

create policy "realtime: canali della chat, invio"
on realtime.messages for insert
to authenticated
with check (
  extension in ('broadcast', 'presence')
  and (select private.realtime_topic_allowed((select realtime.topic())))
);

-- ---------------------------------------------------------------------------
-- Notifiche dei messaggi e delle segnalazioni (NT-01, NT-03): solo tipo e link.
-- ---------------------------------------------------------------------------
alter type public.notification_type add value 'chat_message';
alter type public.notification_type add value 'chat_report';

-- Una notifica non letta per chat basta: una conversazione vivace non riempie la campanella.
create function private.notify_once(p_user_id uuid, p_type public.notification_type, p_link text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.notifications
    where user_id = p_user_id and type = p_type and link = p_link and read_at is null
  ) then
    return;
  end if;
  perform private.notify(p_user_id, p_type, p_link);
end;
$$;

revoke all on function private.notify_once(uuid, public.notification_type, text) from public;

-- Nuovo messaggio: i membri, tranne chi scrive e chi ha silenziato la chat.
create function private.notify_chat_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify_once(m.user_id, 'chat_message', 'chat/' || new.conversation_id::text)
  from public.conversation_members m
  where m.conversation_id = new.conversation_id
    and m.user_id is distinct from new.sender_id
    and not m.muted;
  return null;
end;
$$;

revoke all on function private.notify_chat_message() from public;

create trigger messages_notify
after insert on public.messages
for each row execute function private.notify_chat_message();

-- Aprendo una chat si leggono anche le sue notifiche.
create or replace function private.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_member(p_conversation_id) then
    return;
  end if;
  update public.conversation_members
  set last_read_at = clock_timestamp()
  where conversation_id = p_conversation_id and user_id = (select auth.uid());
  update public.notifications
  set read_at = now()
  where user_id = (select auth.uid())
    and type = 'chat_message'
    and link = 'chat/' || p_conversation_id::text
    and read_at is null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Silenziare una chat (C-06): niente notifiche e niente conteggio nel badge del menu.
-- ---------------------------------------------------------------------------
create function private.set_conversation_muted(p_conversation_id uuid, p_muted boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_member(p_conversation_id) then
    raise exception 'Chat non trovata.' using errcode = 'no_data_found';
  end if;
  update public.conversation_members
  set muted = p_muted
  where conversation_id = p_conversation_id and user_id = (select auth.uid());
end;
$$;

revoke all on function private.set_conversation_muted(uuid, boolean) from public;
grant execute on function private.set_conversation_muted(uuid, boolean) to authenticated;

create function public.set_conversation_muted(p_conversation_id uuid, p_muted boolean)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.set_conversation_muted(p_conversation_id, p_muted);
$$;

revoke all on function public.set_conversation_muted(uuid, boolean) from public, anon;
grant execute on function public.set_conversation_muted(uuid, boolean) to authenticated;

create or replace function public.chat_unread_count()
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
    and m.sender_id is distinct from me.user_id
    and not me.muted;
$$;

-- ---------------------------------------------------------------------------
-- Elenco delle chat: in più quando l'altra persona ha letto, per la spunta "Letto" (C-04).
-- ---------------------------------------------------------------------------
drop function public.my_conversations(uuid);
drop function private.my_conversations(uuid);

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
  peer_last_read_at timestamptz,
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
    peer.last_read_at,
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
    select p.id, p.first_name, p.last_name, p.avatar_path, p.role, o.last_read_at
    from public.conversation_members o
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
  peer_last_read_at timestamptz,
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

-- ---------------------------------------------------------------------------
-- Ricerca nelle chat (C-05): l'ultimo messaggio che contiene il testo, per ogni propria chat.
-- ---------------------------------------------------------------------------
create function public.search_chat_messages(p_query text, p_limit integer default 20)
returns table (conversation_id uuid, message_id uuid, body text, created_at timestamptz)
language sql
stable
security invoker
set search_path = ''
as $$
  select x.conversation_id, x.id, x.body, x.created_at
  from (
    select distinct on (m.conversation_id) m.conversation_id, m.id, m.body, m.created_at
    from public.messages m
    where char_length(btrim(coalesce(p_query, ''))) >= 2
      and m.body ilike
        '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    order by m.conversation_id, m.created_at desc, m.id desc
  ) x
  order by x.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 50);
$$;

revoke all on function public.search_chat_messages(text, integer) from public, anon;
grant execute on function public.search_chat_messages(text, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Home del cliente (H-01): l'ultimo messaggio scritto da un coach di riferimento.
-- ---------------------------------------------------------------------------
create function public.latest_coach_message()
returns table (conversation_id uuid, message_id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.conversation_id, m.id
  from public.messages m
  join public.conversations c on c.id = m.conversation_id and c.type = 'coach'
  join public.clients cl on cl.id = c.client_id and cl.user_id = (select auth.uid())
  where m.sender_id = c.coach_id
    and exists (
      select 1 from public.client_coaches cc
      where cc.client_id = c.client_id and cc.coach_id = c.coach_id
    )
  order by m.created_at desc, m.id desc
  limit 1;
$$;

revoke all on function public.latest_coach_message() from public, anon;
grant execute on function public.latest_coach_message() to authenticated;

-- ---------------------------------------------------------------------------
-- Segnalazioni allo staff (C-06). Lo staff vede chi segnala, i membri e il motivo, ma non i
-- messaggi di una chat diretta (C-02): per capire, scrive a chi ha segnalato.
-- ---------------------------------------------------------------------------
create table public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  reporter_id uuid default auth.uid() references public.profiles (id) on delete set null,
  reason text not null default '' check (char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null
);

comment on table public.chat_reports is
  'Segnalazioni di una chat allo staff. Si scrivono solo con le funzioni.';

-- Una segnalazione aperta per persona e chat: una nuova aggiorna il motivo.
create unique index chat_reports_open_idx on public.chat_reports (conversation_id, reporter_id)
  where resolved_at is null;
create index chat_reports_reporter_id_idx on public.chat_reports (reporter_id);
create index chat_reports_resolved_by_idx on public.chat_reports (resolved_by);
create index chat_reports_created_idx on public.chat_reports (created_at desc);

alter table public.chat_reports enable row level security;

create policy "chat_reports: le proprie, o tutte per lo staff"
on public.chat_reports for select
to authenticated
using (
  (select private.is_staff())
  or ((select private.is_active()) and reporter_id = (select auth.uid()))
);

revoke all on public.chat_reports from anon, authenticated;
grant select on public.chat_reports to authenticated;

create function private.report_conversation(p_conversation_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_member(p_conversation_id) then
    raise exception 'Chat non trovata.' using errcode = 'no_data_found';
  end if;
  insert into public.chat_reports (conversation_id, reporter_id, reason)
  values (p_conversation_id, (select auth.uid()), btrim(coalesce(p_reason, '')))
  on conflict (conversation_id, reporter_id) where resolved_at is null
  do update set reason = excluded.reason, created_at = now();

  perform private.notify_once(p.id, 'chat_report', 'chat/segnalazioni')
  from public.profiles p
  where p.role in ('admin', 'coach') and p.status = 'active';
end;
$$;

revoke all on function private.report_conversation(uuid, text) from public;
grant execute on function private.report_conversation(uuid, text) to authenticated;

create function public.report_conversation(p_conversation_id uuid, p_reason text default '')
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.report_conversation(p_conversation_id, p_reason);
$$;

revoke all on function public.report_conversation(uuid, text) from public, anon;
grant execute on function public.report_conversation(uuid, text) to authenticated;

create function private.resolve_chat_report(p_report_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Solo lo staff gestisce le segnalazioni.' using errcode = 'insufficient_privilege';
  end if;
  update public.chat_reports
  set resolved_at = now(), resolved_by = (select auth.uid())
  where id = p_report_id and resolved_at is null;
end;
$$;

revoke all on function private.resolve_chat_report(uuid) from public;
grant execute on function private.resolve_chat_report(uuid) to authenticated;

create function public.resolve_chat_report(p_report_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.resolve_chat_report(p_report_id);
$$;

revoke all on function public.resolve_chat_report(uuid) from public, anon;
grant execute on function public.resolve_chat_report(uuid) to authenticated;

-- Elenco per lo staff: chi segnala, tipo e titolo della chat, membri. Mai i messaggi.
create function private.chat_report_list()
returns table (
  id uuid,
  conversation_id uuid,
  conversation_type public.conversation_type,
  conversation_title text,
  reason text,
  created_at timestamptz,
  resolved_at timestamptz,
  reporter_id uuid,
  reporter_first_name text,
  reporter_last_name text,
  members jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id, r.conversation_id, c.type, c.title, r.reason, r.created_at, r.resolved_at,
    r.reporter_id, rp.first_name, rp.last_name,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object('id', p.id, 'name', btrim(p.first_name || ' ' || p.last_name))
          order by p.first_name, p.last_name
        )
        from public.conversation_members m
        join public.profiles p on p.id = m.user_id
        where m.conversation_id = r.conversation_id
      ),
      '[]'::jsonb
    )
  from public.chat_reports r
  join public.conversations c on c.id = r.conversation_id
  left join public.profiles rp on rp.id = r.reporter_id
  where (select private.is_staff())
  order by r.resolved_at is not null, r.created_at desc
  limit 200;
$$;

revoke all on function private.chat_report_list() from public;
grant execute on function private.chat_report_list() to authenticated;

create function public.chat_report_list()
returns table (
  id uuid,
  conversation_id uuid,
  conversation_type public.conversation_type,
  conversation_title text,
  reason text,
  created_at timestamptz,
  resolved_at timestamptz,
  reporter_id uuid,
  reporter_first_name text,
  reporter_last_name text,
  members jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.chat_report_list();
$$;

revoke all on function public.chat_report_list() from public, anon;
grant execute on function public.chat_report_list() to authenticated;
