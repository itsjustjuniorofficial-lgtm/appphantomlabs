import { Linking } from 'react-native';
import { LegalPage, type LegalSection } from '../../components/LegalPage';
import { Button } from '../../components/ui';
import { SUPPORT_EMAIL } from '../../lib/contact';

const SECTIONS: LegalSection[] = [
  {
    title: 'I forgot my password',
    lines: [
      'On the log-in screen, type your email and tap Forgot password. Open the link we send you and pick a new one. Check your spam folder too.',
      'Still logged in somewhere? Change it in You → Settings → Change password.',
    ],
  },
  {
    title: 'Someone is being mean, or posted something bad',
    lines: [
      'Tap their message, then Report. You can also tap Block: you stop seeing their messages.',
      'Whoever started the group can take someone out: Group → tap the group’s name. You can also leave from there.',
      'We aim to review reports within 24 hours.',
      'If you’re in danger, call your local emergency number. If you’re thinking about hurting yourself, call or text 988 (US).',
    ],
  },
  {
    title: 'How does the XP work?',
    lines: [
      'You get XP as you go: half the challenge done is half its XP. The first one to finish gets 25 more.',
      'If two people vote “No way” on something you added, and fewer vote “Legit”, it stops counting.',
      'The group’s board starts over every Monday. Your total XP and your rank stay.',
    ],
  },
  {
    title: 'My friend’s code doesn’t work',
    lines: [
      'Check it letter by letter. It’s 6 letters and numbers, and never has the letters I or O, or the numbers 0 or 1.',
      'A group holds 8 people. Under-18s and adults can’t be in the same group.',
      'You can be in one group at a time. Leave yours first: Group → tap the group’s name → Leave the group.',
    ],
  },
  {
    title: 'How do I delete my account?',
    lines: ['Go to You → Settings → Delete account. It removes everything, for good.'],
  },
];

/** Help and how to reach the team. Also the "Support URL" on the App Store. */
export default function Support() {
  return (
    <LegalPage title="Help & support" intro="Quick answers, and how to reach us." sections={SECTIONS}>
      {SUPPORT_EMAIL ? <Button label={`Email ${SUPPORT_EMAIL}`} icon="mail-outline" onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} /> : null}
    </LegalPage>
  );
}
