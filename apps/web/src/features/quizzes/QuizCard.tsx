import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { OPTION_LETTERS, scoreQuiz, shuffleWithSeed, xpForAttempt, type QuizAnswer, type QuizResult, type Topic } from '@osonfan/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useProgressStore } from '@/stores/progressStore';

/** Feedback strings preserved from the original app. */
const CORRECT_MSG = 'Barakalla! Javobingiz to‘g‘ri.';
const WRONG_MSG = 'Noto‘g‘ri. 3D modelga yana bir bor e’tibor bering!';

export function QuizCard({ topic, seed: seedProp }: { topic: Topic; seed?: number }) {
  const questions = topic.quiz;
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [earnedXp, setEarnedXp] = useState(0);
  const startedAt = useRef(Date.now());
  const baseSeed = useRef(seedProp ?? Math.floor(Math.random() * 1e9));
  const addAttempt = useProgressStore((s) => s.addAttempt);
  const hasPassed = useProgressStore((s) => s.hasPassed);

  const question = questions[index];
  // Shuffle per attempt so the correct answer is not always "A" (it always was in the original app).
  const options = useMemo(
    () => (question ? shuffleWithSeed(question.options, baseSeed.current + attempt * 7919 + index) : []),
    [question, attempt, index],
  );

  if (!question) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Bilim sinovi</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-ink-500">Bu mavzu uchun savollar hali qo‘shilmagan.</p>
        </CardContent>
      </Card>
    );
  }

  const isCorrect = checked && selected !== null && question.options.find((o) => o.id === selected)?.correct === true;

  const check = () => {
    if (!selected) return;
    setChecked(true);
    setAnswers((prev) => [...prev, { questionId: question.id, optionIds: [selected] }]);
  };

  const next = () => {
    if (index + 1 < questions.length) {
      setIndex(index + 1);
      setSelected(null);
      setChecked(false);
      return;
    }
    const r = scoreQuiz(questions, answers);
    const firstPass = !hasPassed(topic.slug);
    const xp = xpForAttempt(r, firstPass);
    addAttempt({
      topicSlug: topic.slug,
      scorePercent: r.scorePercent,
      correctCount: r.correctCount,
      total: r.total,
      durationSeconds: Math.round((Date.now() - startedAt.current) / 1000),
      xp,
      at: new Date().toISOString(),
    });
    setEarnedXp(xp);
    setResult(r);
  };

  const restart = () => {
    setAttempt((a) => a + 1);
    setIndex(0);
    setSelected(null);
    setChecked(false);
    setAnswers([]);
    setResult(null);
    startedAt.current = Date.now();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tezkor bilim sinovi</CardTitle>
        {!result && questions.length > 1 && (
          <span className="text-xs font-medium text-ink-500">
            {index + 1} / {questions.length}
          </span>
        )}
      </CardHeader>
      <CardContent>
        {result ? (
          <div className="space-y-4" aria-live="polite">
            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-semibold tabular-nums text-ink-950">{result.scorePercent}%</span>
              <span className="text-sm text-ink-500">
                {result.correctCount} / {result.total} to‘g‘ri
              </span>
            </div>
            <p className="text-sm text-ink-700">
              {result.passed ? 'Mavzu o‘zlashtirildi.' : 'Mavzuni yana bir bor ko‘rib chiqing va qayta urinib ko‘ring.'}
              {earnedXp > 0 && <span className="ml-1 font-medium text-brand-700">+{earnedXp} XP</span>}
            </p>
            {result.results.some((r) => !r.correct) && (
              <div className="rounded-xl border border-line bg-canvas p-3 text-sm">
                <p className="mb-2 font-medium text-ink-950">Xatolar ustida ishlash</p>
                <ul className="space-y-2">
                  {result.results
                    .filter((r) => !r.correct)
                    .map((r) => {
                      const q = questions.find((x) => x.id === r.questionId)!;
                      return (
                        <li key={r.questionId}>
                          <p className="text-ink-700">{q.prompt}</p>
                          <p className="mt-0.5 font-medium text-success-600">
                            To‘g‘ri javob: {q.options.filter((o) => o.correct).map((o) => o.text).join(', ')}
                          </p>
                          {q.explanation && <p className="mt-0.5 text-ink-500">{q.explanation}</p>}
                        </li>
                      );
                    })}
                </ul>
              </div>
            )}
            <Button variant="secondary" onClick={restart}>
              <RotateCcw /> Qayta urinish
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="font-medium leading-relaxed text-ink-950">{question.prompt}</p>
            <div className="space-y-2" role="radiogroup" aria-label="Javob variantlari">
              {options.map((o, i) => {
                const isSel = selected === o.id;
                const showCorrect = checked && o.correct;
                const showWrong = checked && isSel && !o.correct;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={isSel}
                    disabled={checked}
                    onClick={() => setSelected(o.id)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-[15px] transition-colors',
                      !checked && (isSel ? 'border-brand-600 bg-brand-50' : 'border-line-strong bg-surface hover:border-brand-500 hover:bg-brand-50/50'),
                      showCorrect && 'border-success-600 bg-success-50 font-medium text-success-600',
                      showWrong && 'border-danger-600 bg-danger-50 text-danger-600',
                      checked && !showCorrect && !showWrong && 'border-line bg-surface opacity-60',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-7 shrink-0 place-items-center rounded-lg border text-xs font-semibold',
                        isSel && !checked ? 'border-brand-600 bg-brand-600 text-white' : 'border-line-strong text-ink-700',
                      )}
                    >
                      {OPTION_LETTERS[i]}
                    </span>
                    <span>{o.text}</span>
                  </button>
                );
              })}
            </div>
            {checked && (
              <p className={cn('flex items-center gap-2 text-sm font-medium', isCorrect ? 'text-success-600' : 'text-danger-600')} aria-live="polite">
                {isCorrect ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
                {isCorrect ? CORRECT_MSG : WRONG_MSG}
              </p>
            )}
            {checked && question.explanation && <p className="text-sm text-ink-700">{question.explanation}</p>}
            <div className="pt-1">
              {checked ? (
                <Button onClick={next}>{index + 1 < questions.length ? 'Keyingi savol' : 'Natijani ko‘rish'}</Button>
              ) : (
                <Button onClick={check} disabled={!selected}>
                  Tekshirish
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
