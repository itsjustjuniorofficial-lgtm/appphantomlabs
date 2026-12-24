import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space, type } from '../../lib/theme';

/** Fill this in once there's a support email (not a personal one). Empty hides it. */
export const SUPPORT_EMAIL = '';
export const PRIVACY_UPDATED = 'December 15, 2026';

const SECTIONS: { title: string; lines: string[] }[] = [
  {
    title: 'What we collect',
    lines: [
      'Your account: email, password (stored scrambled, we can’t see it), username, name and birthday. Your birthday is used to check you’re 13 or older and to keep teen safety rules on.',
      'Your check-in answers: goals, training, diet, and body details like height, weight and body fat if you choose to give them. They’re used to build your plan.',
      'What you track: habits, goals, workouts, lifts, daily missions, weekly check-ins and the XP you earn.',
      'Photos you take in the app: proof photos and progress photos. They’re private to you.',
      'Community: the messages you post, the reactions you add, the people you report or block, your friends list, your crew and your friend challenges.',
    ],
  },
  {
    title: 'Who can see what',
    lines: [
      'Everyone in the app can see your username, name, profile picture, bio, rank, XP and badges, and your Community messages.',
      'Your wins (new ranks, badges, finished goals, beaten bosses and won challenges) are posted in Community without goal names. Turn that off on the You tab.',
      'Everyone can see the gear your ghost is wearing.',
      'People in your age group can see which crew you’re in. Only your crew can read its chat, except messages someone reports, which moderators can see.',
      'Your friends also see your streak and this week’s XP, and whether you did something today.',
      'Your check-in answers, body details, photos, habits and goals are only yours.',
      'We don’t sell your data, show ads, or use tracking or advertising tools.',
    ],
  },
  {
    title: 'Where it’s stored',
    lines: [
      'Your data is stored with Supabase, a database company that hosts the app’s server. The website is hosted on GitHub Pages.',
      'If you turn on reminders on the website, we save your phone’s notification address and time zone, and send them through Apple, Google, Microsoft or Mozilla, locked so only your phone can read them. Turning reminders off deletes the address.',
    ],
  },
  {
    title: 'The AI coach and face check',
    lines: [
      'When the AI coach is on for your plan, your messages and a short summary of your plan (your goals, training, diet and skin answers, habits, rank and streak, and whether you’re under 18) are sent to Anthropic, the company that makes the Claude AI, to write a reply.',
      'The face check sends your selfie to Anthropic the same way. We don’t save the photo.',
      'Under Anthropic’s terms for apps like this one, it doesn’t train its AI on what we send. Still, don’t put private details like your address in coach messages.',
    ],
  },
  {
    title: 'Claude or ChatGPT (optional)',
    lines: [
      'If you connect Phantom Labs to Claude or ChatGPT, that app can read and change your account (habits, goals, check-ins, friends, Community) when you ask it to. Its own privacy policy covers what it does with that.',
      'You can disconnect it any time: You tab → Connect Claude or ChatGPT.',
    ],
  },
  {
    title: 'Keeping Community safe',
    lines: [
      'Messages go through a filter. You can report a message or block someone by tapping their message.',
      'Moderators can see reported messages, remove them, and stop someone from posting.',
    ],
  },
  {
    title: 'Teens',
    lines: [
      'You must be 13 or older to use Phantom Labs. If you’re under 18, it’s a good idea to go through the app with a parent or guardian.',
      'Under-18s never get a looks score, and body photos are 18+ only.',
    ],
  },
  {
    title: 'Deleting your data',
    lines: [
      'You tab → Delete account removes your account, photos, plan, habits, messages and everything else, for good.',
    ],
  },
];

/** The privacy policy. Opens signed in or signed out. */
export default function Privacy() {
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
        <Text style={type.title}>Privacy policy</Text>
        <Text style={type.small}>Last updated {PRIVACY_UPDATED}</Text>
        <Text style={type.body}>This is what Phantom Labs collects, why, and who can see it, in plain words.</Text>
        {SECTIONS.map((s) => (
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
        <View style={{ gap: space.sm }}>
          <Text style={type.heading}>Questions</Text>
          <Text style={type.body}>
            {SUPPORT_EMAIL
              ? `Email ${SUPPORT_EMAIL} with any question or request about your data.`
              : 'A support email is coming soon. Until then you can see, change or delete your data any time in the app.'}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.xl, gap: space.lg, paddingBottom: 60, maxWidth: 720, width: '100%', alignSelf: 'center' },
});
