import { LegalPage, type LegalSection } from '../../components/LegalPage';
import { SUPPORT_EMAIL } from '../../lib/contact';

const SECTIONS: LegalSection[] = [
  {
    title: 'Who can use it',
    lines: [
      'You must be 13 or older. If you’re under 18, a parent or guardian has to be okay with you using Phantom Labs and with these terms.',
      'Use your real birthday. It keeps the teen safety rules on.',
      'Keep your password to yourself. One account per person.',
    ],
  },
  {
    title: 'Community: zero tolerance',
    lines: [
      'There is no tolerance for objectionable content or abusive people. That means no bullying, hate, threats, sexual content, nudity, drugs, self-harm content, scams or spam.',
      'Don’t rate or insult anyone’s looks. Don’t share private details, yours or anyone else’s.',
      'Messages go through a filter. You can report any message and block anyone by tapping their message.',
      'We aim to review reports within 24 hours. Messages that break these rules get removed, and people who break them can lose Community or their account.',
      'What you post is yours. You let us show it to other people in the app until you or a moderator remove it.',
    ],
  },
  {
    title: 'This isn’t medical advice',
    lines: [
      'Plans, calorie numbers and tips are general information for healthy people. Talk to a doctor before starting a new workout or diet, and before making any medical decision, especially if you’re under 18, injured or have a condition.',
      'Stop and get help if something hurts or feels wrong.',
      'If you’re thinking about hurting yourself, call or text 988 (US) or your local emergency number right now.',
    ],
  },
  {
    title: 'The AI coach',
    lines: ['AI can be wrong. Check anything important with a real person, and don’t use it for emergencies.'],
  },
  {
    title: 'XP, ranks and gear',
    lines: [
      'XP, ranks, badges and ghost gear are for fun. They have no cash value and can’t be sold or traded.',
      'Faking check-ins, using bots or using someone else’s photos can get your XP or account removed.',
    ],
  },
  {
    title: 'The fine print',
    lines: [
      'You can stop any time: You → Settings → Delete account.',
      'We work hard to keep Phantom Labs running and correct, but it’s provided as it is, without guarantees.',
      'We may change these terms. If something big changes, we’ll say so in the app.',
      'If you got the app from the App Store, Apple’s standard license agreement (apple.com/legal/internet-services/itunes/dev/stdeula) applies too.',
    ],
  },
];

/** The terms people agree to when they make an account. */
export default function Terms() {
  return (
    <LegalPage
      title="Terms of use"
      updated="December 24, 2026"
      intro="The rules for using Phantom Labs, in plain words. By making an account, you agree to them."
      sections={SUPPORT_EMAIL ? [...SECTIONS, { title: 'Contact', lines: [`Email ${SUPPORT_EMAIL}.`] }] : SECTIONS}
    />
  );
}
