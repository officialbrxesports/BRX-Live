import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { Avatar, colors, styles } from '@/components/ui';
import { supabase, type Profile } from '@/lib/supabase';

export default function Explore() {
  const [query, setQuery] = useState('');
  const [creators, setCreators] = useState<Profile[]>([]);
  const [live, setLive] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const term = query.trim().replace(/^@/, '');
    const [list, streams] = await Promise.all([
      term.length >= 2
        ? supabase.rpc('search_public_creators', { p_query: term, p_limit: 30, p_offset: 0 })
        : supabase.rpc('list_public_creators', { p_limit: 30, p_offset: 0 }),
      supabase.from('streams').select('id,host_id').eq('status', 'live'),
    ]);
    setError(list.error ? 'Creators couldn’t be loaded. Pull down to try again.' : '');
    setCreators((list.data ?? []) as Profile[]);
    setLive(Object.fromEntries((streams.data ?? []).map((row) => [row.host_id as string, row.id as string])));
    setLoading(false);
  }, [query]);

  useFocusEffect(useCallback(() => {
    const timer = setTimeout(() => void load(), 300);
    return () => clearTimeout(timer);
  }, [load]));

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={creators}
      keyExtractor={(item) => item.id}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={colors.accent} />}
      ListHeaderComponent={
        <View style={{ gap: 10 }}>
          <TextInput style={styles.input} value={query} onChangeText={setQuery} placeholder="Search creators" placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      }
      ListEmptyComponent={loading || error ? undefined : <Text style={styles.muted}>No creators found.</Text>}
      renderItem={({ item }) => (
        <Pressable style={styles.card} onPress={() => router.push({ pathname: '/creator/[username]', params: { username: item.username! } })}>
          <Avatar profile={item} />
          <View style={{ flex: 1 }}>
            <Text style={styles.heading}>{item.display_name || `@${item.username}`}</Text>
            <Text style={styles.muted}>@{item.username}</Text>
          </View>
          {live[item.id] ? (
            <Pressable onPress={() => router.push({ pathname: '/live/[streamId]', params: { streamId: live[item.id] } })} style={styles.button}>
              <Text style={styles.buttonText}>● Watch</Text>
            </Pressable>
          ) : null}
        </Pressable>
      )}
    />
  );
}
