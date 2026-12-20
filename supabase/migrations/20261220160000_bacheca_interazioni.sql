-- Bacheca, interazioni (B-04, B-05, B-06, B-07, NT-01, NT-03, S-04): commenti con una
-- risposta di un livello, "Mi piace" su post e commenti, menzioni e notifiche.
-- Come per i post, le scritture passano solo dalle funzioni qui sotto. Le notifiche le crea
-- il database con dei trigger, tutte da un'unica funzione (private.notify).

-- ---------------------------------------------------------------------------
-- Commenti (B-04): un commento al post, o una risposta a un commento. Le risposte non hanno
-- risposte: chi risponde a una risposta finisce sotto lo stesso commento.
-- ---------------------------------------------------------------------------
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) <= 2000 and char_length(btrim(body)) >= 1),
  edited_at timestamptz,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (parent_id is distinct from id)
);

comment on table public.comments is
  'Commenti ai post della bacheca, con una risposta di un livello. Si scrivono solo con le funzioni.';

create index comments_post_idx on public.comments (post_id, created_at, id) where deleted_at is null;
create index comments_parent_id_idx on public.comments (parent_id);
create index comments_author_id_idx on public.comments (author_id);
create index comments_deleted_by_idx on public.comments (deleted_by);

alter table public.comments enable row level security;

-- Come i post: fino alla data consentita, e solo se il post si legge.
create policy "comments: lettura fino alla data consentita"
on public.comments for select
to authenticated
using (
  deleted_at is null
  and created_at <= (select private.post_read_cutoff())
  and exists (select 1 from public.posts p where p.id = post_id)
);

revoke all on public.comments from anon, authenticated;
grant select on public.comments to authenticated;

-- ---------------------------------------------------------------------------
-- "Mi piace" (B-04): uno per persona su un post o su un commento.
-- ---------------------------------------------------------------------------
create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  post_id uuid references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, comment_id) = 1)
);

comment on table public.reactions is '"Mi piace" su post e commenti della bacheca.';

create unique index reactions_post_user_idx on public.reactions (post_id, user_id) where post_id is not null;
create unique index reactions_comment_user_idx on public.reactions (comment_id, user_id)
  where comment_id is not null;
create index reactions_user_id_idx on public.reactions (user_id);

alter table public.reactions enable row level security;

create policy "reactions: lettura sui contenuti visibili"
on public.reactions for select
to authenticated
using (
  exists (select 1 from public.posts p where p.id = post_id)
  or exists (select 1 from public.comments c where c.id = comment_id)
);

revoke all on public.reactions from anon, authenticated;
grant select on public.reactions to authenticated;

-- ---------------------------------------------------------------------------
-- Menzioni (B-05): chi è menzionato in un post o in un commento (comment_id), e da chi.
-- ---------------------------------------------------------------------------
create table public.mentions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.mentions is 'Persone menzionate nei post e nei commenti della bacheca.';

create unique index mentions_post_user_idx on public.mentions (post_id, user_id) where comment_id is null;
create unique index mentions_comment_user_idx on public.mentions (comment_id, user_id)
  where comment_id is not null;
create index mentions_user_idx on public.mentions (user_id, created_at desc);
create index mentions_author_id_idx on public.mentions (author_id);

alter table public.mentions enable row level security;

create policy "mentions: lettura sui contenuti visibili"
on public.mentions for select
to authenticated
using (
  exists (select 1 from public.posts p where p.id = post_id)
  and (comment_id is null or exists (select 1 from public.comments c where c.id = comment_id))
);

revoke all on public.mentions from anon, authenticated;
grant select on public.mentions to authenticated;

-- ---------------------------------------------------------------------------
-- Notifiche (NT-01, NT-03): solo tipo di evento e link, mai il testo. Il link è relativo
-- all'area (bacheca/post/<id>): l'app lo completa con /app o /admin.
-- ---------------------------------------------------------------------------
create type public.notification_type as enum ('mention', 'post_comment');

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.notification_type not null,
  link text not null check (char_length(link) <= 200),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.notifications is
  'Notifiche per utente: tipo di evento e link. Le crea solo private.notify().';

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;

