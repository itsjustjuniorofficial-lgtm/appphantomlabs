import { Ionicons } from '@expo/vector-icons';
import { LockedScreen } from '../../components/Locked';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Avatar, Header, Screen } from '../../components/ui';
import { COMMUNITY_GUIDELINES, checkMessage } from '../../lib/moderation';
import { rankFor } from '../../lib/ranks';
import * as api from '../../lib/api';
import { errorText, useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';
import type { ChatMessage } from '../../lib/types';

/** Community chat: one live room for everyone, filtered and moderated on the server. */
function CommunityUnlocked() {
  const { user } = useStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const list = useRef<FlatList<ChatMessage>>(null);
  const me = user?.id ?? '';
  const [reactions, setReactions] = useState<Record<string, api.ReactionCount[]>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const idsRef = useRef<string[]>([]);

  useEffect(() => {
    idsRef.current = messages.map((m) => m.id);
  }, [messages]);

  // Reactions: on load, then every 20 seconds while the chat is open.
  useEffect(() => {
    if (!me) return;
    let alive = true;
    const refresh = () =>
      api.loadReactions(idsRef.current, me).then((r) => {
        if (alive) setReactions(r);
      });
    const first = setTimeout(refresh, 600);
    const every = setInterval(refresh, 20000);
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(every);
    };
  }, [me, loading]);

  function react(m: ChatMessage, emoji: api.Reaction) {
    const list = reactions[m.id] ?? [];
    const had = list.find((r) => r.emoji === emoji);
    const on = !had?.mine;
    const next = on
      ? had
        ? list.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1, mine: true } : r))
        : [...list, { emoji, count: 1, mine: true }].sort((a, b) => api.REACTIONS.indexOf(a.emoji) - api.REACTIONS.indexOf(b.emoji))
      : list.map((r) => (r.emoji === emoji ? { ...r, count: r.count - 1, mine: false } : r)).filter((r) => r.count > 0);
    setReactions((prev) => ({ ...prev, [m.id]: next }));
    setOpenId(null);
    api.setReaction(m.id, emoji, on).catch((e) => {
      setReactions((prev) => ({ ...prev, [m.id]: list }));
      setError(errorText(e));
    });
  }

  function block(m: ChatMessage) {
    const doBlock = () => {
      setOpenId(null);
      api
        .blockUser(m.userId)
        .then(() => setMessages((prev) => prev.filter((x) => x.userId !== m.userId)))
        .catch((e) => setError(errorText(e)));
    };
    const text = `You won’t see messages from ${m.author} anymore, and you won’t be friends. You can unblock them from the You tab.`;
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`Block ${m.author}? ${text}`)) doBlock();
      return;
    }
    Alert.alert(`Block ${m.author}?`, text, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Block', style: 'destructive', onPress: doBlock },
    ]);
  }

  // Load recent messages, then listen for new ones live.
  useEffect(() => {
    if (!me) return;
    let alive = true;
    api
      .loadMessages(me)
      .then((m) => alive && setMessages(m))
      .catch((e) => alive && setError(errorText(e)))
      .finally(() => alive && setLoading(false));
    const stop = api.subscribeToMessages(me, (m) => setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m])));
    return () => {
      alive = false;
      stop();
    };
  }, [me]);

  useEffect(() => {
    const t = setTimeout(() => list.current?.scrollToEnd({ animated: false }), 50);
    return () => clearTimeout(t);
  }, [messages.length]);

  async function send() {
    const result = checkMessage(text);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    setSending(true);
    try {
      const m = await api.postMessage(text.trim(), me);
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      setText('');
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSending(false);
    }
  }

  function report(m: ChatMessage) {
    const hide = () => {
      setOpenId(null);
      setMessages((prev) => prev.filter((x) => x.id !== m.id));
      api.reportMessage(m.id).catch(() => {});
    };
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
              <Text style={[type.small, { fontSize: 12, color: colors.textFaint }]}>Tap a message to react, report it or block someone.</Text>
            </View>
          ) : null}
        </View>

        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Text style={[type.small, { textAlign: 'center' }]}>No messages yet. Say hi and share your first win!</Text>
            )
          }
          contentContainerStyle={{ padding: space.xl, gap: space.md }}
          renderItem={({ item }) => {
            const openProfile = () => (item.mine ? router.navigate('/profile') : router.push(`/user/${item.author}`));
            return (
              <View style={styles.msgRow}>
                <Pressable onPress={openProfile} accessibilityLabel={`Open ${item.author}'s profile`}>
                  <Avatar uri={item.avatarUri} name={item.author} size={34} />
                </Pressable>
                <Pressable
                  onPress={() => setOpenId(openId === item.id ? null : item.id)}
                  onLongPress={() => !item.mine && report(item)}
                  style={[styles.msg, item.mine && styles.msgMine]}
                  accessibilityHint="Tap to react"
                >
                  <View style={styles.msgHead}>
                    <Text onPress={openProfile} style={[styles.author, item.mine && { color: colors.accent }]}>
                      {item.mine ? 'You' : item.author}
                    </Text>
                    <Text style={styles.rank}>{rankFor(item.xp).name}</Text>
                    {item.viaAi ? <Text style={styles.via}>via AI</Text> : null}
                    <Text style={styles.time}>{timeAgo(item.ts)}</Text>
                  </View>
                  <Text style={type.body}>{item.text}</Text>
                  {reactions[item.id]?.length ? (
                    <View style={styles.reactRow}>
                      {reactions[item.id].map((r) => (
                        <Pressable
                          key={r.emoji}
                          onPress={() => react(item, r.emoji)}
                          style={[styles.reactChip, r.mine && styles.reactMine]}
                          accessibilityRole="button"
                          accessibilityLabel={`${r.emoji} ${r.count}${r.mine ? ', you reacted' : ''}`}
                        >
                          <Text style={{ fontSize: 13 }}>{r.emoji}</Text>
                          <Text style={[styles.reactCount, r.mine && { color: colors.text }]}>{r.count}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                  {openId === item.id ? (
                    <View style={styles.actions}>
                      {api.REACTIONS.map((e) => (
                        <Pressable key={e} onPress={() => react(item, e)} style={styles.actionEmoji} accessibilityRole="button" accessibilityLabel={`React ${e}`}>
                          <Text style={{ fontSize: 20 }}>{e}</Text>
                        </Pressable>
                      ))}
                      {!item.mine ? (
                        <>
                          <Pressable onPress={() => report(item)} style={styles.actionText} accessibilityRole="button" accessibilityLabel={`Report ${item.author}'s message`}>
                            <Ionicons name="flag-outline" size={14} color={colors.textMuted} />
                            <Text style={styles.actionLabel}>Report</Text>
                          </Pressable>
                          <Pressable onPress={() => block(item)} style={styles.actionText} accessibilityRole="button" accessibilityLabel={`Block ${item.author}`}>
                            <Ionicons name="ban-outline" size={14} color={colors.danger} />
                            <Text style={[styles.actionLabel, { color: colors.danger }]}>Block</Text>
                          </Pressable>
                        </>
                      ) : null}
                    </View>
                  ) : null}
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
            <Pressable
              onPress={send}
              style={[styles.send, { opacity: text.trim() && !sending ? 1 : 0.4 }]}
              disabled={!text.trim() || sending}
              accessibilityRole="button"
              accessibilityLabel="Send message"
            >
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
  via: { color: colors.accent, fontSize: 11, fontWeight: '600' },
  time: { color: colors.textFaint, fontSize: 11, marginLeft: 'auto' },
  reactRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  reactChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  reactMine: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  reactCount: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border },
  actionEmoji: { paddingHorizontal: 6, paddingVertical: 2 },
  actionText: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, marginLeft: 4 },
  actionLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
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

/** Locked on plans without community. */
export default function Community() {
  const { can } = useStore();
  return can('community') ? <CommunityUnlocked /> : <LockedScreen feature="community" title="Community" tab />;
}
