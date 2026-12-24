import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space, type } from '../lib/theme';

export type LegalSection = { title: string; lines: string[] };

/** The privacy policy, terms and support pages. They open signed in or signed out. */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
  children,
}: {
  title: string;
  updated?: string;
  intro: string;
  sections: LegalSection[];
  children?: ReactNode;
}) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={styles.body}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={{ alignSelf: 'flex-start', marginLeft: -6 }}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={type.label}>Phantom Labs</Text>
        <Text style={type.title}>{title}</Text>
        {updated ? <Text style={type.small}>Last updated {updated}</Text> : null}
        <Text style={type.body}>{intro}</Text>
        {children}
        {sections.map((s) => (
          <View key={s.title} style={{ gap: space.sm }}>
            <Text style={type.heading}>{s.title}</Text>
            {s.lines.map((l) => (
              <View key={l} style={{ flexDirection: 'row', gap: space.sm }}>
                <Text style={type.body}>•</Text>
                <Text style={[type.body, { flex: 1 }]}>{l}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.xl, gap: space.lg, paddingBottom: 60, maxWidth: 720, width: '100%', alignSelf: 'center' },
});
