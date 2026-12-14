# Phantom Labs

A self-improvement app: an AI coach checks in on how you sleep, eat and train,
builds your starter habits and plan, and you earn XP for every habit and goal
you complete. Climb 10 ranks, compete on daily / weekly / monthly leaderboards,
and talk with the community.

Built with [Expo](https://expo.dev) (React Native), so one codebase runs on
iPhone, Android and the web.

## Try it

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
| **My Plan** | Opens three pages built from the coach check-in, plus a summary of your habits and goals. **Gym**: a front/back body map where each muscle has its own rank, today's workout (finish it with a photo for +35 XP and muscle points), the weekly routine and the research behind it. **Diet**: protein and water targets, rules, 3 meal days, a shopping list and food swaps. **Looks**: your skin and hair profile, a morning/night skin routine for your skin type, sections for skin, sleep, food, eye area, mouth and lips, teeth, facial hair, hair and body, each tip linked to its study or guideline, top product picks per category (cleansers, moisturizers, sunscreen, acne, lips, teeth, shaving, hair, body), and a "skip these" list of harmful trends. |
| **Ranks** | Top 10 today, top 500 this week, top 500 this month, ranked by XP earned in that period. |
| **Community** | Group chat with a built-in filter (no swearing or slurs, no phone numbers, emails or links; social handles are fine) and hold-to-report. Tap anyone to see their profile. |
| **You** | Profile picture, bio (links allowed), stats, rank ladder, photo check-ins, weekly check-in history, check-in answers and recent activity. |

Also:

- **Phantom Coach button** on every screen (gold dot = quest waiting).
  **Just talk**: ask about sleep, gym, food, skin, focus, discipline,
  confidence, screen time or height and get research-backed "secrets" with
  their sources (`src/lib/coachTalk.ts`). It answers from a library, not a
  real AI yet. Messages about self-harm or eating disorders get crisis
  resources (988). **Quest**: one real-world challenge a week (mile run,
  hike, swim, bike ride…), picked by the server. 24 hours once started, one
  swap, photo needed, +105 XP.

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
  looks/              Looks page and its sections
  products/           top picks for one product category
src/components/       shared UI pieces, forms and the coach chat
src/lib/              theme, ranks, data store, coach logic, chat filter
  looks.ts            Looks tips, sources and product picks
  muscles.ts          which muscles each exercise trains, muscle ranks
  supabase.ts         Supabase client
  api.ts              every database / storage call
supabase/migrations/  the database: tables, security rules, XP logic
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
7. **Authentication → Sign In / Providers → Email**: "Confirm email" is on by
   default, so new accounts must click the link in their inbox before logging
   in. Turn it off while testing if you want instant sign-up. If you keep it
   on, set **Authentication → URL Configuration → Site URL** to wherever the
   link should land.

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
- Birthdays, habits, workouts, quests, XP history and proof photos are private to their owner.

### Not done yet

- **AI coach**: about 20 scripted questions (tap or type your own, with
  follow-ups) and a rule-based plan builder (`src/lib/coach.ts`,
  `src/lib/plan/`): exact exercises/sets/reps around injuries and equipment,
  3 meal days with a shopping list, swaps and a bedtime. Typed answers are
  matched by keywords, not understood like a real AI would. A real AI model should be called from a Supabase Edge
  Function so the API key never ships inside the app.
- **Photo checks**: proof photos are stored but not checked, so someone could
  photograph something else. An AI check on the server would close this.
- **Moderator tools**: reports are saved in `message_reports`; there's no
  screen yet to review them (use the Supabase table editor).
- **Leaderboard days/weeks/months** reset at midnight UTC.
- **Sign in with Apple / Google**: email + password only for now.
- **Subscriptions** (7-day free trial, then paid tiers): planned. Phone apps
  must use Apple / Google in-app purchases (e.g. via RevenueCat); the website
  can use Stripe.
- **AI photo feedback** (planned, $20 tier): the coach asks for face/body
  photos and gives a specific breakdown (skin, jawline, hair, physique…) with
  steps to improve. 18+ also get an overall 0–10 score with decimals, a
  "potential" score, and a looks rank using the app's own tier names (e.g.
  "Looks rank: Gold → potential Diamond"). Under-18s get the breakdown and
  steps, no overall number. Body photos 18+ only; photos deleted after
  analysis. Needs an AI model behind a Supabase Edge Function (key never in
  the app), and the provider must allow this use.

Photos and notifications work in Expo Go. The Sunday reminder needs the phone
app (browsers don't get it).
