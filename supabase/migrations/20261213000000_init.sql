-- Phantom Labs: initial database
--
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- It is safe to read top to bottom; every table has Row Level Security on,
-- so people can only read and change what the rules below allow.
--
-- Key idea: the app can NEVER write XP directly. XP is only created by the
-- functions at the bottom (toggle_habit, toggle_milestone, ...), which check
-- the rules (once per day, photo proof, 3 changes a day). That is what makes
-- the leaderboard fair.

create extension if not exists pgcrypto;

-- ───────────────────────────── Text moderation ─────────────────────────────
-- Same rules as the app's filter (src/lib/moderation.ts), enforced on the
-- server so they can't be bypassed. Returns a reason, or null if it's fine.
create or replace function public.text_violation(body text, allow_links boolean)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  norm text;
begin
  if body is null or btrim(body) = '' then
    return null;
  end if;
  if body ~* '[[:alnum:]._%+-]+@[[:alnum:]-]+\.[[:alpha:]]{2,}' or body ~ '(\+?\d[ .()-]?){9,}' then
    return 'For everyone''s safety, don''t share phone numbers or emails.';
  end if;
  -- leetspeak → letters, strip symbols, then join runs of single letters ("f u c k").
  norm := translate(lower(body), '01!|3@4$5', 'oiiieaass');
  norm := regexp_replace(norm, '[^a-z\s]', '', 'g');
  norm := regexp_replace(norm, '\m([a-z]) (?=[a-z]\M)', '\1', 'g');
  if norm ~ '\m(fuck|shit|bitch|cunt|dick|pussy|slut|whore|retard|faggot|nigger|nigga|kys|porn|nudes|onlyfans)'
     or norm ~ 'kill yourself' then
    return 'That breaks the community guidelines. Keep it respectful.';
  end if;
  if body ~ '(.)\1{9,}' then
    return 'Please avoid spam.';
  end if;
  if not allow_links and body ~* '(https?://|www\.)\S+|\m[[:alnum:]-]+\.(com|net|org|io|gg|me|co|ly|app|xyz|tv)\M' then
    return 'Links aren''t allowed in chat. You can put them in your bio.';
  end if;
  return null;
end;
$$;

-- ───────────────────────────────── Profiles ────────────────────────────────
-- Public part: everyone signed in can see username, picture, bio and XP.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._]{3,20}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar_url text,
  bio text not null default '' check (char_length(bio) <= 160),
  total_xp integer not null default 0,
  created_at timestamptz not null default now()
);

-- Private part: only the owner can read it. The birthday is never public.
create table public.private_profiles (
  id uuid primary key references public.profiles (id) on delete cascade,
  birthdate date not null,
  weekly_reminder boolean not null default true
);

alter table public.profiles enable row level security;
alter table public.private_profiles enable row level security;

create policy "profiles are visible to signed-in users" on public.profiles
  for select to authenticated using (true);
-- Owners may edit picture and bio only (XP and username go through functions).
create policy "owners update their profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (avatar_url, bio, display_name) on public.profiles to authenticated;

create policy "owners read their private profile" on public.private_profiles
  for select to authenticated using (id = auth.uid());
create policy "owners update their private profile" on public.private_profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.private_profiles from authenticated;
grant update (weekly_reminder) on public.private_profiles to authenticated;

create or replace function public.check_bio()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  reason text := public.text_violation(new.bio, true);
begin
  if reason is not null then
    raise exception using errcode = 'P0001', message = reason;
  end if;
  if public.text_violation(new.display_name, false) is not null then
    raise exception using errcode = 'P0001', message = 'Please pick a different name.';
  end if;
  return new;
end;
$$;

create trigger profiles_check_bio
  before insert or update of bio, display_name on public.profiles
  for each row execute function public.check_bio();

-- Sign-up step 2: create the profile. Enforces the 13+ rule on the server.
create or replace function public.create_profile(p_username text, p_display_name text, p_birthdate date)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  result public.profiles;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if p_birthdate > (current_date - interval '13 years')::date then
    raise exception using errcode = 'P0001', message = 'You need to be 13 or older to use Phantom Labs.';
  end if;
  insert into public.profiles (id, username, display_name)
  values (me, lower(p_username), btrim(p_display_name))
  returning * into result;
  insert into public.private_profiles (id, birthdate) values (me, p_birthdate);
  return result;
exception
  when unique_violation then
    raise exception using errcode = 'P0001', message = 'That username is taken.';
