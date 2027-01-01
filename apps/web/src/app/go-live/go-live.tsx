'use client';

import { Room, RoomEvent, Track, VideoPresets } from 'livekit-client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/lib/live-api';

type Credentials = { url: string; token: string; stream: { id: string; title: string } };
export function GoLive() {
  const preview = useRef<HTMLVideoElement>(null);
  const previewStream = useRef<MediaStream | null>(null);
  const roomRef = useRef<Room | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [camera, setCamera] = useState(''); const [microphone, setMicrophone] = useState('');
  const [title, setTitle] = useState(''); const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [stream, setStream] = useState<Credentials['stream'] | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('');

  const refreshDevices = useCallback(async (selectedCamera = '', selectedMicrophone = '') => {
    try {
      const permissionStream = await navigator.mediaDevices.getUserMedia({ video: selectedCamera ? { deviceId: { exact: selectedCamera } } : true, audio: selectedMicrophone ? { deviceId: { exact: selectedMicrophone } } : true });
      previewStream.current?.getTracks().forEach((track) => track.stop());
      previewStream.current = permissionStream;
      if (preview.current) preview.current.srcObject = permissionStream;
      const found = await navigator.mediaDevices.enumerateDevices(); setDevices(found);
      setCamera((old) => old || found.find((device) => device.kind === 'videoinput')?.deviceId || '');
      setMicrophone((old) => old || found.find((device) => device.kind === 'audioinput')?.deviceId || '');
    }
    catch { setError('Camera and microphone preview is unavailable. Check browser permissions and device selection.'); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => void refreshDevices(), 0); return () => { window.clearTimeout(timer); roomRef.current?.disconnect(); previewStream.current?.getTracks().forEach((track) => track.stop()); }; }, [refreshDevices]);

  async function start() {
    setBusy(true); setError(''); let result: Credentials | undefined;
    try {
      previewStream.current?.getTracks().forEach((track) => track.stop()); previewStream.current = null;
      result = await apiRequest<Credentials>('/streams', { title: title.trim(), ageConfirmed });
      const room = new Room({ adaptiveStream: true, dynacast: true, videoCaptureDefaults: { deviceId: camera || undefined, resolution: VideoPresets.h720.resolution }, audioCaptureDefaults: { deviceId: microphone || undefined }, publishDefaults: { videoEncoding: VideoPresets.h720.encoding, videoSimulcastLayers: [VideoPresets.h180, VideoPresets.h360] } });
      roomRef.current = room;
      room.on(RoomEvent.TrackSubscribed, (track) => { if (track.kind === Track.Kind.Video && preview.current) track.attach(preview.current); });
      await room.connect(result.url, result.token);
      await room.localParticipant.enableCameraAndMicrophone();
      const localVideo = room.localParticipant.getTrackPublication(Track.Source.Camera)?.track;
      if (localVideo && preview.current) localVideo.attach(preview.current);
      setStream(result.stream);
      const id = result.stream.id;
      const timer = window.setInterval(() => { void apiRequest(`/streams/${id}/heartbeat`).catch(() => undefined); }, 30_000);
      room.once(RoomEvent.Disconnected, () => window.clearInterval(timer));
    } catch (cause) {
      if (result) { try { await apiRequest(`/streams/${result.stream.id}/end`); } catch { /* Stale heartbeat sweep is a fallback. */ } }
      roomRef.current?.disconnect(); roomRef.current = null;
      setError(cause instanceof Error ? cause.message : 'Unable to start the stream.');
      void refreshDevices();
    } finally { setBusy(false); }
  }
  async function stop() {
    if (!stream) return; setBusy(true); setError('');
    try { await apiRequest(`/streams/${stream.id}/end`); roomRef.current?.disconnect(); roomRef.current = null; setStream(null); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to end the stream.'); }
    finally { setBusy(false); }
  }

  return <section className="live-setup"><Link className="creator-back" href="/home">← Home</Link><span className="eyebrow">Creator studio</span><h1 className="page-heading">Go live</h1><p className="lead">Preview your camera and microphone before your stream goes public.</p>
    <div className="live-studio-grid"><div className="live-preview-wrap"><video ref={preview} className="live-preview" autoPlay muted playsInline /><div className="preview-label">{stream ? <span className="live-pill">LIVE</span> : 'Camera preview'}</div></div>
      <div className="live-controls">
        <label className="field">Stream title<input className="input" maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} disabled={Boolean(stream)} placeholder="What are you creating today?" /></label>
        <label className="field">Camera<select className="input" value={camera} onChange={(event) => { const value = event.target.value; setCamera(value); void refreshDevices(value, microphone); }} disabled={Boolean(stream)}>{devices.filter((device) => device.kind === 'videoinput').map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Camera ${index + 1}`}</option>)}</select></label>
        <label className="field">Microphone<select className="input" value={microphone} onChange={(event) => { const value = event.target.value; setMicrophone(value); void refreshDevices(camera, value); }} disabled={Boolean(stream)}>{devices.filter((device) => device.kind === 'audioinput').map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Microphone ${index + 1}`}</option>)}</select></label>
        {!stream && <label className="age-confirm"><input type="checkbox" checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)} /> I confirm I am 18 or older.</label>}
        {stream && <p className="message">You are live. <Link className="text-link" href={`/live/${stream.id}`}>Open viewer page</Link></p>}
        {error && <p className="message message-error" role="alert">{error}</p>}
        {stream ? <button className="button button-danger button-full" type="button" disabled={busy} onClick={() => void stop()}>{busy ? 'Ending…' : 'Stop stream'}</button> : <button className="button button-full" type="button" disabled={busy || !title.trim() || !ageConfirmed} onClick={() => void start()}>{busy ? 'Starting…' : 'Start stream'}</button>}
      </div></div>
  </section>;
}
