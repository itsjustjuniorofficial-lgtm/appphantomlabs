\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
-- Friend challenges. Made-up people: alpha, bravo, echo, foxtrot are adults; charlie is a teen. echo is blocked by alpha.
insert into auth.users values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a@x'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','b@x'),('cccccccc-cccc-cccc-cccc-cccccccccccc','c@x'),('dddddddd-dddd-dddd-dddd-dddddddddddd','d@x'),('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','e@x'),('ffffffff-ffff-ffff-ffff-ffffffffffff','f@x');
insert into public.profiles (id, username, display_name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','alpha','Alpha'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','bravo','Bravo'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc','charlie','Charlie'),('dddddddd-dddd-dddd-dddd-dddddddddddd','delta','Delta'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','echo','Echo'),('ffffffff-ffff-ffff-ffff-ffffffffffff','foxtrot','Foxtrot');
insert into public.private_profiles (id, birthdate) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','2000-01-01'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','2001-05-05'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc','2011-03-03'),('dddddddd-dddd-dddd-dddd-dddddddddddd','2000-07-07'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','1999-09-09'),('ffffffff-ffff-ffff-ffff-ffffffffffff','1998-02-02');
insert into public.blocks (blocker, blocked) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee');
create function pg_temp.xp(u text) returns integer language sql as $$ select total_xp from public.profiles where username = u $$;
create function pg_temp.has(u text) returns integer language sql as $$ select coalesce(sum(amount),0)::integer from public.xp_events e join public.profiles p on p.id = e.user_id where p.username = u $$;
grant execute on function pg_temp.xp(text), pg_temp.has(text) to authenticated;

-- ── Groups ──
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'no group yet (t): ' || (public.my_group() is null);
select 'challenge without a group (error):'; select public.start_challenge('run5', null, null, null, 1);
select 'bad name (error):'; select public.create_crew('fuck crew', '👻', false);
select 'alpha starts Night Owls (t): ' || (public.create_crew('  Night   Owls ', '👻', false) is not null);
reset role;
select set_config('t.code', (select code from public.crews limit 1), false) is null;
select set_config('t.gid', (select id::text from public.crews limit 1), false) is null;
select set_config('t.day', (now() at time zone 'utc')::date::text, false) is null;
set role authenticated;

set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'outsider sees 0 groups, 0 members: ' || (select count(*) from public.crews) || ' ' || (select count(*) from public.crew_members);
select 'outsider sees no list of groups (0): ' || count(*) from public.crew_board();
select 'wrong code (none): ' || (public.peek_group('ZZZZZZ')->>'state');
select 'joining with a wrong code gives null (t): ' || (public.join_crew('ZZZZZZ') is null);
select 'peek shows the name and who is in: ' || (p->>'state') || ' ' || (p->>'name') || ' ' || (p->'people'->0->>'username') from (select public.peek_group(lower(current_setting('t.code'))) p) x;
select 'joining by id is closed (error):'; select public.join_crew(null, current_setting('t.gid')::uuid);
select 'bravo joins (t): ' || (public.join_crew(current_setting('t.code')) is not null);
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select 'delta joins (t): ' || (public.join_crew(current_setting('t.code')) is not null);
set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
select 'teen peeks at an adult group (age false): ' || (p->>'state') || ' ' || (p->>'teen') from (select public.peek_group(current_setting('t.code')) p) x;
select 'teen joins (error, 18 and over):'; select public.join_crew(current_setting('t.code'));
set request.jwt.claim.sub = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
select 'blocked person (no): ' || (public.peek_group(current_setting('t.code'))->>'state');
select 'guessing codes stops after 15 (error at the end):';
select count(*) from (select public.peek_group('AAAA' || lpad(i::text, 2, '0')) from generate_series(1, 14) i) x where peek_group->>'state' = 'none';
select public.join_crew('AAAAAA') is null; select public.peek_group('BBBBBB');

