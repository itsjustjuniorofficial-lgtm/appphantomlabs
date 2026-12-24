import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/tabs';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from '../../components/ui';
import { colors } from '../../lib/theme';

const TABS: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Track', icon: 'checkmark-circle-outline', iconActive: 'checkmark-circle' },
  { name: 'plan', title: 'My Plan', icon: 'layers-outline', iconActive: 'layers' },
  { name: 'ranks', title: 'Ranks', icon: 'trophy-outline', iconActive: 'trophy' },
  { name: 'community', title: 'Community', icon: 'people-outline', iconActive: 'people' },
  { name: 'profile', title: 'You', icon: 'person-circle-outline', iconActive: 'person-circle' },
];

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: {
          backgroundColor: colors.bg,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          // On the web: room for the labels, plus the iPhone's home bar when the
          // website runs full screen from the Home Screen.
          ...(Platform.OS === 'web' ? { height: 62 + bottom, paddingBottom: 8 + bottom } : null),
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons name={focused ? t.iconActive : t.icon} size={size} color={color as string} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
