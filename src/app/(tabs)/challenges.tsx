import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { ChallengeCard, LogRow } from '../../components/ChallengeBits';
import { Button, Card, Header, Screen, SectionLabel } from '../../components/ui';
import { toJudge } from '../../lib/challenges';
import { useLiveGroup, useStore } from '../../lib/store';
import { space, type } from '../../lib/theme';

/** Every challenge in your group: what to vote on, what's going, what's over. */
export default function Challenges() {
  const { group, user } = useStore();
  useLiveGroup();
  if (!group || !user) return null;
  const judge = toJudge(group, user.id).slice(0, 4);

  return (
    <Screen dock={<Button label="New challenge" icon="flash" onPress={() => router.push('/challenge/new')} />}>
      <Header title="Challenges" />
      {judge.length ? (
        <View style={{ gap: 10 }}>
          <SectionLabel>Do you buy it?</SectionLabel>
          <Card style={{ gap: space.lg }}>
            {judge.map(({ challenge, log }) => (
              <LogRow key={log.id} c={challenge} log={log} showTitle />
            ))}
          </Card>
        </View>
      ) : null}
      <View style={{ gap: 10 }}>
        <SectionLabel>Going on now</SectionLabel>
        {group.live.map((c) => (
          <ChallengeCard key={c.id} c={c} />
        ))}
        {group.live.length ? null : <Text style={type.body}>Nothing right now. Somebody has to start it.</Text>}
      </View>
      {group.past.length ? (
        <View style={{ gap: 10 }}>
          <SectionLabel>Over</SectionLabel>
          {group.past.map((c) => (
            <ChallengeCard key={c.id} c={c} />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
