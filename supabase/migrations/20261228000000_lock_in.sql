-- Phantom Labs: the 30-day Lock In, and gym + Lock In numbers for crews.
--
-- Pick 1 to 5 of your habits. Every day you finish all of them fills one of 30
-- squares. A missed day costs nothing: the squares you have stay, and there is
-- no deadline. The 30th square pays +300 XP, once per Lock In.
--
-- Safe to run more than once. Run it after 20261227000000_workouts_pushups.sql.

create table if not exists public.lock_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  habit_ids uuid[] not null check (cardinality(habit_ids) between 1 and 5),
  started_on date not null,
  finished_at timestamptz,
  -- They stopped it themselves.
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
-- One at a time.
create unique index if not exists lock_ins_one on public.lock_ins (user_id) where finished_at is null and ended_at is null;

create table if not exists public.lock_in_days (
  lock_in_id uuid not null references public.lock_ins (id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (lock_in_id, day)
);

-- Nobody reads or writes these directly: everything goes through the functions
-- below, so squares can't be made up.
alter table public.lock_ins enable row level security;
alter table public.lock_in_days enable row level security;
revoke all on public.lock_ins, public.lock_in_days from public, anon, authenticated;

-- Finishing one is a win for the feed.
alter table public.wins drop constraint if exists wins_kind_check;
alter table public.wins add constraint wins_kind_check
  check (kind in ('rank', 'badge', 'goal', 'challenge', 'crew_goal', 'boss', 'lockin'));

-- Fills the day's square if every picked habit is done. Picked habits that
-- were deleted since don't count against you.
create or replace function public.lock_in_mark(p_user uuid, p_day date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  l public.lock_ins;
  all_done boolean;
begin
  -- "for update": two habits tapped at the same moment wait for each other.
  select * into l from public.lock_ins
    where user_id = p_user and finished_at is null and ended_at is null for update;
  if not found or p_day < l.started_on then
    return;
  end if;
  select bool_and(exists (select 1 from public.habit_completions c where c.habit_id = h.id and c.day = p_day)) into all_done
    from public.habits h where h.id = any (l.habit_ids) and h.user_id = p_user and h.archived_at is null;
  if not coalesce(all_done, false) then
    return;
  end if;
  insert into public.lock_in_days (lock_in_id, day) values (l.id, p_day) on conflict do nothing;
  if (select count(*) from public.lock_in_days where lock_in_id = l.id) >= 30 then
    update public.lock_ins set finished_at = now() where id = l.id;
    perform public.award_xp(p_user, 300, '30-day Lock In finished', 'lockin:' || l.id);
    perform public.add_win(p_user, 'lockin', '30', 'lockin:' || l.id);
  end if;
end;
$$;
revoke execute on function public.lock_in_mark(uuid, date) from public, anon, authenticated;

-- Runs whenever a habit is checked or unchecked.
create or replace function public.lock_in_follow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Checking off a habit must always work, whatever happens in here.
  begin
    if tg_op = 'INSERT' then
      perform public.lock_in_mark(new.user_id, new.day);
    elsif exists (select 1 from public.habits where id = old.habit_id) then
      delete from public.lock_in_days d using public.lock_ins l
        where d.lock_in_id = l.id and d.day = old.day and l.user_id = old.user_id
          and l.finished_at is null and l.ended_at is null and old.habit_id = any (l.habit_ids);
    end if;
  exception when others then
    null;
  end;
  return null;
end;
$$;
drop trigger if exists lock_in_follow on public.habit_completions;
create trigger lock_in_follow
  after insert or delete on public.habit_completions
  for each row execute function public.lock_in_follow();

-- Your Lock In: the one that's on, or else the last one you finished.
create or replace function public.my_lock_in(p_day date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'Sign in first.';
  end if;
  -- Deleting the one habit that wasn't done yet can complete today.
  if p_day between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1 then
    perform public.lock_in_mark(me, p_day);
  end if;
  return jsonb_build_object(
    'finished', (select count(*) from public.lock_ins where user_id = me and finished_at is not null),
    'now', (
      select jsonb_build_object(
        'started_on', l.started_on, 'finished_at', l.finished_at, 'habit_ids', l.habit_ids,
        'days', coalesce((select jsonb_agg(d.day order by d.day) from public.lock_in_days d where d.lock_in_id = l.id), '[]'::jsonb))
      from public.lock_ins l
      where l.user_id = me and l.ended_at is null
      order by (l.finished_at is null) desc, l.finished_at desc
      limit 1)
  );
end;
$$;

-- Start one, or change the habits of the one that's on (you keep your squares).
create or replace function public.set_lock_in(p_habits uuid[], p_day date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  picked uuid[];
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'Sign in first.';
  end if;
  if p_day is null or abs(p_day - (now() at time zone 'utc')::date) > 1 then
    raise exception using errcode = 'P0001', message = 'A Lock In starts today. Check the date on your phone.';
  end if;
  select array_agg(id) into picked from public.habits where id = any (p_habits) and user_id = me and archived_at is null;
  if coalesce(cardinality(picked), 0) not between 1 and 5 then
    raise exception using errcode = 'P0001', message = 'Pick 1 to 5 of your habits.';
  end if;
  perform pg_advisory_xact_lock(hashtext('lockin:' || me));
  update public.lock_ins set habit_ids = picked where user_id = me and finished_at is null and ended_at is null;
  if not found then
    insert into public.lock_ins (user_id, habit_ids, started_on) values (me, picked, p_day);
  end if;
  -- Already did them today? Then today counts.
  perform public.lock_in_mark(me, p_day);
end;
$$;

create or replace function public.stop_lock_in()
returns void
language sql
security definer
set search_path = public
as $$
  update public.lock_ins set ended_at = now() where user_id = auth.uid() and finished_at is null and ended_at is null;
$$;

-- What your crew has been up to: workouts this week and Lock In squares.
-- Only numbers. Nobody sees which habits someone picked.
create or replace function public.crew_activity()
returns table (user_id uuid, workouts integer, lock_days integer, lock_last date, lock_finished boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  my_crew_id uuid := (select cm.crew_id from public.crew_members cm where cm.user_id = auth.uid());
begin
  if not public.feature_ok('community') then
    raise exception using errcode = 'P0001', message = 'locked:community';
  end if;
  return query
  select cm.user_id,
         (select count(*)::integer from public.workout_logs w where w.user_id = cm.user_id and w.day >= public.game_week()),
         (select count(*)::integer from public.lock_in_days d where d.lock_in_id = l.id),
         (select max(d.day) from public.lock_in_days d where d.lock_in_id = l.id),
         l.finished_at is not null
  from public.crew_members cm
  left join lateral (
    -- The one that's on, or one they finished this past week.
    select x.id, x.finished_at from public.lock_ins x
    where x.user_id = cm.user_id and x.ended_at is null and (x.finished_at is null or x.finished_at > now() - interval '7 days')
    order by (x.finished_at is null) desc, x.finished_at desc limit 1
  ) l on true
  where cm.crew_id = my_crew_id;
end;
$$;

revoke execute on function public.my_lock_in(date), public.set_lock_in(uuid[], date), public.stop_lock_in(), public.crew_activity() from public, anon;
grant execute on function public.my_lock_in(date), public.set_lock_in(uuid[], date), public.stop_lock_in(), public.crew_activity() to authenticated;

-- Two new badges. The rest of the list is the same as before.
create or replace function public.badges_of(p_user uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  b text[] := '{}';
  best integer := greatest(public.best_streak_of(p_user), (select s.days from public.streak_of(p_user) s));
  xp integer := (select total_xp from public.profiles where id = p_user);
  perfect integer := (select count(*) from public.xp_events where user_id = p_user and ref like 'perfect:%');
  workouts integer := (select count(*) from public.workout_logs where user_id = p_user);
  quests integer := (select count(*) from public.quests where user_id = p_user and completed_at is not null);
  goals integer := (select count(*) from public.goals where user_id = p_user and completed_at is not null);
  reviews integer := (select count(*) from public.weekly_reviews where user_id = p_user);
  friends integer := (select count(*) from public.friendships where status = 'accepted' and p_user in (requester, addressee));
  photos integer := (select count(*) from public.habit_completions where user_id = p_user and proof_path is not null) + workouts + quests;
  progress integer := (select count(*) from public.progress_photos where user_id = p_user);
  crew_goals integer := (select count(*) from public.xp_events where user_id = p_user and ref like 'crewgoal:%');
  challenge_wins integer := (select count(*) from public.challenges where winner = p_user and status = 'finished');
  community integer := (select count(*) from public.xp_events where user_id = p_user and ref like 'community:%');
  bosses integer := (select count(*) from public.xp_events where user_id = p_user and ref like 'boss:%');
  lock_ins integer := (select count(*) from public.lock_ins where user_id = p_user and finished_at is not null);
begin
  if xp is null then
    return b;
  end if;
  if exists (select 1 from public.habit_completions where user_id = p_user) then b := array_append(b, 'first_step'); end if;
  if best >= 3 then b := array_append(b, 'streak_3'); end if;
  if best >= 7 then b := array_append(b, 'streak_7'); end if;
  if best >= 30 then b := array_append(b, 'streak_30'); end if;
  if best >= 100 then b := array_append(b, 'streak_100'); end if;
  if perfect >= 1 then b := array_append(b, 'perfect_1'); end if;
  if perfect >= 10 then b := array_append(b, 'perfect_10'); end if;
  if workouts >= 1 then b := array_append(b, 'workout_1'); end if;
  if workouts >= 25 then b := array_append(b, 'workout_25'); end if;
  if workouts >= 100 then b := array_append(b, 'workout_100'); end if;
  if quests >= 1 then b := array_append(b, 'quest_1'); end if;
  if quests >= 5 then b := array_append(b, 'quest_5'); end if;
  if goals >= 1 then b := array_append(b, 'goal_1'); end if;
  if goals >= 5 then b := array_append(b, 'goal_5'); end if;
  if reviews >= 4 then b := array_append(b, 'review_4'); end if;
  if friends >= 1 then b := array_append(b, 'friend_1'); end if;
  if friends >= 5 then b := array_append(b, 'friend_5'); end if;
  if photos >= 10 then b := array_append(b, 'proof_10'); end if;
  if progress >= 4 then b := array_append(b, 'progress_4'); end if;
  if crew_goals >= 1 then b := array_append(b, 'crew_1'); end if;
  if crew_goals >= 4 then b := array_append(b, 'crew_4'); end if;
  if challenge_wins >= 1 then b := array_append(b, 'challenge_1'); end if;
  if challenge_wins >= 5 then b := array_append(b, 'challenge_5'); end if;
  if community >= 1 then b := array_append(b, 'community_1'); end if;
  if community >= 4 then b := array_append(b, 'community_4'); end if;
  if bosses >= 1 then b := array_append(b, 'boss_1'); end if;
  if bosses >= 10 then b := array_append(b, 'boss_10'); end if;
  if lock_ins >= 1 then b := array_append(b, 'lockin_1'); end if;
  if lock_ins >= 3 then b := array_append(b, 'lockin_3'); end if;
  if xp >= 1500 then b := array_append(b, 'rank_gold'); end if;
  if xp >= 8000 then b := array_append(b, 'rank_diamond'); end if;
  if xp >= 25000 then b := array_append(b, 'rank_phantom'); end if;
  return b;
end;
$$;
revoke execute on function public.badges_of(uuid) from public, anon;
grant execute on function public.badges_of(uuid) to authenticated;
