import { BadRequestException, Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { SupabaseAuthGuard, type AuthenticatedRequest } from '../auth/supabase-auth.guard.js';
import { StreamsService } from './streams.service.js';

@Controller('streams')
@UseGuards(SupabaseAuthGuard)
export class StreamsController {
  constructor(private readonly streams: StreamsService) {}
  @Post()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  start(@Body() body: Record<string, unknown>, @Req() request: Request) {
    if (body.ageConfirmed !== true) throw new BadRequestException('Confirm that you are 18 or older to start a stream.');
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 120) throw new BadRequestException('A stream title of 1 to 120 characters is required.');
    return this.streams.start((request as AuthenticatedRequest).authUser.id, body.title.trim());
  }
  @Post(':streamId/end')
  end(@Param('streamId') id: string, @Req() request: Request) { return this.streams.end((request as AuthenticatedRequest).authUser.id, id); }
  @Post(':streamId/token')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  token(@Param('streamId') id: string, @Req() request: Request) { return this.streams.viewerToken((request as AuthenticatedRequest).authUser.id, id); }
  @Post(':streamId/heartbeat')
  heartbeat(@Param('streamId') id: string, @Req() request: Request) { return this.streams.heartbeat((request as AuthenticatedRequest).authUser.id, id); }
}
