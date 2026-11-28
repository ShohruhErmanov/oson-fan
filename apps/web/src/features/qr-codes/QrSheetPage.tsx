import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { Printer } from 'lucide-react';
import { SUBJECTS, TOPICS } from '@osonfan/shared';
import { Button } from '@/components/ui/button';
import { cn, topicUrl } from '@/lib/utils';
import { QrImage } from './QrImage';

async function fetchScanTotals(): Promise<Record<string, number>> {
  const response = await fetch('/api/v1/qr-scans', { credentials: 'omit', cache: 'no-store' });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('QR scan statistics unavailable');
  }
  return response.json();
}

/**
 * Printable QR sheet for teachers. "PDF" is produced by the browser's print
 * dialog ("Save as PDF" / "PDF ga saqlash"), so no server-side PDF service is needed.
 */
export function QrSheetPage() {
  const [params] = useSearchParams();
  const preselected = params.get('mavzular')?.split(',').filter(Boolean) ?? [];
  const [subject, setSubject] = useState<string>('all');

  const { data: scans, isPending } = useQuery({
    queryKey: ['qr-scan-totals'],
    queryFn: fetchScanTotals,
    retry: false,
  });

  const topics = useMemo(() => {
    const published = TOPICS.filter((t) => t.status === 'published');
    if (preselected.length) return published.filter((t) => preselected.includes(t.slug));
    return subject === 'all' ? published : published.filter((t) => t.subjectSlug === subject);
  }, [preselected, subject]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="no-print mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">QR kodlar varag‘i</h1>
          <p className="mt-1 max-w-prose text-sm text-ink-500">
            Darslik, parta yoki sinf devoriga yopishtirish uchun. Chop etish oynasida “PDF sifatida saqlash”ni tanlab PDF fayl
            olishingiz mumkin.
          </p>
        </div>
        <Button onClick={() => window.print()}>
          <Printer /> Chop etish / PDF
        </Button>
      </div>

      <p className="no-print mb-4 text-sm text-ink-500" role="status">
        {isPending ? 'QR statistikasi yuklanmoqda…' : scans
          ? `Jami QR orqali ochilishlar (ko‘rsatilgan mavzular): ${topics.reduce((sum, topic) => sum + (scans[topic.slug] ?? 0), 0)}`
          : 'QR statistikasi hozir mavjud emas.'}
      </p>

      {!preselected.length && (
        <div className="no-print mb-6 flex flex-wrap gap-2" role="group" aria-label="Fan bo‘yicha saralash">
          {[{ slug: 'all', name: 'Barchasi' }, ...SUBJECTS].map((s) => (
            <button
              key={s.slug}
              type="button"
              onClick={() => setSubject(s.slug)}
              aria-pressed={subject === s.slug}
              className={cn(
                'h-9 rounded-full border px-4 text-sm font-medium',
                subject === s.slug ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-surface text-ink-700 hover:bg-canvas',
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}

      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-3 print:gap-3">
        {topics.map((t) => (
          <li key={t.slug} className="flex break-inside-avoid flex-col items-center gap-2 rounded-xl border border-line bg-surface p-4 text-center">
            <QrImage value={topicUrl(t.slug, { qr: true })} size={150} label={`${t.title} — QR kod`} />
            <p className="text-sm font-semibold leading-snug text-ink-950">{t.title}</p>
            <p className="text-xs text-ink-500">
              {t.subjectLabel} · OSON FAN
            </p>
            {scans && <p className="no-print text-xs text-ink-500">QR orqali ochilishlar: {scans[t.slug] ?? 0}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
