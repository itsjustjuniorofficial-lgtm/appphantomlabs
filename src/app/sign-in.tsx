import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ageBlock, BirthdayInput, cleanUsername, Field, parseBirthdate } from '../components/forms';
import { Button, Segmented } from '../components/ui';
import { NOT_CONFIRMED, resendConfirmation, sendPasswordReset } from '../lib/api';
import { ageOn } from '../lib/dates';
import { pendingInvite } from '../lib/invite';
import { errorText, useStore } from '../lib/store';
import { colors, space, type } from '../lib/theme';
import { MIN_AGE } from '../lib/types';

type Mode = 'signup' | 'login';

/** Create an account or log in (email + password, stored in Supabase Auth). */
export default function SignIn() {
  const { signUp, signIn } = useStore();
  const [mode, setMode] = useState<Mode>('signup');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [birth, setBirth] = useState({ mm: '', dd: '', yyyy: '' });
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [invitedBy, setInvitedBy] = useState<string | null>(null);

  useEffect(() => {
    ageBlock
      .get()
      .then(setBlocked)
      .catch(() => {});
    pendingInvite().then(setInvitedBy);
  }, []);

  const handle = cleanUsername(username);
  const birthdate = parseBirthdate(birth.mm, birth.dd, birth.yyyy);
  const emailOk = /\S+@\S+\.\S+/.test(email.trim());
  const canSignUp = name.trim().length > 0 && handle.length >= 3 && emailOk && password.length >= 8 && !!birthdate;
  const canLogIn = emailOk && password.length > 0;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  function submitSignUp() {
    if (!birthdate) return;
    if (ageOn(birthdate) < MIN_AGE) {
      ageBlock.set().catch(() => {});
      setBlocked(true);
      return;
    }
    run(async () => {
      const ready = await signUp({ email: email.trim(), password, name: name.trim(), username: handle, birthdate });
      if (!ready) {
        setMode('login');
        setNotice(`We sent a link to ${email.trim()}. Tap it to confirm your email, then log in here. Not there? Check your spam folder.`);
      }
    });
  }

  if (blocked) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={[styles.inner, { alignItems: 'center' }]}>
          <Text style={[type.title, { textAlign: 'center' }]}>Sorry, you can’t use Phantom Labs yet</Text>
          <Text style={[type.small, { fontSize: 15, textAlign: 'center' }]}>
            You need to be {MIN_AGE} or older to create an account. We’d love to see you back when you are.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>P</Text>
            </View>
            <Text style={[type.display, { fontSize: 34 }]}>Phantom Labs</Text>
            <Text style={[type.small, { fontSize: 15, textAlign: 'center' }]}>Build better habits. Earn XP. Climb the ranks.</Text>
            {invitedBy ? (
              <Text style={[type.body, { color: colors.accent, textAlign: 'center' }]}>👻 @{invitedBy} invited you. Sign up to join them.</Text>
            ) : null}
          </View>

          <View style={{ gap: space.md }}>
            <Segmented
              options={[
                { value: 'signup', label: 'Create account' },
                { value: 'login', label: 'Log in' },
              ]}
              value={mode}
              onChange={(m) => {
                setMode(m);
                setError(null);
              }}
            />

            {notice ? (
              <View style={styles.notice}>
                <Text style={[type.body, { color: colors.accent }]}>{notice}</Text>
              </View>
            ) : null}

            {mode === 'signup' ? (
              <>
                <Field label="First name" value={name} onChangeText={setName} placeholder="Phantom" autoCapitalize="words" />
                <Field
                  label="Username"
                  value={handle}
                  onChangeText={setUsername}
                  placeholder="og.phantom"
                  autoCapitalize="none"
                  hint="This is what the community sees. Don't use your full name."
                />
              </>
            ) : null}
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
              secureTextEntry
              autoCapitalize="none"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />
            {mode === 'signup' ? <BirthdayInput {...birth} onChange={(part, value) => setBirth((b) => ({ ...b, [part]: value }))} /> : null}

            {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}

            <View style={{ marginTop: space.sm }}>
              {mode === 'signup' ? (
                <Button label={busy ? 'Creating account…' : 'Create account'} disabled={!canSignUp || busy} onPress={submitSignUp} />
              ) : (
                <Button
                  label={busy ? 'Logging in…' : 'Log in'}
                  disabled={!canLogIn || busy}
                  onPress={() => run(() => signIn(email.trim(), password))}
                />
              )}
            </View>
            {mode === 'login' && error === NOT_CONFIRMED ? (
              <Pressable
                style={{ alignSelf: 'center', padding: space.sm }}
                onPress={() =>
                  run(async () => {
                    await resendConfirmation(email.trim());
                    setNotice(`We sent a new confirmation link to ${email.trim()}. Check your spam folder too.`);
                  })
                }
              >
                <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600' }}>Resend confirmation email</Text>
              </Pressable>
            ) : null}
            {mode === 'login' ? (
              <Pressable
                style={{ alignSelf: 'center', padding: space.sm }}
                onPress={() =>
                  emailOk
                    ? run(async () => {
                        await sendPasswordReset(email.trim());
                        setNotice(`If an account exists for ${email.trim()}, we sent a link to reset the password.`);
                      })
                    : setError('Type your email above first.')
                }
              >
                <Text style={{ color: colors.textMuted, fontSize: 14 }}>Forgot password?</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => router.push('/legal/privacy')} style={{ alignSelf: 'center', padding: space.sm }} accessibilityRole="link">
              <Text style={{ color: colors.textFaint, fontSize: 12 }}>Privacy policy</Text>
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
  brand: { alignItems: 'center', gap: space.sm },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  logoText: { color: colors.accent, fontSize: 30, fontWeight: '800' },
  notice: { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderWidth: 1, borderRadius: 12, padding: space.md },
});
