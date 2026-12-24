import { router, useLocalSearchParams } from 'expo-router';
import { CheckInForm } from '../components/CheckInForm';
import { PART_TEXT, type CheckInPart } from '../lib/checkIn';
import { useStore } from '../lib/store';

/**
 * Redo the check-in, or answer one short part of it: /check-in?part=gym, diet
 * or sleep. Answers from the other parts stay as they were.
 */
export default function CheckInAgain() {
  const { user, checkIn, completeCheckIn } = useStore();
  const params = useLocalSearchParams<{ part?: string }>();
  const part: CheckInPart = params.part && params.part in PART_TEXT ? (params.part as CheckInPart) : 'start';
  const leave = () => (router.canGoBack() ? router.back() : router.navigate('/plan'));
  return (
    <CheckInForm
      name={user?.name ?? 'there'}
      part={part}
      current={checkIn}
      onClose={leave}
      onDone={async (answers) => {
        await completeCheckIn(answers);
        leave();
      }}
    />
  );
}
