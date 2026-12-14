-- Phantom Labs: weekly quests from the Phantom Coach.
--
-- One quest a week (weeks start Monday, UTC like the leaderboards). The server
-- picks it so nobody can choose the easiest one. Starting it gives you 24
-- hours to do it; finishing needs a photo and pays 105 XP (3 × a hard habit).
-- One swap per week for a quest you can't do. Safe to run more than once.

create table if not exists public.quests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_key date not null,
  quest_key text not null,
  title text not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  swapped boolean not null default false,
  completed_at timestamptz,
  proof_path text,
  unique (user_id, week_key)
);
alter table public.quests enable row level security;
drop policy if exists "owners read their quests" on public.quests;
create policy "owners read their quests" on public.quests for select to authenticated using (user_id = auth.uid());
grant select on public.quests to authenticated;

-- The quest list. The app shows tips for each key; the title is stored so old
-- quests still read right if this list changes.
create or replace function public.quest_catalog()
returns table (quest_key text, title text)
language sql
immutable
as $$
  values
    ('mile', 'Run a mile without stopping'),
    ('hike', 'Go on a hike (45+ minutes)'),
    ('swim', 'Go for a swim (20+ minutes)'),
    ('bike', 'Bike ride (30+ minutes)'),
    ('walk3', 'Walk 3 miles'),
    ('steps', 'Hit 12,000 steps today'),
    ('hills', '10 hill or stair sprints'),
    ('pickup', 'Play a pickup game (45+ minutes)'),
    ('sunrise', 'Sunrise workout: train outside before 8am'),
    ('pushups', '100 push-ups in one day')
$$;

create or replace function public.quest_week() returns date
language sql
stable
as $$ select date_trunc('week', now() at time zone 'utc')::date $$;

/** This week's quest, starting it if there isn't one yet. */
create or replace function public.start_quest()
returns public.quests
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  q public.quests;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  select * into q from public.quests where user_id = me and week_key = public.quest_week();
  if found then
    return q;
  end if;
  insert into public.quests (user_id, week_key, quest_key, title, expires_at)
  select me, public.quest_week(), c.quest_key, c.title, now() + interval '24 hours'
  from public.quest_catalog() c
  order by random()
  limit 1
  on conflict (user_id, week_key) do nothing
  returning * into q;
  if q.id is null then
    select * into q from public.quests where user_id = me and week_key = public.quest_week();
  end if;
  return q;
end;
$$;

/** Swap this week's quest for a different one, once. The 24-hour clock keeps running. */
create or replace function public.swap_quest()
returns public.quests
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  q public.quests;
  pick record;
begin
  select * into q from public.quests where user_id = me and week_key = public.quest_week() for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'Start this week’s quest first.';
  end if;
  if q.swapped then
    raise exception using errcode = 'P0001', message = 'You already swapped your quest this week.';
  end if;
  if q.completed_at is not null or now() > q.expires_at then
    raise exception using errcode = 'P0001', message = 'This quest is already over.';
  end if;
  select c.quest_key, c.title into pick from public.quest_catalog() c where c.quest_key <> q.quest_key order by random() limit 1;
  update public.quests set quest_key = pick.quest_key, title = pick.title, swapped = true where id = q.id returning * into q;
  return q;
end;
$$;

/** Finish this week's quest with a photo: 'done', 'needs-photo', 'expired', 'already' or 'none'. */
create or replace function public.complete_quest(p_proof_path text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  q public.quests;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  select * into q from public.quests where user_id = me and week_key = public.quest_week() for update;
  if not found then
    return 'none';
  end if;
  if q.completed_at is not null then
    return 'already';
  end if;
  if now() > q.expires_at then
    return 'expired';
  end if;
  if p_proof_path is null
     or split_part(p_proof_path, '/', 1) <> me::text
     or not exists (select 1 from storage.objects o where o.bucket_id = 'proofs' and o.name = p_proof_path) then
    return 'needs-photo';
  end if;
  update public.quests set completed_at = now(), proof_path = p_proof_path where id = q.id;
  perform public.award_xp(me, 105, 'Quest: ' || q.title, 'quest:' || q.week_key);
  return 'done';
end;
$$;

revoke execute on function public.start_quest() from public, anon;
revoke execute on function public.swap_quest() from public, anon;
revoke execute on function public.complete_quest(text) from public, anon;
grant execute on function public.start_quest() to authenticated;
grant execute on function public.swap_quest() to authenticated;
grant execute on function public.complete_quest(text) to authenticated;
