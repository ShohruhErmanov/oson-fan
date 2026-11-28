import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ChevronLeft, ChevronRight, Lightbulb, Sigma, Star } from 'lucide-react';
import { getSubjectBySlug, getTopicsBySubject, type Topic } from '@osonfan/shared';
import { Badge, ColorDot } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { resolveArModel } from '@/features/augmented-reality/arModel';
import { ArButton } from '@/features/augmented-reality/ArButton';
import { useActiveModel } from '@/features/viewer-3d/variants';
import { QuizCard } from '@/features/quizzes/QuizCard';
import { QrDialogButton } from '@/features/qr-codes/QrDialog';
import { useViewerStore } from '@/features/viewer-3d/viewerStore';
import { cn } from '@/lib/utils';
import { useTopic } from '@/services/content';
import { useProgressStore } from '@/stores/progressStore';
import { NotFoundPage } from '@/app/NotFoundPage';
import { ModelCredits } from '@/features/viewer-3d/ModelCredits';
import { AudioGuide, HighlightedText } from './AudioGuide';

// Three.js is ~600 KB: load it only on lesson pages.
const Viewer3D = lazy(() => import('@/features/viewer-3d/Viewer3D'));

function TopicArAction({ topic }: { topic: Topic }) {
  const { active } = useActiveModel(topic);
  return <ArButton key={topic.slug} slug={topic.slug} title={topic.title} model={resolveArModel(topic, active)} />;
}

function ViewerSkeleton() {
  return <div className="grid h-full place-items-center text-sm text-ink-500">3D ko‘rinish tayyorlanmoqda…</div>;
}

