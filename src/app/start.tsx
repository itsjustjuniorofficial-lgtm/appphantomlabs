import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ghost } from '../components/Ghost';
import { Avatar, Button, Card } from '../components/ui';
import { peekGroup } from '../lib/api';
import { list } from '../lib/challenges';
import { bigWinFeel } from '../lib/feel';
import { peekText, savedCode, tidyCode, tidyName, type GroupPeek } from '../lib/group';
import { checkMessage } from '../lib/moderation';
import { helpFor } from '../lib/safety';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';

/** Not in a group yet: type a friend's code, or start a group. */
export default function Start() {
  const { groupError, joinGroup, createGroup, retry } = useStore();
  const [code, setCode] = useState('');
  const [peek, setPeek] = useState<GroupPeek | null>(null);
  const [looking, setLooking] = useState(false);
  const [starting, setStarting] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Only the answer for the code that's on screen now counts.
  const asked = useRef('');

  const look = useCallback(async (c: string) => {
    asked.current = c;
    setLooking(true);
    try {
      const p = await peekGroup(c);
      if (asked.current === c) setPeek(p);
    } catch (e) {
      if (asked.current === c) setError(errorText(e));
    } finally {
      if (asked.current === c) setLooking(false);
    }
  }, []);

  const type_ = useCallback(
    (text: string) => {
      const c = tidyCode(text);
      setCode(c);
      setPeek(null);
      setError('');
      asked.current = c;
      if (c.length === 6) look(c);
      else setLooking(false);
    },
    [look]
  );

  // They came from a friend's link: the code is already filled in.
  useEffect(() => {
    let alive = true;
    savedCode().then((c) => {
      if (alive && c && !asked.current) type_(c);
    });
    return () => {
      alive = false;
    };
  }, [type_]);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await work();
      bigWinFeel();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }
  function start() {
    const clean = tidyName(name);
    const help = helpFor(clean);
    if (help) return setError(help);
    const ok = checkMessage(clean);
    if (!ok.ok) return setError(ok.reason);
    run(() => createGroup(clean));
  }

  const found = peek?.state === 'ok';
  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable onPress={() => router.push('/settings')} hitSlop={12} style={styles.settings} accessibilityRole="button" accessibilityLabel="Settings">
          <Ionicons name="settings-outline" size={24} color={colors.textMuted} />
        </Pressable>
        <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
          <Ghost size={84} />
          {groupError ? (
            <>
              <Text style={[type.display, styles.center]}>Almost ready</Text>
              <Text style={[type.body, styles.sub]}>{groupError}</Text>
              <Button label="Try again" onPress={retry} />
            </>
          ) : starting ? (
            <>
              <View style={{ gap: space.sm }}>
                <Text style={[type.display, styles.center]}>Name your group</Text>
                <Text style={[type.body, styles.sub]}>You get a code for it. Send it to your friends and they’re in. Up to 8 people.</Text>
              </View>
              <TextInput
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  setError('');
                }}
                placeholder="Night Owls"
                placeholderTextColor={colors.textFaint}
                maxLength={20}
                autoFocus
                style={styles.name}
                accessibilityLabel="Group name"
                onSubmitEditing={() => tidyName(name).length >= 3 && start()}
              />
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <View style={styles.buttons}>
                <Button label={busy ? 'Starting…' : 'Start the group'} disabled={busy || tidyName(name).length < 3} onPress={start} />
                <Button
                  label="I have a code"
                  variant="ghost"
                  onPress={() => {
                    setStarting(false);
                    setError('');
                  }}
                />
              </View>
            </>
          ) : (
            <>
              <View style={{ gap: space.sm }}>
                <Text style={[type.display, styles.center]}>Got a code?</Text>
                <Text style={[type.body, styles.sub]}>Your friend has it. Type it in to join them.</Text>
              </View>
              <View style={styles.code}>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <View key={i} style={[styles.box, (code[i] || i === code.length) && { borderColor: colors.primary }]}>
                    <Text style={styles.letter}>{code[i] ?? ''}</Text>
                  </View>
                ))}
                {/* One invisible box over all six, so typing, pasting and deleting just work. */}
                <TextInput
                  value={code}
                  onChangeText={type_}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  autoComplete="off"
                  caretHidden
                  style={styles.catcher}
                  accessibilityLabel="Group code"
                />
              </View>
              {looking ? <ActivityIndicator color={colors.primary} /> : null}
              {found ? (
                <Card style={styles.found}>
                  <View style={{ flexDirection: 'row' }}>
                    {peek.people.slice(0, 3).map((p, i) => (
                      <View key={p.username} style={[styles.stack, i > 0 && { marginLeft: -12 }]}>
                        <Avatar uri={p.avatarUri} name={p.username} size={34} />
                      </View>
                    ))}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={type.heading}>{peek.name}</Text>
                    <Text style={type.small}>
                      {peek.people.length > 3 ? `${peek.people.slice(0, 2).map((p) => p.username).join(', ')} and ${peek.people.length - 2} more` : list(peek.people.map((p) => p.username))}{' '}
                      {peek.people.length === 1 ? 'is' : 'are'} in
                    </Text>
                  </View>
                </Card>
              ) : peek ? (
                <Text style={styles.error}>{peekText(peek)}</Text>
              ) : null}
              {error ? <Text style={styles.error}>{error}</Text> : null}
              <View style={styles.buttons}>
                <Button label={busy ? 'Joining…' : 'Join the group'} disabled={!found || busy} onPress={() => run(() => joinGroup(code))} />
                <Button
                  label="Start a new group"
                  variant="ghost"
                  onPress={() => {
                    setStarting(true);
                    setError('');
                  }}
                />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  settings: { alignSelf: 'flex-end', paddingHorizontal: space.xl, paddingTop: space.lg },
  inner: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: space.xl, padding: space.xl, paddingBottom: 80, maxWidth: 440, width: '100%', alignSelf: 'center' },
  center: { textAlign: 'center' },
  sub: { textAlign: 'center', color: colors.textMuted },
  code: { flexDirection: 'row', gap: 8, justifyContent: 'center', alignSelf: 'stretch' },
  box: { flex: 1, maxWidth: 52, height: 60, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  letter: { color: colors.text, fontSize: 26, fontWeight: '700' },
  // 16px or more: iPhones zoom in on anything smaller.
  catcher: { ...StyleSheet.absoluteFill, opacity: 0.01, color: 'transparent', fontSize: 16 },
  found: { flexDirection: 'row', alignItems: 'center', gap: space.md, alignSelf: 'stretch' },
  stack: { borderWidth: 2, borderColor: colors.surface, borderRadius: 20 },
  name: {
    alignSelf: 'stretch',
    textAlign: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 15,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  buttons: { alignSelf: 'stretch', gap: space.md },
  error: { ...type.small, color: colors.danger, textAlign: 'center' },
});
