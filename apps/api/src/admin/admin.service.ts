import { BadRequestException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { SupabaseService } from '../auth/supabase.service.js';
import { canBanUsers, type StaffRole } from '../auth/admin-role.guard.js';
import { ChatService } from '../streams/chat.service.js';
import { StreamsService } from '../streams/streams.service.js';

@Injectable()
export class AdminService {
  constructor(private readonly supabase: SupabaseService, private readonly chat: ChatService, private readonly streams: StreamsService) {}

  async reports() {
    const { data, error } = await this.supabase.client.from('reports').select('id,reporter_id,target_type,target_id,reason,status,created_at').eq('status', 'open').order('created_at', { ascending: false }).limit(100);
    if (error) throw new UnauthorizedException('Could not load reports.');
    return data ?? [];
  }
  private async log(actorId: string, action: string, targetId: string) {
    const { error } = await this.supabase.client.from('admin_actions').insert({ admin_id: actorId, action, target_id: targetId });
    if (error) throw new UnauthorizedException('The moderation action could not be logged.');
  }
  async hideMessage(actorId: string, messageId: number) {
    const { data, error } = await this.supabase.client.from('chat_messages').select('id,stream_id').eq('id', messageId).maybeSingle();
    if (error || !data) throw new NotFoundException('Message not found.');
    const result = await this.chat.hideMessage(data.stream_id, messageId);
    await this.log(actorId, 'hide_message', String(messageId));
    return result;
  }
  async endStream(actorId: string, streamId: string) {
    const result = await this.streams.endByStaff(streamId);
    await this.log(actorId, 'end_stream', streamId);
    return result;
  }
  async resolveReport(actorId: string, reportId: string) {
    const { data, error } = await this.supabase.client.from('reports').update({ status: 'resolved' }).eq('id', reportId).eq('status', 'open').select('id').maybeSingle();
    if (error) throw new UnauthorizedException('Could not resolve report.');
    if (!data) throw new NotFoundException('Open report not found.');
    await this.log(actorId, 'resolve_report', reportId);
    return { resolved: true };
  }
  async ban(actorId: string, role: StaffRole, userId: string, reasonInput: unknown) {
    if (!canBanUsers(role)) throw new ForbiddenException('Only admins can ban users.');
    if (typeof reasonInput !== 'string' || reasonInput.trim().length < 5 || reasonInput.trim().length > 500) throw new BadRequestException('Ban reason must be 5 to 500 characters.');
    if (userId === actorId) throw new ForbiddenException('You cannot ban your own account.');
    const { data: profile } = await this.supabase.client.from('profiles').select('id').eq('id', userId).maybeSingle();
    if (!profile) throw new NotFoundException('User not found.');
    const { data: existing, error: existingError } = await this.supabase.client.from('bans').select('id').eq('user_id', userId).or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).limit(1);
    if (existingError) throw new UnauthorizedException('Could not verify the current ban state.');
    if (!existing?.length) {
      const { error } = await this.supabase.client.from('bans').insert({ user_id: userId, reason: reasonInput.trim() });
      if (error) throw new UnauthorizedException('Could not ban user.');
    }
    await this.log(actorId, 'ban_user', userId);
    try {
      await this.streams.endStreamsForUser(userId);
      await this.streams.removeUserFromLiveRooms(userId);
    } catch {
      throw new ServiceUnavailableException('The user is banned, but LiveKit room cleanup needs to be retried.');
    }
    return { banned: true };
  }
  async unban(actorId: string, role: StaffRole, userId: string) {
    if (!canBanUsers(role)) throw new ForbiddenException('Only admins can unban users.');
    const { data: profile } = await this.supabase.client.from('profiles').select('id').eq('id', userId).maybeSingle();
    if (!profile) throw new NotFoundException('User not found.');
    const { error } = await this.supabase.client.from('bans').delete().eq('user_id', userId);
    if (error) throw new UnauthorizedException('Could not unban user.');
    await this.log(actorId, 'unban_user', userId);
    return { banned: false };
  }
}