-- ── Starting challenges ──
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select '100 pull-ups in 1 day (error, more time):'; select public.start_challenge('pullups', null, null, null, 1);
select 'preset ignores your own numbers, 100 for 100 XP: ' || (c->>'target') || ' for ' || (c->>'xp') from (select public.start_challenge('pullups', 'easy', 'reps', 1, 3)) x, lateral (select g->'live'->0 as c from public.my_group() g) y;
select 'same one twice (error):'; select public.start_challenge('pullups', null, null, null, 3);
select 'own one always pays 50: ' || (g->'live'->1->>'title') || ' ' || (g->'live'->1->>'xp') from (select public.start_challenge(null, 'Shoot 50  free throws', 'times', 50, 3)) x, lateral (select public.my_group() g) y;
select 'unsafe ones (6 errors):';
select public.start_challenge(null, 'No eating for a day', 'days', 1, 1);
select public.start_challenge(null, 'Skip dinner', 'days', 1, 1);
select public.start_challenge(null, 'Lose 5 pounds', 'times', 5, 7);
select public.start_challenge(null, 'Stay awake all night', 'nights', 1, 1);
select public.start_challenge(null, 'Drink 5 beers', 'times', 5, 1);
select public.start_challenge(null, 'Fasting', 'hours', 24, 1);
select 'swearing (error):'; select public.start_challenge(null, 'fuck around', 'times', 5, 1);
select '3 nights in 1 day (error):'; select public.start_challenge(null, 'Bed by 10', 'nights', 3, 1);
select 'half a rep (error):'; select public.start_challenge(null, 'Muscle ups', 'reps', 1.5, 1);
select 'huge (error):'; select public.start_challenge(null, 'Push it', 'reps', 99999, 7);
select 'only for bravo (2 people): ' || jsonb_array_length(c->'people') || ', everyone ' || (c->>'everyone') from (select public.start_challenge('run1', null, null, null, 1, array['bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb']::uuid[])) x, lateral (select e as c from public.my_group() g, jsonb_array_elements(g->'live') e where e->>'preset' = 'run1') y;
select 'for a stranger (error):'; select public.start_challenge('read', null, null, null, 7, array['ffffffff-ffff-ffff-ffff-ffffffffffff']::uuid[]);
select 'nobody reads the tables directly (4 errors):'; select * from public.group_challenges; select * from public.group_logs; select * from public.group_votes; insert into public.group_logs (challenge_id, user_id, amount, day) values (gen_random_uuid(), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 5, current_date);
reset role;
select set_config('t.pull', (select id::text from public.group_challenges where preset = 'pullups'), false) is null;
select set_config('t.run', (select id::text from public.group_challenges where preset = 'run1'), false) is null;
select set_config('t.shots', (select id::text from public.group_challenges where preset is null), false) is null;
set role authenticated;

-- ── Doing them ──
select 'alpha adds 40: total 40, not finished, +40 XP: ' || public.log_challenge(current_setting('t.pull')::uuid, 40, current_setting('t.day')::date)::text;
select 'XP 40 40: ' || pg_temp.xp('alpha') || ' ' || pg_temp.has('alpha');
select 'negative, zero, 1000, 2.5 (4 errors):'; select public.log_challenge(current_setting('t.pull')::uuid, -5, current_setting('t.day')::date); select public.log_challenge(current_setting('t.pull')::uuid, 0, current_setting('t.day')::date); select public.log_challenge(current_setting('t.pull')::uuid, 1000, current_setting('t.day')::date); select public.log_challenge(current_setting('t.pull')::uuid, 2.5, current_setting('t.day')::date);
select 'a day last week (error):'; select public.log_challenge(current_setting('t.pull')::uuid, 5, current_setting('t.day')::date - 7);
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select 'delta adds to the run that is not theirs (error):'; select public.log_challenge(current_setting('t.run')::uuid, 1, current_setting('t.day')::date);
set request.jwt.claim.sub = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
select 'stranger adds (error):'; select public.log_challenge(current_setting('t.pull')::uuid, 10, current_setting('t.day')::date);
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'bravo adds 90, then 30: finished first, +125 in all: ' || public.log_challenge(current_setting('t.pull')::uuid, 90, current_setting('t.day')::date)::text || ' ' || public.log_challenge(current_setting('t.pull')::uuid, 30, current_setting('t.day')::date)::text;
select 'XP 125: ' || pg_temp.xp('bravo');
select 'more after finishing pays nothing (125): ' || (public.log_challenge(current_setting('t.pull')::uuid, 20, current_setting('t.day')::date)->>'xp') || ' ' || pg_temp.xp('bravo');
select 'bravo votes on their own (error):'; select public.vote_log((select max((l->>'id')::bigint) from public.my_group() g, jsonb_array_elements(g->'live') c, jsonb_array_elements(c->'logs') l where l->>'user' like 'bbbb%'), true);

