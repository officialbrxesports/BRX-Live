import { describe, expect, it } from 'vitest';
import { BadRequestException, ForbiddenException, HttpException } from '@nestjs/common';
import { assertNotBlocked, enforceSlowMode, normalizeChatBody, normalizeReaction } from './chat-policy.js';

describe('chat policy', () => {
  it('trims and bounds message text', () => {
    expect(normalizeChatBody(' hello ')).toBe('hello');
    expect(() => normalizeChatBody(' '.repeat(2))).toThrow(BadRequestException);
    expect(() => normalizeChatBody('x'.repeat(501))).toThrow(BadRequestException);
  });
  it('only accepts configured reactions', () => {
    expect(normalizeReaction('🔥')).toBe('🔥');
    expect(() => normalizeReaction('💀')).toThrow(BadRequestException);
  });
  it('enforces slow mode and block denials', () => {
    expect(() => enforceSlowMode(new Date(1_000).toISOString(), 3, 2_000)).toThrow(HttpException);
    expect(() => assertNotBlocked(true)).toThrow(ForbiddenException);
    expect(() => enforceSlowMode(null, 3)).not.toThrow();
  });
});
