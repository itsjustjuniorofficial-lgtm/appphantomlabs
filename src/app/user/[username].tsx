import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Linkified } from '../../components/Linkified';
import { Avatar, BackHeader, Button, Card, RankBadge, Screen, Stat } from '../../components/ui';
import { blockUser, getProfileByUsername, myBlocks, unblockUser } from '../../lib/api';
import { confirmAsk } from '../../lib/confirm';
import { monthYear } from '../../lib/dates';
import { rankFor } from '../../lib/ranks';
import { errorText, useStore } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';
import type { PublicProfile } from '../../lib/types';

/** A friend's profile: picture, rank, XP and bio. */
export default function PublicProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { user, group } = useStore();
  const name = String(username ?? '');
  const [profile, setProfile] = useState<PublicProfile | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    getProfileByUsername(name)
      .then(setProfile)
      .catch((e) => setError(errorText(e)));
  }, [name]);
  const id = profile?.id;
  const reload = useCallback(() => {
    if (!id) return;
    myBlocks()
      .then((b) => setBlocked(b.some((x) => x.userId === id)))
      .catch(() => {});
  }, [id]);
  useEffect(reload, [reload]);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      reload();
    }
  }

  const week = group?.members.find((m) => m.id === id)?.weekXp;
  return (
    <Screen>
      <BackHeader title={name} />
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      {profile === undefined && !error ? <ActivityIndicator color={colors.primary} /> : null}
      {profile === null ? <Text style={type.body}>This person isn’t here anymore.</Text> : null}
      {profile ? (
        <>
          <View style={styles.hero}>
            <Avatar uri={profile.avatarUri} name={profile.username} size={96} ringColor={rankFor(profile.xp).color} me={user?.id === id} />
            <RankBadge xp={profile.xp} />
            {profile.bio ? <Linkified text={profile.bio} style={[type.body, styles.bio]} /> : null}
          </View>
          <Card style={{ flexDirection: 'row' }}>
            <Stat label="Total XP" value={profile.xp.toLocaleString('en-US')} />
            {week === undefined ? null : <Stat label="This week" value={week.toLocaleString('en-US')} />}
            <Stat label="Joined" value={monthYear(profile.joined)} />
          </Card>
          {user?.id === id ? null : (
            <View style={{ gap: space.md }}>
              {blocked ? (
                <Button label="Unblock" variant="ghost" icon="ban-outline" disabled={busy} onPress={() => act(() => unblockUser(profile.id))} />
              ) : (
                <Button
                  label={`Block ${profile.username}`}
                  variant="ghost"
                  icon="ban-outline"
                  disabled={busy}
                  onPress={() => confirmAsk(`Block ${profile.username}?`, 'You won’t see their messages anymore. They aren’t told.', 'Block', () => act(() => blockUser(profile.id)))}
                />
              )}
              <Text style={[type.small, { textAlign: 'center' }]}>Something wrong? Tap one of their messages in Chat to report it.</Text>
            </View>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.md, paddingVertical: space.md },
  bio: { textAlign: 'center', color: colors.textMuted, maxWidth: 320 },
});
