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
| **Track** | Daily habits and goals. Tap a habit to complete it and earn XP; finish every habit for a perfect-day bonus. Gym and water habits need a camera photo as proof. A habit can only be checked/unchecked 3 times a day. Goals have milestones. |
| **Plan** | Everything in one place: weekly workout routine, diet rules and sample day, habits, goals. |
| **Ranks** | Top 10 today, top 500 this week, top 500 this month, ranked by XP earned in that period. |
| **Community** | Group chat with a built-in filter (no swearing or slurs, no phone numbers, emails or links; social handles are fine) and hold-to-report. Tap anyone to see their profile. |
| **You** | Profile picture, bio (links allowed), stats, rank ladder, photo check-ins, weekly check-in history, check-in answers and recent activity. |

Also:

- **13+ only.** Sign-up asks for a birthday; under-13s are blocked, and the
  block sticks on that device.
- **Sunday check-in.** A notification every Sunday at 6pm asks "How did this
  week go?" and opens a weekly review: your stats, how it felt, and whether to
  keep the plan, make it easier (drop habits), push harder (add a challenge) or
  redo the workout/diet plan. +50 XP, saved on your profile.

XP: easy habit 10, medium 20, hard 35, perfect day +25, goal milestone 50,
goal complete 200, weekly check-in 50. The 10 ranks and their thresholds are in `src/lib/ranks.ts`.

## Project layout

```
src/app/              screens (Expo Router: every file is a route)
  sign-in.tsx         create account / log in
  finish-profile.tsx  pick a username if sign-up couldn't finish
  onboarding.tsx      first AI coach check-in
  check-in.tsx        redo the check-in later
  (tabs)/             the five tabs
src/components/       shared UI pieces, forms and the coach chat
src/lib/              theme, ranks, data store, coach logic, chat filter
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
4. **Authentication → Sign In / Providers → Email**: "Confirm email" is on by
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
- Birthdays, habits, XP history and proof photos are private to their owner.

### Not done yet

- **AI coach**: still scripted questions and rule-based plans
  (`src/lib/coach.ts`). A real AI model should be called from a Supabase Edge
  Function so the API key never ships inside the app.
- **Photo checks**: proof photos are stored but not checked, so someone could
  photograph something else. An AI check on the server would close this.
- **Moderator tools**: reports are saved in `message_reports`; there's no
  screen yet to review them (use the Supabase table editor).
- **Leaderboard days/weeks/months** reset at midnight UTC.
- **Sign in with Apple / Google**: email + password only for now.

Photos and notifications work in Expo Go. The Sunday reminder needs the phone
app (browsers don't get it).