create policy "notifications: solo le proprie"
on public.notifications for select
to authenticated
using (user_id = (select auth.uid()));

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;

-- Unico punto in cui nascono le notifiche (NT-01): altri canali (push) partono da qui.
create function private.notify(p_user_id uuid, p_type public.notification_type, p_link text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user_id is null or p_user_id = (select auth.uid()) then
    return;
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id and status = 'active') then
    return;
  end if;
  insert into public.notifications (user_id, type, link) values (p_user_id, p_type, p_link);
end;
$$;

revoke all on function private.notify(uuid, public.notification_type, text) from public;

create function private.board_link(p_post_id uuid, p_comment_id uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'bacheca/post/' || p_post_id::text
    || coalesce('?commento=' || p_comment_id::text, '');
$$;

revoke all on function private.board_link(uuid, uuid) from public;

-- Menzione: notifica la persona menzionata.
create function private.notify_mention()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(new.user_id, 'mention', private.board_link(new.post_id, new.comment_id));
  return null;
end;
$$;

create trigger mentions_notify
after insert on public.mentions
for each row execute function private.notify_mention();

-- Commento: notifica l'autore del post (non se commenta il proprio post).
create function private.notify_post_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(
    (select author_id from public.posts where id = new.post_id),
    'post_comment',
    private.board_link(new.post_id, new.id)
  );
  return null;
end;
$$;

create trigger comments_notify
after insert on public.comments
for each row execute function private.notify_post_comment();

revoke all on function private.notify_mention(), private.notify_post_comment() from public;

-- Segna come lette: le indicate, o tutte con null.
create function private.mark_notifications_read(p_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications
  set read_at = now()
  where user_id = (select auth.uid())
    and read_at is null
    and (p_ids is null or id = any (p_ids));
$$;

revoke all on function private.mark_notifications_read(uuid[]) from public;
grant execute on function private.mark_notifications_read(uuid[]) to authenticated;

create function public.mark_notifications_read(p_ids uuid[] default null)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.mark_notifications_read(p_ids);
$$;

revoke all on function public.mark_notifications_read(uuid[]) from public, anon;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Chi si può menzionare (B-05): gli account attivi che scrivono in bacheca, cioè lo staff e
-- i clienti In percorso. Gli altri non leggerebbero il post.
-- ---------------------------------------------------------------------------
create function private.is_mentionable(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user_id
      and p.status = 'active'
      and (
        p.role in ('admin', 'coach')
        or exists (
          select 1 from public.clients c
          where c.user_id = p.id and c.phase = 'in_progress' and c.account_status = 'active'
        )
      )
  );
$$;

revoke all on function private.is_mentionable(uuid) from public;
grant execute on function private.is_mentionable(uuid) to authenticated;

-- Elenco che si apre scrivendo @: filtrato per nome, senza chi scrive.
create function private.mention_candidates(p_query text, p_limit integer)
returns table (id uuid, first_name text, last_name text, avatar_path text, is_staff boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.first_name, p.last_name, p.avatar_path, p.role in ('admin', 'coach')
  from public.profiles p
  where (select private.is_active())
    and p.id <> (select auth.uid())
    and private.is_mentionable(p.id)
    and (
      coalesce(btrim(p_query), '') = ''
      or (p.first_name || ' ' || p.last_name) ilike
        '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      or p.last_name ilike
        replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    )
  order by p.first_name, p.last_name, p.id
  limit least(greatest(coalesce(p_limit, 8), 1), 20);
$$;

revoke all on function private.mention_candidates(text, integer) from public;
grant execute on function private.mention_candidates(text, integer) to authenticated;

create function public.mention_candidates(p_query text default '', p_limit integer default 8)
returns table (id uuid, first_name text, last_name text, avatar_path text, is_staff boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.mention_candidates(p_query, p_limit);
$$;

revoke all on function public.mention_candidates(text, integer) from public, anon;
grant execute on function public.mention_candidates(text, integer) to authenticated;

-- Menzioni di un testo: al massimo 10. Chi scrive non si menziona da solo. Le persone che non
-- si possono menzionare (account disattivato, percorso in pausa) si scartano, a meno che il
-- testo non le menzionasse già: così si modifica un post vecchio senza errori. Si aggiungono
-- solo le nuove: la notifica arriva una volta sola.
create function private.replace_mentions(p_post_id uuid, p_comment_id uuid, p_user_ids uuid[])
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

  if cardinality(v_ids) > 10 then
    raise exception 'Al massimo 10 menzioni.' using errcode = 'check_violation', hint = 'mentions';
  end if;
  select coalesce(array_agg(x), '{}')
  into v_ids
  from unnest(v_ids) as x
  where private.is_mentionable(x)
    or exists (
      select 1 from public.mentions m
      where m.post_id = p_post_id and m.comment_id is not distinct from p_comment_id and m.user_id = x
    );

  delete from public.mentions
  where post_id = p_post_id
    and comment_id is not distinct from p_comment_id
    and user_id <> all (v_ids);

  insert into public.mentions (post_id, comment_id, user_id, author_id)
  select p_post_id, p_comment_id, x, (select auth.uid())
  from unnest(v_ids) as x
  where not exists (
    select 1 from public.mentions m
    where m.post_id = p_post_id and m.comment_id is not distinct from p_comment_id and m.user_id = x
  );
end;
$$;

revoke all on function private.replace_mentions(uuid, uuid, uuid[]) from public;

-- ---------------------------------------------------------------------------
-- Autori: i clienti non leggono i profili degli altri, ma vedono chi ha scritto un post o un
-- commento, e chi è menzionato.
-- ---------------------------------------------------------------------------
create or replace function private.post_author(p_author_id uuid)
returns table (first_name text, last_name text, avatar_path text, is_staff boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.first_name, p.last_name, p.avatar_path, p.role in ('admin', 'coach')
  from public.profiles p
  where p.id = p_author_id
    and (select private.is_active())
    and (
      exists (select 1 from public.posts x where x.author_id = p.id and x.deleted_at is null)
      or exists (select 1 from public.comments x where x.author_id = p.id and x.deleted_at is null)
      or exists (
        select 1 from public.mentions x
        join public.posts y on y.id = x.post_id and y.deleted_at is null
        where x.user_id = p.id
      )
    );
$$;

-- Persone menzionate in un post (p_comment_id null) o in un commento, con il nome.
create function private.mentioned_people(p_post_id uuid, p_comment_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object('id', p.id, 'name', btrim(p.first_name || ' ' || p.last_name))
      order by p.first_name, p.last_name
    ),
    '[]'::jsonb
  )
  from public.mentions m
  join public.profiles p on p.id = m.user_id
  where (select private.is_active())
    and m.post_id = p_post_id
    and m.comment_id is not distinct from p_comment_id;
$$;

revoke all on function private.mentioned_people(uuid, uuid) from public;
grant execute on function private.mentioned_people(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Elenco della bacheca: in più contatori, "Mi piace" di chi guarda, persone menzionate e la
-- lettura di un solo post (p_post_id), per la pagina del post e il tempo reale.
-- ---------------------------------------------------------------------------
drop function public.feed_posts(uuid, boolean, timestamptz, uuid, integer);

create function public.feed_posts(
  p_topic_id uuid default null,
  p_pinned boolean default false,
  p_before_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 10,
  p_post_id uuid default null
)
returns table (
  id uuid,
  author_id uuid,
  body text,
  created_at timestamptz,
  edited_at timestamptz,
  pinned_at timestamptz,
  author_first_name text,
  author_last_name text,
  author_avatar_path text,
  author_is_staff boolean,
  topic_ids uuid[],
  like_count integer,
  liked boolean,
  comment_count integer,
  mentioned jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.id, p.author_id, p.body, p.created_at, p.edited_at, p.pinned_at,
    a.first_name, a.last_name, a.avatar_path, coalesce(a.is_staff, false),
    array(
      select pt.topic_id from public.post_topics pt
      join public.topics t on t.id = pt.topic_id
      where pt.post_id = p.id
      order by t.position, t.name
    ),
    (select count(*)::integer from public.reactions r where r.post_id = p.id),
    exists (select 1 from public.reactions r where r.post_id = p.id and r.user_id = (select auth.uid())),
    (select count(*)::integer from public.comments c where c.post_id = p.id),
    private.mentioned_people(p.id, null)
  from public.posts p
  left join lateral private.post_author(p.author_id) a on true
  where (
      p_post_id is not null and p.id = p_post_id
      or p_post_id is null
        and (p.pinned_at is not null) = p_pinned
        and (
          p_topic_id is null
          or exists (select 1 from public.post_topics pt where pt.post_id = p.id and pt.topic_id = p_topic_id)
        )
        and (p_before_at is null or (p.created_at, p.id) < (p_before_at, p_before_id))
    )
  order by
    case when p_pinned then p.pinned_at end desc,
    p.created_at desc,
    p.id desc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

revoke all on function public.feed_posts(uuid, boolean, timestamptz, uuid, integer, uuid) from public, anon;
grant execute on function public.feed_posts(uuid, boolean, timestamptz, uuid, integer, uuid) to authenticated;

-- Commenti dei post indicati: gli ultimi p_top_limit commenti di ogni post (tutti con null)
-- con tutte le loro risposte; oppure un solo commento (p_comment_id), per il tempo reale.
create function public.board_comments(
  p_post_ids uuid[] default null,
  p_top_limit integer default null,
  p_comment_id uuid default null
)
returns table (
  id uuid,
  post_id uuid,
  parent_id uuid,
  author_id uuid,
  body text,
  created_at timestamptz,
  edited_at timestamptz,
  author_first_name text,
  author_last_name text,
  author_avatar_path text,
  author_is_staff boolean,
  like_count integer,
  liked boolean,
  mentioned jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  with tops as (
    select c.id
    from (
      select c.id, row_number() over (partition by c.post_id order by c.created_at desc, c.id desc) as n
      from public.comments c
      where c.parent_id is null and c.post_id = any (p_post_ids)
    ) c
    where p_top_limit is null or c.n <= p_top_limit
  )
  select
    c.id, c.post_id, c.parent_id, c.author_id, c.body, c.created_at, c.edited_at,
    a.first_name, a.last_name, a.avatar_path, coalesce(a.is_staff, false),
    (select count(*)::integer from public.reactions r where r.comment_id = c.id),
    exists (select 1 from public.reactions r where r.comment_id = c.id and r.user_id = (select auth.uid())),
    private.mentioned_people(c.post_id, c.id)
  from public.comments c
  left join lateral private.post_author(c.author_id) a on true
  where case
    when p_comment_id is not null then c.id = p_comment_id
    else c.id in (select id from tops) or c.parent_id in (select id from tops)
  end
  order by c.created_at, c.id;
$$;

revoke all on function public.board_comments(uuid[], integer, uuid) from public, anon;
grant execute on function public.board_comments(uuid[], integer, uuid) to authenticated;

-- "Ti hanno menzionato" (B-05): le ultime menzioni di chi guarda, nei contenuti che legge.
create function public.my_mentions(p_limit integer default 5)
returns table (
  id uuid,
  post_id uuid,
  comment_id uuid,
  created_at timestamptz,
  author_first_name text,
  author_last_name text,
  author_avatar_path text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select m.id, m.post_id, m.comment_id, m.created_at, a.first_name, a.last_name, a.avatar_path
  from public.mentions m
  left join lateral private.post_author(m.author_id) a on true
  where m.user_id = (select auth.uid())
  order by m.created_at desc, m.id desc
  limit least(greatest(coalesce(p_limit, 5), 1), 20);
$$;

revoke all on function public.my_mentions(integer) from public, anon;
grant execute on function public.my_mentions(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Scritture dei post: ora con le menzioni.
-- ---------------------------------------------------------------------------
drop function public.create_post(text, uuid[]);
drop function public.update_post(uuid, text, uuid[]);
drop function private.create_post(text, uuid[]);
drop function private.update_post(uuid, text, uuid[]);

create function private.create_post(p_body text, p_topic_ids uuid[], p_mention_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.can_post() then
    raise exception 'Non puoi scrivere in bacheca.' using errcode = 'insufficient_privilege';
  end if;
  perform private.check_post_topics(null, p_topic_ids);
  insert into public.posts (author_id, body)
  values ((select auth.uid()), btrim(p_body))
  returning id into v_id;
  perform private.replace_post_topics(v_id, p_topic_ids);
  perform private.replace_mentions(v_id, null, p_mention_ids);
  return v_id;
end;
$$;

create function private.update_post(
  p_post_id uuid, p_body text, p_topic_ids uuid[], p_mention_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.own_post(p_post_id);
  update public.posts
  set body = btrim(p_body), edited_at = now()
  where id = p_post_id and body is distinct from btrim(p_body);
  perform private.replace_post_topics(p_post_id, p_topic_ids);
  perform private.replace_mentions(p_post_id, null, p_mention_ids);
end;
$$;

-- ---------------------------------------------------------------------------
-- Scritture dei commenti (B-04, B-06, B-07).
-- ---------------------------------------------------------------------------
create function private.own_comment(p_comment_id uuid)
returns public.comments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_comment public.comments;
begin
  if not private.can_post() then
    raise exception 'Non puoi scrivere in bacheca.' using errcode = 'insufficient_privilege';
  end if;
  select c.* into v_comment
  from public.comments c
  join public.posts p on p.id = c.post_id and p.deleted_at is null
  where c.id = p_comment_id and c.deleted_at is null and c.author_id = (select auth.uid());
  if v_comment.id is null then
    raise exception 'Commento non trovato.' using errcode = 'no_data_found';
  end if;
  return v_comment;
end;
$$;

revoke all on function private.own_comment(uuid) from public;

create function private.create_comment(
  p_post_id uuid, p_parent_id uuid, p_body text, p_mention_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent public.comments;
  v_parent_id uuid;
  v_id uuid;
begin
  if not private.can_post() then
    raise exception 'Non puoi scrivere in bacheca.' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.posts where id = p_post_id and deleted_at is null) then
    raise exception 'Post non trovato.' using errcode = 'no_data_found';
  end if;
  if p_parent_id is not null then
    select * into v_parent
    from public.comments
    where id = p_parent_id and post_id = p_post_id and deleted_at is null;
    if v_parent.id is null then
      raise exception 'Commento non trovato.' using errcode = 'no_data_found';
    end if;
    -- Una risposta a una risposta va sotto lo stesso commento: un livello solo.
    v_parent_id := coalesce(v_parent.parent_id, v_parent.id);
  end if;
  insert into public.comments (post_id, parent_id, author_id, body)
  values (p_post_id, v_parent_id, (select auth.uid()), btrim(p_body))
  returning id into v_id;
  perform private.replace_mentions(p_post_id, v_id, p_mention_ids);
  return v_id;
end;
$$;

create function private.update_comment(p_comment_id uuid, p_body text, p_mention_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_comment public.comments;
begin
  v_comment := private.own_comment(p_comment_id);
  update public.comments
  set body = btrim(p_body), edited_at = now()
  where id = p_comment_id and body is distinct from btrim(p_body);
  perform private.replace_mentions(v_comment.post_id, p_comment_id, p_mention_ids);
end;
$$;

-- Elimina l'autore; nasconde lo staff. Con il commento spariscono le sue risposte.
create function private.delete_comment(p_comment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select private.is_staff()) then
    if not exists (select 1 from public.comments where id = p_comment_id and deleted_at is null) then
      raise exception 'Commento non trovato.' using errcode = 'no_data_found';
    end if;
  else
    perform private.own_comment(p_comment_id);
  end if;
  update public.comments
  set deleted_at = now(), deleted_by = (select auth.uid())
  where (id = p_comment_id or parent_id = p_comment_id) and deleted_at is null;
end;
$$;

-- "Mi piace" e toglierlo, su un post o su un commento visibile.
create function private.set_liked(p_post_id uuid, p_comment_id uuid, p_liked boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can_post() then
    raise exception 'Non puoi scrivere in bacheca.' using errcode = 'insufficient_privilege';
  end if;
  if num_nonnulls(p_post_id, p_comment_id) <> 1 then
    raise exception 'Indica un post o un commento.' using errcode = 'invalid_parameter_value';
  end if;
  if p_post_id is not null
    and not exists (select 1 from public.posts where id = p_post_id and deleted_at is null)
    or p_comment_id is not null and not exists (
      select 1 from public.comments c
      join public.posts p on p.id = c.post_id and p.deleted_at is null
      where c.id = p_comment_id and c.deleted_at is null
    ) then
    raise exception 'Contenuto non trovato.' using errcode = 'no_data_found';
  end if;

  if p_liked then
    insert into public.reactions (user_id, post_id, comment_id)
    values ((select auth.uid()), p_post_id, p_comment_id)
    on conflict do nothing;
  else
    delete from public.reactions
    where user_id = (select auth.uid())
      and post_id is not distinct from p_post_id
      and comment_id is not distinct from p_comment_id;
  end if;
end;
$$;

revoke all on function
  private.create_post(text, uuid[], uuid[]),
  private.update_post(uuid, text, uuid[], uuid[]),
  private.create_comment(uuid, uuid, text, uuid[]),
  private.update_comment(uuid, text, uuid[]),
  private.delete_comment(uuid),
  private.set_liked(uuid, uuid, boolean)
from public;
grant execute on function
  private.create_post(text, uuid[], uuid[]),
  private.update_post(uuid, text, uuid[], uuid[]),
  private.create_comment(uuid, uuid, text, uuid[]),
  private.update_comment(uuid, text, uuid[]),
  private.delete_comment(uuid),
  private.set_liked(uuid, uuid, boolean)
to authenticated;

-- Funzioni pubbliche dell'API: chiamano quelle private.
create function public.create_post(p_body text, p_topic_ids uuid[], p_mention_ids uuid[] default '{}')
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.create_post(p_body, p_topic_ids, p_mention_ids);
$$;

create function public.update_post(
  p_post_id uuid, p_body text, p_topic_ids uuid[], p_mention_ids uuid[] default '{}'
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.update_post(p_post_id, p_body, p_topic_ids, p_mention_ids);
$$;

create function public.create_comment(
  p_post_id uuid, p_body text, p_parent_id uuid default null, p_mention_ids uuid[] default '{}'
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.create_comment(p_post_id, p_parent_id, p_body, p_mention_ids);
$$;

create function public.update_comment(p_comment_id uuid, p_body text, p_mention_ids uuid[] default '{}')
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.update_comment(p_comment_id, p_body, p_mention_ids);
$$;

create function public.delete_comment(p_comment_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.delete_comment(p_comment_id);
$$;

create function public.set_liked(
  p_liked boolean, p_post_id uuid default null, p_comment_id uuid default null
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.set_liked(p_post_id, p_comment_id, p_liked);
$$;

revoke all on function
  public.create_post(text, uuid[], uuid[]),
  public.update_post(uuid, text, uuid[], uuid[]),
  public.create_comment(uuid, text, uuid, uuid[]),
  public.update_comment(uuid, text, uuid[]),
  public.delete_comment(uuid),
  public.set_liked(boolean, uuid, uuid)
from public, anon;
grant execute on function
  public.create_post(text, uuid[], uuid[]),
  public.update_post(uuid, text, uuid[], uuid[]),
  public.create_comment(uuid, text, uuid, uuid[]),
  public.update_comment(uuid, text, uuid[]),
  public.delete_comment(uuid),
  public.set_liked(boolean, uuid, uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- Tempo reale (B-04, campanella): nuovi post, commenti e notifiche. Realtime applica la RLS:
-- ognuno riceve solo le righe che può leggere.
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.posts, public.comments, public.notifications;
