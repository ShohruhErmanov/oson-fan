import { Controller, Get, HttpCode, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { slugSchema } from '@osonfan/shared';
import { Public } from '../common/auth.decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

const TOPIC_CODE_PREFIX = 'topic:';

@ApiTags('QR scans')
@Controller('qr-scans')
export class QrScansController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Post(':slug')
  @HttpCode(204)
  async record(@Param('slug', new ZodValidationPipe(slugSchema)) slug: string): Promise<void> {
    const topic = await this.prisma.topic.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
      select: { id: true },
    });
    if (!topic) throw new NotFoundException('Published topic not found');

    const code = await this.prisma.qRCode.upsert({
      where: { code: TOPIC_CODE_PREFIX + slug },
      create: { code: TOPIC_CODE_PREFIX + slug, topicId: topic.id },
      update: { topicId: topic.id },
      select: { id: true, isActive: true },
    });
    if (code.isActive) await this.prisma.qRScanEvent.create({ data: { qrCodeId: code.id } });
  }

  @Public()
  @Get()
  async totals(): Promise<Record<string, number>> {
    const codes = await this.prisma.qRCode.findMany({
      where: { code: { startsWith: TOPIC_CODE_PREFIX }, topic: { status: 'PUBLISHED', deletedAt: null } },
      select: { topic: { select: { slug: true } }, _count: { select: { scans: true } } },
    });
    return Object.fromEntries(codes.map(({ topic, _count }) => [topic.slug, _count.scans]));
  }
}
