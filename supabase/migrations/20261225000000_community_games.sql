-- Community games: crews, the wins feed, friend challenges and the weekly
-- community challenge. Safe to run more than once.
--
--  1. Crews: teams of 3 to 8 with their own chat, a weekly crew XP goal and a
--     crew leaderboard. A crew is teens-only or adults-only, never mixed.
--     Crew chat uses the normal messages table (crew_id set), so the chat
--     filter, slow mode, reports, moderators, bans and blocks all apply.
--  2. Wins feed: rank-ups, new badges and finished goals are posted for you
--     (goal titles are never shown). You can turn it off.
--  3. Friend challenges: 7 days, most XP / workouts / active days. The
--     winner gets +100 XP (a draw: +40 each). At most 3 at a time.
--  4. Community challenge: one shared goal a week for everyone. Everyone who
--     helped gets +50 XP when it's reached.
--  5. The Phantom's path: every habit or workout moves you one step. After 12
--     steps a boss wakes up the next day; earn 100 XP in one day to beat it
--     (+100 XP). Missing a day costs nothing: the boss just gets 10 XP weaker
--     each day, down to 50. For everyone, Free included.
--
-- Plan locks: crews, wins and the community challenge follow 'community';
-- friend challenges follow 'ranks' (like friends). XP only comes from the
-- security definer functions below.

-- ─────────────────────────────── Helpers ───────────────────────────────────
create or replace function public.is_teen(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select birthdate > ((now() at time zone 'utc')::date - interval '18 years')::date
                   from public.private_profiles where id = p_user), true);
$$;
revoke execute on function public.is_teen(uuid) from public, anon, authenticated;

