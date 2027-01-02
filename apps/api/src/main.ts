import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import express from 'express';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.use('/webhooks/livekit', express.raw({ type: 'application/webhook+json', limit: '1mb' }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  const config = app.get(ConfigService);
  app.enableCors({ origin: process.env.NODE_ENV === 'production' ? config.getOrThrow<string>('WEB_ORIGIN') : [config.getOrThrow<string>('WEB_ORIGIN'), /^http:\/\/(192\.168|10\.\d+|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+:3000$/], methods: ['GET', 'POST', 'DELETE', 'OPTIONS'], allowedHeaders: ['Authorization', 'Content-Type'] });
  await app.listen(config.getOrThrow<number>('PORT'));
}
await bootstrap();
