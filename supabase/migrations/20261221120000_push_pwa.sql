-- Notifiche push, nuovi tipi di notifica e consenso privacy (NT-01…NT-03, NF-02, NF-05).
--
-- - push_subscriptions: una riga per dispositivo, la vede solo chi l'ha attivata; si scrive
--   solo con save_push_subscription e delete_push_subscription.
-- - notifications.pushed_at: il servizio notifiche invia le push di ogni notifica una volta
--   sola (claim_pending_push, solo con la secret key).
-- - new_video: la manda lo staff con "Avvisa i clienti" ai clienti che vedono il modulo.
-- - module_unlocked: il trigger su module_access avvisa il cliente.
-- - profiles.privacy_accepted_at: data del consenso dato alla registrazione dall'invito.

-- ---------------------------------------------------------------------------
-- Consenso privacy (NF-05). Lo segna handle_new_user quando l'utente nasce dall'invito
-- con il consenso (metadato privacy_accepted, scritto solo dal server con la secret key).
-- ---------------------------------------------------------------------------
alter table public.profiles add column privacy_accepted_at timestamptz;

comment on column public.profiles.privacy_accepted_at is
  'Quando ha accettato l''informativa privacy alla registrazione (NF-05).';

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, privacy_accepted_at)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'first_name', ''), 50),
    left(coalesce(new.raw_user_meta_data ->> 'last_name', ''), 50),
    case when new.raw_user_meta_data ->> 'privacy_accepted' = 'true' then now() end
  );
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Nuovi tipi di notifica.
-- ---------------------------------------------------------------------------
alter type public.notification_type add value 'new_video';
alter type public.notification_type add value 'module_unlocked';

-- ---------------------------------------------------------------------------
-- Push già inviate: le notifiche esistenti contano come inviate.
-- ---------------------------------------------------------------------------
alter table public.notifications add column pushed_at timestamptz;
update public.notifications set pushed_at = created_at;

create index notifications_push_pending_idx on public.notifications (created_at)
where pushed_at is null;

-- ---------------------------------------------------------------------------
-- Dispositivi con le notifiche push attive (NT-02).
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique
    check (char_length(endpoint) <= 1000 and endpoint like 'https://%'),
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  created_at timestamptz not null default now()
);

comment on table public.push_subscriptions is
  'Iscrizioni Web Push, una per dispositivo. Si scrivono solo con le funzioni dedicate.';

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "push_subscriptions: solo le proprie"
on public.push_subscriptions for select
to authenticated
using (user_id = (select auth.uid()));

revoke all on public.push_subscriptions from anon, authenticated;
grant select on public.push_subscriptions to authenticated;

