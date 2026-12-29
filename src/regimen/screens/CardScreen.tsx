import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { confirmAsk } from '../../lib/confirm';
import { monthYear } from '../../lib/dates';
import { compareLine, longTime, plural } from '../copy';
import { useRoom } from '../look';
import { Card, CardFace, faceLabel, Front } from '../parts/Card';
import { Quiet } from '../parts/controls';
import { Heading, MARGIN, Page, Rule, Shell, T } from '../parts/Shell';
import { alibisLeft, bestStreak, canExcuse, Day, debriefed, doneCount, heldFor, KEPT, keyAt, minutesOf, points, scoreNow, shiftKey, STOCKS, streakNow } from '../rules';
import { PEOPLE } from '../sample';
import { act, Regimen, useNow, useRegimen } from '../state';

const go = (path: string) => router.push(path as Parameters<typeof router.push>[0]);
const hours = (s: Regimen) => Math.round(Object.values(s.days).reduce((n, d) => n + minutesOf(d), 0) / 60);
const faceOf = (s: Regimen, today: string): CardFace => ({ stock: s.stock, name: s.name.trim() || 'No name', title: s.title, no: s.no, score: scoreNow(s.days, today), streak: streakNow(s.days, today) });

/** What a day in the ledger says, in a few words. */
function said(d: Day): string {
  if (d.alibi) return 'Alibi';
  if (d.rest) return 'Rest';
  const parts = [d.plan.length ? `${doneCount(d)}/${d.plan.length}` : '', minutesOf(d) ? longTime(minutesOf(d)).replace(' minutes', ' min') : '', debriefed(d) ? 'filed' : ''].filter(Boolean);
  if (points(d) === 0) return 'Nothing';
  return parts.join(', ') + (d.focus.some((f) => f.early) ? ', left early' : '');
}

function Ledger({ s, today }: { s: Regimen; today: string }) {
  const { c } = useRoom();
  const keys = Array.from({ length: 15 }, (_, i) => shiftKey(today, -i)).filter((k) => s.days[k]);
  return (
    <View>
      {keys.map((k) => {
        const d = s.days[k];
        const out = d.rest || d.alibi;
        const when = new Date(k + 'T12:00:00');
        const left = alibisLeft(s.days, k);
        return (
          <View key={k}>
            <Rule />
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 9 }}>
              <T kind="small" style={{ width: 62 }}>{k === today ? 'Today' : when.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }).replace(/(\d+) (\w+)/, '$2 $1')}</T>
              <T kind="small" tone="sub" style={{ flex: 1 }}>{said(d)}</T>
              <T kind="small" style={{ color: !out && k !== today && points(d) < KEPT ? c.accent : c.ink, fontVariant: ['tabular-nums'] }}>{out ? '' : String(points(d))}</T>
            </View>
            {canExcuse(s.days, k, today) ? (
              <Quiet
                label={`Use an Alibi (${left} left)`}
                tone="ink"
                onPress={() => confirmAsk('Use an Alibi?', `That day stops counting against your score and your streak. You have ${left} left for that month. It can’t be taken back.`, 'Use it', () => act.excuse(k))}
                style={{ marginLeft: 74, marginTop: -8 }}
              />
            ) : null}
          </View>
        );
      })}
      <Rule />
    </View>
  );
}

