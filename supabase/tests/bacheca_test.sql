-- Bacheca (B-01, B-03, B-06, B-07, S-04): chi scrive, chi legge fino a quando, temi da 1 a 3,
-- post fissati e moderazione. Gira dentro una transazione annullata: i dati locali non cambiano.
begin;
select plan(25);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'admin.bacheca@coachframe.test'),
  ('00000000-0000-4000-8000-0000000000c1', 'coach.bacheca@coachframe.test'),
  ('00000000-0000-4000-8000-0000000000e1', 'cliente.bacheca@coachframe.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'pausa.bacheca@coachframe.test');
update public.profiles set role = 'admin', first_name = 'Ada'
where id = '00000000-0000-4000-8000-0000000000a1';
update public.profiles set role = 'coach', first_name = 'Ciro'
where id = '00000000-0000-4000-8000-0000000000c1';
update public.profiles set first_name = 'Elio'
where id = '00000000-0000-4000-8000-0000000000e1';

-- Solo i dati di questo test: i post già presenti nel database locale non contano.
delete from public.posts;

insert into public.clients (id, user_id, first_name, last_name, phone, phase, phase_stopped_at) values
  ('00000000-0000-4000-8000-00000000c001', '00000000-0000-4000-8000-0000000000e1',
   'Elio', 'Prova', '+393970000001', 'in_progress', null),
  ('00000000-0000-4000-8000-00000000c002', '00000000-0000-4000-8000-0000000000e2',
   'Pia', 'Prova', '+393970000002', 'paused', now() - interval '1 day');

insert into public.topics (name, color) values ('Tema tre', 'aqua'), ('Tema quattro', 'sky');
insert into public.topics (name, color, archived) values ('Archiviato', 'rose', true);

create temp table t as
select
  (select id from public.topics where name = 'Marketing') as marketing,
  (select id from public.topics where name = 'Vendite') as vendite,
  (select id from public.topics where name = 'Tema tre') as tre,
  (select id from public.topics where name = 'Tema quattro') as quattro,
  (select id from public.topics where name = 'Archiviato') as archiviato;
grant select on t to authenticated;

select ok(
  (select position from public.topics where name = 'Archiviato')
    > (select max(position) from public.topics where name <> 'Archiviato'),
  'un tema nuovo va in fondo all''elenco'
);

-- Un post vecchio (prima della pausa) e uno recente, scritti dallo staff.
insert into public.posts (id, author_id, body, created_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-0000000000c1',
   'Post vecchio', now() - interval '3 days'),
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-0000000000c1',
   'Post recente', now() - interval '1 hour');
insert into public.post_topics (post_id, topic_id)
select '00000000-0000-4000-8000-0000000000f1'::uuid, marketing from t
union all
select '00000000-0000-4000-8000-0000000000f2'::uuid, vendite from t;

-- Cliente In percorso.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000e1", "role": "authenticated"}';

