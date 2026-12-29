# Phantom Labs: notes for AI coding sessions

Read this first. It is loaded automatically into every Claude Code session.
`docs/STATUS.md` (imported at the bottom) says what's done, what's in progress
and what's waiting on the owner. **Update `docs/STATUS.md` before you end a
session** so the next one can pick up where you left off.

@AGENTS.md

## What this is

Phantom Labs is a self-improvement and glow-up app for teens and young
adults (13+). A short check-in builds a personal plan (diet, looks, sleep, and
suggested workouts); people make their own workout week. You earn XP for habits, goals, workouts and weekly quests; climb
10 ranks; compete on leaderboards; and chat with the community. There's
**no AI and no coach to chat with**; the Phantom Coach only counts push-ups. See `README.md` for the full feature list and
the owner's Supabase setup steps.

- Stack: Expo SDK 58, React Native 0.88, Expo Router (`src/app`), TypeScript.
  Backend: Supabase (Postgres + RLS, Storage, one Edge Function: `push`).
- Website (the live build people use today): https://itsjustjuniorofficial-lgtm.github.io/appphantomlabs/
  It rebuilds on every push to the working branch (`.github/workflows/website.yml`).
  iPhone: `eas.json` is set up, `docs/IPHONE.md` has the TestFlight steps and
  `docs/APPSTORE.md` the App Store ones (`node tools/release-check.mjs` lists what's missing),
  but only a simulator build has been made (it opens fine), none on a real iPhone. Four of the owner's friends use the
  live app, so treat live data with care.
- The owner isn't a programmer. Explain things in plain words, give exact
  click-by-click steps for anything they do in the Supabase dashboard, and
  ask before big product decisions.

## Hard rules

**Secrets**
- Only the **publishable** Supabase key goes in the app (`src/lib/supabase.ts`).
- Never ask for, accept or store the `service_role` key or any API key.
  - If the owner starts pasting a key into chat, stop them.

**Privacy**
- **The repo is public.** Never commit the owner's real name, birthday, age,
  email or other personal details: not in code, tests, placeholders, docs or
  commit messages. Use made-up test data.
- Never send the owner's personal details to an outside service.
- Don't create accounts or write data on the live Supabase project without
  asking. Test locally (see "Testing" below).

**Git**
- Work on branch `claude/stoic-cerf-gl2j4z` (the website deploys from it).
- Don't open pull requests unless asked.
- Never force-push or rewrite history without explicit permission.
- End commit messages with the attribution lines your session's instructions
  give you.
- Don't put AI model names in commits or code comments.

**Content safety (13+ audience)**
- No harmful looks trends: no mewing-as-surgery claims, bone smashing,
  extreme dieting, steroids, SARMs or peptides, and no rating faces. Say "glow up" or
  "lock in", never the "-maxxing" word (owner, 2026-12-27). `README.md` and `src/lib/looks.ts` keep
  a "skip these" list.
- Crisis and self-harm messages in Community get the 988 Suicide & Crisis
  Lifeline (`helpFor` in `src/lib/safety.ts`; only the person who typed it sees it).
  Any new place to type free text to the app needs it too.
- Body/physique photos are 18+ only, and the database enforces it.
- Under-18s never get a looks score or number.
- The minimum age is 13, enforced in `create_profile`.

## How the code fits together

- `src/lib/store.tsx`: the one app-wide store (`useStore()`). It loads
  everything with `api.loadMyData` and exposes the actions.
- `src/lib/api.ts`: every Supabase call. Each feature has a `xxxMissing(error)`
  helper that turns "table doesn't exist" into "run the X SQL file (see the
  README)", so the app keeps working before the owner runs new SQL.
- **No AI in the app** (owner's call, 2026-12-24: "remove all of it"). No AI company
  gets anything; `unit/store.test.ts` checks the code for it.
- `src/lib/plan/`: rule-based plan builder; `workout.ts` holds the exercise
  `LIBRARY` and the muscle-group lists. `custom.ts` is for the
  workouts people make (`/workout`). **`plan.workout` is the person's own week:
  nothing may overwrite it** (`rebuildPlan` keeps it); the built week is only a
  suggestion, worked out when the Gym page opens (`suggestedWeek`).
- `src/lib/pushups.ts` (counting and the morning lock's hours), `RepCamera.web.tsx`
  (camera + face finder), `WakeLock.tsx`: wake-up push-ups. **Keep
  `@mediapipe/tasks-vision` at 0.10.21**: from 1.0 on it reports usage to Google,
  and the app promises nothing is sent (`tools/pwa.mjs` stops the build if it does).
- `src/lib/checkIn.ts` + `CheckInForm.tsx`: the check-in, one plain question at a
  time (6 questions, plus gym, diet and sleep parts asked on their own pages).
- `src/lib/access.ts`: plans and features. `FEATURE_PLAN` **must match**
  `feature_level()` (latest in `supabase/migrations/20261222000000_connector.sql`).
- `supabase/functions/push/index.ts`: phone reminders for the website. Who gets
  one and when is decided in SQL (`push_claim()`); the function only words and
  sends them. `src/lib/push.ts` and `public/sw.js` are the browser side.
- App Store rules the code already follows, keep them: no prices or plan names on
  phones (`SHOWS_PLANS` in `src/lib/access.ts`), no "coming soon" screens, delete account,
  report and block. `.github/workflows/iphone-check.yml` builds the real iPhone
  app and starts it in a simulator when the native setup changes.
- `src/lib/gear.ts` must match `gear_items` in the daily SQL file, and `BOSSES`
  in `push/index.ts` must match `src/lib/path.ts` (a unit test checks both).
- Screens behind a plan use the pattern
  `can(f) ? <XUnlocked/> : <LockedScreen feature=… />` (see `src/components/Locked.tsx`).
- `src/regimen/` and `src/app/regimen/`: the redesign, a preview at `/regimen` that nothing links to and that
  keeps everything on the phone. Built in phases, each waiting for the owner's go-ahead: read `docs/REGIMEN.md` first.
- Badges are computed by `badges_of()` in SQL and listed in `src/lib/badges.ts`.

**Database rules**
- Migrations live in `supabase/migrations/`, one numbered file per feature
  round.
- The owner runs each file by hand in the SQL Editor (README "One-time setup").
  So every file must be safe to run twice (`if not exists`, `drop … if exists`),
  and each new file needs a numbered README step.
- XP is only written by `security definer` functions (`award_xp`). Clients
  can't insert XP.
- Every table has RLS. Grants are explicit; newer Supabase projects grant
  nothing by default.
- Plan locks are enforced in the database (RLS / triggers raising
  `locked:<feature>`), not just hidden in the UI.

**Lint rules** (`react-hooks`) that keep coming up:
- No `setState` inside `useEffect` (compare during render instead).
- No reading `ref.current` during render.
- No reassigning variables after render.

## Before you say something is done

```bash
npx tsc --noEmit
CI=1 EXPO_OFFLINE=1 npx expo lint
CI=1 EXPO_OFFLINE=1 npx expo export --platform web   # the website build must succeed
node tools/pwa.mjs                                   # adds the Home Screen tags, like the website workflow does
```

Then test the change locally with `tools/local-test` (see its README). There
are unit tests, SQL tests against a real Postgres, supabase-js through
PostgREST, and Playwright drives of the real web build. Add a test for new
behavior.

After pushing, check the website deploy:

```bash
gh api "repos/itsjustjuniorofficial-lgtm/appphantomlabs/actions/runs?head_sha=$(git rev-parse HEAD)" --jq '.workflow_runs[0] | "\(.status) \(.conclusion)"'
```

@docs/STATUS.md
