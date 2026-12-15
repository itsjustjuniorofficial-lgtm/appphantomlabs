\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
-- Friends today, nudges, streaks together, reactions, blocking, moderators. Made-up people.
insert into auth.users values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a@x'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','b@x'),('cccccccc-cccc-cccc-cccc-cccccccccccc','c@x'),('dddddddd-dddd-dddd-dddd-dddddddddddd','d@x');
insert into public.profiles (id, username, display_name) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','alpha','Alpha A'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','bravo','Bravo B'),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc','charlie','Charlie C'),('dddddddd-dddd-dddd-dddd-dddddddddddd','delta','Delta D');
insert into public.private_profiles (id, birthdate) select id, '2000-01-01' from public.profiles;
insert into public.friendships (requester, addressee, status, accepted_at) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','accepted', now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','cccccccc-cccc-cccc-cccc-cccccccccccc','pending', null);
insert into public.habits (id, user_id, title, difficulty) values
  ('a0000000-0000-0000-0000-000000000001','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Read','easy'),
  ('b0000000-0000-0000-0000-000000000001','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Water','easy'),
  ('b0000000-0000-0000-0000-000000000002','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Gym','hard');
-- Alpha: active today and the 3 days before. Bravo: today, 1 and 2 days ago, and 4 days ago.
insert into public.habit_completions (habit_id, user_id, day)
  select 'a0000000-0000-0000-0000-000000000001','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', (now() at time zone 'utc')::date - x from generate_series(0, 3) x;
insert into public.habit_completions (habit_id, user_id, day)
  select 'b0000000-0000-0000-0000-000000000001','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', (now() at time zone 'utc')::date - x from unnest(array[0, 1, 2, 4]) x;
insert into public.habit_completions (habit_id, user_id, day)
  values ('b0000000-0000-0000-0000-000000000002','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', (now() at time zone 'utc')::date);
insert into public.workout_logs (user_id, day, focus, primary_muscles)
  values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', (now() at time zone 'utc')::date, 'Upper body', '{chest}');
insert into public.messages (user_id, body) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','hi from bravo'),('cccccccc-cccc-cccc-cccc-cccccccccccc','hi from charlie'),('dddddddd-dddd-dddd-dddd-dddddddddddd','hi from delta');

select 'streak together alpha+bravo (3): ' || public.streak_together('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', (now() at time zone 'utc')::date);
select 'streak together, asked for tomorrow, counts from today (3): ' || public.streak_together('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', (now() at time zone 'utc')::date + 1);
select 'streak together with nobody (0): ' || public.streak_together('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','dddddddd-dddd-dddd-dddd-dddddddddddd', (now() at time zone 'utc')::date);

set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'streak_together not callable by users (error):'; select public.streak_together('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', current_date);
select 'friends today (only bravo; 2 habits, worked out, together 3, not nudged): ' || string_agg(username || ' ' || habits_done || ' ' || worked_out || ' ' || together || ' ' || nudged, '; ')
  from public.friends_today((now() at time zone 'utc')::date);
select 'friends_today with a far-off date (0 rows): ' || count(*) from public.friends_today((now() at time zone 'utc')::date - 10);
select 'nudge bravo (sent): ' || public.nudge_friend('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', (now() at time zone 'utc')::date);
select 'nudge bravo again (already): ' || public.nudge_friend('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', (now() at time zone 'utc')::date);
select 'nudge pending charlie (not-friend): ' || public.nudge_friend('cccccccc-cccc-cccc-cccc-cccccccccccc', (now() at time zone 'utc')::date);
select 'nudge for last week (error):'; select public.nudge_friend('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', (now() at time zone 'utc')::date - 7);
select 'nudged shows in friends today (t): ' || nudged from public.friends_today((now() at time zone 'utc')::date);
select 'direct nudge insert (error):'; insert into public.nudges (from_user, to_user, day) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', current_date - 1);

set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'bravo sees nudge from alpha: ' || string_agg(username, ',') from public.my_nudges();
select public.nudges_seen();
select 'after seen (0): ' || count(*) from public.my_nudges();

-- Reactions
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
insert into public.message_reactions (message_id, emoji) select id, '🔥' from public.messages where body = 'hi from bravo';
insert into public.message_reactions (message_id, emoji) select id, '💪' from public.messages where body = 'hi from bravo';
select 'odd emoji (error):'; insert into public.message_reactions (message_id, emoji) select id, '💩' from public.messages where body = 'hi from bravo';
select 'react as someone else (error):'; insert into public.message_reactions (message_id, user_id, emoji) select id, 'cccccccc-cccc-cccc-cccc-cccccccccccc', '😂' from public.messages where body = 'hi from bravo';
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'bravo sees 2 reactions: ' || count(*) from public.message_reactions;
delete from public.message_reactions where emoji = '🔥';
select 'bravo can''t remove alpha''s reaction (still 2): ' || count(*) from public.message_reactions;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
delete from public.message_reactions where emoji = '🔥';
select 'alpha removed own (1): ' || count(*) from public.message_reactions;

