-- Chat (C-01, C-02, C-03, S-05, ST-03): solo i membri leggono, senza eccezioni per lo staff.
-- Gira dentro una transazione annullata: i dati locali non cambiano.
begin;
select plan(31);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000002a1', 'admin.chat@coachframe.test'),
  ('00000000-0000-4000-8000-0000000002c1', 'coach.chat@coachframe.test'),
  ('00000000-0000-4000-8000-0000000002e1', 'elio.chat@coachframe.test'),
  ('00000000-0000-4000-8000-0000000002e2', 'pia.chat@coachframe.test'),
  ('00000000-0000-4000-8000-0000000002e3', 'ugo.chat@coachframe.test'),
  ('00000000-0000-4000-8000-0000000002e4', 'ivo.chat@coachframe.test');
update public.profiles set role = 'admin', first_name = 'Ada', last_name = 'Admin'
where id = '00000000-0000-4000-8000-0000000002a1';
update public.profiles set role = 'coach', first_name = 'Ciro', last_name = 'Coach'
where id = '00000000-0000-4000-8000-0000000002c1';
update public.profiles set first_name = 'Elio', last_name = 'Chat'
where id = '00000000-0000-4000-8000-0000000002e1';
update public.profiles set first_name = 'Pia', last_name = 'Chat'
where id = '00000000-0000-4000-8000-0000000002e2';
update public.profiles set first_name = 'Ugo', last_name = 'Chat'
where id = '00000000-0000-4000-8000-0000000002e3';
update public.profiles set first_name = 'Ivo', last_name = 'Chat'
where id = '00000000-0000-4000-8000-0000000002e4';

insert into public.clients (id, user_id, first_name, last_name, phone, account_status, phase, phase_stopped_at) values
  ('00000000-0000-4000-8000-0000000003e1', '00000000-0000-4000-8000-0000000002e1', 'Elio', 'Chat', '+393972000001', 'active', 'in_progress', null),
  ('00000000-0000-4000-8000-0000000003e2', '00000000-0000-4000-8000-0000000002e2', 'Pia', 'Chat', '+393972000002', 'active', 'paused', now()),
  ('00000000-0000-4000-8000-0000000003e3', '00000000-0000-4000-8000-0000000002e3', 'Ugo', 'Chat', '+393972000003', 'active', 'in_progress', null),
  ('00000000-0000-4000-8000-0000000003e4', null, 'Ivo', 'Chat', '+393972000004', 'invited', null, null);

create temp table t as select (select id from public.topics order by position limit 1) as topic,
  (select name from public.topics order by position limit 1) as topic_name;
create temp table ids (name text primary key, id uuid);
grant select on t to authenticated;
grant select, insert, update on ids to authenticated;

insert into public.client_coaches (client_id, topic_id, coach_id)
select c, (select topic from t), '00000000-0000-4000-8000-0000000002c1'
from unnest(array[
  '00000000-0000-4000-8000-0000000003e1', '00000000-0000-4000-8000-0000000003e2',
  '00000000-0000-4000-8000-0000000003e4'
]::uuid[]) as c;

insert into ids
select 'coach_elio', id from public.conversations
where client_id = '00000000-0000-4000-8000-0000000003e1';
insert into ids
select 'coach_pia', id from public.conversations
where client_id = '00000000-0000-4000-8000-0000000003e2';

select is(
  (select array_agg(user_id::text order by user_id) from public.conversation_members
   where conversation_id = (select id from ids where name = 'coach_elio')),
  array['00000000-0000-4000-8000-0000000002c1', '00000000-0000-4000-8000-0000000002e1'],
  'il coach di riferimento ha la chat con il cliente attivo'
);

select is(
  (select count(*)::integer from public.conversations where client_id = '00000000-0000-4000-8000-0000000003e4'),
  0,
  'nessuna chat finché il cliente non ha l''account'
);

update public.clients set user_id = '00000000-0000-4000-8000-0000000002e4', account_status = 'active',
  phase = 'in_progress'
where id = '00000000-0000-4000-8000-0000000003e4';