-- Your own age group only (nobody can look up someone else's).
create or replace function public.me_teen()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_teen(auth.uid());
$$;
revoke execute on function public.me_teen() from public, anon;
grant execute on function public.me_teen() to authenticated;

create or replace function public.game_week()
returns date
language sql
stable
as $$
  select date_trunc('week', now() at time zone 'utc')::date;
$$;

-- ───────────────────────────── Wins: settings ──────────────────────────────
alter table public.private_profiles add column if not exists share_wins boolean not null default true;

-- ──────────────────────────────── Crews ────────────────────────────────────
create table if not exists public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 24),
  emoji text not null default '👻',
  code text not null unique,
  is_open boolean not null default true,
  teen boolean not null,
  leader uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.crew_members (
  crew_id uuid not null references public.crews (id) on delete cascade,
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;

create or replace function public.in_crew(p_crew uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  -- The age check matters on someone's 18th birthday: an under-18 crew closes to them.
  select exists (select 1 from public.crew_members m join public.crews c on c.id = m.crew_id
                 where m.crew_id = p_crew and m.user_id = auth.uid() and c.teen = public.is_teen(auth.uid()));
$$;
revoke execute on function public.in_crew(uuid) from public, anon;
grant execute on function public.in_crew(uuid) to authenticated;

-- You see crews in your own age group (teens see teen crews, adults adult ones).
drop policy if exists "people see crews in their age group" on public.crews;
create policy "people see crews in their age group" on public.crews
  for select to authenticated
  using (public.feature_ok('community') and teen = public.me_teen());
drop policy if exists "people see members of crews they can see" on public.crew_members;
create policy "people see members of crews they can see" on public.crew_members
  for select to authenticated
  using (exists (select 1 from public.crews c where c.id = crew_id));
-- No insert/update/delete policies: crews change only through the functions below.
-- The join code is left out on purpose: only members get it (my_crew).
revoke all on public.crews, public.crew_members from anon, authenticated;
grant select (id, name, emoji, is_open, teen, leader, created_at) on public.crews to authenticated;
grant select on public.crew_members to authenticated;

-- People a leader removed can't come back to that crew.
create table if not exists public.crew_removed (
  crew_id uuid not null references public.crews (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (crew_id, user_id)
);
alter table public.crew_removed enable row level security;
revoke all on public.crew_removed from anon, authenticated;

-- Crew chat lives in messages. Crew messages are for that crew only.
alter table public.messages add column if not exists crew_id uuid references public.crews (id) on delete cascade;
create index if not exists messages_crew on public.messages (crew_id, created_at desc) where crew_id is not null;
drop policy if exists "crew messages are for the crew" on public.messages;
create policy "crew messages are for the crew" on public.messages
  as restrictive
  for select to authenticated
  using (crew_id is null or public.in_crew(crew_id));
drop policy if exists "crew messages come from the crew" on public.messages;
create policy "crew messages come from the crew" on public.messages
  as restrictive
  for insert to authenticated
  with check (crew_id is null or public.in_crew(crew_id));

-- Crew picks from a set list of emoji (no free text in the badge).
create or replace function public.crew_emojis()
returns text[]
language sql
immutable
as $$
  select array['👻','🔥','💪','⚡','🐺','🦁','🐉','🦅','🦈','🗿','👑','💎','🚀','🎯','🏆','⚔️'];
$$;

create or replace function public.crew_code()
returns text
language plpgsql
volatile
as $$
declare
  letters constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(letters, 1 + floor(random() * length(letters))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.crews where code = c);
  end loop;
  return c;
end;
$$;

-- Checks shared by creating and joining a crew.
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
  if not public.feature_ok('community') then
    raise exception using errcode = 'P0001', message = 'locked:community';
  end if;
  if exists (select 1 from public.community_bans where user_id = me) then
    raise exception using errcode = 'P0001', message = 'You can’t join crews right now.';
  end if;
  if exists (select 1 from public.crew_members where user_id = me) then
    raise exception using errcode = 'P0001', message = 'You’re already in a crew. Leave it first.';
  end if;
end;
$$;
revoke execute on function public.crew_can_join(uuid) from public, anon, authenticated;

create or replace function public.create_crew(p_name text, p_emoji text, p_open boolean)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  n text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  bad text;
  id uuid;
begin
  perform public.crew_can_join(me);
  if char_length(n) < 3 or char_length(n) > 24 then
    raise exception using errcode = 'P0001', message = 'Crew names are 3 to 24 characters.';
  end if;
  bad := public.text_violation(n, false);
  if bad is not null then
    raise exception using errcode = 'P0001', message = bad;
  end if;
  if not (p_emoji = any (public.crew_emojis())) then
    raise exception using errcode = 'P0001', message = 'Pick one of the crew emoji.';
  end if;
  if (select count(*) from public.crews where leader = me and created_at > now() - interval '1 day') >= 3 then
    raise exception using errcode = 'P0001', message = 'You’ve made a few crews today. Try again tomorrow.';
  end if;
  insert into public.crews (name, emoji, code, is_open, teen, leader)
  values (n, p_emoji, public.crew_code(), coalesce(p_open, true), public.is_teen(me), me)
  returning crews.id into id;
  insert into public.crew_members (crew_id, user_id) values (id, me);
  return id;
end;
$$;

-- Join by code (any crew) or by id (open crews only, from the crew list).
create or replace function public.join_crew(p_code text default null, p_crew uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.crews;
begin
  perform public.crew_can_join(me);
  if p_crew is not null then
    select * into c from public.crews where id = p_crew and is_open for update;
  else
    select * into c from public.crews where code = upper(btrim(coalesce(p_code, ''))) for update;
  end if;
  if not found then
    raise exception using errcode = 'P0001', message = case when p_crew is not null then 'That crew is invite-only now. Ask them for the code.' else 'No crew with that code.' end;
  end if;
  if c.teen <> public.is_teen(me) then
    raise exception using errcode = 'P0001', message = case when c.teen then 'That crew is for under-18s.' else 'That crew is for 18 and over.' end;
  end if;
  if (select count(*) from public.crew_members where crew_id = c.id) >= 8 then
    raise exception using errcode = 'P0001', message = 'That crew is full (8 people).';
  end if;
  if exists (select 1 from public.crew_removed x where x.crew_id = c.id and x.user_id = me)
     or exists (select 1 from public.crew_members m where m.crew_id = c.id and public.is_blocked_between(me, m.user_id)) then
    raise exception using errcode = 'P0001', message = 'You can’t join this crew.';
  end if;
  insert into public.crew_members (crew_id, user_id) values (c.id, me);
  return c.id;
end;
$$;

-- Leaving: the oldest member takes over as leader; the last one out closes the crew.
create or replace function public.leave_crew()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  cid uuid;
begin
  delete from public.crew_members where user_id = me returning crew_id into cid;
  if cid is null then
    return;
  end if;
  if not exists (select 1 from public.crew_members where crew_id = cid) then
    delete from public.crews where id = cid;
  else
    update public.crews
      set leader = (select user_id from public.crew_members where crew_id = cid order by joined_at limit 1)
      where id = cid and (leader = me or leader is null);
  end if;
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
    raise exception using errcode = 'P0001', message = 'Only the crew leader can remove people.';
  end if;
  delete from public.crew_members where crew_id = cid and user_id = p_user;
  if found then
    insert into public.crew_removed (crew_id, user_id) values (cid, p_user) on conflict do nothing;
  end if;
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
  n text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  bad text;
begin
  if not exists (select 1 from public.crews where leader = me) then
    raise exception using errcode = 'P0001', message = 'Only the crew leader can change the crew.';
  end if;
  if char_length(n) < 3 or char_length(n) > 24 then
    raise exception using errcode = 'P0001', message = 'Crew names are 3 to 24 characters.';
  end if;
  bad := public.text_violation(n, false);
  if bad is not null then
    raise exception using errcode = 'P0001', message = bad;
  end if;
  if not (p_emoji = any (public.crew_emojis())) then
    raise exception using errcode = 'P0001', message = 'Pick one of the crew emoji.';
  end if;
  update public.crews set name = n, emoji = p_emoji, is_open = coalesce(p_open, is_open) where leader = me;
end;
$$;

-- Weekly crew XP: each member's XP that week, counted from when they joined.
create or replace function public.crew_week_xp(p_crew uuid, p_week date default public.game_week())
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(e.amount), 0)
  from public.crew_members m
  join public.xp_events e on e.user_id = m.user_id
  where m.crew_id = p_crew
    and e.created_at >= greatest(p_week::timestamp at time zone 'utc', m.joined_at)
    and e.created_at < (p_week + 7)::timestamp at time zone 'utc';
$$;
revoke execute on function public.crew_week_xp(uuid, date) from public, anon, authenticated;

-- ─────────────────────────────── Wins feed ─────────────────────────────────
create table if not exists public.wins (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  key text not null default '',
  ref text not null,
  shown boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, ref)
);
alter table public.wins drop constraint if exists wins_kind_check;
alter table public.wins add constraint wins_kind_check
  -- 'lockin' comes from 20261228000000_lock_in.sql. It's here so running this file again still works.
  check (kind in ('rank', 'badge', 'goal', 'challenge', 'crew_goal', 'boss', 'lockin'));
create index if not exists wins_recent on public.wins (created_at desc) where shown;
alter table public.wins enable row level security;
drop policy if exists "people see shared wins" on public.wins;
create policy "people see shared wins" on public.wins
  for select to authenticated
  using (
    shown
    and public.feature_ok('community')
    and not exists (select 1 from public.blocks b where b.blocker = auth.uid() and b.blocked = wins.user_id)
  );
grant select on public.wins to authenticated;

create or replace function public.set_share_wins(p_on boolean)
returns void
language sql
security definer
set search_path = public
as $$
  update public.private_profiles set share_wins = coalesce(p_on, true) where id = auth.uid();
  -- Turning it off also takes down what was already posted.
  update public.wins set shown = false where user_id = auth.uid() and not coalesce(p_on, true);
$$;
revoke execute on function public.set_share_wins(boolean) from public, anon;
grant execute on function public.set_share_wins(boolean) to authenticated;

create table if not exists public.win_reactions (
  win_id bigint not null references public.wins (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('🔥', '💪', '😂', '👻')),
  created_at timestamptz not null default now(),
  primary key (win_id, user_id, emoji)
);
create index if not exists win_reactions_user on public.win_reactions (user_id);
alter table public.win_reactions enable row level security;
drop policy if exists "people see reactions on wins they can see" on public.win_reactions;
create policy "people see reactions on wins they can see" on public.win_reactions
  for select to authenticated
  using (exists (select 1 from public.wins w where w.id = win_id));
drop policy if exists "people react to wins as themselves" on public.win_reactions;
create policy "people react to wins as themselves" on public.win_reactions
  for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.wins w where w.id = win_id));
