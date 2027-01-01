import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { resolve } from 'node:path';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { validateApiEnvironment } from './config/env.validation.js';
import { SupabaseService } from './auth/supabase.service.js';
import { StreamsController } from './streams/streams.controller.js';
import { LiveKitWebhookController } from './streams/webhook.controller.js';
import { StreamsService } from './streams/streams.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: [resolve(import.meta.dirname, '../.env'), resolve(import.meta.dirname, '../../.env')], validate: validateApiEnvironment }),
    ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60_000, limit: 60 }] }),
  ],
  controllers: [AppController, StreamsController, LiveKitWebhookController],
  providers: [AppService, SupabaseService, StreamsService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
