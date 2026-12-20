-- Chat, seconda parte (C-04…C-06, NT-01, NT-03, H-01): canali Realtime, notifiche,
-- silenziamento, segnalazioni, ricerca e ultimo messaggio dei coach.
-- Gira dentro una transazione annullata: i dati locali non cambiano.
begin;
select plan(20);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000005c1', 'coach.live@coachframe.test'),
  ('00000000-0000-4000-8000-0000000005c2', 'altro.live@coachframe.test'),
  ('00000000-0000-4000-8000-0000000005e1', 'elio.live@coachframe.test'),
  ('00000000-0000-4000-8000-0000000005e2', 'ugo.live@coachframe.test');
update public.profiles set role = 'coach', first_name = 'Ciro', last_name = 'Live'
where id = '00000000-0000-4000-8000-0000000005c1';
update public.profiles set role = 'coach', first_name = 'Olga', last_name = 'Live'
where id = '00000000-0000-4000-8000-0000000005c2';
update public.profiles set first_name = 'Elio', last_name = 'Live'
where id = '00000000-0000-4000-8000-0000000005e1';
update public.profiles set first_name = 'Ugo', last_name = 'Live'
where id = '00000000-0000-4000-8000-0000000005e2';

insert into public.clients (id, user_id, first_name, last_name, phone, account_status, phase) values
  ('00000000-0000-4000-8000-0000000006e1', '00000000-0000-4000-8000-0000000005e1', 'Elio', 'Live', '+393973000001', 'active', 'in_progress'),
  ('00000000-0000-4000-8000-0000000006e2', '00000000-0000-4000-8000-0000000005e2', 'Ugo', 'Live', '+393973000002', 'active', 'in_progress');

insert into public.client_coaches (client_id, topic_id, coach_id)
select '00000000-0000-4000-8000-0000000006e1', (select id from public.topics order by position limit 1),
  '00000000-0000-4000-8000-0000000005c1';

create temp table ids (name text primary key, id uuid);
grant select, insert on ids to authenticated;
insert into ids select 'coach', id from public.conversations
where client_id = '00000000-0000-4000-8000-0000000006e1';

-- Elio apre una chat diretta con Ugo e scrive.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000005e1", "role": "authenticated"}';

insert into ids values ('direct', public.start_direct_chat('00000000-0000-4000-8000-0000000005e2'));
insert into public.messages (conversation_id, body)
select id, 'Ciao Ugo, segreto' from ids where name = 'direct';
insert into public.messages (conversation_id, body)
select id, 'Ancora io' from ids where name = 'direct';

select ok(
  private.realtime_topic_allowed('chat:' || (select id from ids where name = 'direct')::text),
  'un membro entra nel canale della sua chat'
);
select ok(private.realtime_topic_allowed('online'), 'un account attivo entra nel canale online');
select ok(not private.realtime_topic_allowed('altro'), 'gli altri canali sono chiusi');

select is(
  (select count(*)::integer from public.notifications),
  0,
  'chi scrive non riceve la notifica del proprio messaggio'
);

-- Ugo: una sola notifica per la chat, senza testo; aprendo la chat si legge.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000005e2", "role": "authenticated"}';

select is(
  (select array_agg(type::text || ' ' || link) from public.notifications),
  array['chat_message chat/' || (select id from ids where name = 'direct')::text],
  'una notifica per chat, con tipo e link soltanto'
);

select is(
  (select array_agg(x.body) from public.search_chat_messages('segreto') x),
  array['Ciao Ugo, segreto'],
  'la ricerca trova il messaggio nelle proprie chat'
);

select public.mark_conversation_read((select id from ids where name = 'direct'));

select is(
  (select count(*)::integer from public.notifications where read_at is null),
  0,
  'aprendo la chat si legge anche la notifica'
);

select public.set_conversation_muted((select id from ids where name = 'direct'), true);

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000005e1", "role": "authenticated"}';
insert into public.messages (conversation_id, body)
select id, 'Ci sei?' from ids where name = 'direct';

select isnt(
  (select peer_last_read_at from public.my_conversations((select id from ids where name = 'direct'))),
  null,
  'chi scrive sa quando l''altra persona ha letto'
);

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000005e2", "role": "authenticated"}';

select is(
  (select count(*)::integer from public.notifications where read_at is null),
  0,
  'una chat silenziata non manda notifiche'
);

select is(public.chat_unread_count(), 0, 'una chat silenziata non conta nel badge del menu');

select is(
  (select unread_count from public.my_conversations((select id from ids where name = 'direct'))),
  1,
  'nell''elenco la chat silenziata ha comunque i suoi da leggere'
);

-- Un coach non legge la chat diretta tra due clienti, nemmeno dall'API.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000005c1", "role": "authenticated"}';

select ok(
  not private.realtime_topic_allowed('chat:' || (select id from ids where name = 'direct')::text),
  'un coach non entra nel canale di una chat diretta'
);
select is(
  (select count(*)::integer from public.search_chat_messages('segreto')),
  0,
  'la ricerca del coach non trova i messaggi delle chat dirette'
);
select is(
  (select count(*)::integer from public.messages where body like '%segreto%'),
  0,
  'il coach non legge i messaggi della chat diretta'
);

-- Il coach scrive al cliente: è l'ultimo messaggio dei coach nella Home di Elio.
insert into public.messages (conversation_id, body)
select id, 'Ciao Elio, come va?' from ids where name = 'coach';

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000005e1", "role": "authenticated"}';

select is(
  (select m.body from public.latest_coach_message() x join public.messages m on m.id = x.message_id),
  'Ciao Elio, come va?',
  'la Home mostra l''ultimo messaggio di un coach di riferimento'
);

-- Segnalazione: lo staff riceve la notifica e la vede, il cliente vede solo la propria.
select lives_ok(
  $$select public.report_conversation((select id from ids where name = 'direct'), 'Messaggi fuori luogo')$$,
  'un membro segnala la chat allo staff'
);
select public.report_conversation((select id from ids where name = 'direct'), 'Di nuovo');

select is(
  (select count(*)::integer from public.chat_reports),
  1,
  'una sola segnalazione aperta per persona e chat'
);

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000005c2", "role": "authenticated"}';

select is(
  (select reason || ' ' || jsonb_array_length(members) from public.chat_report_list()
   where conversation_id = (select id from ids where name = 'direct')),
  'Di nuovo 2',
  'lo staff vede motivo e membri della chat segnalata'
);

select is(
  (select count(*)::integer from public.notifications where type = 'chat_report'),
  1,
  'lo staff riceve la notifica della segnalazione'
);

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000005e2", "role": "authenticated"}';

select is(
  (select count(*)::integer from public.chat_report_list()),
  0,
  'un cliente non vede l''elenco delle segnalazioni'
);

select * from finish();
rollback;
