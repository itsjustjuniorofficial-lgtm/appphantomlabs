# Local test kit

Tests the app against a real Postgres with every migration applied, without
touching the live Supabase project. It needs a Linux machine with root (a
Claude Code cloud session works), Node and the Playwright Chromium.

```bash
cd tools/local-test
./setup.sh            # once per machine: Postgres 16 + PostgREST into .bin/ (add --deno for the function tests)
```

| Command | What it checks |
| --- | --- |
| `./run.sh unit` | Pure TypeScript logic: plan builder, diet macros and food list, cardio, streaks, lifts and routine edits, looks (color season, scents, glow-up plan, tan tips, picks), the tour's cards, community games, the path and bosses, missions and gear (must match the SQL), reset links, Apple's age groups, what the AI notice says is sent, coach replies, chat filter. App code is bundled with React Native / Expo / Supabase stubbed out. |
| `./run.sh db` | Each `db/test*.sql` on a fresh database. The output lines say what to expect, e.g. `levels T F B P (3 0 1 2): 3 0 1 2`, or `(error):` followed by the error. |
| `./run.sh migrations-twice` | Every migration can be run again without failing. The owner re-runs files by hand, so this matters. |
| `./run.sh api` | supabase-js calls made the way `src/lib/api.ts` makes them, through PostgREST (row-level security, grants, RPCs). Ends with `ALL PASSED`. |
| `./run.sh web <name>` | Drives the real web build in Chromium: `daily`, `social`, `coach`, `looks`, `quest`, `plans`, `lifts`, `tour`, `friends`, `invite`, `split`, `games`, `boss`, `everyday`, `store` (terms, help, password reset, asking before AI). The others skip the first-time tour pop-up; `tour` tests it. Each prints `label: true …` lines (every value should be `true`) and ends with `ERRORS: none`. `daily` also expects two mocked 429/404 console errors, and `everyday` and `store` a mocked 404 and a 400. Every script that opens the coach also logs a 405: that's the app asking whether the coach is set up. Screenshots go to `out/`. |
| `./run.sh web-all [names]` | Every web script, six at a time, each with its own copy of the database. Prints a short summary; full output in `out/web-<name>.txt`. |
| `./run.sh web shots` | Not a test: makes App Store screenshots with made-up people (`out/store-*.png`, 1206 × 2622). |
| `coach-fn/run.sh` | The AI coach Edge Function under Deno, with Supabase auth and the Anthropic API mocked (no keys, no network). Covers chat and the face check (no-score filter, size limits, refunds). |
| `push-fn/run.sh` | The reminders Edge Function under Deno. The test plays the push services: it unlocks what was sent (checked against the RFC 8291 example), verifies the signature, and checks who may trigger a send. |
| `./run.sh stop` | Stops PostgREST and the web server. |

**`web` setup**
- Build the site first: `CI=1 EXPO_OFFLINE=1 npx expo export --platform web`
  and then `node tools/pwa.mjs` (`everyday` needs it), from the repo root.
- Playwright serves `dist/` on :8765 and sends Supabase traffic from the
  page to the local PostgREST on :3999, using a locally signed test JWT.
- Auth, storage and the coach function are mocked inside each script.

**How it fits together**
- `db/stubs.sql` stands in for the parts of Supabase the migrations expect:
  the `auth` schema, `auth.uid()` from JWT claims, storage tables, and the
  anon/authenticated/service_role roles.
- `db/reset.sh` rebuilds the `phantom` database from the stubs plus every
  file in `supabase/migrations/`.
- `api/pg.conf` uses a local-only JWT secret. It isn't a real credential.

**Rules for test data**
- Use made-up names and dates only. The repo is public.
- New feature → add a `db/` SQL test, and a `web/` script if it has a screen.
