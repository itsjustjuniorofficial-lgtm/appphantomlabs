import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as api from '../lib/api';
import { challengeKind, crewBoss, fraction, timeLeft, weekEndsAt } from '../lib/games';
import { questState, QUEST_XP, timeLeft as questTimeLeft } from '../lib/quests';
import { useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';
import { Scoreboard } from './Scoreboard';
import { BossArt } from './PathArt';
import { ProgressBar, SectionLabel } from './ui';
import { CommunityGoalCard } from './Wins';

/**
 * Track tab: this week's games in one place. The quest, challenges waiting on you, live
 * scoreboards, your crew's boss (or a way to find a crew) and the community goal. Each part hides
 * itself if its plan feature is off or the SQL isn't run yet.
 */
export function ThisWeek() {
  const { user, can, quest } = useStore();
  const community = !!user && can('community');
  const ranks = !!user && can('ranks');
  const [crew, setCrew] = useState<api.MyCrew | null>(null);
  const [cc, setCc] = useState<api.CommunityChallenge | null>(null);
  const [challenges, setChallenges] = useState<api.Challenge[]>([]);
  const [ready, setReady] = useState(false);
  const [loadedAt, setLoadedAt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!community && !ranks) return;
      let alive = true;
      // A call that fails (SQL not run yet) comes back as undefined.
      const quiet = <T,>(p: Promise<T>) => p.catch(() => undefined);
      Promise.all([
        community ? quiet(api.myCrew()) : undefined,
        community ? quiet(api.communityChallenge()) : undefined,
        ranks ? quiet(api.myChallenges()) : undefined,
      ]).then(([c, x, ch]) => {
        if (!alive) return;
        setCrew(c ?? null);
        setCc(x ?? null);
        setChallenges(ch ?? []);
        setLoadedAt(Date.now());
        setReady(c !== undefined || x !== undefined || ch !== undefined);
      });
      return () => {
        alive = false;
      };
    }, [community, ranks])
  );

  const state = questState(quest);
  const questOpen = can('quests') && (state === 'none' || state === 'active');
  const games = ready && (community || ranks);
  if (!games && !questOpen) return null;
  const boss = crewBoss(weekEndsAt());
  const incoming = challenges.filter((c) => c.status === 'pending' && !c.mineSent);
  const live = challenges.filter((c) => c.status === 'active');
  const justWon = challenges.find((c) => c.status === 'finished' && c.won && c.endsAt && loadedAt - new Date(c.endsAt).getTime() < 2 * 86400000);

  return (
    <View style={{ gap: space.sm }}>
      <SectionLabel right={<Text style={[type.small, { fontSize: 12 }]}>{timeLeft(weekEndsAt())}</Text>}>This week</SectionLabel>

      {questOpen ? (
        <Pressable
          onPress={() => router.push('/quest')}
          style={[styles.banner, { borderColor: colors.gold, backgroundColor: soft(colors.gold, 0.12) }]}
          accessibilityRole="button"
          accessibilityLabel="Weekly quest"
        >
          <Ionicons name="flag" size={20} color={colors.gold} />
          <View style={{ flex: 1 }}>
            <Text style={[type.body, { fontWeight: '800' }]} numberOfLines={1}>
              {quest && state === 'active' ? quest.title : 'Your weekly quest is ready'}
            </Text>
            <Text style={[type.small, { fontSize: 12 }]}>{quest && state === 'active' ? questTimeLeft(quest.expiresAt) : `One real-world challenge · +${QUEST_XP} XP`}</Text>
          </View>
          <Text style={{ color: colors.gold, fontWeight: '800' }}>{state === 'active' ? 'Finish' : 'See it'}</Text>
        </Pressable>
      ) : null}

      {incoming.map((c) => (
        <Pressable
          key={c.id}
          onPress={() => router.push('/challenges')}
          style={[styles.banner, { borderColor: colors.flame, backgroundColor: soft(colors.flame, 0.12) }]}
          accessibilityRole="button"
          accessibilityLabel={`${c.otherUsername} challenged you. Open challenges`}
        >
          <Text style={{ fontSize: 20 }}>⚔️</Text>
          <Text style={[type.body, { flex: 1 }]}>
            <Text style={{ fontWeight: '800' }}>@{c.otherUsername}</Text> wants a 7-day {challengeKind(c.kind).short} battle
          </Text>
          <Text style={{ color: colors.flame, fontWeight: '800' }}>Answer</Text>
        </Pressable>
      ))}

      {justWon ? (
        <Pressable onPress={() => router.push('/challenges')} style={[styles.banner, { borderColor: colors.gold, backgroundColor: soft(colors.gold, 0.12) }]} accessibilityRole="button">
          <Text style={{ fontSize: 20 }}>🏆</Text>
          <Text style={[type.body, { flex: 1 }]}>
            You beat <Text style={{ fontWeight: '800' }}>@{justWon.otherUsername}</Text>! +100 XP
          </Text>
          <Text style={{ color: colors.gold, fontWeight: '800' }}>Rematch</Text>
        </Pressable>
      ) : null}

      {live.slice(0, 2).map((c) => (
        <Pressable key={c.id} onPress={() => router.push('/challenges')} accessibilityRole="button" accessibilityLabel={`Challenge with ${c.otherUsername}`}>
          <Scoreboard c={c} compact />
        </Pressable>
      ))}

      {crew ? (
        <Pressable
          onPress={() => router.navigate({ pathname: '/community', params: { tab: 'crew' } })}
          style={styles.crew}
          accessibilityRole="button"
          accessibilityLabel={`Crew ${crew.name}`}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Text style={{ fontSize: 22 }}>{crew.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[type.body, { fontWeight: '700' }]} numberOfLines={1}>
                {crew.name}
              </Text>
              <Text style={[type.small, { fontSize: 12 }]}>
                {crew.weekXp >= crew.goal ? `beat ${boss.name} 🎉` : `vs ${boss.name} · ${(crew.goal - crew.weekXp).toLocaleString()} HP left`}
              </Text>
            </View>
            <View>
              <BossArt boss={boss} size={40} awake={crew.weekXp < crew.goal} />
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
          </View>
          <ProgressBar value={1 - fraction(crew.weekXp, crew.goal)} color={colors.danger} />
        </Pressable>
      ) : games && community ? (
        <Pressable
          onPress={() => router.navigate({ pathname: '/community', params: { tab: 'crew' } })}
          style={[styles.crew, { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: soft(colors.sleep, 0.08) }]}
          accessibilityRole="button"
          accessibilityLabel="Join a crew"
        >
          <View>
            <BossArt boss={boss} size={52} awake />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={type.heading}>Don’t train alone</Text>
            <Text style={type.small}>Get a crew of 3 to 8 and take down {boss.name} this week. +50 XP each.</Text>
          </View>
          <Text style={{ color: colors.sleep, fontWeight: '800' }}>Join a crew</Text>
        </Pressable>
      ) : null}

      {cc ? <CommunityGoalCard cc={cc} compact onPress={() => router.navigate({ pathname: '/community', params: { tab: 'wins' } })} /> : null}

      {games && ((!live.length && !incoming.length && ranks) || can('recap')) ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {!live.length && !incoming.length && ranks ? (
            <Pressable onPress={() => router.push('/challenges')} style={styles.cta} accessibilityRole="button" accessibilityLabel="Challenge a friend">
              <Ionicons name="flash" size={16} color={colors.flame} />
              <Text style={[styles.ctaText, { color: colors.flame }]}>Challenge a friend</Text>
            </Pressable>
          ) : null}
          {can('recap') ? (
            <Pressable onPress={() => router.push('/recap')} style={styles.cta} accessibilityRole="button" accessibilityLabel="Share my week">
              <Ionicons name="share-social" size={16} color={colors.gold} />
              <Text style={[styles.ctaText, { color: colors.gold }]}>Share my week</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: 1 },
  crew: { backgroundColor: colors.bg, borderRadius: radius.md, borderWidth: 1, borderColor: soft(colors.sleep, 0.35), padding: space.md, gap: space.sm },
  cta: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  ctaText: { fontWeight: '700', fontSize: 14 },
});
