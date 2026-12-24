-- Phantom Labs: finish a workout with one tap, and wake-up push-ups.
-- Safe to run more than once.

-- ─────────────────────────── One-tap workouts ───────────────────────────
-- Same function as in 20261216000000_workouts.sql, minus the photo rule. The
-- photo argument stays so phones still on the old version keep working. Still
-- one workout a day, today only, +35 XP.

create or replace function public.log_workout(
  p_day date,
  p_focus text,
  p_primary text[],
  p_secondary text[],
  p_proof_path text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  photo text := null;
  title text := coalesce(nullif(left(btrim(p_focus), 80), ''), 'Workout');
  allowed text[] := array['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'upperBack', 'lats',
                          'lowerBack', 'glutes', 'quads', 'hamstrings', 'calves'];
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if p_day not between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1 then
    raise exception using errcode = 'P0001', message = 'You can only log today’s workout.';
  end if;
  if coalesce(cardinality(p_primary), 0) not between 1 and 14
     or coalesce(cardinality(p_secondary), 0) > 14
     or not (p_primary <@ allowed)
     or not (coalesce(p_secondary, '{}') <@ allowed) then
    raise exception using errcode = 'P0001', message = 'That workout doesn’t look right. Try editing it.';
  end if;
  if exists (select 1 from public.workout_logs where user_id = me and day = p_day) then
    return 'already';
  end if;
  -- An old version of the app still sends a photo: keep it if it's really theirs.
  if p_proof_path is not null
     and split_part(p_proof_path, '/', 1) = me::text
     and exists (select 1 from storage.objects o where o.bucket_id = 'proofs' and o.name = p_proof_path) then
    photo := p_proof_path;
  end if;

  insert into public.workout_logs (user_id, day, focus, primary_muscles, secondary_muscles, proof_path)
  values (me, p_day, title, p_primary, coalesce(p_secondary, '{}'), photo)
  on conflict (user_id, day) do nothing;
  if not found then
    return 'already';
  end if;
  perform public.award_xp(me, 35, 'Workout: ' || left(title, 60), 'workout:' || p_day);
  return 'done';
end;
$$;

revoke execute on function public.log_workout(date, text, text[], text[], text) from public, anon;
grant execute on function public.log_workout(date, text, text[], text[], text) to authenticated;

-- ─────────────────────────── Wake-up push-ups ───────────────────────────
-- The phone counts the reps (src/lib/pushups.ts); this pays once a day, at
-- least 6 hours apart, so changing the phone's date doesn't help.
create or replace function public.log_pushups(p_day date, p_reps integer)
returns boolean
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
  if p_day is null or abs(p_day - (now() at time zone 'utc')::date) > 1 then
    raise exception using errcode = 'P0001', message = 'You can only log today’s push-ups.';
  end if;
  if p_reps is null or p_reps not between 10 and 100 then
    raise exception using errcode = 'P0001', message = 'Do at least 10 push-ups.';
  end if;
  perform pg_advisory_xact_lock(hashtext('pushups:' || me));
  if exists (
    select 1 from public.xp_events e
    where e.user_id = me and e.ref like 'pushups:%' and (e.ref = 'pushups:' || p_day or e.created_at > now() - interval '6 hours')
  ) then
    return false;
  end if;
  perform public.award_xp(me, 15, p_reps || ' wake-up push-ups', 'pushups:' || p_day);
  return true;
end;
$$;
revoke execute on function public.log_pushups(date, integer) from public, anon;
grant execute on function public.log_pushups(date, integer) to authenticated;