end;
$$;

-- ────────────────────────────────── XP log ─────────────────────────────────
create table public.xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null check (amount > 0 and amount <= 500),
  reason text not null,
  ref text not null,
  created_at timestamptz not null default now(),
  unique (user_id, ref)
);
create index xp_events_created_at on public.xp_events (created_at);
create index xp_events_user on public.xp_events (user_id, created_at);

alter table public.xp_events enable row level security;
create policy "owners read their XP" on public.xp_events
  for select to authenticated using (user_id = auth.uid());
-- No insert/update/delete policies: only the functions below can write XP.

-- Keep profiles.total_xp in sync with the log.
create or replace function public.sync_total_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set total_xp = total_xp + new.amount where id = new.user_id;
  elsif tg_op = 'DELETE' then
    update public.profiles set total_xp = greatest(0, total_xp - old.amount) where id = old.user_id;
  end if;
  return null;
end;
$$;

create trigger xp_events_sync
  after insert or delete on public.xp_events
  for each row execute function public.sync_total_xp();

create or replace function public.award_xp(p_user uuid, p_amount integer, p_reason text, p_ref text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.xp_events (user_id, amount, reason, ref)
  values (p_user, p_amount, p_reason, p_ref)
  on conflict (user_id, ref) do nothing;
$$;
revoke execute on function public.award_xp(uuid, integer, text, text) from public, anon, authenticated;

-- ───────────────────────────── Check-ins & plan ────────────────────────────
create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  answers jsonb not null,
  plan jsonb,
  created_at timestamptz not null default now()
);
alter table public.check_ins enable row level security;
create policy "owners manage their check-ins" on public.check_ins
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.award_first_check_in()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.award_xp(new.user_id, 50, 'Finished your first check-in', 'first-check-in');
  return new;
end;
$$;
create trigger check_ins_award
  after insert on public.check_ins
  for each row execute function public.award_first_check_in();

-- ────────────────────────────────── Habits ─────────────────────────────────
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  icon text not null default 'checkmark-circle-outline',
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard')),
  proof_prompt text,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);
create index habits_user on public.habits (user_id) where archived_at is null;

create table public.habit_completions (
  habit_id uuid not null references public.habits (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  proof_path text,
  created_at timestamptz not null default now(),
  primary key (habit_id, day)
);

-- How many times a habit was checked/unchecked on a day (max 3).
create table public.habit_changes (
  habit_id uuid not null references public.habits (id) on delete cascade,
  day date not null,
  changes integer not null default 0,
  primary key (habit_id, day)
);

alter table public.habits enable row level security;
alter table public.habit_completions enable row level security;
alter table public.habit_changes enable row level security;

create policy "owners manage their habits" on public.habits
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "owners read their completions" on public.habit_completions
  for select to authenticated using (user_id = auth.uid());
create policy "owners read their habit changes" on public.habit_changes
  for select to authenticated
  using (exists (select 1 from public.habits h where h.id = habit_id and h.user_id = auth.uid()));
-- Difficulty is locked after creation so nobody can turn "easy" habits into "hard" ones for XP.
revoke update on public.habits from authenticated;
grant update (title, icon, archived_at) on public.habits to authenticated;

create or replace function public.xp_for(difficulty text)
returns integer
language sql
immutable
as $$
  select case difficulty when 'easy' then 10 when 'medium' then 20 else 35 end;
$$;

-- Check or uncheck a habit. `p_day` is the phone's local date; it must be
-- today or yesterday/tomorrow in UTC (time zones), so no back-filling.
-- Returns: 'done' | 'undone' | 'needs-photo' | 'too-many'
create or replace function public.toggle_habit(p_habit_id uuid, p_day date, p_proof_path text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  h public.habits;
  done_before boolean;
  n_changes integer;
  all_done boolean;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if p_day not between (now() at time zone 'utc')::date - 1 and (now() at time zone 'utc')::date + 1 then
    raise exception using errcode = 'P0001', message = 'You can only check off habits for today.';
  end if;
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
    perform public.award_xp(me, public.xp_for(h.difficulty), h.title, 'habit:' || h.id || ':' || p_day);

    select bool_and(exists (select 1 from public.habit_completions c where c.habit_id = x.id and c.day = p_day))
      into all_done
      from public.habits x where x.user_id = me and x.archived_at is null;
    if all_done then
      perform public.award_xp(me, 25, 'Perfect day: every habit done', 'perfect:' || p_day);
    end if;
  end if;

  insert into public.habit_changes (habit_id, day, changes) values (h.id, p_day, 1)
  on conflict (habit_id, day) do update set changes = public.habit_changes.changes + 1;

  return case when done_before then 'undone' else 'done' end;
end;
$$;

-- ─────────────────────────────────── Goals ─────────────────────────────────
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  why text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  position integer not null default 0,
  done boolean not null default false
);

alter table public.goals enable row level security;
alter table public.milestones enable row level security;

create policy "owners manage their goals" on public.goals
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.goals from authenticated;
grant update (title, why) on public.goals to authenticated;

create policy "owners manage their milestones" on public.milestones
  for all to authenticated
  using (exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid()))
  with check (exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid()));
