-- Phantom Labs: editing habits, and limits that keep XP fair.
--
-- 1. Habits can be edited: name, icon, difficulty and whether they need a photo.
-- 2. New rows always start fresh: the server sets the dates and "done" flags.
-- 3. Limits so goals and habits can't be created over and over just for XP:
--      15 active habits, 10 new habits a day,
--      5 active goals, 5 new goals a week, 8 milestones per goal,
--      milestone XP for the first 3 milestones checked off each day,
--      the goal bonus only for goals at least 2 days old.
-- Safe to run more than once.

grant update (title, icon, difficulty, proof_prompt, archived_at) on public.habits to authenticated;

-- Creations are logged separately, so deleting and re-adding still counts.
create table if not exists public.creation_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);
create index if not exists creation_log_recent on public.creation_log (user_id, kind, created_at);
alter table public.creation_log enable row level security; -- no policies: only the functions below use it

create or replace function public.before_habit_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.created_at := now();
  new.archived_at := null;
  if (select count(*) from public.habits where user_id = new.user_id and archived_at is null) >= 15 then
    raise exception using errcode = 'P0001', message = 'You can have up to 15 habits at a time. Delete one first.';
  end if;
  if (select count(*) from public.creation_log
      where user_id = new.user_id and kind = 'habit' and created_at > now() - interval '24 hours') >= 10 then
    raise exception using errcode = 'P0001', message = 'You’ve added a lot of habits today. Try again tomorrow.';
  end if;
  insert into public.creation_log (user_id, kind) values (new.user_id, 'habit');
  return new;
end;
$$;
drop trigger if exists habit_limits on public.habits;
create trigger habit_limits before insert on public.habits
  for each row execute function public.before_habit_insert();

create or replace function public.before_goal_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.created_at := now();
  new.completed_at := null;
  if (select count(*) from public.goals where user_id = new.user_id and completed_at is null) >= 5 then
    raise exception using errcode = 'P0001', message = 'You can have 5 goals going at once. Finish or delete one first.';
  end if;
  if (select count(*) from public.creation_log
      where user_id = new.user_id and kind = 'goal' and created_at > now() - interval '7 days') >= 5 then
    raise exception using errcode = 'P0001', message = 'You’ve started 5 goals this week. Give it a few days before adding more.';
  end if;
  insert into public.creation_log (user_id, kind) values (new.user_id, 'goal');
  return new;
end;
$$;
drop trigger if exists goal_limits on public.goals;
create trigger goal_limits before insert on public.goals
  for each row execute function public.before_goal_insert();

create or replace function public.before_milestone_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.done := false;
  if (select count(*) from public.milestones where goal_id = new.goal_id) >= 8 then
    raise exception using errcode = 'P0001', message = 'A goal can have up to 8 milestones.';
  end if;
  return new;
end;
$$;
drop trigger if exists milestone_limits on public.milestones;
create trigger milestone_limits before insert on public.milestones
  for each row execute function public.before_milestone_insert();

-- Same as before, plus: milestone XP for the first 3 a day, and the goal bonus
-- only once the goal is at least 2 days old.
create or replace function public.toggle_milestone(p_milestone_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  m public.milestones;
  g public.goals;
  now_done boolean;
  complete boolean;
  today_count integer;
begin
  select ms.* into m from public.milestones ms
    join public.goals gg on gg.id = ms.goal_id
    where ms.id = p_milestone_id and gg.user_id = me;
  if not found then
    raise exception using errcode = 'P0001', message = 'Milestone not found.';
  end if;
  select * into g from public.goals where id = m.goal_id;

  update public.milestones set done = not done where id = m.id returning done into now_done;
  if now_done then
    select count(*) into today_count from public.xp_events
      where user_id = me and ref like 'milestone:%' and created_at >= date_trunc('day', now());
    if today_count < 3 then
      perform public.award_xp(me, 50, 'Milestone: ' || m.title, 'milestone:' || m.id);
    end if;
  else
    delete from public.xp_events where user_id = me and ref = 'milestone:' || m.id;
  end if;

  select bool_and(done) into complete from public.milestones where goal_id = g.id;
  if complete and g.completed_at is null then
    update public.goals set completed_at = now() where id = g.id;
    if g.created_at <= now() - interval '2 days' then
      perform public.award_xp(me, 200, 'Goal complete: ' || g.title, 'goal:' || g.id);
    end if;
  elsif not complete and g.completed_at is not null then
    update public.goals set completed_at = null where id = g.id;
    delete from public.xp_events where user_id = me and ref = 'goal:' || g.id;
  end if;
  return now_done;
end;
$$;
