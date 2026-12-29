# Status

_Last updated: 2026-12-29 (all-black look committed but **not pushed**; new direction waiting for the owner). Update this file at the end of every session:
move finished work to "Done", record new decisions and open questions._

## Waiting on the owner: friend challenges (2026-12-29)

- The owner's new idea: an app where friends join a group with a code, challenge each other (run 5 miles, 100 pull-ups)
  and see who gets the most XP. In their words it no longer needs the habit tracker, looks, workouts, diet or community.
  Four screens were drawn and shown (join, group, new challenge, live challenge). **Nothing is built. Wait for their yes.**
- Suggested to them: build it on crews (code, up to 8 people, group chat, XP), keep everyone's saved data, and friends tap
  "Legit" or "No way" on what someone adds. Still to decide: crews keep under-18s and adults apart, so friends aged 17 and 18 can't share a group.
- **All-black look** ("how about an all black app nothing crazy"): done in the code, **not live**. Pushing puts it on the
  website friends use, so **ask the owner before pushing**. Colors are in `src/lib/theme.ts`: black, grays, white for the thing
  to press (`onPrimary` is the text on it). Color is only for ranks, bosses, ghost gear and errors. `unit/theme.test.ts` checks it.
  Still open: web `everyday.js` printed `moderator: false` (the numbers page) in the all-at-once run; cause not known yet.
- **Regimen**: the owner tried Phase 1 and said "i dont like it". Don't continue it. The preview is still at
  `<website>/regimen`; ask before taking it down. Details in `docs/REGIMEN.md`.

## Done (newest first)

Each round below came with its own SQL file in `supabase/migrations/`, except
where it says "no SQL". The owner has to run each file by hand (README →
"One-time setup").

**Every habit pays a set 20 XP** (`20261229000000_set_xp.sql`, README step 19; owner asked 2026-12-29)
- **SQL run by the owner** (step 19; checked 2026-12-29: `xp_for`, which the file drops, is gone from the live project).
- A daily user pointed out that picking easy / medium / hard let people cheat. Nobody
  picks now, and `habits.difficulty` is a leftover column nothing reads.
- **Only the first 6 habits checked off in a day pay XP** (owner picked 6 over 10 or no
  limit). The rest still count for the streak, path, Lock In and perfect day. It's counted from
  `xp_events`, so deleting and re-adding habits doesn't get around it. `toggle_habit` is now
  defined in this file and can return `done-no-xp`.
- The numbers are `XP_HABIT` and `PAID_HABITS_PER_DAY` in `lib/types.ts` and must match the SQL
  (a unit test checks). XP people already had stays.
- Still on trust: workouts, missions and push-ups (once a day each).
- Tests: `db/test16-setxp.sql`, `unit/setxp.test.ts`, web `setxp.js`.

**30-day Lock In, cards to post, more gym and crews** (`20261228000000_lock_in.sql`, README step 18; owner asked 2026-12-27)
- **SQL run by the owner** (step 18; checked 2026-12-27: `lock_ins`, `my_lock_in` and
  `crew_activity` exist on the live project). Without it `lockIn` in the store is null, and the
  Lock In and the crew tiles are simply hidden.
- Came from a look at social media trends (winter arc / lock in, share cards, gym and
  crews, less phone). The owner said "do all of the adds and changes".
- Lock In (`lib/lockIn.ts`, `components/LockIn.tsx`, `/lock-in`): 1 to 5 habits, 30
  squares. **Missing a day never costs a square and there's no deadline** (on purpose).
  A trigger on `habit_completions` fills the squares; clients can't. Finish = +300 XP
  once, badges Locked In / No Days Wasted, win kind `lockin`. `badges_of` is now
  defined in this file.
- `crew_activity()` gives crews workouts this week and squares per member: numbers only,
  never habit names.
- Share cards are 9:16 (`components/ShareCard.tsx`, `lib/shareImage.ts`, page `/recap` with
  `?card=rank|boss&n=|lockin`). "Share it" is on the pop-up for a rank, boss or Lock In;
  "Share my week" is under This week. They show @username, never habit names, weight or photos.
- Gym: today's workout is a row on Track (`components/WorkoutRow.tsx`; the "make your week"
  version can be closed). Crews: a bigger "Don't train alone" card, and Getting started ends with
  "Join or start a crew" instead of "Say hi".
- Phone-free: habit ideas, 4 more missions (22 now). "No sugar today" is gone from the
  weekly check-in's ideas (food limits don't belong here); people who added it keep it.
- **Stay away from** (owner agreed): the "-maxxing" word anywhere people see it, rating faces or
  bodies, peptides, extreme diets, and photo sharing between users. A check found none of them
  in the app; Community rules now say so, and the Looks "skip these" list warns about peptides.
- Tests: `db/test15-lockin.sql`, `unit/lockin.test.ts`, web `lockin.js`.

