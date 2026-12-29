\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
-- Every habit pays 20 XP, the first 6 a day. Made-up people.
insert into auth.users values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a@x'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','b@x');
insert into public.profiles (id, username, display_name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','alpha','Alpha A'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','bravo','Bravo B');
insert into public.private_profiles (id, birthdate) select id, '2000-01-01' from public.profiles;
create function pg_temp.h(n integer) returns uuid language sql immutable as $$ select ('90000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
insert into public.habits (id, user_id, title, difficulty)
  select pg_temp.h(i), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Habit ' || i, (array['easy','medium','hard'])[1 + i % 3] from generate_series(1, 8) i;
create function pg_temp.xp() returns text language sql as $$
  select count(*) || ' paid, ' || coalesce(sum(amount), 0) || ' XP' from public.xp_events where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and ref like 'habit:%' $$;
create function pg_temp.tap(n integer) returns text language sql as $$ select public.toggle_habit(pg_temp.h(n), current_date) $$;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
set role authenticated;

\echo '--- the same for easy, medium and hard'
select 'done done done: ' || pg_temp.tap(1) || ' ' || pg_temp.tap(2) || ' ' || pg_temp.tap(3);
select '20 each: ' || string_agg(amount::text, ' ') from public.xp_events where ref like 'habit:%';
update public.habits set difficulty = 'hard' where id = pg_temp.h(4);
select 'calling it hard changes nothing: ' || pg_temp.tap(4) || ', ' || pg_temp.xp();

\echo '--- the first 6 a day'
select 'done done: ' || pg_temp.tap(5) || ' ' || pg_temp.tap(6);
select '6 paid, 120 XP: ' || pg_temp.xp();
select 'done-no-xp: ' || pg_temp.tap(7);
select 'still 6 and 120: ' || pg_temp.xp();
select 'but it counts, 7 steps: ' || (select steps from public.my_adventure(date_trunc('day', now())));
select 'undo a paid one, the 7th gets its spot (6 paid): ' || pg_temp.tap(1) || ', ' || pg_temp.xp();
select 'it was the 7th: ' || count(*) from public.xp_events where ref = 'habit:' || pg_temp.h(7) || ':' || current_date;
select 'the first one again: ' || pg_temp.tap(1) || ', ' || pg_temp.xp();
select 'undo one with no XP: ' || pg_temp.tap(1) || ', ' || pg_temp.xp();
select 'a 4th change today: ' || pg_temp.tap(1);

\echo '--- deleting and re-adding'
update public.habits set archived_at = now() where id in (pg_temp.h(1), pg_temp.h(2), pg_temp.h(3));
insert into public.habits (title) values ('New one');
select 'a new habit after deleting paid ones: ' || public.toggle_habit(id, current_date) || ', ' || pg_temp.xp() from public.habits where title = 'New one';
delete from public.habits where id = pg_temp.h(4);
insert into public.habits (title) values ('Another');
select 'deleted for real, same thing: ' || public.toggle_habit(id, current_date) || ', ' || pg_temp.xp() from public.habits where title = 'Another';

\echo '--- the bonus and other days'
select 'last one, then perfect day 25: ' || pg_temp.tap(8);
select amount from public.xp_events where ref like 'perfect:%';
select 'yesterday has its own 6: ' || public.toggle_habit(pg_temp.h(5), current_date - 1);
select 'no day (error):'; select public.toggle_habit(pg_temp.h(5), null);
select 'last week (error):'; select public.toggle_habit(pg_temp.h(5), current_date - 7);
select 'giving yourself XP (error):'; insert into public.xp_events (user_id, amount, reason, ref) values (auth.uid(), 500, 'x', 'habit:x');
reset role;

\echo '--- someone else'
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false);
set role authenticated;
select 'not your habit (error):'; select pg_temp.tap(5);
insert into public.habits (title) values ('Mine');
select 'bravo isn''t held back by alpha: ' || public.toggle_habit(id, current_date) from public.habits where title = 'Mine';
reset role;
set role anon;
select 'signed out (error):'; select pg_temp.tap(5);
reset role;
