import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { loadEnv } from './config/env';

async function bootstrap() {
  const env = loadEnv(); // fails fast on missing/weak configuration
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useBodyParser('json', { limit: '256kb' });
  app.enableShutdownHooks();
  configureApp(app, env);
  await app.listen(env.PORT);
  Logger.log(`OSON FAN API listening on :${env.PORT} (docs: /api/docs)`, 'Bootstrap');
}

void bootstrap();
