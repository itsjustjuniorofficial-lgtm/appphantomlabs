import { LegalPage, type LegalSection } from '../../components/LegalPage';
import { SUPPORT_EMAIL } from '../../lib/contact';

const SECTIONS: LegalSection[] = [
  {
    title: 'What we collect',
    lines: [
      'Your account: email, password (stored scrambled, we can’t see it), username, name and birthday. Your birthday is used to check you’re 13 or older and to keep teen safety rules on.',
      'Your check-in answers: goals, training, diet, and body details like height, weight and body fat if you choose to give them. They’re used to build your plan.',
      'What you track: habits, goals, workouts, lifts, daily missions, weekly check-ins and the XP you earn.',
      'Photos you take in the app: proof photos and progress photos. They’re private to you.',
      'Community: the messages you post, the reactions you add, the people you report or block, your friends list, your crew and your friend challenges.',
    ],
  },
  {
    title: 'Who can see what',
    lines: [
      'Everyone in the app can see your username, name, profile picture, bio, rank, XP and badges, and your Community messages.',
      'Your wins (new ranks, badges, finished goals, beaten bosses and won challenges) are posted in Community without goal names. Turn that off on the You tab.',
      'Everyone can see the gear your ghost is wearing.',
      'People in your age group can see which crew you’re in. Only your crew can read its chat, except messages someone reports, which moderators can see.',
      'Your friends also see your streak and this week’s XP, and whether you did something today.',
      'Your check-in answers, body details, photos, habits and goals are only yours.',
      'We don’t sell your data, show ads, or use tracking or advertising tools.',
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
    title: 'The AI coach and face check',
    lines: [
      'The AI coach is off until you turn it on. When it’s on, your coach messages, your first name, your age and a short summary of your plan (goals, training, injuries, diet, skin and hair answers, sleep, habits, rank and streak) are sent to Anthropic, the company that makes the Claude AI, to write a reply.',
      'You can turn it off any time in You → Settings. Then nothing is sent, and the coach answers from its own notes.',
      'The face check sends your selfie to Anthropic the same way. We don’t save the photo.',
      'Under Anthropic’s terms for apps like this one, it doesn’t train its AI on what we send. Still, don’t put private details like your address in coach messages.',
    ],
  },
  {
    title: 'Claude or ChatGPT (optional)',
    lines: [
      'If you connect Phantom Labs to Claude or ChatGPT, that app can read and change your account (habits, goals, check-ins, friends, Community) when you ask it to. Its own privacy policy covers what it does with that.',
      'You can disconnect it any time: You tab → Connect Claude or ChatGPT.',
    ],
  },
  {
    title: 'Keeping Community safe',
    lines: [
      'Messages go through a filter. You can report a message or block someone by tapping their message.',
      'Moderators can see reported messages, remove them, and stop someone from posting.',
    ],
  },
  {
    title: 'Teens',
    lines: [
      'You must be 13 or older to use Phantom Labs. If you’re under 18, it’s a good idea to go through the app with a parent or guardian.',
      'In places where the law asks for it, Apple may tell the iPhone app your age group when you sign up. It’s only used to check the birthday you typed, and we don’t save it.',
      'Under-18s never get a looks score, and body photos are 18+ only.',
    ],
  },
  {
    title: 'Deleting your data',
    lines: [
      'You tab → Delete account removes your account, photos, plan, habits, messages and everything else, for good.',
    ],
  },
];

/** The privacy policy. Opens signed in or signed out. */
export default function Privacy() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="December 24, 2026"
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
