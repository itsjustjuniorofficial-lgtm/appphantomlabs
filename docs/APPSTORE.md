# Putting Phantom Labs on the App Store

Do [IPHONE.md](IPHONE.md) first: it gets the app onto phones through TestFlight.
This page is what comes after. "Parent" means the adult who owns the Apple
Developer account.

Run `node tools/release-check.mjs` any time to see what's still missing.

## The order

| # | Step | Who | Time |
| --- | --- | --- | --- |
| 1 | App email, and password emails | You | 15 min |
| 2 | TestFlight ([IPHONE.md](IPHONE.md)) | Parent + you | About 1 hour, plus Apple's approval |
| 3 | Use it for a week or two with friends | You | |
| 4 | Turn on Apple's age check | Parent, then Claude | 10 min |
| 5 | Read the terms and privacy policy | Parent | 20 min |
| 6 | Fill in the App Store page | Parent + you | 1 hour |
| 7 | Submit | Parent | Apple usually answers in a day or two |

## 1. App email, and password emails

Apple needs a way for people to reach you, and "Forgot password" can't send
anything yet: Supabase's built-in mailer only writes to the project's own team.
One free Gmail account fixes both.

1. Make a **new** Gmail for the app (like `phantomlabs.help@…`). Don't use a
   personal one: everyone will see it.
2. In that Google account: **Security** → turn on **2-Step Verification**. Then
   search the settings for **App passwords** and make one called "Supabase".
   Google shows 16 letters.
3. Supabase dashboard → **Authentication** → **Emails** → **SMTP Settings** →
   turn on custom SMTP:
   - Sender email: the new Gmail. Sender name: `Phantom Labs`
   - Host: `smtp.gmail.com` · Port: `465`
   - Username: the new Gmail · Password: the 16 letters

   Type the password only there. Never paste it into a chat or a file.
4. **Authentication** → **URL Configuration**: Site URL is the website, and
   Redirect URLs has the website's address with `/**` at the end.
5. Test it: website → Log in → type your email → **Forgot password?** → open the
   link → pick a new password.
6. Tell Claude the new address, so it goes in the app (`src/lib/contact.ts`).

## 4. Turn on Apple's age check

Texas makes apps check the age group on new Apple Accounts, and Apple says
California and other states are coming. The app already has the code. It needs
Apple's permission:

1. Parent: https://developer.apple.com/account → **Certificates, Identifiers &
   Profiles** → **Identifiers** → `com.phantomlabs.app` → tick **Declared Age
   Range** → **Save**.
2. Tell Claude it's done. Claude adds this to `ios` in `app.json`, and you build
   again with `npx testflight`:
   ```json
   "entitlements": { "com.apple.developer.declared-age-range": true }
   ```

Do them in that order: a build with the line but without the tick fails.

These laws are new and still changing. For an app with teens and a chat, it's
worth an hour with a lawyer before launch. Apple's page:
https://developer.apple.com/support/age-assurance/

## 6. The App Store page

In App Store Connect → your app.

**Name** (30 max): `Phantom Labs` (if taken: `Phantom Labs: Habits & XP`)

**Subtitle** (30 max): `Habits, XP and boss fights`

**Category**: Health & Fitness. Second: Lifestyle.

**Promotional text** (170 max):

> Do your habits, move your ghost, beat the boss. A daily mission, a plan built around you, and a crew that keeps you going.

**Keywords** (100 max):

```
habit tracker,self improvement,glow up,gym,workout,routine,streak,goals,skincare,motivation,sleep
```

**Description**:

