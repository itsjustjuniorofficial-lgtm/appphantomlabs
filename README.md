# Phantom Labs

A self-improvement app: an AI coach checks in on how you sleep, eat and train,
builds your starter habits and plan, and you earn XP for every habit
you complete, walk a path and fight bosses. Climb 10 ranks, compete on daily / weekly / monthly leaderboards,
and talk with the community.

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

| Tab | What it does |
| --- | --- |
| **Track** | Your XP circle, the Phantom's path (see below) and your own daily habits (nothing is added for you), with one small daily mission on top. Tap a habit to complete it and earn XP; finish every habit for a perfect-day bonus. Habits can require a camera photo as proof. A habit can only be checked/unchecked 3 times a day. Hold a habit to edit or delete it. |
| **My Plan** | Opens three pages built from the coach check-in. **Gym** (each part is a drop-down; Today starts open): a front/back body map where each muscle has its own rank, today's workout (finish it with a photo for +35 XP and muscle points), **Your progress** charts (workouts per week, habits per week), the weekly routine, **The Phantom split** (the founder's own week, ready-made: 4 lifting days, run/swim + sauna days, Sunday off; anyone can switch to it and back), and **Edit**, a chat with the Phantom Coach that swaps, adds or removes exercises (also opened by telling the coach "I want to change my workout routine"). **Diet**: exact daily calories, protein, carbs and fat from your typed weight (plus height and body fat if known) and goal; water; a food list (proteins like 90/10 vs 80/20 beef, chicken and steak cuts, carbs, healthy fats, fruit, veg) with the macros per serving; and a day of meal ideas with what to add to hit your protein. The Gym plan also adds the cardio you like (StairMaster, running, swimming…) and the sauna if your gym has one. **Looks**: your looks profile (skin, hair, how far you want to go, what you're willing to do, sun, colors, scent), a glow-up plan in order, a morning/night skin routine for your skin type, **Your colors** (color theory: your season, best colors, basics and colors to skip, from your vein color, sun reaction, hair and eyes), **Your scent** (vanilla, bourbon & whiskey, tobacco or fresh: a matching cologne, body wash and lotion), a **Face check** (send a selfie; the AI coach says what's working and what to work on, never a score; the photo isn't saved), sections for skin, tan (self-tanner, no sun damage), sleep, food, eye area (whiter eyes), mouth and lips (pinker lips), teeth (whitening), facial hair, hair and body, each tip linked to its study or guideline, product picks per category with the team's favorites marked "Phantom pick" (Based Body Works, La Roche-Posay, Manscaped), and a "skip these" list of harmful trends. |
| **Ranks** | Top 10 today, top 500 this week, top 500 this month, ranked by XP earned in that period. |
| **Community** | Group chat with a built-in filter (no swearing or slurs, no phone numbers, emails or links; social handles are fine) and emoji reactions (🔥 💪 😂 👻). Tap a message to react, report it or block the person; hold to report. Tap anyone to see their profile. |
| **You** | Profile picture, bio (links allowed), stats, rank ladder, photo check-ins, weekly check-in history, check-in answers and recent activity, each in a drop-down. Settings has reminders, connected apps, privacy and sign out. |

Also:

- **App tour**: the first time someone lands in the app (after their
  check-in), a pop-up asks "Show me around" or "I'll explore on my own". The
  tour is one card per tab (and the coach button), each pointing at its tab
  while that tab is open behind it. Shown once per account on each device;
  replay it from the You tab → **App tutorial** (`src/components/Tour.tsx`,
  `src/lib/tour.ts`).
- **Phantom Coach button** on every tab but Community (gold dot = quest waiting).
  **Just talk**: a real AI coach (Claude, through the `coach` Supabase Edge
  Function) that knows your plan, bedtime, today's workout, habits, goals,
  rank and streak. 20 AI messages per person per day; the topic chips
  (sleep, gym, food, skin, focus…) answer instantly from a free library of
  research-backed "secrets" with sources (`src/lib/coachTalk.ts`), and the
  library also answers if the AI is off or the day's messages are used up.
  Messages about self-harm or eating disorders always get crisis resources
  (988) on the phone and never go to the AI. **Quest**: one real-world
  challenge a week (mile run, hike, swim, bike ride…), picked by the server.
  24 hours once started, one swap, photo needed, +105 XP.
- **Daily mission** (Track): one small thing a day, the same for everyone
  (drink a glass of water, 10 push-ups, a 10-minute walk…), +15 XP, one step on
  the path, and it keeps your streak. Swap it if you can't do that one today
  (`src/lib/missions.ts`).
- **Ghost gear** (tap the pill on the path, or You → Gear): 18 hats, face
  gear, capes, auras and trails, unlocked by perfect days, bosses, crew bosses
  and missions. The unlocks are fixed and visible: no luck, and nothing for
  sale. Your ghost shows next to your name in chat, crews, wins, leaderboards
  and on your profile (`src/lib/gear.ts`, drawn in `src/components/PathArt.tsx`).
- **Phone reminders** (website; You → Settings → Reminders): one a day if
  habits are left, plus friend nudges, challenges, friend requests and a boss
  waking up. At most 2 a day, only 8am to 9pm where the person is, and after 10
  quiet days only on Sundays. iPhones need the website on the Home Screen first;
  the page shows how.
- **The Phantom's path** (Track): every habit, workout or mission moves your ghost
  one step. After 12 steps you reach a boss (a bad habit like The Snoozer or
  Doomscroll), which wakes up the next day. Earn 100 XP in one day to beat
  it: +100 XP and a new path. Miss a day and nothing is lost; the boss gets
  10 XP weaker each day, down to 50. The server keeps score.
- **Daily streak** 🔥 on the Track screen: days in a row you did at least
  one habit, workout or quest, with a nudge when today isn't done yet.
  **Streak freeze** ❄️: one a week (Mon–Sun) saves a single missed day, so one
  bad day doesn't wipe a long streak.
- **Friends**: add people by username, accept requests, and race them on a
  friends-only leaderboard (Ranks → Friends) that shows their weekly XP and
  streak. Friends see nothing else about you. **Friends today** on Track:
  what each friend did today, their streak and 🤝 days in a row you've both
  been active; **Nudge** a friend who hasn't done anything yet (once a day;
  they see it on their Track screen, and on their phone if they turned reminders
  on).
