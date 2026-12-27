import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as api from '../lib/api';
import { confirmAsk } from '../lib/confirm';
import { bigWinFeel, tapFeel, winFeel } from '../lib/feel';
import { crewBoss, CREW_EMOJIS, CREW_MAX, CREW_MIN, CREW_XP_PER_MEMBER, fraction, timeLeft, tidyCrewCode, tidyCrewName, weekEndsAt } from '../lib/games';
import { shareText } from '../lib/invite';
import { LOCK_IN_DAYS } from '../lib/lockIn';
import { rankFor } from '../lib/ranks';
import { errorText, useStore } from '../lib/store';
import { colors, radius, soft, space, type } from '../lib/theme';
import { BossArt, MiniGhost } from './PathArt';
import { Avatar, Button, Card, Chip, ProgressBar, SectionLabel } from './ui';

/** Community → Crew: your crew, or ways to start or join one, and the crew leaderboard. */
export function CrewPanel() {
  const { user } = useStore();
  const [crew, setCrew] = useState<api.MyCrew | null | undefined>(undefined);
  const [board, setBoard] = useState<api.CrewRow[]>([]);
  const [activity, setActivity] = useState<Record<string, api.CrewActivity>>({});
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [c, b, a] = await Promise.all([api.myCrew(), api.crewBoard(), api.crewActivity().catch(() => ({}))]);
      setCrew(c);
      setActivity(a);
      setBoard(b);
      setError('');
    } catch (e) {
      setError(errorText(e));
      setCrew((prev) => (prev === undefined ? null : prev));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (crew === undefined) return <ActivityIndicator color={colors.primary} style={{ marginTop: space.xl }} />;

  return (
    <ScrollView
      contentContainerStyle={{ padding: space.xl, paddingTop: space.md, gap: space.lg, paddingBottom: 110 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.primary}
          onRefresh={() => {
            setRefreshing(true);
            load().finally(() => setRefreshing(false));
          }}
        />
      }
      keyboardShouldPersistTaps="handled"
    >
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      {crew ? <MyCrewView crew={crew} activity={activity} me={user?.id ?? ''} reload={load} /> : <NoCrew board={board} reload={load} />}
      <CrewBoard board={board} />
    </ScrollView>
  );
}

