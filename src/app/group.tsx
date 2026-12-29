import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Avatar, BackHeader, Button, Card, Screen, SectionLabel } from '../components/ui';
import { confirmAsk } from '../lib/confirm';
import { GROUP_MAX, inviteMessage, shareText, tidyName, type Member } from '../lib/group';
import { checkMessage } from '../lib/moderation';
import { rankFor } from '../lib/ranks';
import { helpFor } from '../lib/safety';
import { errorText, useLiveGroup, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';

/** The people in your group, its code, and leaving it. */
export default function GroupPage() {
  const { group, user, renameGroup, kick, leaveGroup } = useStore();
  const path = usePathname();
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  useLiveGroup();
  if (!group || !user) return null;
  const lead = group.leader === user.id;

  const run = (work: Promise<unknown>) => work.catch((e) => setError(errorText(e)));
  function save() {
    const clean = tidyName(name ?? '');
    const help = helpFor(clean);
    if (help) return setError(help);
    const ok = checkMessage(clean);
    if (!ok.ok) return setError(ok.reason);
    setError('');
    renameGroup(clean).then(
      () => setName(null),
      (e) => setError(errorText(e))
    );
  }
  const remove = (m: Member) => confirmAsk(`Take ${m.username} out?`, 'They leave the group and can’t come back with the code.', 'Take out', () => run(kick(m.id)));

  return (
    <Screen>
      <BackHeader eyebrow="Your group" title={group.name} />
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}

      <Card style={{ gap: space.md, alignItems: 'center' }}>
        <Text style={type.label}>The code</Text>
        <Text style={styles.code} selectable>
          {group.code}
        </Text>
        <View style={{ alignSelf: 'stretch' }}>
          <Button
            label={copied ? 'Copied. Paste it to them' : 'Send it to a friend'}
            icon="share-outline"
            disabled={group.members.length >= GROUP_MAX}
            onPress={async () => setCopied((await shareText(inviteMessage(group, path))) === 'copied')}
          />
        </View>
        <Text style={[type.small, { textAlign: 'center' }]}>
          {group.members.length >= GROUP_MAX ? 'Your group is full.' : `Room for ${GROUP_MAX - group.members.length} more. `}
          {group.teen ? 'This group is for under-18s.' : 'This group is for 18 and over.'}
        </Text>
      </Card>

      <View style={{ gap: 10 }}>
        <SectionLabel>People</SectionLabel>
        <Card style={{ gap: space.lg }}>
          {group.members.map((m) => (
            <View key={m.id} style={styles.person}>
              <Pressable
                onPress={() => (m.id === user.id ? router.navigate('/profile') : router.push(`/user/${m.username}`))}
                style={[styles.person, { flex: 1 }]}
                accessibilityRole="button"
                accessibilityLabel={`Open ${m.username}'s profile`}
              >
                <Avatar uri={m.avatarUri} name={m.username} size={36} me={m.id === user.id} />
                <View style={{ flex: 1 }}>
                  <Text style={type.heading} numberOfLines={1}>
                    {m.id === user.id ? 'You' : m.username}
                  </Text>
                  <Text style={type.small}>
                    {rankFor(m.totalXp).name}
                    {m.id === group.leader ? ' · started the group' : ''}
                  </Text>
                </View>
              </Pressable>
              {lead && m.id !== user.id ? (
                <Pressable onPress={() => remove(m)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Take ${m.username} out of the group`}>
                  <Ionicons name="close" size={20} color={colors.textFaint} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </Card>
      </View>

      {lead ? (
        name === null ? (
          <Button label="Change the name" icon="create-outline" variant="ghost" onPress={() => setName(group.name)} />
        ) : (
          <Card style={{ gap: space.md }}>
            <TextInput value={name} onChangeText={setName} maxLength={20} autoFocus style={styles.input} accessibilityLabel="Group name" />
            <Button label="Save the name" disabled={tidyName(name).length < 3} onPress={save} />
          </Card>
        )
      ) : null}
      <Button
        label="Leave the group"
        variant="danger"
        onPress={() =>
          confirmAsk(
            `Leave ${group.name}?`,
            group.members.length === 1 ? 'You’re the last one, so the group is deleted. You keep your XP.' : 'You keep your XP. To come back, you need the code.',
            'Leave',
            () => run(leaveGroup())
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { color: colors.text, fontSize: 36, fontWeight: '800', letterSpacing: 8 },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 16,
  },
});