**No AI, own workouts, short check-in, wake-up push-ups** (`20261227000000_workouts_pushups.sql`, README step 17; owner asked 2026-12-24)
- **SQL run by the owner** (step 17; checked 2026-12-24: `log_pushups` exists on the live project).
- **All AI is gone** (owner: "remove all of it"): the AI coach, Face check, the
  Claude/ChatGPT connection and their functions. Old sections below that mention them are
  history. The owner deleted the `mcp` function and turned off the OAuth server in Supabase
  (README step 22; both confirmed gone 2026-12-27).
- **The coach chat is gone too** (owner, 2026-12-24: "i thought i said get rid of the ai its still
  there the phantom coach"). It was scripted, but it looked like AI. Removed: the floating
  button, "Just talk", the workout-editing chat (`/edit-routine`), and the chat look of the
  check-in, which is now one plain question at a time (`CheckInForm.tsx`, `lib/checkIn.ts`).
  The weekly quest has its own page (`/quest`), opened from Track → This week. The Phantom
  Coach name stays only on the push-ups, where the owner asked for it. **Don't add
  anything that chats back.**
- Its 988 reply now lives in Community (`lib/safety.ts`): the person typing sees a help card.
- Pro ($15) was the AI plan, so it's hidden on the plans page. The owner decides what it becomes.
- **Check-in**: 6 questions (7 at home). Gym, diet and sleep details are asked on
  their own pages. Redoing it never touches someone's workouts.
- **Workouts**: people make their own week (`/workout`, `lib/plan/custom.ts`). The built
  week and the Phantom split are suggestions on the Gym page. "Finish workout" is one
  tap, +35 XP, on trust. "Your progress" is gone from the Gym page.
- **Wake-up push-ups** (`/push-ups`, You tab): 10, 15 or 20. The front camera counts by how big
  the face gets, on the phone itself (`lib/pushups.ts`, `RepCamera.web.tsx`); nose
  taps as a backup and in the phone app. +15 XP a day (`log_pushups`).
  "Morning lock" (off by default) covers Phantom Labs 4am–noon (`WakeLock.tsx`), with
  "I can't today" and no penalty.
- The owner wanted the whole **phone** locked. A website can't; an iPhone app can block
  chosen apps with Apple's permission. What it takes is at the end of `docs/IPHONE.md`.
- `@mediapipe/tasks-vision` is pinned to 0.10.21 on purpose: 1.x reports usage to Google.
- **The camera counter works on the owner's phone** (2026-12-27: "work amazing"). Leave
  `DOWN`/`UP` at the top of `lib/pushups.ts` alone unless someone says it miscounts. Not
  confirmed: the iPhone Shortcuts steps.
- If prizes come back: workouts and push-ups are on trust, so decide how they count.
- Tests: `unit/custom.test.ts`, `unit/pushups.test.ts`, `unit/safety.test.ts`, `db/test3.sql`, web `maker.js` and
  `pushups.js`. `db/reset.sh <name>` builds a separate database, so SQL tests can run side by side.

**Ready for the App Store** (no SQL; owner asked 2026-12-24)
- Checked against Apple's rules as of Dec 2026. The guide for the owner and a
  parent is `docs/APPSTORE.md` (order of steps, listing text, age rating and
  privacy answers, reviewer notes). `node tools/release-check.mjs` lists what's
  missing. Left: support email, Expo project ID, Apple's age check.
- **Password reset was broken** (the emailed link opened the normal site and
  nothing asked for a new password). Now `lib/recovery.ts` reads the link and
  `NewPassword.tsx` asks for one. Settings → Change password too.
  **Emails still don't go out**: the owner has to set up SMTP (APPSTORE.md step
  1). Supabase's built-in mailer only writes to the project's team.
- Terms of use and Help & support pages (`/legal/terms`, `/legal/support`), linked
  at sign-up (you agree by creating an account) and in Settings.
- Phones show no plans or prices (`SHOWS_PLANS`): Apple only allows selling through
  its own payments. The website still does. **Don't run `plans.sql` before in-app
  purchase exists**, or phone users hit locked pages with no way to unlock them.
- Apple's age groups (`lib/ageCheck.ts`, `expo-age-range`): used only where the law
  asks for it. Does nothing until the entitlement is added (APPSTORE.md step 4).
- `.github/workflows/iphone-check.yml` builds the real iPhone app on a Mac and starts
  it in a simulator (screenshots are saved with the run).
- Sign-in shows the ghost instead of a "P". Version is 1.0.0. The Gym page has a one-line
  safety note again (Apple 1.4.1). The coach button is hidden on Community, where it
  covered messages and XP.
- The owner asked to clear the public chat (2026-12-24) and was given SQL that hides
  every message (`hidden_at = now()` where `crew_id is null`), so it can be undone.
