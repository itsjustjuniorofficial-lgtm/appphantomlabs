\set ON_ERROR_STOP 0
insert into auth.users values ('11111111-1111-1111-1111-111111111111','amy@x.com'),('22222222-2222-2222-2222-222222222222','kid@x.com'),('33333333-3333-3333-3333-333333333333','eve@x.com');
set role authenticated;
-- Amy signs up (17)
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select username from create_profile('Phantom.Amy','Phantom','2009-03-15');
-- 12-year-old blocked
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select create_profile('kiddo','Kid', (current_date - interval '12 years')::date);
-- Eve signs up, username clash
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select create_profile('og.phantom','Eve','2000-01-01');
select username from create_profile('eve.lifts','Eve','2000-01-01');

-- Amy: habits
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into check_ins (answers) values ('{}');
insert into habits (title, difficulty) values ('In bed by 11pm','medium');
insert into habits (title, difficulty, proof_prompt) values ('Gym','hard','Are you at the gym?');
select 'try direct XP insert' as t; insert into xp_events (user_id, amount, reason, ref) values (auth.uid(), 500, 'cheat', 'x');
select 'try raising total_xp' as t; update profiles set total_xp = 99999 where id = auth.uid();
select 'try changing difficulty' as t; update habits set difficulty = 'hard' where title = 'In bed by 11pm';
select 'toggle bed x4' as t, toggle_habit((select id from habits where title='In bed by 11pm'), current_date) from generate_series(1,4);
select 'gym without photo' as t, toggle_habit((select id from habits where title='Gym'), current_date);
select 'gym with fake path' as t, toggle_habit((select id from habits where title='Gym'), current_date, '11111111-1111-1111-1111-111111111111/fake.jpg');
select 'gym with someone elses photo' as t, toggle_habit((select id from habits where title='Gym'), current_date, '33333333-3333-3333-3333-333333333333/a.jpg');
insert into storage.objects (bucket_id, name) values ('proofs', '11111111-1111-1111-1111-111111111111/gym.jpg');
select 'gym with real photo' as t, toggle_habit((select id from habits where title='Gym'), current_date, '11111111-1111-1111-1111-111111111111/gym.jpg');
select 'backfill last week' as t, toggle_habit((select id from habits where title='Gym'), current_date - 7);
select 'upload into eve folder' as t; insert into storage.objects (bucket_id, name) values ('proofs', '33333333-3333-3333-3333-333333333333/x.jpg');
select reason, amount from xp_events order by id;
select 'amy total_xp' as t, total_xp from profiles where id = auth.uid();
-- goals
insert into goals (title) values ('Run a 5K');
insert into milestones (goal_id, title) select id, unnest(array['1 mile','5K']) from goals;
select toggle_milestone(id) from milestones;
select 'after goal' as t, total_xp from profiles where id = auth.uid();
select submit_weekly_review(date_trunc('week', current_date)::date, 'Good', 'Keep everything', 'nice week', 0.8, '{}', '{}');
select submit_weekly_review(date_trunc('week', current_date)::date, 'Great', 'Keep everything', 'again', 0.9, '{}', '{}');
select 'after 2 reviews' as t, total_xp from profiles where id = auth.uid();
-- bio
select 'bio phone' as t; update profiles set bio = 'text me 5551234567' where id = auth.uid();
update profiles set bio = 'ig @og.phantom · phantomlabs.app' where id = auth.uid();
select bio from profiles where id = auth.uid();
-- chat
insert into messages (body) values ('Day 1! ig @og.phantom');
select 'chat link' as t; insert into messages (body) values ('see www.site.com');
select 'chat swear' as t; insert into messages (body) values ('this is sh1tty');
select 'chat as eve' as t; insert into messages (user_id, body) values ('33333333-3333-3333-3333-333333333333','spoof');
insert into messages (body) select 'msg ' || g from generate_series(1,3) g;
select 'slow mode' as t; insert into messages (body) values ('too fast');
select 'private birthdate visible to self' as t, count(*) from private_profiles;

-- Eve views
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select 'eve sees amy birthdate?' as t, count(*) from private_profiles where id = '11111111-1111-1111-1111-111111111111';
select 'eve sees amy habits?' as t, count(*) from habits;
select 'eve sees amy xp log?' as t, count(*) from xp_events;
select 'eve sees profiles' as t, username, total_xp from profiles order by username;
select 'eve sees amy proof?' as t, count(*) from storage.objects where bucket_id='proofs';
select 'eve edits amy bio' as t; update profiles set bio='hacked' where username='og.phantom';
select 'eve messages visible' as t, count(*) from messages;
insert into message_reports (message_id) select min(id) from messages;
select 'eve after reporting' as t, count(*) from messages;
select * from leaderboard('day');
select * from my_place('week');
select delete_my_account();
reset role;
select 'eve gone' as t, count(*) from profiles where username='eve.lifts';
select 'amy bio' as t, bio from profiles where username='og.phantom';