- **Invite friends** (You tab, Friends page, and Track when you have no
  friends yet): shares `<website>/invite/<username>` (on a computer it copies
  it). Opening the link signed out leads to sign-up; after the check-in,
  Track asks "Add @them as a friend?" (+50 XP each for a new account, up to
  10 per inviter). Signed in, the link page adds them right away.
- **Getting started** card on Track: add a habit, check one off, finish a
  workout, add a friend, say hi in Community, ask the coach. Goes away when
  it's done or hidden.
- **Safety**: block anyone (tap their message, or their profile; You →
  Blocked people to undo), moderators (see [Moderators](#moderators)), and a
  privacy policy page (`/legal/privacy`, linked on sign-in and the You tab).
- **Crews** (Community → Crew): teams of up to 8 with a private chat, a
  giant boss to beat together every week (300 HP per member, every XP is a hit;
  with 3 or more people everyone gets +50 XP)
  and a crew leaderboard. Join with a 6-character code or from the open list.
  A crew is under-18 or 18+, never mixed; turning 18 takes you out of an
  under-18 crew. Someone a leader removes can't rejoin.
- **Wins** (Community → Wins): new ranks, badges, beaten bosses and won
  challenges are posted for you, and people react. You tab → Settings →
  **Share my wins** turns it off.
- **Friend challenges** (Friends → ⚡): 7 days, most XP, workouts or active
  days. Winner +100 XP, draw +40 each, up to 3 at a time.
- **Community challenge**: one shared goal a week, sized to how many people
  are active. Everyone who helps gets +50 XP when it's reached.
- **Badges**: 28 to unlock, plus 2 old goal badges for people who have them (7-day streak, first quest, 100 workouts, Gold
  rank…), worked out by the server so they can't be faked. Shown on your
  profile and on other people's.
- **Progress photos** (You → Progress): a private timeline with a
  before/after slider. Only you can see them. Body photos are 18+ only; under
  18s get face and outfit photos.
- **Weekly recap card** (You → My week, and after the Sunday check-in): an
  image of your last 7 days (XP, streak, habits, workouts, badges, rank) to
  share or save. Never shows weight or photos.
- **Celebrations**: confetti and a buzz for a perfect day (every habit done),
  every new rank and every new badge.
- **Daily reminder** at a time you pick (You tab), with a different line each
  day of the week. Phone app only.
- **Claude & ChatGPT connector** (free): connect Phantom Labs to Claude or
  ChatGPT and talk to your account: "what's left today?", "I read my 10 pages,
  check it off", "let's do my Sunday check-in". See
  [Connect to Claude or ChatGPT](#connect-to-claude-or-chatgpt).

- **13+ only.** Sign-up asks for a birthday; under-13s are blocked, and the
  block sticks on that device.
- **Sunday check-in.** A notification every Sunday at 6pm asks "How did this
  week go?" and opens a weekly review: your stats, how it felt, and whether to
  keep the plan, make it easier (drop habits), push harder (add a challenge) or
  redo the workout/diet plan. +50 XP, saved on your profile.

XP: easy habit 10, medium 20, hard 35, perfect day +25, goal milestone 50
(first 3 a day), goal complete 200 (goals at least 2 days old), weekly
check-in 50. Limits: 15 habits at a time and 10 new a day; 5 active goals,
5 new a week, 8 milestones each. Logged workout 35 (one a day, photo needed).
Weekly quest 105 (photo needed). Crew goal 50, community challenge 50,
friend challenge won 100 (draw 40), boss beaten 100. Goals can only be used
through the Claude & ChatGPT connector now; the app no longer has a page for them.
The 10 ranks (Iron, Bronze, Silver, Gold, Platinum, Emerald, Diamond, Master,
Grandmaster, Phantom) and their thresholds are in `src/lib/ranks.ts`; each has
its own badge (`src/components/RankIcon.tsx`).

Muscle ranks (`src/lib/muscles.ts`): every logged workout gives the muscles it
mainly trains +10 points and helper muscles +4. Muscles climb the same 10 ranks
at 1, 20, 50, 90, 140, 200, 280, 380, 500 and 650 points.

## Project layout

```
src/app/              screens (Expo Router: every file is a route)
  sign-in.tsx         create account / log in
  finish-profile.tsx  pick a username if sign-up couldn't finish
  onboarding.tsx      first AI coach check-in
  check-in.tsx        redo the check-in later
  (tabs)/             the five tabs
  gym.tsx, diet.tsx   My Plan pages
  edit-routine.tsx    edit your workouts by chatting with the coach
  plans.tsx           Free / Basic / Plus / Pro and the free trial
  looks/              Looks page and its sections
  products/           top picks for one product category
  friends.tsx         add friends, requests, your crew
  progress.tsx        private progress photos + before/after slider
  recap.tsx           shareable weekly recap card
  connected-apps.tsx  connect Claude / ChatGPT, see and disconnect AI apps
  oauth/consent.tsx   "Log in with Phantom Labs" page AI apps send people to
src/components/       shared UI pieces, forms and the coach chat
src/lib/              theme, ranks, data store, coach logic, chat filter
  looks.ts            Looks tips, sources, product picks and the glow-up plan
  colors.ts           Color theory: season and swatches from the looks answers
  scents.ts           Scent profiles: matching cologne, body wash and lotion
  muscles.ts          which muscles each exercise trains, muscle ranks
  badges.ts           every badge: name, icon, how to unlock
  dates.ts            day keys and the streak (with the weekly freeze)
  supabase.ts         Supabase client
  api.ts              every database / storage call
supabase/migrations/  the database: tables, security rules, XP logic
supabase/functions/   server code: coach (the AI coach), mcp (the Claude / ChatGPT connector)
tools/local-test/     local database + browser tests (see its README)
CLAUDE.md, docs/      notes for AI coding sessions: rules, status, next steps
```

## Backend (Supabase)

The app talks to the Supabase project set in `src/lib/supabase.ts` (override
with `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_KEY`). Only the
**publishable** key goes in the app. Never put the `service_role` / secret key
in the app or share it.

### One-time setup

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
   and click **Run**. It adds the weekly coach quests.
7. New query again: paste `supabase/migrations/20261218000000_coach_ai.sql`
   and click **Run**. It adds the daily AI message allowance.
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
   and click **Run**. It adds the connector to the plans (free) and the
   "via AI" label on chat messages. The app works the same until it's run.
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
   hidden, and Community chat works as before. If you use the
   Claude & ChatGPT connector, also redeploy the `mcp` function, so it leaves
   crew chats out when it reads Community.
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
17. **AI coach** (optional; without it the coach answers from its library):
   1. Get an Anthropic API key at console.anthropic.com (**API Keys**). Keep
      it secret: never put it in the app, the website or a chat.
   2. Supabase dashboard → **Edge Functions** → **Secrets**: add
      `ANTHROPIC_API_KEY` with the key as its value.
   3. **Edge Functions** → **Deploy a new function** → **Via Editor**, name it
      `coach`, paste all of `supabase/functions/coach/index.ts`, and deploy.
   4. When `index.ts` changes (like the face check update), open the `coach`
      function, replace all its code with the new file and deploy again.
   5. Optional secrets: `COACH_DAILY_LIMIT` (messages per person per day,
      default 20) and `COACH_MODEL` (default `claude-opus-5-5`).
   Cost: roughly 1–3 cents per AI message with the default model, so up to
   about 50 cents a day for someone who uses all 20. `COACH_MODEL=claude-haiku-5-5`
   is far cheaper (a few hundredths of a cent per message) but less sharp.
   Set a monthly spend limit in the Anthropic console either way.
18. **Authentication → Sign In / Providers → Email**: "Confirm email" is on by
   default, so new accounts must click the link in their inbox before logging
   in. Turn it off while testing if you want instant sign-up. If you keep it
   on, set **Authentication → URL Configuration → Site URL** to wherever the
   link should land.
19. **Claude & ChatGPT connector** (optional): see
   [Connect to Claude or ChatGPT](#connect-to-claude-or-chatgpt).

### Moderators

Moderators see reported Community messages (You tab → **Community reports**)
and can remove a message, keep it (it shows again), or stop someone from
posting (and let them post again later). To make someone a moderator, after
step 12: **SQL Editor** → New query → paste this with their username → **Run**:

```sql
insert into public.moderators (user_id)
select id from public.profiles where username = 'their_username';
```

To remove one: `delete from public.moderators where user_id = (select id from public.profiles where username = 'their_username');`

Moderators also get **App numbers** on the You tab: how many people were
active today and this week, how many came back the next day, and new accounts per
day. Totals only, no names.

### Plans

| Plan | Price | What it adds |
| --- | --- | --- |
| Free | $0 | Habits, the Phantom's path and bosses, streak, badges, the gym routine (with editing and the Phantom split) and muscle ranks, the Claude & ChatGPT connector |
| Basic | $5/mo | Ranks and friends, community, diet plan, Looks guide, quests, progress photos, weekly recap |
| Plus | $10/mo | The AI coach (20 messages a day), product picks |
| Pro | $15/mo | AI photo feedback (when it's built), new features first |

New accounts get a 7-day free trial with everything unlocked. Free accounts
still earn XP and still count on the leaderboards; they just can't open them.

What each plan unlocks is set in three places that must match:
`feature_level` (the real lock; latest version in
`supabase/migrations/20261222000000_connector.sql`), `FEATURE_PLAN` / `PLANS`
in `src/lib/access.ts` (what the app shows) and `FEATURE_LEVEL` in
`supabase/functions/mcp/index.ts` (what the connector shows).

**Give someone a plan by hand** (a friend, a tester, a prize): Supabase →
**Table Editor** → `private_profiles` → find their row (the `id` matches
`profiles.id`) → set `plan` to `basic`, `plus` or `pro` and `plan_expires_at`
to the date it should end. Set `trial_ends_at` to extend someone's trial.
Nobody can change these from the app.

### How cheating is stopped

- XP is only ever written by database functions; the app can't add XP or edit
  its total directly.
- Habits can be checked/unchecked 3 times per day, only for today, and gym /
  water habits need a photo that was really uploaded to your own folder.
- Chat messages and bios are filtered on the server too (the same rules as in
  the app), there's a slow mode (5 messages per 30 seconds), and a message
  reported by 3 different people is hidden for everyone.
- Workouts can be logged once a day, only for today, with a photo, and only
  with real muscle names.
- Daily missions pay once a day and at least 6 hours apart, so changing the
  phone's date doesn't help. They're on trust (no photo), which is why they pay
  little.
- Ghost gear is checked by the server before it can be worn.
- Phone reminders: a phone's address can only be a real Apple, Google,
  Mozilla or Microsoft push address (checked in the database and in the
  function), nobody can read it through the app, and only the database's clock,
  with its own secret, can start a send.
- Quests are picked by the server, last 24 hours, allow one swap, and pay
  once a week with a real photo.
- Birthdays, habits, workouts, quests, XP history, proof photos and progress
  photos are private to their owner.
- Friend requests only go through database functions (30 a day, 200 friends
  max); friends see each other's weekly XP and streak, nobody else does.
- Plans are checked by the database, not just hidden in the app: without the
  right plan you can't read or post in Community, open the leaderboards, send
  friend requests, start quests, add progress photos or use AI messages.
- Streaks and badges are counted by the server from what you actually did.
  Progress photos: 3 a day, dated today, in your own folder; body photos are
  refused for under-18s by the database, not just hidden in the app.
- The Claude / ChatGPT connector logs in as the person and goes through the
  same database rules as the app (never the secret key). It refuses habits
  that need a photo, only works with today's date, and chat messages and habit
  check-offs made through it are stamped "via AI" by the database.
- The AI coach checks who's asking, reads their age from the database (so the
  under-18 rules can't be skipped), and spends one of their daily messages
  before calling the AI; only the Edge Function can touch that counter, and
  failed calls are refunded.

### Connect to Claude or ChatGPT

The connector (`supabase/functions/mcp`) is an MCP server: Claude, ChatGPT and
other AI apps that support custom MCP connectors can use it to read and change
someone's Phantom Labs account while they chat. People log in with their normal
Phantom Labs account through Supabase's OAuth server, and every call runs as
them, so all the rules above still apply. It's free for everyone for now: to
charge for it, change `connector` in `feature_level`
(`supabase/migrations/20261222000000_connector.sql`), `FEATURE_PLAN` in
`src/lib/access.ts` and `FEATURE_LEVEL` in `supabase/functions/mcp/index.ts`.

What it can do: read today (habits, streak, rank, workout, goals, quest), habits,
goals, the plan (diet and Looks only on Basic and up), progress, badges,
leaderboards, friends, Community and public profiles; add, edit, remove and
check off habits; add and edit goals and milestones; the Sunday check-in; friend
requests; posting and reporting in Community. Anything that needs a photo
(photo habits, workouts, quests, progress photos) stays in the phone app. It
never sees passwords, emails, weight or photos; it's told the person's first
name, username and age (so the AI follows the under-18 rules).

**One-time setup** (Supabase dashboard; the names of these settings may differ
a little, as Supabase's OAuth server is new):

1. Run `supabase/migrations/20261222000000_connector.sql` (step 11 above).
2. **Authentication → OAuth Server**: turn it on, turn on **dynamic client
   registration** (Claude and ChatGPT register themselves), and set the
   **authorization path / consent page** to the website's consent page:
   `https://itsjustjuniorofficial-lgtm.github.io/appphantomlabs/oauth/consent`.
   The website must be rebuilt with this code first (it's built from the
   branches listed in `.github/workflows/website.yml`).
3. **Edge Functions → Deploy a new function → Via Editor**: name it `mcp`, paste
   all of `supabase/functions/mcp/index.ts`, and deploy. Then open the
   function's settings and turn **off** "Verify JWT" / "Enforce JWT
   verification" (AI apps must reach it before they're logged in; the function
   checks every login itself). With the Supabase CLI,
   `supabase functions deploy mcp` does both, using `supabase/config.toml`.
4. Test it: `npx @modelcontextprotocol/inspector`, choose **Streamable HTTP**,
   enter `https://accpgpaaidjbnftfgcrf.supabase.co/functions/v1/mcp`, connect
   and log in. Then try it in Claude.

**Adding it** (also shown in the app: You tab → Connect Claude or ChatGPT):

- **Claude** (every plan; Free accounts can add one custom connector):
  Customize → Connectors → + Add → Add custom connector, paste the address
  above, then Connect and log in.
- **ChatGPT**: turn on Developer mode, create a connector with the address
  above and OAuth, then log in. Check OpenAI's current help pages for where
  these settings are and which ChatGPT plans allow connectors that can make
  changes.

People can see and disconnect connected AI apps in the app (You tab → Connect
Claude or ChatGPT). Messages posted through it show "via AI" in Community.

### Not done yet

- **Check-in**: about 20 scripted questions (tap or type your own, with
  follow-ups) and a rule-based plan builder (`src/lib/coach.ts`,
  `src/lib/plan/`): exact exercises/sets/reps around injuries and equipment,
  cardio, daily macros, a food list, meal ideas, swaps and a bedtime. Typed check-in
  answers are matched by keywords; only "Just talk" uses the real AI so far.
- **Photo checks**: proof photos are stored but not checked, so someone could
  photograph something else. An AI check on the server would close this.
- **Moderator tools**: reports are saved in `message_reports`; there's no
  screen yet to review them (use the Supabase table editor).
- **Leaderboard days/weeks/months** reset at midnight UTC.
- **Sign in with Apple / Google**: email + password only for now.
- **Taking payments**: the trial, the plans page and every lock work, but
  there's no way to pay yet (the buttons say "Coming soon"). Phone apps must
  use Apple / Google in-app purchases (e.g. via RevenueCat); the website can
  use Stripe. Until then you can give someone a plan by hand (see "Plans").
- **Connector, still to check**: the ChatGPT steps. Listing it in the Claude and ChatGPT
  directories needs a privacy policy, a support contact and a review.
- **Body photo feedback** (planned): the face check is done (Looks → Face
  check: strengths and what to work on, no score for anyone, photo not saved).
  A physique version would be 18+ only, also with no score.

Photos, haptics and notifications work in Expo Go. The Sunday and daily
reminders need the phone app (browsers don't get them).