drop policy if exists "people remove their own win reactions" on public.win_reactions;
create policy "people remove their own win reactions" on public.win_reactions
  for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.win_reactions to authenticated;

-- Records a win (never twice: user, ref). It's hidden if the person turned
-- sharing off, so turning it back on doesn't post a pile of old wins.
create or replace function public.add_win(p_user uuid, p_kind text, p_key text, p_ref text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.wins (user_id, kind, key, ref, shown)
  select p_user, p_kind, coalesce(p_key, ''), p_ref,
         coalesce((select share_wins from public.private_profiles where id = p_user), true)
  on conflict (user_id, ref) do nothing;
$$;
revoke execute on function public.add_win(uuid, text, text, text) from public, anon, authenticated;

-- Rank names by XP. Must match RANKS in src/lib/ranks.ts.
create or replace function public.rank_name(p_xp integer)
returns text
language sql
immutable
as $$
  select case
    when p_xp >= 25000 then 'Phantom'
    when p_xp >= 18000 then 'Grandmaster'
    when p_xp >= 12000 then 'Master'
    when p_xp >= 8000 then 'Diamond'
    when p_xp >= 5000 then 'Emerald'
    when p_xp >= 3000 then 'Platinum'
    when p_xp >= 1500 then 'Gold'
    when p_xp >= 750 then 'Silver'
    when p_xp >= 250 then 'Bronze'
    else 'Iron'
  end;
$$;

-- After XP is added: post rank-ups, new badges and finished goals. Runs after
-- xp_events_sync (triggers fire in name order), so total_xp is already updated.
-- Never lets a wins problem stop the XP itself.
create or replace function public.xp_events_wins()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  after_xp integer;
  r text;
  b text;
begin
  begin
    after_xp := (select total_xp from public.profiles where id = new.user_id);
    r := public.rank_name(after_xp);
    if r <> public.rank_name(after_xp - new.amount) then
      perform public.add_win(new.user_id, 'rank', r, 'rank:' || r);
    end if;
    if new.ref like 'goal:%' then
      perform public.add_win(new.user_id, 'goal', '', new.ref);
    end if;
    foreach b in array public.badges_of(new.user_id) loop
      if b not like 'rank\_%' then
        perform public.add_win(new.user_id, 'badge', b, 'badge:' || b);
      end if;
    end loop;
  exception when others then
    null;
  end;
  return null;
end;
$$;
drop trigger if exists xp_events_wins on public.xp_events;
create trigger xp_events_wins
  after insert on public.xp_events
  for each row execute function public.xp_events_wins();

-- Un-finishing a goal takes its win back.
create or replace function public.xp_events_unwin()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.ref like 'goal:%' then
    delete from public.wins where user_id = old.user_id and ref = old.ref;
  end if;
  return null;
end;
$$;
drop trigger if exists xp_events_unwin on public.xp_events;
create trigger xp_events_unwin
  after delete on public.xp_events
  for each row execute function public.xp_events_unwin();

-- ──────────────────────────── Friend challenges ────────────────────────────
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  challenger uuid not null references public.profiles (id) on delete cascade,
  opponent uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('xp', 'workouts', 'days')),
  status text not null default 'pending' check (status in ('pending', 'active', 'declined', 'cancelled', 'finished')),
  starts_at timestamptz,
  ends_at timestamptz,
  challenger_score integer,
  opponent_score integer,
  winner uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (challenger <> opponent)
);
create index if not exists challenges_challenger on public.challenges (challenger, status);
create index if not exists challenges_opponent on public.challenges (opponent, status);
alter table public.challenges enable row level security;
drop policy if exists "players see their challenges" on public.challenges;
create policy "players see their challenges" on public.challenges
  for select to authenticated using (auth.uid() in (challenger, opponent));