```
Phantom Labs turns getting better into a game.

Every habit you check off moves your ghost down the path. At the end there's a boss: The Snoozer, Doomscroll, The Excuse Ogre. Have a strong day and you beat it.

A PLAN BUILT AROUND YOU
Answer a few questions and get a gym routine, food ideas, a sleep plan and a skin and hair routine that fit your goals, your equipment and your schedule.

A REASON TO COME BACK
• One small mission a day, like a glass of water or 10 push-ups
• 10 ranks to climb and 28 badges
• 18 pieces of gear for your ghost, earned and never sold
• A weekly streak freeze, because everyone has an off day

BETTER WITH FRIENDS
• Crews of up to 8 that take down a giant boss every week
• Friend challenges and leaderboards
• A community that celebrates wins

MADE TO BE HEALTHY
No looks scores. No crash diets. No shame for missing a day. Teens get extra safety rules, and skin and hair tips name the research behind them.

Phantom Labs is for ages 13 and up. It gives general information, not medical advice. Talk to a doctor before starting a new workout or diet.
```

**Support URL**: `https://itsjustjuniorofficial-lgtm.github.io/appphantomlabs/legal/support`

**Privacy Policy URL**: `https://itsjustjuniorofficial-lgtm.github.io/appphantomlabs/legal/privacy`

(Change both if you get your own domain.)

**Screenshots**: `tools/local-test/run.sh web shots` makes six at the size Apple
asks for (1206 × 2622), with made-up data. Better: retake the same screens on a
real iPhone 17 or 16 Pro with a made-up account. Never show a real person's.

### Age rating questions

Answer honestly; these match the app as it is. The names may differ a little.

| Question | Answer |
| --- | --- |
| Messaging and chat | Yes |
| User-generated content | Yes |
| Social media features (a feed people react to) | Yes |
| Health or wellness topics | Yes |
| Medical or treatment information | Infrequent |
| Violence, weapons, sexual content, nudity, drugs, horror, bad language | None |
| Gambling, contests, loot boxes | None |
| Ads | No |
| Open web browsing | No |

Expect **13+**. If Apple's answer is higher, keep it.

### App privacy

Everything is **linked to the person**, used for **App Functionality** only, and
**not** used for tracking.

| Kind | What |
| --- | --- |
| Contact info | Name, email address |
| Health & fitness | Health (height, weight, injuries), fitness (workouts) |
| User content | Photos, messages, other (habits, goals, check-ins, coach chat) |
| Identifiers | User ID |
| Other data | Birthday |

### Notes for the reviewer

Make a new account in the app for Apple: a made-up name, 18+ birthday, finish the
check-in, add three habits. Put its email and password in **App Review
Information** → **Sign-in required**. Then paste this in **Notes**:

```
Phantom Labs is a habit and fitness app with a small community, for ages 13+.

Community safety: messages go through a filter before they post. Tap any message to report it or block the person. Moderators review reports in the app and can remove messages and ban people. Rules: Community → Rules, and Terms of use on the sign-up screen.

Account deletion: You tab → Settings → Delete account.

AI coach: off until the person agrees. The first time, a card names the AI company (Anthropic) and lists what is sent. It can be turned off in You → Settings.

No purchases: everything in this version is free.

The app gives no looks scores or ratings.
```

Leave out the "AI coach" paragraph while the coach isn't set up (README step 17).

## 7. Submit

1. App Store Connect → your app → **+ Version** 1.0.0 → pick the TestFlight build.
2. Price: Free. Countries: start with the United States.
3. **Add for Review** → **Submit**.
4. If Apple says no, they say why. Send Claude the text of the message. Most
   first apps get at least one no, and it's usually a small fix.

## Rules to keep in mind

- **Money**: the phone app shows no prices or plans, because Apple only allows
  selling through its own payments. Don't run `plans.sql` on the live project
  before that's built: phone users would hit locked pages with no way to unlock
  them.
- **Reports**: the terms say reports are looked at within about 24 hours. Someone
  really has to check You → Community reports every day.
- **Nothing half-done**: Apple rejects "coming soon" pages. The face check hides
  itself until the AI coach is set up.
- **Supabase's free plan** pauses projects nobody uses for a week and has size
  limits. Look at the paid plan before a real launch.
