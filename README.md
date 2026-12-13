# Phantom Labs

A self-improvement app: an AI coach checks in on how you sleep, eat and train,
builds your starter habits and plan, and you earn XP for every habit and goal
you complete. Climb 10 ranks, compete on daily / weekly / monthly leaderboards,
and talk with the community.

Built with [Expo](https://expo.dev) (React Native), so one codebase runs on
iPhone, Android and the web.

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
| **Track** | Daily habits and goals. Tap a habit to complete it and earn XP; finish every habit for a perfect-day bonus. Goals have milestones. |
| **Plan** | Everything in one place: weekly workout routine, diet rules and sample day, habits, goals. |
| **Ranks** | Top 10 today, top 500 this week, top 500 this month, ranked by XP earned in that period. |
| **Community** | Group chat with a built-in filter (no slurs, no contact info, no links) and report/hide. |
| **You** | Your stats, rank ladder, check-in answers and recent activity. |

XP: easy habit 10, medium 20, hard 35, perfect day +25, goal milestone 50,
goal complete 200. The 10 ranks and their thresholds are in `src/lib/ranks.ts`.

## Project layout

```
src/app/            screens (Expo Router: every file is a route)
  sign-in.tsx       sign-in
  onboarding.tsx    first AI coach check-in
  check-in.tsx      redo the check-in later
  (tabs)/           the five tabs
src/components/     shared UI pieces and the coach chat
src/lib/            theme, ranks, XP/data store, coach logic, chat filter
```

## Prototype status: what's real and what isn't yet

This version saves everything **on the phone only**. To launch, these parts
need a backend (e.g. Supabase or Firebase):

- **Accounts**: real sign-in (email, Apple, Google) instead of the local form.
- **Leaderboards**: currently your XP vs. generated sample players.
- **Community chat**: currently local, with sample messages. Needs a real-time
  room plus server-side moderation and a way for people to review reports.
- **AI coach**: currently scripted questions and rule-based plans
  (`src/lib/coach.ts`). A real AI model should be called from the backend so
  the API key never ships inside the app.
- **XP anti-cheat**: XP must be checked on the server once leaderboards are
  real.
