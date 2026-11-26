import { Link } from 'react-router';
import { Star, Trophy } from 'lucide-react';
import { SUBJECTS, TOPICS, getTopicBySlug } from '@osonfan/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { totalXp, useProgressStore } from '@/stores/progressStore';

export function ProgressPage() {
  const attempts = useProgressStore((s) => s.attempts);
  const favorites = useProgressStore((s) => s.favorites);
  const passed = new Set(attempts.filter((a) => a.scorePercent >= 70).map((a) => a.topicSlug));
  const xp = totalXp(attempts);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Natijalarim</h1>
      <p className="mt-1 text-sm text-ink-500">Natijalar faqat shu qurilmada (brauzerda) saqlanadi. Shaxsiy ma’lumot to‘planmaydi.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Jami XP', value: xp },
          { label: 'O‘zlashtirilgan mavzular', value: `${passed.size} / ${TOPICS.length}` },
          { label: 'Testlar', value: attempts.length },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-5">
              <p className="text-sm text-ink-500">{s.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink-950">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mt-5">
        <CardHeader>
          <CardTitle>Fanlar bo‘yicha</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {SUBJECTS.map((s) => {
            const all = TOPICS.filter((t) => t.subjectSlug === s.slug);
            const done = all.filter((t) => passed.has(t.slug)).length;
            const pct = all.length ? Math.round((done / all.length) * 100) : 0;
            return (
              <div key={s.slug}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-medium text-ink-950">{s.name}</span>
                  <span className="tabular-nums text-ink-500">
                    {done} / {all.length}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-ink-950/5" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${s.name}: ${pct}%`}>
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Star className="size-4 text-amber-500" aria-hidden /> Saqlangan mavzular
            </CardTitle>
          </CardHeader>
          <CardContent>
            {favorites.length === 0 ? (
              <p className="text-sm text-ink-500">Mavzu sahifasida “Saqlash” tugmasini bosing.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {favorites.map((slug) => {
                  const t = getTopicBySlug(slug);
                  return t ? (
                    <li key={slug}>
                      <Link to={`/t/${slug}`} className="text-brand-700 hover:underline">
                        {t.title}
                      </Link>
                    </li>
                  ) : null;
                })}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="size-4 text-brand-600" aria-hidden /> So‘nggi testlar
            </CardTitle>
          </CardHeader>
          <CardContent>
            {attempts.length === 0 ? (
              <div className="space-y-3">
                <p className="text-sm text-ink-500">Hali test topshirilmagan.</p>
                <Link to="/" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                  Mavzu tanlash
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {attempts.slice(0, 8).map((a) => (
                  <li key={a.at} className="flex items-center justify-between gap-3 py-2">
                    <Link to={`/t/${a.topicSlug}`} className="truncate text-ink-900 hover:text-brand-700">
                      {getTopicBySlug(a.topicSlug)?.shortName ?? a.topicSlug}
                    </Link>
                    <span className="shrink-0 tabular-nums text-ink-500">
                      {a.scorePercent}% · +{a.xp} XP
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
