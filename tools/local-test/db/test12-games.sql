\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
-- Community games. Made-up people: alpha, bravo, echo, foxtrot are adults; charlie and delta are teens.
-- alpha and bravo are friends; alpha has blocked echo.
insert into auth.users values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a@x'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','b@x'),('cccccccc-cccc-cccc-cccc-cccccccccccc','c@x'),('dddddddd-dddd-dddd-dddd-dddddddddddd','d@x'),('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','e@x'),('ffffffff-ffff-ffff-ffff-ffffffffffff','f@x');
insert into public.profiles (id, username, display_name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','alpha','Alpha A'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','bravo','Bravo B'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc','charlie','Charlie C'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd','delta','Delta D'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','echo','Echo E'),
  ('ffffffff-ffff-ffff-ffff-ffffffffffff','foxtrot','Foxtrot F');
insert into public.private_profiles (id, birthdate) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','2000-01-01'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','2001-05-05'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc','2011-03-03'),('dddddddd-dddd-dddd-dddd-dddddddddddd','2012-07-07'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','1999-09-09'),('ffffffff-ffff-ffff-ffff-ffffffffffff','1998-02-02');
insert into public.friendships (requester, addressee, status) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','accepted'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc','dddddddd-dddd-dddd-dddd-dddddddddddd','accepted');
insert into public.blocks (blocker, blocked) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee');
select 'seeded wins are hidden (0 shown): ' || count(*) from public.wins where shown;

-- ── Crews ──
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'bad name (error):'; select public.create_crew('fuck crew', '🔥', true);
select 'bad emoji (error):'; select public.create_crew('Night Shift', '💩', true);
select 'link in name (error):'; select public.create_crew('join site.com', '🔥', true);
select 'alpha makes Night Shift: ' || (public.create_crew('  Night   Shift ', '🔥', true) is not null);
select 'second crew (error):'; select public.create_crew('Another', '🔥', true);
select 'crew name tidied, adult crew: ' || name || ' ' || teen from public.crews;
select 'no direct inserts (error):'; insert into public.crew_members (crew_id, user_id) select id, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' from public.crews;
reset role;
select set_config('test.code', (select code from public.crews limit 1), false);
select set_config('test.crewid', (select id::text from public.crews limit 1), false);
set role authenticated;

set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'bravo joins by code (lowercase ok): ' || (public.join_crew(lower(current_setting('test.code'))) is not null);
select 'bravo sees crew: members 2, goal 600, not leader: ' || jsonb_array_length(members) || ' ' || goal || ' ' || is_leader from public.my_crew();
insert into public.messages (body, crew_id) select 'crew only: leg day tonight', id from public.crews;
insert into public.messages (body) values ('hello everyone');

set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
select 'teen charlie sees 0 adult crews: ' || count(*) from public.crews;
select 'teen joins adult crew by code (18 and over):'; select public.join_crew(current_setting('test.code'));
select 'teen sees public message, not crew message (1 0): ' || count(*) filter (where crew_id is null) || ' ' || count(*) filter (where crew_id is not null) from public.messages;
select 'teen posts into adult crew (error):'; insert into public.messages (body, crew_id) values ('hi', current_setting('test.crewid')::uuid);
select 'charlie makes a teen crew: ' || (public.create_crew('Rookies', '🐺', false) is not null);
select 'teen crew flagged teen: ' || teen || ', closed: ' || not is_open from public.crews;
reset role;
select set_config('test.teencode', (select code from public.crews where teen limit 1), false);
set role authenticated;

set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select 'closed crew by id from the list (no crew):'; select public.join_crew(null, (select id from public.crews where teen limit 1));
select 'delta joins closed teen crew by code: ' || (public.join_crew(current_setting('test.teencode')) is not null);
select 'teen board shows only teen crews (Rookies): ' || string_agg(name, ',') from public.crew_board();

set request.jwt.claim.sub = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
select 'echo (blocked by alpha) joins (can''t join):'; select public.join_crew(current_setting('test.code'));
select 'adult board shows Night Shift with 2: ' || string_agg(name || ' ' || members, ',') from public.crew_board();

set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'codes can''t be read directly (error):'; select code from public.crews;
select 'alpha reads crew chat (1): ' || count(*) from public.messages where crew_id is not null;
select 'emoji not on the list (error):'; select public.update_crew('Night Owls', '🦉', false);
select public.update_crew('Night Owls', '🐺', false);
select 'renamed: ' || name || ' ' || emoji || ' open=' || is_open from public.crews where not teen;
reset role;

