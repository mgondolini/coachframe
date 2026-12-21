-- Notifiche push, nuovi video, modulo sbloccato e consenso privacy (NT-01…NT-03, NF-05).
-- Gira dentro una transazione annullata: i dati locali non cambiano.
begin;
select plan(20);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-0000000007c1', 'coach.push@coachframe.test', '{}'),
  ('00000000-0000-4000-8000-0000000007e1', 'ada.push@coachframe.test', '{"privacy_accepted": "true"}'),
  ('00000000-0000-4000-8000-0000000007e2', 'bea.push@coachframe.test', '{}'),
  ('00000000-0000-4000-8000-0000000007e3', 'ciro.push@coachframe.test', '{}');
update public.profiles set role = 'coach' where id = '00000000-0000-4000-8000-0000000007c1';

select isnt(
  (select privacy_accepted_at from public.profiles where id = '00000000-0000-4000-8000-0000000007e1'),
  null, 'il consenso dato alla registrazione si salva con la data'
);
select is(
  (select privacy_accepted_at from public.profiles where id = '00000000-0000-4000-8000-0000000007e2'),
  null, 'senza consenso la data resta vuota'
);

-- Ada ha il modulo sbloccato; Bea no; Ciro sì ma è in pausa.
insert into public.clients (id, user_id, first_name, last_name, phone, account_status, phase, phase_stopped_at) values
  ('00000000-0000-4000-8000-0000000008e1', '00000000-0000-4000-8000-0000000007e1', 'Ada', 'Push', '+393974000001', 'active', 'in_progress', null),
  ('00000000-0000-4000-8000-0000000008e2', '00000000-0000-4000-8000-0000000007e2', 'Bea', 'Push', '+393974000002', 'active', 'in_progress', null),
  ('00000000-0000-4000-8000-0000000008e3', '00000000-0000-4000-8000-0000000007e3', 'Ciro', 'Push', '+393974000003', 'active', 'paused', now() - interval '1 day');

insert into public.modules (id, title, topic_id) values
  ('00000000-0000-4000-8000-0000000009a1', 'Modulo push', (select id from public.topics order by position limit 1));
insert into public.modules (id, parent_id, title) values
  ('00000000-0000-4000-8000-0000000009a2', '00000000-0000-4000-8000-0000000009a1', 'Sotto push');
insert into public.videos (id, module_id, title, youtube_id, status) values
  ('00000000-0000-4000-8000-0000000009b1', '00000000-0000-4000-8000-0000000009a2', 'Video pubblicato', 'aaaaaaaaaaa', 'published'),
  ('00000000-0000-4000-8000-0000000009b2', '00000000-0000-4000-8000-0000000009a2', 'Bozza', 'bbbbbbbbbbb', 'draft');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000007c1", "role": "authenticated"}';

select is(
  public.set_module_access('00000000-0000-4000-8000-0000000008e1', '00000000-0000-4000-8000-0000000009a1', true),
  1, 'lo staff sblocca il modulo ad Ada'
);
select public.set_module_access('00000000-0000-4000-8000-0000000008e3', '00000000-0000-4000-8000-0000000009a1', true);

reset role;
select is(
  (select link from public.notifications
   where user_id = '00000000-0000-4000-8000-0000000007e1' and type = 'module_unlocked'),
  'video/00000000-0000-4000-8000-0000000009a1',
  'Ada riceve "modulo sbloccato" con il link al modulo'
);
set local role authenticated;

select is(
  public.module_audience_count('00000000-0000-4000-8000-0000000009a2'),
  1, 'il conteggio dei clienti che vedono il sottomodulo esclude chi è bloccato o in pausa'
);
select is(
  public.notify_new_video('00000000-0000-4000-8000-0000000009b1'),
  1, '"Avvisa i clienti" avvisa solo chi vede il modulo'
);
select throws_ok(
  $$select public.notify_new_video('00000000-0000-4000-8000-0000000009b2')$$,
  'P0002', null, 'una bozza non si annuncia'
);

reset role;
select is(
  (select count(*)::integer from public.notifications
   where type = 'new_video' and link = 'video/guarda/00000000-0000-4000-8000-0000000009b1'),
  1, 'una sola notifica "nuovo video", ad Ada'
);
set local role authenticated;

-- Un cliente non annuncia video e non conta i clienti.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000007e2", "role": "authenticated"}';
select throws_ok(
  $$select public.notify_new_video('00000000-0000-4000-8000-0000000009b1')$$,
  '42501', null, 'un cliente non annuncia un video'
);
select throws_ok(
  $$select public.module_audience_count('00000000-0000-4000-8000-0000000009a1')$$,
  '42501', null, 'un cliente non conta i clienti di un modulo'
);

-- Iscrizioni push: ognuno salva e vede solo le proprie.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000007e1", "role": "authenticated"}';
select lives_ok(
  $$select public.save_push_subscription('https://push.example.com/ada', 'chiave', 'segreto')$$,
  'Ada attiva le push su questo dispositivo'
);
select throws_ok(
  $$insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
    values ('00000000-0000-4000-8000-0000000007e2', 'https://push.example.com/finta', 'x', 'y')$$,
  '42501', null, 'nessuno scrive direttamente nella tabella'
);
select throws_ok(
  $$select public.save_push_subscription('http://push.example.com/insicuro', 'x', 'y')$$,
  '23514', null, 'solo indirizzi https'
);

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000007e2", "role": "authenticated"}';
select is(
  (select count(*)::integer from public.push_subscriptions), 0,
  'Bea non vede il dispositivo di Ada'
);
select public.delete_push_subscription('https://push.example.com/ada');
reset role;
select is(
  (select count(*)::integer from public.push_subscriptions where endpoint = 'https://push.example.com/ada'),
  1, 'Bea non può togliere il dispositivo di Ada'
);
set local role authenticated;

-- Stesso browser, altro account: il dispositivo passa a Bea.
select public.save_push_subscription('https://push.example.com/ada', 'chiave2', 'segreto2');
reset role;
select is(
  (select user_id from public.push_subscriptions where endpoint = 'https://push.example.com/ada'),
  '00000000-0000-4000-8000-0000000007e2'::uuid,
  'il dispositivo riattivato da un altro account passa a quell''account'
);
update public.push_subscriptions set user_id = '00000000-0000-4000-8000-0000000007e1';

-- Invio: solo con la secret key, una volta sola, mai il testo.
set local role authenticated;
select throws_ok(
  $$select * from public.claim_pending_push(10)$$,
  '42501', null, 'un utente non legge le push da inviare'
);
set local role service_role;
select is(
  (select count(*)::integer from public.claim_pending_push(500)
   where endpoint = 'https://push.example.com/ada'),
  2, 'le due notifiche di Ada vanno al suo dispositivo'
);
select is(
  (select count(*)::integer from public.claim_pending_push(500)
   where endpoint = 'https://push.example.com/ada'),
  0, 'una push si invia una volta sola'
);
reset role;
select is(
  (select count(*)::integer from public.notifications where pushed_at is null), 0,
  'tutte le notifiche risultano inviate'
);

select * from finish();
rollback;
