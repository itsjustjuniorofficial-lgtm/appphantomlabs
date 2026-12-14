\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
insert into auth.users values ('44444444-4444-4444-4444-444444444444','lim@x.com');
set role authenticated;
set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
select 'profile: ' || username from create_profile('limits','Lim','2005-01-01');
create temp table ids (k text, id uuid);
grant all on ids to authenticated;

-- New rows start fresh, even if the app sends other values
insert into goals (title, created_at, completed_at) values ('Backdated', now() - interval '30 days', now());
select 'goal created today (backdate ignored): ' || (created_at > now() - interval '1 minute' and completed_at is null) from goals where title = 'Backdated';
insert into milestones (goal_id, title, done) select id, 'pre-done', true from goals where title = 'Backdated';
select 'milestone forced not done: ' || (not done) from milestones where title = 'pre-done';

-- Goal finished on day 1: milestones pay, bonus doesn't
insert into goals (title) values ('Run 5K');
insert into milestones (goal_id, title, position) select id, unnest(array['1 mile','5K']), unnest(array[0,1]) from goals where title = 'Run 5K';
select toggle_milestone(id) from milestones where goal_id = (select id from goals where title='Run 5K');
select 'XP after same-day goal (expect 100): ' || total_xp from profiles where id = auth.uid();
-- 3rd milestone today pays, 4th doesn't
select toggle_milestone(id) from milestones where title = 'pre-done';
select 'XP after 3rd milestone (expect 150): ' || total_xp from profiles where id = auth.uid();
insert into goals (title) values ('Read');
insert into milestones (goal_id, title) select id, 'book 1' from goals where title = 'Read';
select toggle_milestone(id) from milestones where title = 'book 1';
select 'XP after 4th milestone today (expect 150): ' || total_xp from profiles where id = auth.uid();

-- Goal older than 2 days: bonus paid when finished
reset role;
update public.goals set created_at = now() - interval '3 days' where title = 'Run 5K';
delete from public.xp_events where ref like 'milestone:%' and reason = 'Milestone: book 1';
set role authenticated;
set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
select toggle_milestone(id) from milestones where title = '5K';  -- uncheck
select toggle_milestone(id) from milestones where title = '5K';  -- check again: 3rd today, goal complete
select 'XP after finishing a 3-day-old goal (expect 350): ' || total_xp from profiles where id = auth.uid();

-- Milestone limit (8 per goal)
insert into goals (title) values ('Big');
insert into milestones (goal_id, title) select id, 'm' || g from goals, generate_series(1,8) g where title = 'Big';
select 'milestones on Big: ' || count(*) from milestones where goal_id = (select id from goals where title='Big');
insert into milestones (goal_id, title) select id, 'm9' from goals where title = 'Big';
-- Active goal limit (5)
insert into goals (title) values ('G5');
select 'active goals: ' || count(*) from goals where completed_at is null;
insert into goals (title) values ('G6');

-- Habits: 15 active, 10 new per day
insert into habits (title, difficulty) select 'h' || g, 'easy' from generate_series(1,10) g;
select 'habits: ' || count(*) from habits;
insert into habits (title, difficulty) values ('h11', 'easy');
-- edit difficulty and photo
update habits set difficulty = 'hard', proof_prompt = 'Show it' where title = 'h1';
select 'h1 edited: ' || difficulty || ' / ' || proof_prompt from habits where title = 'h1';
-- deleting and re-adding still counts toward the daily limit
delete from habits where title = 'h2';
insert into habits (title, difficulty) values ('h2 again', 'easy');
-- still can't edit created_at or anything not granted
update habits set created_at = now() - interval '9 days' where title = 'h1';
