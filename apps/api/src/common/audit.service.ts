import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Records sensitive administrative actions. Failures are logged but never block the action. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(actorId: string | null, action: string, entityType: string, entityId?: string, metadata?: Prisma.InputJsonValue) {
    try {
      await this.prisma.auditLog.create({ data: { actorId, action, entityType, entityId, metadata } });
    } catch (e) {
      this.logger.error(`audit log write failed for ${action}`, e as Error);
    }
  }
}
