-- Tema dei moduli video: solo sui moduli principali, solo temi attivi, e il coach di
-- riferimento per tema. Gira dentro una transazione annullata: i dati locali non cambiano.
begin;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000002a1', 'admin.modulotema@coachframe.test'),
  ('00000000-0000-4000-8000-0000000002c1', 'coach.modulotema@coachframe.test'),
  ('00000000-0000-4000-8000-0000000002e1', 'cliente.modulotema@coachframe.test');
update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-0000000002a1';
update public.profiles set role = 'coach', first_name = 'Ciro', phone = '+393972000001'
where id = '00000000-0000-4000-8000-0000000002c1';

insert into public.topics (name, color) values ('Tema attivo', 'aqua');
insert into public.topics (name, color, archived) values ('Tema archiviato', 'rose', true);
create temp table t as
select
  (select id from public.topics where name = 'Tema attivo') as attivo,
  (select id from public.topics where name = 'Tema archiviato') as archiviato;
grant select on t to authenticated;

insert into public.clients (id, user_id, first_name, last_name, phone, account_status, phase) values
  ('00000000-0000-4000-8000-00000000e201', '00000000-0000-4000-8000-0000000002e1',
   'Elio', 'Prova', '+393972000002', 'active', 'in_progress');
insert into public.client_coaches (client_id, topic_id, coach_id)
select '00000000-0000-4000-8000-00000000e201', attivo, '00000000-0000-4000-8000-0000000002c1' from t;

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002a1", "role": "authenticated"}';

select lives_ok(
  $$insert into public.modules (id, title, topic_id)
    select '00000000-0000-4000-8000-00000000d201', 'Modulo con tema', attivo from t$$,
  'un modulo principale ha un tema attivo'
);

select lives_ok(
  $$insert into public.modules (id, parent_id, title)
    values ('00000000-0000-4000-8000-00000000d202', '00000000-0000-4000-8000-00000000d201', 'Sotto')$$,
  'un sottomodulo senza tema'
);

select throws_ok(
  $$update public.modules set topic_id = (select attivo from t)
    where id = '00000000-0000-4000-8000-00000000d202'$$,
  '23514',
  null,
  'un sottomodulo non ha un tema: prende quello del modulo'
);

select throws_ok(
  $$insert into public.modules (title, topic_id) select 'Archiviato', archiviato from t$$,
  'P0002',
  null,
  'un tema archiviato non si sceglie'
);

reset role;
update public.topics set archived = true where name = 'Tema attivo';
set local role authenticated;

select lives_ok(
  $$update public.modules set title = 'Modulo rinominato'
    where id = '00000000-0000-4000-8000-00000000d201'$$,
  'un modulo tiene il tema poi archiviato'
);

select throws_ok(
  $$update public.modules set topic_id = (select archiviato from t)
    where id = '00000000-0000-4000-8000-00000000d201'$$,
  'P0002',
  null,
  'non si passa a un altro tema archiviato'
);

select lives_ok(
  $$update public.modules set topic_id = null where id = '00000000-0000-4000-8000-00000000d201'$$,
  'il tema si toglie'
);

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002e1", "role": "authenticated"}';

select is(
  (select topic_id from public.my_coaches()),
  (select attivo from t),
  'il cliente legge l''id del tema dei suoi coach'
);

select * from finish();
rollback;
