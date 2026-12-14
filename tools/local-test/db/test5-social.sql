\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
insert into auth.users values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a@x.com'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','b@x.com'),('cccccccc-cccc-cccc-cccc-cccccccccccc','c@x.com');
insert into public.profiles (id, username, display_name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','alpha','Alpha A'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','bravo','Bravo B'),('cccccccc-cccc-cccc-cccc-cccccccccccc','charlie','Charlie C');
insert into public.habits (id, user_id, title, difficulty) values ('a0000000-0000-0000-0000-000000000001','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Read','easy');
create function pg_temp.days(d date[]) returns void language sql as $$
  delete from public.habit_completions where user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  insert into public.habit_completions (habit_id, user_id, day) select 'a0000000-0000-0000-0000-000000000001','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', x from unnest(d) x;
$$;
create function pg_temp.s(t date) returns text language sql as $$ select days || ' ' || freeze_ready from public.streak_of('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', t) $$;
-- 2026-12-14 is a Monday.
select pg_temp.days('{2026-12-16,2026-12-15,2026-12-14}'); select 'S1 3 days (3 t): ' || pg_temp.s('2026-12-16');
select pg_temp.days('{2026-12-15,2026-12-14}'); select 'S2 today in progress (2 t): ' || pg_temp.s('2026-12-16');
select pg_temp.days('{2026-12-16,2026-12-14,2026-12-13,2026-12-12}'); select 'S3 freeze covers Tue (4 f): ' || pg_temp.s('2026-12-16');
select pg_temp.days('{2026-12-16,2026-12-14,2026-12-12}'); select 'S4 two weeks two freezes (3 f): ' || pg_temp.s('2026-12-16');
select pg_temp.days('{2026-12-19,2026-12-17,2026-12-15}'); select 'S5 one freeze per week (2 f): ' || pg_temp.s('2026-12-19');
select pg_temp.days('{2026-12-16,2026-12-13}'); select 'S6 two missed in a row (1 t): ' || pg_temp.s('2026-12-16');
select pg_temp.days('{2026-12-14,2026-12-13}'); select 'S7 missed yesterday, freeze (2 f): ' || pg_temp.s('2026-12-16');
select pg_temp.days('{}'); select 'S8 nothing (0 t): ' || pg_temp.s('2026-12-16');
select pg_temp.days(array[(now() at time zone 'utc')::date, (now() at time zone 'utc')::date - 1, (now() at time zone 'utc')::date - 2]);
select 'S9 default today (3): ' || days from public.streak_of('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select 'best streak (3): ' || public.best_streak_of('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');

set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'streak_of blocked for users: ' || days from public.streak_of('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select 'A->bravo (sent): ' || friend_request('bravo');
select 'A->@Bravo again (pending): ' || friend_request(' @Bravo ');
select 'A->self (self): ' || friend_request('alpha');
select 'A->nobody (not-found): ' || friend_request('nobody');
select 'A->charlie (sent): ' || friend_request('charlie');
\echo direct insert (error):
insert into friendships (requester, addressee, status) values (auth.uid(), 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'accepted');
select 'status with bravo (outgoing): ' || friend_status('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'B sees incoming: ' || string_agg(username || ':' || status || ':' || coalesce(streak::text, 'hidden'), ',' order by status) from friends_overview();
select 'B->alpha (accepted): ' || friend_request('alpha');
select 'B->alpha again (already): ' || friend_request('alpha');
set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
select 'C sees only own + incoming: ' || string_agg(username || ':' || status, ',' order by status) from friends_overview();
select 'C cannot read A-B row: ' || count(*) from friendships where status = 'accepted';
select friend_respond('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select 'C declined, rows left (0): ' || count(*) from friendships;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'A overview: ' || string_agg(username || ':' || status || ':streak=' || coalesce(streak::text,'-') || ':wk=' || coalesce(week_xp::text,'-'), ',' order by status) from friends_overview();
select 'A badges: ' || array_to_string(badges_of(auth.uid()), ',');
select 'B badges seen by A: ' || array_to_string(badges_of('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), ',');
-- progress photos
insert into progress_photos (day, kind, path) values ((now() at time zone 'utc')::date, 'face', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/progress/1.jpg');
insert into progress_photos (day, kind, path) values ((now() at time zone 'utc')::date, 'physique', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/progress/2.jpg');
insert into progress_photos (day, kind, path) values ((now() at time zone 'utc')::date, 'other', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/progress/3.jpg');
\echo 4th today (error):
insert into progress_photos (day, kind, path) values ((now() at time zone 'utc')::date, 'face', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/progress/4.jpg');
\echo back-dated (error):
insert into progress_photos (day, kind, path) values ('2026-01-01', 'face', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/progress/5.jpg');
\echo other user folder (error):
insert into progress_photos (day, kind, path) values ((now() at time zone 'utc')::date, 'face', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/progress/6.jpg');
\echo not in progress folder (error):
insert into progress_photos (day, kind, path) values ((now() at time zone 'utc')::date - 1, 'face', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/7.jpg');
select 'A has 3 photos: ' || count(*) from progress_photos;
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'B sees A photos (0): ' || count(*) from progress_photos;
delete from progress_photos;
reset role;
select 'after B delete, A still has 3: ' || count(*) from progress_photos;
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select friend_remove('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select 'B unfriended A (0): ' || count(*) from friendships;
set role anon;
select 'anon overview (error): ' || count(*) from friends_overview();
