import { getTopicBySlug } from '@osonfan/shared';
import { toTopicDto, type TopicRow } from './topic.mapper';

/** Builds the DB-shaped row the seed script would create for a migrated topic. */
function rowFor(slug: string): TopicRow {
  const t = getTopicBySlug(slug)!;
  return {
    id: 't1', slug: t.slug, legacyId: t.legacyId, subjectId: 's', gradeId: 'g', modelAssetId: 'm', title: t.title, shortName: t.shortName,
    description: t.description, structureHeading: t.structure.heading, difficulty: 'MEDIUM', estimatedMinutes: 10, order: t.order,
    status: 'PUBLISHED', publishedAt: new Date(), createdAt: new Date(), updatedAt: new Date(), deletedAt: null,
    subject: { slug: t.subjectSlug, name: 'Biologiya' } as TopicRow['subject'],
    grade: { id: 'g', level: t.grade, name: '' },
    modelAsset: {
      generatorKey: t.model.type, publicUrl: t.model.url, hasNet: t.model.hasNet, explodable: t.model.explodable,
      components: t.components.map((c, i) => ({ id: String(i), modelAssetId: 'm', key: c.id, name: c.name, description: c.description, color: c.color, order: i })),
    } as unknown as TopicRow['modelAsset'],
    contents: [
      ...t.structure.items.map((it, i) => ({ kind: 'STRUCTURE_ITEM', label: it.label, text: it.text, color: it.color, order: i })),
      { kind: 'FORMULA', label: null, text: t.formula, color: null, order: 0 },
      { kind: 'FACT', label: null, text: t.fact, color: null, order: 0 },
    ] as unknown as TopicRow['contents'],
    quizzes: [
      {
        id: 'q', status: 'PUBLISHED',
        questions: t.quiz.map((q) => ({ key: q.id, type: 'SINGLE_CHOICE', prompt: q.prompt, explanation: q.explanation, options: q.options.map((o) => ({ key: o.id, text: o.text, isCorrect: o.correct })) })),
      },
    ] as unknown as TopicRow['quizzes'],
  };
}

describe('toTopicDto', () => {
  it('round-trips migrated content to the shared Topic contract', () => {
    const original = getTopicBySlug('odam-yuragi')!;
    const dto = toTopicDto(rowFor('odam-yuragi'), { includeAnswers: true });
    expect(dto.title).toBe(original.title);
    expect(dto.description).toBe(original.description);
    expect(dto.structure).toEqual(original.structure);
    expect(dto.components).toEqual(original.components);
    expect(dto.quiz).toEqual(original.quiz);
    expect(dto.model).toEqual(original.model);
  });

  it('never exposes correct answers to public clients', () => {
    const dto = toTopicDto(rowFor('konus'), { includeAnswers: false });
    expect(dto.quiz[0].options.every((o) => o.correct === false)).toBe(true);
  });
});
