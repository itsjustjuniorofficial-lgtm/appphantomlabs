import { LegalPage, type LegalSection } from '../../components/LegalPage';
import { SUPPORT_EMAIL } from '../../lib/contact';

const SECTIONS: LegalSection[] = [
  {
    title: 'What we collect',
    lines: [
      'Your account: email, password (stored scrambled, we can’t see it), username, name and birthday. Your birthday is used to check you’re 13 or older and to keep teen safety rules on.',
      'Your profile, if you fill it in: a picture and a bio.',
      'Your group: which one you’re in, the challenges you start, what you add to them, and your “Legit” and “No way” votes.',
      'The messages and reactions you post in your group’s chat, and the people you report or block.',
      'Your XP and rank.',
      'Counting push-ups with the camera happens on your phone. The pictures are never recorded, saved or sent, and it can’t tell who you are. We only save how many you did, and that the camera counted them.',
      'If you used Phantom Labs before groups (habits, workouts, check-ins, photos and so on), that data is still stored with your account, only for you, until you delete your account.',
    ],
  },
  {
    title: 'Who can see what',
    lines: [
      'Your group sees your username, picture, bio, rank and XP, your challenges, what you add and when, and your messages. They see how many people voted “Legit” or “No way”, not who.',
      'Anyone who types in your group’s code sees its name, and the usernames and pictures of the people in it. Only share it with people you know.',
      'Other people with an account could look up your username, picture, bio, rank and XP. They can’t see your group, your challenges or its chat.',
      'Moderators can see messages someone reports.',
      'Your email, name and birthday are only yours.',
      'We don’t sell your data, show ads, or use tracking or advertising tools. We don’t send it to any AI company.',
    ],
  },
  {
    title: 'Where it’s stored',
    lines: [
      'Your data is stored with Supabase, a database company that hosts the app’s server. The website is hosted on GitHub Pages.',
      'If you turn on reminders on the website, we save your phone’s notification address and time zone, and send them through Apple, Google, Microsoft or Mozilla, locked so only your phone can read them. Turning reminders off deletes the address.',
    ],
  },
  {
    title: 'Keeping it safe',
    lines: [
      'Messages, group names and challenge names go through a filter. You can report a message or block someone by tapping their message.',
      'Moderators can remove reported messages, and stop someone from posting.',
      'Whoever started a group can take people out of it.',
    ],
  },
  {
    title: 'Teens',
    lines: [
      'You must be 13 or older to use Phantom Labs. If you’re under 18, it’s a good idea to go through the app with a parent or guardian.',
      'People under 18 and adults can’t be in the same group.',
      'In places where the law asks for it, Apple may tell the iPhone app your age group when you sign up. It’s only used to check the birthday you typed, and we don’t save it.',
    ],
  },
  {
    title: 'Deleting your data',
    lines: ['You → Settings → Delete account removes your account, picture, messages, challenges and everything else, for good.'],
  },
];

/** The privacy policy. Opens signed in or signed out. */
export default function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="December 29, 2026"
      intro="This is what Phantom Labs collects, why, and who can see it, in plain words."
      sections={[
        ...SECTIONS,
        {
          title: 'Questions',
          lines: [
            SUPPORT_EMAIL
              ? `Email ${SUPPORT_EMAIL} with any question or request about your data.`
              : 'You can see, change or delete your data any time in the app.',
          ],
        },
      ]}
    />
  );
}
