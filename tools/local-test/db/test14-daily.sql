\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
-- Daily missions, ghost gear, phone reminders and the moderator numbers. Made-up people.
insert into auth.users values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a@x'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','b@x');
insert into public.profiles (id, username, display_name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','alpha','Alpha A'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','bravo','Bravo B');
insert into public.private_profiles (id, birthdate) select id, '2000-01-01' from public.profiles;
\set a '''aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'''
\set b '''bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'''
insert into public.habits (id, user_id, title, difficulty) values ('90000000-0000-0000-0000-000000000001', :a, 'Read', 'easy'), ('90000000-0000-0000-0000-000000000002', :a, 'Walk', 'easy');
select set_config('request.jwt.claim.sub', :a, false);

\echo '--- missions'
set role authenticated;
select 'path starts at 0: ' || steps from public.my_adventure(now() - interval '1 hour');
select 'next week (error):'; select public.complete_mission(current_date + 7, 'water');
select 'bad name (error):'; select public.complete_mission(current_date, 'DROP me');
select 'first (t): ' || public.complete_mission(current_date, 'water');
select 'again (f): ' || public.complete_mission(current_date, 'pushups');
select 'tomorrow, by moving the clock (error):'; select public.complete_mission(current_date + 1, 'water');
select 'direct insert (error):'; insert into public.mission_log values (:a, current_date - 1, 'water');
select 'one row, water: ' || string_agg(mission, ',') from public.mission_log;
select 'path moved 1 step: ' || steps from public.my_adventure(now() - interval '1 hour');
reset role;
select 'XP 15: ' || total_xp from public.profiles where id = :a;
select 'streak 1: ' || days from public.streak_of(:a);

\echo '--- gear'
set role authenticated;
select 'my ghost: missions 1, nothing on: ' || missions || ' ' || coalesce(hat, 'none') from public.my_ghost();
select 'locked (error):'; select public.set_ghost('face', 'shades');
select 'wrong slot (error):'; select public.set_ghost('hat', 'red_cape');
select 'direct write (error):'; insert into public.ghosts (user_id, hat) values (:a, 'halo');
reset role;
select public.award_xp(:a, 15, 'Daily mission', 'mission:2020-01-0' || i) from generate_series(1, 2) i;
select public.award_xp(:a, 25, 'Perfect day', 'perfect:2020-01-01');
set role authenticated;
select public.set_ghost('face', 'shades'); select public.set_ghost('hat', 'beanie');
select 'wearing beanie, shades: ' || hat || ', ' || face from public.my_ghost();
select public.set_ghost('hat', null);
select 'hat off: ' || coalesce(hat, 'none') || ', ' || face from public.my_ghost();
select set_config('request.jwt.claim.sub', :b, false);
select 'bravo sees alpha''s shades: ' || face from public.ghosts where user_id = :a;
select 'counts function is private (error):'; select * from public.gear_counts(:a);
select 'bravo sees no missions (0): ' || count(*) from public.mission_log;
select set_config('request.jwt.claim.sub', :a, false);

\echo '--- reminders: turning on'
\set k '''BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM'''
\set s '''tBHItJI5svbpez7KI4CCXg'''
select 'not a push service (error):'; select public.push_on('https://evil.example/x', :k, :s, 'UTC');
select 'look-alike (error):'; select public.push_on('https://web.push.apple.com.evil.example/x', :k, :s, 'UTC');
select 'user@ trick (error):'; select public.push_on('https://fcm.googleapis.com@evil.example/x', :k, :s, 'UTC');
select 'internal address (error):'; select public.push_on('http://169.254.169.254/x', :k, :s, 'UTC');
select public.push_on('https://web.push.apple.com/abc', :k, :s, 'America/Chicago');
select public.push_on('https://fcm.googleapis.com/fcm/send/abc', :k, :s, 'Not/AZone');
select 'bad zone falls back to UTC, 18:00: ' || tz || ' ' || hour from public.push_prefs;
select 'can''t read subscriptions (error):'; select * from public.push_subs;
select 'can''t read the keys (error):'; select * from public.push_keys;
select 'can''t claim (error):'; select * from public.push_claim();
select '3am (error):'; select public.push_set(3, true, true);
reset role;
select '2 devices: ' || count(*) from public.push_subs;

