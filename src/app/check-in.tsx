import { router } from 'expo-router';
import { CoachChat } from '../components/CoachChat';
import { useStore } from '../lib/store';

/** Retake the check-in: refreshes your answers and your workout/diet plan. */
export default function CheckInAgain() {
  const { user, completeCheckIn } = useStore();
  return (
    <CoachChat
      name={user?.name ?? 'there'}
      onClose={() => router.back()}
      onDone={async (c) => {
        await completeCheckIn(c);
        router.back();
      }}
    />
  );
}
