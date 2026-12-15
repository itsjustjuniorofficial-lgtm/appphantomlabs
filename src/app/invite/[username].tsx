import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../../components/ui';
import * as api from '../../lib/api';
import { clearPendingInvite, INVITE_TEXT, savePendingInvite } from '../../lib/invite';
import { errorText, useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

/** <website>/invite/<username>: open in every state (signed out it leads to sign-up). */
export default function Invite() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const name = String(username ?? '').replace(/^@/, '').toLowerCase();
  const { stage, checkIn, user } = useStore();
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const signedIn = stage === 'ready' && !!checkIn;
  const isMe = user?.username === name;
  // Where "Join" leads: the router won't open a screen the guards hide.
  const next = stage === 'signed-out' ? '/sign-in' : stage === 'needs-profile' ? '/finish-profile' : stage === 'ready' && !checkIn ? '/onboarding' : '/';

  useEffect(() => {
    // Remember it for after sign-up and the check-in (Track asks then).
    if (name && stage !== 'loading' && !signedIn) savePendingInvite(name);
  }, [name, stage, signedIn]);

  async function add() {
    setBusy(true);
    try {
      setResult(INVITE_TEXT[await api.acceptInvite(name)]);
      clearPendingInvite();
    } catch (e) {
      setResult(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.inner}>
        <View style={styles.logo}>
          <Text style={{ fontSize: 40 }}>👻</Text>
        </View>
        <Text style={[type.display, { fontSize: 28, textAlign: 'center' }]}>
          {isMe ? 'This is your invite link' : `@${name} invited you to Phantom Labs`}
        </Text>
        <Text style={[type.body, { textAlign: 'center', color: colors.textMuted }]}>
          Build daily habits, earn XP, climb 10 ranks and see what your friends get done every day.
        </Text>
        {result ? <Text style={[type.body, styles.result]}>{result}</Text> : null}
        {isMe ? (
          <Button label="Back to the app" onPress={() => router.replace(next)} />
        ) : signedIn ? (
          result ? (
            <Button label="Open the app" onPress={() => router.replace('/')} />
          ) : (
            <Button label={`Add @${name} as a friend`} icon="person-add" disabled={busy} onPress={add} />
          )
        ) : (
          <>
            <Button label="Join Phantom Labs" disabled={stage === 'loading'} onPress={() => router.replace(next)} />
            <Text style={[type.small, { textAlign: 'center' }]}>
              After you sign up and finish your check-in, you can add @{name} as a friend and you both get +50 XP.
            </Text>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inner: { flex: 1, padding: space.xl, gap: space.lg, justifyContent: 'center', maxWidth: 480, width: '100%', alignSelf: 'center' },
  logo: { alignSelf: 'center', width: 80, height: 80, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  result: { textAlign: 'center', padding: space.md, borderRadius: radius.lg, backgroundColor: colors.surface },
});
