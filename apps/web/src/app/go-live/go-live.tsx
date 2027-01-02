'use client';

import { Room, RoomEvent, Track, VideoPresets } from 'livekit-client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/lib/live-api';
import { LiveChat } from '@/app/live/[streamId]/chat';

type Credentials = { url: string; token: string; stream: { id: string; title: string; hostId: string } };

function deviceProblem(cause: unknown) {
  const name = cause instanceof DOMException ? cause.name : '';
  if (name === 'NotAllowedError') return 'Camera/microphone permission is blocked. Click the icon left of the address bar, allow both, then press “Check camera and mic”.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera or microphone was found. Connect one, then press “Check camera and mic”.';
  if (name === 'NotReadableError') return 'The camera or microphone is busy. Close other apps or tabs using it, then try again.';
  return 'Camera and microphone preview is unavailable.';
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const stopPreview = useCallback(() => {
    previewStream.current?.getTracks().forEach((track) => track.stop());
    previewStream.current = null;
  }, []);

  const refreshDevices = useCallback(async (cameraId = '', microphoneId = '') => {
    try {
      stopPreview();
      const media = await navigator.mediaDevices.getUserMedia({
        video: cameraId ? { deviceId: { exact: cameraId } } : true,
        audio: microphoneId ? { deviceId: { exact: microphoneId } } : true,
      });
      if (!mountedRef.current) { media.getTracks().forEach((track) => track.stop()); return; }
      previewStream.current = media;
      if (preview.current) preview.current.srcObject = media;
      const found = await navigator.mediaDevices.enumerateDevices();
      setDevices(found);
      setCamera(media.getVideoTracks()[0]?.getSettings().deviceId ?? '');
      setMicrophone(media.getAudioTracks()[0]?.getSettings().deviceId ?? '');
      setError('');
    } catch (cause) {
      setError(deviceProblem(cause));
    }
  }, [stopPreview]);

  const leaveRoom = useCallback(() => {
    window.clearInterval(heartbeatRef.current);
    streamIdRef.current = null;
    void roomRef.current?.disconnect();
    roomRef.current = null;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const timer = window.setTimeout(() => void refreshDevices(), 0);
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
  }, [refreshDevices, leaveRoom, stopPreview]);

  async function start() {
    setBusy(true);
    setError('');
    let result: Credentials | undefined;
    try {
      stopPreview();
      result = await apiRequest<Credentials>('/streams', { title: title.trim(), ageConfirmed });
      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: { deviceId: camera || undefined, resolution: VideoPresets.h720.resolution },
        audioCaptureDefaults: { deviceId: microphone || undefined },
        publishDefaults: { videoEncoding: VideoPresets.h720.encoding, videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360] },
      });
      roomRef.current = room;
      const countViewers = () => setViewers([...room.remoteParticipants.values()].filter((person) => !person.identity.endsWith('#viewer')).length);
      room.on(RoomEvent.ParticipantConnected, countViewers);
      room.on(RoomEvent.ParticipantDisconnected, countViewers);
      await room.connect(result.url, result.token);
      await room.localParticipant.enableCameraAndMicrophone();
      const localVideo = room.localParticipant.getTrackPublication(Track.Source.Camera)?.track;
      if (localVideo && preview.current) localVideo.attach(preview.current);
      countViewers();
      const id = result.stream.id;
      streamIdRef.current = id;
      setStream(result.stream);
      heartbeatRef.current = window.setInterval(() => { void apiRequest(`/streams/${id}/heartbeat`).catch(() => undefined); }, 30_000);
      room.once(RoomEvent.Disconnected, () => {
        if (streamIdRef.current !== id) return;
        leaveRoom();
        setStream(null);
        setError('Your stream was disconnected or ended.');
        void apiRequest(`/streams/${id}/end`).catch(() => undefined);
        void refreshDevices();
      });
    } catch (cause) {
      if (result) await apiRequest(`/streams/${result.stream.id}/end`).catch(() => undefined);
      leaveRoom();
      await refreshDevices();
      setError(cause instanceof TypeError ? 'The API is not reachable. Start it with “pnpm dev:api”.' : cause instanceof Error ? cause.message : 'Unable to start the stream.');
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    if (!stream) return;
    setBusy(true);
    setError('');
    try {
      await apiRequest(`/streams/${stream.id}/end`);
      leaveRoom();
      setStream(null);
      await refreshDevices();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to end the stream.');
    } finally {
      setBusy(false);
    }
  }

  const options = (kind: MediaDeviceKind, fallback: string) => devices
    .filter((device) => device.kind === kind)
    .map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `${fallback} ${index + 1}`}</option>);

  return (
    <section className="live-setup">
      <Link className="creator-back" href="/home">← Home</Link>
      <span className="eyebrow">Creator studio</span>
      <h1 className="page-heading">Go live</h1>
      <p className="lead">Preview your camera and microphone before your stream goes public.</p>
      <div className="live-studio-grid">
        <div className="live-preview-wrap">
          <video ref={preview} className="live-preview" autoPlay muted playsInline />
          <div className="preview-label">{stream ? <span className="live-pill">LIVE · {viewers} watching</span> : 'Camera preview'}</div>
        </div>
        <div className="live-controls">
          <label className="field">Stream title<input className="input" maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} disabled={Boolean(stream)} placeholder="What are you creating today?" /></label>
          <label className="field">Camera<select className="input" value={camera} onChange={(event) => void refreshDevices(event.target.value, microphone)} disabled={Boolean(stream)}>{options('videoinput', 'Camera')}</select></label>
          <label className="field">Microphone<select className="input" value={microphone} onChange={(event) => void refreshDevices(camera, event.target.value)} disabled={Boolean(stream)}>{options('audioinput', 'Microphone')}</select></label>
          {!stream && <button className="button button-quiet button-full" type="button" onClick={() => void refreshDevices()}>Check camera and mic</button>}
          {!stream && <label className="age-confirm"><input type="checkbox" checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)} /> I confirm I am 18 or older.</label>}
          {stream && <p className="message">You are live. Share: <Link className="text-link" href={`/live/${stream.id}`} target="_blank">Open viewer page</Link></p>}
          {error && <p className="message message-error" role="alert">{error}</p>}
          {stream
            ? <button className="button button-danger button-full" type="button" disabled={busy} onClick={() => void stop()}>{busy ? 'Ending…' : 'Stop stream'}</button>
            : <button className="button button-full" type="button" disabled={busy || !title.trim() || !ageConfirmed} onClick={() => void start()}>{busy ? 'Starting…' : 'Start stream'}</button>}
        </div>
      </div>
      {stream && <LiveChat streamId={stream.id} hostId={stream.hostId} />}
    </section>
  );
}
