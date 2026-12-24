import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Text, View } from 'react-native';
import { Celebrations } from '../components/Celebration';
import { CoachButton } from '../components/CoachButton';
import { NewPassword } from '../components/NewPassword';
import { Tour } from '../components/Tour';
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
  const { stage, checkIn, retry } = useStore();
  const ready = stage === 'ready';
  useNotificationRouting(ready && !!checkIn);

  if (openedRecovery) return <NewPassword recovery={openedRecovery} />;

  if (stage === 'offline') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>Can’t reach Phantom Labs</Text>
        <Text style={{ color: colors.textMuted, textAlign: 'center' }}>Check your internet connection and try again.</Text>
        <Button label="Try again" onPress={retry} />
      </View>
    );
  }

  if (stage === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        {/* Open in every state: it has its own log-in, so the AI app's request isn't lost. */}
        <Stack.Screen name="oauth/consent" />
        {/* Open signed in or out. In a folder: a top-level route could become the screen a signed-out visitor lands on. */}
        <Stack.Screen name="legal/privacy" />
        <Stack.Screen name="legal/terms" />
        <Stack.Screen name="legal/support" />
        <Stack.Screen name="invite/[username]" />
        <Stack.Protected guard={stage === 'signed-out'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={stage === 'needs-profile'}>
          <Stack.Screen name="finish-profile" />
        </Stack.Protected>
        <Stack.Protected guard={ready && !checkIn}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={ready && !!checkIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="check-in" options={{ presentation: 'modal' }} />
          <Stack.Screen name="weekly-review" options={{ presentation: 'modal' }} />
          <Stack.Screen name="edit-profile" options={{ presentation: 'modal' }} />
          <Stack.Screen name="user/[username]" />
          <Stack.Screen name="gym" />
          <Stack.Screen name="diet" />
          <Stack.Screen name="looks/index" />
          <Stack.Screen name="looks/[section]" />
          <Stack.Screen name="looks/colors" />
          <Stack.Screen name="looks/scent" />
          <Stack.Screen name="looks/face-check" />
          <Stack.Screen name="products/[category]" />
          <Stack.Screen name="coach" options={{ presentation: 'modal' }} />
          <Stack.Screen name="friends" />
          <Stack.Screen name="progress" />
          <Stack.Screen name="recap" options={{ presentation: 'modal' }} />
          <Stack.Screen name="plans" options={{ presentation: 'modal' }} />
          <Stack.Screen name="edit-routine" options={{ presentation: 'modal' }} />
          <Stack.Screen name="connected-apps" />
          <Stack.Screen name="blocked" />
          <Stack.Screen name="change-password" />
          <Stack.Screen name="moderate" />
          <Stack.Screen name="crew-chat" />
          <Stack.Screen name="challenges" />
          <Stack.Screen name="ghost" />
          <Stack.Screen name="reminders" />
          <Stack.Screen name="stats" />
        </Stack.Protected>
      </Stack>
      {ready && checkIn ? <CoachButton /> : null}
      {ready && checkIn ? <Tour /> : null}
      {ready && checkIn ? <Celebrations /> : null}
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
