-- Bacheca, interazioni (B-04, B-05, NT-01, NT-03, S-04): commenti di un livello, Mi piace,
-- menzioni e notifiche. Gira dentro una transazione annullata: i dati locali non cambiano.
begin;
select plan(26);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000001c1', 'coach.interazioni@coachframe.test'),
  ('00000000-0000-4000-8000-0000000001e1', 'elio.interazioni@coachframe.test'),
  ('00000000-0000-4000-8000-0000000001e2', 'pia.interazioni@coachframe.test'),
  ('00000000-0000-4000-8000-0000000001e3', 'ugo.interazioni@coachframe.test');
update public.profiles set role = 'coach', first_name = 'Ciro', last_name = 'Coach'
where id = '00000000-0000-4000-8000-0000000001c1';
update public.profiles set first_name = 'Elio', last_name = 'Prova'
where id = '00000000-0000-4000-8000-0000000001e1';
update public.profiles set first_name = 'Pia', last_name = 'Pausa'
where id = '00000000-0000-4000-8000-0000000001e2';
update public.profiles set first_name = 'Ugo', last_name = 'Uno'
where id = '00000000-0000-4000-8000-0000000001e3';

-- Solo i dati di questo test: i post già presenti nel database locale non contano.
delete from public.posts;

insert into public.clients (user_id, first_name, last_name, phone, account_status, phase, phase_stopped_at) values
  ('00000000-0000-4000-8000-0000000001e1', 'Elio', 'Prova', '+393971000001', 'active', 'in_progress', null),
  ('00000000-0000-4000-8000-0000000001e2', 'Pia', 'Pausa', '+393971000002', 'active', 'paused', now() - interval '1 day'),
  ('00000000-0000-4000-8000-0000000001e3', 'Ugo', 'Uno', '+393971000003', 'active', 'in_progress', null);

create temp table t as select (select id from public.topics order by position limit 1) as topic;
create temp table p (id uuid);
create temp table c (id uuid);
create temp table r (id uuid);
grant select on t to authenticated;
grant select, insert on p, c, r to authenticated;

-- Post della coach, con Elio menzionato.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000001c1", "role": "authenticated"}';

insert into p
select public.create_post(
  'Ciao @Elio Prova', array[(select topic from t)], array['00000000-0000-4000-8000-0000000001e1'::uuid]
);

select is(
  (select count(*)::integer from public.mentions where post_id = (select id from p)),
  1,
  'il post salva la menzione'
);

select throws_ok(
  $$select public.create_post('Troppi', array[(select topic from t)],
    array(select gen_random_uuid() from generate_series(1, 11)))$$,
  '23514',
  null,
  'al massimo 10 menzioni per testo'
);

select is(
  (select count(*)::integer from public.mentions
   where post_id = public.create_post('Pia', array[(select topic from t)],
     array['00000000-0000-4000-8000-0000000001e2'::uuid])),
  0,
  'un cliente in pausa non si menziona: la menzione si scarta'
);

select is(
  (select array_agg(first_name order by first_name) from public.mention_candidates('', 20)
   where id::text like '00000000-0000-4000-8000-0000000001%'),
  array['Elio', 'Ugo'],
  'l''elenco @ mostra solo chi si può menzionare, senza chi scrive'
);

select is(
  (select array_agg(first_name) from public.mention_candidates('elio pro')),
  array['Elio'],
  'l''elenco @ si filtra mentre si digita'
);

-- Elio: vede la notifica della menzione, commenta, risponde.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000001e1", "role": "authenticated"}';

select is(
  (select type::text || ' ' || link from public.notifications),
  'mention bacheca/post/' || (select id from p)::text,
  'la persona menzionata riceve una notifica con tipo e link'
);

select is(
  (select count(*)::integer from public.my_mentions()),
  1,
  '"Ti hanno menzionato" mostra la menzione'
);

insert into c select public.create_comment((select id from p), 'Grazie!');

select is(
  (select comment_count from public.feed_posts(p_post_id => (select id from p))),
  1,
  'il commento si conta sul post'
);

insert into r select public.create_comment((select id from p), 'Risposta', (select id from c));

select is(
  (select parent_id from public.comments where id = (select id from r)),
  (select id from c),
  'una risposta va sotto il commento'
);

insert into r select public.create_comment((select id from p), 'Risposta alla risposta', (select id from r));

select is(
  (select parent_id from public.comments where id = (select id from r offset 1)),
  (select id from c),
  'una risposta a una risposta resta sotto lo stesso commento: un livello solo'
);

select lives_ok(
  $$select public.set_liked(true, p_post_id => (select id from p))$$,
  'un cliente In percorso mette Mi piace a un post'
);

select lives_ok(
  $$select public.set_liked(true, p_post_id => (select id from p))$$,
  'un secondo Mi piace non dà errore'
);

select is(
  (select like_count || ' ' || liked from public.feed_posts(p_post_id => (select id from p))),
  '1 true',
  'un Mi piace per persona, e chi guarda sa di averlo messo'
);

select lives_ok(
  $$select public.set_liked(true, p_comment_id => (select id from c))$$,
  'Mi piace anche su un commento'
);

select is(
  (select like_count from public.board_comments(p_comment_id => (select id from c))),
  1,
  'il Mi piace si conta sul commento'
);

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000001e3", "role": "authenticated"}';

select throws_ok(
  $$select public.update_comment((select id from c), 'Cambiato')$$,
  'P0002',
  null,
  'solo l''autore modifica il proprio commento'
);

set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000001e1", "role": "authenticated"}';

select lives_ok(
  $$select public.update_comment((select id from c), 'Grazie, @Ciro Coach', array['00000000-0000-4000-8000-0000000001c1'::uuid])$$,
  'l''autore modifica il commento e aggiunge una menzione'
);

select lives_ok(
  $$select public.update_comment((select id from c), 'Grazie davvero, @Ciro Coach', array['00000000-0000-4000-8000-0000000001c1'::uuid])$$,
  'una seconda modifica con la stessa menzione'
);

-- La coach: un commento al suo post e una menzione (una sola, anche dopo due modifiche).
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000001c1", "role": "authenticated"}';

select is(
  (select array_agg(type::text order by type) from public.notifications),
  array['mention', 'post_comment', 'post_comment', 'post_comment'],
  'l''autore del post riceve i commenti; la menzione arriva una volta sola'
);

select is(
  (select count(*)::integer from public.notifications where link like '%?commento=%'),
  4,
  'il link porta al commento'
);

select public.mark_notifications_read(null);

select is(
  (select count(*)::integer from public.notifications where read_at is null),
  0,
  '"Segna tutte come lette"'
);

-- La coach commenta il proprio post: nessuna notifica a se stessa.
select public.create_comment((select id from p), 'Bravi tutti');

select is(
  (select count(*)::integer from public.notifications where read_at is null),
  0,
  'nessuna notifica per un commento al proprio post'
);

select lives_ok(
  $$select public.delete_comment((select id from c))$$,
  'lo staff nasconde un commento'
);

select is(
  (select count(*)::integer from public.board_comments(array[(select id from p)])),
  1,
  'con il commento spariscono le sue risposte'
);

-- Pia (In pausa): legge fino alla pausa, non commenta e non mette Mi piace.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000001e2", "role": "authenticated"}';

select throws_ok(
  $$select public.create_comment((select id from p), 'Io')$$,
  '42501',
  null,
  'un cliente in pausa non commenta'
);

select throws_ok(
  $$select public.set_liked(true, p_post_id => (select id from p))$$,
  '42501',
  null,
  'un cliente in pausa non mette Mi piace'
);

select * from finish();
rollback;
