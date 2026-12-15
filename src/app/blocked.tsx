import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Avatar, BackHeader, Button, Card, Screen } from '../components/ui';
import * as api from '../lib/api';
import { errorText } from '../lib/store';
import { colors, space, type } from '../lib/theme';

/** People you've blocked, with Unblock. */
export default function Blocked() {
  const [people, setPeople] = useState<api.BlockedPerson[] | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .myBlocks()
      .then((p) => alive && setPeople(p))
      .catch((e) => {
        if (!alive) return;
        setPeople([]);
        setError(errorText(e));
      });
    return () => {
      alive = false;
    };
  }, [version]);

  function unblock(p: api.BlockedPerson) {
    api
      .unblockUser(p.userId)
      .then(() => setVersion((v) => v + 1))
      .catch((e) => setError(errorText(e)));
  }

  return (
    <Screen>
      <BackHeader eyebrow="You" title="Blocked people" />
      <Text style={type.body}>
        You don’t see messages from people you block, and you can’t be friends. They aren’t told. To block someone, tap one of their messages in
        Community or open their profile.
      </Text>
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      {people === null ? (
        <ActivityIndicator color={colors.primary} />
      ) : people.length ? (
        <Card style={{ gap: space.md }}>
          {people.map((p) => (
            <View key={p.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Avatar uri={p.avatarUri} name={p.username} size={36} />
              <Text style={[type.body, { flex: 1 }]}>@{p.username}</Text>
              <View style={{ width: 120 }}>
                <Button label="Unblock" variant="ghost" onPress={() => unblock(p)} />
              </View>
            </View>
          ))}
        </Card>
      ) : !error ? (
        <Text style={[type.small, { textAlign: 'center', padding: space.xl }]}>You haven’t blocked anyone.</Text>
      ) : null}
    </Screen>
  );
}