-- Two people never get the bonus; with a third the goal is 900.
select public.award_xp('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 400, 'test', 'test:a1');
select public.award_xp('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 250, 'test', 'test:b1');
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select '2 people, 650/600 XP, no bonus (false 650): ' || goal_hit || ' ' || week_xp from public.my_crew();
set request.jwt.claim.sub = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
select 'foxtrot joins: ' || (public.join_crew(current_setting('test.code')) is not null);
reset role;
select public.award_xp('ffffffff-ffff-ffff-ffff-ffffffffffff', 260, 'test', 'test:f1');
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'goal hit, week xp includes the +50s (true 1060): ' || goal_hit || ' ' || week_xp from public.my_crew();
select 'again: no double bonus (1060): ' || week_xp from public.my_crew();
reset role;
select 'crew bonus: alpha 1, bravo 1: ' || string_agg(p.username || ' ' || (select count(*) from public.xp_events x where x.user_id = p.id and x.ref like 'crewgoal:%'), ', ' order by p.username) from public.profiles p where p.username in ('alpha','bravo');

-- ── Wins ──
select 'wins posted: alpha Bronze rank, crew goal, crew_1 badge: ' || string_agg(kind || ':' || key, ', ' order by id) from public.wins where shown and user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select public.set_share_wins(false);
reset role;
select public.award_xp('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 500, 'test', 'test:b2');
select 'bravo turned sharing off: nothing shown (0), Silver kept hidden (1): ' || count(*) filter (where shown) || ' ' || count(*) filter (where ref = 'rank:Silver') from public.wins where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select public.award_xp('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 300, 'test', 'test:e1');
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'alpha doesn''t see blocked echo''s wins (0): ' || count(*) from public.wins where user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select 'delta sees echo''s Bronze: ' || count(*) from public.wins where user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee' and key = 'Bronze';
insert into public.win_reactions (win_id, emoji) select id, '🔥' from public.wins where user_id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee' and key = 'Bronze';
select 'reaction saved: ' || count(*) from public.win_reactions;
select 'clients can''t post wins (error):'; insert into public.wins (user_id, kind, key, ref) values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'rank', 'Phantom', 'fake');
reset role;
-- A finished goal posts a win without its title; un-finishing removes it.
insert into public.goals (id, user_id, title) values ('99999999-9999-9999-9999-999999999999', 'dddddddd-dddd-dddd-dddd-dddddddddddd', 'Secret personal goal');
select public.award_xp('dddddddd-dddd-dddd-dddd-dddddddddddd', 200, 'Goal complete: Secret personal goal', 'goal:99999999-9999-9999-9999-999999999999');
select 'goal win, no title: ' || kind || ' "' || key || '"' from public.wins where ref like 'goal:%';
delete from public.xp_events where ref = 'goal:99999999-9999-9999-9999-999999999999';
select 'un-finished goal: win gone (0): ' || count(*) from public.wins where ref like 'goal:%';

-- ── Friend challenges ──
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'not friends (error):'; select public.challenge_friend('cccccccc-cccc-cccc-cccc-cccccccccccc', 'xp');
select 'bad type (error):'; select public.challenge_friend('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'pushups');
select 'alpha challenges bravo: ' || (public.challenge_friend('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'xp') is not null);
select 'second one with bravo (error):'; select public.challenge_friend('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'days');
select 'alpha can''t accept own (error):'; select public.challenge_respond((select id from public.challenges limit 1), true);
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'bravo sees it pending, sent by alpha: ' || status || ' ' || (not mine_sent) || ' ' || other_username from public.my_challenges();
select public.challenge_respond((select id from public.challenges limit 1), true);
reset role;
select public.award_xp('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 120, 'test', 'test:b3');
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'live score alpha 0, bravo 120: ' || status || ' ' || my_score || ' ' || other_score from public.my_challenges();
reset role;
-- Seven days pass.
update public.challenges set starts_at = now() - interval '8 days', ends_at = now() - interval '1 day';
update public.xp_events set created_at = now() - interval '3 days' where ref = 'test:b3';
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'finished, alpha lost 0-120: ' || status || ' ' || my_score || '-' || other_score || ' won=' || won || ' draw=' || draw from public.my_challenges();
reset role;
select 'bravo +100 once: ' || count(*) || ' ' || sum(amount) from public.xp_events where ref like 'challenge:%';
select 'bravo has challenge_1 badge: ' || ('challenge_1' = any (public.badges_of('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')));
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'calling again doesn''t pay twice: ' || count(*) from public.my_challenges();
select 'rematch (bravo challenges alpha): ' || (public.challenge_friend('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'workouts') is not null);
select 'bravo cancels it: '; select public.challenge_cancel((select id from public.challenges where status = 'pending'));
select 'status cancelled: ' || count(*) from public.challenges where status = 'cancelled';
set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
select 'charlie challenges delta, delta declines: ' || (public.challenge_friend('dddddddd-dddd-dddd-dddd-dddddddddddd', 'days') is not null);
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select public.challenge_respond((select id from public.challenges where status = 'pending'), false);
select 'declined: ' || status from public.my_challenges() where kind = 'days';
select 'others can''t see alpha/bravo challenges (0): ' || count(*) from public.challenges where 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' in (challenger, opponent);
reset role;

-- Blocking ends a challenge.
set role authenticated;
set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
select 'charlie challenges delta again: ' || (public.challenge_friend('dddddddd-dddd-dddd-dddd-dddddddddddd', 'xp') is not null);
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select public.block_user('cccccccc-cccc-cccc-cccc-cccccccccccc');
select 'blocked: no live challenges, list hides them (0 0): ' || (select count(*) from public.challenges where status in ('pending','active')) || ' ' || (select count(*) from public.my_challenges());
reset role;
delete from public.blocks where blocker = 'dddddddd-dddd-dddd-dddd-dddddddddddd';

-- ── Community challenge ──
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'first call picks this week: target scales with active people (>= 9): ' || (target >= 9) || ' ' || kind from public.community_challenge();
reset role;
update public.community_weeks set kind = 'workouts', target = 2, completed_at = null;
insert into public.workout_logs (user_id, day, focus, primary_muscles) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', (now() at time zone 'utc')::date, 'Push', '{chest}');
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'half way (1/2, 1 helper, mine 0, not done): ' || progress || '/' || target || ' ' || helpers || ' ' || mine || ' ' || completed from public.community_challenge();
reset role;
insert into public.workout_logs (user_id, day, focus, primary_muscles) values
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', (now() at time zone 'utc')::date, 'Pull', '{lats}');
set role authenticated;
set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
select 'reached (2/2 done): ' || progress || '/' || target || ' ' || completed from public.community_challenge();
reset role;
select 'helpers +50 (alpha, bravo), charlie none: ' || string_agg(p.username, ',' order by p.username) from public.profiles p where exists (select 1 from public.xp_events x where x.user_id = p.id and x.ref like 'community:%');
select 'community_1 badge for alpha: ' || ('community_1' = any (public.badges_of('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')));

-- Last week's goal reached with nobody looking: paid on the next visit.
insert into public.community_weeks (week, kind, target) values (public.game_week() - 7, 'workouts', 1);
insert into public.workout_logs (user_id, day, focus, primary_muscles) values ('ffffffff-ffff-ffff-ffff-ffffffffffff', public.game_week() - 3, 'Legs', '{quads}');
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'open community: ' || count(*) from public.community_challenge();
reset role;
select 'foxtrot paid for last week, once (1): ' || count(*) from public.xp_events where user_id = 'ffffffff-ffff-ffff-ffff-ffffffffffff' and ref = 'community:' || (public.game_week() - 7);

-- ── Leaving crews ──
set role authenticated;
set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
select 'charlie kicks delta: '; select public.kick_from_crew('dddddddd-dddd-dddd-dddd-dddddddddddd');
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select 'delta has no crew (0): ' || count(*) from public.my_crew();
select 'kicked delta can''t rejoin with the code (error):'; select public.join_crew(current_setting('test.teencode'));
select 'non-leader kick (error):'; select public.kick_from_crew('cccccccc-cccc-cccc-cccc-cccccccccccc');
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select public.leave_crew();
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'alpha left → bravo leads: ' || is_leader from public.my_crew();
select public.leave_crew();
reset role;
set role authenticated;
set request.jwt.claim.sub = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
select 'foxtrot leads now: ' || is_leader from public.my_crew();
select public.leave_crew();
reset role;
select 'last one out closes the crew and its chat (0 0): ' || (select count(*) from public.crews where not teen) || ' ' || (select count(*) from public.messages where crew_id is not null);
select 'public message stays (1): ' || count(*) from public.messages where crew_id is null;

-- ── Turning 18 ──
delete from public.crew_removed;
set role authenticated;
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select 'delta back in the teen crew: ' || (public.join_crew(current_setting('test.teencode')) is not null);
insert into public.messages (body, crew_id) values ('teen crew only', (select id from public.crews where teen));
reset role;
select set_config('test.teencrew', (select id::text from public.crews where teen limit 1), false);
update public.private_profiles set birthdate = '2000-01-01' where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
set role authenticated;
set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
select 'charlie turned 18: teen chat is closed (0): ' || count(*) from public.messages where crew_id is not null;
select 'and can''t post there (error):'; insert into public.messages (body, crew_id) values ('hey', current_setting('test.teencrew')::uuid);
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select 'delta leads, 1 member left: ' || is_leader || ' ' || jsonb_array_length(members) from public.my_crew();
reset role;

-- ── Plan locks (plans.sql is on locally): Free can't use crews or challenges ──
update public.private_profiles set trial_ends_at = now() - interval '1 minute' where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
set role authenticated;
set request.jwt.claim.sub = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
select 'free: create crew (locked:community):'; select public.create_crew('Free Crew', '🔥', true);
select 'free: community challenge (locked:community):'; select * from public.community_challenge();
select 'free: challenges (locked:ranks):'; select * from public.my_challenges();
select 'free: wins hidden (0): ' || count(*) from public.wins;
reset role;
