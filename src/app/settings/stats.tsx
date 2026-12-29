import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { BackHeader, Card, Screen, SectionLabel, Stat } from '../../components/ui';
import * as api from '../../lib/api';
import { errorText } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';

const short = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Moderators only: are people coming back? Totals, never names. */
export default function Stats() {
  const [stats, setStats] = useState<api.AppStats | null>(null);
  const [error, setError] = useState('');
  const [loadedAt, setLoadedAt] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .appStats()
      .then((s) => {
        if (!alive) return;
        setStats(s);
        setLoadedAt(Date.now());
      })
      .catch((e) => alive && setError(errorText(e)));
    return () => {
      alive = false;
    };
  }, []);

  const most = Math.max(1, ...(stats?.days ?? []).map((d) => d.active));
  const clock = stats?.last_tick ? Math.round((loadedAt - new Date(stats.last_tick).getTime()) / 60000) : null;

  return (
    <Screen>
      <BackHeader eyebrow="Moderators" title="App numbers" />
      {error ? <Text style={type.body}>{error}</Text> : null}
      {!stats && !error ? <ActivityIndicator color={colors.primary} /> : null}
      {stats ? (
        <>
          <Card style={{ flexDirection: 'row' }}>
            <Stat label="Active today" value={stats.today} />
            <Stat label="Last 7 days" value={stats.week} />
            <Stat label="Accounts" value={stats.people} />
          </Card>
          <Card style={{ gap: 4 }}>
            <Text style={type.label}>Came back the next day</Text>
            <Text style={styles.big}>{stats.back === null ? 'Not enough days yet' : `${stats.back}%`}</Text>
            <Text style={type.small}>Out of everyone who did something on a day last week, how many did something the day after. This is the number to grow.</Text>
          </Card>
          <Card style={{ gap: space.sm }}>
            <SectionLabel>People active each day</SectionLabel>
            {[...stats.days].reverse().map((d) => (
              <View key={d.day} style={styles.row} accessibilityLabel={`${short(d.day)}: ${d.active} active, ${d.joined} new`}>
                <Text style={[type.small, { width: 52 }]}>{short(d.day)}</Text>
                <View style={{ flex: 1 }}>
                  <View style={[styles.bar, { width: `${(d.active / most) * 100}%` }]} />
                </View>
                <Text style={styles.n}>{d.active}</Text>
                <Text style={[type.small, { width: 48, fontSize: 12, textAlign: 'right' }]}>{d.joined ? `+${d.joined} new` : ''}</Text>
              </View>
            ))}
          </Card>
          <Card style={{ gap: 4 }}>
            <Text style={type.label}>Reminders</Text>
            <Text style={type.body}>
              {stats.devices} {stats.devices === 1 ? 'person has' : 'people have'} them on.
            </Text>
            <Text style={type.small}>
              {clock !== null
                ? `The clock last ran ${clock < 2 ? 'just now' : `${clock} min ago`}.${stats.devices && clock > 30 ? ' It should run every 10 minutes: check step 16 in the README.' : ''}`
                : stats.devices
                  ? 'The clock hasn’t run yet. If this doesn’t change in 15 minutes, check step 16 in the README.'
                  : 'The clock starts when the first person turns them on.'}
            </Text>
          </Card>
          <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>Totals only. “Active” means they added something to a challenge. Days are in UTC.</Text>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  big: { color: colors.text, fontSize: 30, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bar: { height: 10, borderRadius: 4, backgroundColor: colors.primary, minWidth: 2 },
  n: { color: colors.text, fontWeight: '700', fontSize: 13, width: 24, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
