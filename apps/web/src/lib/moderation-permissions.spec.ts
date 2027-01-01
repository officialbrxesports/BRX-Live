import { describe, expect, it } from 'vitest';
import { canModerateStreamChat, canShowBanControls } from './moderation-permissions';

describe('moderation UI permissions', () => {
  it('shows host chat moderation only to the stream host', () => {
    expect(canModerateStreamChat('host-id', 'host-id')).toBe(true);
    expect(canModerateStreamChat('viewer-id', 'host-id')).toBe(false);
    expect(canModerateStreamChat('', 'host-id')).toBe(false);
  });

  it('shows ban controls only when the server granted ban capability', () => {
    expect(canShowBanControls(true)).toBe(true);
    expect(canShowBanControls(false)).toBe(false);
  });
});
