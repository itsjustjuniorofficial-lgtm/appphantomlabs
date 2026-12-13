import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui';
import { ageOn } from '../lib/dates';
import { useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import { MIN_AGE } from '../lib/types';

const AGE_BLOCK_KEY = 'phantom-labs:age-block';

function parseBirthdate(mm: string, dd: string, yyyy: string): string | null {
  const m = Number(mm);
  const d = Number(dd);
  const y = Number(yyyy);
  if (!m || !d || yyyy.length !== 4 || y < 1900) return null;
  const date = new Date(y, m - 1, d);
  if (date.getMonth() !== m - 1 || date.getDate() !== d || date > new Date()) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * Placeholder sign-in: saves the profile on the phone. Real accounts
 * (email / Apple / Google) come with the Supabase backend.
 *
 * Age gate: Phantom Labs is 13+. The birthday question doesn't say the
 * minimum up front (so people can't just pick an older year), and a blocked
 * device stays blocked instead of letting someone retry with another date.
 */
export default function SignIn() {
  const { signIn } = useStore();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [mm, setMm] = useState('');
  const [dd, setDd] = useState('');
  const [yyyy, setYyyy] = useState('');
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(AGE_BLOCK_KEY)
      .then((v) => setBlocked(v === '1'))
      .catch(() => {});
  }, []);

  const cleanUsername = username
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 20);
  const birthdate = parseBirthdate(mm, dd, yyyy);
  const valid = name.trim().length > 0 && cleanUsername.length >= 3 && /\S+@\S+\.\S+/.test(email) && !!birthdate;
  const showDateError = mm.length > 0 && dd.length > 0 && yyyy.length === 4 && !birthdate;

  function submit() {
    if (!birthdate) return;
    if (ageOn(birthdate) < MIN_AGE) {
      AsyncStorage.setItem(AGE_BLOCK_KEY, '1').catch(() => {});
      setBlocked(true);
      return;
    }
    signIn({ name: name.trim(), username: cleanUsername, email: email.trim(), birthdate });
  }

  if (blocked) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={[styles.inner, { alignItems: 'center' }]}>
          <Text style={[type.title, { textAlign: 'center' }]}>Sorry, you can't use Phantom Labs yet</Text>
          <Text style={[type.small, { fontSize: 15, textAlign: 'center' }]}>
            You need to be {MIN_AGE} or older to create an account. We'd love to see you back when you are.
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
          </View>

          <View style={{ gap: space.md }}>
            <Field label="First name" value={name} onChangeText={setName} placeholder="Robertson" autoCapitalize="words" />
            <Field
              label="Username"
              value={cleanUsername}
              onChangeText={setUsername}
              placeholder="phantom.rob"
              autoCapitalize="none"
              hint="This is what the community sees. Don't use your full name."
            />
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <View style={{ gap: 6 }}>
              <Text style={type.label}>Birthday</Text>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <TextInput
                  value={mm}
                  onChangeText={(t) => setMm(t.replace(/\D/g, '').slice(0, 2))}
                  placeholder="MM"
                  keyboardType="number-pad"
                  placeholderTextColor={colors.textFaint}
                  style={[styles.input, { flex: 1 }]}
                  accessibilityLabel="Birth month"
                />
                <TextInput
                  value={dd}
                  onChangeText={(t) => setDd(t.replace(/\D/g, '').slice(0, 2))}
                  placeholder="DD"
                  keyboardType="number-pad"
                  placeholderTextColor={colors.textFaint}
                  style={[styles.input, { flex: 1 }]}
                  accessibilityLabel="Birth day"
                />
                <TextInput
                  value={yyyy}
                  onChangeText={(t) => setYyyy(t.replace(/\D/g, '').slice(0, 4))}
                  placeholder="YYYY"
                  keyboardType="number-pad"
                  placeholderTextColor={colors.textFaint}
                  style={[styles.input, { flex: 1.6 }]}
                  accessibilityLabel="Birth year"
                />
              </View>
              <Text style={[type.small, { fontSize: 12 }, showDateError && { color: colors.danger }]}>
                {showDateError ? "That date doesn't look right." : 'Only used to confirm your age. Never shown to anyone.'}
              </Text>
            </View>

            <View style={{ marginTop: space.sm }}>
              <Button label="Continue" disabled={!valid} onPress={submit} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, hint, ...input }: { label: string; hint?: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.textFaint} style={styles.input} {...input} />
      {hint ? <Text style={[type.small, { fontSize: 12 }]}>{hint}</Text> : null}
    </View>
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
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 16,
  },
});
