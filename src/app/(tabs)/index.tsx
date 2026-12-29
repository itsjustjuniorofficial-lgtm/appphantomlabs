import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChallengeCard } from '../../components/ChallengeBits';
import { RemindersCard } from '../../components/Reminders';
import { Avatar, Button, Card, ProgressBar, Screen, SectionLabel } from '../../components/ui';
import { boardLine, timeLeft } from '../../lib/challenges';
import { tapFeel } from '../../lib/feel';
import { inviteMessage, shareText, weekEndsAt, type Group } from '../../lib/group';
import { useLiveGroup, useStore } from '../../lib/store';
import { colors, radius, space, type } from '../../lib/theme';

/** Your group: who has the most XP this week, and what's going on. */
export default function GroupTab() {
  const { group, user, nameOf } = useStore();
  useLiveGroup();
  if (!group || !user) return null;
  const me = user.id;
  const alone = group.members.length === 1;
  const most = Math.max(1, group.members[0].weekXp);
  const line = boardLine(group.members, me);

  return (
    <Screen
      dock={<Button label={alone ? 'Set up the first challenge' : 'Challenge your friends'} icon="flash" onPress={() => router.push('/challenge/new')} />}
    >
      <View style={styles.head}>
        <Pressable onPress={() => router.push('/group')} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`${group.name}. People and settings`}>
          <Text style={type.label}>Your group</Text>
          <Text style={[type.display, { marginTop: 4 }]} numberOfLines={1} adjustsFontSizeToFit>
            {group.name}
          </Text>
        </Pressable>
        <SharePill group={group} />
      </View>

      <View style={{ gap: 2 }}>
        <View style={{ marginBottom: 6 }}>
          <SectionLabel right={<Text style={type.small}>{timeLeft(weekEndsAt())}</Text>}>This week’s XP</SectionLabel>
        </View>
        {group.members.map((m, i) => (
          <Pressable
            key={m.id}
            onPress={() => (m.id === me ? router.navigate('/profile') : router.push(`/user/${m.username}`))}
            style={[styles.row, m.id === me && styles.rowMe]}
            accessibilityRole="button"
            accessibilityLabel={`${i + 1}. ${m.id === me ? 'You' : m.username}, ${m.weekXp} XP this week`}
          >
            <Text style={styles.place}>{i + 1}</Text>
            <Avatar uri={m.avatarUri} name={m.username} size={36} me={m.id === me} />
            <View style={{ flex: 1, gap: 7 }}>
              <View style={styles.between}>
                <Text style={[type.heading, { flexShrink: 1 }]} numberOfLines={1}>
                  {m.id === me ? 'You' : m.username}
                </Text>
                <Text style={[type.heading, { fontVariant: ['tabular-nums'] }]}>{m.weekXp.toLocaleString('en-US')}</Text>
              </View>
              <ProgressBar value={m.weekXp / most} />
            </View>
          </Pressable>
        ))}
        {line ? <Text style={[type.small, { color: colors.text, marginTop: 10 }]}>{line}</Text> : null}
        {group.lastWeek && !alone ? (
          <Text style={[type.small, { marginTop: line ? 2 : 10 }]}>
            Last week: {group.lastWeek.id === me ? 'you' : nameOf(group.lastWeek.id)} won with {group.lastWeek.xp.toLocaleString('en-US')} XP.
          </Text>
        ) : null}
      </View>

      {alone ? <InviteCard group={group} /> : null}
      <RemindersCard />

      {group.live.length ? (
        <View style={{ gap: 10 }}>
          <SectionLabel>Going on now</SectionLabel>
          {group.live.map((c) => (
            <ChallengeCard key={c.id} c={c} />
          ))}
        </View>
      ) : !alone ? (
        <Card style={{ gap: 4 }}>
          <Text style={type.heading}>Nothing going on yet</Text>
          <Text style={type.small}>Pick something hard and send it to everyone. The first one to finish gets 25 XP extra.</Text>
        </Card>
      ) : null}
    </Screen>
  );
}

function useShare(group: Group) {
  const path = usePathname();
  const [note, setNote] = useState('');
  async function share() {
    tapFeel();
    const r = await shareText(inviteMessage(group, path));
    setNote(r === 'copied' ? 'Copied' : r === 'failed' ? group.code : '');
    if (r === 'copied') setTimeout(() => setNote(''), 2500);
  }
  return { note, share };
}

/** The code, top right. Tap it to send it. */
function SharePill({ group }: { group: Group }) {
  const { note, share } = useShare(group);
  return (
    <Pressable onPress={share} style={styles.pill} accessibilityRole="button" accessibilityLabel={`Share your group’s code, ${group.code}`}>
      <Ionicons name={note === 'Copied' ? 'checkmark' : 'share-outline'} size={15} color={colors.text} />
      <Text style={styles.code}>{note || group.code}</Text>
    </Pressable>
  );
}

function InviteCard({ group }: { group: Group }) {
  const { note, share } = useShare(group);
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 4 }}>
        <Text style={type.heading}>It’s just you in here</Text>
        <Text style={type.small}>Send your friends the code. When they sign up they type it in, and they’re in {group.name}. Up to 8 people.</Text>
      </View>
      <Text style={styles.bigCode} selectable>
        {group.code}
      </Text>
      <Button label={note === 'Copied' ? 'Copied. Paste it to them' : 'Send it to your friends'} icon="share-outline" onPress={share} />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingVertical: 8,
    paddingHorizontal: 13,
    marginBottom: 2,
  },
  code: { color: colors.text, fontSize: 14, fontWeight: '700', letterSpacing: 1 },
  bigCode: { color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: 8, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: 'transparent' },
  rowMe: { borderColor: colors.primary, backgroundColor: '#141415' },
  place: { width: 12, color: colors.textMuted, fontWeight: '700', fontSize: 15 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
});