revoke update on public.milestones from authenticated;
grant update (title, position) on public.milestones to authenticated;

-- Toggle a milestone: +50 XP each, +200 when every milestone is done.
create or replace function public.toggle_milestone(p_milestone_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  m public.milestones;
  g public.goals;
  now_done boolean;
  complete boolean;
begin
  select ms.* into m from public.milestones ms
    join public.goals gg on gg.id = ms.goal_id
    where ms.id = p_milestone_id and gg.user_id = me;
  if not found then
    raise exception using errcode = 'P0001', message = 'Milestone not found.';
  end if;
  select * into g from public.goals where id = m.goal_id;

  update public.milestones set done = not done where id = m.id returning done into now_done;
  if now_done then
    perform public.award_xp(me, 50, 'Milestone: ' || m.title, 'milestone:' || m.id);
  else
    delete from public.xp_events where user_id = me and ref = 'milestone:' || m.id;
  end if;

  select bool_and(done) into complete from public.milestones where goal_id = g.id;
  if complete and g.completed_at is null then
    update public.goals set completed_at = now() where id = g.id;
    perform public.award_xp(me, 200, 'Goal complete: ' || g.title, 'goal:' || g.id);
  elsif not complete and g.completed_at is not null then
    update public.goals set completed_at = null where id = g.id;
    delete from public.xp_events where user_id = me and ref = 'goal:' || g.id;
  end if;
  return now_done;
end;
$$;

-- ────────────────────────────── Weekly reviews ─────────────────────────────
create table public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_key date not null,
  feeling text not null,
  adjustment text not null,
  note text check (char_length(note) <= 400),
  xp_this_week integer not null default 0,
  completion_rate real not null default 0,
  removed_habits text[] not null default '{}',
  added_habits text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, week_key)
);
alter table public.weekly_reviews enable row level security;
create policy "owners read their reviews" on public.weekly_reviews
  for select to authenticated using (user_id = auth.uid());