-- Blocking
select 'before block, alpha sees 3 messages: ' || count(*) from public.messages;
select public.block_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select public.block_user('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
select 'after block, alpha sees 2 (no bravo): ' || count(*) || ' ' || bool_and(body <> 'hi from bravo') from public.messages;
select 'block ended the friendship (0 friends today): ' || count(*) from public.friends_today((now() at time zone 'utc')::date);
select 'my blocks (bravo only; blocking yourself does nothing): ' || string_agg(username, ',') from public.my_blocks();
select 'direct block insert (error):'; insert into public.blocks (blocker, blocked) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','dddddddd-dddd-dddd-dddd-dddddddddddd');
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'bravo still sees all 3 (blocking is one way): ' || count(*) from public.messages;
select 'bravo can''t see who blocked them (0): ' || count(*) from public.blocks;
select 'bravo friend-requests alpha (error):'; select public.friend_request('alpha');
select 'bravo nudges alpha (not-friend): ' || public.nudge_friend('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', (now() at time zone 'utc')::date);
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select public.unblock_user('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
select 'after unblock, alpha sees 3: ' || count(*) from public.messages;
select 'can friend again: ' || public.friend_request('bravo');

-- Moderators
select 'not a moderator (f): ' || public.is_moderator();
select 'queue as non-moderator (error):'; select * from public.mod_queue();
select 'mod_act as non-moderator (error):'; select public.mod_act((select id from public.messages where body = 'hi from delta'), 'remove');
select 'can''t add yourself as moderator (error):'; insert into public.moderators (user_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
insert into public.message_reports (message_id, reason) select id, 'spam' from public.messages where body = 'hi from delta';
insert into public.message_reports (message_id, reason) select id, 'mean' from public.messages where body = 'hi from charlie';
reset role;
insert into public.moderators (user_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'moderator (t): ' || public.is_moderator();
select 'queue (charlie, delta): ' || string_agg(author || ':' || reports || ':' || array_to_string(reasons, '/'), ', ' order by author) from public.mod_queue();
select public.mod_act((select message_id from public.mod_queue() where author = 'delta'), 'ban');
select public.mod_act((select message_id from public.mod_queue() where author = 'charlie'), 'keep');
select 'queue empty after decisions (0): ' || count(*) from public.mod_queue();
reset role;
select 'delta''s message hidden (t): ' || (hidden_at is not null) from public.messages where body = 'hi from delta';
select 'charlie''s message still visible (t): ' || (hidden_at is null) from public.messages where body = 'hi from charlie';
select 'log: ' || string_agg(action, ',' order by id) from public.moderation_log;
set role authenticated;
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select 'banned delta posts (error):'; insert into public.messages (body) values ('let me back');
select 'delta reads the ban list (error):'; select count(*) from public.community_bans;
select 'delta reads moderators (error):'; select count(*) from public.moderators;
set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
insert into public.message_reports (message_id, reason) select id, 'spam' from public.messages where body = 'hi from bravo';
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'a new report shows up (bravo): ' || string_agg(author, ',') from public.mod_queue();
select 'ban list (delta): ' || string_agg(username, ',') from public.mod_bans();
select public.mod_unban('dddddddd-dddd-dddd-dddd-dddddddddddd');
select 'ban list empty (0): ' || count(*) from public.mod_bans();
set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
insert into public.messages (body) values ('thanks');
select 'unbanned delta can post (1): ' || count(*) from public.messages where body = 'thanks';

-- Free accounts (trial over, no plan): friends and reactions are locked.
reset role;
update public.private_profiles set trial_ends_at = now() - interval '1 day' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
insert into public.friendships (requester, addressee, status, accepted_at) values ('dddddddd-dddd-dddd-dddd-dddddddddddd','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','accepted', now());
select id as mid from public.messages where body = 'hi from charlie' \gset
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'free: friends today (0): ' || count(*) from public.friends_today((now() at time zone 'utc')::date);
select 'free: nudge (error):'; select public.nudge_friend('dddddddd-dddd-dddd-dddd-dddddddddddd', (now() at time zone 'utc')::date);
select 'free: react (error):'; insert into public.message_reactions (message_id, emoji) values (:mid, '😂');
select 'free: reactions hidden (0): ' || count(*) from public.message_reactions;
