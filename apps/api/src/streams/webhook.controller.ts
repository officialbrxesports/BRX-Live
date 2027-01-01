import { Controller, Headers, HttpCode, Post, Req, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { WebhookReceiver } from 'livekit-server-sdk';
import { StreamsService } from './streams.service.js';

@Controller('webhooks/livekit')
export class LiveKitWebhookController {
  private readonly receiver: WebhookReceiver;
  constructor(config: ConfigService, private readonly streams: StreamsService) { this.receiver = new WebhookReceiver(config.getOrThrow<string>('LIVEKIT_API_KEY'), config.getOrThrow<string>('LIVEKIT_API_SECRET')); }
  @Post()
  @HttpCode(204)
  async receive(@Req() request: Request, @Headers('authorization') authorization?: string) {
    if (!Buffer.isBuffer(request.body) || !authorization) throw new UnauthorizedException('Invalid webhook request.');
    let event;
    try { event = await this.receiver.receive(request.body.toString('utf8'), authorization); } catch { throw new UnauthorizedException('Invalid webhook signature.'); }
    if (event.event === 'room_finished' && event.room?.name) await this.streams.endFromWebhook(event.room.name);
  }
}
