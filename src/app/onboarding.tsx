import { CoachChat } from '../components/CoachChat';
import { scheduleWeeklyReview } from '../lib/notifications';
import { useStore } from '../lib/store';

export default function Onboarding() {
  const { user, completeCheckIn, setWeeklyReminder } = useStore();
  return (
    <CoachChat
      name={user?.name ?? 'there'}
      onDone={async (c) => {
        await completeCheckIn(c);
        // Ask for notification permission and set up the Sunday check-in.
        scheduleWeeklyReview()
          .then((on) => setWeeklyReminder(on))
          .catch(() => {});
      }}
    />
  );
}
