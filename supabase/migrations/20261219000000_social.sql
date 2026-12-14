-- Friends, streaks (with one freeze a week), badges and private progress photos.

-- ───────────────────────────────── Streaks ─────────────────────────────────
-- A day counts if you completed a habit, logged a workout or finished a quest.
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
  select (q.completed_at at time zone 'utc')::date from public.quests q where q.user_id = p_user and q.completed_at is not null;
$$;

-- Days in a row you were active. Today is "in progress", so a streak that
-- reached yesterday still counts. Once per week (Monday–Sunday), a single
-- missed day is covered automatically by a streak freeze, as long as you were
-- active the day before it. Must match streakOf() in src/lib/dates.ts.
-- Without p_today, "today" is the latest of UTC yesterday and your most recent
-- active day, which works for every time zone.
create or replace function public.streak_of(p_user uuid, p_today date default null)
returns table (days integer, freeze_ready boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d date[];
  t date;
  cur date;
  n integer := 0;
  used date[] := '{}';
  utc_today date := (now() at time zone 'utc')::date;
begin
  select coalesce(array_agg(a.day), '{}') into d from public.active_days(p_user) a where a.day <= coalesce(p_today, utc_today + 1);
  t := coalesce(p_today, greatest(utc_today - 1, (select max(x) from unnest(d) x)));
  cur := t;
  if not (cur = any (d)) then
    cur := cur - 1;
  end if;
  loop
    if cur = any (d) then
      n := n + 1;
      cur := cur - 1;
    elsif not (date_trunc('week', cur)::date = any (used)) and (cur - 1) = any (d) then
      used := used || date_trunc('week', cur)::date;
      cur := cur - 1;
    else
      exit;
    end if;
  end loop;
  days := n;
  freeze_ready := not (date_trunc('week', t)::date = any (used));
  return next;
end;
$$;

-- Longest run of active days ever (no freezes), for badges.
create or replace function public.best_streak_of(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  with d as (select distinct day from public.active_days(p_user)),
       g as (select day - (row_number() over (order by day))::integer as grp from d)
  select coalesce(max(n), 0)::integer from (select count(*) as n from g group by grp) runs;
$$;

revoke execute on function public.active_days(uuid) from public, anon, authenticated;
revoke execute on function public.streak_of(uuid, date) from public, anon, authenticated;
revoke execute on function public.best_streak_of(uuid) from public, anon, authenticated;

-- ───────────────────────────────── Friends ─────────────────────────────────
create table if not exists public.friendships (
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- One friendship per pair, whoever asked first.
create unique index if not exists friendships_pair
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee on public.friendships (addressee);
alter table public.friendships enable row level security;
drop policy if exists "people see their own friendships" on public.friendships;
create policy "people see their own friendships" on public.friendships
  for select to authenticated using (auth.uid() in (requester, addressee));
grant select on public.friendships to authenticated;
-- No insert/update/delete: only the functions below change friendships.

-- Send a friend request by username. If they already asked you, you become friends.
-- Returns: 'sent' | 'accepted' | 'already' | 'pending' | 'not-found' | 'self' | 'limit'
create or replace function public.friend_request(p_username text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  them uuid;
  f public.friendships;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  select id into them from public.profiles where username = lower(trim(leading '@' from trim(p_username)));
  if them is null then
    return 'not-found';
  end if;
  if them = me then
    return 'self';
  end if;
  select * into f from public.friendships
    where (requester = me and addressee = them) or (requester = them and addressee = me)
    for update;
  if found then
    if f.status = 'accepted' then
      return 'already';
    elsif f.requester = them then
      update public.friendships set status = 'accepted', accepted_at = now() where requester = them and addressee = me;
      return 'accepted';
    else
      return 'pending';
    end if;
  end if;
  -- Spam limits: 200 friends + requests in total, 30 new requests a day.
  if (select count(*) from public.friendships where me in (requester, addressee)) >= 200
     or (select count(*) from public.friendships where requester = me and created_at > now() - interval '1 day') >= 30 then
    return 'limit';
  end if;
  insert into public.friendships (requester, addressee) values (me, them);
  return 'sent';
end;
$$;

-- Accept or decline a request someone sent you.
create or replace function public.friend_respond(p_user uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if p_accept then
    update public.friendships set status = 'accepted', accepted_at = now()
      where requester = p_user and addressee = me and status = 'pending';
  else
    delete from public.friendships where requester = p_user and addressee = me and status = 'pending';
  end if;
end;
$$;

-- Unfriend someone, or cancel a request you sent.
create or replace function public.friend_remove(p_user uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.friendships
  where (requester = auth.uid() and addressee = p_user) or (requester = p_user and addressee = auth.uid());
$$;

-- You, your friends and your requests, with this week's XP and streaks.
-- Streaks and weekly XP are only shown for accepted friends (and you).
create or replace function public.friends_overview()
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  total_xp integer,
  week_xp bigint,
  streak integer,
  freeze_ready boolean,
  status text
)
language sql
stable
security definer
set search_path = public
as $$
  with people as (
    select auth.uid() as id, 'me'::text as status
    union all
    select case when f.requester = auth.uid() then f.addressee else f.requester end,
           case when f.status = 'accepted' then 'friend'
                when f.requester = auth.uid() then 'outgoing'
                else 'incoming' end
    from public.friendships f
    where auth.uid() in (f.requester, f.addressee)
  )
  select p.id, p.username, p.display_name, p.avatar_url, p.total_xp,
         case when x.status in ('me', 'friend') then
           coalesce((select sum(e.amount) from public.xp_events e
                     where e.user_id = p.id and e.created_at >= public.period_start('week')), 0)
         end,
         case when x.status in ('me', 'friend') then s.days end,
         case when x.status in ('me', 'friend') then s.freeze_ready end,
         x.status
  from people x
  join public.profiles p on p.id = x.id
  left join lateral public.streak_of(p.id) s on x.status in ('me', 'friend')
  where auth.uid() is not null;
$$;

-- Friendship with one person: 'none' | 'friend' | 'outgoing' | 'incoming' | 'me'.
create or replace function public.friend_status(p_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_user = auth.uid() then 'me'
    else coalesce((
      select case when f.status = 'accepted' then 'friend'
                  when f.requester = auth.uid() then 'outgoing'
                  else 'incoming' end
      from public.friendships f
      where (f.requester = auth.uid() and f.addressee = p_user) or (f.requester = p_user and f.addressee = auth.uid())
    ), 'none')
  end;
$$;

revoke execute on function public.friend_request(text) from public, anon;
revoke execute on function public.friend_respond(uuid, boolean) from public, anon;
revoke execute on function public.friend_remove(uuid) from public, anon;
revoke execute on function public.friends_overview() from public, anon;
revoke execute on function public.friend_status(uuid) from public, anon;
grant execute on function public.friend_request(text) to authenticated;
grant execute on function public.friend_respond(uuid, boolean) to authenticated;
grant execute on function public.friend_remove(uuid) to authenticated;
grant execute on function public.friends_overview() to authenticated;
grant execute on function public.friend_status(uuid) to authenticated;

-- ───────────────────────────── Progress photos ─────────────────────────────
-- Private before/after photos. Only the owner can ever see them.
create table if not exists public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null,
  kind text not null default 'face' check (kind in ('face', 'physique', 'other')),
  path text not null unique,
  created_at timestamptz not null default now(),
  check (split_part(path, '/', 1) = user_id::text and split_part(path, '/', 2) = 'progress')
);
create index if not exists progress_photos_user on public.progress_photos (user_id, day);
alter table public.progress_photos enable row level security;
drop policy if exists "owners read their progress photos" on public.progress_photos;
drop policy if exists "owners add progress photos" on public.progress_photos;
drop policy if exists "owners delete their progress photos" on public.progress_photos;
create policy "owners read their progress photos" on public.progress_photos
  for select to authenticated using (user_id = auth.uid());
-- At most 3 a day, dated today (± a day for time zones). Body (physique)
-- photos are for 18+ only.
create policy "owners add progress photos" on public.progress_photos
  for insert to authenticated with check (
    user_id = auth.uid()
    and day between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1
    and (select count(*) from public.progress_photos p where p.user_id = auth.uid() and p.day = progress_photos.day) < 3
    and (
      kind <> 'physique'
      or exists (
        select 1 from public.private_profiles pp
        where pp.id = auth.uid() and pp.birthdate <= ((now() at time zone 'utc')::date - interval '18 years')::date
      )
    )
  );
create policy "owners delete their progress photos" on public.progress_photos
  for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.progress_photos to authenticated;

-- ───────────────────────────────── Badges ──────────────────────────────────
-- Badges are worked out from what you've done, so they can't be faked.
-- Anyone signed in can see anyone's badges (like XP and rank).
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
  if xp >= 1500 then b := array_append(b, 'rank_gold'); end if;
  if xp >= 8000 then b := array_append(b, 'rank_diamond'); end if;
  if xp >= 25000 then b := array_append(b, 'rank_phantom'); end if;
  return b;
end;
$$;
revoke execute on function public.badges_of(uuid) from public, anon;
grant execute on function public.badges_of(uuid) to authenticated;
