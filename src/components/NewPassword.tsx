import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { setPasswordFromLink } from '../lib/api';
import { hideLogin, leaveRecovery, type Recovery } from '../lib/recovery';
import { errorText } from '../lib/store';
import { colors, space, type } from '../lib/theme';
import { Field } from './forms';
import { Button } from './ui';

/** Where the "Forgot password" email link lands (website only). */
export function NewPassword({ recovery }: { recovery: Recovery }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // The router writes the full address back once when it starts, so clean it again after that.
  useEffect(() => {
    const timers = [0, 300, 1000].map((ms) => setTimeout(hideLogin, ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  async function save() {
    if (recovery === 'expired') return;
    setBusy(true);
    setError(null);
    try {
      await setPasswordFromLink(recovery, password);
      setDone(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
          {recovery === 'expired' ? (
            <View style={{ gap: space.md }}>
              <Text style={type.title}>That link doesn’t work anymore</Text>
              <Text style={type.body}>Links work once and only for a short time. Ask for a new one: Log in → Forgot password.</Text>
              <Button label="Back to Phantom Labs" onPress={leaveRecovery} />
            </View>
          ) : done ? (
            <View style={{ gap: space.md }}>
              <Text style={type.title}>Password changed</Text>
              <Text style={type.body}>Use the new one from now on. If you have the phone app, log in there with it.</Text>
              <Button label="Continue" onPress={leaveRecovery} />
            </View>
          ) : (
            <View style={{ gap: space.md }}>
              <Text style={type.title}>Pick a new password</Text>
              <Field
                label="New password"
                value={password}
                onChangeText={setPassword}
                placeholder="At least 8 characters"
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                accessibilityLabel="New password"
              />
              {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
              <Button label={busy ? 'Saving…' : 'Save password'} disabled={busy || password.length < 8} onPress={save} />
              <Button label="Cancel" variant="ghost" disabled={busy} onPress={leaveRecovery} />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  inner: { flexGrow: 1, padding: space.xl, justifyContent: 'center', maxWidth: 480, width: '100%', alignSelf: 'center' },
});
