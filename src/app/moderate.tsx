import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { BackHeader, Button, Card, Screen, SectionLabel } from '../components/ui';
import * as api from '../lib/api';
import { confirmAsk } from '../lib/confirm';
import { errorText } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';

function timeAgo(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `${min}m ago`;
  if (min < 60 * 24) return `${Math.round(min / 60)}h ago`;
  return `${Math.round(min / 60 / 24)}d ago`;
}

/** Moderators only: reported Community messages and banned people. */
export default function Moderate() {
  const [mod, setMod] = useState<boolean | null>(null);
  const [queue, setQueue] = useState<api.ReportedMessage[] | null>(null);
  const [bans, setBans] = useState<api.BannedPerson[]>([]);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    api.isModerator().then(async (m) => {
      if (!alive) return;
      setMod(m);
      if (!m) return;
      try {
        const [q, b] = await Promise.all([api.modQueue(), api.modBans()]);
        if (!alive) return;
        setQueue(q);
        setBans(b);
      } catch (e) {
        if (alive) setError(errorText(e));
      }
    });
    return () => {
      alive = false;
    };
  }, [version]);

  function act(m: api.ReportedMessage, action: 'remove' | 'keep' | 'ban') {
    const go = () =>
      api
        .modAct(m.messageId, action)
        .then(() => setVersion((v) => v + 1))
        .catch((e) => setError(errorText(e)));
    if (action === 'ban')
      confirmAsk(`Ban @${m.author} from Community?`, 'Their message is removed and they can’t post until you unban them.', 'Ban', go);
    else go();
  }

  function unban(p: api.BannedPerson) {
    api
      .modUnban(p.userId)
      .then(() => setVersion((v) => v + 1))
      .catch((e) => setError(errorText(e)));
  }

  return (
    <Screen>
      <BackHeader eyebrow="Community" title="Reports" />
      {mod === null ? (
        <ActivityIndicator color={colors.primary} />
      ) : !mod ? (
        <Text style={type.body}>This page is for Community moderators.</Text>
      ) : (
        <>
          <Text style={type.body}>
            Messages people reported. A message is hidden for everyone after 3 reports. Remove it, keep it (shows it again), or ban the person
            from posting.
          </Text>
          {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
          {queue === null ? (
            <ActivityIndicator color={colors.primary} />
          ) : queue.length ? (
            queue.map((m) => (
              <Card key={m.messageId} style={{ gap: space.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <Text style={[type.heading, { flex: 1 }]}>@{m.author}</Text>
                  {m.hidden ? <Tag text="Hidden" /> : null}
                  {m.authorBanned ? <Tag text="Banned" /> : null}
                </View>
                <Text style={type.body}>{m.text}</Text>
                <Text style={type.small}>
                  {m.reports} report{m.reports === 1 ? '' : 's'}
                  {m.reasons.some((r) => r !== 'other') ? ` · ${m.reasons.join(', ')}` : ''} · last{' '}
                  {timeAgo(m.lastReport)}
                </Text>
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <View style={{ flex: 1 }}>
                    <Button label="Remove" onPress={() => act(m, 'remove')} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button label="Keep" variant="ghost" onPress={() => act(m, 'keep')} />
                  </View>
                  {!m.authorBanned ? (
                    <View style={{ flex: 1 }}>
                      <Button label="Ban" variant="ghost" onPress={() => act(m, 'ban')} />
                    </View>
                  ) : null}
                </View>
              </Card>
            ))
          ) : (
            <Text style={[type.small, { textAlign: 'center', padding: space.lg }]}>No reports right now. 👻</Text>
          )}

          {bans.length ? (
            <>
              <SectionLabel>Banned from posting</SectionLabel>
              <Card style={{ gap: space.md }}>
                {bans.map((b) => (
                  <View key={b.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                    <Text style={[type.body, { flex: 1 }]}>@{b.username}</Text>
                    <View style={{ width: 120 }}>
                      <Button label="Unban" variant="ghost" onPress={() => unban(b)} />
                    </View>
                  </View>
                ))}
              </Card>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Tag({ text }: { text: string }) {
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.dangerSoft }}>
      <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '800' }}>{text}</Text>
    </View>
  );
}
