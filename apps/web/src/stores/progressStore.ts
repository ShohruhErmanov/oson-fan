import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface LocalAttempt {
  topicSlug: string;
  scorePercent: number;
  correctCount: number;
  total: number;
  durationSeconds: number;
  xp: number;
  at: string;
}

interface ProgressState {
  attempts: LocalAttempt[];
  favorites: string[];
  addAttempt: (a: LocalAttempt) => void;
  toggleFavorite: (slug: string) => void;
  hasPassed: (slug: string) => boolean;
  clear: () => void;
}

/**
 * Guest progress, stored only on this device (localStorage). No personal data.
 * When accounts are connected (phase 3/8) these records are offered for upload.
 */
export const useProgressStore = create<ProgressState>()(
  persist(
    (set, get) => ({
      attempts: [],
      favorites: [],
      addAttempt: (a) => set((s) => ({ attempts: [a, ...s.attempts].slice(0, 500) })),
      toggleFavorite: (slug) =>
        set((s) => ({ favorites: s.favorites.includes(slug) ? s.favorites.filter((f) => f !== slug) : [...s.favorites, slug] })),
      hasPassed: (slug) => get().attempts.some((a) => a.topicSlug === slug && a.scorePercent >= 70),
      clear: () => set({ attempts: [], favorites: [] }),
    }),
    { name: 'osonfan-progress-v1', version: 1 },
  ),
);

export function totalXp(attempts: LocalAttempt[]): number {
  return attempts.reduce((sum, a) => sum + a.xp, 0);
}
