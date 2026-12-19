-- Moduli e avanzamento del cliente (A-06, A-07, ST-02).
-- Sblocco e blocco di un modulo passano solo da funzioni che scrivono anche lo storico:
-- lo staff non inserisce né cancella più direttamente in module_access.
-- Bloccare toglie la riga di module_access ma lascia video_views: l'avanzamento resta.

revoke insert, delete on public.module_access from authenticated;
drop policy "module_access: sblocco da parte dello staff" on public.module_access;
drop policy "module_access: blocco da parte dello staff" on public.module_access;

-- ---------------------------------------------------------------------------
-- Scrittura con storico: security definer perché authenticated non scrive più in
-- module_access. Solo moduli principali e non "Sempre incluso".
-- Restituisce i moduli effettivamente cambiati.
-- ---------------------------------------------------------------------------
create function private.write_module_access(
  p_client_id uuid,
  p_module_ids uuid[],
  p_unlocked boolean
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module record;
  v_rows integer;
  v_changed integer := 0;
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  perform 1 from public.clients where id = p_client_id for update;
  if not found then
    raise exception 'Cliente non trovato.' using errcode = 'no_data_found';
  end if;
  if exists (
    select 1 from unnest(p_module_ids) as x(id)
    where not exists (select 1 from public.modules m where m.id = x.id)
  ) then
    raise exception 'Modulo non trovato.' using errcode = 'no_data_found';
  end if;
  if exists (
    select 1 from public.modules
    where id = any (p_module_ids) and (parent_id is not null or always_included)
  ) then
    raise exception 'Modulo non sbloccabile.' using errcode = 'invalid_parameter_value';
  end if;

  for v_module in
    select id, title from public.modules where id = any (p_module_ids) order by position
  loop
    if p_unlocked then
      insert into public.module_access (client_id, module_id, unlocked_by)
      values (p_client_id, v_module.id, (select auth.uid()))
      on conflict do nothing;
    else
      delete from public.module_access
      where client_id = p_client_id and module_id = v_module.id;
    end if;
    get diagnostics v_rows = row_count;

    if v_rows > 0 then
      v_changed := v_changed + 1;
      insert into public.client_events (client_id, type, details, actor_id)
      values (
        p_client_id,
        case when p_unlocked then 'module_unlocked' else 'module_locked' end::public.client_event_type,
        jsonb_build_object('module_id', v_module.id, 'module_title', v_module.title),
        (select auth.uid())
      );
    end if;
  end loop;

  return v_changed;
end;
$$;

revoke all on function private.write_module_access(uuid, uuid[], boolean) from public;
grant execute on function private.write_module_access(uuid, uuid[], boolean) to authenticated;

-- Interruttore Sbloccato/Bloccato di un modulo (A-06).
create function public.set_module_access(p_client_id uuid, p_module_id uuid, p_unlocked boolean)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.write_module_access(p_client_id, array[p_module_id], p_unlocked);
$$;

revoke all on function public.set_module_access(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_module_access(uuid, uuid, boolean) to authenticated;

-- "Sblocca tutti" (A-06): ogni modulo principale non ancora sbloccato, una riga di storico
-- per modulo.
create function public.unlock_all_modules(p_client_id uuid)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.write_module_access(
    p_client_id,
    coalesce(
      (
        select array_agg(m.id)
        from public.modules m
        where m.parent_id is null and not m.always_included
      ),
      '{}'::uuid[]
    ),
    true
  );
$$;

revoke all on function public.unlock_all_modules(uuid) from public, anon;
grant execute on function public.unlock_all_modules(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Elenco clienti (A-01): moduli sbloccati su moduli principali e video visti (completati)
-- su video pubblicati, contando solo i moduli sbloccati o "Sempre incluso".
-- ---------------------------------------------------------------------------
create function public.client_progress_summary()
returns table (
  client_id uuid,
  unlocked_modules integer,
  total_modules integer,
  seen_videos integer,
  total_videos integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with roots as (
    select id, always_included from public.modules where parent_id is null
  ),
  published as (
    select v.id, coalesce(m.parent_id, m.id) as root_id
    from public.videos v
    join public.modules m on m.id = v.module_id
    where v.status = 'published'
  ),
  open_roots as (
    select c.id as client_id, r.id as root_id
    from public.clients c
    cross join roots r
    where r.always_included
      or exists (
        select 1 from public.module_access ma
        where ma.client_id = c.id and ma.module_id = r.id
      )
  ),
  open_videos as (
    select o.client_id, p.id as video_id
    from open_roots o
    join published p on p.root_id = o.root_id
  )
  select
    c.id,
    (select count(*) from open_roots o where o.client_id = c.id)::integer,
    (select count(*) from roots)::integer,
    (
      select count(*)
      from open_videos ov
      join public.video_views vv on vv.client_id = ov.client_id and vv.video_id = ov.video_id
      where ov.client_id = c.id and vv.completed
    )::integer,
    (select count(*) from open_videos ov where ov.client_id = c.id)::integer
  from public.clients c
  where (select private.is_staff());
$$;

revoke all on function public.client_progress_summary() from public, anon;
grant execute on function public.client_progress_summary() to authenticated;
