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

**Name** (30 max): `Phantom Labs` (if taken: `Phantom Labs: Challenges`)

**Subtitle** (30 max): `Challenge your friends`

**Category**: Health & Fitness. Second: Lifestyle.

**Promotional text** (170 max):

> Start a group, send your friends the code, and find out who can actually do 100 pull-ups this week.

**Keywords** (100 max):

```
friends,challenge,fitness,push up,pull up,running,workout,compete,group,dare,habit,lock in,steps
```

**Description**:

```
You and your friends, one group, and a list of things to prove.

Start a group and send your friends the code. Then challenge them: 100 pull-ups, run 5 miles, 50,000 steps, no phone in bed for 5 nights. Whoever has the most XP this week is on top.

HOW IT WORKS
• Send a challenge to everyone or just one friend
• Pick 1 day, 3 days or a week
• Add what you did and earn XP as you go
• The first one done gets extra

NO FAKING IT
Your friends vote on what you add: Legit or No way. Two people don't buy it? It doesn't count.

MAKE YOUR OWN
Free throws, guitar practice, pages read. If you can count it, it can be a challenge.

JUST YOUR PEOPLE
Groups are up to 8 friends. The only way in is the code. The chat is for your group and nobody else.

ALSO
• 10 ranks to climb
• Nose taps to count push-ups on the floor
• A picture to post when you finish

MADE TO BE HEALTHY
No looks scores, no weight, nothing about skipping food or sleep. Dangerous dares are refused.

Phantom Labs is for ages 13 and up. Go at your own pace, and talk to a doctor before starting something new if you have a health problem or an injury.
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
| Social media features (a feed people react to) | No (a private chat for up to 8 friends) |
| Health or wellness topics | Yes |
| Medical or treatment information | None |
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
| Health & fitness | Fitness (what people add to a challenge) |
| User content | Photos (profile picture), messages, other (challenge and group names) |
| Identifiers | User ID |
| Other data | Birthday |

### Notes for the reviewer

Make two new accounts for Apple with made-up names and 18+ birthdays. Start a group
with one, join it with the other, and send a challenge or two. Put the first one's email and password in **App Review
Information** → **Sign-in required**. Then paste this in **Notes**:

```
Phantom Labs lets small groups of friends (up to 8, by invite code only) challenge each other to things like 100 pull-ups or a 5-mile run. Ages 13+.

The account above is already in a group. To see joining, make a new account and use the code on the Group tab.

Safety: chat, group names and challenge names go through a filter before they post. Tap any message to report it or block the person. Moderators review reports in the app and can remove messages and ban people. Under-18s and adults can't be in the same group. Terms of use are on the sign-up screen.

Account deletion: You tab → Settings → Delete account.

No purchases: everything in this version is free.
```

## 7. Submit

1. App Store Connect → your app → **+ Version** 1.0.0 → pick the TestFlight build.
2. Price: Free. Countries: start with the United States.
3. **Add for Review** → **Submit**.
4. If Apple says no, they say why. Send Claude the text of the message. Most
   first apps get at least one no, and it's usually a small fix.

## Rules to keep in mind

- **Money**: the app shows no prices or plans. If that changes, Apple only allows
  selling through its own payments. Don't run `plans.sql` on the live project.
- **Reports**: the terms say reports are looked at within about 24 hours. Someone
  really has to check You → Settings → Reported messages every day.
- **Nothing half-done**: Apple rejects "coming soon" pages.
- **Supabase's free plan** pauses projects nobody uses for a week and has size
  limits. Look at the paid plan before a real launch.
