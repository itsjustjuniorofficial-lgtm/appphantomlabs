-- Plans: a 7-day free trial, then Free unless you subscribe.
-- Run after 20261219000000_social.sql. Safe to run more than once.
--
-- Levels: 0 Free · 1 Basic ($5) · 2 Plus ($10) · 3 Pro ($15).
-- The trial unlocks everything (level 3).
--
-- Which plan each feature needs lives in ONE place here (feature_level) and
-- mirrored in the app (src/lib/access.ts). Change both together.

-- ─────────────────────────────── Your plan ─────────────────────────────────
-- Existing accounts get their 7 days starting now; new ones from sign-up.
alter table public.private_profiles
  add column if not exists trial_ends_at timestamptz not null default (now() + interval '7 days'),
  add column if not exists plan text not null default 'free',
  add column if not exists plan_expires_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'private_profiles_plan_check') then
    alter table public.private_profiles
      add constraint private_profiles_plan_check check (plan in ('free', 'basic', 'plus', 'pro'));
  end if;
end;
$$;

-- People can read their plan (the owner-only select policy already covers it)
-- but never change it: only the payment system or you in the dashboard can.
revoke update on public.private_profiles from authenticated;
grant update (weekly_reminder) on public.private_profiles to authenticated;

-- What someone has right now: a paid plan that hasn't run out, or the trial.
create or replace function public.plan_level(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select greatest(
      case when pp.plan_expires_at > now() then
        case pp.plan when 'pro' then 3 when 'plus' then 2 when 'basic' then 1 else 0 end
      else 0 end,
      case when pp.trial_ends_at > now() then 3 else 0 end
    )
    from public.private_profiles pp where pp.id = p_user
  ), 0);
$$;

-- The lowest plan that includes each feature.
create or replace function public.feature_level(p_feature text)
returns integer
language sql
immutable
as $$
  select case p_feature
    when 'ranks' then 1       -- leaderboards and friends
    when 'community' then 1
    when 'quests' then 1
    when 'progress' then 1    -- progress photos
    when 'coach_ai' then 2    -- the real AI coach
    else 3
  end;
$$;

-- True when the signed-in person may use a feature. Dashboard and server
-- calls (no signed-in user) are always allowed.
create or replace function public.has_feature(p_feature text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is null or public.plan_level(auth.uid()) >= public.feature_level(p_feature);
$$;

revoke execute on function public.plan_level(uuid) from public, anon;
grant execute on function public.plan_level(uuid) to authenticated, service_role;
grant execute on function public.has_feature(text) to authenticated;

-- One error for every locked feature, so the app can show the plans page.
create or replace function public.require_feature(p_feature text)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.has_feature(p_feature) then
    raise exception using errcode = 'P0001', message = 'locked:' || p_feature;
  end if;
end;
$$;

-- ─────────────────────────────── The locks ─────────────────────────────────
-- Community: reading and posting.
drop policy if exists "signed-in users read visible messages" on public.messages;
create policy "signed-in users read visible messages" on public.messages
  for select to authenticated
  using (
    public.has_feature('community')
    and hidden_at is null
    and not exists (select 1 from public.message_reports r where r.message_id = messages.id and r.reporter_id = auth.uid())
  );
drop policy if exists "users post as themselves" on public.messages;
create policy "users post as themselves" on public.messages
  for insert to authenticated with check (user_id = auth.uid() and public.has_feature('community'));

-- Leaderboards: Free accounts still earn XP and still count on the boards
-- (so everyone can win the monthly prizes); they just can't open them.
create or replace function public.leaderboard(p_period text)
returns table (place bigint, user_id uuid, username text, avatar_url text, total_xp integer, xp bigint)
language sql
stable
security definer
set search_path = public
as $$
  select rank() over (order by sum(e.amount) desc) as place,
         p.id, p.username, p.avatar_url, p.total_xp, sum(e.amount) as xp
  from public.xp_events e
  join public.profiles p on p.id = e.user_id
  where e.created_at >= public.period_start(p_period)
    and public.has_feature('ranks')
  group by p.id
  order by xp desc, p.username
  limit case when p_period = 'day' then 10 else 500 end;
$$;

-- Friends: sending or accepting a request.
create or replace function public.friendships_need_plan()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require_feature('ranks');
  return new;
end;
$$;
drop trigger if exists friendships_need_plan on public.friendships;
create trigger friendships_need_plan
  before insert or update on public.friendships
  for each row execute function public.friendships_need_plan();

-- Quests: starting one. (A quest started during the trial can still be finished.)
create or replace function public.quests_need_plan()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require_feature('quests');
  return new;
end;
$$;
drop trigger if exists quests_need_plan on public.quests;
create trigger quests_need_plan
  before insert on public.quests
  for each row execute function public.quests_need_plan();

-- Progress photos: adding new ones. Old ones stay yours to see and delete.
create or replace function public.progress_need_plan()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require_feature('progress');
  return new;
end;
$$;
drop trigger if exists progress_need_plan on public.progress_photos;
create trigger progress_need_plan
  before insert on public.progress_photos
  for each row execute function public.progress_need_plan();

-- AI coach: no plan, no AI message (the app falls back to the coach's notes).
create or replace function public.coach_take_message(p_user uuid, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'utc')::date;
  n integer;
begin
  if p_limit < 1 or public.plan_level(p_user) < public.feature_level('coach_ai') then
    return -1;
  end if;
  insert into public.coach_usage (user_id, day, used)
  values (p_user, today, 1)
  on conflict (user_id, day) do update
    set used = public.coach_usage.used + 1
    where public.coach_usage.used < p_limit
  returning used into n;
  if n is null then
    return -1;
  end if;
  return p_limit - n;
end;
$$;
revoke execute on function public.coach_take_message(uuid, integer) from public, anon, authenticated;
grant execute on function public.coach_take_message(uuid, integer) to service_role;
