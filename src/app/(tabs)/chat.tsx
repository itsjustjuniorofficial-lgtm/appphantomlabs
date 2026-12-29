import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { ChatRoom } from '../../components/ChatRoom';
import { Header, Screen } from '../../components/ui';
import { useStore } from '../../lib/store';
import { space } from '../../lib/theme';

/** Your group's chat. Only the people in it can read it. */
export default function Chat() {
  const { group } = useStore();
  if (!group) return null;
  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl }}>
          <Header eyebrow="Group chat" title={group.name} />
        </View>
        <ChatRoom key={group.id} groupId={group.id} placeholder="Talk some trash (nicely)" empty="Nothing here yet. Say what you’re doing today." />
      </KeyboardAvoidingView>
    </Screen>
  );
}
