-- Phantom Labs: table access for signed-in users.
--
-- Newer Supabase projects don't give the app's roles access to new tables
-- automatically. This grants signed-in users exactly the actions the row level
-- security rules in the first migration allow (the rules still decide which
-- rows). Signed-out visitors (anon) get nothing. Safe to run more than once.

grant usage on schema public to authenticated;

-- Read-only to the app: written only by the database's own functions.
grant select on public.profiles, public.private_profiles, public.xp_events,
  public.habit_completions, public.habit_changes, public.weekly_reviews to authenticated;

-- Your own rows: read, add and delete. Updates are limited to the columns
-- granted in the first migration.
grant select, insert, delete on public.check_ins, public.habits, public.goals, public.milestones to authenticated;

-- Community.
grant select, insert, delete on public.messages to authenticated;
grant select, insert on public.message_reports to authenticated;
