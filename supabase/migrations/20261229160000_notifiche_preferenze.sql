-- Installa l'app e notifiche (NT-02, NF-02).
--
-- - push_subscriptions.device_name: nome leggibile del dispositivo ("iPhone", "Chrome su
--   Windows"), calcolato dal browser; lo user agent non si salva.
-- - notification_preferences: quattro interruttori per utente (Profilo › Notifiche). Li legge
--   claim_pending_push prima di ogni invio: spenti fermano solo le push, la campanella resta.

-- ---------------------------------------------------------------------------
-- Nome del dispositivo.
-- ---------------------------------------------------------------------------
alter table public.push_subscriptions
  add column device_name text not null default ''
    check (char_length(device_name) <= 60);

drop function public.save_push_subscription(text, text, text);
drop function private.save_push_subscription(text, text, text);

create function private.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_device_name text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_active()) then
    raise exception 'Account non attivo.' using errcode = 'insufficient_privilege';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, device_name)
  values ((select auth.uid()), p_endpoint, p_p256dh, p_auth, left(coalesce(p_device_name, ''), 60))
  on conflict (endpoint) do update
  set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
      device_name = excluded.device_name, created_at = now();
end;
$$;

revoke all on function private.save_push_subscription(text, text, text, text) from public;
grant execute on function private.save_push_subscription(text, text, text, text) to authenticated;

create function public.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_device_name text default ''
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.save_push_subscription(p_endpoint, p_p256dh, p_auth, p_device_name);
$$;

revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Preferenze delle notifiche push. Senza riga valgono tutte accese.
-- ---------------------------------------------------------------------------
create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  chat_messages boolean not null default true,
  mentions_comments boolean not null default true,
  new_videos boolean not null default true,
  unlocked_modules boolean not null default true,
  updated_at timestamptz not null default now()
);

comment on table public.notification_preferences is
  'Quali notifiche arrivano come push, per utente. Senza riga arrivano tutte.';

alter table public.notification_preferences enable row level security;

create policy "notification_preferences: solo le proprie"
on public.notification_preferences for select
to authenticated
using (user_id = (select auth.uid()));

create policy "notification_preferences: inserisce le proprie"
on public.notification_preferences for insert
to authenticated
with check (user_id = (select auth.uid()) and (select private.is_active()));

create policy "notification_preferences: modifica le proprie"
on public.notification_preferences for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()) and (select private.is_active()));

revoke all on public.notification_preferences from anon, authenticated;
grant select on public.notification_preferences to authenticated;
grant insert (user_id, chat_messages, mentions_comments, new_videos, unlocked_modules, updated_at)
  on public.notification_preferences to authenticated;
-- Anche user_id: l'upsert lo riscrive uguale; la policy impedisce di cambiarlo.
grant update (user_id, chat_messages, mentions_comments, new_videos, unlocked_modules, updated_at)
  on public.notification_preferences to authenticated;

-- ---------------------------------------------------------------------------
-- Push da inviare: salta i tipi che l'utente ha spento. Le segnalazioni allo staff
-- (chat_report) arrivano sempre.
-- ---------------------------------------------------------------------------
create or replace function public.claim_pending_push(p_limit integer default 200)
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
  left join public.notification_preferences np on np.user_id = c.user_id
  where c.created_at > now() - interval '24 hours'
    and case c.type
      when 'chat_message' then coalesce(np.chat_messages, true)
      when 'mention' then coalesce(np.mentions_comments, true)
      when 'post_comment' then coalesce(np.mentions_comments, true)
      when 'new_video' then coalesce(np.new_videos, true)
      when 'module_unlocked' then coalesce(np.unlocked_modules, true)
      else true
    end;
$$;

revoke all on function public.claim_pending_push(integer) from public, anon, authenticated;
grant execute on function public.claim_pending_push(integer) to service_role;
