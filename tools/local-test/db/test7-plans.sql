\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
-- T = in trial, F = trial over (free), B = basic, P = plus
insert into auth.users values ('10000000-0000-0000-0000-000000000001','t@x'),('10000000-0000-0000-0000-000000000002','f@x'),('10000000-0000-0000-0000-000000000003','b@x'),('10000000-0000-0000-0000-000000000004','p@x');
insert into public.profiles (id, username, display_name) values
 ('10000000-0000-0000-0000-000000000001','tina','T'),('10000000-0000-0000-0000-000000000002','fred','F'),('10000000-0000-0000-0000-000000000003','bob','B'),('10000000-0000-0000-0000-000000000004','pat','P');
insert into public.private_profiles (id, birthdate) values
 ('10000000-0000-0000-0000-000000000001','2000-01-01'),('10000000-0000-0000-0000-000000000002','2000-01-01'),('10000000-0000-0000-0000-000000000003','2000-01-01'),('10000000-0000-0000-0000-000000000004','2000-01-01');
select 'new account trial ~7 days: ' || round(extract(epoch from trial_ends_at - now()) / 86400) from public.private_profiles where id = '10000000-0000-0000-0000-000000000001';
update public.private_profiles set trial_ends_at = now() - interval '1 day' where id <> '10000000-0000-0000-0000-000000000001';
update public.private_profiles set plan = 'basic', plan_expires_at = now() + interval '30 days' where id = '10000000-0000-0000-0000-000000000003';
update public.private_profiles set plan = 'plus', plan_expires_at = now() + interval '30 days' where id = '10000000-0000-0000-0000-000000000004';
select 'levels T F B P (3 0 1 2): ' || string_agg(public.plan_level(id)::text, ' ' order by id) from public.private_profiles;
update public.private_profiles set plan = 'pro', plan_expires_at = now() - interval '1 day' where id = '10000000-0000-0000-0000-000000000002';
select 'expired pro is free (0): ' || public.plan_level('10000000-0000-0000-0000-000000000002');
select public.award_xp('10000000-0000-0000-0000-000000000002', 40, 'test', 'x:f');
select public.award_xp('10000000-0000-0000-0000-000000000001', 20, 'test', 'x:t');
select 'coach: T F B P (19 -1 -1 19): ' || public.coach_take_message('10000000-0000-0000-0000-000000000001', 20) || ' ' || public.coach_take_message('10000000-0000-0000-0000-000000000002', 20) || ' ' || public.coach_take_message('10000000-0000-0000-0000-000000000003', 20) || ' ' || public.coach_take_message('10000000-0000-0000-0000-000000000004', 20);

set role authenticated;
set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
select 'F can read own plan: ' || plan || ' ' || (trial_ends_at < now()) from public.private_profiles;
select 'F cannot change plan (error):';
update public.private_profiles set plan = 'pro', plan_expires_at = now() + interval '1 year';
select 'F plan still: ' || public.plan_level('10000000-0000-0000-0000-000000000002');
select 'F leaderboard rows (0): ' || count(*) from public.leaderboard('day');
select 'F messages insert (error):';
insert into public.messages (body) values ('hi from free');
select 'F friend request (error):';
select public.friend_request('tina');
select 'F quest (error):';
select public.start_quest();
select 'F progress photo (error):';
insert into public.progress_photos (day, kind, path) values ((now() at time zone 'utc')::date, 'face', '10000000-0000-0000-0000-000000000002/progress/1.jpg');
select 'F habits still work, has_feature(ranks)=' || public.has_feature('ranks');

set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
select 'T leaderboard has free fred too (2): ' || count(*) || ' ' || string_agg(username, ',') from public.leaderboard('day');
insert into public.messages (body) values ('hi from trial');
select 'T posted+reads: ' || count(*) from public.messages;
select 'T friend request bob: ' || public.friend_request('bob');
select 'T quest started: ' || (public.start_quest()).quest_key is not null;

set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
select 'F reads messages (0): ' || count(*) from public.messages;

set request.jwt.claim.sub = '10000000-0000-0000-0000-000000000003';
select 'B accepts tina: ' || public.friend_request('tina');
select 'B reads messages (1): ' || count(*) from public.messages;
