import rawTopics from './topics.json';
import { topicSchema } from '../schemas';
import type { Topic } from '../types';
import { SUBJECTS } from './subjects';

/**
 * The 20 launch topics, migrated verbatim from legacy/index.html by
 * scripts/migrate-legacy.mjs. Validated at load time so malformed content
 * fails fast instead of breaking a lesson at runtime.
 */
export const TOPICS: Topic[] = topicSchema.array().parse(rawTopics);

export { SUBJECTS };

export function getTopicBySlug(slug: string): Topic | undefined {
  return TOPICS.find((t) => t.slug === slug);
}

export function getTopicsBySubject(subjectSlug: string): Topic[] {
  return TOPICS.filter((t) => t.subjectSlug === subjectSlug).sort((a, b) => a.order - b.order);
}

export function getSubjectBySlug(slug: string) {
  return SUBJECTS.find((s) => s.slug === slug);
}
