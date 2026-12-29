import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { tapFeel, winFeel } from '../../lib/feel';
import { focusVerdict, longTime } from '../copy';
import { useRoom } from '../look';
import { Go, Pick, Quiet } from '../parts/controls';
import { Heading, leave, MARGIN, Page, Rule, Shell, T } from '../parts/Shell';
import { Tower } from '../parts/Tower';
import { Focus, keyAt, minutesOf } from '../rules';
import { act, Regimen, useNow, useRegimen } from '../state';

const LENGTHS = [25, 50, 90];
const MIN = 5;
const MAX = 180;

function Numeral({ children, size, tone = 'ink' }: { children: string; size: number; tone?: 'ink' | 'sub' }) {
  const { look, c } = useRoom();
  return <Text style={[look === 'day' ? { fontFamily: 'RgDisplay', letterSpacing: -size * 0.02 } : { fontFamily: 'RgBlack', letterSpacing: -size * 0.01 }, { fontSize: size, lineHeight: size * 1.06, color: c[tone], fontVariant: ['tabular-nums'] }]}>{children}</Text>;
}

function Choose({ s, today }: { s: Regimen; today: string }) {
  const { look, c, width } = useRoom();
  const d = s.days[today];
  const [mins, setMins] = useState(25);
  const [custom, setCustom] = useState(false);
  const open = d.targets.filter((t) => !t.hit).map((t) => t.text);
  const [on, setOn] = useState<string | undefined>(open[0]);
  const already = minutesOf(d);
  const step = (n: number) => setMins(Math.max(MIN, Math.min(MAX, mins + n)));
  const size = Math.min(look === 'day' ? 60 : 78, width / 5.4);
  return (
    <Page
      top={already ? <T kind="small" tone="sub">{`${longTime(already)} today`}</T> : null}
      footer={<Go label="Lock in" onPress={() => { tapFeel(); act.startTimer(mins, on); }} />}
    >
      <Heading lines={['Lock In']} max={0.9} />
      <T style={{ marginTop: 14, marginBottom: 30 }}>Pick a length. The screen stays on this until it’s over. Leaving early is logged.</T>
      <View accessibilityRole="radiogroup" accessibilityLabel="Minutes" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        {LENGTHS.map((n) => {
          const chosen = !custom && mins === n;
          return (
            <Pick key={n} label={`${n} minutes`} on={chosen} onPress={() => { setCustom(false); setMins(n); }}>
              <View style={{ borderBottomWidth: 3, borderBottomColor: chosen ? c.accent : 'transparent', opacity: chosen ? 1 : 0.5 }}>
                <Numeral size={size}>{String(n)}</Numeral>
              </View>
            </Pick>
          );
        })}
        <Pick label="Custom length" on={custom} onPress={() => setCustom(true)}>
          <View style={{ borderBottomWidth: 3, borderBottomColor: custom ? c.accent : 'transparent', paddingBottom: look === 'day' ? 12 : 14 }}>
            <T kind="label" tone={custom ? 'ink' : 'sub'}>Custom</T>
          </View>
        </Pick>
      </View>
      {custom ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22 }}>
          <Quiet label="Less" tone="ink" onPress={() => step(-5)} hint="Five minutes less" />
          <View accessibilityLiveRegion="polite" style={{ alignItems: 'center' }}><Numeral size={size}>{String(mins)}</Numeral></View>
          <Quiet label="More" tone="ink" onPress={() => step(5)} hint="Five minutes more" />
        </View>
      ) : null}
      {open.length ? (
        <View style={{ marginTop: 36 }}>
          <T kind="small" tone="sub" style={{ marginBottom: 8 }}>What for</T>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {open.map((x, i) => <Pick key={i} label={x} on={on === x} onPress={() => setOn(x)} />)}
            <Pick label="Something else" on={on === undefined} onPress={() => setOn(undefined)} />
          </View>
        </View>
      ) : null}
    </Page>
  );
}

