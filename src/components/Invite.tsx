import { usePathname, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import * as api from '../lib/api';
import { tapFeel, winFeel } from '../lib/feel';
import { clearPendingInvite, INVITE_TEXT, pendingInvite, shareInvite } from '../lib/invite';
import { errorText, useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';
import { Button } from './ui';

/** "Invite friends": shares your link (or copies it on a computer). */
export function InviteButton({ variant = 'primary', showCount }: { variant?: 'primary' | 'ghost'; showCount?: boolean }) {
  const { user } = useStore();
  const path = usePathname();
  const [note, setNote] = useState('');
  const [joined, setJoined] = useState(0);
  const me = user?.id;

  useFocusEffect(
    useCallback(() => {
      if (!me || !showCount) return;
      let alive = true;
      api.invitesJoined(me).then((n) => alive && setJoined(n));
      return () => {
        alive = false;
      };
    }, [me, showCount])
  );

  if (!user) return null;
  async function go() {
    tapFeel();
    const r = await shareInvite(user!.username, path);
    setNote(
      r === 'copied'
        ? 'Link copied. Paste it to your friends 👻'
        : r === 'shared'
          ? 'Sent! When they join, you’re friends and you both get +50 XP.'
          : r === 'failed'
            ? 'Couldn’t share. Try again.'
            : ''
    );
  }

  return (
    <View style={{ gap: 6 }}>
      <Button label="Invite friends" variant={variant} icon="paper-plane-outline" onPress={go} />
      {note ? <Text style={[type.small, { textAlign: 'center', color: colors.success }]}>{note}</Text> : null}
      {showCount && joined > 0 ? (
        <Text style={[type.small, { textAlign: 'center' }]}>
          {joined} friend{joined === 1 ? '' : 's'} joined with your link
        </Text>
      ) : null}
    </View>
  );
}

/** Track: "@x invited you", after sign-up and the check-in. */
export function InviteWelcome() {
  const { user } = useStore();
  const [from, setFrom] = useState<string | null>(null);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      pendingInvite().then((u) => {
        if (!alive) return;
        // Your own link opened on this device: nothing to accept.
        if (u && u === user?.username) {
          clearPendingInvite();
          return;
        }
        setFrom(u);
      });
      return () => {
        alive = false;
      };
    }, [user?.username])
  );

  if (!from && !result) return null;

  async function add() {
    if (!from) return;
    setBusy(true);
    try {
      const r = await api.acceptInvite(from);
      setResult(INVITE_TEXT[r]);
      if (r === 'joined' || r === 'friends') winFeel();
      clearPendingInvite();
      setFrom(null);
    } catch (e) {
      setResult(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View
      style={{
        gap: space.sm,
        padding: space.lg,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: soft(colors.primary, 0.5),
        backgroundColor: soft(colors.primary, 0.12),
      }}
    >
      {from ? (
        <>
          <Text style={type.heading}>@{from} invited you 👻</Text>
          <Text style={type.small}>Add them as a friend to see each other’s streaks. You both get +50 XP.</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button label="Add friend" icon="person-add" disabled={busy} onPress={add} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="No thanks"
                variant="ghost"
                onPress={() => {
                  clearPendingInvite();
                  setFrom(null);
                }}
              />
            </View>
          </View>
        </>
      ) : (
        <Text style={type.body}>{result}</Text>
      )}
    </View>
  );
}
