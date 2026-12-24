import { CheckInForm } from '../components/CheckInForm';
import { scheduleDailyNudge, scheduleWeeklyReview } from '../lib/notifications';
import { useStore } from '../lib/store';

export default function Onboarding() {
  const { user, completeCheckIn, setWeeklyReminder } = useStore();
  return (
    <CheckInForm
      name={user?.name ?? 'there'}
      onDone={async (c) => {
        await completeCheckIn(c);
        // Ask for notification permission and set up the Sunday check-in
        // and a 7pm daily reminder (both can be changed on the You tab).
        scheduleWeeklyReview()
          .then((on) => setWeeklyReminder(on))
          .then(() => scheduleDailyNudge(19))
          .catch(() => {});
      }}
    />
  );
}
