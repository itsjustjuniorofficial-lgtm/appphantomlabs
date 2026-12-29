import { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Text, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tapFeel, winFeel } from '../../lib/feel';
import { cap, habitLine, routineVerdict, skipLine, word } from '../copy';
import { useRoom } from '../look';
import { Go, Quiet } from '../parts/controls';
import { Heading, leave, MARGIN, Page, Shell, T } from '../parts/Shell';
import { doneCount, keyAt } from '../rules';
import { act, nowMs, Regimen, useNow, useRegimen } from '../state';

/** One pen stroke, left to right, for the line you sign on. */
const SIGNATURE = 'M10 45 C20 10 36 4 33 28 C31 52 17 55 22 40 C28 22 49 20 51 36 C53 49 61 40 67 30 C71 24 77 26 75 38 C73 49 85 44 91 34 C97 25 105 28 103 38 C101 48 116 43 126 36 C152 20 176 41 212 34 C252 27 288 37 322 29';

const sized = (text: string, look: 'day' | 'night') => (look === 'day' ? (text.length < 16 ? 52 : text.length < 28 ? 44 : 36) : text.length < 16 ? 78 : text.length < 28 ? 62 : 50);

/**
 * One habit, full screen. Dragging across signs for it in ink by day, and
 * lights the words by night. The button does the same thing.
 */
function One({ text, line, onDone, onSkip }: { text: string; line: string; onDone: () => void; onSkip: () => void }) {
  const { look, c, width, still } = useRoom();
  const w = width - MARGIN * 2;
  const [p] = useState(() => new Animated.Value(0));
  const [enter] = useState(() => new Animated.Value(still ? 1 : 0));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (still) return;
    const a = Animated.timing(enter, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [enter, still]);

  const finish = useCallback(() => {
    setBusy(true);
    Animated.timing(p, { toValue: 1, duration: still ? 0 : 340, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(() => {
      tapFeel();
      setTimeout(onDone, still ? 150 : 420);
    });
  }, [p, still, onDone]);

  const pan = useMemo(() => {
    const back = () => Animated.spring(p, { toValue: 0, friction: 8, useNativeDriver: false }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => !busy && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_, g) => p.setValue(Math.max(0, Math.min(1, g.dx / (w * 0.8)))),
      onPanResponderRelease: (_, g) => (g.dx > w * 0.38 || (g.vx > 0.7 && g.dx > 40) ? finish() : back()),
      onPanResponderTerminate: back,
    }).panHandlers;
  }, [p, w, busy, finish]);

  // The right arrow key swipes too.
  useEffect(() => {
    if (Platform.OS !== 'web' || busy) return;
    const key = (e: KeyboardEvent) => e.key === 'ArrowRight' && finish();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [busy, finish]);

  const size = sized(text, look);
  const words = look === 'day' ? { fontFamily: 'RgDisplay', fontSize: size, lineHeight: size * 1.1, letterSpacing: -size * 0.02 } : { fontFamily: 'RgBlack', fontSize: size, lineHeight: size * 0.95, letterSpacing: -size * 0.008, textTransform: 'uppercase' as const };
  const reach = p.interpolate({ inputRange: [0, 1], outputRange: [0, w + 4] });
  return (
    <Animated.View style={{ flex: 1, opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }] }}>
      <View {...pan} style={{ flex: 1, justifyContent: 'center', paddingBottom: 12, touchAction: 'pan-y', userSelect: 'none', cursor: 'grab' } as unknown as ViewStyle}>
        <View>
          <Text accessibilityRole="header" style={[words, { color: look === 'day' ? c.ink : '#6B7480' }]}>{text}</Text>
          {look === 'night' ? (
            <Animated.View aria-hidden style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: reach, overflow: 'hidden' }}>
              <Text style={[words, { color: c.accent, width: w }]}>{text}</Text>
            </Animated.View>
          ) : null}
        </View>
        <T kind="lead" tone={look === 'day' ? 'ink' : 'sub'} style={{ marginTop: 18 }}>{line}</T>
        <View style={{ height: 78, marginTop: 40, justifyContent: 'flex-end' }}>
          {look === 'day' ? (
            <>
              <Text aria-hidden style={{ position: 'absolute', left: 0, bottom: 6, fontFamily: 'RgItalic', fontSize: 17, color: c.sub }}>x</Text>
              <Animated.View style={{ position: 'absolute', left: 14, bottom: -4, width: reach, height: 64, overflow: 'hidden' }}>
                <Svg width={w - 14} height={64} viewBox="0 0 330 64" preserveAspectRatio="xMinYMid meet">
                  <Path d={SIGNATURE} fill="none" stroke="#1B2440" strokeWidth={2.2} strokeLinecap="round" />
                </Svg>
              </Animated.View>
              <View style={{ height: 1, backgroundColor: c.ink }} />
            </>
          ) : (
            <View style={{ height: 2, backgroundColor: '#2C333D' }}>
              <Animated.View style={{ height: 2, width: reach, backgroundColor: c.accent }} />
            </View>
          )}
        </View>
        <T kind="small" tone="sub" style={{ marginTop: 10 }}>{look === 'day' ? 'Swipe across to sign for it' : 'Swipe across to light it'}</T>
      </View>
      <View style={{ gap: 2 }}>
        <Go label="Done" disabled={busy} onPress={finish} />
        <Quiet label="Not today" onPress={() => !busy && onSkip()} style={{ alignItems: 'center' }} />
      </View>
    </Animated.View>
  );
}

