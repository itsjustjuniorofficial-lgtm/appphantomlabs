# Phantom Labs

Challenge your friends. One friend starts a group and shares its code, everyone
joins, and you send each other challenges: 100 pull-ups, run 5 miles, no phone in
bed for 5 nights. Add what you did, your friends say if it's legit, and whoever has
the most XP this week is on top.

Built with [Expo](https://expo.dev) (React Native), so one codebase runs on
iPhone, Android and the web.

## Try it

On iPhone: see [docs/IPHONE.md](docs/IPHONE.md) (TestFlight, no Mac needed), then
[docs/APPSTORE.md](docs/APPSTORE.md) for the App Store. `node tools/release-check.mjs`
lists what's still missing.
Own domain: see [docs/DOMAIN.md](docs/DOMAIN.md).

Website: https://itsjustjuniorofficial-lgtm.github.io/appphantomlabs/
(rebuilt automatically on every push by `.github/workflows/website.yml`; turn
it on once in the repo's Settings → Pages → Source: "GitHub Actions").

## Run it

```bash
npm install
npx expo start
```

Then scan the QR code with the **Expo Go** app on your phone, or press `w` to
open it in a browser.

## What's in it

You need a group to use the app. After signing up you type a friend's 6-character
code (or paste their whole message, or open their link), or start a group of your own.

| Tab | What it does |
| --- | --- |
| **Group** | This week's XP board (Monday to Monday, UTC), what's going on now, and the code to send to friends. |
| **Challenges** | What friends added that needs your vote, the challenges going on, and the ones that ended. |
| **Chat** | Your group's chat, with reactions, report and block. Nobody outside the group can read it. |
| **You** | Your rank and the 10-rank ladder, totals, photo and bio, your group, and Settings (reminders, password, blocked people, help, delete account). |

- **Groups**: up to 8 people. A group is under-18 or 18+, never mixed. The only way
  in is the code: groups are never listed anywhere. The person who started it can
  rename it and remove people (someone removed can't come back with the code).
- **Challenges**: 16 ready-made ones (30 to 100 XP) or your own (always 50 XP). Pick
  who it's for (everyone or a few friends) and 1, 3 or 7 days. XP comes in as you
  go: 40 of 100 pull-ups pays 40 of the 100 XP. The first one done gets 25 more.
- **Legit or No way**: friends vote on what you add. Two "No way" votes, and more of
  them than "Legit", and it stops counting, XP included. Nobody sees who voted what.
- **Push-ups with the camera**: in a push-up challenge the front camera can count for
  you, on the phone itself (nothing is recorded or sent), with nose taps as a backup.
  Friends see "counted by camera".
- **Cards to post** (`/share`): tall pictures (1080 × 1920) of a finished challenge or
  your rank. They show your @username, never your friends' names.
- **Phone reminders** (website; You → Settings → Reminders): a new challenge, a friend
  finished one, someone joined, and one in the evening if you have a challenge left.
  At most 2 a day, only 8am to 9pm where the person is, and after 10 quiet days the
  evening one only comes on Sundays. iPhones need the website on the Home Screen
  first; the page shows how. The phone app only has the evening one.
- **Safety**: chat, group names and challenge names go through a filter (no swearing,
  phone numbers, emails or links). Challenges about skipping food or sleep, losing
  weight, drinking or getting hurt are refused, by the app and by the database.
  When someone types about hurting themselves or starving, only they see a card with
  988 and who to talk to (`src/lib/safety.ts`). Report or block anyone, moderators
  (see [Moderators](#moderators)), terms and a privacy policy.
- **13+ only.** Sign-up asks for a birthday; under-13s are blocked, and the
  block sticks on that device.

The 10 ranks (Iron, Bronze, Silver, Gold, Platinum, Emerald, Diamond, Master,
Grandmaster, Phantom) and their thresholds are in `src/lib/ranks.ts`; each has
its own badge (`src/components/RankIcon.tsx`). XP people earned before groups
still counts for their rank, but not for the group board.

**The app before this** (habits, workouts, diet, looks, community, bosses, badges…)
was taken out on 2026-12-29. The last commit that has all of it is `9cb3f5b`. What
people saved in it is still in the database.

## Project layout

```
src/app/              screens (Expo Router: every file is a route)
  sign-in.tsx         create account / log in
  finish-profile.tsx  pick a username if sign-up couldn't finish
  start.tsx           type a code, or start a group
  join/[code].tsx     what a friend's link opens
  (tabs)/             Group, Challenges, Chat, You
  group.tsx           the code, the people, rename, leave
  challenge/          new, one challenge, and the push-up camera
  share.tsx           the picture to post
  settings/           reminders, password, blocked people, moderator pages
  legal/              terms, privacy, help
  regimen/            an old redesign test that nothing links to
src/components/       shared UI pieces, the chat, challenge cards, the ghost
src/lib/              the logic
  store.tsx           the app-wide store: you and your group
  api.ts              every database / storage call
  challenges.ts       the ready-made challenges, amounts, the words on cards
  group.ts            groups, codes and the message you send friends
  pushups.ts          counting push-ups
supabase/migrations/  the database: tables, security rules, XP logic
supabase/functions/   server code: push (phone reminders for the website)
tools/local-test/     local database + browser tests (see its README)
CLAUDE.md, docs/      notes for AI coding sessions: rules, status, next steps
```

## Backend (Supabase)

The app talks to the Supabase project set in `src/lib/supabase.ts` (override
with `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_KEY`). Only the
**publishable** key goes in the app. Never put the `service_role` / secret key
in the app or share it.

### One-time setup

The app needs step 20. The steps before it build the database it stands on, so a new
project still runs them in order (they also make tables for parts of the app that are gone).

1. Open the Supabase dashboard → **SQL Editor** → **New query**.
2. Paste all of `supabase/migrations/20261213000000_init.sql` and click **Run**.
   It creates the tables, security rules, XP functions, chat filter, the
   `avatars` and `proofs` storage buckets, and turns on live chat. Supabase
   warns about "destructive operations"; that's expected, click to continue.
3. New query again: paste `supabase/migrations/20261214000000_table_grants.sql`
   and click **Run**. It lets signed-in users reach their own data (newer
   Supabase projects don't allow this by default).
4. New query again: paste `supabase/migrations/20261215000000_edit_and_limits.sql`
   and click **Run**. It allows editing habits and adds the fair-XP limits.
5. New query again: paste `supabase/migrations/20261216000000_workouts.sql`
   and click **Run**. It adds workout logging for the Gym page and muscle ranks.
6. New query again: paste `supabase/migrations/20261217000000_quests.sql`
   and click **Run**. It adds the weekly quests.
7. New query again: paste `supabase/migrations/20261218000000_coach_ai.sql`
   and click **Run**. (It was for the AI coach, which is gone. Skip it on a new
   project; it does no harm where it's been run.)
8. New query again: paste `supabase/migrations/20261219000000_social.sql`
   and click **Run**. It adds friends, the streak freeze, badges and progress
   photos. Until it's run, those parts of the app say so and the rest works.
9. **Skip this one until you're ready to charge.**
   `supabase/migrations/20261220000000_plans.sql` turns on plans: everyone
   gets a 7-day free trial (people who already have accounts get theirs
   starting the moment you run it), then drops to Free. Until it's run, the
   app is in "Early access" with everything unlocked. Steps 10 and up don't
   need it.
10. New query again: paste `supabase/migrations/20261221000000_lifts.sql` and
   click **Run**. It lets people edit their own workout routine
   (it also made the lift tracker's table, which the app no longer uses).
   Until it's run, editing says so and the rest works.
11. New query again: paste `supabase/migrations/20261222000000_connector.sql`
   and click **Run**. (It was for the Claude & ChatGPT connection, which is
   gone, but it also has the newest list of what each plan unlocks.)
12. New query again: paste `supabase/migrations/20261223000000_friends_safety.sql`
   and click **Run**. It adds Friends today (with nudges and days-in-a-row
   together), emoji reactions in Community, blocking people, and the
   moderator tools (see [Moderators](#moderators)). Until it's run, those
   parts stay hidden or say so, and the rest works.
13. New query again: paste `supabase/migrations/20261224000000_invites.sql`
   and click **Run** (after step 12). It turns on invite links: when someone
   joins with a friend's link and taps **Add friend**, they're friends right
   away, and a new account gets +50 XP for both (up to 10 friends per
   person). Until it's run, the invite card says so.
14. New query again: paste `supabase/migrations/20261225000000_community_games.sql`
   and click **Run** (after step 13). It turns on crews, the wins feed,
   friend challenges, the weekly community challenge and the Phantom's path
   with its boss fights. Until it's run, those pages say so, the path stays
   hidden, and Community chat works as before.
15. New query again: paste `supabase/migrations/20261226000000_daily.sql`
   and click **Run** (after step 14). It turns on daily missions, ghost gear,
   the reminder settings and the moderators' **App numbers** page. Until it's
   run, those stay hidden. The reminder clock needs the `pg_cron` and `pg_net`
   extensions. The file turns them on; if App numbers later says the clock
   hasn't run, turn them on yourself (**Database** → **Extensions**) and run
   the file again. If you ever re-run an older file, run this one again
   after it.
16. **Phone reminders**: Supabase dashboard → **Edge Functions** → **Deploy a
   new function** → **Via Editor**. Replace all the code with
   `supabase/functions/push/index.ts`, and deploy. On the live project its
   address ends in `rapid-task` (Supabase picked the name, and it can't be
   changed later), so to update it, edit that function. If you ever make a new
   one with another name, change `PUSH_FUNCTION` in `src/lib/api.ts` and the
   address in the daily SQL file to match. Then open the
   function's settings and turn **off** "Verify JWT". There's no key to copy: it
   makes its own signing keys the first time it runs. Test it: the website →
   You → Settings → Reminders → turn on → **Send me a test**.
17. New query again: paste `supabase/migrations/20261227000000_workouts_pushups.sql`
   and click **Run**. It lets people finish a workout with one tap, and pays XP
   for wake-up push-ups. Until it's run, the Gym page still asks for a photo
   and push-ups count but give no XP. If you ever re-run step 5, run
   this one again after it.
18. New query again: paste `supabase/migrations/20261228000000_lock_in.sql` and
   click **Run**. It turns on the 30-day Lock In, and shows crews each other's
   workouts and Lock In squares. Until it's run, the Lock In stays hidden. If
   you ever re-run step 14, run this one again after it.
19. New query again: paste `supabase/migrations/20261229000000_set_xp.sql` and
   click **Run**. Every habit now pays a set 20 XP, for the first 6 a day. Until
   it's run, habits people marked easy or hard still pay the old 10 or 35.
20. **Groups and challenges** (do both parts, in this order, before the new app goes live):
   - New query again: paste `supabase/migrations/20261230000000_friend_challenges.sql`
     and click **Run**. Without it the app can only say "Groups aren't switched on yet".
     Nothing anyone saved is deleted. If you ever re-run an older file, run this one
     again after it.
   - **Edge Functions** → `rapid-task` → **Code** → replace everything with
     `supabase/functions/push/index.ts` → **Deploy**. It has the new words for the
     reminders. "Verify JWT" stays off.
21. **Authentication → Sign In / Providers → Email**: "Confirm email" is on by
   default, so new accounts must click the link in their inbox before logging
   in. Turn it off while testing if you want instant sign-up. If you keep it
   on, set **Authentication → URL Configuration → Site URL** to wherever the
   link should land.
22. **Password reset emails**: they only go out once Supabase has an email
   account to send from. Steps in `docs/APPSTORE.md` (step 1).
23. **Turn off the old AI parts** (only on a project that had them):
   **Edge Functions** → `mcp` (and `coach`, if it's there) → delete it. Then
   **Authentication** → **OAuth Server** → turn it off.

### Moderators

Moderators see reported messages (You → Settings → **Reported messages**)
and can remove a message, keep it (it shows again), or stop someone from
posting (and let them post again later). To make someone a moderator, after
step 12: **SQL Editor** → New query → paste this with their username → **Run**:

```sql
insert into public.moderators (user_id)
select id from public.profiles where username = 'their_username';
```

To remove one: `delete from public.moderators where user_id = (select id from public.profiles where username = 'their_username');`

Moderators also get **App numbers** in Settings: how many people were
active today and this week, how many came back the next day, and new accounts per
day. Totals only, no names.

### Plans

There are none right now: the app is free and shows no prices. `plans.sql` (step 9)
is from the app before this one. **Don't run it**; what people pay for, if anything,
is still to be decided.

### How cheating is stopped

- XP is only ever written by database functions; the app can't add XP or edit
  its total directly. The database works a challenge's XP out from what people added,
  so undoing something or voting it out takes the XP back too.
- Nobody picks how much a challenge is worth: ready-made ones have a set XP, your own
  is always 50.
- What you add is on trust, so friends judge it (Legit / No way). There are limits on
  how much fits in one go, days and nights count once a day,
  and nothing can be added for last week.
- Wrong codes are counted (15 an hour), so nobody can guess their way into a group.
- Chat, group names and challenge names are filtered on the server too (the same rules
  as in the app), there's a slow mode (5 messages per 30 seconds), and a message
  reported by 3 different people is hidden for everyone.
- Phone reminders: a phone's address can only be a real Apple, Google,
  Mozilla or Microsoft push address (checked in the database and in the
  function), nobody can read it through the app, and only the database's clock,
  with its own secret, can start a send.
- Birthdays and XP history are private to their owner. A group's challenges, votes and
  chat can only be read by the people in it, and votes only as counts.

### Not done yet

- **Friends of 17 and 18 can't share a group** (under-18s and adults are kept apart).
  The owner decides whether that changes.
- **Weeks** start Monday at midnight UTC.
- **Sign in with Apple / Google**: email + password only for now.
- **Camera counting in the phone app**: only the website has it; the app counts nose taps.