select is(
  (select count(*)::integer from public.conversations where client_id = '00000000-0000-4000-8000-0000000003e4'),
  1,
  'la chat coach nasce all''attivazione dell''account'
);

-- Una chat diretta tra Pia e Ugo di quando Pia era In percorso.
insert into public.conversations (id, type, direct_key) values (
  '00000000-0000-4000-8000-0000000004d1', 'direct',
  '00000000-0000-4000-8000-0000000002e2:00000000-0000-4000-8000-0000000002e3'
);
insert into public.conversation_members (conversation_id, user_id) values
  ('00000000-0000-4000-8000-0000000004d1', '00000000-0000-4000-8000-0000000002e2'),
  ('00000000-0000-4000-8000-0000000004d1', '00000000-0000-4000-8000-0000000002e3');

-- Elio: la chat coach con nome e tema, poi una chat diretta con Ugo.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002e1", "role": "authenticated"}';

select is(
  (select peer_first_name || ' ' || array_to_string(topic_names, ',') from public.my_conversations()
   where type = 'coach'),
  'Ciro ' || (select topic_name from t),
  'la chat coach mostra il coach e i temi'
);

select is(
  public.start_direct_chat('00000000-0000-4000-8000-0000000002c1'),
  (select id from ids where name = 'coach_elio'),
  'con il proprio coach di riferimento si riapre la chat coach'
);

insert into ids values ('direct', public.start_direct_chat('00000000-0000-4000-8000-0000000002e3'));

select is(
  public.start_direct_chat('00000000-0000-4000-8000-0000000002e3'),
  (select id from ids where name = 'direct'),
  'una sola chat diretta per coppia'
);

select is(
  (select conversation_id from public.chat_candidates('ugo')),
  (select id from ids where name = 'direct'),
  '"Nuova chat" indica la chat che c''è già'
);

select lives_ok(
  $$insert into public.messages (conversation_id, body) values ((select id from ids where name = 'direct'), 'Ciao Ugo')$$,
  'un membro scrive nella chat diretta'
);

select throws_ok(
  $$insert into public.messages (conversation_id, sender_id, body)
    values ((select id from ids where name = 'direct'), '00000000-0000-4000-8000-0000000002e3', 'Finto')$$,
  '42501',
  null,
  'non si scrive a nome di un altro'
);

select throws_ok(
  $$insert into public.messages (conversation_id, body) values ((select id from ids where name = 'direct'), repeat('a', 2001))$$,
  '23514',
  null,
  'al massimo 2.000 caratteri'
);

select throws_ok(
  $$insert into public.messages (conversation_id, body) values ('00000000-0000-4000-8000-0000000004d1', 'Intruso')$$,
  '42501',
  null,
  'chi non è membro non scrive'
);

select throws_ok(
  $$select public.create_group_chat('group', 'Gruppo di Elio')$$,
  '42501',
  null,
  'un cliente non crea gruppi'
);

-- Lo staff non legge le chat dirette tra partecipanti (C-02, S-05).
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002a1", "role": "authenticated"}';

select is(
  (select count(*)::integer from public.messages where conversation_id = (select id from ids where name = 'direct')),
  0,
  'l''admin non legge i messaggi di una chat diretta'
);

select is(
  (select count(*)::integer from public.conversations where id = (select id from ids where name = 'direct')),
  0,
  'l''admin non vede la chat diretta'
);

select is(
  (select count(*)::integer from public.chat_messages((select id from ids where name = 'direct'))),
  0,
  'nemmeno dalla funzione dei messaggi'
);

select is(
  (select count(*)::integer from public.conversations where id = (select id from ids where name = 'coach_elio')),
  0,
  'l''admin non legge la chat coach di un altro coach'
);

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002c1", "role": "authenticated"}';

select is(
  (select count(*)::integer from public.messages where conversation_id = (select id from ids where name = 'direct')),
  0,
  'il coach non legge i messaggi di una chat diretta'
);

-- Annunci: li crea lo staff, ci scrive solo lo staff.
insert into ids values ('announcements', public.create_group_chat(
  'announcements', 'Annunci',
  array['00000000-0000-4000-8000-0000000002e1', '00000000-0000-4000-8000-0000000002e3']::uuid[]
));

