import { Link } from 'react-router';
import { CheckCircle2, ChevronRight } from 'lucide-react';
import type { Subject, Topic } from '@osonfan/shared';
import { SubjectIcon } from '@/components/SubjectIcon';

export function TopicCard({ topic, subject, passed }: { topic: Topic; subject?: Subject; passed: boolean }) {
  return (
    <Link
      to={`/t/${topic.slug}`}
      className="group flex items-center gap-4 rounded-card border border-line bg-surface p-4 shadow-card transition-shadow hover:shadow-raised"
    >
      <span
        className="grid size-11 shrink-0 place-items-center rounded-xl"
        style={{ background: `${subject?.color ?? '#2557e0'}14`, color: subject?.color }}
      >
        <SubjectIcon name={subject?.icon ?? 'shapes'} className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-medium leading-snug text-ink-950">{topic.title}</span>
        <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-500">
          {subject?.name} · {topic.grade}-sinf
          {passed && (
            <span className="inline-flex items-center gap-1 text-success-600">
              <CheckCircle2 className="size-3.5" aria-hidden /> o‘zlashtirilgan
            </span>
          )}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-300 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
