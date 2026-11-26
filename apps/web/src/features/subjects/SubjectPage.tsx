import { useParams } from 'react-router';
import { getSubjectBySlug, getTopicsBySubject } from '@osonfan/shared';
import { SubjectIcon } from '@/components/SubjectIcon';
import { NotFoundPage } from '@/app/NotFoundPage';
import { useProgressStore } from '@/stores/progressStore';
import { TopicCard } from './TopicCard';

export function SubjectPage() {
  const { subjectSlug = '' } = useParams();
  const subject = getSubjectBySlug(subjectSlug);
  const hasPassed = useProgressStore((s) => s.hasPassed);
  useProgressStore((s) => s.attempts);
  if (!subject) return <NotFoundPage message="Bunday fan topilmadi." />;
  const topics = getTopicsBySubject(subject.slug).filter((t) => t.status === 'published');

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center gap-4">
        <span className="grid size-12 place-items-center rounded-2xl" style={{ background: `${subject.color}14`, color: subject.color }}>
          <SubjectIcon name={subject.icon} className="size-6" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold">{subject.name}</h1>
          <p className="text-sm text-ink-500">{subject.description}</p>
        </div>
      </div>
      {topics.length === 0 ? (
        <p className="text-sm text-ink-500">Bu fan bo‘yicha mavzular hali qo‘shilmagan.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topics.map((t) => (
            <li key={t.slug}>
              <TopicCard topic={t} subject={subject} passed={hasPassed(t.slug)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
