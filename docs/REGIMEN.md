# Regimen: brief and plan

The owner's brief from 2026-12-29 is at the bottom, word for word. They also said "i do like 1 tho"
about an earlier mockup (heavy condensed capitals, cut corners, city at night), so night mode uses it.

**Status (2026-12-29): Phase 1 is built, at `<website>/regimen`. Waiting for the owner to test it
and say go before Phase 2.** They said "Start Phase 1" to the plan below, so all of it is agreed.

`regimen/home-design.html` is the first mockup of the home screen (it uses system fonts).

## Agreed

- **Where:** inside this app, at a separate preview address, until the owner says switch. The live
  app doesn't link to it, and nothing in the live app changed.
- **Tech:** Expo and Supabase, not Next.js as the brief says, because the website, sign-in,
  reminders and the iPhone build already work here.
- **The preview keeps everything on the phone** (AsyncStorage `regimen.preview.v1`). No account, no
  SQL, nothing sent. The database comes with crews in Phase 2.
- **Discipline Score:** the average of the last 14 days that count. A day is 0 to 100 (Routine 60, Lock In
  20 for 25 minutes, Debrief 20), so a missed day costs about 7. Rest days and Alibis are left out,
  and today only counts once it helps. New members start at 0. 50 points keep a streak alive.
- **Card stock:** earned by holding a score, never taken away: Bone 40 for 7 days, Eggshell 55 for
  14, Embossed 70 for 30, Black 80 for 60, Obsidian 90 for 100.
- **Night** starts at local sunset, worked out from the phone's time zone (no location permission).
  Days turn over at 4am. The Debrief opens at 8pm. Sunday is the rest day unless changed (two at most).

## How it's built (`src/regimen`)

- `rules.ts` (score, streak, Alibis, stock, what to do now), `sun.ts` (sunset), `state.ts` (saved
  state and `act`), `copy.ts` (every word), `sample.ts` (the made-up member and people).
- `look.ts`: colors, fonts and heading sizes. `parts/`: `Shell` (page), `controls`, `Card`, `Scene`
  (skyline, rooftop, rain), `Tower` (one window per minute). `screens/`: one file per screen;
  `src/app/regimen/` only points at them.
- Fonts are cut-down copies in `assets/fonts` (open licenses, `LICENSES.txt`); they have no "№", so write "No.".
  Card papers are drawn by `tools/regimen/cards.py`.
- **Settings → Preview tools** pretends it's 7:02, 14:10, 22:41 or the next morning, and tries on cards.
  Take these out before this becomes the real app.
- The honest line, targets and own habits go through `helpFor` (988). When it shows, the Debrief ends gently, with no jokes.
- Tests: `unit/regimen.test.ts`, web `regimen.js`.

## Phases

1. **Done:** day and night, joining, Routine, Lock In, Debrief, score and card.
2. Crews, chat, voice notes, Duels, Pacts, Signals.
3. Live voice rooms, push notifications, Cases, sounds and polish.

After each phase: stop, tell the owner how to test it, and wait.

## Settle before Phases 2 and 3

- 13+ audience: under-18 and 18+ stay apart in crews, chat, voice notes and voice rooms, like crews today.
- Photos between users: on 2026-12-27 the owner agreed to stay away from this. The brief asks for
  photos in crew chat and as proof. Ask which one stands before building it.
- Any new free text (the honest line, chat, targets) goes through `helpFor` (988) and the filter.
- Live voice needs a LiveKit account, opened by an adult. Its secret goes only into Supabase, never into chat or the code.
- What happens to the current gym, diet, looks, boss path, gear, push-ups and XP. Delete nothing without asking.

## The brief

