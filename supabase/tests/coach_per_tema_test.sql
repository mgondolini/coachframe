-- Coach di riferimento per tema (ST-05, ST-06, S-03): vincolo, permessi, storico e passaggio
-- dei dati. Gira dentro una transazione annullata: i dati locali non cambiano.
begin;
select plan(14);

-- Persone e dati di prova.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin.pgtap@coachframe.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'coach1.pgtap@coachframe.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'coach2.pgtap@coachframe.test'),
  ('00000000-0000-4000-8000-0000000000e1', 'cliente.pgtap@coachframe.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'altro.pgtap@coachframe.test');
update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set role = 'coach'
where id in ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c2');

insert into public.clients (id, user_id, first_name, last_name, phone) values
  ('00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-0000000000e1',
   'Mario', 'Prova', '+393980000001'),
  ('00000000-0000-4000-8000-00000000c002', '00000000-0000-4000-8000-0000000000e2',
   'Anna', 'Prova', '+393980000002');

create temp table t as
select
  (select id from public.topics where name = 'Marketing') as marketing,
  (select id from public.topics where name = 'Vendite') as vendite;
grant select on t to authenticated;

-- Un coach per cliente e tema; lo stesso coach può esserlo per più temi.
insert into public.client_coaches (client_id, topic_id, coach_id)
select '00000000-0000-4000-8000-00000000c001', marketing, '00000000-0000-4000-8000-0000000000c1' from t;
select lives_ok(
  $$insert into public.client_coaches (client_id, topic_id, coach_id)
    select '00000000-0000-4000-8000-00000000c001', vendite, '00000000-0000-4000-8000-0000000000c1' from t$$,
  'lo stesso coach è di riferimento per due temi dello stesso cliente'
);
select throws_ok(
  $$insert into public.client_coaches (client_id, topic_id, coach_id)
    select '00000000-0000-4000-8000-00000000c001', marketing, '00000000-0000-4000-8000-0000000000c2' from t$$,
  '23505', null,
  'un secondo coach per lo stesso cliente e tema viene rifiutato'
);
select throws_ok(
  $$insert into public.client_coaches (client_id, topic_id, coach_id)
    select '00000000-0000-4000-8000-00000000c002', marketing, '00000000-0000-4000-8000-0000000000e1' from t$$,
  '23514', null,
  'il coach di riferimento deve essere una persona dello staff'
);

-- Un coach non admin non cambia i coach di riferimento.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000c2", "role": "authenticated"}';
select throws_ok(
  $$select public.set_client_coach('00000000-0000-4000-8000-00000000c001',
    (select vendite from t), '00000000-0000-4000-8000-0000000000c2')$$,
  '42501', null,
  'un coach non admin non usa set_client_coach'
);
select lives_ok(
  $$delete from public.client_coaches where client_id = '00000000-0000-4000-8000-00000000c001'$$,
  'il delete di un coach non admin non dà errore...'
);
select is(
  (select count(*) from public.client_coaches where client_id = '00000000-0000-4000-8000-00000000c001')::int,
  2,
  '...ma la RLS non toglie nulla, e lo staff legge le due righe'
);

-- L'admin cambia il coach di Vendite: la riga cambia e lo storico lo registra.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}';
select lives_ok(
  $$select public.set_client_coach('00000000-0000-4000-8000-00000000c001',
    (select vendite from t), '00000000-0000-4000-8000-0000000000c2')$$,
  'l''admin cambia il coach di un tema'
);
select is(
  (select coach_id from public.client_coaches cc, t
   where cc.client_id = '00000000-0000-4000-8000-00000000c001' and cc.topic_id = t.vendite),
  '00000000-0000-4000-8000-0000000000c2'::uuid,
  'Vendite ora ha il nuovo coach'
);
select is(
  (select details ->> 'topic' from public.client_events
   where client_id = '00000000-0000-4000-8000-00000000c001' and type = 'coach_changed'
   order by created_at desc limit 1),
  'Vendite',
  'il cambio va nello storico con il nome del tema'
);
select lives_ok(
  $$select public.remove_client_coach('00000000-0000-4000-8000-00000000c001', (select marketing from t))$$,
  'l''admin toglie il coach di un tema'
);
select is(
  (select count(*) from public.client_events
   where client_id = '00000000-0000-4000-8000-00000000c001' and type = 'coach_changed'
     and details -> 'to' = 'null'::jsonb)::int,
  1,
  'anche la rimozione va nello storico'
);

-- Il cliente legge solo le proprie righe, e i suoi coach tramite my_coaches.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000e1", "role": "authenticated"}';
select is(
  (select count(*) from public.client_coaches)::int,
  1,
  'il cliente vede solo la propria riga (Vendite)'
);
select is(
  (select topic_name from public.my_coaches()),
  'Vendite',
  'my_coaches restituisce tema e coach del cliente'
);

-- ST-06: un coach ancora di riferimento non si disattiva (la funzione la chiama il server).
reset role;
select throws_ok(
  $$select public.set_staff_disabled('00000000-0000-4000-8000-0000000000c2', true,
    '00000000-0000-4000-8000-0000000000a1')$$,
  'P0001', null,
  'un coach ancora di riferimento non si disattiva'
);

select * from finish();
rollback;
