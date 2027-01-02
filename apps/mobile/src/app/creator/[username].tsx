import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Avatar, Button, Linkified, styles } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { report } from '@/lib/report';
import { PROFILE_COLUMNS, supabase, type Profile } from '@/lib/supabase';

export default function Creator() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { session } = useAuth();
  const me = session?.user.id;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [liveId, setLiveId] = useState('');
  const [message, setMessage] = useState('Loading…');

  const load = useCallback(async () => {
    const { data } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('username', username).maybeSingle();
    if (!data || !me) { setMessage('This creator couldn’t be loaded.'); return; }
    const creator = data as Profile;
    const [count, mine] = await Promise.all([
      supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', creator.id),
      supabase.from('follows').select('follower_id').eq('follower_id', me).eq('following_id', creator.id).maybeSingle(),
    ]);
    const { data: stream } = await supabase.from('streams').select('id').eq('host_id', creator.id).eq('status', 'live').maybeSingle();
    setLiveId(stream?.id ?? '');
    setProfile(creator);
    setFollowers(count.count ?? 0);
    setFollowing(Boolean(mine.data));
    setMessage('');
  }, [username, me]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function toggle() {
    if (!profile || !me) return;
    setBusy(true);
    const { error } = following
      ? await supabase.from('follows').delete().eq('follower_id', me).eq('following_id', profile.id)
      : await supabase.from('follows').insert({ follower_id: me, following_id: profile.id });
    await load();
    if (error) setMessage('Could not update follow.');
    setBusy(false);
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {profile ? (
        <>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Avatar profile={profile} size={110} />
            <Text style={styles.title}>{profile.display_name || `@${profile.username}`}</Text>
            <Text style={styles.muted}>@{profile.username} · {followers} followers</Text>
          </View>
          {liveId ? <Button title="● Watch live" onPress={() => router.push({ pathname: '/live/[streamId]', params: { streamId: liveId } })} /> : null}
          {profile.bio ? <Linkified text={profile.bio} /> : null}
          {profile.id !== me ? <Button title={following ? 'Unfollow' : 'Follow'} quiet={following} disabled={busy} onPress={() => void toggle()} /> : null}
        </>
      ) : null}
      {profile && profile.id !== me ? <Button title="Report creator" quiet onPress={() => report('user', profile.id)} /> : null}
      {message ? <Text style={styles.muted}>{message}</Text> : null}
    </ScrollView>
  );
}
