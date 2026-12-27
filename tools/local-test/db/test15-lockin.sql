\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
-- The 30-day Lock In and the crew's numbers. Made-up people.
insert into auth.users values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a@x'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','b@x'),('cccccccc-cccc-cccc-cccc-cccccccccccc','c@x');
insert into public.profiles (id, username, display_name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','alpha','Alpha A'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','bravo','Bravo B'),('cccccccc-cccc-cccc-cccc-cccccccccccc','charlie','Charlie C');
insert into public.private_profiles (id, birthdate) select id, '2000-01-01' from public.profiles;
\set a '''aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'''
\set b '''bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'''
\set c '''cccccccc-cccc-cccc-cccc-cccccccccccc'''
\set h1 '''90000000-0000-0000-0000-000000000001'''
\set h2 '''90000000-0000-0000-0000-000000000002'''
\set h3 '''90000000-0000-0000-0000-000000000003'''
\set hb '''90000000-0000-0000-0000-000000000009'''
insert into public.habits (id, user_id, title, difficulty) values (:h1, :a, 'Read', 'easy'), (:h2, :a, 'Walk', 'easy'), (:h3, :a, 'Water', 'easy'), (:hb, :b, 'Stretch', 'easy');
create function pg_temp.squares() returns text language sql as $$ select jsonb_array_length(public.my_lock_in(current_date) -> 'now' -> 'days')::text $$;

\echo '--- starting'
select set_config('request.jwt.claim.sub', :a, false);
set role authenticated;
select 'nothing yet: ' || public.my_lock_in(current_date)::text;
select 'no habits (error):'; select public.set_lock_in('{}', current_date);
select 'someone else''s habit (error):'; select public.set_lock_in(array[:hb]::uuid[], current_date);
select 'next month (error):'; select public.set_lock_in(array[:h1]::uuid[], current_date + 30);
select 'done before starting: ' || public.toggle_habit(:h1, current_date);
select public.set_lock_in(array[:h1, :h2]::uuid[], current_date);
select 'one of two done, 0 squares: ' || pg_temp.squares();
select 'direct read (error):'; select * from public.lock_ins;
select 'direct write (error):'; insert into public.lock_in_days select id, current_date from public.lock_ins;
select 'marking a day yourself (error):'; select public.lock_in_mark(:a, current_date);

\echo '--- squares'
select 'second habit: ' || public.toggle_habit(:h2, current_date);
select '1 square: ' || pg_temp.squares();
select 'unchecked: ' || public.toggle_habit(:h2, current_date);
select '0 squares: ' || pg_temp.squares();
select 'back on: ' || public.toggle_habit(:h2, current_date);
select 'a habit that isn''t picked: ' || public.toggle_habit(:h3, current_date) || ', then ' || public.toggle_habit(:h3, current_date);
select 'still 1: ' || pg_temp.squares();
select public.set_lock_in(array[:h1, :h2, :h3]::uuid[], current_date);
select 'changed the habits, square kept, 3 picked: ' || pg_temp.squares() || ' ' || jsonb_array_length(public.my_lock_in(current_date) -> 'now' -> 'habit_ids');
select 'yesterday is before the start, no square: ' || public.toggle_habit(:h1, current_date - 1) || public.toggle_habit(:h2, current_date - 1) || public.toggle_habit(:h3, current_date - 1) || ' ' || pg_temp.squares();
reset role;

\echo '--- deleting a picked habit'
update public.lock_ins set started_on = current_date - 40;
delete from public.lock_in_days;
delete from public.habit_changes;
delete from public.habit_completions;
insert into public.habit_completions (habit_id, user_id, day) values (:h1, :a, current_date), (:h2, :a, current_date);
set role authenticated;
select 'third not done, 0: ' || pg_temp.squares();
update public.habits set archived_at = now() where id = :h3;
select 'third deleted, today counts, 1: ' || pg_temp.squares();
reset role;

\echo '--- finishing'
insert into public.lock_in_days (lock_in_id, day) select l.id, current_date - i from public.lock_ins l, generate_series(1, 28) i;
delete from public.lock_in_days where day = current_date;
delete from public.habit_completions;
select 'XP before: ' || total_xp from public.profiles where id = :a;
set role authenticated;
select '28 of 30: ' || pg_temp.squares();
select public.toggle_habit(:h1, current_date), public.toggle_habit(:h2, current_date);
select '29, not finished: ' || pg_temp.squares() || ' ' || (public.my_lock_in(current_date) -> 'now' ->> 'finished_at' is null);
select public.toggle_habit(:h1, current_date + 1), public.toggle_habit(:h2, current_date + 1);
select '30, finished, once: ' || pg_temp.squares() || ' ' || (public.my_lock_in(current_date) -> 'now' ->> 'finished_at' is not null) || ' ' || (public.my_lock_in(current_date) ->> 'finished');
select public.toggle_habit(:h2, current_date + 1);
select 'unchecking after the finish changes nothing: ' || pg_temp.squares();
reset role;
select '+300 once: ' || count(*) || ' ' || sum(amount) from public.xp_events where user_id = :a and ref like 'lockin:%';
select 'badge (t): ' || ('lockin_1' = any (public.badges_of(:a))) || ', not the 3x one (f): ' || ('lockin_3' = any (public.badges_of(:a)));
select 'win in the feed: ' || count(*) from public.wins where user_id = :a and kind = 'lockin';
set role authenticated;
select public.set_lock_in(array[:h1]::uuid[], current_date);
select 'a second one starts fresh, with today (1): ' || pg_temp.squares();
select public.stop_lock_in();
select 'stopped: back to the finished one (30): ' || pg_temp.squares();
select public.set_lock_in(array[:h1]::uuid[], current_date);
reset role;

\echo '--- the crew sees numbers, not habits'
select set_config('request.jwt.claim.sub', :a, false) is not null;
set role authenticated;
select 'no crew, no rows: ' || count(*) from public.crew_activity();
select (public.create_crew('Night Shift', '👻', true)) is not null;
select set_config('request.jwt.claim.sub', :b, false) is not null;
select (public.join_crew(p_crew => (select id from public.crews limit 1))) is not null;
select 'bravo sees 2 rows, alpha at 1, bravo none: ' || string_agg(p.username || ' ' || a.workouts || ' ' || a.lock_days || ' ' || a.lock_finished, ', ' order by p.username) from public.crew_activity() a join public.profiles p on p.id = a.user_id;
select set_config('request.jwt.claim.sub', :a, false) is not null;
select 'workout: ' || public.log_workout(current_date, 'Push day', array['chest'], array['triceps'], null);
select 'alpha 1 workout this week: ' || workouts from public.crew_activity() where user_id = :a;
select set_config('request.jwt.claim.sub', :c, false) is not null;
select 'charlie isn''t in the crew, 0: ' || count(*) from public.crew_activity();
reset role;
set role anon;
select 'signed out (error):'; select public.my_lock_in(current_date);
reset role;

\echo '--- two habits at the same moment, and deleting the account'
delete from auth.users where id = :a;
select 'all gone: ' || (select count(*) from public.lock_ins where user_id = :a) || ' ' || (select count(*) from public.lock_in_days);
