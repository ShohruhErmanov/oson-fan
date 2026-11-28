import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  TOPICS,
  SUBJECTS,
  getTopicBySlug,
  legacyMavzuToSlug,
  scoreQuiz,
  shuffleWithSeed,
  xpForAttempt,
  registerSchema,
  topicSchema,
} from './index';

const legacyHtml = readFileSync(resolve(__dirname, '../../../legacy/index.html'), 'utf8');

describe('migrated content', () => {
  it('contains all 20 legacy topics with unique slugs', () => {
    expect(TOPICS).toHaveLength(20);
    expect(new Set(TOPICS.map((t) => t.slug)).size).toBe(20);
    expect(TOPICS.map((t) => t.legacyId)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('keeps the subject distribution of the original app (7/4/5/3/1)', () => {
    const count = (s: string) => TOPICS.filter((t) => t.subjectSlug === s).length;
    expect([count('geometriya'), count('biologiya'), count('kimyo'), count('fizika'), count('geografiya')]).toEqual([7, 4, 5, 3, 1]);
    expect(SUBJECTS).toHaveLength(5);
  });

  it('preserves Uzbek educational text verbatim from legacy/index.html', () => {
    for (const t of TOPICS) {
      expect(legacyHtml).toContain(t.title);
      expect(legacyHtml).toContain(t.description);
      if (t.fact) expect(legacyHtml).toContain(t.fact);
      if (t.formula) expect(legacyHtml).toContain(t.formula);
      expect(legacyHtml).toContain(t.quiz[0].prompt);
      for (const o of t.quiz[0].options) expect(legacyHtml).toContain(o.text);
      for (const c of t.components) expect(legacyHtml).toContain(c.name);
    }
  });

  it('provides explanations for the bundled model components', () => {
    for (const topic of TOPICS) {
      for (const component of topic.components) {
        expect(component.description, `${topic.slug}/${component.id}`).toBeTruthy();
      }
    }
  });

  it('never references temporary blob URLs for models', () => {
    for (const t of TOPICS) {
      expect(t.model.url.startsWith('blob:')).toBe(false);
      expect(topicSchema.safeParse(t).success).toBe(true);
    }
  });
});

describe('legacy QR links (?mavzu=N)', () => {
  it('maps every legacy index to the same topic as before', () => {
    expect(legacyMavzuToSlug('1')).toBe('piramida');
    expect(legacyMavzuToSlug('11')).toBe('odam-yuragi');
    expect(legacyMavzuToSlug('20')).toBe('yer-qatlamlari');
    expect(getTopicBySlug(legacyMavzuToSlug('15')!)!.title).toContain('NaCl');
  });

  it('rejects invalid values', () => {
    for (const v of [null, undefined, '', '0', '21', 'abc', '1.5', '-3', '<script>']) {
      expect(legacyMavzuToSlug(v as string)).toBeNull();
    }
  });
});

describe('scoreQuiz', () => {
  const questions = TOPICS.slice(0, 3).flatMap((t) => t.quiz);
  const correctId = (i: number) => questions[i].options.find((o) => o.correct)!.id;
  const wrongId = (i: number) => questions[i].options.find((o) => !o.correct)!.id;

  it('scores all-correct as 100% and passed', () => {
    const r = scoreQuiz(questions, questions.map((q, i) => ({ questionId: q.id, optionIds: [correctId(i)] })));
    expect(r).toMatchObject({ total: 3, correctCount: 3, scorePercent: 100, passed: true });
  });

  it('counts unanswered and wrong answers as incorrect', () => {
    const r = scoreQuiz(questions, [
      { questionId: questions[0].id, optionIds: [correctId(0)] },
      { questionId: questions[1].id, optionIds: [wrongId(1)] },
    ]);
    expect(r.correctCount).toBe(1);
    expect(r.scorePercent).toBe(33);
    expect(r.passed).toBe(false);
  });

  it('does not accept selecting every option as a correct answer', () => {
    const r = scoreQuiz([questions[0]], [{ questionId: questions[0].id, optionIds: questions[0].options.map((o) => o.id) }]);
    expect(r.correctCount).toBe(0);
  });

  it('ignores answers for unknown questions and handles empty quizzes', () => {
    expect(scoreQuiz([], [{ questionId: 'x', optionIds: ['o1'] }])).toMatchObject({ total: 0, scorePercent: 0, passed: false });
  });

  it('awards XP for correct answers and a first-pass bonus only', () => {
    const r = scoreQuiz(questions, questions.map((q, i) => ({ questionId: q.id, optionIds: [correctId(i)] })));
    expect(xpForAttempt(r, true)).toBe(50);
    expect(xpForAttempt(r, false)).toBe(30);
  });
});

describe('shuffleWithSeed', () => {
  it('is deterministic for a seed and keeps all items', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(shuffleWithSeed(items, 42)).toEqual(shuffleWithSeed(items, 42));
    expect([...shuffleWithSeed(items, 7)].sort()).toEqual(items);
  });

  it('moves the correct answer away from position A for some seeds', () => {
    const positions = new Set(Array.from({ length: 20 }, (_, s) => shuffleWithSeed(['correct', 'x', 'y'], s).indexOf('correct')));
    expect(positions.size).toBeGreaterThan(1);
  });
});

describe('registerSchema', () => {
  it('normalises email and enforces password rules', () => {
    expect(registerSchema.parse({ email: '  Ali@Maktab.UZ ', password: 'parol1234', fullName: 'Ali Valiyev' }).email).toBe('ali@maktab.uz');
    expect(registerSchema.safeParse({ email: 'a@b.uz', password: 'short1', fullName: 'Ali' }).success).toBe(false);
    expect(registerSchema.safeParse({ email: 'a@b.uz', password: 'onlyletters', fullName: 'Ali' }).success).toBe(false);
  });
});
