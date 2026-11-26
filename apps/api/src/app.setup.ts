import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import type { Env } from './config/env';

/** HTTP hardening shared by main.ts and the e2e tests, so tests exercise the real setup. */
export function configureApp(app: INestApplication, env: Env): void {
  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  const origins = env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
  app.enableCors({
    origin: (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) => cb(null, !origin || origins.includes(origin)),
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    // Tokens travel in the Authorization header (not cookies), so CSRF does not apply.
    credentials: false,
    maxAge: 600,
  });
  if (env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder().setTitle('OSON FAN API').setVersion('0.1.0').addBearerAuth().build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
  }
}