function Mine({ s }: { s: Regimen }) {
  const { width, still } = useRoom();
  const today = keyAt(useNow(30000));
  useEffect(() => {
    if (s.stockSeen < s.stock) act.seeCard();
  }, [s.stock, s.stockSeen]);
  if (!s.days[today]) return null;
  const face = faceOf(s, today);
  const next = STOCKS[s.stock + 1];
  const held = next ? Math.min(next.days, heldFor(s.days, today, next.score)) : 0;
  return (
    <Page top={<T kind="small" tone="sub">{STOCKS[s.stock].name}</T>}>
      <Card face={face} back={{ since: monthYear(s.joined + 'T12:00:00'), hours: hours(s), best: bestStreak(s.days, today), alibis: alibisLeft(s.days, today) }} width={width - MARGIN * 2} still={still} />
      <T style={{ marginTop: 34 }}>
        {next ? `${STOCKS[s.stock].note} ${next.name} takes a score of ${next.score}, held for ${next.days} days. ${held ? `You are on day ${held}.` : `You are at ${face.score}.`}` : `${STOCKS[s.stock].note} There is nothing above this. Keep it.`}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 26, marginTop: 10 }}>
        <Quiet label="Compare cards" tone="ink" onPress={() => go('/regimen/compare')} />
        <Quiet label="All six papers" tone="ink" onPress={() => go('/regimen/stocks')} />
        <Quiet label="Settings" tone="ink" onPress={() => go('/regimen/settings')} />
      </View>
      <Heading lines={['Two weeks']} max={0.5} style={{ marginTop: 34 }} />
      <T kind="small" tone="sub" style={{ marginTop: 8, marginBottom: 14 }}>{`Your score is the average of the last 14 days that count. A day needs ${KEPT} points to keep a streak alive. Rest days and Alibis are left out.`}</T>
      <Ledger s={s} today={today} />
    </Page>
  );
}

/** Everyone's card, laid next to yours. */
function Compare({ s }: { s: Regimen }) {
  const { width, look } = useRoom();
  const today = keyAt(useNow(30000));
  if (!s.days[today]) return null;
  const mine = faceOf(s, today);
  const w = width - MARGIN * 2;
  return (
    <Page top={<T kind="small" tone="sub">Sample people</T>}>
      <Heading lines={['Side by side']} max={0.72} />
      <View accessible accessibilityLabel={`Yours. ${faceLabel(mine)}`} style={{ marginTop: 26 }}>
        <Front face={mine} width={w} />
      </View>
      <T kind="small" tone="sub" style={{ marginTop: 16 }}>{`Yours. ${longTime(hours(s) * 60)} locked in.`}</T>
      {PEOPLE.map((p, i) => (
        <View key={p.no} style={{ marginTop: 34 }}>
          <View accessible accessibilityLabel={faceLabel(p)} style={{ transform: [{ rotate: `${[-0.9, 0.7, -0.4, 1, -0.7, 0.5][i]}deg` }] }}>
            <Front face={p} width={w} />
          </View>
          <T style={{ marginTop: look === 'day' ? 18 : 16 }}>{compareLine(mine.stock, p.stock, p.name.split(' ')[0])}</T>
          <T kind="small" tone="sub" style={{ marginTop: 2 }}>{`${plural(p.hours, 'hour')} locked in. ${p.score === mine.score ? 'Same score.' : p.score > mine.score ? `${p.score - mine.score} points ahead of you.` : `${mine.score - p.score} points behind you.`}`}</T>
        </View>
      ))}
    </Page>
  );
}

function Stocks({ s }: { s: Regimen }) {
  const { width, still } = useRoom();
  const today = keyAt(useNow(30000));
  if (!s.days[today]) return null;
  const face = faceOf(s, today);
  return (
    <Page>
      <Heading lines={['Six papers']} max={0.76} />
      <T style={{ marginTop: 12 }}>You earn the next one by holding a score. A bad month never takes one back.</T>
      {STOCKS.map((x, i) => (
        <View key={x.id} style={{ marginTop: 36 }}>
          <Card face={{ ...face, stock: i }} width={width - MARGIN * 2} still={still} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 20 }}>
            <T kind="name">{x.name}</T>
            <T kind="small" tone={i === s.stock ? 'accent' : 'sub'}>{i === s.stock ? 'Yours' : i < s.stock ? 'Earned' : `${x.score} for ${x.days} days`}</T>
          </View>
          <T kind="small" tone="sub" style={{ marginTop: 2 }}>{x.note}</T>
        </View>
      ))}
    </Page>
  );
}

const screen = (Body: (p: { s: Regimen }) => React.ReactNode) => {
  function Loaded() {
    const { s } = useRegimen();
    return s ? <Body s={s} /> : null;
  }
  return function CardArea() {
    return (
      <Shell>
        <Loaded />
      </Shell>
    );
  };
};
export const CardPage = screen(Mine);
export const ComparePage = screen(Compare);
export const StocksPage = screen(Stocks);
