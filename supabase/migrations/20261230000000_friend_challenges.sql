-- Friend challenges: the app is now groups of friends who challenge each other.
-- Safe to run more than once. Nothing anyone saved before is deleted.
--
--  1. Groups are the crews from before, but only a code gets you in: there is no
--     list of groups to pick from anymore, and nobody outside a group can see it.
--  2. A challenge is a number to reach (100 pull-ups, 5 miles) in 1, 3 or 7 days,
--     for the whole group or a few people in it.
--  3. You add what you did, and XP comes in as you go. First to finish: +25 XP.
--  4. Friends vote "Legit" or "No way" on what you add. Two "No way" (and more of
--     those than "Legit") and it stops counting, XP included.
--  5. The group board counts XP from challenges, Monday to Monday (UTC).
--
-- XP only comes from settle_challenge() below. It works everything out again
-- from what people added, so undoing or voting something out also takes the XP back.

-- ──────────────────────────────── Groups ───────────────────────────────────
-- Wrong codes are counted, so nobody can guess their way into a group.
create table if not exists public.code_tries (
  user_id uuid not null references public.profiles (id) on delete cascade,
  tried_at timestamptz not null default now()
);
create index if not exists code_tries_user on public.code_tries (user_id, tried_at);
alter table public.code_tries enable row level security;
revoke all on public.code_tries from anon, authenticated;

-- You only see your own group and the people in it.
drop policy if exists "people see crews in their age group" on public.crews;
drop policy if exists "people see their own group" on public.crews;
create policy "people see their own group" on public.crews
  for select to authenticated using (public.in_crew(id));
update public.crews set is_open = false where is_open;
alter table public.crews alter column is_open set default false;

-- Checks shared by starting and joining a group.
create or replace function public.crew_can_join(me uuid)
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'Sign in first.';
  end if;
  if not exists (select 1 from public.profiles where id = me) then
    raise exception using errcode = 'P0001', message = 'Finish your profile first.';
  end if;
  if exists (select 1 from public.community_bans where user_id = me) then
    raise exception using errcode = 'P0001', message = 'You can’t join groups right now.';
  end if;
  if exists (select 1 from public.crew_members where user_id = me) then
    raise exception using errcode = 'P0001', message = 'You’re already in a group. Leave it first.';
  end if;
end;
$$;
revoke execute on function public.crew_can_join(uuid) from public, anon, authenticated;

