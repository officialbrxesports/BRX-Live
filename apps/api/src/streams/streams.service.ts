import { ForbiddenException, HttpException, Injectable, NotFoundException, OnModuleDestroy, OnModuleInit, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { randomUUID } from 'node:crypto';
import { SupabaseService } from '../auth/supabase.service.js';
import { createStreamGrant } from './token-permissions.js';

type StreamRow = { id: string; host_id: string; title: string; status: 'live' | 'ended'; room_name: string; started_at: string; last_heartbeat_at: string };

@Injectable()
export class StreamsService implements OnModuleInit, OnModuleDestroy {
  private readonly roomService: RoomServiceClient;
  private readonly timeoutSeconds: number;
  private sweeper?: NodeJS.Timeout;
  constructor(private readonly supabase: SupabaseService, private readonly config: ConfigService) {
    const url = config.getOrThrow<string>('LIVEKIT_URL').replace(/^wss:/, 'https:').replace(/^ws:/, 'http:');
    this.roomService = new RoomServiceClient(url, config.getOrThrow<string>('LIVEKIT_API_KEY'), config.getOrThrow<string>('LIVEKIT_API_SECRET'));
    this.timeoutSeconds = config.getOrThrow<number>('STREAM_HEARTBEAT_TIMEOUT_SECONDS');
  }
  onModuleInit() { void this.sweepStaleStreams(); this.sweeper = setInterval(() => void this.sweepStaleStreams(), 30_000); this.sweeper.unref(); }
  onModuleDestroy() { if (this.sweeper) clearInterval(this.sweeper); }

  private async assertNotBanned(userId: string) {
    const { data, error } = await this.supabase.client.from('bans').select('id').eq('user_id', userId).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).limit(1);
    if (error) throw new UnauthorizedException('Could not verify account access.');
    if (data?.length) throw new ForbiddenException('This account cannot access live streams.');
  }
  private async getStream(id: string): Promise<StreamRow> {
    const { data, error } = await this.supabase.client.from('streams').select('id,host_id,title,status,room_name,started_at,last_heartbeat_at').eq('id', id).maybeSingle();
    if (error || !data) throw new NotFoundException('Stream not found.');
    return data as StreamRow;
  }
  private async token(stream: StreamRow, userId: string, isHost: boolean) {
    const access = new AccessToken(this.config.getOrThrow<string>('LIVEKIT_API_KEY'), this.config.getOrThrow<string>('LIVEKIT_API_SECRET'), { identity: userId, ttl: '10m' });
    access.addGrant(createStreamGrant(stream.room_name, isHost));
    return { url: this.config.getOrThrow<string>('LIVEKIT_URL'), token: await access.toJwt(), stream: { id: stream.id, title: stream.title, hostId: stream.host_id } };
  }
  async start(userId: string, title: string) {
    await this.assertNotBanned(userId);
    const { data: existing, error } = await this.supabase.client.from('streams').select('id').eq('host_id', userId).eq('status', 'live').limit(1);
    if (error) throw new UnauthorizedException('Could not verify stream availability.');
    if (existing?.length) throw new HttpException('You already have a live stream.', 429);
    const id = randomUUID(); const roomName = `brx-${id}`; const now = new Date().toISOString();
    const { data, error: insertError } = await this.supabase.client.from('streams').insert({ id, host_id: userId, title, room_name: roomName, status: 'live', started_at: now, last_heartbeat_at: now }).select('id,host_id,title,status,room_name,started_at,last_heartbeat_at').single();
    if (insertError || !data) throw new UnauthorizedException('Could not start the stream.');
    try { return await this.token(data as StreamRow, userId, true); } catch (error) { await this.markEnded(roomName); throw error; }
  }
  async end(userId: string, id: string) {
    const stream = await this.getStream(id);
    if (stream.host_id !== userId) throw new ForbiddenException('Only the stream host can end this stream.');
    if (stream.status === 'live') { await this.markEnded(stream.room_name); await this.closeRoom(stream.room_name); }
    return { status: 'ended' };
  }
  async heartbeat(userId: string, id: string) {
    const stream = await this.getStream(id);
    if (stream.host_id !== userId) throw new ForbiddenException('Only the stream host can send a heartbeat.');
    if (stream.status !== 'live') throw new NotFoundException('Stream has ended.');
    const { error } = await this.supabase.client.from('streams').update({ last_heartbeat_at: new Date().toISOString() }).eq('id', id).eq('host_id', userId).eq('status', 'live');
    if (error) throw new UnauthorizedException('Could not update stream heartbeat.');
    return { ok: true };
  }
  async viewerToken(userId: string, id: string) {
    await this.assertNotBanned(userId);
    const stream = await this.getStream(id);
    if (stream.status !== 'live') throw new NotFoundException('Stream has ended.');
    if (stream.host_id !== userId) {
      const { data, error } = await this.supabase.client.from('blocks').select('blocker_id,blocked_id').or(`and(blocker_id.eq.${userId},blocked_id.eq.${stream.host_id}),and(blocker_id.eq.${stream.host_id},blocked_id.eq.${userId})`).limit(1);
      if (error) throw new UnauthorizedException('Could not verify stream access.');
      if (data?.length) throw new ForbiddenException('This stream is unavailable.');
    }
    return this.token(stream, userId, stream.host_id === userId);
  }
  async endFromWebhook(roomName: string) { await this.markEnded(roomName); }
  async endByStaff(streamId: string) {
    const stream = await this.getStream(streamId);
    if (stream.status === 'live') {
      await this.markEnded(stream.room_name);
      await this.closeRoom(stream.room_name);
    }
    return { status: 'ended' };
  }
  async endStreamsForUser(userId: string) {
    const { data, error } = await this.supabase.client.from('streams').select('id,room_name').eq('host_id', userId).eq('status', 'live');
    if (error) throw new UnauthorizedException('Could not find the user live stream.');
    for (const stream of data ?? []) {
      await this.markEnded(stream.room_name);
      await this.closeRoom(stream.room_name);
    }
  }
  async removeUserFromLiveRooms(userId: string) {
    const { data, error } = await this.supabase.client.from('streams').select('room_name').eq('status', 'live');
    if (error) throw new UnauthorizedException('Could not check live rooms for the banned user.');
    for (const stream of data ?? []) {
      try { await this.roomService.removeParticipant(stream.room_name, userId); }
      catch (cause) {
        const message = cause instanceof Error ? cause.message.toLowerCase() : '';
        if (!message.includes('not found') && !message.includes('no participant')) throw new ServiceUnavailableException('The user is banned, but LiveKit room cleanup is incomplete.');
      }
    }
  }
  private async markEnded(roomName: string) {
    const { error } = await this.supabase.client.from('streams').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('room_name', roomName).eq('status', 'live');
    if (error) throw new Error('Could not persist stream end state.');
  }
  private async closeRoom(roomName: string) {
    try { await this.roomService.deleteRoom(roomName); }
    catch (cause) {
      const message = cause instanceof Error ? cause.message.toLowerCase() : '';
      if (!message.includes('not found')) throw new ServiceUnavailableException('The stream ended in the database, but its LiveKit room could not be closed.');
    }
  }
  private async sweepStaleStreams() {
    const cutoff = new Date(Date.now() - this.timeoutSeconds * 1000).toISOString();
    const { data } = await this.supabase.client.from('streams').select('room_name').eq('status', 'live').lt('last_heartbeat_at', cutoff);
    for (const stream of data ?? []) {
      try { await this.markEnded(stream.room_name); } catch { continue; }
      try { await this.roomService.deleteRoom(stream.room_name); } catch { /* Preserve the ended state even if LiveKit is unreachable. */ }
    }
  }
}
