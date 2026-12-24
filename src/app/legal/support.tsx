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
      'Tap their message, then Report. You can also tap Block: you stop seeing their messages, and they can’t add you as a friend.',
      'We aim to review reports within 24 hours.',
      'If you’re in danger, call your local emergency number. If you’re thinking about hurting yourself, call or text 988 (US).',
    ],
  },
  {
    title: 'My plan doesn’t fit me',
    lines: ['Workouts: My Plan → Gym → Your week. Tap a day to make it your own.', 'Food, sleep and looks: You → Your check-in → Redo check-in. Your workouts, habits and XP stay.'],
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