-- Salva l'iscrizione del dispositivo. Se il dispositivo era di un altro account (stesso
-- browser, altro utente), ora è di chi l'ha attivata.
create function private.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_active()) then
    raise exception 'Account non attivo.' using errcode = 'insufficient_privilege';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values ((select auth.uid()), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
  set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
      created_at = now();
end;
$$;

revoke all on function private.save_push_subscription(text, text, text) from public;
grant execute on function private.save_push_subscription(text, text, text) to authenticated;

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.save_push_subscription(p_endpoint, p_p256dh, p_auth);
$$;

revoke all on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- Toglie l'iscrizione del dispositivo, solo se è di chi la chiede.
create function private.delete_push_subscription(p_endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_subscriptions
  where endpoint = p_endpoint and user_id = (select auth.uid());
$$;

revoke all on function private.delete_push_subscription(text) from public;
grant execute on function private.delete_push_subscription(text) to authenticated;

create function public.delete_push_subscription(p_endpoint text)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.delete_push_subscription(p_endpoint);
$$;

revoke all on function public.delete_push_subscription(text) from public, anon;
grant execute on function public.delete_push_subscription(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Push da inviare (NT-01): segna le notifiche come inviate e restituisce, per quelle delle
-- ultime 24 ore, i dispositivi dei destinatari. Due chiamate insieme non prendono mai la
-- stessa notifica. Solo con la secret key.
-- ---------------------------------------------------------------------------
create function public.claim_pending_push(p_limit integer default 200)
returns table (
  notification_id uuid,
  type public.notification_type,
  link text,
  role public.user_role,
  endpoint text,
  p256dh text,
  auth text
)
language sql
security invoker
set search_path = ''
as $$
  with claimed as (
    update public.notifications n
    set pushed_at = now()
    where n.id in (
      select id from public.notifications
      where pushed_at is null
      order by created_at
      limit least(greatest(p_limit, 1), 500)
      for update skip locked
    )
    returning n.id, n.user_id, n.type, n.link, n.created_at
  )
  select c.id, c.type, c.link, p.role, s.endpoint, s.p256dh, s.auth
  from claimed c
  join public.push_subscriptions s on s.user_id = c.user_id
  join public.profiles p on p.id = c.user_id and p.status = 'active'
  where c.created_at > now() - interval '24 hours';
$$;

revoke all on function public.claim_pending_push(integer) from public, anon, authenticated;
grant execute on function public.claim_pending_push(integer) to service_role;

-- ---------------------------------------------------------------------------
-- Modulo sbloccato: avvisa il cliente (link alla pagina del modulo).
-- ---------------------------------------------------------------------------
create function private.notify_module_unlocked()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(c.user_id, 'module_unlocked', 'video/' || new.module_id::text)
  from public.clients c
  where c.id = new.client_id and c.user_id is not null;
  return null;
end;
$$;

revoke all on function private.notify_module_unlocked() from public;

create trigger module_access_notify
after insert on public.module_access
for each row execute function private.notify_module_unlocked();

-- ---------------------------------------------------------------------------
-- Clienti che vedono un modulo (come has_module_access per un video pubblicato adesso):
-- account attivo, modulo principale "Sempre incluso" o sbloccato, percorso non in pausa né
-- concluso.
-- ---------------------------------------------------------------------------
create function private.module_audience(p_module_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with root as (
    select r.id, r.always_included
    from public.modules m
    join public.modules r on r.id = coalesce(m.parent_id, m.id)
    where m.id = p_module_id
  )
  select c.user_id
  from public.clients c
  join public.profiles p on p.id = c.user_id and p.status = 'active' and p.role = 'client'
  cross join root
  where (
      root.always_included
      or exists (
        select 1 from public.module_access a
        where a.client_id = c.id and a.module_id = root.id
      )
    )
    and (c.phase is null or c.phase not in ('paused', 'completed') or c.phase_stopped_at is null);
$$;

revoke all on function private.module_audience(uuid) from public;

-- "Invia una notifica ai N clienti che vedono questo modulo" (A-10, punto 9). Solo staff.
create function private.module_audience_count(p_module_id uuid)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  return (select count(*)::integer from private.module_audience(p_module_id));
end;
$$;

revoke all on function private.module_audience_count(uuid) from public;
grant execute on function private.module_audience_count(uuid) to authenticated;

create function public.module_audience_count(p_module_id uuid)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select private.module_audience_count(p_module_id);
$$;

revoke all on function public.module_audience_count(uuid) from public, anon;
grant execute on function public.module_audience_count(uuid) to authenticated;

-- "Avvisa i clienti": una notifica per cliente che vede il modulo, solo per un video
-- pubblicato. Restituisce quanti clienti sono stati avvisati.
create function private.notify_new_video(p_video_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module_id uuid;
  v_count integer := 0;
  v_user uuid;
begin
  if not (select private.is_staff()) then
    raise exception 'Operazione riservata allo staff.' using errcode = 'insufficient_privilege';
  end if;
  select module_id into v_module_id
  from public.videos
  where id = p_video_id and status = 'published';
  if v_module_id is null then
    raise exception 'Video non pubblicato.' using errcode = 'no_data_found';
  end if;

  for v_user in select * from private.module_audience(v_module_id) loop
    perform private.notify_once(v_user, 'new_video', 'video/guarda/' || p_video_id::text);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function private.notify_new_video(uuid) from public;
grant execute on function private.notify_new_video(uuid) to authenticated;

create function public.notify_new_video(p_video_id uuid)
returns integer
language sql
security invoker
set search_path = ''
as $$
  select private.notify_new_video(p_video_id);
$$;

revoke all on function public.notify_new_video(uuid) from public, anon;
grant execute on function public.notify_new_video(uuid) to authenticated;
