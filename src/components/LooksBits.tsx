import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import {
  EYE_COLORS,
  FACIAL_HAIR,
  HAIR_COLORS,
  HAIR_CONCERNS,
  HAIR_TYPES,
  LOOKS_EFFORT,
  LOOKS_WILLING,
  SCENTS,
  SKIN_CONCERNS,
  SKIN_TYPES,
  SOURCES,
  SUN_REACT,
  SUN_TAN,
  VEINS,
  type LooksProfile,
  type Tip,
} from '../lib/looks';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';
import { Button, Card, Chip } from './ui';

/** Numbered sources for a list of tips, in order of first use. */
export function sourceNumbers(tips: Tip[]): string[] {
  const ids: string[] = [];
  for (const t of tips) for (const s of t.sources ?? []) if (!ids.includes(s) && SOURCES[s]) ids.push(s);
  return ids;
}

export function TipCard({ tip, numbers }: { tip: Tip; numbers: string[] }) {
  const refs = (tip.sources ?? []).map((s) => numbers.indexOf(s) + 1).filter((n) => n > 0);
  return (
    <View style={styles.tip}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Text style={[type.heading, { flexShrink: 1 }]}>{tip.title}</Text>
        {tip.adultsOnly ? <Text style={styles.flag}>Doctor / 18+</Text> : null}
      </View>
      <Text style={[type.body, { color: colors.textMuted }]}>
        {tip.body}
        {refs.length ? <Text style={{ color: colors.accent, fontSize: 12 }}>{`  [${refs.join(', ')}]`}</Text> : null}
      </Text>
    </View>
  );
}

export function SourceList({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.label}>Sources</Text>
      {ids.map((id, i) => (
        <Text key={id} style={[type.small, { color: colors.textFaint, fontSize: 12 }]}>
          {i + 1}. {SOURCES[id]}
        </Text>
      ))}
    </View>
  );
}

function Pick({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={type.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map((o) => (
          <Chip key={o} label={o} selected={value.includes(o)} onPress={() => onChange([o])} />
        ))}
      </View>
    </View>
  );
}

