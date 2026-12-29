import { useState } from 'react';
import { View } from 'react-native';
import { tapFeel, winFeel } from '../../lib/feel';
import { helpFor } from '../../lib/safety';
import { longTime, reviewLine } from '../copy';
import { useRoom } from '../look';
import { Field, Go, Help, Mark, Pick } from '../parts/controls';
import { Heading, leave, Page, Rule, Shell, T } from '../parts/Shell';
import { debriefed, keyAt, minutesOf, points, scoreNow } from '../rules';
import { act, Regimen, useNow, useRegimen } from '../state';

function Row({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <View>
      <Rule />
      <Pick label={label} many on={on} onPress={() => { tapFeel(); onPress(); }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 11 }}>
          <Mark on={on} />
          <T kind="item" style={{ flex: 1 }}>{label}</T>
        </View>
      </Pick>
    </View>
  );
}

/** What happened, in one look. Anything done since the morning can still be signed for. */
function Review({ s, today, onNext }: { s: Regimen; today: string; onNext: () => void }) {
  const d = s.days[today];
  const mins = minutesOf(d);
  const worth = points({ ...d, line: d.line ?? '' }); // filing it is worth 20
  return (
    <Page top={<T kind="small" tone="sub">1 of 3</T>} footer={<Go label="Next" onPress={onNext} />}>
      <Heading lines={['Today']} max={0.85} />
      <T style={{ marginTop: 12, marginBottom: 20 }} accessibilityLiveRegion="polite">{`Worth ${worth} of 100 once this is filed. ${reviewLine(worth)}`}</T>
      {d.plan.map((id) => <Row key={id} label={s.habits.find((h) => h.id === id)?.text ?? 'A habit you removed'} on={d.marks[id] === 'done'} onPress={() => act.mark(id, d.marks[id] === 'done' ? 'skipped' : 'done')} />)}
      <Rule />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13 }}>
        <T kind="item">Locked in</T>
        <T kind="item" tone={mins ? 'ink' : 'sub'}>{mins ? longTime(mins) : 'Not today'}</T>
      </View>
      {d.targets.length ? (
        <>
          <T kind="small" tone="sub" style={{ marginTop: 18, marginBottom: 8 }}>Last night you said you would</T>
          {d.targets.map((t, i) => <Row key={i} label={t.text} on={t.hit} onPress={() => act.hit(i)} />)}
        </>
      ) : null}
      <Rule />
    </Page>
  );
}

const LONGEST = 140;

function Line({ line, setLine, onNext, onBack }: { line: string; setLine: (t: string) => void; onNext: () => void; onBack: () => void }) {
  const help = helpFor(line);
  return (
    <Page onLeave={onBack} leaveLabel="Back" top={<T kind="small" tone="sub">2 of 3</T>} footer={<Go label="Next" disabled={!line.trim()} onPress={onNext} />}>
      <Heading lines={['One honest', 'line']} max={0.85} />
      <T style={{ marginTop: 12, marginBottom: 22 }}>What was today, really? Only you will read this.</T>
      <Field label="One honest line about today" placeholder="“Busy” is not an answer." value={line} onChangeText={(t) => setLine(t.replace(/\n/g, ' '))} maxLength={LONGEST} multiline autoFocus style={{ minHeight: 84 }} />
      {line.length > 100 ? <T kind="small" tone="sub" style={{ marginTop: 8 }}>{`${LONGEST - line.length} left`}</T> : null}
      {help ? <Help text={help} /> : null}
    </Page>
  );
}

function Targets({ targets, setTargets, onNext, onBack }: { targets: string[]; setTargets: (t: string[]) => void; onNext: () => void; onBack: () => void }) {
  const help = helpFor(targets.join('\n'));
  const { look } = useRoom();
  return (
    <Page onLeave={onBack} leaveLabel="Back" top={<T kind="small" tone="sub">3 of 3</T>} footer={<Go label="File it" disabled={!targets.some((t) => t.trim())} onPress={onNext} />}>
      <Heading lines={['Tomorrow']} max={0.85} />
      <T style={{ marginTop: 12, marginBottom: 14 }}>Three targets. Small enough to finish, specific enough to fail.</T>
      {targets.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 }}>
          <T kind={look === 'day' ? 'lead' : 'label'} tone="sub" style={{ width: 18 }}>{String(i + 1)}</T>
          <View style={{ flex: 1 }}>
            <Field label={`Target ${i + 1}`} placeholder={['Finish the essay', 'Gym at five', 'Reply to Theo'][i]} value={t} onChangeText={(x) => setTargets(targets.map((y, k) => (k === i ? x : y)))} maxLength={60} returnKeyType="next" />
          </View>
        </View>
      ))}
      {help ? <Help text={help} /> : null}
    </Page>
  );
}

function Filed({ s, today, before, gentle }: { s: Regimen; today: string; before: number; gentle: string | null }) {
  const d = s.days[today];
  const score = scoreNow(s.days, today);
  const up = score - before;
  return (
    <Page onLeave={null} style={{ justifyContent: 'center' }} footer={<Go label="Good night" onPress={leave} />}>
      <Heading lines={['Filed.']} live />
      {gentle ? (
        <>
          <T kind="lead" style={{ marginTop: 14 }}>Look after yourself tonight. Nothing else is due.</T>
          <Help text={gentle} />
        </>
      ) : (
        <>
          <T kind="lead" style={{ marginTop: 14 }}>{`Discipline Score ${score}${up > 0 ? `, up ${up}` : ''}. Put the phone down.`}</T>
          <T tone="sub" style={{ marginTop: 26 }}>{`“${d.line}”`}</T>
        </>
      )}
    </Page>
  );
}

function Inner({ s }: { s: Regimen }) {
  const today = keyAt(useNow(30000));
  const d = s.days[today];
  const [step, setStep] = useState(0);
  const [line, setLine] = useState(d?.line ?? '');
  const [targets, setTargets] = useState(() => [0, 1, 2].map((i) => s.next?.targets[i] ?? ''));
  const [before] = useState(() => scoreNow(s.days, today));
  if (!d) return null;
  if (step === 0) return <Review s={s} today={today} onNext={() => setStep(1)} />;
  if (step === 1) return <Line line={line} setLine={setLine} onNext={() => setStep(2)} onBack={() => setStep(0)} />;
  if (step === 2 || !debriefed(d)) {
    const file = () => {
      act.file(line.trim(), targets.map((t) => t.trim()).filter(Boolean));
      winFeel();
      setStep(3);
    };
    return <Targets targets={targets} setTargets={setTargets} onNext={file} onBack={() => setStep(1)} />;
  }
  return <Filed s={s} today={today} before={before} gentle={helpFor(line) ?? helpFor(targets.join('\n'))} />;
}

function Debrief() {
  const { s } = useRegimen();
  return s ? <Inner s={s} /> : null;
}
export default function DebriefScreen() {
  return (
    <Shell>
      <Debrief />
    </Shell>
  );
}
