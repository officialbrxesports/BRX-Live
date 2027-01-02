import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Avatar, Button, Linkified, styles } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { PROFILE_COLUMNS, supabase, type Profile } from '@/lib/supabase';

export default function MyProfile() {
  const { session } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [error, setError] = useState('');
  const userId = session?.user.id;

  useFocusEffect(useCallback(() => {
    if (!userId) return;
    void Promise.all([
      supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).single(),
      supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', userId),
      supabase.from('follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', userId),
    ]).then(([mine, followers, following]) => {
      setError(mine.error ? 'Your profile couldn’t be loaded.' : '');
      setProfile(mine.data as Profile | null);
      setCounts({ followers: followers.count ?? 0, following: following.count ?? 0 });
    });
  }, [userId]));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {profile ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar profile={profile} size={84} />
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{profile.display_name || 'Your profile'}</Text>
              <Text style={styles.muted}>{profile.username ? `@${profile.username}` : 'Choose a username'}</Text>
            </View>
          </View>
          <Text style={styles.muted}>{counts.followers} followers · {counts.following} following</Text>
          {profile.bio ? <Linkified text={profile.bio} /> : <Text style={styles.muted}>No bio yet.</Text>}
          <Button title="Edit profile" onPress={() => router.push('/edit-profile')} />
        </>
      ) : null}
      <Button title="Log out" quiet onPress={() => void supabase.auth.signOut()} />
    </ScrollView>
  );
}
