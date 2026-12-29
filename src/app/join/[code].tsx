import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ghost } from '../../components/Ghost';
import { Button } from '../../components/ui';
import { saveCode, tidyCode } from '../../lib/group';
import { useStore } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';

/** <website>/join/<code>: the link friends send. Open in every state; signed out it leads to sign-up. */
export default function Join() {
  const params = useLocalSearchParams<{ code: string }>();
  const code = tidyCode(String(params.code ?? ''));
  const { stage, group } = useStore();
  const good = code.length === 6;

  useEffect(() => {
    // Remembered until they're in a group, through sign-up and the email link.
    if (good && !group) saveCode(code);
  }, [code, good, group]);

  if (stage === 'ready' && !group) return <Redirect href="/start" />;
  if (group?.code === code) return <Redirect href="/" />;
  const next = stage === 'needs-profile' ? '/finish-profile' : stage === 'ready' ? '/' : '/sign-in';

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.inner}>
        <Ghost size={84} />
        {group ? (
          <>
            <Text style={[type.display, styles.center]}>You’re already in {group.name}</Text>
            <Text style={[type.body, styles.sub]}>You can be in one group at a time. To join this one, leave yours first, then open the link again.</Text>
          </>
        ) : (
          <>
            <Text style={[type.display, styles.center]}>{good ? 'Your friends are waiting' : 'That link doesn’t look right'}</Text>
            <Text style={[type.body, styles.sub]}>
              {good ? 'They challenge each other to things like 100 pull-ups or a 5-mile run, and see who gets the most XP.' : 'Ask your friend for the code. It’s 6 letters and numbers.'}
            </Text>
            {good ? <Text style={styles.code}>{code}</Text> : null}
          </>
        )}
        <View style={{ alignSelf: 'stretch' }}>
          <Button label={group ? `Open ${group.name}` : good ? 'Join them' : 'Open Phantom Labs'} disabled={stage === 'loading'} onPress={() => router.replace(next)} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inner: { flex: 1, padding: space.xl, gap: space.xl, justifyContent: 'center', alignItems: 'center', maxWidth: 440, width: '100%', alignSelf: 'center' },
  center: { textAlign: 'center' },
  sub: { textAlign: 'center', color: colors.textMuted },
  code: { color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: 8 },
});
