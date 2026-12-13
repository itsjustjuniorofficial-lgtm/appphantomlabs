import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/ui';
import { useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';

/**
 * Placeholder sign-in: saves the profile on the phone. Real accounts
 * (email / Apple / Google sign-in) come with the backend.
 */
export default function SignIn() {
  const { signIn } = useStore();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');

  const cleanUsername = username.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 20);
  const valid = name.trim().length > 0 && cleanUsername.length >= 3 && /\S+@\S+\.\S+/.test(email);

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.inner}>
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>P</Text>
          </View>
          <Text style={[type.display, { fontSize: 34 }]}>Phantom Labs</Text>
          <Text style={[type.small, { fontSize: 15, textAlign: 'center' }]}>
            Build better habits. Earn XP. Climb the ranks.
          </Text>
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
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" />
          <View style={{ marginTop: space.sm }}>
            <Button
              label="Continue"
              disabled={!valid}
              onPress={() => signIn({ name: name.trim(), username: cleanUsername, email: email.trim() })}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & React.ComponentProps<typeof TextInput>) {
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
  inner: { flex: 1, padding: space.xl, justifyContent: 'center', gap: space.xxl, maxWidth: 480, width: '100%', alignSelf: 'center' },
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
