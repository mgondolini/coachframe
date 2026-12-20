-- Bacheca (B-01, B-02, B-03, B-06, B-07, A-11, A-12, S-04): post con da 1 a 3 temi,
-- post fissati, eliminazione logica. I temi esistono già (20261220140000_coach_per_tema).
-- Le scritture passano solo dalle funzioni qui sotto: controllano chi scrive e i temi.

-- ---------------------------------------------------------------------------
-- Chi legge e chi scrive (S-04).
-- ---------------------------------------------------------------------------

-- Fino a quale data si leggono i post: senza limite per lo staff e per i clienti In percorso;
-- per i clienti In pausa o Concluso fino alla data di pausa o conclusione; null = niente.
create function private.post_read_cutoff()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select private.is_staff()) then 'infinity'::timestamptz
    else (
      select case
        when c.phase = 'in_progress' then 'infinity'::timestamptz
        when c.phase in ('paused', 'completed') then coalesce(c.phase_stopped_at, 'infinity')
      end
      from public.clients c
      where c.user_id = (select auth.uid()) and (select private.is_active())
    )
  end;
$$;

-- Scrivono lo staff e i clienti In percorso.
create function private.can_post()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.is_staff()) or exists (
    select 1 from public.clients c
    where c.user_id = (select auth.uid()) and c.phase = 'in_progress' and (select private.is_active())
  );
$$;

revoke all on function private.post_read_cutoff(), private.can_post() from public;
grant execute on function private.post_read_cutoff(), private.can_post() to authenticated;

-- ---------------------------------------------------------------------------
-- Post.
-- ---------------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) <= 2000 and char_length(btrim(body)) >= 1),
  pinned_at timestamptz,
  pinned_by uuid references public.profiles (id) on delete set null,
  edited_at timestamptz,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

comment on table public.posts is
  'Post della bacheca. Eliminati e nascosti hanno deleted_at; si scrivono solo con le funzioni.';

-- Elenco: dal più recente, cursore su (created_at, id) (B-03).
create index posts_feed_idx on public.posts (created_at desc, id desc) where deleted_at is null;
create index posts_pinned_idx on public.posts (pinned_at desc)
  where pinned_at is not null and deleted_at is null;
create index posts_author_id_idx on public.posts (author_id);
create index posts_pinned_by_idx on public.posts (pinned_by);
create index posts_deleted_by_idx on public.posts (deleted_by);

alter table public.posts enable row level security;

create policy "posts: lettura fino alla data consentita"
on public.posts for select
to authenticated
using (deleted_at is null and created_at <= (select private.post_read_cutoff()));

revoke all on public.posts from anon, authenticated;
grant select on public.posts to authenticated;

