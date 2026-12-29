import { DarkTheme, Stack, ThemeProvider, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Text, View } from 'react-native';
import { Celebrations } from '../components/Celebration';
import { NewPassword } from '../components/NewPassword';
import { Button } from '../components/ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useNotificationRouting } from '../lib/notifications';
import { openedRecovery } from '../lib/recovery';
import { StoreProvider, useStore } from '../lib/store';
import { colors } from '../lib/theme';

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.bg,
    primary: colors.primary,
    border: colors.border,
    text: colors.text,
  },
};

function RootNavigator() {
  const { stage, group, retry } = useStore();
  const ready = stage === 'ready';
  // The Regimen preview (docs/REGIMEN.md) needs no account, and nothing from the live app covers it.
  const preview = useSegments()[0] === 'regimen';
  useNotificationRouting(ready && !!group);

  if (openedRecovery) return <NewPassword recovery={openedRecovery} />;

  if (stage === 'offline' && !preview) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>Can’t reach Phantom Labs</Text>
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>Check your internet connection and try again.</Text>
        <Button label="Try again" onPress={retry} />
      </View>
    );
  }

  if (stage === 'loading' && !preview) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        {/* Open signed in or out. In a folder: a top-level route could become the screen a signed-out visitor lands on. */}
        <Stack.Screen name="legal/privacy" />
        <Stack.Screen name="legal/terms" />
        <Stack.Screen name="legal/support" />
        <Stack.Screen name="join/[code]" />
        <Stack.Screen name="invite/[username]" />
        <Stack.Screen name="+not-found" />
        {['index', 'routine', 'lock-in', 'debrief', 'card', 'compare', 'stocks', 'settings'].map((name) => (
          <Stack.Screen key={name} name={`regimen/${name}`} options={{ animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
        ))}
        <Stack.Protected guard={stage === 'signed-out'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={stage === 'needs-profile'}>
          <Stack.Screen name="finish-profile" />
        </Stack.Protected>
        <Stack.Protected guard={ready && !group}>
          <Stack.Screen name="start" />
        </Stack.Protected>
        <Stack.Protected guard={ready && !!group}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="challenge/new" />
          <Stack.Screen name="challenge/[id]" />
          <Stack.Screen name="challenge/count" />
          <Stack.Screen name="group" />
          <Stack.Screen name="edit-profile" options={{ presentation: 'modal' }} />
          <Stack.Screen name="share" options={{ presentation: 'modal' }} />
          <Stack.Screen name="user/[username]" />
        </Stack.Protected>
        {/* With or without a group: you can always sign out or delete your account. */}
        <Stack.Protected guard={ready}>
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/reminders" />
          <Stack.Screen name="settings/password" />
          <Stack.Screen name="settings/blocked" />
          <Stack.Screen name="settings/moderate" />
          <Stack.Screen name="settings/stats" />
        </Stack.Protected>
      </Stack>
      {ready && !preview ? <Celebrations /> : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider value={theme}>
        <StoreProvider>
          <StatusBar style="light" />
          <RootNavigator />
        </StoreProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