function ComponentsPanel({ topic }: { topic: Topic }) {
  const selectedId = useViewerStore((s) => s.selectedId);
  const select = useViewerStore((s) => s.select);
  const mode = useViewerStore((s) => s.mode);
  const selected = topic.components.find((c) => c.id === selectedId);
  if (topic.components.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>3D model elementlari</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-ink-500">Elementni tanlang yoki modelning o‘zida bosing — u ajratib ko‘rsatiladi.</p>
        <ul className="flex flex-wrap gap-2 lg:flex-col">
          {topic.components.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                disabled={mode !== 'model'}
                onClick={() => select(c.id)}
                aria-pressed={selectedId === c.id}
                className={cn(
                  'flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-colors disabled:opacity-50',
                  selectedId === c.id ? 'border-brand-600 bg-brand-50 font-medium text-brand-700' : 'border-line hover:bg-canvas',
                )}
              >
                <ColorDot color={c.color} />
                {c.name}
              </button>
            </li>
          ))}
        </ul>
        {selected && (
          <div className="rounded-xl border border-line bg-canvas p-3" aria-live="polite">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink-950">
              <ColorDot color={selected.color} /> {selected.name}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-700">
              {selected.description ?? 'Bu element uchun batafsil izoh hali qo‘shilmagan.'}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Explanation({ topic }: { topic: Topic }) {
  const [charIndex, setCharIndex] = useState<number | null>(null);
  const onWord = useCallback((i: number | null) => setCharIndex(i), []);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Batafsil izoh va tuzilishi</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-[15px] leading-relaxed text-ink-700">
          <HighlightedText text={topic.description} charIndex={charIndex} />
        </p>
        <AudioGuide title={topic.title} text={topic.description} onWord={onWord} />

        {topic.structure.items.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold">{topic.structure.heading.replace(/:$/, '')}</h3>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {topic.structure.items.map((it, i) => (
                <li key={i} className="flex gap-3 px-3.5 py-2.5 text-sm leading-relaxed">
                  {it.color ? <ColorDot color={it.color} className="mt-1.5" /> : <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-300" aria-hidden />}
                  <p className="text-ink-700">
                    {it.label && <span className="font-semibold text-ink-950">{it.label}: </span>}
                    {it.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {topic.formula && (
          <div className="rounded-xl border border-brand-100 bg-brand-50 px-4 py-3">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-700">
              <Sigma className="size-3.5" aria-hidden /> Formulalar
            </p>
            <p className="font-mono text-sm leading-relaxed text-ink-950">
              {topic.formula.split(/\s+\|\s+/).map((f, i) => (
                <span key={i} className="mr-4 inline-block">
                  {f.trim()}
                </span>
              ))}
            </p>
          </div>
        )}

        {topic.fact && (
          <div className="flex gap-3 rounded-xl border border-amber-200 bg-warning-50 px-4 py-3 text-sm leading-relaxed text-warning-700">
            <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden />
            <p>{topic.fact.replace(/^💡\s*/, '')}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function TopicPage() {
  const { slug = '' } = useParams();
  const { key, search } = useLocation();
  const lastScan = useRef<string | null>(null);
  const { data: topic, isLoading } = useTopic(slug);
  const resetForTopic = useViewerStore((s) => s.resetForTopic);
  const favorites = useProgressStore((s) => s.favorites);
  const toggleFavorite = useProgressStore((s) => s.toggleFavorite);

  useEffect(() => {
    resetForTopic();
    window.scrollTo({ top: 0 });
  }, [slug, resetForTopic]);

  useEffect(() => {
    if (topic) document.title = `${topic.title} — OSON FAN`;
  }, [topic]);

  useEffect(() => {
    if (topic?.slug !== slug || new URLSearchParams(search).get('src') !== 'qr') return;
    const visit = `${key}:${slug}`;
    if (lastScan.current === visit) return;
    lastScan.current = visit;
    void fetch(`/api/v1/qr-scans/${encodeURIComponent(slug)}`, {
      method: 'POST',
      credentials: 'omit',
      keepalive: true,
    }).catch(() => {
      // Lessons are also available on static deployments without an API.
    });
  }, [key, search, slug, topic]);

  if (isLoading) return <div className="mx-auto max-w-6xl px-4 py-10 text-ink-500">Yuklanmoqda…</div>;
  if (!topic) return <NotFoundPage message="Bunday mavzu topilmadi. QR kod eskirgan yoki havola noto‘g‘ri bo‘lishi mumkin." />;

  const subject = getSubjectBySlug(topic.subjectSlug);
  const siblings = getTopicsBySubject(topic.subjectSlug);
  const pos = siblings.findIndex((t) => t.slug === topic.slug);
  const prev = siblings[pos - 1];
  const next = siblings[pos + 1];
  const isFav = favorites.includes(topic.slug);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-12 pt-4 sm:pt-6">
      <nav aria-label="Yo‘l" className="mb-3 flex items-center gap-1 text-sm text-ink-500">
        <Link to="/" className="hover:text-ink-900">
          Mavzular
        </Link>
        <ChevronRight className="size-4" aria-hidden />
        <Link to={`/fan/${topic.subjectSlug}`} className="hover:text-ink-900">
          {subject?.name}
        </Link>
      </nav>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold leading-tight sm:text-[28px]">{topic.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="brand">{subject?.name}</Badge>
            <Badge>{topic.grade}-sinf</Badge>
            {topic.model.hasNet && <Badge variant="outline">Yoyilma animatsiyasi</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TopicArAction topic={topic} />
          <Button variant="secondary" size="sm" onClick={() => toggleFavorite(topic.slug)} aria-pressed={isFav}>
            <Star className={cn(isFav && 'fill-amber-400 text-amber-500')} />
            {isFav ? 'Saqlangan' : 'Saqlash'}
          </Button>
          <QrDialogButton slug={topic.slug} title={topic.title} />
        </div>
      </div>

      {topic.slug === 'atom-tuzilishi' && (
        <p className="mb-4 rounded-xl border border-amber-200 bg-warning-50 px-4 py-3 text-sm text-warning-700">
          Sxemada 3 ta proton va 6 ta elektron tasvirlangan. Neytral atomda protonlar va elektronlar soni teng.
          Modelni tuzatish o‘qituvchi tasdig‘ini kutmoqda.
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <div id="mavzu-3d" className="h-[min(68vh,520px)] min-h-[340px] overflow-hidden rounded-card border border-line shadow-card">
            <Suspense fallback={<ViewerSkeleton />}>
              <Viewer3D key={topic.slug} topic={topic} />
            </Suspense>
          </div>
          <ModelCredits topic={topic} />
          <Explanation topic={topic} />
        </div>
        <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <ComponentsPanel topic={topic} />
          <QuizCard key={topic.slug} topic={topic} />
        </aside>
      </div>

      <div className="mt-8 flex items-center justify-between gap-3 border-t border-line pt-5">
        {prev ? (
          <Link to={`/t/${prev.slug}`} className="group flex min-w-0 items-center gap-2 text-sm text-ink-700 hover:text-ink-950">
            <ChevronLeft className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{prev.shortName}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/t/${next.slug}`} className="flex min-w-0 items-center gap-2 text-sm font-medium text-brand-700 hover:text-brand-600">
            <span className="truncate">Keyingi: {next.shortName}</span>
            <ChevronRight className="size-4 shrink-0" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}