> Build a mobile-first social app for habits, focus and goals. Working title: REGIMEN.
>
> CONCEPT
> Imagine it was designed by two people: an obsessive 1980s Manhattan banker with a perfect morning routine, and a masked vigilante who trains while the city sleeps. By day the app is precise, vain and immaculate. By night it is dark, silent and mission-driven. It should feel like a private members' club for disciplined people, not a wellness app. Use original names, art and copy only: no film or comic characters, logos or quotes.
>
> DAILY LOOP (this is the core of the app)
> 1. MORNING, "The Routine": habits appear one at a time, full screen, as a ritual. Swipe to complete. Under 60 seconds.
> 2. DAY, "Lock In": a full-screen focus timer (25/50/90 min or custom), solo or with friends. Leaving early is logged and visible to your crew.
> 3. NIGHT, "Debrief": review the day, write one honest line, set tomorrow's 3 targets. Under 60 seconds.
> The home screen always shows one thing: what to do right now.
>
> GAMIFICATION
> - Discipline Score, 0-100, based on the last 14 days, so one bad day hurts but doesn't ruin you.
> - Your profile is a business card. As you rank up, the paper stock, engraving and finish improve: Standard, Bone, Eggshell, Embossed, Black, Obsidian. Friends can lay their cards side by side and compare. Make this the most beautiful thing in the app.
> - Streaks, with 2 "Alibis" a month that excuse a missed day.
> - Long-term goals are "Cases": broken into milestones, with habits and focus hours linked as evidence.
>
> FRIENDS AND CHALLENGES
> - Crews of 2-8 people, joined by invite link.
> - Duel: 1v1 over 1, 7 or 30 days on a habit, focus hours or custom goal.
> - Pact: the whole crew must hit the target or everyone fails.
> - The Signal: call out a friend with a challenge. Their screen goes dark, a beam of light hits, and they have 24 hours to accept.
> - Proof by photo, completed timer or a friend's vouch. Stakes are points, or a harmless forfeit both sides agree to.
>
> TALKING
> - Crew chat with text, photos, reactions and voice notes.
> - Live voice rooms. In a Lock In room, mics mute during focus and open automatically on breaks.
> - Wins, misses and challenges post into the chat so there is always something to talk about.
> - Include block, report, mute and leave crew.
>
> VISUAL DIRECTION
> - Day: bone #F2EEE4, ink #161616, a rare touch of oxblood #7A1420. Engraved serif headings, thin rules, huge margins, letterpress texture. Like expensive stationery.
> - Night: black #08090B, gunmetal #1B1F26, pale signal light #F2DC8C. Condensed capitals, rain, fog, hard shadows, a single light source. Like a rooftop at 3am.
> - Day changes to night at local sunset with a slow, cinematic transition. Users can also lock either mode.
> - Motion is slow and weighty. Subtle haptics and sound: paper, a pen click, distant rain, a low hum.
> - Avoid: neon, purple gradients, glassmorphism, emoji, confetti, cartoon badges, generic dashboard cards, blood or gore.
>
> VOICE
> Cold, precise, dry and slightly funny. Never cheesy.
> - Routine done: "Impeccable."
> - Missed workout: "You skipped legs. People noticed."
> - Beaten in a duel: "Their card is nicer than yours now."
> - Rest day: "Even the city sleeps."
> Be hard on excuses, never on bodies, weight or worth. Rest days are part of the system and never cost points.
>
> NOTIFICATIONS
> At most 3 a day, at times the user picks. Prioritize ones from real friends.
>
> TECH
> Next.js, TypeScript, Tailwind and Supabase (auth, database, realtime, storage), with LiveKit for voice. Installable as a PWA with push notifications. Row-level security on all user data. Keyboard accessible, readable contrast, respects reduced motion.
>
> BUILD ORDER
> Phase 1: design system, onboarding (pick 3 habits, get your card), Routine, Lock In, Debrief, score and business card.
> Phase 2: crews, chat, voice notes, Duels, Pacts, Signals.
> Phase 3: live voice rooms, push notifications, Cases, sounds and polish.
> Start with Phase 1 only. Use realistic sample data so every screen looks alive. Before coding, show me your plan and the home screen design in both day and night modes. After each phase, stop, tell me how to test it, and wait for my go-ahead.
