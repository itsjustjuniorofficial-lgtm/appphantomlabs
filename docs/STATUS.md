# Status

_Last updated: 2026-12-29 (friend challenges built and tested here, **not pushed**: waiting for the owner). Update this
file at the end of every session: move finished work to "Done", record new decisions and open questions.
What came before friend challenges is in `docs/HISTORY.md` (not loaded automatically)._

## Friend challenges: the new app (2026-12-29)

- Owner's idea: friends join a group with a code, challenge each other (run 5 miles, 100 pull-ups) and see who gets
  the most XP. "we dont need the habit tracker loooks or workout or diet or community anymore". They saw four drawn
  screens and said **"Build it"**. They were promised real screens before anything goes live.
- **Nothing is pushed.** Two local commits are waiting: the all-black look (`9cb3f5b`) and this. Pushing puts both on the website
  friends use, so **ask first**. The order when they say yes:
  1. The owner runs `20261230000000_friend_challenges.sql` (README step 20). The old website keeps working after it.
  2. The owner puts the new `push/index.ts` into the `rapid-task` function.
  3. Push, check the deploy, and offer a short message for their friends (500 characters at most).
  Pushed before step 1, everyone who opens the website is stuck on "Groups aren't switched on yet".
- **The old app is gone from the code**: habits, workouts, diet, looks, public community, friends list, bosses, missions,
  ghost gear, badges, streaks, Lock In, wins, leaderboards, weekly quest, morning lock, plans, app tour. The last commit with all of
  it is `9cb3f5b`. No tables were dropped. XP from before counts for ranks, not for the group board.
- How it works: README → "What's in it". Rules live in the SQL (`settle_challenge` works XP out again from the logs every time).
- Kept: groups are the old `crews` tables, chat is `messages` with `crew_id`. The camera push-up counter is now a
  way to add to a push-up challenge.
- **To decide with the owner before launch:** under-18s and adults can't be in one group, so friends of 17 and 18 can't
  play together. Changing it means an adult could be in a private chat with a teen, so think it through with them.
- Not tested: live chat updates on the real Supabase (no realtime server in the test kit; the group itself refreshes every 15 s).

## Decisions

- **No AI, and nothing that chats back** (owner, 2026-12-24). `unit/store.test.ts` checks for it.
- **Nobody picks their own XP** (2026-12-29: "or they can cheat thier way thru"). Your own challenges always pay 50.
- **All black, nothing crazy** (2026-12-29): colors are in `src/lib/theme.ts`. Black, grays, and white for the thing to press
  (`onPrimary` is the text on it). Color is only for rank badges and errors.
- **Regimen**: the owner tried Phase 1 and said "i dont like it". Don't continue it. The preview is still at
  `<website>/regimen`; ask before taking it down. Details in `docs/REGIMEN.md`.
- **Stay away from** (owner agreed, 2026-12-27): the "-maxxing" word, rating faces or bodies, peptides, extreme diets, photo sharing
  between users, paid or random boxes. Nothing about food, weight or looks in a challenge.
- Original art only: no bat logo, movie names or quotes.
- Placeholders and test data are made up ("Phantom", "og.phantom"). The owner doesn't want their own name in the app.
- When the owner says to remove something, remove all of it.
- **Payments and prizes are paused.** Notes from when prizes were discussed are at the bottom.

## Waiting on the owner

- **Password reset emails** don't go out: Supabase needs an email account to send from (`docs/APPSTORE.md` step 1). They got stuck
  on Google's app password. Afterwards put the address in `SUPPORT_EMAIL` (`src/lib/contact.ts`).
- **TestFlight** with a parent (`docs/IPHONE.md`). After the first `npx testflight`, `app.json` gets an EAS project ID: commit it.
  Nothing has run on a real iPhone yet, only in the simulator.
- **Custom domain** (`docs/DOMAIN.md`). Not picked yet. Once it's live, update `WEBSITE_URL` in `src/lib/group.ts`, `CLAUDE.md`,
  `README.md` and Supabase Auth's Site URL.
- **Automatic reminders**: a test push arrived on their phone (2026-12-27), but nobody has checked App numbers → "The clock last ran".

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

## SQL on the live project

Steps 1 to 19 of the README are run (19 checked 2026-12-29), except `plans.sql` (step 9), which **must not be run**. Step 20 isn't run yet.

## Prizes, if they come back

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

## Gotchas

- New SQL file → add a numbered README step, keep it safe to run twice, and add a friendly "not switched on" error in `api.ts`.
- `PRESETS`, `OWN_XP` and the unsafe list in `src/lib/challenges.ts` must match the newest SQL (a unit test checks).
- `PUSH_FUNCTION` in `src/lib/api.ts` is `rapid-task`, a name Supabase picked. The clock in the daily SQL file points at it too.
- `Button` and `Chip` have `accessibilityRole="button"`; the web tests find them by role. On the web use `aria-selected`, not `accessibilityState`.
- On web, SVG `<Text>` needs an explicit `fontFamily`; the share card does this.
