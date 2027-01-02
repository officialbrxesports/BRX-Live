import { Image } from 'expo-image';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Profile } from '@/lib/supabase';

export const colors = { bg: '#090B10', surface: '#11151D', line: '#242B37', text: '#F3F5F8', muted: '#A0A8B7', accent: '#FF2B3A', danger: '#FF8F91' };

export function Button({ title, onPress, disabled, quiet }: { title: string; onPress: () => void; disabled?: boolean; quiet?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.button, quiet && styles.quiet, (pressed || disabled) && { opacity: 0.6 }]}>
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

export function Avatar({ profile, size = 56 }: { profile: Pick<Profile, 'avatar_url' | 'display_name' | 'username'>; size?: number }) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (profile.avatar_url) return <Image source={{ uri: profile.avatar_url }} style={shape} contentFit="cover" />;
  return (
    <View style={[styles.initial, shape]}>
      <Text style={{ color: colors.accent, fontSize: size * 0.4, fontWeight: '700' }}>{Array.from(profile.display_name || profile.username || 'B')[0].toUpperCase()}</Text>
    </View>
  );
}

export function Linkified({ text }: { text: string }) {
  return (
    <Text style={styles.bio}>
      {text.split(/((?:https?:\/\/|www\.)[^\s]+)/gi).map((part, index) =>
        index % 2 === 0 ? part : (
          <Text key={index} style={{ color: colors.accent }} onPress={() => void Linking.openURL(/^www\./i.test(part) ? `https://${part}` : part)}>{part}</Text>
        ),
      )}
    </Text>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 14 },
  title: { color: colors.text, fontSize: 28, fontWeight: '800' },
  heading: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 13 },
  bio: { color: colors.text, fontSize: 14, lineHeight: 21 },
  error: { color: colors.danger, fontSize: 13 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, backgroundColor: colors.surface, color: colors.text, padding: 13, fontSize: 15 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface },
  button: { backgroundColor: colors.accent, borderRadius: 10, paddingVertical: 13, paddingHorizontal: 18, alignItems: 'center' },
  quiet: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  initial: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
});