select is(
  (select count(*)::integer from public.conversation_members where conversation_id = (select id from ids where name = 'announcements')),
  3,
  'negli annunci ci sono lo staff che li crea e i membri scelti'
);

select lives_ok(
  $$insert into public.messages (conversation_id, body) values ((select id from ids where name = 'announcements'), 'Benvenuti')$$,
  'lo staff scrive negli annunci'
);

-- Ugo: legge, ha due messaggi da leggere, non scrive negli annunci.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002e3", "role": "authenticated"}';

select is(public.chat_unread_count(), 2, 'i messaggi da leggere si contano');

select is(
  (select read_only_reason from public.my_conversations((select id from ids where name = 'announcements'))),
  'announcements',
  'negli annunci il cliente è in sola lettura'
);

select throws_ok(
  $$insert into public.messages (conversation_id, body) values ((select id from ids where name = 'announcements'), 'Grazie')$$,
  '42501',
  null,
  'negli annunci scrive solo lo staff'
);

select public.mark_conversation_read((select id from ids where name = 'direct'));

select is(public.chat_unread_count(), 1, 'una chat letta non conta più');

select is(
  (select last_sender_first_name || ': ' || last_body from public.my_conversations((select id from ids where name = 'direct'))),
  'Elio: Ciao Ugo',
  'l''elenco mostra l''ultimo messaggio'
);

-- Pia, In pausa: scrive con il coach di riferimento, le altre chat sono in sola lettura.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002e2", "role": "authenticated"}';

select lives_ok(
  $$insert into public.messages (conversation_id, body) values ((select id from ids where name = 'coach_pia'), 'Ciao Ciro')$$,
  'un cliente in pausa scrive al coach di riferimento'
);

select throws_ok(
  $$insert into public.messages (conversation_id, body) values ('00000000-0000-4000-8000-0000000004d1', 'Ciao Ugo')$$,
  '42501',
  null,
  'le altre chat di un cliente in pausa sono in sola lettura'
);

select throws_ok(
  $$select public.start_direct_chat('00000000-0000-4000-8000-0000000002e3')$$,
  '42501',
  null,
  'un cliente in pausa non apre nuove chat'
);

-- Allegati: il file deve esserci, tipo e dimensione vengono dallo storage.
set local role postgres;
insert into storage.objects (bucket_id, name, metadata)
select 'chat-attachments', id::text || '/00000000-0000-4000-8000-0000000002e1/prova.pdf',
  '{"mimetype": "application/pdf", "size": 1234}'::jsonb
from ids where name = 'direct';
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002e1", "role": "authenticated"}';

select throws_ok(
  $$insert into public.messages (conversation_id, attachment_path, attachment_name)
    values ((select id from ids where name = 'direct'),
      (select id from ids where name = 'direct')::text || '/00000000-0000-4000-8000-0000000002e1/manca.pdf', 'manca.pdf')$$,
  '23514',
  null,
  'un allegato che non è stato caricato si rifiuta'
);

insert into public.messages (conversation_id, attachment_path, attachment_name)
select id, id::text || '/00000000-0000-4000-8000-0000000002e1/prova.pdf', 'prova.pdf'
from ids where name = 'direct';

select is(
  (select attachment_type || ' ' || attachment_size from public.messages where attachment_name = 'prova.pdf'),
  'application/pdf 1234',
  'tipo e dimensione dell''allegato vengono dallo storage'
);

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002a1", "role": "authenticated"}';

select is(
  (select count(*)::integer from storage.objects where bucket_id = 'chat-attachments'
   and name like (select id from ids where name = 'direct')::text || '/%'),
  0,
  'chi non è membro non legge gli allegati'
);

-- Un coach tolto dal riferimento: la chat resta nello storico, in sola lettura.
set local role postgres;
delete from public.client_coaches where client_id = '00000000-0000-4000-8000-0000000003e1';
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000002e1", "role": "authenticated"}';

select is(
  (select read_only_reason from public.my_conversations((select id from ids where name = 'coach_elio'))),
  'former_coach',
  'la chat con un coach non più di riferimento resta in sola lettura'
);

select * from finish();
rollback;