grant select on public.challenges to authenticated;

-- A player's score between two moments. Challenge XP itself never counts.
create or replace function public.challenge_score(p_user uuid, p_kind text, p_from timestamptz, p_to timestamptz)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select case p_kind
    when 'xp' then (select coalesce(sum(amount), 0) from public.xp_events
                    where user_id = p_user and created_at >= p_from and created_at < p_to and ref not like 'challenge:%')
    when 'workouts' then (select count(*) from public.workout_logs
                          where user_id = p_user and created_at >= p_from and created_at < p_to)
    when 'days' then (select least(count(*), 7) from public.active_days(p_user) a
                      where a.day >= (p_from at time zone 'utc')::date and a.day <= ((p_to - interval '1 second') at time zone 'utc')::date)
  end::integer;
$$;
revoke execute on function public.challenge_score(uuid, text, timestamptz, timestamptz) from public, anon, authenticated;

create or replace function public.challenge_friend(p_user uuid, p_kind text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  id uuid;
begin
  if not public.feature_ok('ranks') then
    raise exception using errcode = 'P0001', message = 'locked:ranks';
  end if;
  if p_kind not in ('xp', 'workouts', 'days') then
    raise exception using errcode = 'P0001', message = 'Pick a challenge type.';
  end if;
  if not exists (select 1 from public.friendships
                 where status = 'accepted'
                   and ((requester = me and addressee = p_user) or (requester = p_user and addressee = me))) then
    raise exception using errcode = 'P0001', message = 'You can only challenge friends.';
  end if;
  if public.is_blocked_between(me, p_user) then
    raise exception using errcode = 'P0001', message = 'You can’t challenge this person.';
  end if;
  if exists (select 1 from public.challenges
             where status in ('pending', 'active')
               and ((challenger = me and opponent = p_user) or (challenger = p_user and opponent = me))) then
    raise exception using errcode = 'P0001', message = 'You already have a challenge going with them.';
  end if;
  if (select count(*) from public.challenges where status in ('pending', 'active') and me in (challenger, opponent)) >= 3 then
    raise exception using errcode = 'P0001', message = 'You can have 3 challenges at a time. Finish one first.';
  end if;
  if (select count(*) from public.challenges where status in ('pending', 'active') and p_user in (challenger, opponent)) >= 3 then
    raise exception using errcode = 'P0001', message = 'They already have 3 challenges going.';
  end if;
  insert into public.challenges (challenger, opponent, kind) values (me, p_user, p_kind) returning challenges.id into id;
  return id;
end;
$$;

create or replace function public.challenge_respond(p_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.challenges;
begin
  select * into c from public.challenges where id = p_id and opponent = me and status = 'pending';
  if not found then
    raise exception using errcode = 'P0001', message = 'That challenge isn’t waiting on you.';
  end if;
  if p_accept then
    if not public.feature_ok('ranks') then
      raise exception using errcode = 'P0001', message = 'locked:ranks';
    end if;
    if not exists (select 1 from public.friendships
                   where status = 'accepted'
                     and ((requester = me and addressee = c.challenger) or (requester = c.challenger and addressee = me))) then
      raise exception using errcode = 'P0001', message = 'You can only challenge friends.';
    end if;
    if (select count(*) from public.challenges where status = 'active' and me in (challenger, opponent)) >= 3 then
      raise exception using errcode = 'P0001', message = 'You can have 3 challenges at a time. Finish one first.';
    end if;
    update public.challenges set status = 'active', starts_at = now(), ends_at = now() + interval '7 days' where id = p_id;
  else
    update public.challenges set status = 'declined' where id = p_id;
  end if;
end;
$$;

create or replace function public.challenge_cancel(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.challenges set status = 'cancelled'
  where id = p_id and challenger = auth.uid() and status = 'pending';
  if not found then
    raise exception using errcode = 'P0001', message = 'You can only cancel a challenge they haven’t accepted yet.';
  end if;
end;
$$;

-- Blocking someone ends any challenge between you.
create or replace function public.blocks_end_challenges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.challenges set status = 'cancelled'
  where status in ('pending', 'active')
    and ((challenger = new.blocker and opponent = new.blocked) or (challenger = new.blocked and opponent = new.blocker));
  return null;
end;
$$;
drop trigger if exists blocks_end_challenges on public.blocks;
create trigger blocks_end_challenges
  after insert on public.blocks
  for each row execute function public.blocks_end_challenges();

-- Wraps up challenges whose 7 days are over: scores, winner, XP and the win.
create or replace function public.finish_challenges(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.challenges;
  a integer;
  o integer;
  w uuid;
begin
  for c in select * from public.challenges
           where status = 'active' and ends_at <= now() and p_user in (challenger, opponent)
           for update skip locked loop
    a := public.challenge_score(c.challenger, c.kind, c.starts_at, c.ends_at);
    o := public.challenge_score(c.opponent, c.kind, c.starts_at, c.ends_at);
    w := case when a > o then c.challenger when o > a then c.opponent end;
    update public.challenges
      set status = 'finished', challenger_score = a, opponent_score = o, winner = w
      where id = c.id;
    if w is not null then
      perform public.award_xp(w, 100, 'Won a friend challenge', 'challenge:' || c.id);
      perform public.add_win(w, 'challenge', c.kind, 'challenge:' || c.id);
    elsif a > 0 then
      perform public.award_xp(c.challenger, 40, 'Friend challenge: draw', 'challenge:' || c.id);
      perform public.award_xp(c.opponent, 40, 'Friend challenge: draw', 'challenge:' || c.id);
    end if;
  end loop;
end;
$$;
revoke execute on function public.finish_challenges(uuid) from public, anon, authenticated;

-- Your challenges, newest first, with live scores for the ones going on.
create or replace function public.my_challenges()
returns table (
  id uuid, kind text, status text, mine_sent boolean,
  other_id uuid, other_username text, other_avatar text,
  my_score integer, other_score integer,
  starts_at timestamptz, ends_at timestamptz, won boolean, draw boolean, created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if not public.feature_ok('ranks') then
    raise exception using errcode = 'P0001', message = 'locked:ranks';
  end if;
  perform public.finish_challenges(me);
  return query
  select c.id, c.kind, c.status, c.challenger = me,
         p.id, p.username, p.avatar_url,
         case when c.status = 'finished' then (case when c.challenger = me then c.challenger_score else c.opponent_score end)
              when c.status = 'active' then public.challenge_score(me, c.kind, c.starts_at, least(now(), c.ends_at)) end,
         case when c.status = 'finished' then (case when c.challenger = me then c.opponent_score else c.challenger_score end)
              when c.status = 'active' then public.challenge_score(p.id, c.kind, c.starts_at, least(now(), c.ends_at)) end,
         c.starts_at, c.ends_at,
         coalesce(c.status = 'finished' and c.winner = me, false),
         c.status = 'finished' and c.winner is null,
         c.created_at
  from public.challenges c
  join public.profiles p on p.id = case when c.challenger = me then c.opponent else c.challenger end
  where me in (c.challenger, c.opponent)
    and c.status <> 'cancelled'
    and not public.is_blocked_between(me, p.id)
    and (c.status in ('pending', 'active') or coalesce(c.ends_at, c.created_at) > now() - interval '14 days')
  order by (c.status = 'pending' and c.opponent = me) desc, (c.status = 'active') desc, c.created_at desc
  limit 30;
end;
$$;

-- ─────────────────────────── Community challenge ───────────────────────────
create table if not exists public.community_weeks (
  week date primary key,
  kind text not null check (kind in ('workouts', 'habits', 'days')),
  target integer not null check (target > 0),
  completed_at timestamptz
);
alter table public.community_weeks enable row level security;
drop policy if exists "people see the community challenge" on public.community_weeks;
create policy "people see the community challenge" on public.community_weeks
  for select to authenticated using (public.feature_ok('community'));
grant select on public.community_weeks to authenticated;

-- What counts this week, per person.
create or replace function public.community_counts(p_kind text, p_week date)
returns table (user_id uuid, n bigint)
language sql
stable
security definer
set search_path = public
as $$
  select x.user_id, count(*) from (
    select w.user_id from public.workout_logs w
      where p_kind = 'workouts' and w.day between p_week and p_week + 6
    union all
    select c.user_id from public.habit_completions c
      where p_kind = 'habits' and c.day between p_week and p_week + 6
    union all
    select d.user_id from (
      select user_id, day from public.habit_completions where day between p_week and p_week + 6
      union
      select user_id, day from public.workout_logs where day between p_week and p_week + 6
    ) d where p_kind = 'days'
  ) x group by x.user_id;
$$;
revoke execute on function public.community_counts(text, date) from public, anon, authenticated;

-- Marks a week's goal as reached and pays everyone who helped (+50 XP, once).
create or replace function public.settle_community(p_week date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cw public.community_weeks;
  u record;
begin
  select * into cw from public.community_weeks where week = p_week;
  if not found then
    return;
  end if;
  if cw.completed_at is null then
    if (select coalesce(sum(n), 0) from public.community_counts(cw.kind, p_week)) < cw.target then
      return;
    end if;
    update public.community_weeks set completed_at = now() where week = p_week;
  end if;
  for u in select cc.user_id from public.community_counts(cw.kind, p_week) cc
           where not exists (select 1 from public.xp_events x where x.user_id = cc.user_id and x.ref = 'community:' || p_week) loop
    perform public.award_xp(u.user_id, 50, 'Community challenge', 'community:' || p_week);
  end loop;
end;
$$;
revoke execute on function public.settle_community(date) from public, anon, authenticated;

-- This week's challenge. The first call of the week picks it: the type
-- rotates, and the target scales with how many people were active lately.
create or replace function public.community_challenge()
returns table (week date, kind text, target integer, progress bigint, helpers bigint, mine bigint, completed boolean, ends_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  wk date := public.game_week();
  cw public.community_weeks;
  people integer;
  k text;
  total bigint;
begin
  if not public.feature_ok('community') then
    raise exception using errcode = 'P0001', message = 'locked:community';
  end if;
  select * into cw from public.community_weeks where community_weeks.week = wk;
  if not found then
    k := (array['workouts', 'habits', 'days'])[1 + (extract(week from wk)::integer % 3)];
    people := greatest(3, (select count(distinct x.user_id) from public.xp_events x where x.created_at > now() - interval '14 days'));
    insert into public.community_weeks (week, kind, target)
    values (wk, k, people * case k when 'workouts' then 3 when 'habits' then 20 else 4 end)
    on conflict do nothing;
    select * into cw from public.community_weeks where community_weeks.week = wk;
  end if;

  select coalesce(sum(n), 0) into total from public.community_counts(cw.kind, wk);
  -- Last week too, in case the goal was reached after everyone's last visit.
  perform public.settle_community(wk - 7);
  perform public.settle_community(wk);
  select * into cw from public.community_weeks where community_weeks.week = wk;

  return query
  select wk, cw.kind, cw.target, total,
         (select count(*) from public.community_counts(cw.kind, wk)),
         coalesce((select cc.n from public.community_counts(cw.kind, wk) cc where cc.user_id = me), 0),
         cw.completed_at is not null,
         ((wk + 7)::timestamp at time zone 'utc');
end;
$$;

-- ───────────────────────────── Crew functions ──────────────────────────────
-- Pays a crew's weekly goal if that week reached it: 300 XP per member, 3 or
-- more members, +50 XP each (once a week per person), and the win is posted.
create or replace function public.settle_crew(p_crew uuid, p_week date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer := (select count(*) from public.crew_members
                where crew_id = p_crew and joined_at < (p_week + 7)::timestamp at time zone 'utc');
  m record;
begin
  if n < 3 or public.crew_week_xp(p_crew, p_week) < 300 * n then
    return;
  end if;
  for m in select user_id from public.crew_members
           where crew_id = p_crew and joined_at < (p_week + 7)::timestamp at time zone 'utc' loop
    perform public.award_xp(m.user_id, 50, 'Crew weekly goal', 'crewgoal:' || p_week);
  end loop;
  perform public.add_win(c.leader, 'crew_goal', c.name, 'crewgoal:' || c.id || ':' || p_week)
    from public.crews c where c.id = p_crew and c.leader is not null;
end;
$$;
revoke execute on function public.settle_crew(uuid, date) from public, anon, authenticated;

-- Your crew: details, members with this week's XP, the weekly goal.
create or replace function public.my_crew()
returns table (
  id uuid, name text, emoji text, code text, is_open boolean, teen boolean, is_leader boolean,
  week_xp bigint, goal integer, goal_hit boolean, place bigint,
  members jsonb
)
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.crews;
  xp bigint;
  n integer;
begin
  if not public.feature_ok('community') then
    raise exception using errcode = 'P0001', message = 'locked:community';
  end if;
  select cr.* into c from public.crews cr join public.crew_members cm on cm.crew_id = cr.id where cm.user_id = me;
  if not found then
    return;
  end if;
  -- Anyone who turned 18 leaves an under-18 crew.
  delete from public.crew_members cm where cm.crew_id = c.id and public.is_teen(cm.user_id) <> c.teen;
  if not exists (select 1 from public.crew_members cm where cm.crew_id = c.id) then
    delete from public.crews where crews.id = c.id;
    return;
  end if;
  if c.leader is null or not exists (select 1 from public.crew_members cm where cm.crew_id = c.id and cm.user_id = c.leader) then
    update public.crews set leader = (select user_id from public.crew_members where crew_id = c.id order by joined_at limit 1)
      where crews.id = c.id returning * into c;
  end if;
  if not exists (select 1 from public.crew_members cm where cm.crew_id = c.id and cm.user_id = me) then
    return;
  end if;
  -- Last week too, in case the goal was reached after everyone's last visit.
  perform public.settle_crew(c.id, public.game_week() - 7);
  perform public.settle_crew(c.id, public.game_week());
  n := (select count(*) from public.crew_members where crew_id = c.id);
  xp := public.crew_week_xp(c.id);

  return query
  select c.id, c.name, c.emoji, c.code, c.is_open, c.teen, c.leader = me,
         xp, 300 * n, n >= 3 and xp >= 300 * n,
         (select count(*) + 1 from public.crews o
           where o.teen = c.teen and o.id <> c.id and public.crew_week_xp(o.id) > xp),
         (select jsonb_agg(jsonb_build_object(
                   'id', p.id, 'username', p.username, 'avatar_url', p.avatar_url, 'total_xp', p.total_xp,
                   'leader', p.id = c.leader,
                   'week_xp', (select coalesce(sum(e.amount), 0) from public.xp_events e
                               where e.user_id = p.id and e.created_at >= greatest(public.period_start('week'), cm.joined_at)))
                 order by p.username)
          from public.crew_members cm join public.profiles p on p.id = cm.user_id
          where cm.crew_id = c.id);
end;
$$;

-- Crews in your age group, most XP this week first (top 50).
create or replace function public.crew_board()
returns table (id uuid, name text, emoji text, is_open boolean, members bigint, week_xp bigint, place bigint, mine boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  t boolean := public.is_teen(me);
begin
  if not public.feature_ok('community') then
    raise exception using errcode = 'P0001', message = 'locked:community';
  end if;
  return query
  with c as (
    select cr.id, cr.name, cr.emoji, cr.is_open,
           (select count(*) from public.crew_members m where m.crew_id = cr.id) as members,
           public.crew_week_xp(cr.id) as week_xp,
           exists (select 1 from public.crew_members m where m.crew_id = cr.id and m.user_id = me) as mine
    from public.crews cr
    where cr.teen = t
  )
  select c.id, c.name, c.emoji, c.is_open, c.members, c.week_xp,
         rank() over (order by c.week_xp desc), c.mine
  from c where c.members > 0
  order by c.week_xp desc, c.name
  limit 50;
end;
$$;

-- ─────────────────────────── The Phantom's path ────────────────────────────
create table if not exists public.adventures (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  beaten integer not null default 0,
  -- Steps on the current path count from here.
  stage_from timestamptz not null default now(),
  -- The start of the day you reached the boss. It wakes up the day after.
  boss_since timestamptz
);
alter table public.adventures enable row level security;
revoke all on public.adventures from anon, authenticated;
-- No policies: it's only read and changed by my_adventure().

-- XP between two moments, for the boss fight (boss rewards don't count).
create or replace function public.fight_xp(p_user uuid, p_from timestamptz, p_to timestamptz)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(amount), 0)::integer from public.xp_events
  where user_id = p_user and created_at >= p_from and created_at < p_to and ref not like 'boss:%';
$$;
revoke execute on function public.fight_xp(uuid, timestamptz, timestamptz) from public, anon, authenticated;

-- Where you are on the path. Also notices when you reach the boss and when
-- you beat it. p_since is midnight today on the person's phone.
-- state: 'walking', 'tomorrow' (reached the boss, it wakes up tomorrow), 'fight'.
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
       + (select count(*) from public.workout_logs w where w.user_id = me and w.created_at >= a.stage_from);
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

-- ─────────────────────────────── Badges ────────────────────────────────────
-- Same as before (social migration), plus crew, challenge, community and boss badges.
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
  if xp >= 1500 then b := array_append(b, 'rank_gold'); end if;
  if xp >= 8000 then b := array_append(b, 'rank_diamond'); end if;
  if xp >= 25000 then b := array_append(b, 'rank_phantom'); end if;
  return b;
end;
$$;
revoke execute on function public.badges_of(uuid) from public, anon;
grant execute on function public.badges_of(uuid) to authenticated;

-- Badges and ranks people already have aren't news: record them without
-- posting, so the feed starts with new wins only.
insert into public.wins (user_id, kind, key, ref, shown)
select p.id, 'badge', b, 'badge:' || b, false
from public.profiles p, unnest(public.badges_of(p.id)) b
where b not like 'rank\_%'
on conflict (user_id, ref) do nothing;
insert into public.wins (user_id, kind, key, ref, shown)
select p.id, 'rank', public.rank_name(p.total_xp), 'rank:' || public.rank_name(p.total_xp), false
from public.profiles p
on conflict (user_id, ref) do nothing;

-- ─────────────────────────────── Grants ────────────────────────────────────
revoke execute on function public.create_crew(text, text, boolean) from public, anon;
revoke execute on function public.join_crew(text, uuid) from public, anon;
revoke execute on function public.leave_crew() from public, anon;
revoke execute on function public.kick_from_crew(uuid) from public, anon;
revoke execute on function public.update_crew(text, text, boolean) from public, anon;
revoke execute on function public.my_crew() from public, anon;
revoke execute on function public.crew_board() from public, anon;
revoke execute on function public.challenge_friend(uuid, text) from public, anon;
revoke execute on function public.challenge_respond(uuid, boolean) from public, anon;
revoke execute on function public.challenge_cancel(uuid) from public, anon;
revoke execute on function public.my_challenges() from public, anon;
revoke execute on function public.community_challenge() from public, anon;
grant execute on function public.create_crew(text, text, boolean) to authenticated;
grant execute on function public.join_crew(text, uuid) to authenticated;
grant execute on function public.leave_crew() to authenticated;
grant execute on function public.kick_from_crew(uuid) to authenticated;
grant execute on function public.update_crew(text, text, boolean) to authenticated;
grant execute on function public.my_crew() to authenticated;
grant execute on function public.crew_board() to authenticated;
grant execute on function public.challenge_friend(uuid, text) to authenticated;
grant execute on function public.challenge_respond(uuid, boolean) to authenticated;
grant execute on function public.challenge_cancel(uuid) to authenticated;
grant execute on function public.my_challenges() to authenticated;
grant execute on function public.community_challenge() to authenticated;

-- Live crew chat already works: messages is in the realtime publication.
