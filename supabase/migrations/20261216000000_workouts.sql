-- Phantom Labs: workout logging and muscle ranks.
--
-- Finishing the day's workout on the Gym page logs which muscles were trained
-- (with a photo, like gym habits) and gives +35 XP, once per day. Muscle ranks
-- are worked out from these logs. Safe to run more than once.

create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  focus text not null check (char_length(focus) between 1 and 80),
  primary_muscles text[] not null,
  secondary_muscles text[] not null default '{}',
  proof_path text,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);
alter table public.workout_logs enable row level security;
drop policy if exists "owners read their workouts" on public.workout_logs;
create policy "owners read their workouts" on public.workout_logs
  for select to authenticated using (user_id = auth.uid());
grant select on public.workout_logs to authenticated;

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
  allowed text[] := array['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'upperBack', 'lats',
                          'lowerBack', 'glutes', 'quads', 'hamstrings', 'calves'];
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if p_day not between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1 then
    raise exception using errcode = 'P0001', message = 'You can only log today’s workout.';
  end if;
  if coalesce(cardinality(p_primary), 0) not between 1 and 8
     or coalesce(cardinality(p_secondary), 0) > 8
     or not (p_primary <@ allowed)
     or not (coalesce(p_secondary, '{}') <@ allowed) then
    raise exception using errcode = 'P0001', message = 'That workout doesn’t look right. Try rebuilding your plan.';
  end if;
  if exists (select 1 from public.workout_logs where user_id = me and day = p_day) then
    return 'already';
  end if;
  -- Same rule as photo habits: a photo this user uploaded to their own folder.
  if p_proof_path is null
     or split_part(p_proof_path, '/', 1) <> me::text
     or not exists (select 1 from storage.objects o where o.bucket_id = 'proofs' and o.name = p_proof_path) then
    return 'needs-photo';
  end if;

  insert into public.workout_logs (user_id, day, focus, primary_muscles, secondary_muscles, proof_path)
  values (me, p_day, left(p_focus, 80), p_primary, coalesce(p_secondary, '{}'), p_proof_path);
  perform public.award_xp(me, 35, 'Workout: ' || left(p_focus, 60), 'workout:' || p_day);
  return 'done';
end;
$$;

revoke execute on function public.log_workout(date, text, text[], text[], text) from public, anon;
grant execute on function public.log_workout(date, text, text[], text[], text) to authenticated;
