\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
insert into auth.users values ('20000000-0000-0000-0000-000000000001','a@x'),('20000000-0000-0000-0000-000000000002','b@x');
insert into public.profiles (id, username, display_name) values ('20000000-0000-0000-0000-000000000001','amy','A'),('20000000-0000-0000-0000-000000000002','ben','B');
insert into public.private_profiles (id, birthdate) values ('20000000-0000-0000-0000-000000000001','2010-01-01'),('20000000-0000-0000-0000-000000000002','2010-01-01');
update public.private_profiles set trial_ends_at = now() - interval '1 day';
insert into public.check_ins (user_id, answers, plan) values
 ('20000000-0000-0000-0000-000000000001','{"a":1}','{"workout":[{"day":"Mon","focus":"old"}]}'),
 ('20000000-0000-0000-0000-000000000002','{"b":1}','{"workout":[{"day":"Mon","focus":"bens"}]}');
select 'xp after check-ins (50 each): ' || string_agg(t::text, ' ') from (select sum(amount) t from public.xp_events group by user_id order by user_id) s;

set role authenticated;
set request.jwt.claim.sub = '20000000-0000-0000-0000-000000000001';
update public.check_ins set plan = '{"workout":[{"day":"Mon","focus":"edited"}]}';
select 'A plan edited (free plan, works): ' || (plan->'workout'->0->>'focus') from public.check_ins;
select 'A cannot change answers (error):';
update public.check_ins set answers = '{"hack":1}';
select 'A huge plan (error):';
update public.check_ins set plan = jsonb_build_object('x', repeat('a', 200000));
update public.check_ins set plan = '{"workout":[]}' where user_id = '20000000-0000-0000-0000-000000000002';
insert into public.lift_records (lift, weight, reps) values ('Barbell bench press', 95, 8), ('Barbell bench press', 115, 5);
select 'A lifts (2): ' || count(*) from public.lift_records;
select 'zero weight (error):';
insert into public.lift_records (lift, weight, reps) values ('Bench', 0, 5);
select '0 reps (error):';
insert into public.lift_records (lift, weight, reps) values ('Bench', 50, 0);
select 'future day (error):';
insert into public.lift_records (lift, weight, reps, day) values ('Bench', 50, 5, current_date + 5);
select 'someone else''s user_id (error):';
insert into public.lift_records (user_id, lift, weight, reps) values ('20000000-0000-0000-0000-000000000002', 'Bench', 50, 5);
insert into public.lift_records (lift, weight, reps) select 'Squat', 100 + g, 5 from generate_series(1, 38) g;
select '41st today (error):';
insert into public.lift_records (lift, weight, reps) values ('Squat', 300, 1);
select 'A lifts (40): ' || count(*) from public.lift_records;
delete from public.lift_records where weight = 95;
select 'A deleted one (39): ' || count(*) from public.lift_records;

set request.jwt.claim.sub = '20000000-0000-0000-0000-000000000002';
select 'B sees A lifts (0): ' || count(*) from public.lift_records;
select 'B plan untouched by A (bens): ' || (plan->'workout'->0->>'focus') from public.check_ins;
select 'B sees check-ins (1): ' || count(*) from public.check_ins;
delete from public.lift_records;
reset role;
select 'A lifts after B delete (39): ' || count(*) from public.lift_records where user_id = '20000000-0000-0000-0000-000000000001';
select 'xp unchanged (50 50): ' || string_agg(t::text, ' ') from (select sum(amount) t from public.xp_events group by user_id order by user_id) s;
