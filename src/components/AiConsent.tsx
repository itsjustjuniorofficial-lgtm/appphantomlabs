import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { useAiConsent, type AiAnswer } from '../lib/aiConsent';
import { coachLive } from '../lib/api';
import { useStore } from '../lib/store';
import { colors, space, type } from '../lib/theme';
import { Button, Card } from './ui';

const SENT = [
  'What you write to the coach.',
  'Your first name, your age, and a short summary of your plan: goals, training, injuries, diet, skin and hair answers, sleep, habits, rank and streak.',
  'Your selfie, only when you use the Face check.',
];

/** Whether the AI coach is set up on the server. False until we know. */
export function useCoachLive(): boolean {
  const [live, setLive] = useState(false);
  useEffect(() => {
    let alive = true;
    coachLive().then((v) => alive && setLive(v));
    return () => {
      alive = false;
    };
  }, []);
  return live;
}

/** Asked once, before anything is sent to the AI. */
export function AiConsentCard({ onAnswer, noLabel }: { onAnswer: (a: AiAnswer) => void; noLabel: string }) {
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Ionicons name="sparkles" size={18} color={colors.gold} />
        <Text style={[type.heading, { flex: 1 }]}>Turn on the AI coach?</Text>
      </View>
      <Text style={type.body}>
        Its answers are written by Claude, an AI made by a company called Anthropic. If you say yes, Phantom Labs sends Anthropic:
      </Text>
      <View style={{ gap: 6 }}>
        {SENT.map((s) => (
          <View key={s} style={{ flexDirection: 'row', gap: space.sm }}>
            <Text style={type.body}>•</Text>
            <Text style={[type.body, { flex: 1 }]}>{s}</Text>
          </View>
        ))}
      </View>
      <Text style={type.small}>
        Not your email, username, exact birthday or weight, unless you type them. AI can get things wrong. You can turn it off any time: You →
        Settings.
      </Text>
      <Button label="Yes, turn it on" onPress={() => onAnswer('yes')} />
      <Button label={noLabel} variant="ghost" onPress={() => onAnswer('no')} />
      <Pressable onPress={() => router.push('/legal/privacy')} accessibilityRole="link" style={{ alignSelf: 'center' }}>
        <Text style={{ color: colors.textMuted, fontSize: 13 }}>Privacy policy</Text>
      </Pressable>
    </Card>
  );
}

/** The switch in Settings. Hidden until they've been asked once. */
export function AiConsentToggle() {
  const { user, can } = useStore();
  const [answer, save] = useAiConsent(user?.id);
  if (!answer || !can('coach_ai')) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space.md }}>
      <View style={{ flex: 1 }}>
        <Text style={type.body}>AI coach</Text>
        <Text style={[type.small, { fontSize: 12 }]}>
          {answer === 'yes' ? 'On. Your coach messages go to Anthropic to write answers.' : 'Off. Nothing is sent to Anthropic.'}
        </Text>
      </View>
      <Switch
        value={answer === 'yes'}
        onValueChange={(v) => save(v ? 'yes' : 'no')}
        trackColor={{ true: colors.primary, false: colors.surfaceRaised }}
        accessibilityLabel="AI coach"
      />
    </View>
  );
}
