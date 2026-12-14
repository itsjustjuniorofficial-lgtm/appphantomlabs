import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, space, type } from '../lib/theme';

export function Field({
  label,
  hint,
  error,
  ...input
}: { label: string; hint?: string; error?: string | null } & ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.textFaint} style={formStyles.input} {...input} />
      {error ? (
        <Text style={[type.small, { fontSize: 12, color: colors.danger }]}>{error}</Text>
      ) : hint ? (
        <Text style={[type.small, { fontSize: 12 }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function cleanUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, 20);
}

export function parseBirthdate(mm: string, dd: string, yyyy: string): string | null {
  const m = Number(mm);
  const d = Number(dd);
  const y = Number(yyyy);
  if (!m || !d || yyyy.length !== 4 || y < 1900) return null;
  const date = new Date(y, m - 1, d);
  if (date.getMonth() !== m - 1 || date.getDate() !== d || date > new Date()) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function BirthdayInput({
  mm,
  dd,
  yyyy,
  onChange,
}: {
  mm: string;
  dd: string;
  yyyy: string;
  onChange: (part: 'mm' | 'dd' | 'yyyy', value: string) => void;
}) {
  const invalid = mm.length > 0 && dd.length > 0 && yyyy.length === 4 && !parseBirthdate(mm, dd, yyyy);
  const box = (part: 'mm' | 'dd' | 'yyyy', placeholder: string, max: number, flex: number, label: string, value: string) => (
    <TextInput
      value={value}
      onChangeText={(t) => onChange(part, t.replace(/\D/g, '').slice(0, max))}
      placeholder={placeholder}
      keyboardType="number-pad"
      placeholderTextColor={colors.textFaint}
      style={[formStyles.input, { flex, minWidth: 0, width: 0 }]}
      accessibilityLabel={label}
    />
  );
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.label}>Birthday</Text>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {box('mm', 'MM', 2, 1, 'Birth month', mm)}
        {box('dd', 'DD', 2, 1, 'Birth day', dd)}
        {box('yyyy', 'YYYY', 4, 1.6, 'Birth year', yyyy)}
      </View>
      <Text style={[type.small, { fontSize: 12 }, invalid && { color: colors.danger }]}>
        {invalid ? "That date doesn't look right." : 'Only used to confirm your age. Never shown to anyone.'}
      </Text>
    </View>
  );
}

/**
 * Phantom Labs is 13+. Once someone enters an under-13 birthday, this phone
 * stays blocked so they can't just retry with an older year. The server
 * checks the age again when the profile is created.
 */
const AGE_BLOCK_KEY = 'phantom-labs:age-block';
export const ageBlock = {
  get: async () => (await AsyncStorage.getItem(AGE_BLOCK_KEY)) === '1',
  set: () => AsyncStorage.setItem(AGE_BLOCK_KEY, '1'),
};

export const formStyles = StyleSheet.create({
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 14,
    color: colors.text,
    fontSize: 16,
  },
});
