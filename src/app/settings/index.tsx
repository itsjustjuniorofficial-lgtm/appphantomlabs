import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { BackHeader, Card, LinkRow, Screen } from '../../components/ui';
import { isModerator } from '../../lib/api';
import { confirmAsk } from '../../lib/confirm';
import { errorText, useStore } from '../../lib/store';
import { colors, type } from '../../lib/theme';

export default function Settings() {
  const { user, signOut, deleteAccount } = useStore();
  const [mod, setMod] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    isModerator().then((m) => alive && setMod(m));
    return () => {
      alive = false;
    };
  }, []);
  if (!user) return null;
  const run = (work: Promise<unknown>) => work.catch((e) => setError(errorText(e)));

  return (
    <Screen>
      <BackHeader eyebrow={user.username} title="Settings" />
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      <Card style={{ paddingVertical: 4 }}>
        <LinkRow icon="notifications-outline" label="Reminders" onPress={() => router.push('/settings/reminders')} />
        <LinkRow icon="lock-closed-outline" label="Change password" onPress={() => router.push('/settings/password')} />
        <LinkRow icon="ban-outline" label="Blocked people" onPress={() => router.push('/settings/blocked')} last />
      </Card>
      <Card style={{ paddingVertical: 4 }}>
        <LinkRow icon="help-circle-outline" label="Help & support" onPress={() => router.push('/legal/support')} />
        <LinkRow icon="shield-outline" label="Privacy policy" onPress={() => router.push('/legal/privacy')} />
        <LinkRow icon="document-text-outline" label="Terms of use" onPress={() => router.push('/legal/terms')} last />
      </Card>
      {mod ? (
        <Card style={{ paddingVertical: 4 }}>
          <LinkRow icon="shield-checkmark-outline" label="Reported messages" onPress={() => router.push('/settings/moderate')} />
          <LinkRow icon="stats-chart-outline" label="App numbers" onPress={() => router.push('/settings/stats')} last />
        </Card>
      ) : null}
      <Card style={{ paddingVertical: 4 }}>
        <LinkRow icon="log-out-outline" label="Sign out" onPress={() => confirmAsk('Sign out?', 'Everything is saved to your account. Log back in any time.', 'Sign out', () => run(signOut()))} />
        <LinkRow
          icon="trash-outline"
          label="Delete account"
          danger
          last
          onPress={() =>
            confirmAsk('Delete account?', 'This removes your profile, XP, messages and everything else, for good. You leave your group too. You can’t undo it.', 'Delete', () => run(deleteAccount()))
          }
        />
      </Card>
    </Screen>
  );
}
