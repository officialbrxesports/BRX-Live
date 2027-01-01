import { ForbiddenException, HttpException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { SupabaseService } from '../auth/supabase.service.js';
import { assertNotBlocked, enforceSlowMode, normalizeChatBody, normalizeReaction, type ReactionEmoji } from './chat-policy.js';

type LiveStream = { id: string; host_id: string; status: 'live' | 'ended'; slow_mode_seconds: number };

@Injectable()
export class ChatService {
  private readonly reactionTimes = new Map<string, number>();
  constructor(private readonly supabase: SupabaseService) {}

  private async liveStream(streamId: string): Promise<LiveStream> {
    const { data, error } = await this.supabase.client.from('streams').select('id,host_id,status,slow_mode_seconds').eq('id', streamId).maybeSingle();
    if (error || !data) throw new NotFoundException('Stream not found.');
    if (data.status !== 'live') throw new NotFoundException('Stream has ended.');
    return data as LiveStream;
  }
  private async assertAllowed(userId: string, stream: LiveStream, checkMute = true) {
    const { data: bans, error: banError } = await this.supabase.client.from('bans').select('id').eq('user_id', userId).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).limit(1);
    if (banError) throw new UnauthorizedException('Could not verify account access.');
    if (bans?.length) throw new ForbiddenException('This account cannot chat or react.');
    if (stream.host_id !== userId) {
      const { data: blocks, error } = await this.supabase.client.from('blocks').select('blocker_id').or(`and(blocker_id.eq.${userId},blocked_id.eq.${stream.host_id}),and(blocker_id.eq.${stream.host_id},blocked_id.eq.${userId})`).limit(1);
      if (error) throw new UnauthorizedException('Could not verify stream access.');
      assertNotBlocked(Boolean(blocks?.length));
      if (checkMute) {
        const { data: mute, error: muteError } = await this.supabase.client.from('stream_mutes').select('stream_id').eq('stream_id', stream.id).eq('user_id', userId).maybeSingle();
        if (muteError) throw new UnauthorizedException('Could not verify chat access.');
        if (mute) throw new ForbiddenException('You are muted in this stream.');
      }
    }
  }

  async recent(streamId: string, userId: string) {
    const stream = await this.liveStream(streamId);
    await this.assertAllowed(userId, stream, false);
    const { data, error } = await this.supabase.client.from('chat_messages').select('id,stream_id,user_id,body,created_at').eq('stream_id', streamId).eq('hidden', false).order('created_at', { ascending: false }).limit(100);
    if (error) throw new UnauthorizedException('Could not load chat messages.');
    return (data ?? []).reverse();
  }
  async send(streamId: string, userId: string, input: unknown) {
    const body = normalizeChatBody(input);
    const stream = await this.liveStream(streamId);
    await this.assertAllowed(userId, stream);
    const { data: last, error: lastError } = await this.supabase.client.from('chat_messages').select('body,created_at').eq('stream_id', streamId).eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (lastError) throw new UnauthorizedException('Could not verify chat slow mode.');
    enforceSlowMode(last?.created_at ?? null, stream.slow_mode_seconds);
    if (last?.body.trim().toLocaleLowerCase() === body.toLocaleLowerCase() && Date.now() - new Date(last.created_at).getTime() < 15_000) throw new HttpException('Please avoid repeating the same message.', 429);
    const { data, error } = await this.supabase.client.from('chat_messages').insert({ stream_id: streamId, user_id: userId, body }).select('id,stream_id,user_id,body,created_at').single();
    if (error || !data) throw new UnauthorizedException('Could not send chat message.');
    return data;
  }
  async react(streamId: string, userId: string, input: unknown) {
    const emoji: ReactionEmoji = normalizeReaction(input);
    const stream = await this.liveStream(streamId);
    await this.assertAllowed(userId, stream);
    const key = `${streamId}:${userId}`; const now = Date.now(); const prior = this.reactionTimes.get(key) ?? 0;
    if (now - prior < 900) throw new HttpException('Please slow down on reactions.', 429);
    this.reactionTimes.set(key, now);
    if (this.reactionTimes.size > 5_000) for (const [entry, timestamp] of this.reactionTimes) if (now - timestamp > 60_000) this.reactionTimes.delete(entry);
    const { data, error } = await this.supabase.client.from('stream_reactions').insert({ stream_id: streamId, user_id: userId, emoji }).select('id,stream_id,user_id,emoji,created_at').single();
    if (error || !data) throw new UnauthorizedException('Could not send reaction.');
    return data;
  }
  async hideByHost(actorId: string, streamId: string, messageId: number) {
    const stream = await this.liveStream(streamId);
    if (stream.host_id !== actorId) throw new ForbiddenException('Only the host can moderate this chat.');
    return this.hideMessage(streamId, messageId);
  }
  async hideMessage(streamId: string, messageId: number) {
    const { data, error } = await this.supabase.client.from('chat_messages').update({ hidden: true, updated_at: new Date().toISOString() }).eq('id', messageId).eq('stream_id', streamId).eq('hidden', false).select('id,stream_id').maybeSingle();
    if (error) throw new UnauthorizedException('Could not hide message.');
    if (!data) throw new NotFoundException('Message not found.');
    const channel = this.supabase.client.channel(`stream:${streamId}`);
    try { await channel.send({ type: 'broadcast', event: 'message_hidden', payload: { messageId } }); }
    finally { await this.supabase.client.removeChannel(channel); }
    return { hidden: true, messageId };
  }
  async muteByHost(actorId: string, streamId: string, viewerId: string, muted: boolean) {
    const stream = await this.liveStream(streamId);
    if (stream.host_id !== actorId) throw new ForbiddenException('Only the host can mute viewers in this stream.');
    if (viewerId === actorId) throw new ForbiddenException('The host cannot mute themself.');
    const query = this.supabase.client.from('stream_mutes');
    const { error } = muted
      ? await query.upsert({ stream_id: streamId, user_id: viewerId, muted_by: actorId }, { onConflict: 'stream_id,user_id' })
      : await query.delete().eq('stream_id', streamId).eq('user_id', viewerId);
    if (error) throw new UnauthorizedException('Could not update viewer mute.');
    return { muted };
  }
  async report(reporterId: string, type: 'user' | 'stream' | 'message', targetId: string, reason: string) {
    const trimmed = reason.trim();
    if (trimmed.length < 5 || trimmed.length > 500) throw new HttpException('Report reason must be 5 to 500 characters.', 400);
    const { data: activeBan, error: banError } = await this.supabase.client.from('bans').select('id').eq('user_id', reporterId).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).limit(1);
    if (banError) throw new UnauthorizedException('Could not verify account access.');
    if (activeBan?.length) throw new ForbiddenException('This account cannot submit reports.');
    if (type === 'user' && targetId === reporterId) throw new ForbiddenException('You cannot report your own account.');
    if (type === 'user') {
      const { data } = await this.supabase.client.from('profiles').select('id').eq('id', targetId).maybeSingle();
      if (!data) throw new NotFoundException('User not found.');
    } else if (type === 'stream') {
      const { data } = await this.supabase.client.from('streams').select('id').eq('id', targetId).maybeSingle();
      if (!data) throw new NotFoundException('Stream not found.');
    } else {
      const { data } = await this.supabase.client.from('chat_messages').select('id').eq('id', targetId).maybeSingle();
      if (!data) throw new NotFoundException('Message not found.');
    }
    const { data: duplicate, error: duplicateError } = await this.supabase.client.from('reports').select('id').eq('reporter_id', reporterId).eq('target_type', type).eq('target_id', targetId).eq('status', 'open').limit(1);
    if (duplicateError) throw new UnauthorizedException('Could not verify the existing report.');
    if (duplicate?.length) throw new HttpException('You already have an open report for this item.', 409);
    const { data, error } = await this.supabase.client.from('reports').insert({ reporter_id: reporterId, target_type: type, target_id: targetId, reason: trimmed }).select('id,status,created_at').single();
    if (error || !data) throw new UnauthorizedException('Could not submit report.');
    return data;
  }
}