/** What the tower stands on. */
function Street({ children }: { children: React.ReactNode }) {
  const { width } = useRoom();
  return (
    <View style={{ alignItems: 'center', width: width - MARGIN * 2 }}>
      {children}
      <Rule style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

/** Keeps the website's screen awake while the timer runs, where the browser allows it. */
function useAwake() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let lock: { release: () => Promise<void> } | null = null;
    let on = true;
    const ask = () => {
      const w = (navigator as unknown as { wakeLock?: { request: (k: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      if (document.visibilityState === 'visible') w?.request('screen').then((l) => {
        if (on) lock = l;
        else l.release();
      }).catch(() => {});
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      on = false;
      document.removeEventListener('visibilitychange', ask);
      lock?.release().catch(() => {});
    };
  }, []);
}

function Running({ s, onEnd }: { s: Regimen; onEnd: () => void }) {
  const { height, width } = useRoom();
  const t = useNow(250);
  const [asking, setAsking] = useState(false);
  useAwake();
  const timer = s.timer!;
  const gone = Math.max(0, t.getTime() - timer.start);
  const total = timer.planned * 60000;
  const left = Math.max(0, Math.ceil((total - gone) / 1000));
  const minutes = Math.min(timer.planned, Math.floor(gone / 60000));
  const over = gone >= total;
  useEffect(() => {
    if (over) onEnd();
  }, [over, onEnd]);
  const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <Page
      onLeave={null}
      style={{ alignItems: 'center', justifyContent: 'space-between', paddingTop: 0, paddingBottom: 8 }}
      footer={
        asking ? (
          <View accessibilityLiveRegion="polite">
            <T style={{ textAlign: 'center', marginBottom: 14 }}>{`Leave now and it goes on the record: ${minutes} of ${timer.planned} minutes.`}</T>
            <Go label="Stay" onPress={() => setAsking(false)} />
            <Quiet label="Leave early" onPress={onEnd} style={{ alignItems: 'center' }} />
          </View>
        ) : (
          <Quiet label="Leave early" onPress={() => setAsking(true)} style={{ alignItems: 'center' }} />
        )
      }
    >
      <View style={{ alignItems: 'center' }}>
        <View accessibilityRole="timer" accessibilityLabel={`${Math.ceil(left / 60)} minutes left`}><Numeral size={Math.min(104, width / 3.7)}>{text}</Numeral></View>
        {timer.what ? <T kind="lead" style={{ textAlign: 'center', marginTop: 4 }}>{timer.what}</T> : null}
      </View>
      <Street>
        <Tower minutes={timer.planned} done={minutes} height={asking ? Math.min(height * 0.4, height - 400) : Math.min(height * 0.55, height - 330)} maxWidth={width - MARGIN * 2} />
      </Street>
    </Page>
  );
}

function Result({ f }: { f: Focus }) {
  const { height, width } = useRoom();
  const v = focusVerdict(f.done, f.early);
  return (
    <Page onLeave={null} footer={<Go label="Good" onPress={leave} />} style={{ justifyContent: 'space-evenly' }}>
      <Street><Tower minutes={f.planned} done={f.done} height={height * 0.42} maxWidth={width - MARGIN * 2} /></Street>
      <View>
        <Heading lines={[v.title]} max={0.9} live />
        <T kind="lead" style={{ marginTop: 12 }}>{v.sub}</T>
      </View>
    </Page>
  );
}

function Inner({ s }: { s: Regimen }) {
  const today = keyAt(useNow(30000));
  const [result, setResult] = useState<Focus | null>(null);
  const [end] = useState(() => () => {
    const f = act.endTimer();
    if (f) {
      if (!f.early) winFeel();
      setResult(f);
    }
  });
  if (!s.days[today]) return null;
  if (s.timer) return <Running key={s.timer.start} s={s} onEnd={end} />;
  if (result) return <Result f={result} />;
  return <Choose s={s} today={today} />;
}

function LockIn() {
  const { s } = useRegimen();
  return s ? <Inner s={s} /> : null;
}
export default function LockInScreen() {
  return (
    <Shell>
      <LockIn />
    </Shell>
  );
}
