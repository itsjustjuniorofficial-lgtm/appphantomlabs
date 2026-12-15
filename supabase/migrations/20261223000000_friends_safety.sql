-- Friends you can see and nudge, emoji reactions, blocking, and a moderator queue.
-- Run after 20261222000000_connector.sql. Safe to run more than once.
-- Works whether or not 20261220000000_plans.sql has been run: before it,
-- everything is unlocked ("Early access"), like the rest of the app.
--
--  1. friends_today(): each friend's habits and workout today, their streak,
--     your streak together, and whether you nudged them today.
--  2. Nudges: one a day per friend ("don't lose your streak").
--  3. Reactions on Community messages (🔥 💪 😂 👻).
--  4. Blocking: you stop seeing someone's messages and they can't friend you.
--  5. Moderators (added by hand in the Table Editor) review reported
--     messages: remove, keep, or ban the author from posting.

-- ───────────────────────────── Plan check ──────────────────────────────────
-- has_feature() comes with the plans file. Until that's run, everything is on.
create or replace function public.feature_ok(p_feature text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  ok boolean;
begin
  if to_regprocedure('public.has_feature(text)') is null then
    return true;
  end if;
  execute 'select public.has_feature($1)' into ok using p_feature;
  return coalesce(ok, false);
end;
$$;
revoke execute on function public.feature_ok(text) from public, anon;
grant execute on function public.feature_ok(text) to authenticated;

-- ─────────────────────────────── Blocking ──────────────────────────────────
create table if not exists public.blocks (
  blocker uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.blocks enable row level security;
drop policy if exists "people see who they blocked" on public.blocks;
create policy "people see who they blocked" on public.blocks
  for select to authenticated using (blocker = auth.uid());
grant select on public.blocks to authenticated;
-- No insert/delete: block_user() and unblock_user() below.

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;
revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;

-- Block someone: hides their messages from you and ends any friendship.
create or replace function public.block_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if p_user is null or p_user = me then
    return;
  end if;
  if (select count(*) from public.blocks where blocker = me) >= 500 then
    raise exception using errcode = 'P0001', message = 'You’ve blocked a lot of people already.';
  end if;
  insert into public.blocks (blocker, blocked) values (me, p_user) on conflict do nothing;
  delete from public.friendships
    where (requester = me and addressee = p_user) or (requester = p_user and addressee = me);
end;
$$;

create or replace function public.unblock_user(p_user uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.blocks where blocker = auth.uid() and blocked = p_user;
$$;

-- People you blocked, for the "Blocked" list.
create or replace function public.my_blocks()
returns table (user_id uuid, username text, avatar_url text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, p.avatar_url, b.created_at
  from public.blocks b join public.profiles p on p.id = b.blocked
  where b.blocker = auth.uid()
  order by b.created_at desc;
$$;

revoke execute on function public.block_user(uuid) from public, anon;
revoke execute on function public.unblock_user(uuid) from public, anon;
revoke execute on function public.my_blocks() from public, anon;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.my_blocks() to authenticated;

-- Hide blocked people's messages. A RESTRICTIVE policy is added on top of the
-- normal read policy, so it keeps working if that policy is ever replaced.
drop policy if exists "hide people you blocked" on public.messages;
create policy "hide people you blocked" on public.messages
  as restrictive
  for select to authenticated
  using (not exists (select 1 from public.blocks b where b.blocker = auth.uid() and b.blocked = messages.user_id));

-- Blocked people can't send each other friend requests.
create or replace function public.friendships_not_blocked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_blocked_between(new.requester, new.addressee) then
    raise exception using errcode = 'P0001', message = 'You can’t add this person.';
  end if;
  return new;
end;
$$;
drop trigger if exists friendships_not_blocked on public.friendships;
create trigger friendships_not_blocked
  before insert on public.friendships
  for each row execute function public.friendships_not_blocked();

-- ─────────────────────────────── Reactions ─────────────────────────────────
create table if not exists public.message_reactions (
  message_id bigint not null references public.messages (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('🔥', '💪', '😂', '👻')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create index if not exists message_reactions_user on public.message_reactions (user_id);
alter table public.message_reactions enable row level security;
-- You see reactions on messages you can see (the messages rules apply inside).
drop policy if exists "people see reactions on visible messages" on public.message_reactions;
create policy "people see reactions on visible messages" on public.message_reactions
  for select to authenticated
  using (public.feature_ok('community') and exists (select 1 from public.messages m where m.id = message_id));
drop policy if exists "people react as themselves" on public.message_reactions;
create policy "people react as themselves" on public.message_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.feature_ok('community')
    and exists (select 1 from public.messages m where m.id = message_id)
  );
drop policy if exists "people remove their own reactions" on public.message_reactions;
create policy "people remove their own reactions" on public.message_reactions
  for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.message_reactions to authenticated;

-- ─────────────────────────────── Nudges ────────────────────────────────────
create table if not exists public.nudges (
  id bigint generated always as identity primary key,
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (from_user, to_user, day)
);
create index if not exists nudges_to on public.nudges (to_user, seen_at);
alter table public.nudges enable row level security;
drop policy if exists "people see nudges they sent or got" on public.nudges;
create policy "people see nudges they sent or got" on public.nudges
  for select to authenticated using (auth.uid() in (from_user, to_user));
grant select on public.nudges to authenticated;
-- Sending: nudge_friend(). Clearing: nudges_seen().

-- Nudge a friend (once a day each). Returns 'sent' | 'already' | 'not-friend'.
create or replace function public.nudge_friend(p_user uuid, p_day date)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if not public.feature_ok('ranks') then
    raise exception using errcode = 'P0001', message = 'locked:ranks';
  end if;
  if abs(p_day - (now() at time zone 'utc')::date) > 1 then
    raise exception using errcode = 'P0001', message = 'Nudges are for today only.';
  end if;
  if not exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = me and f.addressee = p_user) or (f.requester = p_user and f.addressee = me))
  ) or public.is_blocked_between(me, p_user) then
    return 'not-friend';
  end if;
  insert into public.nudges (from_user, to_user, day) values (me, p_user, p_day) on conflict do nothing;
  return case when found then 'sent' else 'already' end;
end;
$$;

-- Your unseen nudges (from friends you haven't blocked).
create or replace function public.my_nudges()
returns table (id bigint, from_user uuid, username text, avatar_url text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select n.id, n.from_user, p.username, p.avatar_url, n.created_at
  from public.nudges n join public.profiles p on p.id = n.from_user
  where n.to_user = auth.uid() and n.seen_at is null and n.created_at > now() - interval '2 days'
    and not public.is_blocked_between(n.from_user, n.to_user)
  order by n.created_at desc
  limit 20;
$$;

create or replace function public.nudges_seen()
returns void
language sql
security definer
set search_path = public
as $$
  update public.nudges set seen_at = now() where to_user = auth.uid() and seen_at is null;
$$;

revoke execute on function public.nudge_friend(uuid, date) from public, anon;
revoke execute on function public.my_nudges() from public, anon;
revoke execute on function public.nudges_seen() from public, anon;
grant execute on function public.nudge_friend(uuid, date) to authenticated;
grant execute on function public.my_nudges() to authenticated;
grant execute on function public.nudges_seen() to authenticated;

-- ──────────────────────────── Friends today ────────────────────────────────
-- Days in a row you AND a friend were both active, ending today (or
-- yesterday, if today isn't done yet). No freezes for these.
create or replace function public.streak_together(a uuid, b uuid, p_today date)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  with both_days as (
    select day from public.active_days(a)
    intersect
    select day from public.active_days(b)
  ),
  start as (
    select case when exists (select 1 from both_days where day = p_today) then p_today else p_today - 1 end as d
  ),
  ordered as (
    select (select d from start) - day as gap, row_number() over (order by day desc) - 1 as rn
    from both_days
    where day <= (select d from start)
  )
  select count(*)::integer from ordered where gap = rn;
$$;
revoke execute on function public.streak_together(uuid, uuid, date) from public, anon, authenticated;

-- Each friend today. p_day is your local date.
create or replace function public.friends_today(p_day date)
returns table (
  user_id uuid,
  username text,
  display_name text,
  avatar_url text,
  habits_done integer,
  worked_out boolean,
  streak integer,
  together integer,
  nudged boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with mine as (
    select case when f.requester = auth.uid() then f.addressee else f.requester end as id
    from public.friendships f
    where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee)
  )
  select p.id, p.username, p.display_name, p.avatar_url,
         (select count(*)::integer from public.habit_completions c where c.user_id = p.id and c.day = p_day),
         exists (select 1 from public.workout_logs w where w.user_id = p.id and w.day = p_day),
         coalesce((select s.days from public.streak_of(p.id) s), 0),
         public.streak_together(auth.uid(), p.id, p_day),
         exists (select 1 from public.nudges n where n.from_user = auth.uid() and n.to_user = p.id and n.day = p_day)
  from mine join public.profiles p on p.id = mine.id
  where auth.uid() is not null and public.feature_ok('ranks')
    and not public.is_blocked_between(auth.uid(), p.id)
    and abs(p_day - (now() at time zone 'utc')::date) <= 1;
$$;
revoke execute on function public.friends_today(date) from public, anon;
grant execute on function public.friends_today(date) to authenticated;

-- ─────────────────────────────── Moderators ────────────────────────────────
-- Add yourself in the SQL Editor (README): only moderators see the review screen.
create table if not exists public.moderators (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.moderators enable row level security;
-- No policies: nobody reads or changes this table from the app.

create table if not exists public.community_bans (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  banned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.community_bans enable row level security;

create table if not exists public.moderation_log (
  id bigint generated always as identity primary key,
  message_id bigint,
  target_user uuid,
  action text not null check (action in ('removed', 'kept', 'banned', 'unbanned')),
  moderator uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.moderation_log enable row level security;

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.moderators where user_id = auth.uid());
$$;

create or replace function public.require_moderator()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_moderator() then
    raise exception using errcode = 'P0001', message = 'Only moderators can do that.';
  end if;
end;
$$;

-- Banned people can't post in Community.
create or replace function public.messages_not_banned()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.community_bans where user_id = new.user_id) then
    raise exception using errcode = 'P0001', message = 'You can’t post in Community right now.';
  end if;
  return new;
end;
$$;
drop trigger if exists messages_not_banned on public.messages;
create trigger messages_not_banned
  before insert on public.messages
  for each row execute function public.messages_not_banned();

-- Reported messages waiting for a decision: reported after the last review.
create or replace function public.mod_queue()
returns table (
  message_id bigint,
  body text,
  author_id uuid,
  author text,
  posted_at timestamptz,
  hidden boolean,
  reports integer,
  reasons text[],
  last_report timestamptz,
  author_banned boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_moderator();
  return query
  select m.id, m.body, m.user_id, p.username, m.created_at, m.hidden_at is not null,
         count(r.*)::integer, array_agg(distinct r.reason), max(r.created_at),
         exists (select 1 from public.community_bans b where b.user_id = m.user_id)
  from public.message_reports r
  join public.messages m on m.id = r.message_id
  join public.profiles p on p.id = m.user_id
  group by m.id, p.username
  having max(r.created_at) > coalesce((select max(l.created_at) from public.moderation_log l
                                        where l.message_id = m.id and l.action in ('removed', 'kept')), '-infinity')
  order by max(r.created_at) desc
  limit 100;
end;
$$;

-- p_action: 'remove' (hide it for everyone), 'keep' (show it again), 'ban' (the author can't post; hides it).
create or replace function public.mod_act(p_message bigint, p_action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  author uuid;
begin
  perform public.require_moderator();
  select user_id into author from public.messages where id = p_message;
  if author is null then
    raise exception using errcode = 'P0001', message = 'That message is gone.';
  end if;
  if p_action = 'remove' then
    update public.messages set hidden_at = coalesce(hidden_at, now()) where id = p_message;
    insert into public.moderation_log (message_id, target_user, action, moderator) values (p_message, author, 'removed', auth.uid());
  elsif p_action = 'keep' then
    update public.messages set hidden_at = null where id = p_message;
    insert into public.moderation_log (message_id, target_user, action, moderator) values (p_message, author, 'kept', auth.uid());
  elsif p_action = 'ban' then
    insert into public.community_bans (user_id, banned_by) values (author, auth.uid()) on conflict do nothing;
    update public.messages set hidden_at = coalesce(hidden_at, now()) where id = p_message;
    insert into public.moderation_log (message_id, target_user, action, moderator) values (p_message, author, 'removed', auth.uid());
    insert into public.moderation_log (message_id, target_user, action, moderator) values (p_message, author, 'banned', auth.uid());
  else
    raise exception using errcode = 'P0001', message = 'Unknown action.';
  end if;
end;
$$;

-- People banned from posting, and lifting a ban.
create or replace function public.mod_bans()
returns table (user_id uuid, username text, banned_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.require_moderator();
  return query
  select b.user_id, p.username, b.created_at
  from public.community_bans b join public.profiles p on p.id = b.user_id
  order by b.created_at desc;
end;
$$;

create or replace function public.mod_unban(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.require_moderator();
  delete from public.community_bans where user_id = p_user;
  if found then
    insert into public.moderation_log (target_user, action, moderator) values (p_user, 'unbanned', auth.uid());
  end if;
end;
$$;

revoke execute on function public.is_moderator() from public, anon;
revoke execute on function public.mod_bans() from public, anon;
revoke execute on function public.mod_unban(uuid) from public, anon;
grant execute on function public.mod_bans() to authenticated;
grant execute on function public.mod_unban(uuid) to authenticated;
revoke execute on function public.require_moderator() from public, anon, authenticated;
revoke execute on function public.mod_queue() from public, anon;
revoke execute on function public.mod_act(bigint, text) from public, anon;
grant execute on function public.is_moderator() to authenticated;
grant execute on function public.mod_queue() to authenticated;
grant execute on function public.mod_act(bigint, text) to authenticated;
