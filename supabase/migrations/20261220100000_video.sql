-- Video (A-08…A-10, S-01, S-02): moduli e sottomoduli, video da YouTube, sblocchi per cliente
-- e aperture dei video. La data di pausa o conclusione è già in clients.phase_stopped_at.

-- ---------------------------------------------------------------------------
-- Moduli e sottomoduli: al massimo due livelli.
-- ---------------------------------------------------------------------------
create table public.modules (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.modules (id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 40),
  description text not null default '' check (char_length(description) <= 200),
  always_included boolean not null default false,
  position integer not null default 0,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (parent_id is distinct from id)
);

comment on table public.modules is
  'Modulo o sottomodulo (parent_id) del percorso. Al massimo due livelli.';

create index modules_parent_position_idx on public.modules (parent_id, position);
create index modules_created_by_idx on public.modules (created_by);

alter table public.modules enable row level security;

-- Un sottomodulo ha come genitore solo un modulo principale; un modulo con sottomoduli
-- non può diventare a sua volta un sottomodulo.
create function private.check_module_depth()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.parent_id is not null then
    if exists (select 1 from public.modules where id = new.parent_id and parent_id is not null) then
      raise exception 'Al massimo due livelli di moduli.' using errcode = 'check_violation';
    end if;
    if exists (select 1 from public.modules where parent_id = new.id) then
      raise exception 'Un modulo con sottomoduli non può diventare un sottomodulo.'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.check_module_depth() from public;

create trigger modules_depth
before insert or update of parent_id on public.modules
for each row execute function private.check_module_depth();

-- ---------------------------------------------------------------------------
-- Video: su YouTube ("Non in elenco"); qui solo id, stato e posizione.
-- ---------------------------------------------------------------------------
create type public.video_status as enum ('published', 'draft');

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  youtube_id text not null check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  status public.video_status not null default 'draft',
  duration_seconds integer check (duration_seconds is null or duration_seconds > 0),
  note text not null default '' check (char_length(note) <= 1000),
  position integer not null default 0,
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check ((status = 'published') = (published_at is not null))
);

comment on table public.videos is
  'Video di un modulo: id YouTube, stato (pubblicato o bozza), nota e posizione.';

create index videos_module_position_idx on public.videos (module_id, position);
create index videos_created_by_idx on public.videos (created_by);

alter table public.videos enable row level security;

-- Pubblicato: la data si imposta qui, così vale per tutti (e per il filtro della pausa).
create function private.set_video_published_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := now();
  elsif new.status = 'draft' then
    new.published_at := null;
  else
    new.published_at := old.published_at;
  end if;
  return new;
end;
$$;

revoke all on function private.set_video_published_at() from public;

create trigger videos_published_at
before insert or update of status, published_at on public.videos
for each row execute function private.set_video_published_at();

