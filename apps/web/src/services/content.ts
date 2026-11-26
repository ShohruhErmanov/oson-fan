import { useQuery } from '@tanstack/react-query';
import { SUBJECTS, TOPICS, getTopicBySlug, type Subject, type Topic } from '@osonfan/shared';

/**
 * Content access seam. Milestone 1 serves the migrated, validated content that
 * ships with the app (works offline and without the API). Phase 4 switches these
 * functions to the REST API (`GET /api/v1/topics/:slug`) without touching pages.
 */
export const contentService = {
  async listSubjects(): Promise<Subject[]> {
    return [...SUBJECTS].sort((a, b) => a.order - b.order);
  },
  async listTopics(): Promise<Topic[]> {
    return TOPICS.filter((t) => t.status === 'published').sort((a, b) => a.order - b.order);
  },
  async getTopic(slug: string): Promise<Topic | null> {
    const t = getTopicBySlug(slug);
    return t && t.status === 'published' ? t : null;
  },
};

export const useSubjects = () => useQuery({ queryKey: ['subjects'], queryFn: contentService.listSubjects, staleTime: Infinity });
export const useTopics = () => useQuery({ queryKey: ['topics'], queryFn: contentService.listTopics, staleTime: Infinity });
export const useTopic = (slug: string) =>
  useQuery({ queryKey: ['topic', slug], queryFn: () => contentService.getTopic(slug), staleTime: Infinity });