-- ---------------------------------------------------------------------------
-- Temi di ogni post: da 1 a 3.
-- ---------------------------------------------------------------------------
create table public.post_topics (
  post_id uuid not null references public.posts (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete restrict,
  primary key (post_id, topic_id)
);

comment on table public.post_topics is 'Temi di ogni post della bacheca: da 1 a 3.';

create index post_topics_topic_id_idx on public.post_topics (topic_id);

alter table public.post_topics enable row level security;

create policy "post_topics: lettura dei post visibili"
on public.post_topics for select
to authenticated
using (exists (select 1 from public.posts p where p.id = post_id));

revoke all on public.post_topics from anon, authenticated;
grant select on public.post_topics to authenticated;

-- A fine transazione ogni post ha da 1 a 3 temi.
create function private.check_post_topic_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post_id uuid;
  v_count integer;
begin
  -- I campi di new e old cambiano con la tabella: si leggono solo nel ramo giusto.
  if tg_table_name = 'posts' then
    v_post_id := new.id;
  elsif tg_op = 'DELETE' then
    v_post_id := old.post_id;
  else
    v_post_id := new.post_id;
  end if;
  if not exists (select 1 from public.posts where id = v_post_id) then
    return null;
  end if;
  select count(*) into v_count from public.post_topics where post_id = v_post_id;
  if v_count not between 1 and 3 then
    raise exception 'Un post ha da 1 a 3 temi.' using errcode = 'check_violation', hint = 'topics';
  end if;
  return null;
end;
$$;

create constraint trigger posts_topic_count
after insert on public.posts
deferrable initially deferred
for each row execute function private.check_post_topic_count();

create constraint trigger post_topics_count
after insert or delete on public.post_topics
deferrable initially deferred
for each row execute function private.check_post_topic_count();

-- ---------------------------------------------------------------------------
-- Temi: i nuovi in fondo all'elenco, riordino con il trascinamento (A-11, A-12).
-- ---------------------------------------------------------------------------
create function private.set_topic_position()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.position := coalesce((select max(position) from public.topics), 0) + 1;
  return new;
end;
$$;

create trigger topics_set_position
before insert on public.topics
for each row execute function private.set_topic_position();

create function public.reorder_topics(p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  if (select array_agg(id order by id) from public.topics)
    is distinct from (select array_agg(x order by x) from unnest(p_ids) as x) then
    raise exception 'Elenco dei temi non aggiornato.' using errcode = 'P0001';
  end if;

  update public.topics t
  set position = o.ord
  from unnest(p_ids) with ordinality as o(id, ord)
  where t.id = o.id and t.position is distinct from o.ord;
end;
$$;

revoke all on function public.reorder_topics(uuid[]) from public, anon;
grant execute on function public.reorder_topics(uuid[]) to authenticated;

-- Post per tema (A-11, B-02), contando solo quelli che chi chiede può leggere.
create function public.post_topic_counts()
returns table (topic_id uuid, posts integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select pt.topic_id, count(*)::integer
  from public.post_topics pt
  join public.posts p on p.id = pt.post_id
  group by pt.topic_id;
$$;

revoke all on function public.post_topic_counts() from public, anon;
grant execute on function public.post_topic_counts() to authenticated;

-- ---------------------------------------------------------------------------
-- Elenco della bacheca (B-03): i fissati a parte, gli altri 10 alla volta dal più recente.
-- Nome e foto dell'autore arrivano da una funzione: i clienti non leggono i profili degli
-- altri, ma vedono chi ha scritto un post.
-- ---------------------------------------------------------------------------
create function private.post_author(p_author_id uuid)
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
    and exists (select 1 from public.posts x where x.author_id = p.id and x.deleted_at is null);
$$;

revoke all on function private.post_author(uuid) from public;
grant execute on function private.post_author(uuid) to authenticated;

create function public.feed_posts(
  p_topic_id uuid default null,
  p_pinned boolean default false,
  p_before_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 10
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
  topic_ids uuid[]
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
    )
  from public.posts p
  left join lateral private.post_author(p.author_id) a on true
  where (p.pinned_at is not null) = p_pinned
    and (
      p_topic_id is null
      or exists (select 1 from public.post_topics pt where pt.post_id = p.id and pt.topic_id = p_topic_id)
    )
    and (p_before_at is null or (p.created_at, p.id) < (p_before_at, p_before_id))
  order by
    case when p_pinned then p.pinned_at end desc,
    p.created_at desc,
    p.id desc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

revoke all on function public.feed_posts(uuid, boolean, timestamptz, uuid, integer) from public, anon;
grant execute on function public.feed_posts(uuid, boolean, timestamptz, uuid, integer) to authenticated;

-- Cosa può fare chi chiede: scrivere e fino a quando legge (null = senza limite).
create function public.my_board_access()
returns table (can_post boolean, read_until timestamptz, can_read boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    private.can_post(),
    nullif(private.post_read_cutoff(), 'infinity'::timestamptz),
    private.post_read_cutoff() is not null;
$$;

revoke all on function public.my_board_access() from public, anon;
grant execute on function public.my_board_access() to authenticated;

-- ---------------------------------------------------------------------------
-- Scritture (B-01, B-06, B-07).
-- ---------------------------------------------------------------------------

-- Temi validi per un post: da 1 a 3, diversi, esistenti. Quelli archiviati solo se il post
-- li aveva già (A-12: l'archiviazione li toglie dalla scelta per i nuovi post).
create function private.check_post_topics(p_post_id uuid, p_topic_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(cardinality(p_topic_ids), 0) not between 1 and 3
    or (select count(distinct x) from unnest(p_topic_ids) as x) <> cardinality(p_topic_ids) then
    raise exception 'Un post ha da 1 a 3 temi.' using errcode = 'check_violation', hint = 'topics';
  end if;
  if exists (
    select 1 from unnest(p_topic_ids) as ids (id)
    where not exists (
      select 1 from public.topics t
      where t.id = ids.id
        and (
          not t.archived
          or exists (select 1 from public.post_topics pt where pt.post_id = p_post_id and pt.topic_id = t.id)
        )
    )
  ) then
    raise exception 'Tema non disponibile.' using errcode = 'no_data_found', hint = 'topic';
  end if;
end;
$$;

revoke all on function private.check_post_topics(uuid, uuid[]) from public;

create function private.replace_post_topics(p_post_id uuid, p_topic_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_post_topics(p_post_id, p_topic_ids);
  delete from public.post_topics where post_id = p_post_id and topic_id <> all (p_topic_ids);
  insert into public.post_topics (post_id, topic_id)
  select p_post_id, id from unnest(p_topic_ids) as ids (id)
  on conflict do nothing;
end;
$$;

revoke all on function private.replace_post_topics(uuid, uuid[]) from public;

-- Post scrivibile da chi chiede: l'autore, se può ancora scrivere.
create function private.own_post(p_post_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can_post() then
    raise exception 'Non puoi scrivere in bacheca.' using errcode = 'insufficient_privilege';
  end if;
  if not exists (
    select 1 from public.posts
    where id = p_post_id and deleted_at is null and author_id = (select auth.uid())
  ) then
    raise exception 'Post non trovato.' using errcode = 'no_data_found';
  end if;
  return p_post_id;
end;
$$;

revoke all on function private.own_post(uuid) from public;

-- Post moderabile: lo staff, su qualsiasi post non eliminato.
create function private.staff_post(p_post_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.posts where id = p_post_id and deleted_at is null) then
    raise exception 'Post non trovato.' using errcode = 'no_data_found';
  end if;
  return p_post_id;
end;
$$;

revoke all on function private.staff_post(uuid) from public;

create function private.create_post(p_body text, p_topic_ids uuid[])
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
  return v_id;
end;
$$;

create function private.update_post(p_post_id uuid, p_body text, p_topic_ids uuid[])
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
end;
$$;

-- Elimina l'autore; nasconde lo staff (B-06, B-07). In tutti e due i casi deleted_at.
create function private.delete_post(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    perform private.own_post(p_post_id);
  else
    perform private.staff_post(p_post_id);
  end if;
  update public.posts
  set deleted_at = now(), deleted_by = (select auth.uid()), pinned_at = null, pinned_by = null
  where id = p_post_id;
end;
$$;

create function private.set_post_pinned(p_post_id uuid, p_pinned boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.staff_post(p_post_id);
  update public.posts
  set pinned_at = case when p_pinned then now() end,
      pinned_by = case when p_pinned then (select auth.uid()) end
  where id = p_post_id and (pinned_at is not null) <> p_pinned;
end;
$$;

create function private.set_post_topics(p_post_id uuid, p_topic_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.staff_post(p_post_id);
  perform private.replace_post_topics(p_post_id, p_topic_ids);
end;
$$;

revoke all on function
  private.create_post(text, uuid[]),
  private.update_post(uuid, text, uuid[]),
  private.delete_post(uuid),
  private.set_post_pinned(uuid, boolean),
  private.set_post_topics(uuid, uuid[])
from public;
grant execute on function
  private.create_post(text, uuid[]),
  private.update_post(uuid, text, uuid[]),
  private.delete_post(uuid),
  private.set_post_pinned(uuid, boolean),
  private.set_post_topics(uuid, uuid[])
to authenticated;

-- Funzioni pubbliche dell'API: chiamano quelle private.
create function public.create_post(p_body text, p_topic_ids uuid[])
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.create_post(p_body, p_topic_ids);
$$;

create function public.update_post(p_post_id uuid, p_body text, p_topic_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.update_post(p_post_id, p_body, p_topic_ids);
$$;

create function public.delete_post(p_post_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.delete_post(p_post_id);
$$;

create function public.set_post_pinned(p_post_id uuid, p_pinned boolean)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.set_post_pinned(p_post_id, p_pinned);
$$;

create function public.set_post_topics(p_post_id uuid, p_topic_ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.set_post_topics(p_post_id, p_topic_ids);
$$;

revoke all on function
  public.create_post(text, uuid[]),
  public.update_post(uuid, text, uuid[]),
  public.delete_post(uuid),
  public.set_post_pinned(uuid, boolean),
  public.set_post_topics(uuid, uuid[])
from public, anon;
grant execute on function
  public.create_post(text, uuid[]),
  public.update_post(uuid, text, uuid[]),
  public.delete_post(uuid),
  public.set_post_pinned(uuid, boolean),
  public.set_post_topics(uuid, uuid[])
to authenticated;
