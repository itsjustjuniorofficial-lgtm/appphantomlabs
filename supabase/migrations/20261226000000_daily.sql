-- Reasons to come back every day:
--  1. A daily mission: one small thing (drink water, pushups), +15 XP. It keeps
--     your streak and moves your ghost one step.
--  2. Ghost gear: hats, capes, auras and trails you unlock by finishing days,
--     beating bosses and doing missions. Nothing is random and nothing is sold.
--  3. Phone reminders (web push): at most 2 a day, never between 9pm and 8am,
--     off with one tap. The `push` Edge Function sends them.
--  4. Numbers for moderators: how many people come back.
--
-- Run this after 20261225000000_community_games.sql. Safe to run again.

-- ───────────────────────────── Daily mission ───────────────────────────────
create table if not exists public.mission_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  mission text not null check (mission ~ '^[a-z0-9_]{2,24}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists mission_log_created on public.mission_log (user_id, created_at);
alter table public.mission_log enable row level security;
revoke all on public.mission_log from anon, authenticated;
grant select on public.mission_log to authenticated;
drop policy if exists "owners read their missions" on public.mission_log;
create policy "owners read their missions" on public.mission_log
  for select to authenticated using (user_id = auth.uid());

-- true = done now (+15 XP), false = today's was already done.
create or replace function public.complete_mission(p_day date, p_mission text)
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
    raise exception using errcode = 'P0001', message = 'You can only do today’s mission.';
  end if;
  if p_mission is null or p_mission !~ '^[a-z0-9_]{2,24}$' then
    raise exception using errcode = 'P0001', message = 'That mission doesn’t exist.';
  end if;
  perform pg_advisory_xact_lock(hashtext('mission:' || me));
  if exists (select 1 from public.mission_log l where l.user_id = me and l.day = p_day) then
    return false;
  end if;
  -- Changing the date on the phone doesn't hand out extra missions.
  if exists (select 1 from public.mission_log l where l.user_id = me and l.created_at > now() - interval '6 hours') then
    raise exception using errcode = 'P0001', message = 'You just did a mission. The next one opens tomorrow.';
  end if;
  insert into public.mission_log (user_id, day, mission) values (me, p_day, p_mission);
  perform public.award_xp(me, 15, 'Daily mission', 'mission:' || p_day);
  return true;
end;
$$;
revoke execute on function public.complete_mission(date, text) from public, anon;
grant execute on function public.complete_mission(date, text) to authenticated;

-- A mission counts as an active day (streaks) and as a step on the path.
create or replace function public.active_days(p_user uuid)
returns table (day date)
language sql
stable
security definer
set search_path = public
as $$
  select c.day from public.habit_completions c where c.user_id = p_user
  union
  select w.day from public.workout_logs w where w.user_id = p_user
  union
  select l.day from public.mission_log l where l.user_id = p_user
  union
  select (q.completed_at at time zone 'utc')::date from public.quests q where q.user_id = p_user and q.completed_at is not null;
$$;

-- Same as in the community games file, plus missions as steps.
create or replace function public.my_adventure(p_since timestamptz)
returns table (state text, steps integer, path integer, hp integer, damage integer, beaten integer, just_won boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  day timestamptz := p_since;
  a public.adventures;
  n integer := 0;
  dmg integer := 0;
  before integer := 0;
  won boolean := false;
  awake integer := 0;
  full_hp integer := 100;
  stage timestamptz;
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'Sign in first.';
  end if;
  -- Midnight can be at most a day ago (25 h when the clocks change).
  if day is null or day > now() or day < now() - interval '25 hours' then
    raise exception using errcode = 'P0001', message = 'Your phone’s clock looks off. Check its date and time.';
  end if;

  insert into public.adventures (user_id, stage_from) values (me, day) on conflict (user_id) do nothing;
  select * into a from public.adventures where user_id = me for update;

  -- A fight that's on: today's XP, or yesterday's if nobody looked since.
  if a.boss_since is not null and a.boss_since < day - interval '2 hours' then
    -- 0 on the first day it's awake.
    awake := greatest(round(extract(epoch from day - a.boss_since) / 86400)::integer - 1, 0);
    full_hp := greatest(100 - 10 * awake, 50);
    dmg := public.fight_xp(me, day, 'infinity');
    if a.boss_since < day - interval '26 hours' then
      before := public.fight_xp(me, day - interval '1 day', day);
    end if;
    if awake > 0 and before >= greatest(100 - 10 * (awake - 1), 50) then
      stage := day;
    elsif dmg >= full_hp then
      stage := now();
    end if;
    if stage is not null then
      won := true;
      update public.adventures ad
        set beaten = ad.beaten + 1, boss_since = null,
            stage_from = stage
        where ad.user_id = me returning * into a;
      perform public.award_xp(me, 100, 'Boss beaten', 'boss:' || a.beaten);
      perform public.add_win(me, 'boss', a.beaten::text, 'boss:' || a.beaten);
    end if;
  end if;

  if a.boss_since is null then
    n := (select count(*) from public.habit_completions c where c.user_id = me and c.created_at >= a.stage_from)
       + (select count(*) from public.workout_logs w where w.user_id = me and w.created_at >= a.stage_from)
       + (select count(*) from public.mission_log l where l.user_id = me and l.created_at >= a.stage_from);
    if n >= 12 then
      update public.adventures ad set boss_since = day where ad.user_id = me returning * into a;
    end if;
  end if;

  return query select
    case when a.boss_since is null then 'walking'
         when a.boss_since < day - interval '2 hours' then 'fight' else 'tomorrow' end,
    case when a.boss_since is null then n else 12 end, 12, case when a.boss_since is null then 100 else full_hp end,
    case when a.boss_since < day - interval '2 hours' then least(dmg, full_hp) else 0 end,
    a.beaten, won;
end;
$$;
revoke execute on function public.my_adventure(timestamptz) from public, anon;
grant execute on function public.my_adventure(timestamptz) to authenticated;

-- ─────────────────────────────── Ghost gear ────────────────────────────────
-- Must match GEAR in src/lib/gear.ts.
create table if not exists public.gear_items (
  id text primary key,
  slot text not null check (slot in ('hat', 'face', 'cape', 'aura', 'trail')),
  need text not null check (need in ('perfect', 'bosses', 'crew', 'missions')),
  amount integer not null check (amount > 0)
);
alter table public.gear_items enable row level security;
revoke all on public.gear_items from anon, authenticated;
insert into public.gear_items (id, slot, need, amount) values
  ('beanie', 'hat', 'perfect', 1),
  ('cap', 'hat', 'perfect', 5),
  ('headphones', 'hat', 'crew', 1),
  ('horns', 'hat', 'bosses', 3),
  ('crown', 'hat', 'perfect', 21),
  ('halo', 'hat', 'perfect', 60),
  ('shades', 'face', 'missions', 3),
  ('mask', 'face', 'bosses', 1),
  ('visor', 'face', 'missions', 21),
  ('red_cape', 'cape', 'perfect', 3),
  ('night_cape', 'cape', 'bosses', 5),
  ('gold_cape', 'cape', 'perfect', 30),
  ('blue_aura', 'aura', 'perfect', 7),
  ('fire_aura', 'aura', 'perfect', 14),
  ('storm_aura', 'aura', 'bosses', 10),
  ('spark_trail', 'trail', 'missions', 7),
  ('star_trail', 'trail', 'missions', 14),
  ('comet_trail', 'trail', 'crew', 3)
on conflict (id) do update set slot = excluded.slot, need = excluded.need, amount = excluded.amount;

-- What each ghost is wearing. Everyone signed in can see it; only set_ghost() changes it.
create table if not exists public.ghosts (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  hat text references public.gear_items (id),
  face text references public.gear_items (id),
  cape text references public.gear_items (id),
  aura text references public.gear_items (id),
  trail text references public.gear_items (id)
);
alter table public.ghosts enable row level security;
revoke all on public.ghosts from anon, authenticated;
grant select on public.ghosts to authenticated;
drop policy if exists "everyone sees ghosts" on public.ghosts;
create policy "everyone sees ghosts" on public.ghosts for select to authenticated using (true);

create or replace function public.gear_counts(p_user uuid)
returns table (perfect integer, bosses integer, crew integer, missions integer)
language sql
stable
security definer
set search_path = public
as $$
  select (count(*) filter (where ref like 'perfect:%'))::integer,
         (count(*) filter (where ref like 'boss:%'))::integer,
         (count(*) filter (where ref like 'crewgoal:%'))::integer,
         (count(*) filter (where ref like 'mission:%'))::integer
  from public.xp_events where user_id = p_user;
$$;
revoke execute on function public.gear_counts(uuid) from public, anon, authenticated;

create or replace function public.my_ghost()
returns table (perfect integer, bosses integer, crew integer, missions integer, hat text, face text, cape text, aura text, trail text)
language sql
stable
security definer
set search_path = public
as $$
  select c.perfect, c.bosses, c.crew, c.missions, g.hat, g.face, g.cape, g.aura, g.trail
  from public.gear_counts(auth.uid()) c
  left join public.ghosts g on g.user_id = auth.uid()
  where auth.uid() is not null;
$$;
revoke execute on function public.my_ghost() from public, anon;
grant execute on function public.my_ghost() to authenticated;

-- Put on one item, or take a slot off with p_item null.
create or replace function public.set_ghost(p_slot text, p_item text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  item public.gear_items;
  c record;
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'Sign in first.';
  end if;
  if p_slot is null or p_slot not in ('hat', 'face', 'cape', 'aura', 'trail') then
    raise exception using errcode = 'P0001', message = 'That gear doesn’t exist.';
  end if;
  if p_item is not null then
    select * into item from public.gear_items where id = p_item and slot = p_slot;
    if not found then
      raise exception using errcode = 'P0001', message = 'That gear doesn’t exist.';
    end if;
    select * into c from public.gear_counts(me);
    if (case item.need when 'perfect' then c.perfect when 'bosses' then c.bosses when 'crew' then c.crew else c.missions end) < item.amount then
      raise exception using errcode = 'P0001', message = 'You haven’t unlocked that yet.';
    end if;
  end if;
  insert into public.ghosts (user_id) values (me) on conflict (user_id) do nothing;
  update public.ghosts set
    hat = case when p_slot = 'hat' then p_item else hat end,
    face = case when p_slot = 'face' then p_item else face end,
    cape = case when p_slot = 'cape' then p_item else cape end,
    aura = case when p_slot = 'aura' then p_item else aura end,
    trail = case when p_slot = 'trail' then p_item else trail end
  where user_id = me;
end;
$$;
revoke execute on function public.set_ghost(text, text) from public, anon;
grant execute on function public.set_ghost(text, text) to authenticated;

-- ───────────────────────────── Phone reminders ─────────────────────────────
-- The signing keys. The push function makes them itself the first time it runs,
-- and only it (service_role) can read them, so nobody ever copies a key around.
create table if not exists public.push_keys (
  id boolean primary key default true check (id),
  public_key text,
  private_jwk jsonb,
  cron_secret text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  last_tick timestamptz
);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;
insert into public.push_keys (id) values (true) on conflict (id) do nothing;

-- One row per phone or browser. Only real push services are allowed, so the
-- function can't be pointed at other servers.
create table if not exists public.push_subs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (
    char_length(endpoint) <= 1000 and
    endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'
  ),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}=*$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}=*$'),
  created_at timestamptz not null default now()
);
create index if not exists push_subs_user on public.push_subs (user_id);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;