\echo '--- reminders: sending'
-- A time zone where it's h o'clock right now.
create function pg_temp.at(h integer) returns void language sql as $$
  update public.push_prefs set tz = (
    select 'Etc/GMT' || case when o > 0 then '-' || o when o < 0 then '+' || -o else '' end
    from generate_series(-12, 14) o where mod((extract(hour from now() at time zone 'utc')::integer + o + 24), 24) = h limit 1) $$;
create function pg_temp.go() returns text language sql as $$ select coalesce(string_agg(kind || ' ' || data::text, ' | '), 'nothing') from public.push_claim() $$;
-- Forget the 2-hour gap and the 2-a-day limit, but not what was sent.
create function pg_temp.rest() returns void language sql as $$ update public.push_log set sent_at = sent_at - interval '30 hours' $$;
select pg_temp.at(3); select '3am: nothing: ' || pg_temp.go();
select pg_temp.at(22); select '10pm: nothing: ' || pg_temp.go();
select pg_temp.at(15); select '3pm, before their time: nothing: ' || pg_temp.go();
select pg_temp.at(18); select '6pm, no group: nothing: ' || pg_temp.go();
-- A group of two, with a challenge from before today.
insert into public.crews (id, name, code, is_open, teen, leader) values ('70000000-0000-0000-0000-000000000001', 'Night Owls', 'K7XR2P', false, false, :a);
insert into public.crew_members (crew_id, user_id, joined_at) values ('70000000-0000-0000-0000-000000000001', :a, now() - interval '40 days'), ('70000000-0000-0000-0000-000000000001', :b, now() - interval '39 days');
select 'in a group, nothing going: nothing: ' || pg_temp.go();
insert into public.group_challenges (id, crew_id, created_by, preset, title, unit, target, xp, days, created_at, ends_at)
  values ('80000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', :a, 'pullups', '100 pull-ups', 'reps', 100, 100, 3, now() - interval '1 day', now() + interval '2 days');
select 'your own challenge, 100 left: daily: ' || pg_temp.go();
select 'same time again: nothing: ' || pg_temp.go();
select pg_temp.rest(); select 'already sent today: nothing: ' || pg_temp.go();
delete from public.push_log;
insert into public.group_logs (challenge_id, user_id, amount, day) select '80000000-0000-0000-0000-000000000001', :a, 10, (now() at time zone tz)::date from public.push_prefs;
select 'added some today: nothing: ' || pg_temp.go();
insert into public.group_challenges (id, crew_id, created_by, preset, title, unit, target, xp, days, created_at, ends_at)
  values ('80000000-0000-0000-0000-000000000002', '70000000-0000-0000-0000-000000000001', :b, 'run5', 'Run 5 miles', 'miles', 5, 100, 3, now(), now() + interval '3 days');
update public.push_prefs set friends = false, daily = false;
select 'both off: nothing: ' || pg_temp.go();
update public.push_prefs set friends = true;
select 'bravo started one: new: ' || pg_temp.go();
insert into public.group_logs (challenge_id, user_id, amount, day) values ('80000000-0000-0000-0000-000000000002', :b, 5, current_date);
select '2 hours apart: nothing: ' || pg_temp.go();
update public.push_log set sent_at = sent_at - interval '3 hours';
select 'then bravo finished it: done: ' || pg_temp.go();
select pg_temp.rest(); select 'each only once: nothing: ' || pg_temp.go();
delete from public.push_log; update public.push_prefs set friends = false, daily = true;
update public.group_logs set day = current_date - 30, created_at = now() - interval '30 days';
delete from public.workout_logs; delete from public.habit_completions; delete from public.mission_log;
select 'quiet for 10+ days: only on Sundays (' || trim(to_char(now() at time zone tz, 'Day')) || '): ' || pg_temp.go() from public.push_prefs;
set role authenticated;
select public.push_off('https://web.push.apple.com/abc'); select public.push_off('https://fcm.googleapis.com/fcm/send/abc');
reset role;
select 'off: 0 devices: ' || count(*) from public.push_subs;

\echo '--- numbers'
set role authenticated;
select 'not a moderator (error):'; select public.app_stats();
reset role;
insert into public.moderators values (:a);
insert into public.habit_completions (habit_id, user_id, day) select '90000000-0000-0000-0000-000000000001', :a, current_date - i from generate_series(0, 4) i;
set role authenticated;
select 'people 2, today 1, week 1, back 100, 14 days: ' || (x->>'people') || ' ' || (x->>'today') || ' ' || (x->>'week') || ' ' || (x->>'back') || ' ' || jsonb_array_length(x->'days') from public.app_stats() x;
reset role;
