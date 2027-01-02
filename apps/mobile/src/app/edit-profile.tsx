import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { Avatar, Button, colors, styles } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { PROFILE_COLUMNS, supabase, type Profile } from '@/lib/supabase';

const USERNAME = /^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9_.]{3,30}$/;

export default function EditProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [photo, setPhoto] = useState<{ uri: string; type: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return;
    void supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).single().then(({ data }) => {
      if (data) setProfile(data as Profile);
      else setError('Your profile couldn’t be loaded.');
    });
  }, [userId]);

  async function pick() {
    // The system editor lets the person move and zoom the square crop.
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 });
    const asset = result.assets?.[0];
    if (!result.canceled && asset) setPhoto({ uri: asset.uri, type: asset.mimeType ?? 'image/jpeg' });
  }

  async function save() {
    if (!profile || !userId) return;
    const username = profile.username ?? '';
    if (username && !USERNAME.test(username)) { setError('Username: 3–30 of a–z, 0–9, _ and . (no dot at the start or end).'); return; }
    setBusy(true);
    setError('');
    try {
      let avatarUrl: string | undefined;
      if (photo) {
        const bytes = await (await fetch(photo.uri)).arrayBuffer();
        if (bytes.byteLength > 2 * 1024 * 1024) throw new Error('Choose a photo of 2 MB or smaller.');
        const extension = photo.type === 'image/png' ? 'png' : photo.type === 'image/webp' ? 'webp' : 'jpg';
        const path = `${userId}/${Date.now()}.${extension}`;
        const upload = await supabase.storage.from('avatars').upload(path, bytes, { contentType: photo.type });
        if (upload.error) throw new Error(upload.error.message);
        avatarUrl = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      }
      const { error: updateError } = await supabase.from('profiles').update({
        username: username || null,
        display_name: profile.display_name?.trim() || null,
        bio: profile.bio?.trim() || null,
        ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
      }).eq('id', userId);
      if (updateError) throw new Error(updateError.code === '23505' ? 'That username is already taken.' : updateError.message);
      router.back();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your profile.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {profile ? (
        <>
          <View style={{ alignItems: 'center', gap: 10 }}>
            <Avatar profile={{ ...profile, avatar_url: photo?.uri ?? profile.avatar_url }} size={110} />
            <Button title="Change photo" quiet onPress={() => void pick()} />
          </View>
          <Text style={styles.muted}>Username</Text>
          <TextInput style={styles.input} value={profile.username ?? ''} autoCapitalize="none" autoCorrect={false} maxLength={30}
            onChangeText={(value) => setProfile({ ...profile, username: value.toLowerCase().replace(/[^a-z0-9_.]/g, '') })} />
          <Text style={styles.muted}>Name</Text>
          <TextInput style={styles.input} value={profile.display_name ?? ''} onChangeText={(value) => setProfile({ ...profile, display_name: value })} />
          <Text style={styles.muted}>Bio ({(profile.bio ?? '').length}/500)</Text>
          <TextInput style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]} multiline maxLength={500} value={profile.bio ?? ''} placeholder="About you and your links" placeholderTextColor={colors.muted}
            onChangeText={(value) => setProfile({ ...profile, bio: value })} />
        </>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title={busy ? 'Saving…' : 'Save changes'} disabled={busy || !profile} onPress={() => void save()} />
    </ScrollView>
  );
}