select lives_ok(
  $$select public.create_post('Il mio primo post', array[(select marketing from t)])$$,
  'un cliente In percorso pubblica un post con un tema'
);
select throws_ok(
  $$select public.create_post('Senza temi', '{}')$$,
  '23514', null,
  'un post senza temi viene rifiutato'
);
select throws_ok(
  $$select public.create_post('Troppi temi',
    array[(select marketing from t), (select vendite from t), (select tre from t), (select quattro from t)])$$,
  '23514', null,
  'un post con 4 temi viene rifiutato'
);
select throws_ok(
  $$select public.create_post('Tema archiviato', array[(select archiviato from t)])$$,
  'P0002', null,
  'un tema archiviato non si sceglie per un post nuovo'
);
select throws_ok(
  $$insert into public.posts (body) values ('Diretto')$$,
  '42501', null,
  'un post non si scrive direttamente nella tabella'
);
select throws_ok(
  $$select public.set_post_pinned('00000000-0000-4000-8000-0000000000f2', true)$$,
  '42501', null,
  'un cliente non fissa un post'
);
select throws_ok(
  $$select public.update_post('00000000-0000-4000-8000-0000000000f2', 'Modificato',
    array[(select vendite from t)])$$,
  'P0002', null,
  'un cliente non modifica il post di un altro'
);
select lives_ok(
  $$select public.update_post(
    (select id from public.posts where body = 'Il mio primo post'), 'Il mio primo post, corretto',
    array[(select marketing from t), (select vendite from t)])$$,
  'l''autore modifica testo e temi del proprio post'
);
select ok(
  (select edited_at is not null from public.posts where body = 'Il mio primo post, corretto'),
  'il post modificato ha la data di modifica'
);
select is(
  (select count(*)::integer from public.feed_posts()),
  3,
  'il cliente In percorso legge tutti i post'
);
select is(
  (select author_first_name || ':' || author_is_staff from public.feed_posts()
   where id = '00000000-0000-4000-8000-0000000000f2'),
  'Ciro:true',
  'il cliente vede nome e ruolo dell''autore del post'
);
select is(
  (select count(*)::integer from public.feed_posts(p_limit => 2)),
  2,
  'la bacheca restituisce al massimo il numero di post chiesto'
);
select is(
  (select array_agg(body order by created_at desc) from public.feed_posts(
    p_before_at => now() - interval '30 minutes',
    p_before_id => '00000000-0000-4000-8000-0000000000ff')),
  array['Post recente', 'Post vecchio'],
  'il cursore restituisce i post più vecchi, dal più recente'
);
select lives_ok(
  $$select public.delete_post((select id from public.posts where body like 'Il mio primo post%'))$$,
  'l''autore elimina il proprio post'
);
select is(
  (select count(*)::integer from public.posts where body like 'Il mio primo post%'),
  0,
  'il post eliminato non si legge più'
);

-- Cliente In pausa: legge solo fino alla data di pausa e non scrive.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000e2", "role": "authenticated"}';
select is(
  (select array_agg(body) from public.posts),
  array['Post vecchio'],
  'il cliente In pausa legge solo i post fino alla data di pausa'
);
select throws_ok(
  $$select public.create_post('Da pausa', array[(select marketing from t)])$$,
  '42501', null,
  'il cliente In pausa non pubblica'
);

-- Staff: fissa, corregge i temi, nasconde.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-0000000000a1", "role": "authenticated"}';
select lives_ok(
  $$select public.set_post_pinned('00000000-0000-4000-8000-0000000000f1', true)$$,
  'lo staff fissa un post'
);
select is(
  (select array_agg(body) from public.feed_posts(p_pinned => true)),
  array['Post vecchio'],
  'i post fissati si leggono a parte'
);
select lives_ok(
  $$select public.set_post_topics('00000000-0000-4000-8000-0000000000f2',
    array[(select tre from t)])$$,
  'lo staff corregge i temi di un post'
);
select lives_ok(
  $$select public.delete_post('00000000-0000-4000-8000-0000000000f2')$$,
  'lo staff nasconde il post di un altro'
);

-- Il controllo "da 1 a 3 temi" scatta a fine transazione: qui lo si forza subito.
reset role;
select lives_ok(
  $$set constraints all immediate$$,
  'i post scritti con le funzioni hanno da 1 a 3 temi'
);
set constraints all deferred;
insert into public.posts (id, author_id, body)
values ('00000000-0000-4000-8000-0000000000f9', '00000000-0000-4000-8000-0000000000a1', 'Senza temi');
select throws_ok(
  $$set constraints all immediate$$,
  '23514', null,
  'un post senza temi viene rifiutato a fine transazione'
);
delete from public.posts where id = '00000000-0000-4000-8000-0000000000f9';
set constraints all deferred;
insert into public.post_topics (post_id, topic_id)
select '00000000-0000-4000-8000-0000000000f1'::uuid, id from public.topics
where name in ('Vendite', 'Tema tre', 'Tema quattro');
select throws_ok(
  $$set constraints all immediate$$,
  '23514', null,
  'un quarto tema su un post viene rifiutato a fine transazione'
);

select * from finish();
rollback;
