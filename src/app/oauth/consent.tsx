import { Ionicons } from '@expo/vector-icons';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Field } from '../../components/forms';
import { Button, Card, type IconName } from '../../components/ui';
import { ageOn } from '../../lib/dates';
import { errorText, useStore } from '../../lib/store';
import { supabase } from '../../lib/supabase';
import { colors, space, type } from '../../lib/theme';

type Request = { id: string; clientName: string; clientSite?: string };

const CAN: [IconName, string][] = [
  ['person-outline', 'Know your first name, username and age, so its advice fits you'],
  ['eye-outline', 'See your habits, goals, plan, streak, XP, rank and badges'],
  ['checkmark-done-outline', 'Check off habits (not photo ones) and add or change habits and goals'],
  ['calendar-outline', 'Do your Sunday check-in with you'],
  ['people-outline', 'Read Community and the leaderboards, add friends, and post as you (marked “via AI”)'],
];
const CANT: [IconName, string][] = [
  ['lock-closed-outline', 'See your password, email, weight or photos'],
  ['card-outline', 'Change your plan or delete your account'],
];

/**
 * "Log in with Phantom Labs" for Claude, ChatGPT and other AI apps.
 * Supabase's OAuth server sends people here with ?authorization_id=…; they
 * log in if needed, see what the app is asking for, and tap Allow or Deny.
 * Set as the authorization page in Supabase (see the README).
 */
export default function Consent() {
  const { authorization_id } = useLocalSearchParams<{ authorization_id?: string }>();
  const { stage, user, signIn, signOut } = useStore();
  const [request, setRequest] = useState<Request | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState<string | null>(null);

  // Once logged in, ask Supabase what the AI app wants.
  useEffect(() => {
    if (!authorization_id || stage !== 'ready') return;
    let live = true;
    supabase.auth.oauth.getAuthorizationDetails(authorization_id).then(({ data, error: e }) => {
      if (!live) return;
      if (e || !data) return setError(e ? errorText(e) : 'This sign-in link didn’t work. Go back to the AI app and try connecting again.');
      // Already allowed before: go straight back.
      if ('redirect_url' in data) return goTo(data.redirect_url, 'Already connected. Taking you back…');
      let site: string | undefined;
      try {
        site = data.client.uri ? new URL(data.client.uri).host : undefined;
      } catch {}
      setRequest({ id: data.authorization_id, clientName: data.client.name || 'An AI app', clientSite: site });
    });
    return () => {
      live = false;
    };
  }, [authorization_id, stage]);

  function goTo(url: string, message: string) {
    setLeaving(message);
    if (Platform.OS === 'web') globalThis.location?.assign(url);
  }

  async function decide(allow: boolean) {
    if (!request) return;
    setBusy(true);
    setError(null);
    const { data, error: e } = allow
      ? await supabase.auth.oauth.approveAuthorization(request.id, { skipBrowserRedirect: true })
      : await supabase.auth.oauth.denyAuthorization(request.id, { skipBrowserRedirect: true });
    if (e || !data) {
      setError(e ? errorText(e) : 'Something went wrong. Try again.');
      setBusy(false);
      return;
    }
    goTo(data.redirect_url, allow ? `Connected! Taking you back to ${request.clientName}…` : 'Cancelled. Taking you back…');
  }

  const teen = user ? ageOn(user.birthdate) < 18 : false;

  let body;
  if (!authorization_id) {
    body = <Message icon="alert-circle-outline" text="This page opens when you connect Phantom Labs from Claude, ChatGPT or another AI app. Start from there." />;
  } else if (leaving) {
    body = <Message icon="checkmark-circle-outline" text={leaving} />;
  } else if (stage === 'signed-out') {
    body = <LogIn onLogIn={signIn} />;
  } else if (stage === 'needs-profile') {
    body = <Message icon="person-outline" text="Finish setting up your Phantom Labs account first (pick a username), then connect again." />;
  } else if (error) {
    body = <Message icon="alert-circle-outline" text={error} />;
  } else if (!request) {
    body = <Message icon="hourglass-outline" text="Loading…" />;
  } else {
    body = (
      <View style={{ gap: space.lg }}>
        <View style={{ gap: 6 }}>
          <Text style={type.display}>Connect {request.clientName}?</Text>
          {request.clientSite ? <Text style={type.small}>{request.clientSite}</Text> : null}
          <Text style={type.small}>
            {request.clientName} wants to use your Phantom Labs account
            {user ? ` (@${user.username})` : ''}. You can disconnect it any time from the You tab.
          </Text>
        </View>
        <Card style={{ gap: space.md }}>
          <Text style={type.heading}>It will be able to</Text>
          {CAN.map(([icon, line]) => (
            <Row key={line} icon={icon} color={colors.success} text={line} />
          ))}
          <Text style={[type.heading, { marginTop: space.sm }]}>It can’t</Text>
          {CANT.map(([icon, line]) => (
            <Row key={line} icon={icon} color={colors.textMuted} text={line} />
          ))}
        </Card>
        {teen ? (
          <Card style={{ borderColor: colors.gold }}>
            <Text style={type.small}>
              Under 18? Check with a parent or guardian before connecting an AI app. Claude is for 18+ only, and ChatGPT needs a parent’s OK if
              you’re under 18.
            </Text>
          </Card>
        ) : null}
        <Text style={[type.small, { fontSize: 12 }]}>
          What you share goes to {request.clientName} and follows its own privacy rules. Only allow apps you trust.
        </Text>
        <Button label={busy ? 'Connecting…' : 'Allow'} disabled={busy} onPress={() => decide(true)} />
        <Button label="Deny" variant="ghost" disabled={busy} onPress={() => decide(false)} />
        <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>
          Not you?{' '}
          <Text style={{ color: colors.accent }} onPress={() => signOut()}>
            Log out
          </Text>
        </Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={[type.label, { color: colors.accent }]}>Phantom Labs</Text>
        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ icon, color, text }: { icon: IconName; color: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[type.body, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

function Message({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xl }}>
      <Ionicons name={icon} size={40} color={colors.accent} />
      <Text style={[type.body, { textAlign: 'center' }]}>{text}</Text>
    </View>
  );
}

function LogIn({ onLogIn }: { onLogIn: (email: string, password: string) => Promise<void> }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await onLogIn(email.trim(), password);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.lg }}>
      <Text style={type.display}>Log in to connect</Text>
      <Text style={type.small}>An AI app wants to connect to your Phantom Labs account. Log in first and we’ll show you what it’s asking for.</Text>
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={submit} />
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      <Button label={busy ? 'Logging in…' : 'Log in'} disabled={busy || !email.trim() || !password} onPress={submit} />
      <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>
        No account yet?{' '}
        <Link href="/" style={{ color: colors.accent }}>
          Create one
        </Link>{' '}
        first, then connect again.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: space.xl, gap: space.lg, paddingBottom: 60, maxWidth: 520, width: '100%', alignSelf: 'center' },
});
