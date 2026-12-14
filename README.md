# Phantom Labs

A self-improvement app: an AI coach checks in on how you sleep, eat and train,
builds your starter habits and plan, and you earn XP for every habit and goal
you complete. Climb 10 ranks, compete on daily / weekly / monthly leaderboards,
and talk with the community.

Built with [Expo](https://expo.dev) (React Native), so one codebase runs on
iPhone, Android and the web.

## Try it

On iPhone: see [docs/IPHONE.md](docs/IPHONE.md) (TestFlight, no Mac needed).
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
| **Track** | Your own daily habits and goals (nothing is added for you). Tap a habit to complete it and earn XP; finish every habit for a perfect-day bonus. Habits can require a camera photo as proof. A habit can only be checked/unchecked 3 times a day. Hold a habit or goal to edit or delete it. Goals have milestones. |
| **My Plan** | Opens three pages built from the coach check-in, plus a summary of your habits and goals. **Gym**: a front/back body map where each muscle has its own rank, today's workout (finish it with a photo for +35 XP and muscle points), the weekly routine and the research behind it, a **lift tracker** (starting weight and PRs for each weighted lift in your routine), and **Edit**, a chat with the Phantom Coach that swaps, adds or removes exercises (also opened by telling the coach "I want to change my workout routine"). **Diet**: protein and water targets, rules, 3 meal days, a shopping list and food swaps. **Looks**: your skin and hair profile, a morning/night skin routine for your skin type, sections for skin, sleep, food, eye area, mouth and lips, teeth, facial hair, hair and body, each tip linked to its study or guideline, top product picks per category (cleansers, moisturizers, sunscreen, acne, lips, teeth, shaving, hair, body), and a "skip these" list of harmful trends. |
| **Ranks** | Top 10 today, top 500 this week, top 500 this month, ranked by XP earned in that period. |
| **Community** | Group chat with a built-in filter (no swearing or slurs, no phone numbers, emails or links; social handles are fine) and hold-to-report. Tap anyone to see their profile. |
| **You** | Profile picture, bio (links allowed), stats, rank ladder, photo check-ins, weekly check-in history, check-in answers and recent activity. |

Also:

- **Phantom Coach button** on every screen (gold dot = quest waiting).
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
- **Daily streak** 🔥 on the Track screen: days in a row you did at least
  one habit, workout or quest, with a nudge when today isn't done yet.
  **Streak freeze** ❄️: one a week (Mon–Sun) saves a single missed day, so one
  bad day doesn't wipe a long streak.
- **Friends**: add people by username, accept requests, and race them on a
  friends-only leaderboard (Ranks → Friends) that shows their weekly XP and
  streak. Friends see nothing else about you.
- **Badges**: 22 to unlock (7-day streak, first quest, 100 workouts, Gold
  rank…), worked out by the server so they can't be faked. Shown on your
  profile and on other people's.
- **Progress photos** (You → Progress): a private timeline with a
  before/after slider. Only you can see them. Body photos are 18+ only; under
  18s get face and outfit photos.
- **Weekly recap card** (You → My week, and after the Sunday check-in): an
  image of your last 7 days (XP, streak, habits, workouts, badges, rank) to
  share or save. Never shows weight or photos.
- **Today's secret**: one research-backed tip a day on the Track screen.
- **Celebrations**: confetti and a buzz for a perfect day (every habit done),
  every new rank and every new badge.
- **Daily reminder** at a time you pick (You tab), with a different line each
  day of the week. Phone app only.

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
Weekly quest 105 (photo needed).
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
  lifts.tsx           one lift: starting weight, PR, history
  edit-routine.tsx    edit your workouts by chatting with the coach
  plans.tsx           Free / Basic / Plus / Pro and the free trial
  looks/              Looks page and its sections
  products/           top picks for one product category
  friends.tsx         add friends, requests, your crew
  progress.tsx        private progress photos + before/after slider
  recap.tsx           shareable weekly recap card
src/components/       shared UI pieces, forms and the coach chat
src/lib/              theme, ranks, data store, coach logic, chat filter
  looks.ts            Looks tips, sources and product picks
  muscles.ts          which muscles each exercise trains, muscle ranks
  badges.ts           every badge: name, icon, how to unlock
  dates.ts            day keys and the streak (with the weekly freeze)
  supabase.ts         Supabase client
  api.ts              every database / storage call
supabase/migrations/  the database: tables, security rules, XP logic
supabase/functions/   server code: coach (the AI coach)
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
   click **Run**. It adds the lift tracker and lets people edit their own
   workout routine. Until it's run, those two say so and the rest works.
11. **AI coach** (optional; without it the coach answers from its library):
   1. Get an Anthropic API key at console.anthropic.com (**API Keys**). Keep
      it secret: never put it in the app, the website or a chat.
   2. Supabase dashboard → **Edge Functions** → **Secrets**: add
      `ANTHROPIC_API_KEY` with the key as its value.
   3. **Edge Functions** → **Deploy a new function** → **Via Editor**, name it
      `coach`, paste all of `supabase/functions/coach/index.ts`, and deploy.
   4. Optional secrets: `COACH_DAILY_LIMIT` (messages per person per day,
      default 20) and `COACH_MODEL` (default `claude-opus-5-5`).
   Cost: roughly 1–3 cents per AI message with the default model, so up to
   about 50 cents a day for someone who uses all 20. `COACH_MODEL=claude-haiku-5-5`
   is far cheaper (a few hundredths of a cent per message) but less sharp.
   Set a monthly spend limit in the Anthropic console either way.
12. **Authentication → Sign In / Providers → Email**: "Confirm email" is on by
   default, so new accounts must click the link in their inbox before logging
   in. Turn it off while testing if you want instant sign-up. If you keep it
   on, set **Authentication → URL Configuration → Site URL** to wherever the
   link should land.

### Plans

| Plan | Price | What it adds |
| --- | --- | --- |
| Free | $0 | Habits, goals, streak, badges, the gym routine (with lift tracker and editing) and muscle ranks |
| Basic | $5/mo | Ranks and friends, community, diet plan, Looks guide, quests, progress photos, weekly recap |
| Plus | $10/mo | The AI coach (20 messages a day), product picks |
| Pro | $15/mo | AI photo feedback (when it's built), new features first |

New accounts get a 7-day free trial with everything unlocked. Free accounts
still earn XP and still count on the leaderboards; they just can't open them.

What each plan unlocks is set in two places that must match:
`feature_level` in `supabase/migrations/20261220000000_plans.sql` (the real
lock) and `FEATURE_PLAN` / `PLANS` in `src/lib/access.ts` (what the app shows).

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
- The AI coach checks who's asking, reads their age from the database (so the
  under-18 rules can't be skipped), and spends one of their daily messages
  before calling the AI; only the Edge Function can touch that counter, and
  failed calls are refunded.

### Not done yet

- **Check-in**: about 20 scripted questions (tap or type your own, with
  follow-ups) and a rule-based plan builder (`src/lib/coach.ts`,
  `src/lib/plan/`): exact exercises/sets/reps around injuries and equipment,
  3 meal days with a shopping list, swaps and a bedtime. Typed check-in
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
- **AI photo feedback** (planned, Pro tier): the coach asks for face/body
  photos and gives a specific breakdown (skin, jawline, hair, physique…) with
  steps to improve. 18+ also get an overall 0–10 score with decimals, a
  "potential" score, and a looks rank using the app's own tier names (e.g.
  "Looks rank: Gold → potential Diamond"). Under-18s get the breakdown and
  steps, no overall number. Body photos 18+ only; photos deleted after
  analysis. Needs an AI model behind a Supabase Edge Function (key never in
  the app), and the provider must allow this use.

Photos, haptics and notifications work in Expo Go. The Sunday and daily
reminders need the phone app (browsers don't get them).
