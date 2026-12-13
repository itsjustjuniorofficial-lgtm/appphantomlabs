import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar, Header, Screen } from '../../components/ui';
import { COMMUNITY_GUIDELINES, checkMessage } from '../../lib/moderation';
import { rankFor } from '../../lib/ranks';
import { useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';
import type { ChatMessage } from '../../lib/types';

/**
 * Community chat. Right now messages stay on this phone (with a few sample
 * ones). With a backend this becomes a real-time room for everyone.
 */
export default function Community() {
  const { user, messages, hiddenMessageIds, postMessage, hideMessage, totalXp } = useStore();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const list = useRef<FlatList<ChatMessage>>(null);

  const visible = messages.filter((m) => !hiddenMessageIds.includes(m.id));

  useEffect(() => {
    const t = setTimeout(() => list.current?.scrollToEnd({ animated: false }), 50);
    return () => clearTimeout(t);
  }, [visible.length]);

  function send() {
    const result = checkMessage(text);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    postMessage(text, rankFor(totalXp).name);
    setText('');
    setError(null);
  }

  function report(m: ChatMessage) {
    const hide = () => hideMessage(m.id);
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`Report and hide this message from ${m.author}?`)) hide();
      return;
    }
    Alert.alert('Report message', `Report and hide this message from ${m.author}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Report & hide', style: 'destructive', onPress: hide },
    ]);
  }

  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl, gap: space.md }}>
          <Header
            eyebrow="Global room"
            title="Community"
            right={
              <Pressable onPress={() => setShowRules((s) => !s)} hitSlop={10} style={styles.rulesBtn}>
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
              <Text style={[type.small, { fontSize: 12, color: colors.textFaint }]}>Hold any message to report it.</Text>
            </View>
          ) : null}
        </View>

        <FlatList
          ref={list}
          data={visible}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.xl, gap: space.md }}
          renderItem={({ item }) => {
            const openProfile = () => (item.mine ? router.navigate('/profile') : router.push(`/user/${item.author}`));
            return (
              <View style={styles.msgRow}>
                <Pressable onPress={openProfile} accessibilityLabel={`Open ${item.author}'s profile`}>
                  <Avatar
                    uri={item.mine ? user?.avatarUri : undefined}
                    name={item.mine ? (user?.name ?? item.author) : item.author}
                    size={34}
                  />
                </Pressable>
                <Pressable onLongPress={() => !item.mine && report(item)} style={[styles.msg, item.mine && styles.msgMine]}>
                  <View style={styles.msgHead}>
                    <Text onPress={openProfile} style={[styles.author, item.mine && { color: colors.accent }]}>
                      {item.mine ? 'You' : item.author}
                    </Text>
                    <Text style={styles.rank}>{item.rank}</Text>
                    <Text style={styles.time}>{timeAgo(item.ts)}</Text>
                  </View>
                  <Text style={type.body}>{item.text}</Text>
                </Pressable>
              </View>
            );
          }}
        />

        <View style={styles.composer}>
          {error ? (
            <View style={styles.error}>
              <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
              <Text style={[type.small, { color: colors.danger, flex: 1 }]}>{error}</Text>
            </View>
          ) : null}
          <View style={styles.inputRow}>
            <TextInput
              value={text}
              onChangeText={(t) => {
                setText(t);
                if (error) setError(null);
              }}
              placeholder="Share a win or ask for advice…"
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              multiline
              maxLength={500}
            />
            <Pressable onPress={send} style={[styles.send, { opacity: text.trim() ? 1 : 0.4 }]} disabled={!text.trim()} accessibilityRole="button" accessibilityLabel="Send message">
              <Ionicons name="arrow-up" size={20} color="#fff" />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function timeAgo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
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
  msgRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  msg: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
    gap: 4,
  },
  msgMine: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  msgHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  author: { color: colors.text, fontWeight: '700', fontSize: 13 },
  rank: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
  time: { color: colors.textFaint, fontSize: 11, marginLeft: 'auto' },
  composer: { paddingHorizontal: space.xl, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: colors.border, gap: space.sm },
  error: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.dangerSoft, borderRadius: radius.sm, padding: 10 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 15,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
