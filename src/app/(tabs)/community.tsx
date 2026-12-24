import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChatRoom } from '../../components/ChatRoom';
import { CrewPanel } from '../../components/Crew';
import { LockedScreen } from '../../components/Locked';
import { Header, Screen, Segmented } from '../../components/ui';
import { WinsFeed } from '../../components/Wins';
import { COMMUNITY_GUIDELINES } from '../../lib/moderation';
import { useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

type Tab = 'chat' | 'wins' | 'crew';
const TABS: { value: Tab; label: string }[] = [
  { value: 'chat', label: 'Chat' },
  { value: 'wins', label: 'Wins' },
  { value: 'crew', label: 'Crew' },
];
const isTab = (t: unknown): t is Tab => t === 'chat' || t === 'wins' || t === 'crew';

/** Community: the live chat, the wins feed (with the community challenge) and your crew. */
function CommunityUnlocked() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const asked = isTab(params.tab) ? params.tab : null;
  const [tab, setTab] = useState<Tab>(asked ?? 'chat');
  const [lastAsked, setLastAsked] = useState(asked);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    if (asked) setTab(asked);
  }
  const [showRules, setShowRules] = useState(false);

  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl, gap: space.md }}>
          <Header
            eyebrow={tab === 'chat' ? 'Global room' : tab === 'wins' ? 'Hype each other up' : 'Squad up'}
            title="Community"
            right={
              <Pressable onPress={() => setShowRules((s) => !s)} hitSlop={10} style={styles.rulesBtn} accessibilityRole="button" accessibilityLabel="Community rules">
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.accent} />
                <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>Rules</Text>
              </Pressable>
            }
          />
          {showRules ? (
            <View style={styles.rules}>
              {COMMUNITY_GUIDELINES.map((g) => (
                <Text key={g} style={type.small}>
                  • {g}
                </Text>
              ))}
              <Text style={[type.small, { fontSize: 12, color: colors.textFaint }]}>
                Tap a message to react, report it or block someone. The same rules apply in crew chats.
              </Text>
            </View>
          ) : null}
          <Segmented options={TABS} value={tab} onChange={setTab} />
        </View>

        {tab === 'chat' ? (
          <ChatRoom placeholder="Share a win or ask for advice…" empty="No messages yet. Say hi and share your first win!" />
        ) : tab === 'wins' ? (
          <WinsFeed />
        ) : (
          <CrewPanel />
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rulesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rules: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: 6,
  },
});

/** Locked on plans without community. */
export default function Community() {
  const { can } = useStore();
  return can('community') ? <CommunityUnlocked /> : <LockedScreen feature="community" title="Community" tab />;
}
