import { AndroidAudioTypePresets, AudioSession, isTrackReference, LiveKitRoom, useRemoteParticipants, useTracks, VideoTrack } from '@livekit/react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { Track } from 'livekit-client';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LiveChat } from '@/components/live-chat';
import { colors, styles } from '@/components/ui';
import { apiRequest } from '@/lib/api';
import { report } from '@/lib/report';
import { supabase } from '@/lib/supabase';

function Stage({ hostId }: { hostId: string }) {
  const tracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare], { onlySubscribed: true });
  const video = tracks.find((item) => isTrackReference(item) && item.participant.identity === hostId);
  const viewers = useRemoteParticipants().filter((p) => p.identity !== hostId && !p.identity.endsWith('#viewer')).length + 1;
  return (
    <View style={{ width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', justifyContent: 'center' }}>
      {video && isTrackReference(video)
        ? <VideoTrack trackRef={video} style={{ flex: 1 }} objectFit="contain" />
        : <Text style={[styles.muted, { textAlign: 'center' }]}>Waiting for video…</Text>}
      <Text style={{ position: 'absolute', top: 8, left: 10, color: colors.text, backgroundColor: 'rgba(0,0,0,.6)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, fontSize: 12 }}>● LIVE · {viewers} watching</Text>
    </View>
  );
}

export default function Watch() {
  useKeepAwake();
  const { streamId } = useLocalSearchParams<{ streamId: string }>();
  const insets = useSafeAreaInsets();
  const [connection, setConnection] = useState<{ url: string; token: string; hostId: string; title: string } | null>(null);
  const [message, setMessage] = useState('Connecting…');

  useEffect(() => {
    let active = true;
    // Play through the media volume, like a video app.
    void AudioSession.configureAudio({ android: { audioTypeOptions: AndroidAudioTypePresets.media } })
      .then(() => AudioSession.startAudioSession());
    void apiRequest<{ url: string; token: string; stream: { hostId: string; title: string } }>(`/streams/${streamId}/token`)
      .then((result) => { if (active) setConnection({ url: result.url, token: result.token, hostId: result.stream.hostId, title: result.stream.title }); })
      .catch((cause: unknown) => { if (active) setMessage(cause instanceof Error ? cause.message : 'Unable to join this stream.'); });
    const ended = () => { if (active) { setConnection(null); setMessage('This stream has ended.'); } };
    const timer = setInterval(() => {
      void supabase.from('streams').select('status').eq('id', streamId).maybeSingle().then(({ data, error }) => { if (!error && data?.status !== 'live') ended(); });
    }, 10_000);
    return () => { active = false; clearInterval(timer); void AudioSession.stopAudioSession(); };
  }, [streamId]);

  if (!connection) return <View style={[styles.screen, styles.content]}><Text style={styles.muted}>{message}</Text></View>;

  return (
    <KeyboardAvoidingView style={[styles.screen, { paddingBottom: insets.bottom }]} behavior="padding" keyboardVerticalOffset={90}>
      <LiveKitRoom serverUrl={connection.url} token={connection.token} connect audio={false} video={false} options={{ adaptiveStream: { pixelDensity: 'screen' } }}
        onDisconnected={() => { setConnection(null); setMessage('Disconnected. The stream may have ended.'); }}>
        <Stage hostId={connection.hostId} />
      </LiveKitRoom>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 10, gap: 10 }}>
        <Text style={[styles.heading, { flex: 1 }]} numberOfLines={1}>{connection.title}</Text>
        <Pressable onPress={() => report('stream', streamId)}><Text style={styles.muted}>Report</Text></Pressable>
      </View>
      <LiveChat streamId={streamId} />
    </KeyboardAvoidingView>
  );
}