-- ── Not buying it ── bravo's first 90
reset role;
select set_config('t.log', (select min(id)::text from public.group_logs where user_id::text like 'bbbb%'), false) is null;
set role authenticated;
set request.jwt.claim.sub = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
select 'stranger votes (error):'; select public.vote_log(current_setting('t.log')::bigint, false);
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select public.vote_log(current_setting('t.log')::bigint, false);
select 'one No way changes nothing (125): ' || pg_temp.xp('bravo');
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select public.vote_log(current_setting('t.log')::bigint, false);
select 'two: the 90 is out, 50 left, bonus gone, and their XP log stays private (50 0): ' || pg_temp.xp('bravo') || ' ' || pg_temp.has('bravo');
select 'shown as struck with 2 no votes: ' || (l->>'struck') || ' ' || (l->>'no') || ' mine ' || (l->>'mine') from public.my_group() g, jsonb_array_elements(g->'live') c, jsonb_array_elements(c->'logs') l where l->>'id' = current_setting('t.log');
select public.vote_log(current_setting('t.log')::bigint, true);
select 'delta changes their mind (125): ' || pg_temp.xp('bravo');
select public.vote_log(current_setting('t.log')::bigint, null);
select 'delta undoing someone else''s (error):'; select public.undo_log(current_setting('t.log')::bigint);
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select public.undo_log(current_setting('t.log')::bigint);
select 'bravo takes the 90 back (50): ' || pg_temp.xp('bravo') || ' ' || pg_temp.has('bravo');
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'alpha finishes first now (+60 +25): ' || public.log_challenge(current_setting('t.pull')::uuid, 60, current_setting('t.day')::date)::text;
select 'call off one people started (error):'; select public.cancel_group_challenge(current_setting('t.pull')::uuid);
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select 'delta calls off alpha''s (error):'; select public.cancel_group_challenge(current_setting('t.shots')::uuid);
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select public.cancel_group_challenge(current_setting('t.shots')::uuid);
select 'called off, 2 left: ' || jsonb_array_length(public.my_group()->'live');
select 'nights: one a day (second is an error):'; select public.start_challenge('nophone', null, null, null, 7) is null;
select public.log_challenge((select (c->>'id')::uuid from public.my_group() g, jsonb_array_elements(g->'live') c where c->>'preset' = 'nophone'), 1, current_setting('t.day')::date);
select public.log_challenge((select (c->>'id')::uuid from public.my_group() g, jsonb_array_elements(g->'live') c where c->>'preset' = 'nophone'), 1, current_setting('t.day')::date);
select 'two nights at once (error):'; select public.log_challenge((select (c->>'id')::uuid from public.my_group() g, jsonb_array_elements(g->'live') c where c->>'preset' = 'nophone'), 2, current_setting('t.day')::date + 1);
select 'board this week (alpha 141, bravo 50, delta 0): ' || string_agg((m->>'username') || ' ' || (m->>'week_xp'), ', ' order by (m->>'week_xp')::int desc) from public.my_group() g, jsonb_array_elements(g->'members') m;
select 'finished 1, first 1: ' || (g->>'finished') || ' ' || (g->>'firsts') from public.my_group() g;

