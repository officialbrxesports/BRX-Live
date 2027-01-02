import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { colors } from '@/components/ui';

const icon = (symbol: string) => function TabIcon({ focused }: { focused: boolean }) {
  return <Text style={{ color: focused ? colors.accent : colors.muted, fontSize: 18 }}>{symbol}</Text>;
};

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: colors.accent, tabBarInactiveTintColor: colors.muted }}>
      <Tabs.Screen name="index" options={{ title: 'Explore', tabBarIcon: icon('◎') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('●') }} />
    </Tabs>
  );
}
