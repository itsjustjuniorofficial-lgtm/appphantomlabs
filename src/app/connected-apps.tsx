import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, BackHeader, Card, Screen, SectionLabel } from '../components/ui';
import { confirmAsk } from '../lib/confirm';
import { errorText } from '../lib/store';
import { CONNECTOR_URL, supabase } from '../lib/supabase';
import { colors, space, type } from '../lib/theme';

type Grant = { clientId: string; name: string; site?: string; since: string };

/** The AI apps you've allowed, or an error message. */
async function fetchGrants(): Promise<{ grants: Grant[]; error: string | null }> {
  const { data, error } = await supabase.auth.oauth.listGrants();
  if (error) return { grants: [], error: error.message };
  return {
    error: null,
    grants: (data ?? []).map((g) => {
      let site: string | undefined;
      try {
        site = g.client.uri ? new URL(g.client.uri).host : undefined;
      } catch {}
      return { clientId: g.client.id, name: g.client.name || 'AI app', site, since: g.granted_at };
    }),
  };
}

/** Connect Claude or ChatGPT, and see or disconnect the AI apps that can use your account. */
export default function ConnectedApps() {
  const [grants, setGrants] = useState<Grant[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    fetchGrants().then((r) => {
      if (!live) return;
      setGrants(r.grants);
      setError(r.error);
    });
    return () => {
      live = false;
    };
  }, [version]);

  function disconnect(g: Grant) {
    confirmAsk(`Disconnect ${g.name}?`, 'It won’t be able to see or change your Phantom Labs account any more. You can connect it again later.', 'Disconnect', async () => {
      const { error: e } = await supabase.auth.oauth.revokeGrant({ clientId: g.clientId });
      if (e) return setError(errorText(e));
      setVersion((v) => v + 1);
    });
  }

  return (
    <Screen>
      <BackHeader eyebrow="You" title="Claude & ChatGPT" />
      <Text style={type.body}>
        Connect Phantom Labs to Claude or ChatGPT and just talk: “what’s left today?”, “I read my 10 pages, check it off”, “let’s do my Sunday
        check-in”. It’s free.
      </Text>

      <SectionLabel>Connector address</SectionLabel>
      <Card style={{ gap: space.sm }}>
        <Text selectable style={[type.body, { color: colors.accent, fontWeight: '600' }]}>
          {CONNECTOR_URL}
        </Text>
        <Text style={[type.small, { fontSize: 12 }]}>Press and hold to copy it.</Text>
      </Card>

      <SectionLabel>Claude</SectionLabel>
      <Card style={{ gap: space.sm }}>
        <Text style={type.small}>Works on free Claude accounts too (they can add one custom connector).</Text>
        <Step n={1} text="On claude.ai or Claude Desktop: Customize → Connectors → + Add → Add custom connector." />
        <Step n={2} text="Name it Phantom Labs and paste the address above. Tap Add, then Connect." />
        <Step n={3} text="Log in to Phantom Labs on the page that opens and tap Allow." />
      </Card>

      <SectionLabel>ChatGPT</SectionLabel>
      <Card style={{ gap: space.sm }}>
        <Text style={type.small}>Needs a paid ChatGPT plan (Plus or higher). Free ChatGPT can’t add connectors like this one. Set it up on the website.</Text>
        <Step n={1} text="On chatgpt.com, open Settings → Apps and turn on Developer mode (under Advanced)." />
        <Step n={2} text="Create a new app or connector, name it Phantom Labs, paste the address above and pick OAuth to sign in." />
        <Step n={3} text="Log in to Phantom Labs on the page that opens and tap Allow." />
      </Card>

      <Text style={[type.small, { fontSize: 12 }]}>
        Things that need a photo (gym habits, workouts, quests, progress photos) still happen here in the app. Claude is for 18+ only, and
        ChatGPT needs a parent’s OK if you’re under 18.
      </Text>

      <SectionLabel>Connected</SectionLabel>
      {error && grants?.length ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      {grants === null ? (
        <Text style={type.small}>Loading…</Text>
      ) : grants.length === 0 ? (
        <Text style={type.small}>{error ? 'Couldn’t load your connected apps. Try again later.' : 'Nothing connected yet.'}</Text>
      ) : (
        grants.map((g) => (
          <Card key={g.clientId} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Ionicons name="sparkles-outline" size={22} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={type.heading}>{g.name}</Text>
              <Text style={type.small}>
                {g.site ? `${g.site} · ` : ''}since {new Date(g.since).toLocaleDateString()}
              </Text>
            </View>
            <Button label="Disconnect" variant="danger" onPress={() => disconnect(g)} />
          </Card>
        ))
      )}
    </Screen>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      <Text style={[type.body, { color: colors.accent, fontWeight: '700', width: 16 }]}>{n}</Text>
      <Text style={[type.body, { flex: 1 }]}>{text}</Text>
    </View>
  );
}