function MyCrewView({ crew, activity, me, reload }: { crew: api.MyCrew; activity: Record<string, api.CrewActivity>; me: string; reload: () => Promise<void> }) {
  const { lockIn } = useStore();
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const top = crew.members[0];
  const ends = weekEndsAt();
  const boss = crewBoss(ends);
  // The boss's health is the weekly goal: every XP anyone earns is a hit.
  const left = Math.max(0, crew.goal - crew.weekXp);
  const down = left === 0;
  const workouts = Object.values(activity).reduce((n, a) => n + a.workouts, 0);
  const lockedIn = crew.members.filter((m) => activity[m.id]?.lockDays).length;

  async function share() {
    tapFeel();
    const r = await shareText(`Join my crew ${crew.emoji} ${crew.name} on Phantom Labs. Crew code: ${crew.code}`);
    setNote(r === 'copied' ? 'Copied. Paste it to your friends.' : r === 'failed' ? `Your code is ${crew.code}` : '');
  }

  const act = (fn: () => Promise<void>) => {
    setError('');
    fn()
      .then(reload)
      .catch((e) => setError(errorText(e)));
  };

  return (
    <View style={{ gap: space.lg }}>
      <View style={styles.hero}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Text style={{ fontSize: 44 }}>{crew.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={type.title} numberOfLines={1}>
              {crew.name}
            </Text>
            <Text style={type.small}>
              #{crew.place} this week · {crew.members.length}/{CREW_MAX} members · {crew.isOpen ? 'open' : 'invite only'}
            </Text>
          </View>
        </View>
        <View style={[styles.boss, { borderColor: soft(down ? colors.success : boss.color, 0.5) }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={[type.label, { color: down ? colors.success : boss.color }]}>{down ? 'Crew boss beaten' : 'This week’s crew boss'}</Text>
            <Text style={[type.small, { fontSize: 12 }]}>{down ? `next one: ${timeLeft(ends).replace(' left', '')}` : timeLeft(ends)}</Text>
          </View>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <BossArt boss={boss} size={140} awake={!down} />
            <Text style={type.title}>{boss.name}</Text>
            <Text style={[type.small, { fontStyle: 'italic' }]}>{down ? 'You won this one. 🎉' : `“${boss.line}”`}</Text>
          </View>
          <ProgressBar value={1 - fraction(crew.weekXp, crew.goal)} color={colors.danger} height={12} />
          <Text style={[type.small, { textAlign: 'center', fontVariant: ['tabular-nums'] }]}>
            {left.toLocaleString()} / {crew.goal.toLocaleString()} HP
            {crew.goalHit
              ? ' · everyone got +50 XP'
              : crew.members.length < CREW_MIN
                ? ` · get to ${CREW_MIN} people to win +50 XP each`
                : ' · beat it for +50 XP each'}
          </Text>
        </View>
        <Button label="Crew chat" icon="chatbubbles" onPress={() => router.push('/crew-chat')} />
      </View>

      {lockIn ? (
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Pressable onPress={() => router.push('/gym')} style={[styles.tile, { borderColor: soft(colors.gym, 0.4) }]} accessibilityRole="button" accessibilityLabel={`Crew workouts this week: ${workouts}. Open the gym page`}>
            <Text style={[type.title, { color: colors.gym }]}>💪 {workouts}</Text>
            <Text style={[type.small, { fontSize: 12 }]}>crew workout{workouts === 1 ? '' : 's'} this week</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/lock-in')} style={[styles.tile, { borderColor: soft(colors.sleep, 0.4) }]} accessibilityRole="button" accessibilityLabel={`${lockedIn} of ${crew.members.length} locked in. Open the Lock In`}>
            <Text style={[type.title, { color: colors.sleep }]}>
              🔒 {lockedIn}/{crew.members.length}
            </Text>
            <Text style={[type.small, { fontSize: 12 }]}>{lockIn.now && !lockIn.now.finishedAt ? 'on the 30-day Lock In' : 'locked in. Join them ›'}</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionLabel>Damage this week</SectionLabel>
        {crew.members.map((m, i) => (
          <Pressable key={m.id} onPress={() => (m.id === me ? router.navigate('/profile') : router.push(`/user/${m.username}`))} style={[styles.row, m.id === me && styles.rowMe]}>
            <Text style={styles.place}>{i + 1}</Text>
            <Avatar uri={m.avatarUri} name={m.username} size={34} ringColor={rankFor(m.totalXp).color} />
            <View style={{ flex: 1 }}>
              <Text style={[type.body, { fontWeight: '700' }]} numberOfLines={1}>
                {m.id === me ? 'You' : `@${m.username}`}
                {m.leader ? ' 👑' : ''}
                {top && m.id === top.id && m.weekXp > 0 && crew.members.length > 1 ? ' 🔥' : ''}
              </Text>
              <Text style={[type.small, { fontSize: 12 }]} numberOfLines={1}>
                {[rankFor(m.totalXp).name, activity[m.id]?.workouts ? `💪 ${activity[m.id].workouts}` : '', activity[m.id]?.lockDays ? `🔒 ${activity[m.id].lockDays}/${LOCK_IN_DAYS}` : ''].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <MiniGhost userId={m.id} xp={m.totalXp} size={32} />
            <Text style={styles.xp}>{m.weekXp.toLocaleString()} XP</Text>
            {crew.isLeader && m.id !== me ? (
              <Pressable
                onPress={() => confirmAsk(`Remove @${m.username}?`, 'They’ll leave the crew and its chat, and can’t rejoin.', 'Remove', () => act(() => api.kickFromCrew(m.id)))}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${m.username} from the crew`}
              >
                <Ionicons name="close-circle-outline" size={20} color={colors.textFaint} />
              </Pressable>
            ) : null}
          </Pressable>
        ))}
        <Text style={[type.small, { fontSize: 12, textAlign: 'center' }]}>
          Every XP is one hit. The boss has {CREW_XP_PER_MEMBER} HP per member. XP counts from when someone joins.
        </Text>
      </View>

      <Card style={{ gap: space.md }}>
        <Text style={type.heading}>Invite people</Text>
        <View style={styles.codeRow}>
          <Text style={styles.code} selectable>
            {crew.code}
          </Text>
          <Button label="Share code" icon="share-outline" variant="ghost" onPress={share} />
        </View>
        <Text style={type.small}>
          {crew.members.length >= CREW_MAX
            ? 'Your crew is full.'
            : `Anyone with the code can join (up to ${CREW_MAX}).${crew.isOpen ? ' Open crews also show up in the crew list.' : ''}`}
        </Text>
        {note ? <Text style={[type.small, { color: colors.success }]}>{note}</Text> : null}
      </Card>

      {crew.isLeader ? (
        editing ? (
          <CrewForm
            title="Edit crew"
            start={{ name: crew.name, emoji: crew.emoji, open: crew.isOpen }}
            submit="Save"
            onCancel={() => setEditing(false)}
            onSubmit={async (v) => {
              await api.updateCrew(v.name, v.emoji, v.open);
              setEditing(false);
              await reload();
            }}
          />
        ) : (
          <Button label="Edit crew" icon="create-outline" variant="ghost" onPress={() => setEditing(true)} />
        )
      ) : null}

      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      <Button
        label="Leave crew"
        icon="exit-outline"
        variant="danger"
        onPress={() =>
          confirmAsk(
            `Leave ${crew.name}?`,
            crew.members.length === 1 ? 'You’re the last one, so the crew and its chat will be deleted.' : 'You can rejoin later with the code.',
            'Leave',
            () => act(api.leaveCrew)
          )
        }
      />
    </View>
  );
}

function NoCrew({ board, reload }: { board: api.CrewRow[]; reload: () => Promise<void> }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [making, setMaking] = useState(false);
  const open = board.filter((c) => c.isOpen && c.members < CREW_MAX).slice(0, 8);

  async function join(by: { code: string } | { id: string }) {
    setBusy(true);
    setError('');
    try {
      await api.joinCrew(by);
      bigWinFeel();
      await reload();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: space.lg }}>
      <View style={styles.hero}>
        <Text style={{ fontSize: 40 }}>👥</Text>
        <Text style={type.title}>Find your crew</Text>
        <Text style={type.small}>
          Train with a crew of {CREW_MIN} to {CREW_MAX}. See each other’s workouts and Lock In squares, and fight a giant boss every week: every XP you earn
          is a hit. Beat it and everyone gets +50 XP. You also get your own crew chat.
        </Text>
      </View>

      <Card style={{ gap: space.md }}>
        <Text style={type.heading}>Got a code?</Text>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <TextInput
            value={code}
            onChangeText={(t) => {
              setCode(tidyCrewCode(t));
              setError('');
            }}
            placeholder="ABC123"
            placeholderTextColor={colors.textFaint}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={8}
            style={[styles.input, { letterSpacing: 3, fontWeight: '700' }]}
            accessibilityLabel="Crew code"
            onSubmitEditing={() => code.length === 6 && join({ code })}
          />
          <Pressable
            onPress={() => join({ code })}
            disabled={busy || code.length !== 6}
            style={[styles.goBtn, (busy || code.length !== 6) && { opacity: 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel="Join crew"
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800' }}>Join</Text>}
          </Pressable>
        </View>
        {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      </Card>

      {open.length ? (
        <View style={{ gap: space.sm }}>
          <SectionLabel>Open crews</SectionLabel>
          {open.map((c) => (
            <View key={c.id} style={styles.row}>
              <Text style={{ fontSize: 26 }}>{c.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[type.body, { fontWeight: '700' }]} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={[type.small, { fontSize: 12 }]}>
                  {c.members}/{CREW_MAX} · {c.weekXp.toLocaleString()} XP this week
                </Text>
              </View>
              <Pressable onPress={() => join({ id: c.id })} disabled={busy} style={styles.joinChip} accessibilityRole="button" accessibilityLabel={`Join ${c.name}`}>
                <Text style={{ color: colors.success, fontWeight: '800' }}>Join</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {making ? (
        <CrewForm
          title="Start a crew"
          start={{ name: '', emoji: '👻', open: true }}
          submit="Create crew"
          onCancel={() => setMaking(false)}
          onSubmit={async (v) => {
            await api.createCrew(v.name, v.emoji, v.open);
            winFeel();
            await reload();
          }}
        />
      ) : (
        <Button label="Start a crew" icon="add-circle-outline" onPress={() => setMaking(true)} />
      )}
      <Text style={[type.small, { fontSize: 12, textAlign: 'center' }]}>Crews are under-18 or 18+, never mixed. Crew chat follows the Community rules.</Text>
    </View>
  );
}

type CrewValues = { name: string; emoji: string; open: boolean };

function CrewForm({
  title,
  start,
  submit,
  onSubmit,
  onCancel,
}: {
  title: string;
  start: CrewValues;
  submit: string;
  onSubmit: (v: CrewValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(start.name);
  const [emoji, setEmoji] = useState(start.emoji);
  const [open, setOpen] = useState(start.open);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const clean = tidyCrewName(name);
  const ok = clean.length >= 3 && clean.length <= 24;

  async function go() {
    setBusy(true);
    setError('');
    try {
      await onSubmit({ name: clean, emoji, open });
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <Card style={{ gap: space.md }}>
      <Text style={type.heading}>{title}</Text>
      <TextInput
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError('');
        }}
        placeholder="Crew name (3–24 characters)"
        placeholderTextColor={colors.textFaint}
        maxLength={24}
        style={styles.input}
        accessibilityLabel="Crew name"
      />
      <View style={styles.emojiGrid}>
        {CREW_EMOJIS.map((e) => (
          <Pressable
            key={e}
            onPress={() => setEmoji(e)}
            style={[styles.emoji, e === emoji && styles.emojiOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: e === emoji }}
            accessibilityLabel={`Crew emoji ${e}`}
          >
            <Text style={{ fontSize: 22 }}>{e}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        <Chip label="Anyone can join" icon="globe-outline" selected={open} onPress={() => setOpen(true)} />
        <Chip label="Invite only" icon="lock-closed-outline" selected={!open} onPress={() => setOpen(false)} />
      </View>
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Button label="Cancel" variant="ghost" onPress={onCancel} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={busy ? 'Saving…' : submit} onPress={go} disabled={!ok || busy} />
        </View>
      </View>
    </Card>
  );
}

function CrewBoard({ board }: { board: api.CrewRow[] }) {
  if (!board.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <SectionLabel right={<Text style={[type.small, { fontSize: 12 }]}>{timeLeft(weekEndsAt())}</Text>}>Crew leaderboard</SectionLabel>
      {board.slice(0, 20).map((c) => (
        <View key={c.id} style={[styles.row, c.mine && styles.rowMe]}>
          <Text style={[styles.place, c.place <= 3 && { color: [colors.gold, '#C9D1DC', '#C27C46'][c.place - 1] }]}>{c.place}</Text>
          <Text style={{ fontSize: 22 }}>{c.emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[type.body, { fontWeight: '700' }]} numberOfLines={1}>
              {c.name}
              {c.mine ? ' (you)' : ''}
            </Text>
            <Text style={[type.small, { fontSize: 12 }]}>
              {c.members} member{c.members === 1 ? '' : 's'}
            </Text>
          </View>
          <Text style={styles.xp}>{c.weekXp.toLocaleString()} XP</Text>
        </View>
      ))}
      <Text style={[type.small, { fontSize: 12, textAlign: 'center' }]}>Resets every Monday. Only XP earned this week counts.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  boss: { gap: space.sm, padding: space.md, borderRadius: radius.md, borderWidth: 1, backgroundColor: colors.bg },
  hero: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: soft(colors.sleep, 0.35),
    padding: space.lg,
    gap: space.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, backgroundColor: colors.surface, borderRadius: radius.md },
  rowMe: { borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  tile: { flex: 1, gap: 2, padding: space.md, borderRadius: radius.md, borderWidth: 1, backgroundColor: colors.surface },
  place: { width: 22, color: colors.textMuted, fontWeight: '800' },
  xp: { color: colors.accent, fontWeight: '700', fontVariant: ['tabular-nums'] },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, justifyContent: 'space-between' },
  code: { color: colors.text, fontSize: 26, fontWeight: '800', letterSpacing: 4, fontVariant: ['tabular-nums'] },
  input: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
  },
  goBtn: { paddingHorizontal: 18, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  joinChip: { backgroundColor: soft(colors.success, 0.18), borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  emoji: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border },
  emojiOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
});
