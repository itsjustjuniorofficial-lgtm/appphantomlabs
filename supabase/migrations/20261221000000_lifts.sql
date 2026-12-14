-- Phantom Labs: lift tracker and editing your own workout routine.
--
-- lift_records: your starting weight and PRs for the lifts in your routine.
-- The first entry for a lift is where you started; the best one is your PR.
-- No XP for these, so there's nothing to gain from typing fake numbers.
--
-- check_ins.plan can now be updated by its owner, so the "Edit" chat on the
-- Gym page can swap, add and remove exercises without a new check-in.
-- Safe to run more than once.

create table if not exists public.lift_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  lift text not null check (char_length(lift) between 1 and 80),
  weight numeric(6, 1) not null check (weight > 0 and weight <= 2000),
  reps smallint not null check (reps between 1 and 100),
  day date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists lift_records_user_lift on public.lift_records (user_id, lift, day);

alter table public.lift_records enable row level security;
drop policy if exists "owners manage their lifts" on public.lift_records;
create policy "owners manage their lifts" on public.lift_records
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.lift_records to authenticated;

-- Up to 40 entries a day, and no dates in the future.
create or replace function public.lift_records_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.day > (now() at time zone 'utc')::date + 1 then
    raise exception using errcode = 'P0001', message = 'That date is in the future.';
  end if;
  if (select count(*) from public.lift_records where user_id = new.user_id and created_at > now() - interval '1 day') >= 40 then
    raise exception using errcode = 'P0001', message = 'That’s a lot of lifts for one day. Try again tomorrow.';
  end if;
  return new;
end;
$$;
drop trigger if exists lift_records_limit on public.lift_records;
create trigger lift_records_limit
  before insert on public.lift_records
  for each row execute function public.lift_records_limit();

-- Edit your routine: only the plan column, and only your own rows (the
-- existing "owners manage their check-ins" policy covers that).
grant update (plan) on public.check_ins to authenticated;
alter table public.check_ins drop constraint if exists check_ins_plan_size;
alter table public.check_ins add constraint check_ins_plan_size
  check (plan is null or octet_length(plan::text) <= 100000) not valid;
