import { Body, Controller, DefaultValuePipe, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { publicationStatusSchema, quizSubmissionSchema, slugSchema, type QuizSubmission } from '@osonfan/shared';
import { CurrentUser, Public, Roles, type RequestUser } from '../common/auth.decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { TopicsService } from './topics.service';

const statusBody = z.object({ status: publicationStatusSchema });

@ApiTags('topics')
@Controller()
export class TopicsController {
  constructor(private readonly topics: TopicsService) {}

  /** Public: QR-linked lessons never require an account. */
  @Public()
  @Get('topics')
  list(
    @Query('subject', new DefaultValuePipe(''), new ZodValidationPipe(z.union([z.literal(''), slugSchema]))) subject: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('pageSize', new DefaultValuePipe(50), ParseIntPipe) pageSize: number,
  ) {
    return this.topics.listPublished({ subject: subject || undefined, page: Math.max(1, page), pageSize: Math.min(100, Math.max(1, pageSize)) });
  }

  @Public()
  @Get('topics/:slug')
  get(@Param('slug', new ZodValidationPipe(slugSchema)) slug: string) {
    return this.topics.getPublished(slug);
  }

  /** Resolves legacy `?mavzu=N` QR links. */
  @Public()
  @Get('legacy/mavzu/:id')
  legacy(@Param('id', ParseIntPipe) id: number) {
    return this.topics.getByLegacyId(id);
  }

  @ApiBearerAuth()
  @Roles('STUDENT')
  @Post('quiz-attempts')
  submit(@CurrentUser() user: RequestUser, @Body(new ZodValidationPipe(quizSubmissionSchema)) body: QuizSubmission) {
    return this.topics.submitAttempt(user.id, body);
  }

  @ApiBearerAuth()
  @Roles('ADMIN')
  @Patch('admin/topics/:slug/status')
  setStatus(
    @CurrentUser() user: RequestUser,
    @Param('slug', new ZodValidationPipe(slugSchema)) slug: string,
    @Body(new ZodValidationPipe(statusBody)) body: z.infer<typeof statusBody>,
  ) {
    return this.topics.setStatus(user.id, slug, body.status);
  }
}
