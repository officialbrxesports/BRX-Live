'use client';

import { Room, RoomEvent, Track } from 'livekit-client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { apiRequest } from '@/lib/live-api';
import { LiveChat } from './chat';
import { ReportButton } from '@/components/report-button';

type Stream = { id: string; host_id: string; title: string; status: string; host: { username: string | null; display_name: string | null; avatar_url: string | null } | null };
type TokenResult = { url: string; token: string };
export function LivePlayer({ stream }: { stream: Stream }) {
  const video = useRef<HTMLVideoElement>(null); const audio = useRef<HTMLDivElement>(null); const roomRef = useRef<Room | null>(null);
  const [status, setStatus] = useState(stream.status === 'live' ? 'connecting' : 'ended'); const [viewers, setViewers] = useState(0); const [error, setError] = useState(''); const [soundBlocked, setSoundBlocked] = useState(false);
  useEffect(() => {
    if (stream.status !== 'live') return;
    let active = true; const room = new Room({ adaptiveStream: true, dynacast: true }); roomRef.current = room;
    const attachTrack = (track: import('livekit-client').Track) => { if (track.kind === Track.Kind.Video && video.current) track.attach(video.current); else if (track.kind === Track.Kind.Audio) audio.current?.appendChild(track.attach()); };
    room.on(RoomEvent.TrackSubscribed, attachTrack);
    room.on(RoomEvent.TrackUnsubscribed, (track) => { if (track.kind === Track.Kind.Audio) track.detach().forEach((element) => element.remove()); });
    const isViewer = (identity: string) => identity !== stream.host_id && !identity.endsWith('#viewer');
    const updateViewerCount = () => setViewers([room.localParticipant, ...room.remoteParticipants.values()].filter((participant) => isViewer(participant.identity)).length);
    room.on(RoomEvent.AudioPlaybackStatusChanged, () => setSoundBlocked(!room.canPlaybackAudio));
    room.on(RoomEvent.ParticipantConnected, updateViewerCount); room.on(RoomEvent.ParticipantDisconnected, updateViewerCount);
    room.on(RoomEvent.Reconnecting, () => setStatus('reconnecting')); room.on(RoomEvent.Reconnected, () => setStatus('live')); room.on(RoomEvent.Disconnected, () => setStatus('ended'));
    void apiRequest<TokenResult>(`/streams/${stream.id}/token`).then(async (credentials) => { await room.connect(credentials.url, credentials.token); if (active) { setStatus('live'); updateViewerCount(); } }).catch((cause: unknown) => { if (active) { setError(cause instanceof Error ? cause.message : 'Unable to join this stream.'); setStatus('error'); } });
    const supabase = createClient();
    const timer = window.setInterval(() => { void supabase.from('streams').select('status').eq('id', stream.id).maybeSingle().then(({ data }) => { if (active && (!data || data.status !== 'live')) { setStatus('ended'); room.disconnect(); } }); }, 10_000);
    return () => { active = false; window.clearInterval(timer); room.disconnect(); roomRef.current = null; };
  }, [stream.host_id, stream.id, stream.status]);
  return <section className="watch-page"><Link className="creator-back" href="/explore">← Explore</Link><div className="watch-heading"><div><span className="eyebrow">{status === 'live' ? <span className="live-pill">LIVE</span> : status === 'reconnecting' ? 'Reconnecting' : status === 'ended' ? 'Stream ended' : 'Connecting'}</span><h1 className="page-heading">{stream.title}</h1><p className="lead">Hosted by {stream.host?.display_name || (stream.host?.username ? `@${stream.host.username}` : 'BRX creator')}</p></div><span className="viewer-count">{viewers} watching</span></div>
    <div className="watch-screen"><video ref={video} className="watch-video" autoPlay playsInline controls /><div ref={audio} /><div className="watch-overlay" aria-live="polite">{status === 'connecting' && 'Connecting to the stream…'}{status === 'reconnecting' && 'Connection interrupted. Reconnecting…'}{status === 'ended' && 'This stream has ended.'}{status === 'error' && (error || 'Unable to join the stream.')}</div></div>
    <div className="watch-tools">{soundBlocked && <button className="button button-small" type="button" onClick={() => void roomRef.current?.startAudio()}>Tap for sound</button>}<ReportButton type="stream" targetId={stream.id} label="Report stream" /></div>
    {status === 'error' && <p className="message message-error" role="alert">{error}</p>}
    {stream.status === 'live' && <LiveChat streamId={stream.id} hostId={stream.host_id} />}
  </section>;
}