function Verdict({ s, today }: { s: Regimen; today: string }) {
  const { still } = useRoom();
  const d = s.days[today];
  const done = doneCount(d);
  const v = routineVerdict(done, d.plan.length);
  const [a] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (still) return;
    const x = Animated.timing(a, { toValue: 1, duration: 900, useNativeDriver: true });
    x.start();
    return () => x.stop();
  }, [a, still]);
  const skipped = s.habits.filter((h) => d.marks[h.id] === 'skipped');
  return (
    <Page footer={<Go label="Good" onPress={leave} />} onLeave={null} style={{ justifyContent: 'center' }}>
      <Animated.View style={{ opacity: a }}>
        <Heading lines={[v.title]} live />
        <T kind="lead" style={{ marginTop: 14 }}>{v.sub}</T>
        {d.secs && done === d.plan.length ? <T tone="sub" style={{ marginTop: 14 }}>{`${d.secs} seconds.`}</T> : null}
        {skipped.map((h) => (
          <View key={h.id} style={{ marginTop: 22 }}>
            <T kind="item">{h.text}</T>
            <T kind="small" tone="sub">{skipLine(h.id)}</T>
          </View>
        ))}
      </Animated.View>
    </Page>
  );
}

function Inner({ s }: { s: Regimen }) {
  const today = keyAt(useNow(30000));
  const d = s.days[today];
  const [started] = useState(nowMs);
  const [open] = useState(() => (d ? d.plan.filter((id) => !d.marks[id]) : []));
  const left = open.filter((id) => !d?.marks[id]);
  const id = left[0];
  const mark = useCallback(
    (m: 'done' | 'skipped') => {
      act.mark(id, m);
      if (left.length === 1) {
        winFeel();
        if (open.length === d.plan.length) act.routineTook(Math.max(1, Math.round((nowMs() - started) / 1000)));
      }
    },
    [id, left.length, open.length, d, started]
  );
  const onDone = useCallback(() => mark('done'), [mark]);
  if (!d || !id) return d ? <Verdict s={s} today={today} /> : null;
  const n = d.plan.indexOf(id) + 1;
  return (
    <Page top={<T kind="small" tone="sub">{`${cap(word(n))} of ${word(d.plan.length)}`}</T>} leaveLabel="Leave" style={{ paddingBottom: 26 }}>
      <One key={id} text={s.habits.find((h) => h.id === id)?.text ?? id} line={habitLine(id)} onDone={onDone} onSkip={() => mark('skipped')} />
    </Page>
  );
}

function Routine() {
  const { s } = useRegimen();
  return s ? <Inner s={s} /> : null;
}
export default function RoutineScreen() {
  return (
    <Shell>
      <Routine />
    </Shell>
  );
}
