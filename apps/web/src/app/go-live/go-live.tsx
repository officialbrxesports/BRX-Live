'use client';

import { createLocalScreenTracks, Room, RoomEvent, ScreenSharePresets, Track, VideoPresets, type LocalTrack } from 'livekit-client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/lib/live-api';
import { LiveChat } from '@/app/live/[streamId]/chat';

type Credentials = { url: string; token: string; stream: { id: string; title: string; hostId: string } };

function deviceProblem(cause: unknown) {
  const name = cause instanceof DOMException ? cause.name : '';
  if (!window.isSecureContext) return 'Camera and mic need HTTPS or localhost.';
  if (name === 'NotAllowedError') return 'Permission was denied. Allow it from the icon left of the address bar, then try again.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera or microphone was found. Connect one, then press “Check devices” or use Screen share.';
  if (name === 'NotReadableError') return 'The camera or microphone is busy. Close other apps or tabs using it, then try again.';
  return 'Could not open the camera, microphone or screen.';
}

export function GoLive() {
  const preview = useRef<HTMLVideoElement>(null);
  const previewStream = useRef<MediaStream | null>(null);
  const roomRef = useRef<Room | null>(null);
  const streamIdRef = useRef<string | null>(null);
  const heartbeatRef = useRef<number | undefined>(undefined);
  const mountedRef = useRef(true);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [camera, setCamera] = useState('');
  const [microphone, setMicrophone] = useState('');
  const [title, setTitle] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [stream, setStream] = useState<Credentials['stream'] | null>(null);
  const [viewers, setViewers] = useState(0);
  const [source, setSource] = useState<'camera' | 'screen'>('camera');
  const [useMic, setUseMic] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [canShareScreen, setCanShareScreen] = useState(true);
  const screenTracks = useRef<LocalTrack[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const stopPreview = useCallback(() => {
    previewStream.current?.getTracks().forEach((track) => track.stop());
    previewStream.current = null;
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) { setError('Camera and mic need HTTPS or localhost.'); return []; }
    const found = await navigator.mediaDevices.enumerateDevices();
    if (mountedRef.current) setDevices(found);
    return found;
  }, []);

  const showCamera = useCallback(async (cameraId = '') => {
    try {
      stopPreview();
      const media = await navigator.mediaDevices.getUserMedia({ video: cameraId ? { deviceId: { exact: cameraId } } : true });
      if (!mountedRef.current) { media.getTracks().forEach((track) => track.stop()); return; }
      previewStream.current = media;
      if (preview.current) preview.current.srcObject = media;
      setCamera(media.getVideoTracks()[0]?.getSettings().deviceId ?? '');
      setError('');
      await refreshDevices();
    } catch (cause) {
      setError(deviceProblem(cause));
    }
  }, [refreshDevices, stopPreview]);

  const checkDevices = useCallback(async () => {
    setError('');
    const screenSupported = Boolean(navigator.mediaDevices?.getDisplayMedia) && !/Android|iPhone|iPad/i.test(navigator.userAgent);
    setCanShareScreen(screenSupported);
    const found = await refreshDevices();
    if (found.some((device) => device.kind === 'videoinput')) { setSource('camera'); await showCamera(); }
    else if (screenSupported) { stopPreview(); setSource('screen'); }
    else setError('No camera found on this device.');
  }, [refreshDevices, showCamera, stopPreview]);

  const chooseSource = (next: 'camera' | 'screen') => {
    setSource(next);
    setError('');
    if (next === 'camera') void showCamera();
    else { stopPreview(); if (preview.current) preview.current.srcObject = null; }
  };

  const releaseScreen = useCallback(() => {
    screenTracks.current.forEach((track) => track.stop());
    screenTracks.current = [];
  }, []);

  const leaveRoom = useCallback(() => {
    window.clearInterval(heartbeatRef.current);
    streamIdRef.current = null;
    void roomRef.current?.disconnect();
    roomRef.current = null;
    releaseScreen();
  }, [releaseScreen]);

  useEffect(() => {
    mountedRef.current = true;
    const timer = window.setTimeout(() => void checkDevices(), 0);
    const warn = (event: BeforeUnloadEvent) => { if (streamIdRef.current) event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => {
      mountedRef.current = false;
      window.clearTimeout(timer);
      window.removeEventListener('beforeunload', warn);
      const id = streamIdRef.current;
      if (id) void apiRequest(`/streams/${id}/end`).catch(() => undefined);
      leaveRoom();
      stopPreview();
    };
  }, [checkDevices, leaveRoom, stopPreview]);

  const endLive = useCallback(async (id: string, message = '') => {
    if (streamIdRef.current !== id) return;
    setBusy(true);
    try {
      await apiRequest(`/streams/${id}/end`);
      leaveRoom();
      setStream(null);
      setError(message);
      if (preview.current) preview.current.srcObject = null;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to end the stream.');
    } finally {
      setBusy(false);
    }
  }, [leaveRoom]);

  async function toggleMic() {
    try {
      await roomRef.current?.localParticipant.setMicrophoneEnabled(!micOn, { deviceId: microphone || undefined });
      setMicOn(!micOn);
    } catch (cause) {
      setError(deviceProblem(cause));
    }
  }

  async function start() {
    setBusy(true);
    setError('');
    let result: Credentials | undefined;
    try {
      stopPreview();
      // The screen picker must open directly from the click, before any network request.
      if (source === 'screen') screenTracks.current = await createLocalScreenTracks({ audio: true, resolution: ScreenSharePresets.h720fps30.resolution, contentHint: 'motion' });
      result = await apiRequest<Credentials>('/streams', { title: title.trim(), ageConfirmed });
      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: { deviceId: camera || undefined, resolution: VideoPresets.h720.resolution },
        audioCaptureDefaults: { deviceId: microphone || undefined },
        publishDefaults: { videoEncoding: VideoPresets.h720.encoding, videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360], screenShareEncoding: ScreenSharePresets.h720fps30.encoding },
      });
      roomRef.current = room;
      const countViewers = () => setViewers([...room.remoteParticipants.values()].filter((person) => !person.identity.endsWith('#viewer')).length);
      room.on(RoomEvent.ParticipantConnected, countViewers);
      room.on(RoomEvent.ParticipantDisconnected, countViewers);
      await room.connect(result.url, result.token);
      if (source === 'screen') for (const track of screenTracks.current) await room.localParticipant.publishTrack(track);
      else await room.localParticipant.setCameraEnabled(true);
      let micStarted = false;
      let micWarning = '';
      if (useMic) {
        try { await room.localParticipant.setMicrophoneEnabled(true); micStarted = true; }
        catch { micWarning = 'You are live without a microphone. Check mic permission, then press “Turn mic on”.'; }
      }
      setMicOn(micStarted);
      setError(micWarning);
      const localVideo = room.localParticipant.getTrackPublication(source === 'screen' ? Track.Source.ScreenShare : Track.Source.Camera)?.track;
      if (localVideo && preview.current) localVideo.attach(preview.current);
      countViewers();
      const id = result.stream.id;
      streamIdRef.current = id;
      setStream(result.stream);
      screenTracks.current.find((track) => track.kind === Track.Kind.Video)?.mediaStreamTrack.addEventListener('ended', () => void endLive(id, 'Screen sharing stopped, so the stream ended.'));
      heartbeatRef.current = window.setInterval(() => { void apiRequest(`/streams/${id}/heartbeat`).catch(() => undefined); }, 30_000);
      room.once(RoomEvent.Disconnected, () => {
        if (streamIdRef.current !== id) return;
        leaveRoom();
        setStream(null);
        setError('Your stream was disconnected or ended.');
        void apiRequest(`/streams/${id}/end`).catch(() => undefined);
      });
    } catch (cause) {
      if (result) await apiRequest(`/streams/${result.stream.id}/end`).catch(() => undefined);
      leaveRoom();
      if (source === 'camera') await showCamera(camera);
      setError(cause instanceof DOMException ? deviceProblem(cause) : cause instanceof TypeError ? 'The API is not reachable. Start it with “pnpm dev:api”.' : cause instanceof Error ? cause.message : 'Unable to start the stream.');
    } finally {
      setBusy(false);
    }
  }

  const options = (kind: MediaDeviceKind, fallback: string) => devices
    .filter((device) => device.kind === kind && device.deviceId)
    .map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `${fallback} ${index + 1}`}</option>);

  return (
    <section className="live-setup">
      <Link className="creator-back" href="/home">← Home</Link>
      <span className="eyebrow">Creator studio</span>
      <h1 className="page-heading">Go live</h1>
      <p className="lead">Stream your camera, or share your screen to stream games.</p>
      <div className="live-studio-grid">
        <div className="live-preview-wrap">
          <video ref={preview} className="live-preview" autoPlay muted playsInline />
          <div className="preview-label">{stream ? <span className="live-pill">LIVE · {viewers} watching</span> : source === 'camera' ? 'Camera preview' : 'Screen share: press Start, then pick a window'}</div>
        </div>
        <div className="live-controls">
          <label className="field">Stream title<input className="input" maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} disabled={Boolean(stream)} placeholder="What are you creating today?" /></label>
          <label className="field">What to stream<select className="input" value={source} onChange={(event) => chooseSource(event.target.value as 'camera' | 'screen')} disabled={Boolean(stream) || busy}>
            <option value="camera">Camera</option>
            {canShareScreen && <option value="screen">Screen / game</option>}
          </select></label>
          {source === 'camera' && <label className="field">Camera<select className="input" value={camera} onChange={(event) => void showCamera(event.target.value)} disabled={Boolean(stream)}>{options('videoinput', 'Camera')}</select></label>}
          {!stream && <label className="age-confirm"><input type="checkbox" checked={useMic} onChange={(event) => setUseMic(event.target.checked)} /> Use my microphone</label>}
          {useMic && <label className="field">Microphone<select className="input" value={microphone} onChange={(event) => setMicrophone(event.target.value)} disabled={Boolean(stream)}><option value="">Default microphone</option>{options('audioinput', 'Microphone')}</select></label>}
          {source === 'screen' && !stream && <p className="card-copy">For game sound, pick a tab or the entire screen and turn on “Share audio”. Use headphones.</p>}
          {!stream && <button className="button button-quiet button-full" type="button" onClick={() => void checkDevices()}>Check devices</button>}
          {stream && <button className="button button-quiet button-full" type="button" onClick={() => void toggleMic()}>{micOn ? 'Mute mic' : 'Turn mic on'}</button>}
          {!stream && <label className="age-confirm"><input type="checkbox" checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)} /> I confirm I am 18 or older.</label>}
          {stream && <p className="message">You are live. Share: <Link className="text-link" href={`/live/${stream.id}`} target="_blank">Open viewer page</Link></p>}
          {error && <p className="message message-error" role="alert">{error}</p>}
          {stream
            ? <button className="button button-danger button-full" type="button" disabled={busy} onClick={() => void endLive(stream.id)}>{busy ? 'Ending…' : 'Stop stream'}</button>
            : <button className="button button-full" type="button" disabled={busy || !title.trim() || !ageConfirmed} onClick={() => void start()}>{busy ? 'Starting…' : 'Start stream'}</button>}
        </div>
      </div>
      {stream && <LiveChat streamId={stream.id} hostId={stream.hostId} />}
    </section>
  );
}
