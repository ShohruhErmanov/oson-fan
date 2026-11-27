import { useEffect } from 'react';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router';
import { allCredits, getTopicBySlug, LICENSES } from '@osonfan/shared';
import { Card } from '@/components/ui/card';

/** All third-party assets with their licences (CC BY attribution, NASA media guidelines). */
export function CreditsPage() {
  const credits = allCredits();
  useEffect(() => {
    document.title = 'Mualliflar va manbalar — OSON FAN';
  }, []);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold text-ink-950">Mualliflar va manbalar</h1>
      <p className="mt-2 text-ink-700">
        Realistik 3D modellar ochiq litsenziyali manbalardan olingan. Sxematik modellar, matnlar va testlar — OSON FAN loyihasining o‘z
        materiallari (Sayxunobod tumani, 23-maktab).
      </p>
      <div className="mt-6 space-y-3">
        {credits.map((c) => {
          const topic = getTopicBySlug(c.topicSlug);
          const license = LICENSES[c.license];
          return (
            <Card key={`${c.topicSlug}-${c.sourceUrl}`} className="space-y-1.5 p-4 text-sm">
              <p className="font-semibold text-ink-950">{c.title}</p>
              <p className="text-ink-700">Muallif: {c.author}</p>
              <p className="text-ink-700">
                Mavzu:{' '}
                <Link to={`/t/${c.topicSlug}`} className="text-brand-700 underline">
                  {topic?.title ?? c.topicSlug}
                </Link>{' '}
                ({c.variantLabel})
              </p>
              <p className="text-ink-700">
                Litsenziya:{' '}
                <a href={license.url} target="_blank" rel="noreferrer" className="text-brand-700 underline">
                  {license.label}
                </a>
              </p>
              <p className="text-ink-700">O‘zgartirishlar: {c.changes}</p>
              <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-700 underline">
                Asl manba <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
