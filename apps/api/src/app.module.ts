import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { ClassesController } from './classes/classes.controller';
import { ClassesService } from './classes/classes.service';
import { AuditService } from './common/audit.service';
import { JwtAuthGuard, RolesGuard } from './common/guards';
import { ENV, loadEnv } from './config/env';
import { HealthController } from './health.controller';
import { PrismaModule } from './prisma/prisma.module';
import { SubjectsController } from './subjects/subjects.controller';
import { QrScansController } from './topics/qr-scans.controller';
import { TopicsController } from './topics/topics.controller';
import { TopicsService } from './topics/topics.service';
import { UsersController } from './users/users.controller';

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({}),
    ThrottlerModule.forRootAsync({ useFactory: () => [{ name: 'default', ttl: 60_000, limit: loadEnv().RATE_LIMIT_PER_MINUTE }] }),
  ],
  controllers: [AuthController, SubjectsController, TopicsController, QrScansController, UsersController, ClassesController, HealthController],
  providers: [
    { provide: ENV, useFactory: () => loadEnv() },
    AuthService,
    TopicsService,
    ClassesService,
    AuditService,
    // Order matters: rate limit -> authenticate -> authorize.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