-- ---------------------------------------------------------------------------
-- Sblocchi: moduli principali sbloccati per cliente, con data e autore.
-- ---------------------------------------------------------------------------
create table public.module_access (
  client_id uuid not null references public.clients (id) on delete cascade,
  module_id uuid not null references public.modules (id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unlocked_by uuid references public.profiles (id) on delete set null default auth.uid(),
  primary key (client_id, module_id)
);

comment on table public.module_access is 'Moduli sbloccati per cliente, con data e autore.';

create index module_access_module_id_idx on public.module_access (module_id);
create index module_access_unlocked_by_idx on public.module_access (unlocked_by);

alter table public.module_access enable row level security;

-- ---------------------------------------------------------------------------
-- Aperture dei video (V-06): servono ad "Aperto da N clienti". Le scrive il player (fase 2).
-- ---------------------------------------------------------------------------
create table public.video_views (
  client_id uuid not null references public.clients (id) on delete cascade,
  video_id uuid not null references public.videos (id) on delete cascade,
  first_opened_at timestamptz not null default now(),
  last_position_seconds integer not null default 0 check (last_position_seconds >= 0),
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (client_id, video_id)
);

comment on table public.video_views is
  'Cliente e video: prima apertura, ultima posizione, completato.';

create index video_views_video_id_idx on public.video_views (video_id);

alter table public.video_views enable row level security;

-- ---------------------------------------------------------------------------
-- has_module_access (S-01): lo staff sempre. Un cliente attivo se il modulo principale
-- (il genitore, per un sottomodulo) è "Sempre incluso" o sbloccato per lui; se è In pausa
-- o Concluso, solo per i video pubblicati prima della data di pausa o conclusione.
-- ---------------------------------------------------------------------------
create function private.has_module_access(
  p_module_id uuid,
  p_published_at timestamptz default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_root uuid;
  v_always boolean;
  v_client public.clients%rowtype;
begin
  if (select private.is_staff()) then
    return true;
  end if;
  if not (select private.is_active()) then
    return false;
  end if;

  select coalesce(m.parent_id, m.id) into v_root from public.modules m where m.id = p_module_id;
  if v_root is null then
    return false;
  end if;
  select always_included into v_always from public.modules where id = v_root;

  select * into v_client from public.clients where user_id = (select auth.uid());
  if not found then
    return false;
  end if;

  if not (
    v_always
    or exists (
      select 1 from public.module_access
      where client_id = v_client.id and module_id = v_root
    )
  ) then
    return false;
  end if;

  if v_client.phase in ('paused', 'completed') and p_published_at is not null then
    return v_client.phase_stopped_at is null or p_published_at <= v_client.phase_stopped_at;
  end if;
  return true;
end;
$$;

revoke all on function private.has_module_access(uuid, timestamptz) from public;
grant execute on function private.has_module_access(uuid, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- Policy (S-02, S-03).
-- ---------------------------------------------------------------------------
create policy "modules: lettura per gli utenti attivi"
on public.modules for select
to authenticated
using ((select private.is_active()));

create policy "modules: creazione da parte dello staff"
on public.modules for insert
to authenticated
with check ((select private.is_staff()));

create policy "modules: modifica da parte dello staff"
on public.modules for update
to authenticated
using ((select private.is_staff()))
with check ((select private.is_staff()));

create policy "modules: eliminazione da parte dello staff"
on public.modules for delete
to authenticated
using ((select private.is_staff()));

create policy "videos: lettura per lo staff o con accesso al modulo"
on public.videos for select
to authenticated
using (
  (select private.is_staff())
  or (status = 'published' and private.has_module_access(module_id, published_at))
);

create policy "videos: creazione da parte dello staff"
on public.videos for insert
to authenticated
with check ((select private.is_staff()));

create policy "videos: modifica da parte dello staff"
on public.videos for update
to authenticated
using ((select private.is_staff()))
with check ((select private.is_staff()));

create policy "videos: eliminazione da parte dello staff"
on public.videos for delete
to authenticated
using ((select private.is_staff()));

create policy "module_access: lettura per lo staff o del proprio cliente"
on public.module_access for select
to authenticated
using (
  (select private.is_staff())
  or exists (
    select 1 from public.clients c
    where c.id = client_id and c.user_id = (select auth.uid())
  )
);

create policy "module_access: sblocco da parte dello staff"
on public.module_access for insert
to authenticated
with check ((select private.is_staff()));

create policy "module_access: blocco da parte dello staff"
on public.module_access for delete
to authenticated
using ((select private.is_staff()));

create policy "video_views: lettura per lo staff o del proprio cliente"
on public.video_views for select
to authenticated
using (
  (select private.is_staff())
  or exists (
    select 1 from public.clients c
    where c.id = client_id and c.user_id = (select auth.uid())
  )
);

grant select, insert, update, delete on public.modules to authenticated;
grant select, insert, update, delete on public.videos to authenticated;
grant select, insert, delete on public.module_access to authenticated;
grant select on public.video_views to authenticated;

-- ---------------------------------------------------------------------------
-- Ordine (A-08): nuove posizioni per i moduli fratelli o per i video di un modulo, in
-- una sola transazione. L'elenco deve contenere esattamente gli elementi di quel livello.
-- ---------------------------------------------------------------------------
create function public.reorder_modules(p_parent_id uuid, p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  if (
    select array_agg(id order by id) from public.modules where parent_id is not distinct from p_parent_id
  ) is distinct from (select array_agg(x order by x) from unnest(p_ids) as x) then
    raise exception 'Elenco dei moduli non aggiornato.' using errcode = 'P0001';
  end if;

  update public.modules m
  set position = o.ord
  from unnest(p_ids) with ordinality as o(id, ord)
  where m.id = o.id;
end;
$$;

revoke all on function public.reorder_modules(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_modules(uuid, uuid[]) to authenticated;

create function public.reorder_videos(p_module_id uuid, p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  if (
    select array_agg(id order by id) from public.videos where module_id = p_module_id
  ) is distinct from (select array_agg(x order by x) from unnest(p_ids) as x) then
    raise exception 'Elenco dei video non aggiornato.' using errcode = 'P0001';
  end if;

  update public.videos v
  set position = o.ord
  from unnest(p_ids) with ordinality as o(id, ord)
  where v.id = o.id;
end;
$$;

revoke all on function public.reorder_videos(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_videos(uuid, uuid[]) to authenticated;

-- "Aperto da N clienti" (A-08): conteggi per i video di un modulo, solo per lo staff.
create function public.video_open_counts(p_module_id uuid)
returns table (video_id uuid, clients integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select vv.video_id, count(*)::integer
  from public.video_views vv
  join public.videos v on v.id = vv.video_id
  where v.module_id = p_module_id and (select private.is_staff())
  group by vv.video_id;
$$;

revoke all on function public.video_open_counts(uuid) from public, anon;
grant execute on function public.video_open_counts(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Nuovi moduli e video in fondo al loro livello.
-- ---------------------------------------------------------------------------
create function private.set_next_position()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'modules' then
    select coalesce(max(position), 0) + 1 into new.position
    from public.modules where parent_id is not distinct from new.parent_id;
  else
    select coalesce(max(position), 0) + 1 into new.position
    from public.videos where module_id = new.module_id;
  end if;
  return new;
end;
$$;

revoke all on function private.set_next_position() from public;

create trigger modules_next_position
before insert on public.modules
for each row execute function private.set_next_position();

create trigger videos_next_position
before insert on public.videos
for each row execute function private.set_next_position();
