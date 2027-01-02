import { describe, expect, it } from 'vitest';
import { TrackSource } from 'livekit-server-sdk';
import { createStreamGrant } from './token-permissions.js';

describe('LiveKit stream grants', () => {
  it('allows the host to publish camera and microphone tracks', () => {
    expect(createStreamGrant('stream-room', true)).toEqual({
      room: 'stream-room',
      roomJoin: true,
      canSubscribe: true,
      canPublish: true,
      canPublishData: true,
      canPublishSources: [TrackSource.CAMERA, TrackSource.MICROPHONE, TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO],
    });
  });

  it('explicitly denies viewers media and data publishing', () => {
    expect(createStreamGrant('stream-room', false)).toEqual({
      room: 'stream-room',
      roomJoin: true,
      canSubscribe: true,
      canPublish: false,
      canPublishData: false,
      canPublishSources: [],
    });
  });
});