-- ── Time ──
reset role;
insert into public.xp_events (user_id, amount, reason, ref, created_at) values
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 100, 'old one', 'gc:999001', (public.game_week() - 3)::timestamp at time zone 'utc'),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd', 400, 'old habit', 'habit:x', (public.game_week() - 3)::timestamp at time zone 'utc');
update public.crew_members set joined_at = now() - interval '30 days';
update public.group_challenges set ends_at = now() - interval '1 minute' where id::text = current_setting('t.pull');
set role authenticated;
select 'last week was bravo''s, habits from before don''t count: ' || (m->>'username') || ' ' || (g->'last_week'->>'xp') from public.my_group() g, jsonb_array_elements(g->'members') m where m->>'id' = g->'last_week'->>'id';
select 'ended one moves to past, winner on top: ' || (c->>'title') || ' ' || left(c->'people'->0->>'id', 4) || ', live ' || jsonb_array_length(g->'live') from public.my_group() g, jsonb_array_elements(g->'past') c;
select 'after the end: add, vote, undo (3 errors):'; select public.log_challenge(current_setting('t.pull')::uuid, 5, current_setting('t.day')::date);
reset role; select set_config('t.log', (select max(id)::text from public.group_logs where user_id::text like 'bbbb%'), false) is null;
select set_config('t.mine', (select min(id)::text from public.group_logs where user_id::text like 'aaaa%'), false) is null; set role authenticated;
select public.vote_log(current_setting('t.log')::bigint, false); select public.undo_log(current_setting('t.mine')::bigint);

-- ── Leaving ──
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select public.leave_crew();
select 'delta out: no group, sees nothing (t 0): ' || (public.my_group() is null) || ' ' || (select count(*) from public.crews);
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select public.kick_from_crew('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'removed person peeks (no): ' || (public.peek_group(current_setting('t.code'))->>'state');
select 'bravo keeps their XP (150): ' || pg_temp.xp('bravo');
reset role;
select 'everyone''s total matches the log (t): ' || bool_and(p.total_xp = coalesce((select sum(amount) from public.xp_events e where e.user_id = p.id), 0)) from public.profiles p;
delete from auth.users where email = 'a@x';
select 'deleting an account cleans up (0 0): ' || (select count(*) from public.group_logs where user_id::text like 'aaaa%') || ' ' || (select count(*) from public.crew_members);

-- ── Reminders ──
insert into public.crews (id, name, code, teen, leader) values ('11111111-1111-1111-1111-111111111111', 'Early Birds', 'BRDS22', false, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
insert into public.crew_members (crew_id, user_id, joined_at) values ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', now() - interval '20 days'), ('11111111-1111-1111-1111-111111111111', 'dddddddd-dddd-dddd-dddd-dddddddddddd', now() - interval '20 days');
-- A time zone where it's 7pm right now.
select set_config('t.tz', (select 'Etc/GMT' || case when o > 0 then '-' || o when o < 0 then '+' || -o else '' end from (select ((19 - extract(hour from now() at time zone 'utc')::int + 36) % 24) - 12 as o) x), false) is null;
insert into public.push_subs (user_id, endpoint, p256dh, auth) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'https://fcm.googleapis.com/x', repeat('k', 87), repeat('a', 22));
insert into public.push_prefs (user_id, tz, hour, daily, friends) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', current_setting('t.tz'), 19, true, true);
select 'nothing going: no reminder (0): ' || count(*) from public.push_claim();
set role authenticated; set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select public.start_challenge('run5', null, null, null, 3) is null; reset role;
select set_config('t.r5', (select id::text from public.group_challenges where preset = 'run5'), false) is null;
select 'delta started one: ' || kind || ' ' || (data->>'from') || ' ' || (data->>'title') from public.push_claim();
select 'not again right after (0): ' || count(*) from public.push_claim();
update public.push_log set sent_at = sent_at - interval '3 hours';
set role authenticated; select public.log_challenge(current_setting('t.r5')::uuid, 5, current_setting('t.day')::date) is null; reset role;
select 'delta finished it: ' || kind || ' ' || (data->>'from') from public.push_claim();
update public.push_log set sent_at = sent_at - interval '1 day';
update public.crew_members set joined_at = now() - interval '5 days';
select 'the evening one, 5 miles left: ' || kind || ' ' || (data->>'left') || ' ' || (data->>'unit') from public.push_claim();
update public.push_log set sent_at = sent_at - interval '1 day';
delete from public.push_log where kind = 'daily';
insert into public.group_logs (challenge_id, user_id, amount, day) values (current_setting('t.r5')::uuid, 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 1, (now() at time zone current_setting('t.tz'))::date);
select 'did some today: quiet (0): ' || count(*) from public.push_claim();
select 'app numbers count challenge days (1): ' || count(*) from public.active_days('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