create table if not exists public.push_prefs (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  tz text not null default 'UTC',
  hour integer not null default 18 check (hour between 8 and 20),
  daily boolean not null default true,
  friends boolean not null default true
);
alter table public.push_prefs enable row level security;
revoke all on public.push_prefs from anon, authenticated;
grant select on public.push_prefs to authenticated;
drop policy if exists "owners read their reminders" on public.push_prefs;
create policy "owners read their reminders" on public.push_prefs
  for select to authenticated using (user_id = auth.uid());

-- What was sent, so nothing is sent twice.
create table if not exists public.push_log (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  ref text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, ref)
);
create index if not exists push_log_sent on public.push_log (user_id, sent_at);
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;

create or replace function public.push_on(p_endpoint text, p_p256dh text, p_auth text, p_tz text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  zone text := case when exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_tz) then p_tz else 'UTC' end;
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'Sign in first.';
  end if;
  -- A phone belongs to whoever is signed in on it now.
  delete from public.push_subs where endpoint = p_endpoint;
  begin
    insert into public.push_subs (user_id, endpoint, p256dh, auth) values (me, p_endpoint, p_p256dh, p_auth);
  exception when check_violation then
    raise exception using errcode = 'P0001', message = 'This browser’s notifications aren’t supported.';
  end;
  -- Newest 5 devices.
  delete from public.push_subs s where s.user_id = me
    and s.id not in (select x.id from public.push_subs x where x.user_id = me order by x.id desc limit 5);
  insert into public.push_prefs (user_id, tz) values (me, zone)
    on conflict (user_id) do update set tz = excluded.tz;
