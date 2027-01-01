import { BadRequestException, Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { SupabaseAuthGuard, type AuthenticatedRequest } from '../auth/supabase-auth.guard.js';
import { ChatService } from './chat.service.js';

@Controller('streams/:streamId')
@UseGuards(SupabaseAuthGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}
  @Get('chat') recent(@Param('streamId') id: string, @Req() req: Request) { return this.chat.recent(id, (req as AuthenticatedRequest).authUser.id); }
  @Post('chat')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  send(@Param('streamId') id: string, @Body() body: Record<string, unknown>, @Req() req: Request) { return this.chat.send(id, (req as AuthenticatedRequest).authUser.id, body.message); }
  @Post('reactions')
  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  react(@Param('streamId') id: string, @Body() body: Record<string, unknown>, @Req() req: Request) { return this.chat.react(id, (req as AuthenticatedRequest).authUser.id, body.emoji); }
  @Post('chat/:messageId/hide') hide(@Param('streamId') streamId: string, @Param('messageId', ParseIntPipe) messageId: number, @Req() req: Request) { return this.chat.hideByHost((req as AuthenticatedRequest).authUser.id, streamId, messageId); }
  @Post('mutes/:viewerId') mute(@Param('streamId') streamId: string, @Param('viewerId') viewerId: string, @Req() req: Request) { return this.chat.muteByHost((req as AuthenticatedRequest).authUser.id, streamId, viewerId, true); }
  @Delete('mutes/:viewerId') unmute(@Param('streamId') streamId: string, @Param('viewerId') viewerId: string, @Req() req: Request) { return this.chat.muteByHost((req as AuthenticatedRequest).authUser.id, streamId, viewerId, false); }
}

@Controller('reports')
@UseGuards(SupabaseAuthGuard)
export class ReportsController {
  constructor(private readonly chat: ChatService) {}
  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  report(@Body() body: Record<string, unknown>, @Req() req: Request) {
    if (body.type !== 'user' && body.type !== 'stream' && body.type !== 'message') throw new BadRequestException('Invalid report target.');
    if (typeof body.targetId !== 'string' || body.targetId.length > 80 || typeof body.reason !== 'string') throw new BadRequestException('Invalid report details.');
    return this.chat.report((req as AuthenticatedRequest).authUser.id, body.type, body.targetId, body.reason);
  }
}
