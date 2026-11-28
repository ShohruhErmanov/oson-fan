import { COMPONENT_NOTES } from './component-notes';
import rawTopics from './topics.json';
import { topicSchema } from '../schemas';
import type { Topic } from '../types';
import { SUBJECTS } from './subjects';

// The migrated data stays intact when the legacy extraction script is rerun.
export const TOPICS: Topic[] = topicSchema.array().parse(rawTopics.map((topic) => ({
  ...topic,
  components: topic.components.map((component) => ({
    ...component,
    description: ('description' in component ? component.description : undefined)
      ?? COMPONENT_NOTES[topic.slug]?.[component.id],
  })),
})));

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