end;
$$;

create or replace function public.push_off(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_subs where endpoint = p_endpoint and user_id = auth.uid();
$$;

create or replace function public.push_set(p_hour integer, p_daily boolean, p_friends boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or p_hour is null or p_hour not between 8 and 20 or p_daily is null or p_friends is null then
    raise exception using errcode = 'P0001', message = 'Pick a time between 8am and 8pm.';
  end if;
  insert into public.push_prefs (user_id, hour, daily, friends) values (auth.uid(), p_hour, p_daily, p_friends)
    on conflict (user_id) do update set hour = excluded.hour, daily = excluded.daily, friends = excluded.friends;
end;
$$;
revoke execute on function public.push_on(text, text, text, text) from public, anon;
revoke execute on function public.push_off(text) from public, anon;
revoke execute on function public.push_set(integer, boolean, boolean) from public, anon;
grant execute on function public.push_on(text, text, text, text) to authenticated;
grant execute on function public.push_off(text) to authenticated;
grant execute on function public.push_set(integer, boolean, boolean) to authenticated;

-- Picks who gets a reminder right now and marks it as sent, so each one goes
-- out at most once. Rules: 8am to 9pm where the person is, 2 a day, 2 hours
-- apart, and after 10 quiet days only on Sundays.
create or replace function public.push_claim()
returns table (user_id uuid, kind text, data jsonb)
language plpgsql
security definer
set search_path = public
as $$
declare
  p record;
  here timestamp;
  today date;
  midnight timestamptz;
  h integer;
  k text;
  r text;
  d jsonb;
  total integer;
  done integer;
begin
  update public.push_keys set last_tick = now() where id;
  delete from public.push_log l where l.sent_at < now() - interval '90 days';
  for p in select pr.* from public.push_prefs pr where exists (select 1 from public.push_subs s where s.user_id = pr.user_id) loop
    here := now() at time zone p.tz;
    today := here::date;
    midnight := today::timestamp at time zone p.tz;
    h := extract(hour from here);
    continue when h < 8 or h >= 21;
    continue when (select count(*) from public.push_log l where l.user_id = p.user_id and l.kind <> 'test' and l.sent_at >= midnight) >= 2;
    continue when exists (select 1 from public.push_log l where l.user_id = p.user_id and l.kind <> 'test' and l.sent_at > now() - interval '2 hours');
    k := null; r := null; d := '{}';

    if p.friends then
      select 'nudge', n.id::text, jsonb_build_object('from', pf.username) into k, r, d
        from public.nudges n join public.profiles pf on pf.id = n.from_user
        where n.to_user = p.user_id and n.seen_at is null and n.created_at > now() - interval '20 hours'
          and not public.is_blocked_between(n.from_user, p.user_id)
          and not exists (select 1 from public.push_log l where l.user_id = p.user_id and l.kind = 'nudge' and l.ref = n.id::text)
        order by n.created_at desc limit 1;
      if k is null then
        select 'challenge', c.id::text, jsonb_build_object('from', pf.username) into k, r, d
          from public.challenges c join public.profiles pf on pf.id = c.challenger
          where c.opponent = p.user_id and c.status = 'pending' and c.created_at > now() - interval '20 hours'
            and not exists (select 1 from public.push_log l where l.user_id = p.user_id and l.kind = 'challenge' and l.ref = c.id::text)
          order by c.created_at desc limit 1;
      end if;
      if k is null then
        select 'friend', f.requester::text, jsonb_build_object('from', pf.username) into k, r, d
          from public.friendships f join public.profiles pf on pf.id = f.requester
          where f.addressee = p.user_id and f.status = 'pending' and f.created_at > now() - interval '20 hours'
            and not public.is_blocked_between(f.requester, p.user_id)
            and not exists (select 1 from public.push_log l where l.user_id = p.user_id and l.kind = 'friend' and l.ref = f.requester::text)
          order by f.created_at desc limit 1;
      end if;
    end if;

    -- The boss is awake for the first time today.
    if k is null and p.daily and h < 13 then
      select 'boss', a.beaten::text, jsonb_build_object('beaten', a.beaten) into k, r, d
        from public.adventures a
        where a.user_id = p.user_id and a.boss_since < midnight - interval '2 hours' and a.boss_since >= midnight - interval '26 hours'
          and not exists (select 1 from public.push_log l where l.user_id = p.user_id and l.kind = 'boss' and l.ref = a.beaten::text);
    end if;

    -- The evening reminder, only when something is left to do.
    if k is null and p.daily and h between p.hour and p.hour + 1
       and not exists (select 1 from public.push_log l where l.user_id = p.user_id and l.kind = 'daily' and l.ref = today::text)
       and (extract(dow from here) = 0 or exists (select 1 from public.active_days(p.user_id) x where x.day > today - 10)) then
      total := (select count(*) from public.habits b where b.user_id = p.user_id and b.archived_at is null);
      done := (select count(*) from public.habits b join public.habit_completions c on c.habit_id = b.id and c.day = today
               where b.user_id = p.user_id and b.archived_at is null);
      if total > done or (total = 0 and not exists (select 1 from public.mission_log m where m.user_id = p.user_id and m.day = today)) then
        k := 'daily'; r := today::text;
        d := jsonb_build_object('left', total - done, 'total', total, 'streak', (select s.days from public.streak_of(p.user_id, today) s));
      end if;
    end if;

    if k is not null then
      insert into public.push_log (user_id, kind, ref) values (p.user_id, k, r) on conflict do nothing;
      if found then
        user_id := p.user_id; kind := k; data := d;
        return next;
      end if;
    end if;
  end loop;
end;
$$;
revoke execute on function public.push_claim() from public, anon, authenticated;
grant execute on function public.push_claim() to service_role;
grant usage on schema public to service_role;
grant select, update on public.push_keys to service_role;
grant select, delete on public.push_subs to service_role;
grant insert on public.push_log to service_role;

-- The clock: every 10 minutes, ask the push function to send what's due (only
-- if someone has reminders on). Needs Supabase's pg_cron and pg_net extensions.
do $do$
begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.schedule('phantom-push', '*/10 * * * *', $job$
    select net.http_post(
      url := 'https://accpgpaaidjbnftfgcrf.supabase.co/functions/v1/rapid-task',
      body := '{"action":"tick"}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', k.cron_secret),
      timeout_milliseconds := 30000)
    from public.push_keys k where exists (select 1 from public.push_subs)
  $job$);
