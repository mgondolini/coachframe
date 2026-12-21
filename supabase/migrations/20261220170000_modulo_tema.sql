-- Tema dei moduli video: un tema facoltativo per ogni modulo principale. I sottomoduli e i
-- video prendono quello del loro modulo. Aggiunta non prevista da A-09, decisa con l'admin:
-- il tema sceglie anche il coach di riferimento da contattare per sbloccare il modulo (V-03).

alter table public.modules
  add column topic_id uuid references public.topics (id) on delete set null,
  add constraint modules_topic_only_root check (topic_id is null or parent_id is null);

comment on column public.modules.topic_id is
  'Tema del modulo principale; i sottomoduli lo prendono dal genitore.';

create index modules_topic_id_idx on public.modules (topic_id);

-- Si sceglie solo un tema attivo. Un modulo che ha già un tema poi archiviato lo tiene.
create function private.check_module_topic()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.topic_id is not null
    and (tg_op = 'INSERT' or new.topic_id is distinct from old.topic_id)
    and not exists (select 1 from public.topics where id = new.topic_id and not archived) then
    raise exception 'Tema non disponibile.' using errcode = 'no_data_found', hint = 'topic';
  end if;
  return new;
end;
$$;

revoke all on function private.check_module_topic() from public;

create trigger modules_check_topic
before insert or update of topic_id on public.modules
for each row execute function private.check_module_topic();

-- Coach di riferimento del cliente: in più l'id del tema, per il coach del tema del modulo.
drop function public.my_coaches();
drop function private.my_coaches();

create function private.my_coaches()
returns table (
  topic_id uuid,
  topic_name text,
  topic_color text,
  first_name text,
  last_name text,
  avatar_path text,
  phone text
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.name, t.color, p.first_name, p.last_name, p.avatar_path, p.phone
  from public.clients c
  join public.client_coaches cc on cc.client_id = c.id
  join public.topics t on t.id = cc.topic_id
  join public.profiles p on p.id = cc.coach_id
  where c.user_id = (select auth.uid()) and (select private.is_active())
  order by t.position, t.name;
$$;

revoke all on function private.my_coaches() from public;
grant execute on function private.my_coaches() to authenticated;

create function public.my_coaches()
returns table (
  topic_id uuid,
  topic_name text,
  topic_color text,
  first_name text,
  last_name text,
  avatar_path text,
  phone text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.my_coaches();
$$;

revoke all on function public.my_coaches() from public, anon;
grant execute on function public.my_coaches() to authenticated;
