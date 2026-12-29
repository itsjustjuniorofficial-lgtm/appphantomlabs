-- Phantom Labs: every habit pays the same.
--
-- People used to pick easy, medium or hard (10, 20 or 35 XP) for their own
-- habits, so anyone could call everything "hard". Now:
--   1. Every habit is worth 20 XP. Nobody chooses.
--   2. Only the first 6 habits you check off in a day pay XP, so adding lots of
--      tiny habits (or deleting and re-adding them) doesn't help. The rest still
--      count for the streak, the path, the Lock In and the perfect-day bonus.
-- XP people already earned stays. Safe to run more than once.

-- Nobody picks this any more and nothing reads it. Kept so old rows stay valid.
alter table public.habits alter column difficulty set default 'medium';

-- Returns: 'done' | 'done-no-xp' (past the first 6 today) | 'undone' | 'needs-photo' | 'too-many'
create or replace function public.toggle_habit(p_habit_id uuid, p_day date, p_proof_path text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  habit_xp constant integer := 20;
  paid_a_day constant integer := 6;
  me uuid := auth.uid();
  h public.habits;
  done_before boolean;
  n_changes integer;
  n_paid integer;
  all_done boolean;
  next_id uuid;
  next_title text;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if p_day is null or p_day not between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1 then
    raise exception using errcode = 'P0001', message = 'You can only check off habits for today.';
  end if;
  -- Two habits tapped at the same moment wait for each other, so 6 stays 6.
  perform pg_advisory_xact_lock(hashtext('habits:' || me));

  select * into h from public.habits where id = p_habit_id and user_id = me and archived_at is null;
  if not found then
    raise exception using errcode = 'P0001', message = 'Habit not found.';
  end if;

  select changes into n_changes from public.habit_changes where habit_id = h.id and day = p_day for update;
  if coalesce(n_changes, 0) >= 3 then
    return 'too-many';
  end if;

  done_before := exists (select 1 from public.habit_completions where habit_id = h.id and day = p_day);

  if done_before then
    delete from public.habit_completions where habit_id = h.id and day = p_day;
    delete from public.xp_events
      where user_id = me and ref in ('habit:' || h.id || ':' || p_day, 'perfect:' || p_day);
  else
    if h.proof_prompt is not null then
      -- The photo must be one this user uploaded to their own folder in "proofs".
      if p_proof_path is null
         or split_part(p_proof_path, '/', 1) <> me::text
         or not exists (select 1 from storage.objects o where o.bucket_id = 'proofs' and o.name = p_proof_path) then
        return 'needs-photo';
      end if;
    end if;
    insert into public.habit_completions (habit_id, user_id, day, proof_path) values (h.id, me, p_day, p_proof_path);
  end if;

  -- Counted from the XP itself, so a habit that was paid and then deleted still uses up one of the 6.
  select count(*) into n_paid from public.xp_events where user_id = me and ref like 'habit:%:' || p_day;
  if n_paid < paid_a_day then
    if done_before then
      -- That freed a spot: a habit that was done but over the limit gets it.
      select x.id, x.title into next_id, next_title
        from public.habit_completions c join public.habits x on x.id = c.habit_id
        where c.user_id = me and c.day = p_day and x.archived_at is null
          and not exists (select 1 from public.xp_events e where e.user_id = me and e.ref = 'habit:' || x.id || ':' || p_day)
        order by c.created_at, x.id limit 1;
    else
      next_id := h.id;
      next_title := h.title;
    end if;
    if next_id is not null then
      perform public.award_xp(me, habit_xp, next_title, 'habit:' || next_id || ':' || p_day);
    end if;
  end if;

  if not done_before then
    select bool_and(exists (select 1 from public.habit_completions c where c.habit_id = x.id and c.day = p_day))
      into all_done
      from public.habits x where x.user_id = me and x.archived_at is null;
    if all_done then
      perform public.award_xp(me, 25, 'Perfect day: every habit done', 'perfect:' || p_day);
    end if;
  end if;

  insert into public.habit_changes (habit_id, day, changes) values (h.id, p_day, 1)
  on conflict (habit_id, day) do update set changes = public.habit_changes.changes + 1;

  return case when done_before then 'undone' when next_id is null then 'done-no-xp' else 'done' end;
end;
$$;
revoke execute on function public.toggle_habit(uuid, date, text) from public, anon;
grant execute on function public.toggle_habit(uuid, date, text) to authenticated;

-- The old easy/medium/hard price list.
drop function if exists public.xp_for(text);
