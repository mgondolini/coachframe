-- Bacheca: testo formattato e fino a 4 foto per post.
-- body resta il testo semplice (menzioni, notifiche, anteprime, limite dei 2.000 caratteri);
-- body_doc è lo stesso testo con la formattazione dell'editor, controllato dal server.

-- ---------------------------------------------------------------------------
-- Testo formattato.
-- ---------------------------------------------------------------------------
alter table public.posts
  add column body_doc jsonb
  check (body_doc is null or (jsonb_typeof(body_doc) = 'object' and pg_column_size(body_doc) <= 65536));

comment on column public.posts.body_doc is
  'Testo del post con grassetto, corsivo, elenchi e link (documento Tiptap); null per i post scritti senza editor.';

-- ---------------------------------------------------------------------------
-- Foto: bucket privato, JPG, PNG o WebP fino a 10 MB, aperte con link firmati.
-- Percorso: <autore>/<file>. Si caricano nella propria cartella prima di pubblicare.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-images', 'post-images', false, 10485760,
  array['image/jpeg', 'image/png', 'image/webp']
);

create table public.post_images (
  path text primary key,
  post_id uuid not null references public.posts (id) on delete cascade,
  position smallint not null check (position between 0 and 3),
  created_at timestamptz not null default now(),
  unique (post_id, position)
);

comment on table public.post_images is 'Foto di un post, nell''ordine scelto da chi scrive (al massimo 4).';

alter table public.post_images enable row level security;

create policy "post_images: lettura dei post visibili"
on public.post_images for select
to authenticated
using (exists (select 1 from public.posts p where p.id = post_id));

revoke all on public.post_images from anon, authenticated;
grant select on public.post_images to authenticated;

-- Le foto si leggono come il loro post; chi le carica le vede anche prima di pubblicare.
create policy "post-images: lettura dei post visibili e delle proprie"
on storage.objects for select
to authenticated
using (
  bucket_id = 'post-images'
  and (
    split_part(name, '/', 1) = (select auth.uid())::text
    or exists (select 1 from public.post_images i where i.path = name)
  )
);

create policy "post-images: caricamento nella propria cartella"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'post-images'
  and split_part(name, '/', 1) = (select auth.uid())::text
  and (select private.can_post())
);

-- Chi scrive toglie le proprie foto quando modifica il post o rinuncia a pubblicarlo.
create policy "post-images: eliminazione delle proprie"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'post-images'
  and split_part(name, '/', 1) = (select auth.uid())::text
);

-- Foto del post nell'ordine dato: solo file già caricati da chi scrive e non usati altrove.
create function private.replace_post_images(p_post_id uuid, p_paths text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paths text[] := coalesce(p_paths, '{}');
  v_path text;
begin
  if cardinality(v_paths) > 4 then
    raise exception 'Al massimo 4 foto.' using errcode = 'check_violation', hint = 'images';
  end if;
  if (select count(distinct x) from unnest(v_paths) as x) <> cardinality(v_paths) then
    raise exception 'Foto ripetuta.' using errcode = 'check_violation', hint = 'images';
  end if;
  foreach v_path in array v_paths loop
    if split_part(v_path, '/', 1) <> (select auth.uid())::text
      or not exists (
        select 1 from storage.objects o where o.bucket_id = 'post-images' and o.name = v_path
      )
      or exists (
        select 1 from public.post_images i where i.path = v_path and i.post_id <> p_post_id
      ) then
      raise exception 'Foto non valida.' using errcode = 'check_violation', hint = 'images';
    end if;
  end loop;

  delete from public.post_images where post_id = p_post_id;
  insert into public.post_images (path, post_id, position)
  select x.path, p_post_id, (x.n - 1)::smallint
  from unnest(v_paths) with ordinality as x (path, n);
end;
$$;

revoke all on function private.replace_post_images(uuid, text[]) from public;

-- ---------------------------------------------------------------------------
-- Scritture dei post: ora con testo formattato e foto.
-- ---------------------------------------------------------------------------
drop function public.create_post(text, uuid[], uuid[]);
drop function public.update_post(uuid, text, uuid[], uuid[]);
drop function private.create_post(text, uuid[], uuid[]);
drop function private.update_post(uuid, text, uuid[], uuid[]);

create function private.create_post(
  p_body text, p_topic_ids uuid[], p_mention_ids uuid[], p_body_doc jsonb, p_image_paths text[]
)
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
  insert into public.posts (author_id, body, body_doc)
  values ((select auth.uid()), btrim(p_body), p_body_doc)
  returning id into v_id;
  perform private.replace_post_topics(v_id, p_topic_ids);
  perform private.replace_mentions(v_id, null, p_mention_ids);
  perform private.replace_post_images(v_id, p_image_paths);
  return v_id;
end;
$$;

create function private.update_post(
  p_post_id uuid,
  p_body text,
  p_topic_ids uuid[],
  p_mention_ids uuid[],
  p_body_doc jsonb,
  p_image_paths text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_images text[];
begin
  perform private.own_post(p_post_id);
  select coalesce(array_agg(i.path order by i.position), '{}')
  into v_images
  from public.post_images i
  where i.post_id = p_post_id;

  update public.posts
  set body = btrim(p_body), body_doc = p_body_doc, edited_at = now()
  where id = p_post_id
    and (
      body is distinct from btrim(p_body)
      or body_doc is distinct from p_body_doc
      or v_images is distinct from coalesce(p_image_paths, '{}')
    );
  perform private.replace_post_topics(p_post_id, p_topic_ids);
  perform private.replace_mentions(p_post_id, null, p_mention_ids);
  perform private.replace_post_images(p_post_id, p_image_paths);
end;
$$;

revoke all on function
  private.create_post(text, uuid[], uuid[], jsonb, text[]),
  private.update_post(uuid, text, uuid[], uuid[], jsonb, text[])
from public;
grant execute on function
  private.create_post(text, uuid[], uuid[], jsonb, text[]),
  private.update_post(uuid, text, uuid[], uuid[], jsonb, text[])
to authenticated;

create function public.create_post(
  p_body text,
  p_topic_ids uuid[],
  p_mention_ids uuid[] default '{}',
  p_body_doc jsonb default null,
  p_image_paths text[] default '{}'
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.create_post(p_body, p_topic_ids, p_mention_ids, p_body_doc, p_image_paths);
$$;

create function public.update_post(
  p_post_id uuid,
  p_body text,
  p_topic_ids uuid[],
  p_mention_ids uuid[] default '{}',
  p_body_doc jsonb default null,
  p_image_paths text[] default '{}'
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.update_post(p_post_id, p_body, p_topic_ids, p_mention_ids, p_body_doc, p_image_paths);
$$;

revoke all on function
  public.create_post(text, uuid[], uuid[], jsonb, text[]),
  public.update_post(uuid, text, uuid[], uuid[], jsonb, text[])
from public, anon;
grant execute on function
  public.create_post(text, uuid[], uuid[], jsonb, text[]),
  public.update_post(uuid, text, uuid[], uuid[], jsonb, text[])
to authenticated;

-- ---------------------------------------------------------------------------
-- Elenco della bacheca: in più il testo formattato e le foto.
-- ---------------------------------------------------------------------------
drop function public.feed_posts(uuid, boolean, timestamptz, uuid, integer, uuid);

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
  mentioned jsonb,
  body_doc jsonb,
  image_paths text[]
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
    private.mentioned_people(p.id, null),
    p.body_doc,
    array(select i.path from public.post_images i where i.post_id = p.id order by i.position)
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
