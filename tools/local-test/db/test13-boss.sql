\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
-- The Phantom's path and boss fights. Made-up person; "midnight" is passed in like the app does.
insert into auth.users values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a@x'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','b@x');
insert into public.profiles (id, username, display_name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','alpha','Alpha A'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','bravo','Bravo B');
insert into public.private_profiles (id, birthdate) select id, '2000-01-01' from public.profiles;
-- Free plan: the path is for everyone.
update public.private_profiles set trial_ends_at = now() - interval '1 day';
-- Skip the "10 new habits a day" trigger for the test data.
set session_replication_role = replica;
insert into public.habits (id, user_id, title, difficulty)
  select ('90000000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Habit ' || i, 'hard' from generate_series(1, 13) i;
set session_replication_role = origin;
create function pg_temp.go() returns text language sql as $$
  select state || ' steps ' || steps || '/' || path || ' dmg ' || damage || '/' || hp || ' beaten ' || beaten || ' won ' || just_won from public.my_adventure(now() - interval '1 hour') $$;
create function pg_temp.older(h integer) returns void language sql as $$
  update public.adventures set boss_since = boss_since - make_interval(hours => h), stage_from = stage_from - make_interval(hours => h);
  update public.xp_events set created_at = created_at - make_interval(hours => h);
  update public.habit_completions set created_at = created_at - make_interval(hours => h); $$;
grant execute on all functions in schema pg_temp to authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
set role authenticated;
select 'new: walking 0/12: ' || pg_temp.go();
select 'no direct access (error):'; update public.adventures set beaten = 99;
select 'midnight 3 days ago (error):'; select * from public.my_adventure(now() - interval '3 days');
select 'midnight tomorrow (error):'; select * from public.my_adventure(now() + interval '1 day');
reset role;
insert into public.habit_completions (habit_id, user_id, day) select id, user_id, current_date from public.habits order by id limit 11;
set role authenticated;
select '11 steps: ' || pg_temp.go();
reset role;
insert into public.workout_logs (user_id, day, focus, primary_muscles) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', current_date, 'Push', '{chest}');
select public.award_xp('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 150, 'test', 'test:1');
set role authenticated;
select 'a workout is the 12th step, boss wakes tomorrow even with 150 XP: ' || pg_temp.go();
reset role;
select pg_temp.older(24);
set role authenticated;
select 'next day: fight, yesterday''s XP doesn''t count (0): ' || pg_temp.go();
reset role;
select public.award_xp('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 60, 'test', 'test:2');
set role authenticated;
select '60 damage: ' || pg_temp.go();
reset role;
select pg_temp.older(24);
set role authenticated;
select 'missed it: damage resets, boss 10 weaker (0/90): ' || pg_temp.go();
reset role;
select public.award_xp('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 100, 'test', 'test:3');
set role authenticated;
select '100 XP on day 2: won, new path from 0: ' || pg_temp.go();
select 'again: no second win: ' || pg_temp.go();
reset role;
select 'reward 100 once, win posted, badge: ' || (select string_agg(amount::text, ',') from public.xp_events where ref like 'boss:%') || ' ' || (select string_agg(key, ',') from public.wins where kind = 'boss') || ' ' || ('boss_1' = any (public.badges_of('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')));
-- Beaten yesterday without opening the app after: paid today.
update public.adventures set boss_since = now() - interval '73 hours';
update public.xp_events set created_at = now() - interval '12 hours' where ref = 'test:3';
set role authenticated;
select 'yesterday''s win counted: ' || pg_temp.go();
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false);
select 'bravo has their own path: ' || pg_temp.go();
