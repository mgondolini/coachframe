-- Area Video del cliente (V-01…V-08, H-01) e cellulare dello staff.
-- Le letture del cliente passano dalla RLS di videos (has_module_access): titoli e id dei
-- video dei moduli bloccati non escono dal database.

-- ---------------------------------------------------------------------------
-- Cellulare dello staff: serve al link "Chiedi alla coach" su WhatsApp. Facoltativo.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column phone text check (phone ~ '^\+[1-9][0-9]{6,14}$');

comment on column public.profiles.phone is
  'Cellulare dello staff (formato internazionale), per i link WhatsApp dei clienti.';

grant update (phone) on public.profiles to authenticated;

-- Le coach già registrate prendono il cellulare dal loro ultimo invito usato.
update public.profiles p
set phone = i.phone
from (
  select distinct on (user_id) user_id, phone
  from public.staff_invites
  where user_id is not null and used_at is not null
  order by user_id, used_at desc
) i
where i.user_id = p.id and p.phone is null and p.role in ('admin', 'coach');

-- Alla registrazione dal link anche il cellulare viene dall'invito.
create or replace function public.activate_staff_invite(
  p_token_hash text,
  p_user_id uuid,
  p_first_name text,
  p_last_name text,
  p_avatar_path text
)
returns public.user_role
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_invite record;
begin
  select id, role, phone into v_invite
  from public.staff_invites
  where token_hash = p_token_hash
    and used_at is null
    and revoked_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Invito non valido.' using errcode = 'P0001';
  end if;

  update public.staff_invites set used_at = now(), user_id = p_user_id where id = v_invite.id;

  -- Il profilo appena creato dal trigger su auth.users ha sempre il ruolo client.
  update public.profiles
  set role = v_invite.role,
      first_name = p_first_name,
      last_name = p_last_name,
      avatar_path = p_avatar_path,
      phone = v_invite.phone
  where id = p_user_id and role = 'client'
    and not exists (select 1 from public.clients c where c.user_id = p_user_id);

  if not found then
    raise exception 'Profilo del nuovo utente non trovato.' using errcode = 'P0001';
  end if;

  return v_invite.role;
end;
$$;

-- ---------------------------------------------------------------------------
-- Coach di riferimento del cliente che chiede: nome e cellulare, nient'altro.
-- ---------------------------------------------------------------------------
create function private.my_coach_contact()
returns table (first_name text, last_name text, phone text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.first_name, p.last_name, p.phone
  from public.clients c
  join public.profiles p on p.id = c.coach_id
  where c.user_id = (select auth.uid()) and (select private.is_active());
$$;

revoke all on function private.my_coach_contact() from public;
grant execute on function private.my_coach_contact() to authenticated;

create function public.my_coach_contact()
returns table (first_name text, last_name text, phone text)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.my_coach_contact();
$$;

revoke all on function public.my_coach_contact() from public, anon;
grant execute on function public.my_coach_contact() to authenticated;

-- ---------------------------------------------------------------------------
-- Avanzamento (V-06): apertura, ultima posizione e completamento oltre il 90%.
-- Solo il cliente stesso e solo per i video che può vedere. Un video completato resta tale.
-- La durata la conosce il player: si salva la prima volta che manca.
-- ---------------------------------------------------------------------------
create function private.save_video_progress(
  p_video_id uuid,
  p_position integer,
  p_duration integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid;
  v_video record;
  v_duration integer;
  v_completed boolean;
begin
  select id into v_client_id
  from public.clients
  where user_id = (select auth.uid()) and (select private.is_active());
  if not found then
    raise exception 'Operazione riservata ai clienti.' using errcode = 'insufficient_privilege';
  end if;

  select id, module_id, published_at, duration_seconds into v_video
  from public.videos
  where id = p_video_id and status = 'published';
  if not found or not private.has_module_access(v_video.module_id, v_video.published_at) then
    raise exception 'Video non trovato.' using errcode = 'no_data_found';
  end if;

  -- Durata plausibile tra 1 secondo e 12 ore; altrimenti non si usa.
  v_duration := case when p_duration between 1 and 43200 then p_duration end;
  if v_video.duration_seconds is null and v_duration is not null then
    update public.videos set duration_seconds = v_duration where id = v_video.id;
  end if;
  v_duration := coalesce(v_video.duration_seconds, v_duration);

  v_completed := p_position is not null and v_duration is not null
    and p_position >= 0.9 * v_duration;

  insert into public.video_views (client_id, video_id, last_position_seconds, completed)
  values (v_client_id, v_video.id, greatest(coalesce(p_position, 0), 0), v_completed)
  on conflict (client_id, video_id) do update
  set last_position_seconds = case
        when p_position is null then public.video_views.last_position_seconds
        else greatest(p_position, 0)
      end,
      completed = public.video_views.completed or excluded.completed,
      updated_at = now();
end;
$$;

revoke all on function private.save_video_progress(uuid, integer, integer) from public;
grant execute on function private.save_video_progress(uuid, integer, integer) to authenticated;

create function public.save_video_progress(
  p_video_id uuid,
  p_position integer default null,
  p_duration integer default null
)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.save_video_progress(p_video_id, p_position, p_duration);
$$;

revoke all on function public.save_video_progress(uuid, integer, integer) from public, anon;
grant execute on function public.save_video_progress(uuid, integer, integer) to authenticated;

-- "Continua a guardare" e "Nuovi video" cercano tra le aperture più recenti.
create index video_views_client_updated_idx on public.video_views (client_id, updated_at desc);
