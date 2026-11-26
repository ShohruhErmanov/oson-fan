import type { Prisma } from '@prisma/client';
import type { Topic } from '@osonfan/shared';

export const topicInclude = {
  subject: true,
  grade: true,
  modelAsset: { include: { components: { orderBy: { order: 'asc' } } } },
  contents: { orderBy: { order: 'asc' } },
  quizzes: {
    where: { status: 'PUBLISHED' },
    include: { questions: { orderBy: { order: 'asc' }, include: { options: { orderBy: { order: 'asc' } } } } },
  },
} satisfies Prisma.TopicInclude;

export type TopicRow = Prisma.TopicGetPayload<{ include: typeof topicInclude }>;

const statusMap = { DRAFT: 'draft', IN_REVIEW: 'in_review', PUBLISHED: 'published', ARCHIVED: 'archived' } as const;
const questionTypeMap: Record<string, Topic['quiz'][number]['type']> = {
  SINGLE_CHOICE: 'single_choice',
  MULTIPLE_CHOICE: 'multiple_choice',
  TRUE_FALSE: 'true_false',
};

/**
 * Maps the normalised DB shape to the shared `Topic` contract the web app already uses,
 * so switching the web content service from bundled data to the API needs no UI changes.
 *
 * `includeAnswers=false` strips `correct` flags so public clients cannot read answers;
 * the server scores attempts (see packages/shared scoreQuiz).
 */
export function toTopicDto(row: TopicRow, opts: { includeAnswers: boolean }): Topic {
  const byKind = (k: string) => row.contents.filter((c) => c.kind === k);
  return {
    legacyId: row.legacyId,
    slug: row.slug,
    subjectSlug: row.subject.slug,
    grade: row.grade.level,
    order: row.order,
    shortName: row.shortName,
    title: row.title,
    subjectLabel: `${row.subject.name} (${row.grade.level}-sinf)`,
    description: row.description,
    structure: {
      heading: row.structureHeading,
      items: byKind('STRUCTURE_ITEM').map((c) => ({ label: c.label, color: c.color, text: c.text })),
    },
    fact: byKind('FACT')[0]?.text ?? null,
    formula: byKind('FORMULA')[0]?.text ?? null,
    model: {
      type: row.modelAsset?.generatorKey ?? 'custom',
      url: row.modelAsset?.publicUrl ?? '',
      hasNet: row.modelAsset?.hasNet ?? false,
      explodable: row.modelAsset?.explodable ?? false,
    },
    components: (row.modelAsset?.components ?? []).map((c) => ({ id: c.key, name: c.name, color: c.color, description: c.description })),
    quiz: row.quizzes.flatMap((q) =>
      q.questions
        .filter((qu) => qu.type in questionTypeMap)
        .map((qu) => ({
          id: qu.key,
          type: questionTypeMap[qu.type],
          prompt: qu.prompt,
          explanation: opts.includeAnswers ? qu.explanation : null,
          options: qu.options.map((o) => ({ id: o.key, text: o.text, correct: opts.includeAnswers ? o.isCorrect : false })),
        })),
    ),
    status: statusMap[row.status],
  };
}
