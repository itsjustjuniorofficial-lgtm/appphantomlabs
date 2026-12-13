import { CoachChat } from '../components/CoachChat';
import { useStore } from '../lib/store';

export default function Onboarding() {
  const { user, completeCheckIn } = useStore();
  return <CoachChat name={user?.name ?? 'there'} onDone={completeCheckIn} />;
}
