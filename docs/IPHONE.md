# Putting Phantom Labs on iPhone

A real iPhone app is built in the cloud with Expo's build service (EAS), so
**no Mac and no Xcode are needed**. Any computer with Node.js works. Your
friends install it through **TestFlight**, Apple's beta-testing app, and later
it can go on the App Store.

What it costs and what you need:

| What | Cost | Notes |
| --- | --- | --- |
| Apple Developer Program | $99/year | Apple requires the account holder to be 18+, so a parent enrolls. |
| Expo account | Free | The free plan includes a monthly number of cloud builds, plenty for this. |
| A computer with Node.js | Free | Mac or Windows. Get the "LTS" version from nodejs.org. |

Your Apple and Expo passwords are typed only into the terminal on your own
computer. Never paste them (or any key) into a chat.

## Step 0 (optional, 5 minutes): try it on your phone first

This catches problems before you spend a build on them.

1. On the iPhone, install **Expo Go** from the App Store.
2. On the computer, run these:
   ```bash
   git clone https://github.com/itsjustjuniorofficial-lgtm/appphantomlabs.git
   cd appphantomlabs
   git checkout claude/stoic-cerf-gl2j4z
   npm install
   npx expo start
   ```
3. Scan the QR code with the iPhone camera. The app opens inside Expo Go,
   using the real Supabase, so sign in with your normal account.

If something looks broken on the phone but fine on the website, write down
what you tapped and tell Claude.

## Step 1: Apple Developer account (parent, about 15 minutes plus waiting)

1. Go to https://developer.apple.com/programs/enroll/ and sign in with the
   parent's Apple ID. Two-factor authentication must be on.
2. Enroll as an **Individual**. The account holder's legal name shows as the
   developer on TestFlight and the App Store. To show a business name
   instead, you need a registered business and a free D-U-N-S number. That
   takes longer and can be switched to later.
3. Pay the $99. Approval is often within a day, but can take up to 2 days.

## Step 2: Expo account (2 minutes)

Make a free account at https://expo.dev/signup.

## Step 3: Build and send to TestFlight (one command, about 30 to 60 minutes)

In the `appphantomlabs` folder from step 0:

```bash
npx testflight
```

It asks you to:
- log in to Expo;
- create the Expo project (say yes);
- log in with the **parent's Apple ID** (Apple sends a code to their phone);
- let Expo create the signing certificates (say yes to everything it offers).

If it asks about **push notifications**, "No" is fine for now. The daily and
Sunday reminders are scheduled on the phone and still work.

It then builds the app in the cloud (about 15 to 30 minutes) and uploads it to
App Store Connect. Apple processes it for another 10 to 15 minutes.

- **If it says the app name "Phantom Labs" is taken on the App Store:** pick
  a slightly different store name (like "Phantom Labs: Glow Up"). The name
  under the icon can stay "Phantom Labs".
- **After it finishes:** the command added an Expo project ID to `app.json`.
  Commit and push that change (or ask Claude to).

## Step 4: Get it on your friends' phones

Everyone installs the free **TestFlight** app from the App Store first.

- **Fastest, for a few people (internal testing):** in App Store Connect →
  Users and Access, invite each friend's email as a user with the "Developer"
  or "Marketing" role. They accept the email. Then in your app → TestFlight →
  Internal Testing, add them. They get the build right away. Max 100 people.
- **Best for sharing with anyone (external testing, a public link):** in your
  app → TestFlight → External Testing, create a group and add the build.
  Apple reviews the first build, usually within a day. You must fill in:
  - What to test: a short description.
  - A contact email: use the parent's or a new email for the app, not a
    personal one you want private.
  - **A demo account for Apple's reviewer**, because the app needs a login.
    Make a new account in the app yourself, like `review@…` with a birthdate
    that's 18+, and give Apple the email and password. Don't use a real
    person's account.

  Then turn on **Public Link** and send that link to friends.

## Updating the app later

Run `npx testflight` again. The build number goes up automatically, and
testers get the new version in TestFlight.

The website keeps updating by itself on every push, like now.

## Before a public App Store release (later, not needed for TestFlight)

Still to do; Claude can help when you get here:
- **Privacy policy**: the page is done (`<website>/legal/privacy`). It still
  needs a support email (not your personal one) and an adult to read it
  over. Then fill in the App Store "privacy nutrition label".
- Community safety for Apple (apps with user posts need all of these):
  reporting (done), filtering (done), blocking (done) and moderators (done).
- Screenshots, a description, keywords and an age rating (13+ with user
  chat).
- In-app account deletion (done: Profile → Delete account).
