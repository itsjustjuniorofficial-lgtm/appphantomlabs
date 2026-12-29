# Phantom Labs: notes for AI coding sessions

Read this first. It is loaded automatically into every Claude Code session.
`docs/STATUS.md` (imported at the bottom) says what's done, what's in progress
and what's waiting on the owner. **Update `docs/STATUS.md` before you end a
session** so the next one can pick up where you left off.

@AGENTS.md

## What this is

Phantom Labs is an app for teens and young adults (13+) where friends challenge each other. You join a
group with a friend's code (up to 8 people), send challenges like 100 pull-ups or run 5 miles, add what you
did, and friends vote if it's legit. Most XP this week is on top, and there are 10 ranks to climb. Tabs:
Group, Challenges, Chat, You. There's **no AI and nothing that chats back**. It was a habit, workout and looks
app until 2026-12-29 (`docs/HISTORY.md`; last commit with all of it: `9cb3f5b`). See `README.md` for the full
feature list and the owner's Supabase setup steps.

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
  "lock in", never the "-maxxing" word (owner, 2026-12-27).
- Crisis and self-harm messages get the 988 Suicide & Crisis
  Lifeline (`helpFor` in `src/lib/safety.ts`; only the person who typed it sees it).
  Any new place to type free text to the app needs it too (`unit/safety.test.ts` lists them).
- No challenge may be about skipping food or sleep, losing weight, drinking or getting hurt: `isUnsafe` in
  `src/lib/challenges.ts` and `challenge_unsafe()` in SQL refuse them.
- No looks scores, and no photos shared between people except profile pictures.
- Under-18s and adults are never in the same group (the owner may decide otherwise, see STATUS).
- The minimum age is 13, enforced in `create_profile`.

## How the code fits together

- `src/lib/store.tsx`: the one app-wide store (`useStore()`): you, your XP and your group (`group` is null until
  you're in one, and `_layout.tsx` only opens the tabs then). `useLiveGroup()` refreshes it every 15 s on open screens.
- `src/lib/api.ts`: every Supabase call. `missing()` turns "table doesn't exist" into "aren't switched on yet, run the newest
  SQL file", so the app says what's wrong before the owner runs new SQL.
- `src/lib/challenges.ts`: the 16 ready-made challenges, amounts, what's refused, and the words on cards. `PRESETS`, `OWN_XP` and the refused
  list **must match** the newest SQL (`unit/challenges.test.ts` checks).
- `src/lib/group.ts`: codes, the message people send friends, links (`/join/<code>`), and the shapes `my_group()` returns.
- SQL: groups are the `crews` tables, challenges are `group_challenges` + `group_logs` + `group_votes`.
  `settle_challenge()` is the only thing that gives challenge XP, worked out again from the logs each time.
- `src/lib/pushups.ts`, `RepCamera.web.tsx` (camera + face finder), `/challenge/count`: counting push-ups for a challenge. The owner says it
  "work amazing": leave `DOWN`/`UP` alone. **Keep `@mediapipe/tasks-vision` at 0.10.21**: from 1.0 on it reports usage to Google,
  and the app promises nothing is sent (`tools/pwa.mjs` stops the build if it does).
- `src/components/ui.tsx` and `src/lib/theme.ts`: all black, white for the thing to press, no other colors except ranks and errors.
- `supabase/functions/push/index.ts`: phone reminders for the website. Who gets
  one and when is decided in SQL (`push_claim()`); the function only words and
  sends them. `src/lib/push.ts` and `public/sw.js` are the browser side.
- App Store rules the code already follows, keep them: no prices, no "coming soon" screens, delete account,
  report and block. `.github/workflows/iphone-check.yml` builds the real iPhone
  app and starts it in a simulator when the native setup changes.
- `src/regimen/` and `src/app/regimen/`: a redesign the owner didn't like. A preview at `/regimen` that nothing links to. Don't build on it.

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
- `plans.sql` is from the old app and must not be run on the live project.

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
