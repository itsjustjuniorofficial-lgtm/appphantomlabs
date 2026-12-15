-- Phantom Labs: invite links (<website>/invite/<username>).
-- Run after 20261223000000_friends_safety.sql (it uses the blocks table).
-- Safe to run more than once.
--
-- Opening a friend's link and tapping "Add" makes you friends right away
-- (sharing the link is the inviter saying yes). If you're a new account
-- (made in the last 14 days, after theirs) and finished your check-in,
-- you both get +50 XP, once per new account and for at most 10 friends
-- per inviter, so fake accounts can't farm it.

create table if not exists public.invites (
  invitee uuid primary key references public.profiles (id) on delete cascade,
  inviter uuid not null references public.profiles (id) on delete cascade,
  rewarded boolean not null default false,
  created_at timestamptz not null default now(),
  check (invitee <> inviter)
);
create index if not exists invites_inviter on public.invites (inviter);
alter table public.invites enable row level security;
drop policy if exists "see your own invites" on public.invites;
create policy "see your own invites" on public.invites
  for select to authenticated using (auth.uid() in (invitee, inviter));
revoke all on public.invites from anon, authenticated;
grant select on public.invites to authenticated;

-- Returns 'joined' (friends + XP), 'friends' (friends, no XP), 'already',
-- 'not-found', 'self', 'blocked', 'limit', or 'locked' (your plan has no
-- friends, so no friendship was made; the invite and any XP still count).
create or replace function public.accept_invite(p_username text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  them uuid;
  f public.friendships;
  was_friend boolean := false;
  my_created timestamptz;
  their_created timestamptz;
  reward boolean;
  can_friend boolean := public.feature_ok('ranks');
begin
  if me is null then
    raise exception 'Not signed in';
  end if;
  select id, created_at into them, their_created from public.profiles
    where username = lower(trim(leading '@' from trim(coalesce(p_username, ''))));
  if them is null then
    return 'not-found';
  end if;
  if them = me then
    return 'self';
  end if;
  if exists (select 1 from public.blocks where (blocker = me and blocked = them) or (blocker = them and blocked = me)) then
    return 'blocked';
  end if;

  if not can_friend then
    select (status = 'accepted') into was_friend from public.friendships
      where (requester = me and addressee = them) or (requester = them and addressee = me);
    was_friend := coalesce(was_friend, false);
  else
    select * into f from public.friendships
      where (requester = me and addressee = them) or (requester = them and addressee = me)
      for update;
    if found then
      if f.status = 'accepted' then
        was_friend := true;
      else
        update public.friendships set status = 'accepted', accepted_at = now()
          where requester = f.requester and addressee = f.addressee;
      end if;
    else
      if (select count(*) from public.friendships where me in (requester, addressee)) >= 200
         or (select count(*) from public.friendships where them in (requester, addressee)) >= 200 then
        return 'limit';
      end if;
      insert into public.friendships (requester, addressee, status, accepted_at) values (them, me, 'accepted', now());
    end if;
  end if;

  -- One invite per account: the first link you accept counts.
  if exists (select 1 from public.invites where invitee = me) then
    return case when was_friend then 'already' when not can_friend then 'locked' else 'friends' end;
  end if;
  select created_at into my_created from public.profiles where id = me;
  reward := not was_friend
    and my_created > now() - interval '14 days'
    and my_created > their_created
    and exists (select 1 from public.check_ins where user_id = me)
    and (select count(*) from public.invites where inviter = them and rewarded) < 10;
  insert into public.invites (invitee, inviter, rewarded) values (me, them, reward);
  if reward then
    perform public.award_xp(them, 50, 'A friend joined with your invite', 'invite:' || me);
    perform public.award_xp(me, 50, 'Joined with a friend''s invite', 'invited');
    return case when can_friend then 'joined' else 'locked' end;
  end if;
  return case when was_friend then 'already' when not can_friend then 'locked' else 'friends' end;
end;
$$;

revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;