-- Save the Sunday check-in (+50 XP once per week).
create or replace function public.submit_weekly_review(
  p_week_key date,
  p_feeling text,
  p_adjustment text,
  p_note text,
  p_completion_rate real,
  p_removed text[],
  p_added text[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  week_xp integer;
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  if extract(isodow from p_week_key) <> 1 or p_week_key < current_date - 14 or p_week_key > current_date then
    raise exception using errcode = 'P0001', message = 'That week can''t be reviewed.';
  end if;
  select coalesce(sum(amount), 0) into week_xp from public.xp_events
    where user_id = me and created_at >= now() - interval '7 days';
  insert into public.weekly_reviews (user_id, week_key, feeling, adjustment, note, xp_this_week, completion_rate, removed_habits, added_habits)
  values (me, p_week_key, p_feeling, p_adjustment, nullif(btrim(p_note), ''), week_xp, p_completion_rate, p_removed, p_added)
  on conflict (user_id, week_key) do update
    set feeling = excluded.feeling, adjustment = excluded.adjustment, note = excluded.note,
        completion_rate = excluded.completion_rate, removed_habits = excluded.removed_habits, added_habits = excluded.added_habits;
  perform public.award_xp(me, 50, 'Weekly check-in', 'review:' || p_week_key);
end;
$$;

-- ─────────────────────────────── Leaderboards ──────────────────────────────
-- XP earned since the start of the day / week (Monday) / month, in UTC.
create or replace function public.period_start(p_period text)
returns timestamptz
language sql
stable
as $$
  select case p_period
    when 'day' then date_trunc('day', now() at time zone 'utc')
    when 'week' then date_trunc('week', now() at time zone 'utc')
    when 'month' then date_trunc('month', now() at time zone 'utc')
  end at time zone 'utc';
$$;

-- Top 10 (day) or top 500 (week/month).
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
  group by p.id
  order by xp desc, p.username
  limit case when p_period = 'day' then 10 else 500 end;
$$;

-- Your own place, even when you're outside the top list.
create or replace function public.my_place(p_period text)
returns table (place bigint, xp bigint)
language sql
stable
security definer
set search_path = public
as $$
  with totals as (
    select user_id, sum(amount) as xp from public.xp_events
    where created_at >= public.period_start(p_period) group by user_id
  ), mine as (
    select coalesce((select xp from totals where user_id = auth.uid()), 0) as xp
  )
  select (select count(*) from totals where totals.xp > mine.xp) + 1, mine.xp from mine;
$$;

-- ───────────────────────────────── Community ───────────────────────────────
create table public.messages (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  hidden_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_recent on public.messages (created_at desc) where hidden_at is null;

create table public.message_reports (
  message_id bigint not null references public.messages (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text not null default 'other',
  created_at timestamptz not null default now(),
  primary key (message_id, reporter_id)
);

alter table public.messages enable row level security;
alter table public.message_reports enable row level security;

-- You see every visible message except ones you reported.
create policy "signed-in users read visible messages" on public.messages
  for select to authenticated
  using (
    hidden_at is null
    and not exists (select 1 from public.message_reports r where r.message_id = messages.id and r.reporter_id = auth.uid())
  );
create policy "users post as themselves" on public.messages
  for insert to authenticated with check (user_id = auth.uid());
create policy "users delete their own messages" on public.messages
  for delete to authenticated using (user_id = auth.uid());

create policy "users report as themselves" on public.message_reports
  for insert to authenticated with check (reporter_id = auth.uid());
create policy "users see their own reports" on public.message_reports
  for select to authenticated using (reporter_id = auth.uid());

-- Server-side chat filter + slow-mode (5 messages per 30 seconds).
create or replace function public.check_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  reason text := public.text_violation(new.body, false);
begin
  if reason is not null then
    raise exception using errcode = 'P0001', message = reason;
  end if;
  if (select count(*) from public.messages
      where user_id = new.user_id and created_at > now() - interval '30 seconds') >= 5 then
    raise exception using errcode = 'P0001', message = 'Slow down a little. Try again in a few seconds.';
  end if;
  new.body := btrim(new.body);
  return new;
end;
$$;
create trigger messages_check
  before insert on public.messages
  for each row execute function public.check_message();

-- 3 reports from different people hide a message for everyone until reviewed.
create or replace function public.auto_hide_reported()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.message_reports where message_id = new.message_id) >= 3 then
    update public.messages set hidden_at = now() where id = new.message_id and hidden_at is null;
  end if;
  return new;
end;
$$;
create trigger message_reports_hide
  after insert on public.message_reports
  for each row execute function public.auto_hide_reported();

-- Live chat updates.
alter publication supabase_realtime add table public.messages;

-- ─────────────────────────────── Photo storage ─────────────────────────────
-- avatars: anyone can view, you can only upload into your own folder.
-- proofs:  private; only you can upload and view your proof photos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic']),
  ('proofs', 'proofs', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy "avatars are public" on storage.objects
  for select using (bucket_id = 'avatars');
create policy "users upload their own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users replace their own avatar" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete their own avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "users upload their own proofs" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users view their own proofs" on storage.objects
  for select to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users delete their own proofs" on storage.objects
  for delete to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────────────────────────── Account deletion ────────────────────────────
-- App stores require an in-app "delete my account". Removes the account and,
-- through "on delete cascade", every row that belongs to it. (The app deletes
-- the person's photos through the Storage API first: Supabase doesn't allow
-- deleting stored files from SQL.)
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- ─────────────────────────────── Permissions ───────────────────────────────
-- Functions are callable by signed-in users only.
revoke execute on function
  public.create_profile(text, text, date),
  public.toggle_habit(uuid, date, text),
  public.toggle_milestone(uuid),
  public.submit_weekly_review(date, text, text, text, real, text[], text[]),
  public.leaderboard(text),
  public.my_place(text),
  public.delete_my_account()
from public, anon;
grant execute on function
  public.create_profile(text, text, date),
  public.toggle_habit(uuid, date, text),
  public.toggle_milestone(uuid),
  public.submit_weekly_review(date, text, text, text, real, text[], text[]),
  public.leaderboard(text),
  public.my_place(text),
  public.delete_my_account()
to authenticated;
