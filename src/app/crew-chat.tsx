import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { ChatRoom } from '../components/ChatRoom';
import { LockedScreen } from '../components/Locked';
import { BackHeader, Button, Screen } from '../components/ui';
import * as api from '../lib/api';
import { errorText, useStore } from '../lib/store';
import { colors, space, type } from '../lib/theme';

/** Your crew's own chat. Same filter, reports and blocks as Community. */
function CrewChatUnlocked() {
  const [crew, setCrew] = useState<api.MyCrew | null | undefined>(undefined);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      api
        .myCrew()
        .then((c) => alive && setCrew(c))
        .catch((e) => {
          if (!alive) return;
          setError(errorText(e));
          setCrew(null);
        });
      return () => {
        alive = false;
      };
    }, [])
  );

  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl }}>
          <BackHeader eyebrow="Crew chat" title={crew ? `${crew.emoji} ${crew.name}` : 'Crew'} />
        </View>
        {crew === undefined ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: space.xl }} />
        ) : crew ? (
          <ChatRoom crewId={crew.id} placeholder={`Message ${crew.name}…`} empty="Only your crew can see this chat. Say what you’re hitting today 💪" />
        ) : (
          <View style={{ padding: space.xl, gap: space.md }}>
            <Text style={type.body}>{error || 'You’re not in a crew right now.'}</Text>
            <Button label="Find a crew" icon="people" onPress={() => router.replace({ pathname: '/community', params: { tab: 'crew' } })} />
          </View>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

export default function CrewChat() {
  const { can } = useStore();
  return can('community') ? <CrewChatUnlocked /> : <LockedScreen feature="community" eyebrow="Crew chat" title="Crew" />;
}
