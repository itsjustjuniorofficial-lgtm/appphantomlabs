-- Phantom Coach AI: a daily message allowance per person.
-- Only the "coach" Edge Function (running with the service role) can spend it,
-- so nobody can call the AI without going through the limit.

create table if not exists public.coach_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  used integer not null default 0,
  primary key (user_id, day)
);
alter table public.coach_usage enable row level security;

-- People can see how many AI messages they've used, but never change it.
drop policy if exists "owners read their coach usage" on public.coach_usage;
create policy "owners read their coach usage" on public.coach_usage
  for select to authenticated using (user_id = auth.uid());
grant select on public.coach_usage to authenticated;

-- Spend one message for today (UTC). Returns how many are left after this
-- one, or -1 if today's allowance is already used up (nothing is spent then).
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
  if p_limit < 1 then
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

-- Give a message back when the AI call failed, so errors don't cost anything.
create or replace function public.coach_refund_message(p_user uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.coach_usage set used = greatest(used - 1, 0)
  where user_id = p_user and day = (now() at time zone 'utc')::date;
$$;

revoke execute on function public.coach_take_message(uuid, integer) from public, anon, authenticated;
revoke execute on function public.coach_refund_message(uuid) from public, anon, authenticated;
grant execute on function public.coach_take_message(uuid, integer) to service_role;
grant execute on function public.coach_refund_message(uuid) to service_role;
