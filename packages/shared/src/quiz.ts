import type { Question } from './types';

export interface QuizAnswer {
  questionId: string;
  optionIds: string[];
}

export interface QuestionResult {
  questionId: string;
  correct: boolean;
  selectedOptionIds: string[];
  correctOptionIds: string[];
}

export interface QuizResult {
  total: number;
  correctCount: number;
  /** 0..100, rounded to an integer. */
  scorePercent: number;
  passed: boolean;
  results: QuestionResult[];
}

export const PASS_THRESHOLD_PERCENT = 70;

/**
 * Scores a quiz. Pure and deterministic so the API (authoritative) and the
 * web client (instant feedback) compute identical results.
 * A question counts as correct only if the selected set equals the correct set.
 * Unanswered questions count as incorrect. Answers to unknown questions are ignored.
 */
export function scoreQuiz(questions: Question[], answers: QuizAnswer[]): QuizResult {
  const byId = new Map(answers.map((a) => [a.questionId, a]));
  const results = questions.map<QuestionResult>((q) => {
    const correctOptionIds = q.options.filter((o) => o.correct).map((o) => o.id).sort();
    const selected = [...new Set(byId.get(q.id)?.optionIds ?? [])].sort();
    const correct = selected.length === correctOptionIds.length && selected.every((id, i) => id === correctOptionIds[i]);
    return { questionId: q.id, correct, selectedOptionIds: selected, correctOptionIds };
  });
  const correctCount = results.filter((r) => r.correct).length;
  const total = questions.length;
  const scorePercent = total === 0 ? 0 : Math.round((correctCount / total) * 100);
  return { total, correctCount, scorePercent, passed: total > 0 && scorePercent >= PASS_THRESHOLD_PERCENT, results };
}

/** XP for a finished attempt: rewards correct answers, not page views. First pass gets a bonus. */
export function xpForAttempt(result: QuizResult, isFirstPass: boolean): number {
  return result.correctCount * 10 + (result.passed && isFirstPass ? 20 : 0);
}

/** Deterministic seeded shuffle (mulberry32) so option order is stable within an attempt. */
export function shuffleWithSeed<T>(items: readonly T[], seed: number): T[] {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