- **iPhone check passed** (2026-12-24, run 51668449451, commit `21fb401`, before the coach chat
  was removed; nothing native has changed since). The app built, opened in a simulated iPhone
  and was still running about 30 seconds later. Nobody has looked at its two screenshots yet (a coding
  session can't download them: run page → Artifacts → `iphone`). It takes about 70 minutes.
- Tests: `unit/store.test.ts`, web `store.js`. New: `./run.sh web-all` runs every web
  script side by side; `./run.sh web shots` makes store screenshots.

**Reasons to come back every day** (`20261226000000_daily.sql`, README steps 15 and 16; owner asked 2026-12-24)
- **SQL run by the owner** (step 15; checked 2026-12-24: the tables and
  functions exist on the live project), so missions and gear are on.
- **The push function is live as `rapid-task`** (checked 2026-12-24: right code,
  Verify JWT off). Supabase gave it a random name, which can't be changed, so
  the app (`PUSH_FUNCTION` in `lib/api.ts`) and the clock in the SQL file point
  at that name; a unit test checks they match. The folder is still
  `supabase/functions/push`.
- **The owner has to** run the short clock SQL given in chat (the same
  `cron.schedule` as in the daily file; running the whole file again also
  works), because the first run pointed the clock at `/push`. Not confirmed yet.
- Owner's words: missions must be things like "drink water, do pushups", **never
  "text someone"**. Keep it that way, and nothing about eating less, weight or
  looks (`lib/missions.ts`, 22 of them; a unit test checks the wording).
- Mission: one a day, +15 XP, on trust. Counts as an active day (streak, SQL
  `active_days`) and a path step (`my_adventure`, now defined in this file).
  Not part of the perfect-day bonus.
- Ghost gear (`lib/gear.ts`, `/ghost`, art in `PathArt.tsx`): fixed unlocks from
  counts of xp_events refs (`perfect:`, `boss:`, `crewgoal:`, `mission:`).
  **No random or paid boxes** (on purpose: 13+ audience, and it can count as
  gambling). `MiniGhost` shows next to names only for people wearing gear;
  `lib/ghosts.ts` loads them in batches.
- Phone reminders (web push). `push_claim()` picks who and marks it as sent:
  max 2 a day, 2 h apart, 8am–9pm local, after 10 quiet days only Sundays, no guilt
  wording. pg_cron calls the function every 10 min with a secret from
  `push_keys`; the function makes its own VAPID keys. Signing out removes the
  phone. The phone app still uses local notifications.
- The website can now be added to the Home Screen (`public/`, `tools/pwa.mjs`,
  run by the workflow). `sw.js` caches nothing, so there are no stale versions.
- Crew boss: the weekly crew goal (300 XP a member, +50 XP each at 3+ people)
  is now a giant boss with HP (`CREW_BOSSES` in `lib/games.ts`). Same rules, no
  SQL change.
- App numbers (`/stats`, moderators): active today / 7 days, came back the next
  day, 14 days, whether the reminder clock runs. Look here to see if a change
  helped.
- **A real push arrives on the owner's phone** (2026-12-27, "Send me a test"). That doesn't
  use pg_cron/pg_net (not in the test kit), so the automatic reminders still need one
  look: App numbers → "The clock last ran".
- Ideas that were left out on purpose: punishing missed days, paid mystery boxes.
- Tests: `db/test14-daily.sql`, `unit/daily.test.ts`, web `everyday.js`,
  `push-fn/run.sh`.

**The Phantom's path, new Track, less clutter** (same SQL file as community games; owner asked 2026-12-24)
- **SQL is in `20261225000000_community_games.sql`** (README step 14). The
  owner has run it (checked 2026-12-24: its functions exist on the live project).
- Track order: name + XP today + habits done, with the streak, rank and **XP
  circle** (`XpRing.tsx`) on the right; banners; the path; habits; Getting
  started; Friends today; This week. **Keep the path right above the habits**:
  you have to see the ghost move when you tap one.
- `lib/path.ts` (bosses, words, positions), `components/PhantomPath.tsx`
  (animated scene), `PathArt.tsx` (ghost, bosses; original art). Rules in SQL
  `my_adventure(p_since)`: 12 steps (habits + workouts + missions), the boss wakes up
  the next day, 100 XP that day beats it (+100 XP, win post, badges Boss
  Slayer / Final Form), 10 HP weaker each day down to 50 so nobody gets
  stuck. A win yesterday that nobody opened the app for still counts.
  Missing a day never costs anything (on purpose, 13+ audience: the pull is
  progress, not fear of losing).
- Bosses are bad habits (sleep, scrolling, excuses). None are about food,
  weight or looks; keep it that way.
- Steps move at once on a tap; the server's number replaces it a moment later.
- **Goals page removed** (owner asked). `goals`/`milestones` tables and
  people's goals are kept, the connector's goal tools still work, and the
  goal badges only show for people who already have them. **Today's secret
  removed**.
- Friends today is a small row of pills; nudges are their own banner near the
  top (`NudgeBanner`). Getting started shows only the next step until opened.
- My Plan is only the Gym / Diet / Looks buttons (its habits and goals lists
  copied Track).
- You tab: one stats card, everything else in drop-downs, and a **Settings**
  drop-down (reminders, share my wins, tutorial, privacy, sign
  out). Redo check-in is inside "Your check-in".
- Owner's direction: "almost addicting to bettering someone", easy to use,
  less clutter, and make money. **Payments are still paused** until an adult
  account holder is decided (see "Payments").
- Tests: `db/test13-boss.sql`, `unit/path.test.ts`, web `boss.js`.

**Community games** (`20261225000000_community_games.sql`, README step 14; owner asked 2026-12-24)
- **SQL run by the owner** (checked 2026-12-24). Not confirmed: redeploying
  `mcp` (it now leaves crew chats out of `read_community`).
- The owner picked all four: crews, wins feed, friend challenges, community
  challenge. They want the app "worth $29.99": treated as a quality bar. **No
  price was changed**; that needs its own decision.
- Community tab is now Chat / Wins / Crew (`?tab=crew` opens one directly).
  `components/ChatRoom.tsx` is the chat, shared by the public room and
  `/crew-chat`. Crew messages are rows in `messages` with `crew_id`, so the
  filter, slow mode, reports, moderators, bans and blocks all apply. **Any new
  query on `messages` for the public room must filter `crew_id is null`.**
- Crews: up to 8; under-18 or 18+, never mixed. Turning 18 takes someone out
  of an under-18 crew (`in_crew` closes the chat at once, `my_crew` removes
  them). The join code isn't readable from the table, only through `my_crew`.
  The +50 XP bonus needs 3 members (`CREW_MIN`).
- Wins are recorded by a trigger on `xp_events` (`xp_events_wins`); goal
  titles are never stored. Sharing off hides old wins too. What people already
  had when the SQL ran was recorded as hidden, so the feed starts empty.
- Friend challenges (`/challenges`): most XP, workouts or active days. The
  third was offered as "longest streak"; active days in the 7 days is fairer
  because an old streak would win on day one. Blocking ends a challenge.
- Community challenge: type rotates weekly, target = people active in the
  last 14 days (at least 3) × 3 workouts, 20 habits or 4 active days.
- Bonuses are paid when someone opens the page; last week is settled on the
  next visit too.
- Track: `components/ThisWeek.tsx`, one line per live challenge.
- If prizes come back: two friends could trade challenge wins (+100 XP each
  time), so review that XP, or leave it out of the prize boards.
- Not tested: live updates in crew chat on the real Supabase (there's no
  realtime server in the test kit). If they don't arrive, messages still show
  when the page is reopened.
- Tests: `db/test12-games.sql`, `unit/games.test.ts`, web `games.js`.

**Diet page trimmed** (no SQL; owner asked 2026-12-16)
- Removed from `src/app/diet.tsx`: "Why these numbers" (`macros.why`), "How
  to eat" (`diet.rules`), "Getting lean and vascular" (`leanNotes`) and "Easy
  swaps" (`diet.swaps`). The page is now the macro tiles + water, Food list,
  Meal ideas and the small notes at the bottom. Plans still store all of
  these fields (the connector's `get_my_plan` returns them).
- Kept on purpose: the bottom notes (teen "no crash diets or skipping
  meals", "talk to a doctor first"), plus, for lean/vascular goals only, the
  lean note that says never cut water, take water pills or use a sauna to
  "dry out" (safety; shown as one grey line).
- Locked screen text for diet no longer mentions swaps.

**Gym page trimmed** (no SQL; owner asked 2026-12-16)
- Removed: the lift tracker (Gym drop-down, the `/lifts` page,
  `src/lib/lifts.ts`, the lift lines in Your progress, `loadLifts`/`addLift`/
  `removeLift`), "How to run it" (the plan's `workoutNotes`) and "The
  science". The Gym page is now Today, Your progress (workouts + habits per
  week), Muscle ranks, Your week, The Phantom split.
- Data kept: the `lift_records` table and people's saved lifts are untouched
  (no SQL), and plans still store `workoutNotes` (the connector's
  `get_my_plan` returns them). To bring the tracker back, restore it from git.
- `liftsInRoutine`/`isWeighted` stay in `plan/workout.ts` (tests use them).
- Copy updated: the tour's Gym card ("…and your progress"), the Free plan
  perks, the lifts SQL "not run yet" message (now just routine editing).
- `web/looks.js` no longer depends on the weekday: on a rest day it picks
  a training day before "Finish workout".

**The Phantom split** (no SQL; owner asked 2026-12-16)
- The owner's own gym week as a ready-made routine anyone can switch to
  (owner chose "a routine anyone can pick" over "just my account").
  `src/lib/plan/splits.ts` (`PHANTOM_SPLIT`, `applySplit`, `leaveSplit`).
  Mon upper A + StairMaster, Tue legs & abs, Wed run + sauna, Thu upper B,
  Fri swim + sauna, Sat bodyweight/athletic + sprints, Sun rest.
- Gym page drop-down "The Phantom split": preview each day, "Switch to the
  Phantom split" (asks first). Saves to `check_ins.plan` like Edit; the old
  week and notes go in `plan.routine.previous`, and "Switch back to my old
  routine" restores them. Redoing the check-in replaces it like any edit.
  Free plan too (it's part of the gym routine).
- Changes from what the owner sent: **sauna is 10–15 min, not 30** (the
  app's sauna rule; 13+ audience), tricep pushdowns got 3 × 10–12 (no sets
  given), "hamstring leg raises" = hamstring curls (owner confirmed), rest
  times added, pull-ups on Saturday say "band or assisted until you can".
- People who told the check-in about an injury get a heads-up before
  switching (box jumps, sprints, running, heavy presses). On the split, My
  Plan's chips show "Phantom split" instead of the old workout chips.
- Matching fixes: `muscles.ts` now maps incline presses (chest), leg raises
  (abs), handstands (shoulders), Nordic curls; `workout.ts` GUESS maps curls
  and triceps before "incline"/"extension" (an incline curl was counted as
  chest).
- Tests: `unit/split.test.ts`, web `split.js`.
- Copy calls it "the week the Phantom Labs founder runs" (no name).

**Invite links** (`20261224000000_invites.sql`, README step 13; owner asked 2026-12-15)
- **SQL run by the owner** (step 13; checked 2026-12-24).
- `<website>/invite/<username>` (`src/app/invite/[username].tsx`, outside the
  guards). Signed out: saves the inviter on the device (`lib/invite.ts`),
  "Join" → sign-in (shows "@x invited you"). After the check-in, Track shows
  `InviteWelcome` ("Add friend" / "No thanks"). Signed in: the link page adds
  them right away.
- `accept_invite()`: makes an accepted friendship (sharing the link is the
  inviter's yes; blocks respected). XP +50 each only for a new account (made
  in the last 14 days, after the inviter's, with a check-in), once per
  account, max 10 rewarded invites per inviter. With plans on and no friends
  feature, it returns 'locked' (XP still counts, no friendship).
- Share: "Invite friends" on the You tab (with "N friends joined"), the
  Friends page, and Track's Friends today when you have no friends yet. Web
  uses the share sheet if there is one, else copies the link. The link uses
  the page's own address on the web; the phone app uses `WEBSITE_URL` in
  `lib/invite.ts` (**update it with the custom domain**).
- Tests: `db/test11-invites.sql`, web `invite.js`.

**Friends, safety, getting started and Gym drop-downs** (`20261223000000_friends_safety.sql`, README step 12; owner asked 2026-12-15)
- **Live:** the owner ran the SQL (step 12) and made themselves a
  moderator (2026-12-15), and posted the update in Community. `feature_ok()`
  treats a missing `has_feature` (plans.sql not run) as "allowed", so it
  works in Early access.
- Community posts max out at 500 characters (emoji count as 2). Keep update
  drafts for the owner well under that.
- Friends today on Track (`components/FriendsToday.tsx`, `friends_today()`):
  each friend's habits done today, 💪 if they worked out, their streak and
  🤝 days in a row you've both been active (`streak_together`). A **Nudge**
  button for friends with nothing done today (once a day per friend,
  `nudge_friend`). Nudges show as a banner on the friend's Track ("Got it"
  clears it). In-app only: the website can't send phone notifications.
  Gated by `ranks` like friends.
- Community: tap a message → 🔥 💪 😂 👻 reactions, Report, Block. Reaction
  chips with counts under messages (refreshed every 20 s). Hold still reports.
- Block (`blocks`, `block_user`): hides their messages (a RESTRICTIVE policy,
  so it survives plans.sql re-creating the messages policy), removes the
  friendship and stops new requests. Also on profiles; You → Blocked people
  to unblock.
- Moderators (`moderators`, `mod_queue`, `mod_act`, `community_bans`,
  `moderation_log`): You → Community reports (only shown to moderators).
  Remove / Keep / Ban; banned people can't post (trigger). README
  "Moderators" has the SQL to make someone one (never put a real username
  in the repo).
- Privacy policy at `/legal/privacy` (in a folder on purpose: a top-level
  `privacy` route became the screen signed-out visitors landed on). Linked on
  sign-in and the You tab. `SUPPORT_EMAIL` in it is empty: the owner needs a
  support email (not their personal one), and an adult should read it over
  before an App Store release.
- Getting started card on Track (`components/GettingStarted.tsx`,
  `lib/checklist.ts`): add a habit, check one off, finish a workout, add a
  friend, say hi in Community, ask the coach (flag set when a coach message
  is sent). Steps the plan lacks are skipped. Hide link; gone when done. No
  routine-editing mention.
- Gym page: every section is a drop-down (`components/Dropdown.tsx`), Today
  open by default, open state remembered while the app is open. The body
  map moved into Muscle ranks. New **Your progress** drop-down
  (`components/Charts.tsx`, `lib/charts.ts`): workouts per week (8 weeks),
  a line per lift logged on 2+ days, habits per week. Tap a bar/point to
  read it.
- Tests: `db/test10-friends-safety.sql`, `unit/progress.test.ts`, web
  `friends.js`; `looks.js` and `lifts.js` open the drop-downs first.

**App tour** (no SQL; owner asked 2026-12-15)
- `src/components/Tour.tsx` (mounted in the root layout next to
  Celebrations) + `src/lib/tour.ts` (the cards, `tourStepsFor(can)`,
  `startTour()`).
- First time someone is on a tab after their check-in: a pop-up, "Show me
  around" / "I'll explore on my own". Either answer marks it seen
  (AsyncStorage `phantom.tourSeen.<userId>`: once per account per device, so
  the 4 existing users see it once too, and again on a new phone).
- The tour: 7 cards (Track, My Plan, Ranks, Community, You, the coach
  button, Sunday check-in). Each card opens its tab behind a dimmed screen
  and points at the tab; the coach card rings the ghost button. Back, Next,
  Skip. Cards for features the person's plan lacks are skipped (Free sees 4).
- Replay: You tab → **App tutorial**.
- Doesn't mention routine editing (owner's rule) or any looks score.
- Tests: `unit/tour.test.ts`, web `tour.js`; the other web scripts dismiss
  the pop-up with a locator handler.
- Together with the Getting started card (above), this answers "helping
  new users find their way".

**Looks glow-up round** (no SQL; owner asked 2026-12-14)
- Check-in (`src/lib/checkIn.ts`, only when Looks is picked): how far they
  want to go, what they're willing to do (multi), tan now / want a tan, how
  their skin reacts to sun, vein color, hair color, eye color, scent vibe.
  Editable in the "Your looks profile" card (`LooksBits.tsx`).
- Looks page (`src/app/looks/index.tsx`): glow-up plan (`glowUpPlan` in
  `looks.ts`: 3/5/8 steps by effort, their picks first), Face check card,
  Colors and Scent tiles.
- `src/lib/colors.ts` + `looks/colors.tsx`: color theory season (undertone
  from veins, depth from sun reaction, hair, eyes) with best / basics / skip
  swatches, metal and outfits.
- `src/lib/scents.ts` + `looks/scent.tsx`: vanilla, bourbon & whiskey,
  tobacco, fresh (owner said no fruity): colognes, body washes, lotions.
- New Tan section (self-tanner only, no tanning beds; "burns easily" gets
  "self-tanner only"). Whiter eyes (Lumify etc., no daily Visine), pinker
  lips (scrub, Vaseline), whitening (strips and toothpastes) product lists.
- "Phantom pick" tag (`Product.pick`, sorted first): Based Body Works face
  wash, shampoo & conditioner, body wash; Manscaped Plow 2.0 and Lawn Mower
  5.0 Ultra. These are the owner's own favorites.
- Face check (a selfie sent to an AI) was part of this round; **removed 2026-12-24**.
- The workout "why swimming" note now says to swap a cardio day for laps
  (a pool doesn't force a swim session over their picked cardio).
- Tests: `unit/looks.test.ts`, coach-fn face tests, web `looks.js` (glow-up,
  colors, scent, face check with a mocked function); the other web scripts
  answer the new questions.
- Existing users redo the check-in to get the new looks questions (or fill
  them in through "Your looks profile" → Edit).
- Owner answered: their other favorite face wash is La Roche-Posay (both
  Effaclar gel and Toleriane are tagged Phantom picks).

**Diet and fitness, dialed in** (no SQL; owner asked 2026-12-14)
- Check-in (`src/lib/checkIn.ts`): weight is now typed exactly (or "Rather not
  say"), then height and body fat % ("Not sure" is fine). Typed answers are
  checked (`check` on a question; messages in `plan/macros.ts`).
  - New goals: "Build muscle & stay lean" and "Get lean & vascular"
    (`fitnessGoalOf` in `plan/answers.ts`).
  - Gym people are asked about a pool, sauna, StairMaster…; everyone is asked
    which cardio they like.
- `src/lib/plan/macros.ts`: calories, protein, carbs and fat with a reason for
  each. Calories = weight × 14–17.5 by training days and cardio, then a goal
  change (muscle +10%, lean bulk +5%, adult cut −10/−15%). Protein 0.8–1.1
  g/lb by goal (capped by lean mass if body fat is known; a BMI-27 reference
  weight if BMI > 30). Fat ≥ 25% of calories. Carbs are the rest.
  - Under 18: never a deficit (lean/fat goals eat at maintenance), and at
    least 2,000 calories.
  - The reasons never contain the weight (the connector can read the plan).
- `src/lib/plan/foods.ts`: the food list (protein, carbs, fats, fruit, veg)
  with macros per serving (USDA, rounded), filtered by diet and allergies.
  One day of meal ideas (owner said no Day A/B/C tabs) with "add this to hit
  your protein" top-ups. The shopping list is
  gone (old plans still have the field; it's no longer shown).
- Kiwi tip (2 kiwis an hour before bed; small study) in Fruit and sleep tips.
- Lean/vascular goals get `leanNotes`: no water cutting, diuretics or sauna
  "drying out".
- Workouts (`plan/workout.ts`): the cardio they like is placed on days off
  first, then after upper-body days (shred 4/week, lean bulk/fat/health 3,
  others 2). Running becomes biking for bad knees. Sauna 3× after training if
  their gym has one. "Why" notes explain reps, split, cardio, swimming and
  the sauna. `Cardio:` / `Sauna:` lines are extras: not editable, not lifts,
  not counted as muscles.
- Diet page (`src/app/diet.tsx`): macro tiles, a tabbed food list, one day
  of meal ideas with top-ups (the reasons, rules, lean notes and swaps were
  removed from the page on 2026-12-16). Plans
  without macros show "Redo my check-in".
- **Existing users must redo the check-in** (You tab → Redo check-in) to get
  macros and cardio. A community post draft was given to the owner.
- Tests: `tools/local-test/unit/diet.test.ts`; web scripts updated for the
  new questions.
- `supabase/functions/mcp/index.ts`: only the `get_my_plan` description
  changed (mentions macros and the food list). Redeploying `mcp` is optional.
- Owner asked about copying a YouTuber's (Just Merk / "Push On" app)
  workouts: told them we can't copy his programs or videos; the plan uses the
  same evidence-based principles instead, and people can type their own
  split and use Edit.

**Claude & ChatGPT connector** (`20261222000000_connector.sql`): built 2026-12-14, **removed 2026-12-24**.
Its SQL stays (harmless, and later files build on it). Restore from git if it's ever wanted.

**Routine editing** (`20261221000000_lifts.sql`)
- The lift tracker from this round was removed on 2026-12-16 (see above).
- So was its workout-editing chat, on 2026-12-24: `/workout` does that job now.

**Plans and 7-day free trial** (`20261220000000_plans.sql`)
- Free / Basic $5 / Plus $10 / Pro $15. The feature map is in `src/lib/access.ts`.
- The trial is `private_profiles.trial_ends_at`. A plan is changed by hand in
  the Table Editor until payments exist.
- Locked screens show `LockedScreen`; `/plans` is the plans page.
- **No payments yet.**

**Social round** (`20261219000000_social.sql`)
- Friends with a friends leaderboard.
- Weekly streak freeze.
- 22 badges (32 now; 2 goal ones are retired).
- Private progress photos with a before/after slider (physique 18+ only).
- Shareable weekly recap card.

**Earlier rounds**
- Auth (13+ only, enforced in the database).
- Scripted check-in → plan builder.
- Habits/goals/XP, 10 ranks, leaderboards.
- Community chat with filter and reports.
- Profile, photo proof for gym habits.
- My Plan: Gym with muscle ranks and a body map, Diet, and Looks with
  product picks.
- Weekly quests, the real AI coach (Edge Function), daily/Sunday reminders,
  celebrations.

## Right now (owner's priorities, 2026-12-14)

- **Real users:** four of the owner's friends use the live app (website).
  Treat the live data with care. Every migration must be safe on existing
  rows.
- **Goal:** get people using the app daily and building the habit.
  **Payments and prizes are paused** for a couple of weeks; don't build them
  unless asked.
- **Don't run `plans.sql` on the live project yet.** Without it the app is in
  "Early access" (`access.enabled = false`): everything is unlocked, with no
  trial banner and no locks.
  - If it was already run, extend everyone's trial instead:
    `update public.private_profiles set trial_ends_at = now() + interval '90 days';`
    and
    `alter table public.private_profiles alter column trial_ends_at set default now() + interval '90 days';`
- **iPhone app:** the owner is on iPhone. `eas.json`, the app icon/splash and
  the iOS settings are ready. `docs/IPHONE.md` is the step-by-step for the
  owner and a parent (Apple Developer account → `npx testflight` → TestFlight
  link for friends).
  - Not done yet: a signed build on a real iPhone (only the simulator one above). Check the first
    TestFlight build carefully.
  - After the first `npx testflight`, `app.json` gets an EAS project ID. Make
    sure it's committed.
- **Custom domain:** the owner wants one. The website workflow reads the base
  path from `actions/configure-pages`, so a custom domain set in Settings →
  Pages just works after a rebuild. `docs/DOMAIN.md` has the owner's steps.
  The domain hasn't been picked or bought yet. Once it's live (also update
  `WEBSITE_URL` in `src/lib/invite.ts`):
  - Update the website URL in `CLAUDE.md` and `README.md`.
  - Update Supabase Auth's Site URL.
- **Helping new users:** the app tour and the Getting started card are done.

## Privacy clean-up of the code history (2026-12-15)

- With the owner's OK, the history of `claude/stoic-cerf-gl2j4z` was
  rewritten (git filter-repo) and force-pushed: old sign-up placeholders
  with the owner's name/handle were replaced with "Phantom"/"og.phantom" in
  every commit, and `docs/screenshots` (which showed them, and the owner's
  age) was removed from all history. Every commit hash changed; the code
  itself is the same.
- Still open: the old branch `claude/happy-darwin-ulahgl` on GitHub has the
  pre-rewrite history (it shares no commits with the main branch). The owner
  agreed to delete it, but a coding session can't (it may only push to the
  main branch), so the owner deletes it on github.com → Branches → trash
  icon. After that, the owner asks GitHub Support to purge cached old
  commits (a request text was given in chat; it names no personal details).
- Don't add screenshots of real accounts to the repo; use test data.

## Not confirmed with the owner

- **Which SQL files has the owner actually run on the live Supabase?** The
  newest ones (plans, lifts) may not be run yet. Until they are, those
  features show "run the SQL file" messages and everything else works.
  Remind the owner:
  - Running `plans.sql` starts the 7-day trial clock for every existing
    account, the owner's included.
  - To give themselves Pro: Table Editor → `private_profiles` → `plan = pro`,
    `plan_expires_at` far in the future.
- **Tier split**: the current perks per tier (README → "Plans") are a first
  guess. The owner said they'd decide the exact split later.

## Next up (owner's ideas, not started)

**Before a public App Store release:** follow `docs/APPSTORE.md`.

**Paused (owner said a couple of weeks):**

**Payments**
- Phone apps must use Apple/Google in-app purchases; RevenueCat is the usual
  choice. The website can use Stripe.
- Stripe, Apple and Google accounts must be opened by an adult account holder.
  Check with the owner who that will be before building anything.
- When payments exist, set `private_profiles.plan` / `plan_expires_at` from a
  server webhook (Edge Function with the service role), never from the app.

**Monthly prizes**: a winner from each leaderboard (monthly, weekly, daily) gets
a prize (about $100 or shoes), and the owner is notified so they can contact
the winner.
- Discussed; not built. The owner hasn't answered the questions yet.
- Legal and safety points already explained (not legal advice):
  - Pick winners by skill (top XP), **not a random draw**. A random draw plus
    paid access can be an illegal lottery in the US.
  - Free users already count on the boards, so no purchase is necessary.
    Keep it that way.
  - Review a winner's proof photos before awarding, because of cheating.
  - Under-18 winners need a parent's permission.
  - The contest needs an adult running it and official rules.
  - Keep each prize under $600 a year per person (US tax forms above that).
- Questions waiting on the owner:
  - How are winners chosen?
  - What do daily/weekly/monthly mean? Current reading: the monthly #1, plus
    the best single week and the best single day of the month, so 3 winners.
  - Who's eligible (everyone, Free included; US only)?
  - How should the owner be notified: an admin screen in the app, or email
    (Resend needs an API key in Supabase secrets)?

**Other planned work**
- Blocking other apps until the push-ups are done (end of `docs/IPHONE.md`).
- Sign in with Apple/Google.

## Decisions (and why)

**Plans**
- Free = habits, the path and bosses, streak, badges, their own workouts, the
  Phantom split and muscle ranks. The owner asked for "the gym routine and habits",
  no AI, no community, no ranks.
- Free users still earn XP and appear on leaderboards; they just can't open
  them. That's fair, and it matters for prizes (no purchase necessary).
- Plan locks are enforced in SQL, so the UI isn't the only gate.

**Workouts**
- People own their week; nothing overwrites it (owner, 2026-12-24). This replaced the
  old rules that editing isn't advertised and that a new check-in replaces edits.

**Under-18s**
- No looks score, ever.
- No physique photos (also enforced in SQL).

**Placeholders and test data**: neutral examples only ("Phantom",
"og.phantom"). The owner doesn't want their own name in the app.

## Gotchas

- New SQL file → add a numbered README step, keep it idempotent, and add a
  `xxxMissing` friendly error in `api.ts`.
- `src/lib/access.ts` `FEATURE_PLAN` and SQL `feature_level()` must match.
- `Button` and `Chip` have `accessibilityRole="button"`; the web tests find
  them by role.
- On web, SVG `<Text>` needs an explicit `fontFamily`; the recap card does this.
- `web/looks.js` "detail shown" depends on the weekday: it expects today's
  workout to train chest. On a lower-body day it prints `false false`; not a
  bug. Worth making the test pick the muscle from today's workout.
