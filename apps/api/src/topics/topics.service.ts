import { Injectable, NotFoundException } from '@nestjs/common';
import { scoreQuiz, xpForAttempt, type QuizSubmission, type Topic } from '@osonfan/shared';
import { AuditService } from '../common/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { toTopicDto, topicInclude } from './topic.mapper';

const STATUS = { draft: 'DRAFT', in_review: 'IN_REVIEW', published: 'PUBLISHED', archived: 'ARCHIVED' } as const;

@Injectable()
export class TopicsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listPublished(params: { subject?: string; page: number; pageSize: number }) {
    const where = { status: 'PUBLISHED' as const, deletedAt: null, ...(params.subject ? { subject: { slug: params.subject } } : {}) };
    const [rows, total] = await Promise.all([
      this.prisma.topic.findMany({
        where,
        include: topicInclude,
        orderBy: [{ subject: { order: 'asc' } }, { order: 'asc' }],
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      this.prisma.topic.count({ where }),
    ]);
    return { items: rows.map((r) => toTopicDto(r, { includeAnswers: false })), total, page: params.page, pageSize: params.pageSize };
  }

  async getPublished(slug: string): Promise<Topic> {
    const row = await this.prisma.topic.findFirst({ where: { slug, status: 'PUBLISHED', deletedAt: null }, include: topicInclude });
    if (!row) throw new NotFoundException('Mavzu topilmadi');
    return toTopicDto(row, { includeAnswers: false });
  }

  async getByLegacyId(legacyId: number): Promise<{ slug: string }> {
    const row = await this.prisma.topic.findFirst({ where: { legacyId, status: 'PUBLISHED', deletedAt: null }, select: { slug: true } });
    if (!row) throw new NotFoundException('Mavzu topilmadi');
    return row;
  }

  /** Authoritative scoring: correct answers never leave the server for public clients. */
  async submitAttempt(userId: string, input: QuizSubmission) {
    const row = await this.prisma.topic.findFirst({ where: { slug: input.topicSlug, status: 'PUBLISHED', deletedAt: null }, include: topicInclude });
    if (!row || row.quizzes.length === 0) throw new NotFoundException('Test topilmadi');
    const topic = toTopicDto(row, { includeAnswers: true });
    const result = scoreQuiz(topic.quiz, input.answers);
    const previousPass = await this.prisma.studentProgress.findUnique({ where: { userId_topicId: { userId, topicId: row.id } } });
    const firstPass = result.passed && previousPass?.status !== 'COMPLETED';
    const xp = xpForAttempt(result, firstPass);

    await this.prisma.$transaction([
      this.prisma.quizAttempt.create({
        data: {
          quizId: row.quizzes[0].id,
          userId,
          scorePercent: result.scorePercent,
          correctCount: result.correctCount,
          total: result.total,
          durationSeconds: input.durationSeconds,
          answers: input.answers,
          xpAwarded: xp,
        },
      }),
      this.prisma.studentProgress.upsert({
        where: { userId_topicId: { userId, topicId: row.id } },
        create: { userId, topicId: row.id, status: result.passed ? 'COMPLETED' : 'IN_PROGRESS', bestScore: result.scorePercent, completedAt: result.passed ? new Date() : null },
        update: {
          bestScore: Math.max(previousPass?.bestScore ?? 0, result.scorePercent),
          ...(result.passed ? { status: 'COMPLETED', completedAt: previousPass?.completedAt ?? new Date() } : {}),
        },
      }),
      this.prisma.studentProfile.updateMany({ where: { userId }, data: { totalXp: { increment: xp } } }),
    ]);
    return { ...result, xpAwarded: xp };
  }

  async setStatus(actorId: string, slug: string, status: keyof typeof STATUS) {
    const topic = await this.prisma.topic.findUnique({ where: { slug } });
    if (!topic || topic.deletedAt) throw new NotFoundException('Mavzu topilmadi');
    const updated = await this.prisma.topic.update({
      where: { id: topic.id },
      data: { status: STATUS[status], publishedAt: status === 'published' ? (topic.publishedAt ?? new Date()) : topic.publishedAt },
    });
    await this.audit.record(actorId, 'topic.status.update', 'Topic', topic.id, { from: topic.status, to: updated.status });
    return { slug: updated.slug, status };
  }
}
