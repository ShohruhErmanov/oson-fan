import { ExternalLink } from 'lucide-react';
import { LICENSES, type Topic } from '@osonfan/shared';
import { useActiveModel } from './variants';

/** Attribution for the model on screen (required by CC BY; shown, not hidden in a menu). */
export function ModelCredits({ topic }: { topic: Topic }) {
  const { active } = useActiveModel(topic);
  if (active.credits.length === 0) return null;
  return (
    <div className="space-y-1 px-1 text-xs leading-relaxed text-ink-500">
      {active.credits.map((c) => {
        const license = LICENSES[c.license];
        return (
          <p key={c.sourceUrl}>
            3D model: «{c.title}» — {c.author} ·{' '}
            <a href={license.url} target="_blank" rel="noreferrer" className="underline hover:text-ink-900">
              {license.label}
            </a>{' '}
            ·{' '}
            <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline hover:text-ink-900">
              manba <ExternalLink className="size-3" aria-hidden />
            </a>
            <span className="block">O‘zgartirishlar: {c.changes}</span>
          </p>
        );
      })}
    </div>
  );
}
