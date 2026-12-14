-- The Claude / ChatGPT connector (supabase/functions/mcp).
-- Run after 20261221000000_lifts.sql. Safe to run more than once.
--
-- The connector signs in as the person (Supabase's OAuth server) and calls the
-- same tables and functions as the app, so every rule and lock still applies.
-- This file only adds:
--   1. "connector" to the plan list (Free for now: change one number to charge for it),
--      plus the app-only features, so the connector can check them too.
--   2. A "via" label on chat messages and habit check-offs made through an AI app.

-- ─────────────────────────────── Plans ─────────────────────────────────────
-- Same as before, plus connector, diet, looks, recap and products.
-- Keep in step with FEATURE_PLAN in src/lib/access.ts and FEATURE_LEVEL in
-- supabase/functions/mcp/index.ts.
create or replace function public.feature_level(p_feature text)
returns integer
language sql
immutable
as $$
  select case p_feature
    when 'connector' then 0   -- Claude / ChatGPT connector: free for now
    when 'ranks' then 1       -- leaderboards and friends
    when 'community' then 1
    when 'quests' then 1
    when 'progress' then 1    -- progress photos
    when 'recap' then 1
    when 'diet' then 1
    when 'looks' then 1
    when 'coach_ai' then 2    -- the real AI coach
    when 'products' then 2
    else 3
  end;
$$;

-- ─────────────────────────── "via an AI app" label ─────────────────────────
-- A login made through the connector carries the AI app's OAuth client id in
-- its token. The app's own logins don't, so this is null for them. Set by the
-- database, so nobody can fake it or hide it.
create or replace function public.request_client()
returns text
language sql
stable
as $$
  select nullif(auth.jwt() ->> 'client_id', '');
$$;

alter table public.messages add column if not exists via text;
alter table public.habit_completions add column if not exists via text;

create or replace function public.stamp_via()
returns trigger
language plpgsql
as $$
begin
  new.via := public.request_client();
  return new;
end;
$$;

drop trigger if exists messages_stamp_via on public.messages;
create trigger messages_stamp_via
  before insert on public.messages
  for each row execute function public.stamp_via();

drop trigger if exists habit_completions_stamp_via on public.habit_completions;
create trigger habit_completions_stamp_via
  before insert on public.habit_completions
  for each row execute function public.stamp_via();
