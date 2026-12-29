# Regimen: brief and plan

The owner's brief from 2026-12-29 is at the bottom, word for word. They also said "i do like 1 tho"
about an earlier mockup (heavy condensed capitals, cut corners, city at night), so night mode uses it.

**Status: plan and home design shown, waiting for the owner's go-ahead. No app code yet.**

`regimen/home-design.html` is the home screen in both modes (one skyline: engraved by day, one lamp
at night). It falls back to system fonts there; the real ones are Libre Caslon Display and Text,
Cormorant SC (card), Big Shoulders Display and Barlow, all from `@expo-google-fonts`.
Add `?mode=day` or `?mode=night` to see one without the sunset.

## Proposed, not agreed yet

- **Where:** inside this app, same accounts, at a separate preview address until the owner says
  switch. The live app stays as it is for the people using it.
- **Tech:** Expo and Supabase, not Next.js as the brief says. The website, sign-in, reminders and
  the iPhone build already work here, and a Next.js site would need separate work to become an iPhone app.
- **Discipline Score:** each of the last 14 days is worth 0 to 100 (Routine 60, Lock In 20,
  Debrief 20) and the score is the average, so a fully missed day costs at most about 7 points.
  Rest days and Alibis are left out of the average.
- **Card stock:** earned by holding a score, never taken away: Standard at the start, Bone 40 for
  7 days, Eggshell 55 for 14, Embossed 70 for 30, Black 80 for 60, Obsidian 90 for 100.
- **Night** starts at local sunset, worked out from the phone's time zone, so no location permission.

## Phase 1

1. Design system: day and night colors, type, buttons, paper and rain, sunset change, reduced motion.
2. Onboarding: pick 3 habits, get your card.
3. The Routine: one habit per screen, swipe (or a button) to complete.
4. Lock In: 25/50/90 or custom, solo. Leaving early is logged.
5. Debrief: today, one honest line, 3 targets for tomorrow.
6. Score and the business card, all six stocks, with sample people.

Then stop, tell the owner how to test it, and wait.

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
