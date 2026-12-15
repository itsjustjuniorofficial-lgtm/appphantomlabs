\set ON_ERROR_STOP 0
\pset tuples_only on
\pset format unaligned
-- Invite links. Made-up people. Inviter alpha is old; bravo and charlie are new; delta is old.
insert into auth.users values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','a@x'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','b@x'),('cccccccc-cccc-cccc-cccc-cccccccccccc','c@x'),('dddddddd-dddd-dddd-dddd-dddddddddddd','d@x'),('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','e@x');
insert into public.profiles (id, username, display_name, created_at) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','alpha','Alpha A', now() - interval '60 days'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','bravo','Bravo B', now()),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc','charlie','Charlie C', now()),
  ('dddddddd-dddd-dddd-dddd-dddddddddddd','delta','Delta D', now() - interval '30 days'),
  ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','echo','Echo E', now());
insert into public.private_profiles (id, birthdate) select id, '2000-01-01' from public.profiles;
insert into public.check_ins (user_id, answers) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','{}'),('dddddddd-dddd-dddd-dddd-dddddddddddd','{}'),('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee','{}');
insert into public.blocks (blocker, blocked) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee');

set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
select 'new bravo accepts alpha (joined): ' || public.accept_invite('@Alpha');
select 'again (already): ' || public.accept_invite('alpha');
select 'self (self): ' || public.accept_invite('bravo');
select 'nobody (not-found): ' || public.accept_invite('nobody');
select 'bravo sees his invite row (1): ' || count(*) from public.invites;
select 'cannot insert invites directly (error):'; insert into public.invites (invitee, inviter) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','dddddddd-dddd-dddd-dddd-dddddddddddd');
select 'a second invite gives friends, no XP (friends): ' || public.accept_invite('delta');

set request.jwt.claim.sub = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
select 'charlie has no check-in → friends, no XP (friends): ' || public.accept_invite('alpha');

set request.jwt.claim.sub = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
select 'old delta accepts bravo, already friends via bravo accepting delta (already): ' || public.accept_invite('bravo');

set request.jwt.claim.sub = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
select 'echo blocked by alpha (blocked): ' || public.accept_invite('alpha');

set request.jwt.claim.sub = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
select 'alpha sees 2 invites (bravo, charlie): ' || count(*) from public.invites;
reset role;

select 'XP: alpha 50, bravo 50, charlie 0, delta 0: ' || string_agg(p.username || ' ' || coalesce((select sum(amount) from public.xp_events x where x.user_id = p.id and x.reason like '%invite%'), 0), ', ' order by p.username)
  from public.profiles p where p.username in ('alpha','bravo','charlie','delta');
select 'friendships accepted (alpha-bravo, bravo-delta, alpha-charlie = 3): ' || count(*) from public.friendships where status = 'accepted';
select 'no echo friendship (0): ' || count(*) from public.friendships where 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee' in (requester, addressee);
-- Cap: alpha already rewarded once; 9 more new accounts get XP, the 11th doesn't.
insert into auth.users select ('f0000000-0000-0000-0000-0000000000' || lpad(x::text, 2, '0'))::uuid, 'f' || x || '@x' from generate_series(1, 11) x;
insert into public.profiles (id, username, display_name) select ('f0000000-0000-0000-0000-0000000000' || lpad(x::text, 2, '0'))::uuid, 'fox' || x, 'Fox' from generate_series(1, 11) x;
insert into public.private_profiles (id, birthdate) select ('f0000000-0000-0000-0000-0000000000' || lpad(x::text, 2, '0'))::uuid, '2000-01-01' from generate_series(1, 11) x;
insert into public.check_ins (user_id, answers) select ('f0000000-0000-0000-0000-0000000000' || lpad(x::text, 2, '0'))::uuid, '{}' from generate_series(1, 11) x;
do $$ declare x int; r text; begin
  for x in 1..11 loop
    perform set_config('request.jwt.claim.sub', 'f0000000-0000-0000-0000-0000000000' || lpad(x::text, 2, '0'), true);
    r := public.accept_invite('alpha');
    if x >= 9 then raise notice 'fox% → %', x, r; end if;
  end loop;
end $$;
select 'alpha rewarded invites capped at 10: ' || count(*) from public.invites where inviter = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and rewarded;
-- With plans on: a Free account (trial over) still gets the invite XP, but no friendship.
insert into auth.users values ('99999999-9999-9999-9999-999999999999','g@x');
insert into public.profiles (id, username, display_name) values ('99999999-9999-9999-9999-999999999999','golf','Golf G');
insert into public.private_profiles (id, birthdate, trial_ends_at) values ('99999999-9999-9999-9999-999999999999','2000-01-01', now() - interval '1 day');
insert into public.check_ins (user_id, answers) values ('99999999-9999-9999-9999-999999999999','{}');
set role authenticated;
set request.jwt.claim.sub = '99999999-9999-9999-9999-999999999999';
select 'free golf accepts delta (locked): ' || public.accept_invite('delta');
reset role;
select 'golf: no friendship (0), invite XP (50): ' || (select count(*) from public.friendships where '99999999-9999-9999-9999-999999999999' in (requester, addressee)) || ', ' || (select coalesce(sum(amount), 0) from public.xp_events where user_id = '99999999-9999-9999-9999-999999999999' and ref = 'invited');
