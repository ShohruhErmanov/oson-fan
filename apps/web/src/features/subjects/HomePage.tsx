import { useMemo, useState } from 'react';
import { Search, ScanLine, Smartphone, Box } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSubjects, useTopics } from '@/services/content';
import { useProgressStore } from '@/stores/progressStore';
import { TopicCard } from './TopicCard';

export function HomePage() {
  const { data: subjects = [] } = useSubjects();
  const { data: topics = [] } = useTopics();
  const attempts = useProgressStore((s) => s.attempts);
  const [subject, setSubject] = useState('all');
  const [query, setQuery] = useState('');

  const passed = useMemo(() => new Set(attempts.filter((a) => a.scorePercent >= 70).map((a) => a.topicSlug)), [attempts]);
  const bySlug = useMemo(() => new Map(subjects.map((s) => [s.slug, s])), [subjects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('uz');
    return topics.filter(
      (t) =>
        (subject === 'all' || t.subjectSlug === subject) &&
        (!q || t.title.toLocaleLowerCase('uz').includes(q) || t.shortName.toLocaleLowerCase('uz').includes(q)),
    );
  }, [topics, subject, query]);

  const chips = [{ slug: 'all', name: 'Barchasi', count: topics.length }, ...subjects.map((s) => ({ slug: s.slug, name: s.name, count: topics.filter((t) => t.subjectSlug === s.slug).length }))];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-14">
      <section className="py-8 sm:py-12">
        <h1 className="max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl">Murakkab mavzular — 3D va AR’da oson</h1>
        <p className="mt-3 max-w-2xl text-ink-700">
          Darslikdagi QR kodni telefon kamerasi bilan skanerlang yoki mavzuni tanlang. Ilova o‘rnatish va ro‘yxatdan o‘tish shart emas.
        </p>
        <ul className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
          {[
            { icon: ScanLine, title: 'QR kodni skanerlang', text: 'Mavzu brauzerda darhol ochiladi' },
            { icon: Box, title: '3D modelni o‘rganing', text: 'Aylantiring, yaqinlashtiring, qismlarini tanlang' },
            { icon: Smartphone, title: 'Partada ko‘ring (AR)', text: 'Qo‘llab-quvvatlovchi telefonlarda' },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 rounded-card border border-line bg-surface p-4">
              <Icon className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden />
              <span>
                <span className="block font-medium text-ink-950">{title}</span>
                <span className="text-ink-500">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="topics-heading">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="topics-heading" className="text-xl font-semibold">
            Mavzular
          </h2>
          <label className="relative block sm:w-72">
            <span className="sr-only">Mavzuni qidirish</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-300" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Mavzuni qidirish…"
              className="h-10 w-full rounded-xl border border-line-strong bg-surface pl-9 pr-3 text-sm placeholder:text-ink-300 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </label>
        </div>

        <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Fan bo‘yicha saralash">
          {chips.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => setSubject(c.slug)}
              aria-pressed={subject === c.slug}
              className={cn(
                'h-9 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors',
                subject === c.slug ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-surface text-ink-700 hover:bg-canvas',
              )}
            >
              {c.name} <span className={cn('ml-1 tabular-nums', subject === c.slug ? 'text-white/75' : 'text-ink-300')}>{c.count}</span>
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="rounded-card border border-dashed border-line-strong bg-surface p-8 text-center text-sm text-ink-500">
            “{query}” bo‘yicha mavzu topilmadi.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((t) => (
              <li key={t.slug}>
                <TopicCard topic={t} subject={bySlug.get(t.subjectSlug)} passed={passed.has(t.slug)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
