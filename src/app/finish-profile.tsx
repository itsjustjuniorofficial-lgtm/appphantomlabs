import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ageBlock, BirthdayInput, cleanUsername, Field, parseBirthdate } from '../components/forms';
import { Button } from '../components/ui';
import { ageOn } from '../lib/dates';
import { errorText, useStore } from '../lib/store';
import { colors, space, type } from '../lib/theme';
import { MIN_AGE } from '../lib/types';

/**
 * Shown when someone is signed in but has no profile yet: usually because the
 * username they picked at sign-up was taken in the meantime.
 */
export default function FinishProfile() {
  const { session, profileError, createProfile, signOut } = useStore();
  const meta = (session?.user.user_metadata ?? {}) as { username?: string; display_name?: string; birthdate?: string };
  const [y0, m0, d0] = (meta.birthdate ?? '--').split('-');
  const [name, setName] = useState(meta.display_name ?? '');
  const [username, setUsername] = useState(meta.username ?? '');
  const [birth, setBirth] = useState({ mm: m0 ?? '', dd: d0 ?? '', yyyy: y0 ?? '' });
  const [busy, setBusy] = useState(false);
  const [localError, setError] = useState<string | null>(null);
  const error = localError ?? profileError;
  const [blocked, setBlocked] = useState(false);

  const handle = cleanUsername(username);
  const birthdate = parseBirthdate(birth.mm, birth.dd, birth.yyyy);
  const valid = name.trim().length > 0 && handle.length >= 3 && !!birthdate;

  async function submit() {
    if (!birthdate) return;
    if (ageOn(birthdate) < MIN_AGE) {
      ageBlock.set().catch(() => {});
      setBlocked(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createProfile(handle, name.trim(), birthdate);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  if (blocked) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={[styles.inner, { alignItems: 'center' }]}>
          <Text style={[type.title, { textAlign: 'center' }]}>Sorry, you can’t use Phantom Labs yet</Text>
          <Text style={[type.small, { fontSize: 15, textAlign: 'center' }]}>You need to be {MIN_AGE} or older to create an account.</Text>
          <Button label="Sign out" variant="ghost" onPress={() => signOut()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
          <View style={{ gap: space.sm }}>
            <Text style={type.display}>Almost there</Text>
            <Text style={[type.small, { fontSize: 15 }]}>Pick how you’ll show up in Phantom Labs.</Text>
          </View>
          <View style={{ gap: space.md }}>
            <Field label="First name" value={name} onChangeText={setName} placeholder="Robertson" autoCapitalize="words" />
            <Field
              label="Username"
              value={handle}
              onChangeText={setUsername}
              placeholder="phantom.rob"
              autoCapitalize="none"
              hint="This is what the community sees. Don't use your full name."
            />
            <BirthdayInput {...birth} onChange={(part, value) => setBirth((b) => ({ ...b, [part]: value }))} />
            {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
            <Button label={busy ? 'Saving…' : 'Continue'} disabled={!valid || busy} onPress={submit} />
            <Pressable onPress={() => signOut()} style={{ alignSelf: 'center', padding: space.sm }}>
              <Text style={{ color: colors.textMuted }}>Use a different account</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inner: { flexGrow: 1, padding: space.xl, justifyContent: 'center', gap: space.xxl, maxWidth: 480, width: '100%', alignSelf: 'center' },
});