exception when others then
  raise warning 'Reminders are not scheduled: %. Turn on pg_cron and pg_net (Database → Extensions), then run this file again.', sqlerrm;
end;
$do$;

-- ───────────────────────── Numbers for moderators ──────────────────────────
-- Totals only: no names. "Active" = did a habit, workout, mission or quest.
create or replace function public.app_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'utc')::date;
  out jsonb;
begin
  perform public.require_moderator();
  with act as (
    select p.id, a.day from public.profiles p cross join lateral public.active_days(p.id) a where a.day > today - 16
  ), days as (
    select d::date as day,
           (select count(distinct act.id) from act where act.day = d::date) as active,
           (select count(*) from public.profiles p where (p.created_at at time zone 'utc')::date = d::date) as joined
    from generate_series(today - 13, today, interval '1 day') d
  ), back as (
    -- Of the people active on a day (last 7 full days), how many were active the next day.
    select count(*) as n, count(*) filter (where exists (select 1 from act b where b.id = act.id and b.day = act.day + 1)) as again
    from act where act.day between today - 8 and today - 2
  )
  select jsonb_build_object(
    'people', (select count(*) from public.profiles),
    'today', (select active from days where day = today),
    'week', (select count(distinct id) from act where day > today - 7),
    'back', (select case when n > 0 then round(100.0 * again / n) end from back),
    'devices', (select count(distinct s.user_id) from public.push_subs s),
    'last_tick', (select last_tick from public.push_keys where id),
    'days', (select jsonb_agg(jsonb_build_object('day', day, 'active', active, 'joined', joined) order by day) from days)
  ) into out;
  return out;
end;
$$;
revoke execute on function public.app_stats() from public, anon;
grant execute on function public.app_stats() to authenticated;