create or replace function public.group_name(p_name text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  n text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  bad text;
begin
  if char_length(n) < 3 or char_length(n) > 24 then
    raise exception using errcode = 'P0001', message = 'Group names are 3 to 24 characters.';
  end if;
  bad := public.text_violation(n, false);
  if bad is not null then
    raise exception using errcode = 'P0001', message = bad;
  end if;
  return n;
end;
$$;
revoke execute on function public.group_name(text) from public, anon, authenticated;

create or replace function public.create_crew(p_name text, p_emoji text, p_open boolean)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  n text;
  id uuid;
begin
  perform public.crew_can_join(me);
  n := public.group_name(p_name);
  if (select count(*) from public.crews where leader = me and created_at > now() - interval '1 day') >= 3 then
    raise exception using errcode = 'P0001', message = 'You’ve started a few groups today. Try again tomorrow.';
  end if;
  insert into public.crews (name, code, is_open, teen, leader)
  values (n, public.crew_code(), false, public.is_teen(me), me)
  returning crews.id into id;
  insert into public.crew_members (crew_id, user_id) values (id, me);
  return id;
end;
$$;

create or replace function public.update_crew(p_name text, p_emoji text, p_open boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if not exists (select 1 from public.crews where leader = me) then
    raise exception using errcode = 'P0001', message = 'Only the group leader can change the name.';
  end if;
  update public.crews set name = public.group_name(p_name) where leader = me;
end;
$$;

create or replace function public.kick_from_crew(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  cid uuid := (select id from public.crews where leader = me);
begin
  if cid is null or p_user = me then
    raise exception using errcode = 'P0001', message = 'Only the group leader can remove people.';
  end if;
  delete from public.crew_members where crew_id = cid and user_id = p_user;
  if found then
    insert into public.crew_removed (crew_id, user_id) values (cid, p_user) on conflict do nothing;
  end if;
end;
$$;

-- The group behind a code, or null. A wrong code is counted (that's why this
-- gives back null instead of an error, which would undo the count).
create or replace function public.crew_by_code(p_code text)
returns public.crews
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.crews;
begin
  if (select count(*) from public.code_tries where user_id = me and tried_at > now() - interval '1 hour') >= 15 then
    raise exception using errcode = 'P0001', message = 'That’s a lot of wrong codes. Wait an hour, or ask your friend for their link.';
  end if;
  select * into c from public.crews where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if not found then
    delete from public.code_tries where user_id = me and tried_at < now() - interval '1 day';
    insert into public.code_tries (user_id) values (me);
    return null;
  end if;
  return c;
end;
$$;
revoke execute on function public.crew_by_code(text) from public, anon, authenticated;

-- Why someone can't join a group: 'age', 'full' or 'no'. Null when they can.
create or replace function public.crew_no(c public.crews, me uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when c.teen <> public.is_teen(me) then 'age'
    when exists (select 1 from public.crew_removed x where x.crew_id = c.id and x.user_id = me)
      or exists (select 1 from public.crew_members m where m.crew_id = c.id and public.is_blocked_between(me, m.user_id)) then 'no'
    when (select count(*) from public.crew_members m where m.crew_id = c.id) >= 8 then 'full'
  end;
$$;
revoke execute on function public.crew_no(public.crews, uuid) from public, anon, authenticated;

-- "Night Owls: quinn, riley and sky are in", before you join.
create or replace function public.peek_group(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.crews;
  why text;
begin
  perform public.crew_can_join(me);
  c := public.crew_by_code(p_code);
  if c.id is null then
    return jsonb_build_object('state', 'none');
  end if;
  why := public.crew_no(c, me);
  if why is not null then
    return jsonb_build_object('state', why, 'teen', c.teen);
  end if;
  return jsonb_build_object('state', 'ok', 'name', c.name,
    'people', (select coalesce(jsonb_agg(jsonb_build_object('username', p.username, 'avatar_url', p.avatar_url) order by m.joined_at), '[]')
               from public.crew_members m join public.profiles p on p.id = m.user_id where m.crew_id = c.id));
end;
$$;
revoke execute on function public.peek_group(text) from public, anon;
grant execute on function public.peek_group(text) to authenticated;

-- Join with a code. Null means no group has that code.
create or replace function public.join_crew(p_code text default null, p_crew uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.crews;
  why text;
begin
  perform public.crew_can_join(me);
  if p_crew is not null then
    raise exception using errcode = 'P0001', message = 'Ask someone in the group for their code.';
  end if;
  c := public.crew_by_code(p_code);
  if c.id is null then
    return null;
  end if;
  -- One at a time, so two people can't take the last place.
  perform 1 from public.crews where id = c.id for update;
  why := public.crew_no(c, me);
  if why is not null then
    raise exception using errcode = 'P0001', message = case
      when why = 'full' then 'That group is full (8 people).'
      when why = 'age' and c.teen then 'That group is for under-18s.'
      when why = 'age' then 'That group is for 18 and over.'
      else 'You can’t join this group.' end;
  end if;
  insert into public.crew_members (crew_id, user_id) values (c.id, me);
  return c.id;
end;
$$;

-- The old list of every crew: only shows your own now.
create or replace function public.crew_board()
returns table (id uuid, name text, emoji text, is_open boolean, members bigint, week_xp bigint, place bigint, mine boolean)
language sql
security definer
set search_path = public
as $$
  select c.id, c.name, c.emoji, c.is_open, (select count(*) from public.crew_members m where m.crew_id = c.id),
         public.crew_week_xp(c.id), 1::bigint, true
  from public.crews c where public.in_crew(c.id);
$$;

-- ─────────────────────────────── Challenges ────────────────────────────────
-- The ready-made ones. Must match PRESETS in src/lib/challenges.ts. Big ones get at least 3 days on purpose.
create table if not exists public.challenge_presets (
  key text primary key,
  title text not null,
  unit text not null,
  target numeric not null check (target > 0),
  xp integer not null check (xp between 1 and 200),
  min_days integer not null check (min_days in (1, 3, 7))
);
alter table public.challenge_presets enable row level security;
revoke all on public.challenge_presets from anon, authenticated;
insert into public.challenge_presets (key, title, unit, target, xp, min_days) values
  ('pullups', '100 pull-ups', 'reps', 100, 100, 3),
  ('pushups', '300 push-ups', 'reps', 300, 100, 3),
  ('pushups100', '100 push-ups', 'reps', 100, 50, 1),
  ('squats', '300 squats', 'reps', 300, 80, 3),
  ('situps', '300 sit-ups', 'reps', 300, 80, 3),
  ('burpees', '100 burpees', 'reps', 100, 100, 1),
  ('plank', '10 minutes of plank', 'minutes', 10, 60, 1),
  ('run5', 'Run 5 miles', 'miles', 5, 100, 1),
  ('run1', 'Run 1 mile', 'miles', 1, 30, 1),
  ('steps', '50,000 steps', 'steps', 50000, 80, 3),
  ('bike', 'Bike 20 miles', 'miles', 20, 100, 1),
  ('rope', '1,000 jump rope skips', 'reps', 1000, 60, 1),
  ('nophone', 'No phone in bed, 5 nights', 'nights', 5, 80, 7),
  ('early', 'Up before 7, 5 days', 'days', 5, 80, 7),
  ('read', 'Read 100 pages', 'pages', 100, 80, 3),
  ('study', 'Study 5 hours', 'hours', 5, 80, 3)
on conflict (key) do update set title = excluded.title, unit = excluded.unit, target = excluded.target, xp = excluded.xp, min_days = excluded.min_days;

create table if not exists public.group_challenges (
  id uuid primary key default gen_random_uuid(),
  crew_id uuid not null references public.crews (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  preset text references public.challenge_presets (key),
  title text not null check (char_length(title) between 3 and 40),
  unit text not null check (unit in ('reps', 'miles', 'km', 'minutes', 'hours', 'steps', 'pages', 'times', 'days', 'nights')),
  target numeric(9, 2) not null check (target > 0),
  xp integer not null check (xp between 1 and 200),
  days integer not null check (days in (1, 3, 7)),
  everyone boolean not null default true,
  created_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index if not exists group_challenges_crew on public.group_challenges (crew_id, ends_at);

-- Who it's for, when it isn't the whole group.
create table if not exists public.group_challenge_people (
  challenge_id uuid not null references public.group_challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (challenge_id, user_id)
);

create table if not exists public.group_logs (
  id bigint generated always as identity primary key,
  challenge_id uuid not null references public.group_challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount numeric(9, 2) not null check (amount > 0),
  day date not null,
  camera boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists group_logs_challenge on public.group_logs (challenge_id, id);
create index if not exists group_logs_user on public.group_logs (user_id, day);

create table if not exists public.group_votes (
  log_id bigint not null references public.group_logs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  legit boolean not null,
  primary key (log_id, user_id)
);

-- Nobody touches these directly: my_group() reads them, the functions below write them.
alter table public.group_challenges enable row level security;
alter table public.group_challenge_people enable row level security;
alter table public.group_logs enable row level security;
alter table public.group_votes enable row level security;
revoke all on public.group_challenges, public.group_challenge_people, public.group_logs, public.group_votes from anon, authenticated;

-- The people a challenge is for right now: in the group, and picked (or it's for everyone).
create or replace function public.challenge_people(p_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select m.user_id from public.group_challenges c join public.crew_members m on m.crew_id = c.crew_id
  where c.id = p_id and (c.everyone or exists (select 1 from public.group_challenge_people x where x.challenge_id = c.id and x.user_id = m.user_id));
$$;

-- Two friends don't buy it, and more of them than those who do.
create or replace function public.log_struck(p_log bigint)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select count(*) filter (where not legit) >= 2 and count(*) filter (where not legit) > count(*) filter (where legit)
  from public.group_votes where log_id = p_log;
$$;

-- What still counts, with each person's running total.
create or replace function public.challenge_counts(p_id uuid)
returns table (log_id bigint, user_id uuid, created_at timestamptz, before numeric, after numeric)
language sql
stable
security definer
set search_path = public
as $$
  select l.id, l.user_id, l.created_at,
         sum(l.amount) over (partition by l.user_id order by l.id) - l.amount,
         sum(l.amount) over (partition by l.user_id order by l.id)
  from public.group_logs l where l.challenge_id = p_id and not public.log_struck(l.id);
$$;

-- The XP a challenge is worth right now. XP as you go: half of the challenge is
-- half of the XP. The first one done gets 25 more, when there was someone to beat.
create or replace function public.challenge_due(p_id uuid)
returns table (user_id uuid, ref text, amount integer, at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  with c as (select * from public.group_challenges where id = p_id),
       n as (select * from public.challenge_counts(p_id)),
       won as (select n.user_id, n.created_at from n, c where n.after >= c.target and n.before < c.target order by n.created_at, n.log_id limit 1),
       players as (select x from public.challenge_people(p_id) x union select l.user_id from public.group_logs l where l.challenge_id = p_id),
       due as (
         select n.user_id, 'gc:' || n.log_id as ref,
                floor(c.xp * least(n.after, c.target) / c.target)::integer - floor(c.xp * least(n.before, c.target) / c.target)::integer as amount,
                n.created_at as at
         from n, c
         union all
         select won.user_id, 'gcfirst:' || p_id, 25, won.created_at from won where (select count(*) from players) >= 2)
  select * from due where due.amount > 0;
$$;

-- Puts everyone's XP for a challenge exactly where it should be.
create or replace function public.settle_challenge(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t text := (select title from public.group_challenges where id = p_id);
begin
  delete from public.xp_events e
    where (e.ref = 'gcfirst:' || p_id or e.ref in (select 'gc:' || l.id from public.group_logs l where l.challenge_id = p_id))
      and not exists (select 1 from public.challenge_due(p_id) d where d.user_id = e.user_id and d.ref = e.ref and d.amount = e.amount);
  insert into public.xp_events (user_id, amount, reason, ref, created_at)
    select d.user_id, d.amount, case when d.ref like 'gcfirst:%' then 'First to finish: ' || t else t end, d.ref, d.at
    from public.challenge_due(p_id) d
    on conflict (user_id, ref) do nothing;
end;
$$;
revoke execute on function public.challenge_due(uuid) from public, anon, authenticated;
revoke execute on function public.challenge_people(uuid) from public, anon, authenticated;
revoke execute on function public.log_struck(bigint) from public, anon, authenticated;
revoke execute on function public.challenge_counts(uuid) from public, anon, authenticated;
revoke execute on function public.settle_challenge(uuid) from public, anon, authenticated;

-- Things nobody should be dared to do. The app checks the same (UNSAFE in src/lib/challenges.ts).
create or replace function public.challenge_unsafe(p_title text)
returns boolean
language sql
immutable
as $$
  select lower(translate(p_title, '’', '''')) ~ (
    '\yfasting\y|starv|purge|laxative|calorie|diet pill|'
    || '(no|not|without|don''?t|do not|stop|quit) (eat|food|meals|breakfast|lunch|dinner|carbs)|skip(ping)? (\w+ )?(meal|breakfast|lunch|dinner|food|eating)|'
    || '(lose|drop|cut) \d+ ?(lb|pound|kg|kilo)|lose weight|weight loss|'
    || 'no sleep|without sleep|stay (up|awake)|all.?nighter|hold (your|my|our)? ?breath|choke|pass out|black.?out|'
    || 'get (drunk|high|wasted)|(drink|chug|shotgun|down) .*(beer|vodka|liquor|alcohol|wine|shots?)|'
    || '(cut|hurt|burn|punch|hit) (your|my|our)?(self|selves|someone|somebody|each other| self)|steal|shoplift|trespass|fight (a|some|the)|'
    || 'kill (you|me|my|your|our|him|her|them)|suicid|self.?harm|\ykms\y|end (it all|my life|your life)'
  );
$$;

-- Start a challenge. A ready-made one by its key, or your own (which always pays 50 XP,
-- so an easy one can't be worth more). p_people: some of the group, or null for everyone.
create or replace function public.start_challenge(
  p_preset text, p_title text, p_unit text, p_target numeric, p_days integer, p_people uuid[] default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  g uuid := (select m.crew_id from public.crew_members m where m.user_id = me);
  p public.challenge_presets;
  t text;
  u text;
  n numeric;
  pay integer := 50;
  picked uuid[];
  bad text;
  id uuid;
begin
  if g is null or not public.in_crew(g) then
    raise exception using errcode = 'P0001', message = 'Join a group first.';
  end if;
  if exists (select 1 from public.community_bans where user_id = me) then
    raise exception using errcode = 'P0001', message = 'You can’t start challenges right now.';
  end if;
  if p_days is null or p_days not in (1, 3, 7) then
    raise exception using errcode = 'P0001', message = 'Pick 1 day, 3 days or 1 week.';
  end if;
  perform 1 from public.crews where crews.id = g for update;
  if p_preset is not null then
    select * into p from public.challenge_presets where key = p_preset;
    if not found then
      raise exception using errcode = 'P0001', message = 'That challenge doesn’t exist anymore.';
    end if;
    if p_days < p.min_days then
      raise exception using errcode = 'P0001', message = 'That one needs more time.';
    end if;
    t := p.title; u := p.unit; n := p.target; pay := p.xp;
  else
    t := btrim(regexp_replace(coalesce(p_title, ''), '\s+', ' ', 'g'));
    u := p_unit;
    n := round(p_target, 2);
    if char_length(t) < 3 or char_length(t) > 40 then
      raise exception using errcode = 'P0001', message = 'Give it a name, 3 to 40 characters.';
    end if;
    bad := public.text_violation(t, false);
    if bad is not null then
      raise exception using errcode = 'P0001', message = bad;
    end if;
    if public.challenge_unsafe(t) then
      raise exception using errcode = 'P0001', message = 'Not that one. Nothing about skipping food or sleep, losing weight, drinking, or getting hurt.';
    end if;
    if u is null or u not in ('reps', 'miles', 'km', 'minutes', 'hours', 'steps', 'pages', 'times', 'days', 'nights') then
      raise exception using errcode = 'P0001', message = 'Pick what you’re counting.';
    end if;
    if n is null or n <= 0 or n > (case u when 'steps' then 200000 when 'miles' then 100 when 'km' then 160 when 'hours' then 50 when 'minutes' then 3000 else 10000 end) then
      raise exception using errcode = 'P0001', message = 'Pick a number people can really reach.';
    end if;
    if u not in ('miles', 'km', 'hours') and n <> trunc(n) then
      raise exception using errcode = 'P0001', message = 'Use a whole number.';
    end if;
    if u in ('days', 'nights') and n > p_days then
      raise exception using errcode = 'P0001', message = 'That’s more days than the challenge lasts.';
    end if;
  end if;
  if exists (select 1 from public.group_challenges c where c.crew_id = g and c.ends_at > now() and lower(c.title) = lower(t)) then
    raise exception using errcode = 'P0001', message = 'Your group already has that one going.';
  end if;
  if (select count(*) from public.group_challenges c where c.crew_id = g and c.ends_at > now()) >= 6 then
    raise exception using errcode = 'P0001', message = 'Your group has 6 going already. Finish one first.';
  end if;
  if (select count(*) from public.group_challenges c where c.created_by = me and c.created_at > now() - interval '1 day') >= 5 then
    raise exception using errcode = 'P0001', message = 'You’ve started 5 today. Let someone else pick.';
  end if;
  if coalesce(array_length(p_people, 1), 0) > 0 then
    picked := array(select m.user_id from public.crew_members m where m.crew_id = g and m.user_id = any (p_people) and m.user_id <> me);
    if coalesce(array_length(picked, 1), 0) = 0 then
      raise exception using errcode = 'P0001', message = 'Pick someone in your group.';
    end if;
  end if;
  insert into public.group_challenges (crew_id, created_by, preset, title, unit, target, xp, days, everyone, ends_at)
    values (g, me, p_preset, t, u, n, pay, p_days, picked is null, now() + make_interval(days => p_days))
    returning group_challenges.id into id;
  if picked is not null then
    insert into public.group_challenge_people (challenge_id, user_id) select id, x from unnest(picked || me) x;
  end if;
  return id;
end;
$$;

-- Take it back, while nobody has done anything yet.
create or replace function public.cancel_group_challenge(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if not exists (select 1 from public.group_challenges c join public.crews g on g.id = c.crew_id
                 where c.id = p_id and public.in_crew(g.id) and (c.created_by = me or g.leader = me)) then
    raise exception using errcode = 'P0001', message = 'Only whoever started it can call it off.';
  end if;
  perform 1 from public.group_challenges where id = p_id for update;
  if exists (select 1 from public.group_logs where challenge_id = p_id) then
    raise exception using errcode = 'P0001', message = 'Someone already started, so it runs to the end.';
  end if;
  delete from public.group_challenges where id = p_id;
end;
$$;

-- Add what you did. p_day is the day on your phone.
create or replace function public.log_challenge(p_id uuid, p_amount numeric, p_day date, p_camera boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.group_challenges;
  n numeric := round(p_amount, 2);
  was numeric;
  total numeric;
  gained integer;
begin
  select * into c from public.group_challenges where id = p_id for update;
  if not found or not public.in_crew(c.crew_id) or not exists (select 1 from public.challenge_people(p_id) x where x = me) then
    raise exception using errcode = 'P0001', message = 'This one isn’t yours.';
  end if;
  if c.ends_at <= now() then
    raise exception using errcode = 'P0001', message = 'Time’s up on this one.';
  end if;
  if n is null or n <= 0 or n > c.target * 3 then
    raise exception using errcode = 'P0001', message = 'That number doesn’t look right.';
  end if;
  if c.unit not in ('miles', 'km', 'hours') and n <> trunc(n) then
    raise exception using errcode = 'P0001', message = 'Use a whole number.';
  end if;
  if p_day is null or abs(p_day - (now() at time zone 'utc')::date) > 1 then
    raise exception using errcode = 'P0001', message = 'Check the date on your phone.';
  end if;
  if c.unit in ('days', 'nights') then
    if n <> 1 then
      raise exception using errcode = 'P0001', message = 'One at a time.';
    end if;
    if exists (select 1 from public.group_logs l where l.challenge_id = p_id and l.user_id = me and l.day = p_day) then
      raise exception using errcode = 'P0001', message = case c.unit when 'nights' then 'You already added last night.' else 'You already added today.' end;
    end if;
  end if;
  if (select count(*) from public.group_logs l where l.challenge_id = p_id and l.user_id = me) >= 40 then
    raise exception using errcode = 'P0001', message = 'That’s a lot of small ones. Add a bigger number.';
  end if;
  was := coalesce((select max(x.after) from public.challenge_counts(p_id) x where x.user_id = me), 0);
  gained := (select total_xp from public.profiles where profiles.id = me);
  insert into public.group_logs (challenge_id, user_id, amount, day, camera) values (p_id, me, n, p_day, coalesce(p_camera, false));
  perform public.settle_challenge(p_id);
  total := was + n;
  return jsonb_build_object('total', total, 'finished', was < c.target and total >= c.target,
    'first', was < c.target and exists (select 1 from public.xp_events e where e.user_id = me and e.ref = 'gcfirst:' || p_id),
    'xp', (select total_xp from public.profiles where profiles.id = me) - gained);
end;
$$;

-- Typed it wrong? Take your own back while the challenge is on.
create or replace function public.undo_log(p_log bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cid uuid := (select l.challenge_id from public.group_logs l where l.id = p_log and l.user_id = auth.uid());
begin
  if cid is null then
    raise exception using errcode = 'P0001', message = 'That one isn’t yours.';
  end if;
  if (select c.ends_at from public.group_challenges c where c.id = cid for update) <= now() then
    raise exception using errcode = 'P0001', message = 'Time’s up on this one.';
  end if;
  delete from public.xp_events where user_id = auth.uid() and ref = 'gc:' || p_log;
  delete from public.group_logs where id = p_log;
  perform public.settle_challenge(cid);
end;
$$;

-- "Legit" (true), "No way" (false), or take your vote back (null).
create or replace function public.vote_log(p_log bigint, p_legit boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  l public.group_logs;
  c public.group_challenges;
begin
  select * into l from public.group_logs where id = p_log;
  select * into c from public.group_challenges where id = l.challenge_id for update;
  if c.id is null or not public.in_crew(c.crew_id) then
    raise exception using errcode = 'P0001', message = 'That’s not in your group.';
  end if;
  if l.user_id = me then
    raise exception using errcode = 'P0001', message = 'You can’t vote on your own.';
  end if;
  if c.ends_at <= now() then
    raise exception using errcode = 'P0001', message = 'Time’s up on this one.';
  end if;
  if p_legit is null then
    delete from public.group_votes where log_id = p_log and user_id = me;
  else
    insert into public.group_votes (log_id, user_id, legit) values (p_log, me, p_legit)
      on conflict (log_id, user_id) do update set legit = excluded.legit;
  end if;
  perform public.settle_challenge(c.id);
end;
$$;
revoke execute on function public.start_challenge(text, text, text, numeric, integer, uuid[]) from public, anon;
revoke execute on function public.cancel_group_challenge(uuid) from public, anon;
revoke execute on function public.log_challenge(uuid, numeric, date, boolean) from public, anon;
revoke execute on function public.undo_log(bigint) from public, anon;
revoke execute on function public.vote_log(bigint, boolean) from public, anon;
grant execute on function public.start_challenge(text, text, text, numeric, integer, uuid[]) to authenticated;
grant execute on function public.cancel_group_challenge(uuid) to authenticated;
grant execute on function public.log_challenge(uuid, numeric, date, boolean) to authenticated;
grant execute on function public.undo_log(bigint) to authenticated;
grant execute on function public.vote_log(bigint, boolean) to authenticated;

-- XP someone got from challenges in a week, since they joined the group.
create or replace function public.challenge_xp(p_user uuid, p_from timestamptz, p_to timestamptz)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(amount), 0)::integer from public.xp_events
  where user_id = p_user and created_at >= p_from and created_at < p_to and (ref like 'gc:%' or ref like 'gcfirst:%');
$$;
revoke execute on function public.challenge_xp(uuid, timestamptz, timestamptz) from public, anon, authenticated;

-- One challenge, the way the app shows it.
create or replace function public.challenge_json(p_id uuid, p_logs boolean)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', c.id, 'preset', c.preset, 'title', c.title, 'unit', c.unit, 'target', c.target, 'xp', c.xp, 'days', c.days,
    'everyone', c.everyone, 'by', c.created_by, 'created_at', c.created_at, 'ends_at', c.ends_at,
    'people', (
      select coalesce(jsonb_agg(jsonb_build_object('id', x.user_id, 'total', x.total, 'finished_at', x.finished_at)
                                order by x.finished_at nulls last, x.total desc, x.user_id), '[]')
      from (select p as user_id,
                   coalesce((select max(n.after) from public.challenge_counts(c.id) n where n.user_id = p), 0) as total,
                   (select min(n.created_at) from public.challenge_counts(c.id) n where n.user_id = p and n.after >= c.target) as finished_at
            from public.challenge_people(c.id) p) x),
    'logs', case when p_logs then (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', l.id, 'user', l.user_id, 'amount', l.amount, 'day', l.day, 'camera', l.camera, 'at', l.created_at, 'struck', public.log_struck(l.id),
               'legit', (select count(*) from public.group_votes v where v.log_id = l.id and v.legit),
               'no', (select count(*) from public.group_votes v where v.log_id = l.id and not v.legit),
               'mine', (select v.legit from public.group_votes v where v.log_id = l.id and v.user_id = auth.uid())) order by l.id desc), '[]')
      from (select * from public.group_logs g where g.challenge_id = c.id order by g.id desc limit 30) l) else '[]' end)
  from public.group_challenges c where c.id = p_id;
$$;
revoke execute on function public.challenge_json(uuid, boolean) from public, anon, authenticated;

-- Everything the app shows about your group, or null when you're not in one.
create or replace function public.my_group()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.crews;
  week timestamptz := public.game_week()::timestamp at time zone 'utc';
begin
  select cr.* into c from public.crews cr join public.crew_members cm on cm.crew_id = cr.id where cm.user_id = me;
  if not found then
    return null;
  end if;
  -- Under-18s and adults aren't mixed, so someone who turned 18 leaves an under-18 group.
  delete from public.crew_members cm where cm.crew_id = c.id and public.is_teen(cm.user_id) <> c.teen;
  if not exists (select 1 from public.crew_members cm where cm.crew_id = c.id) then
    delete from public.crews where crews.id = c.id;
    return null;
  end if;
  if c.leader is null or not exists (select 1 from public.crew_members cm where cm.crew_id = c.id and cm.user_id = c.leader) then
    update public.crews set leader = (select user_id from public.crew_members where crew_id = c.id order by joined_at limit 1)
      where crews.id = c.id returning * into c;
  end if;
  if not exists (select 1 from public.crew_members cm where cm.crew_id = c.id and cm.user_id = me) then
    return null;
  end if;

  return jsonb_build_object(
    'id', c.id, 'name', c.name, 'code', c.code, 'teen', c.teen, 'leader', c.leader,
    'members', (select jsonb_agg(jsonb_build_object(
                  'id', p.id, 'username', p.username, 'avatar_url', p.avatar_url, 'total_xp', p.total_xp,
                  'week_xp', public.challenge_xp(p.id, greatest(week, cm.joined_at), 'infinity')) order by p.username)
                from public.crew_members cm join public.profiles p on p.id = cm.user_id where cm.crew_id = c.id),
    'last_week', (select jsonb_build_object('id', w.id, 'xp', w.xp) from (
                    select cm.user_id as id, public.challenge_xp(cm.user_id, greatest(week - interval '7 days', cm.joined_at), week) as xp
                    from public.crew_members cm where cm.crew_id = c.id) w
                  where w.xp > 0 order by w.xp desc, w.id limit 1),
    'live', (select coalesce(jsonb_agg(public.challenge_json(g.id, true) order by g.ends_at, g.created_at), '[]')
             from public.group_challenges g where g.crew_id = c.id and g.ends_at > now()),
    'past', (select coalesce(jsonb_agg(public.challenge_json(g.id, false) order by g.ends_at desc), '[]')
             from (select * from public.group_challenges x where x.crew_id = c.id and x.ends_at <= now() order by x.ends_at desc limit 10) g),
    'finished', (select count(*) from public.group_challenges g
                 where exists (select 1 from public.group_logs l where l.challenge_id = g.id and l.user_id = me)
                   and (select max(n.after) from public.challenge_counts(g.id) n where n.user_id = me) >= g.target),
    'firsts', (select count(*) from public.xp_events e where e.user_id = me and e.ref like 'gcfirst:%'));
end;
$$;
revoke execute on function public.my_group() from public, anon;
grant execute on function public.my_group() to authenticated;

-- ──────────────────────────────── Numbers ──────────────────────────────────
-- Adding to a challenge is a day you did something (App numbers, reminders).
create or replace function public.active_days(p_user uuid)
returns table (day date)
language sql
stable
security definer
set search_path = public
as $$
  select g.day from public.group_logs g where g.user_id = p_user
  union
  select c.day from public.habit_completions c where c.user_id = p_user
  union
  select w.day from public.workout_logs w where w.user_id = p_user
  union
  select l.day from public.mission_log l where l.user_id = p_user
  union
  select (q.completed_at at time zone 'utc')::date from public.quests q where q.user_id = p_user and q.completed_at is not null;
$$;
revoke execute on function public.active_days(uuid) from public, anon, authenticated;

-- ───────────────────────────── Phone reminders ─────────────────────────────
-- Same limits as before: 8am to 9pm where the person is, 2 a day, 2 hours apart,
-- and after 10 quiet days the evening one only comes on Sundays. The words are in
-- supabase/functions/push/index.ts, which has to be updated along with this file.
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
  g uuid;
  k text;
  r text;
  d jsonb;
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
    select m.crew_id into g from public.crew_members m where m.user_id = p.user_id;
    continue when g is null;
    k := null; r := null; d := '{}';

    if p.friends then
      -- Someone started a challenge you're in.
      select 'new', c.id::text, jsonb_build_object('from', pf.username, 'title', c.title, 'id', c.id) into k, r, d
        from public.group_challenges c join public.profiles pf on pf.id = c.created_by
        where c.crew_id = g and c.created_by <> p.user_id and c.created_at > now() - interval '20 hours' and c.ends_at > now()
          and p.user_id in (select public.challenge_people(c.id))
          and not exists (select 1 from public.group_logs l where l.challenge_id = c.id and l.user_id = p.user_id)
          and not exists (select 1 from public.push_log l where l.user_id = p.user_id and l.kind = 'new' and l.ref = c.id::text)
        order by c.created_at desc limit 1;
      -- A friend finished one you're still on.
      if k is null then
        select 'done', c.id::text, jsonb_build_object('from', pf.username, 'title', c.title, 'id', c.id) into k, r, d
          from public.group_challenges c
          join lateral (select x.user_id, x.created_at from public.challenge_counts(c.id) x
                        where x.after >= c.target and x.before < c.target order by x.created_at desc limit 1) f on true
          join public.profiles pf on pf.id = f.user_id
          where c.crew_id = g and c.ends_at > now() and f.user_id <> p.user_id and f.created_at > now() - interval '20 hours'
            and p.user_id in (select public.challenge_people(c.id))
            and coalesce((select max(n.after) from public.challenge_counts(c.id) n where n.user_id = p.user_id), 0) < c.target
            and not exists (select 1 from public.push_log l where l.user_id = p.user_id and l.kind = 'done' and l.ref = c.id::text)
          order by f.created_at desc limit 1;
      end if;
      -- Someone used your code.
      if k is null then
        select 'joined', m.user_id::text, jsonb_build_object('from', pf.username, 'group', cr.name) into k, r, d
          from public.crew_members m join public.profiles pf on pf.id = m.user_id join public.crews cr on cr.id = m.crew_id
          where m.crew_id = g and m.user_id <> p.user_id and m.joined_at > now() - interval '20 hours'
            and m.joined_at > (select mine.joined_at from public.crew_members mine where mine.user_id = p.user_id)
            and not exists (select 1 from public.push_log l where l.user_id = p.user_id and l.kind = 'joined' and l.ref = m.user_id::text)
          order by m.joined_at desc limit 1;
      end if;
    end if;

    -- The evening one: a challenge you haven't finished and didn't touch today. The one that ends first.
    if k is null and p.daily and h between p.hour and p.hour + 1
       and not exists (select 1 from public.push_log l where l.user_id = p.user_id and l.kind = 'daily' and l.ref = today::text)
       and (extract(dow from here) = 0 or exists (select 1 from public.active_days(p.user_id) x where x.day > today - 10)
            or exists (select 1 from public.crew_members m where m.user_id = p.user_id and m.joined_at > now() - interval '10 days')) then
      select 'daily', today::text, jsonb_build_object('title', c.title, 'id', c.id, 'unit', c.unit,
               'left', c.target - mine.total, 'hours', floor(extract(epoch from c.ends_at - now()) / 3600)) into k, r, d
        from public.group_challenges c
        cross join lateral (select coalesce((select max(n.after) from public.challenge_counts(c.id) n where n.user_id = p.user_id), 0) as total) mine
        where c.crew_id = g and c.ends_at > now() + interval '1 hour' and mine.total < c.target
          and p.user_id in (select public.challenge_people(c.id))
          and not exists (select 1 from public.group_logs l where l.challenge_id = c.id and l.user_id = p.user_id and l.day = today)
        order by c.ends_at limit 1;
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
