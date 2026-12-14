\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
insert into auth.users values ('88888888-8888-8888-8888-888888888888','q@x.com');
insert into storage.objects (bucket_id, name) values ('proofs', '88888888-8888-8888-8888-888888888888/q.jpg');
set role authenticated;
set request.jwt.claim.sub = '88888888-8888-8888-8888-888888888888';
select 'profile: ' || username from create_profile('quester','Q','2009-01-01');
select 'complete before start (none): ' || complete_quest(null);
select 'swap before start (error): ' || (swap_quest()).title;
select 'started: ' || title || ' expires in ~24h: ' || (expires_at between now() + interval '23 hours 59 minutes' and now() + interval '24 hours 1 minute') from start_quest();
select 'start again same quest: ' || ((select quest_key from start_quest()) = (select quest_key from quests));
select 'swapped to different: ' || ((select quest_key from quests) is distinct from (select quest_key from swap_quest())) from (select 1) t;
select 'swap twice (error): ' || (swap_quest()).title;
select 'no photo: ' || complete_quest(null);
select 'done: ' || complete_quest('88888888-8888-8888-8888-888888888888/q.jpg');
select 'again: ' || complete_quest('88888888-8888-8888-8888-888888888888/q.jpg');
select 'XP (105): ' || total_xp from profiles where id = auth.uid();
update quests set expires_at = now();
insert into quests (user_id, week_key, quest_key, title, expires_at) values (auth.uid(), current_date - 7, 'x', 'x', now());
reset role;
update public.quests set completed_at = null, week_key = public.quest_week(), expires_at = now() - interval '1 minute';
delete from public.xp_events where ref like 'quest:%';
set role authenticated;
set request.jwt.claim.sub = '88888888-8888-8888-8888-888888888888';
select 'expired: ' || complete_quest('88888888-8888-8888-8888-888888888888/q.jpg');
