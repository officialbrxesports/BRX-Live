import { TrackSource, type VideoGrant } from 'livekit-server-sdk';

export function createStreamGrant(roomName: string, isHost: boolean): VideoGrant {
  return {
    room: roomName,
    roomJoin: true,
    canSubscribe: true,
    canPublish: isHost,
    canPublishData: isHost,
    canPublishSources: isHost ? [TrackSource.CAMERA, TrackSource.MICROPHONE, TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO] : [],
  };
}