function PickMany({ label, options, value, onChange }: { label: string; options: readonly string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={type.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map((o) => {
          const on = value.includes(o);
          return (
            <Chip
              key={o}
              label={o}
              selected={on}
              onPress={() => {
                if (o === 'None') return onChange(on ? [] : ['None']);
                const rest = value.filter((v) => v !== 'None');
                onChange(on ? rest.filter((v) => v !== o) : [...rest, o]);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

/** Skin and hair profile: shows a summary, or the pickers while editing. */
const one = (v?: string) => (v ? [v] : []);

/**
 * Your looks profile: skin, hair, and the answers behind your glow-up plan,
 * colors, tan and scent. Saving redoes the check-in with these answers, so
 * the whole plan stays in step.
 */
export function LooksProfileCard({ profile, startEditing }: { profile: LooksProfile; startEditing?: boolean }) {
  const { checkIn, completeCheckIn } = useStore();
  const empty = !profile.skinType && !profile.hairType;
  const [editing, setEditing] = useState(empty || !!startEditing);
  const [effort, setEffort] = useState<string[]>(one(profile.effort));
  const [willing, setWilling] = useState<string[]>(profile.willing);
  const [sunTan, setSunTan] = useState<string[]>(one(profile.sunTan));
  const [sunReact, setSunReact] = useState<string[]>(one(profile.sunReact));
  const [veins, setVeins] = useState<string[]>(one(profile.veins));
  const [hairColor, setHairColor] = useState<string[]>(one(profile.hairColor));
  const [eyeColor, setEyeColor] = useState<string[]>(one(profile.eyeColor));
  const [scent, setScent] = useState<string[]>(one(profile.scent));
  const [skin, setSkin] = useState<string[]>(profile.skinType ? [profile.skinType] : []);
  const [skinC, setSkinC] = useState<string[]>(profile.skinConcerns);
  const [hair, setHair] = useState<string[]>(profile.hairType ? [profile.hairType] : []);
  const [hairC, setHairC] = useState<string[]>(profile.hairConcerns);
  const [facial, setFacial] = useState<string[]>(profile.facialHair ? [profile.facialHair] : []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!checkIn) return;
    setSaving(true);
    setError(null);
    try {
      const focus = Array.isArray(checkIn.focusAreas) ? checkIn.focusAreas : checkIn.focusAreas ? [checkIn.focusAreas] : [];
      await completeCheckIn({
        ...checkIn,
        focusAreas: focus.includes('Looks') ? focus : [...focus, 'Looks'],
        skinType: skin[0] ?? '',
        skinConcerns: skinC.length ? skinC : ['None'],
        hairType: hair[0] ?? '',
        hairConcerns: hairC.length ? hairC : ['None'],
        facialHair: facial[0] ?? '',
        looksEffort: effort[0] ?? '',
        looksWilling: willing,
        sunTan: sunTan[0] ?? '',
        sunReact: sunReact[0] ?? '',
        veins: veins[0] ?? '',
        hairColor: hairColor[0] ?? '',
        eyeColor: eyeColor[0] ?? '',
        scent: scent[0] ?? '',
        completedAt: new Date().toISOString(),
      });
      setEditing(false);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    const rows = [
      ['Skin', [profile.skinType, ...profile.skinConcerns].filter(Boolean).join(' · ') || 'Not set'],
      ['Hair', [profile.hairType, ...profile.hairConcerns].filter(Boolean).join(' · ') || 'Not set'],
      ['Facial hair', profile.facialHair || 'Not set'],
      ['Going for', [profile.effort, ...profile.willing].filter(Boolean).join(' · ') || 'Not set'],
      ['Sun', [profile.sunTan, profile.sunReact].filter(Boolean).join(' · ') || 'Not set'],
      ['Colors', [profile.veins && `${profile.veins} veins`, profile.hairColor && `${profile.hairColor} hair`, profile.eyeColor && `${profile.eyeColor} eyes`].filter(Boolean).join(' · ') || 'Not set'],
      ['Scent', profile.scent || 'Not set'],
    ];
    return (
      <Card style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={[type.label, { flex: 1 }]}>Your looks profile</Text>
          <Text onPress={() => setEditing(true)} style={{ color: colors.accent, fontWeight: '600' }} accessibilityRole="button">
            Edit
          </Text>
        </View>
        {rows.map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', gap: space.md }}>
            <Text style={[type.small, { width: 84 }]}>{k}</Text>
            <Text style={[type.body, { flex: 1 }]}>{v}</Text>
          </View>
        ))}
      </Card>
    );
  }

  return (
    <Card style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <Ionicons name="sparkles" size={18} color={colors.accent} style={{ marginTop: 2 }} />
        <Text style={[type.body, { flex: 1 }]}>
          Tell me about your skin, hair, colors and style, and everything in Looks (routine, colors, tan, scent, products) gets tailored to you.
        </Text>
      </View>
      <Pick label="Skin type (by midday)" options={SKIN_TYPES} value={skin} onChange={setSkin} />
      <Text style={[type.small, { color: colors.textFaint, marginTop: -8 }]}>
        Shiny all over = oily · tight or flaky = dry · shiny forehead and nose only = combination · stings easily = sensitive
      </Text>
      <PickMany label="Skin concerns" options={SKIN_CONCERNS} value={skinC} onChange={setSkinC} />
      <Pick label="Hair type" options={HAIR_TYPES} value={hair} onChange={setHair} />
      <PickMany label="Hair concerns" options={HAIR_CONCERNS} value={hairC} onChange={setHairC} />
      <Pick label="Facial hair" options={FACIAL_HAIR} value={facial} onChange={setFacial} />
      <Pick label="How far do you want to go?" options={LOOKS_EFFORT} value={effort} onChange={setEffort} />
      <PickMany label="What are you up for?" options={LOOKS_WILLING} value={willing} onChange={setWilling} />
      <Pick label="Tan" options={SUN_TAN} value={sunTan} onChange={setSunTan} />
      <Pick label="Your skin in the sun" options={SUN_REACT} value={sunReact} onChange={setSunReact} />
      <Pick label="Wrist veins in daylight (for your colors)" options={VEINS} value={veins} onChange={setVeins} />
      <Pick label="Natural hair color" options={HAIR_COLORS} value={hairColor} onChange={setHairColor} />
      <Pick label="Eye color" options={EYE_COLORS} value={eyeColor} onChange={setEyeColor} />
      <Pick label="Your scent" options={SCENTS} value={scent} onChange={setScent} />
      {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
      {saving ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <View style={{ gap: space.sm }}>
          <Button label="Save" onPress={save} disabled={!skin.length && !hair.length && !veins.length && !scent.length} />
          {!empty ? <Button label="Cancel" variant="ghost" onPress={() => setEditing(false)} /> : null}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tip: { gap: 4, paddingVertical: 2 },
  flag: {
    color: colors.gold,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    borderWidth: 1,
    borderColor: colors.gold + '66',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
