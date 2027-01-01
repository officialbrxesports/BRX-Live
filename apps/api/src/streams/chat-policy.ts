import { BadRequestException, ForbiddenException, HttpException } from '@nestjs/common';

export const CHAT_MAX_LENGTH = 500;
export const REACTION_EMOJIS = ['❤️', '😂', '🔥', '👏'] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export function normalizeChatBody(body: unknown) {
  if (typeof body !== 'string') throw new BadRequestException('Message text is required.');
  const value = body.trim();
  if (!value || value.length > CHAT_MAX_LENGTH) throw new BadRequestException(`Messages must be 1 to ${CHAT_MAX_LENGTH} characters.`);
  for (let index = 0; index < value.length; index += 1) {
    const point = value.charCodeAt(index);
    if ((point < 0x20 && point !== 0x09 && point !== 0x0a && point !== 0x0d) || point === 0x7f) throw new BadRequestException('Message contains unsupported control characters.');
  }
  return value;
}

export function normalizeReaction(value: unknown): ReactionEmoji {
  if (typeof value !== 'string' || !REACTION_EMOJIS.includes(value as ReactionEmoji)) throw new BadRequestException('Choose an available reaction.');
  return value as ReactionEmoji;
}

export function enforceSlowMode(lastMessageAt: string | null, slowModeSeconds: number, now = Date.now()) {
  if (!lastMessageAt || slowModeSeconds <= 0) return;
  const remaining = new Date(lastMessageAt).getTime() + slowModeSeconds * 1000 - now;
  if (remaining > 0) throw new HttpException(`Slow mode: try again in ${Math.ceil(remaining / 1000)} seconds.`, 429);
}

export function assertNotBlocked(blocked: boolean) {
  if (blocked) throw new ForbiddenException('This stream is unavailable.');
}
