import { create } from 'zustand';

export type ViewerMode = 'model' | 'net';

interface ViewerState {
  selectedId: string | null;
  hoveredId: string | null;
  transparent: boolean;
  explode: number;
  explodeOpen: boolean;
  labels: boolean;
  autoRotate: boolean;
  mode: ViewerMode;
  /** Target unfold amount 0..1; the scene animates towards it. */
  netTarget: number;
  /** Incremented to ask the scene to re-fit the camera. */
  fitToken: number;
  select: (id: string | null) => void;
  hover: (id: string | null) => void;
  toggleTransparent: () => void;
  setExplode: (v: number) => void;
  toggleExplodePanel: () => void;
  toggleLabels: () => void;
  toggleAutoRotate: () => void;
  setMode: (m: ViewerMode) => void;
  setNetTarget: (v: number) => void;
  resetCamera: () => void;
  resetForTopic: () => void;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const initial = () => ({
  selectedId: null,
  hoveredId: null,
  transparent: false,
  explode: 0,
  explodeOpen: false,
  labels: false,
  autoRotate: !prefersReducedMotion(),
  mode: 'model' as ViewerMode,
  netTarget: 0,
});

export const useViewerStore = create<ViewerState>((set) => ({
  ...initial(),
  fitToken: 0,
  select: (id) => set((s) => ({ selectedId: s.selectedId === id ? null : id, autoRotate: id ? false : s.autoRotate })),
  hover: (id) => set({ hoveredId: id }),
  toggleTransparent: () => set((s) => ({ transparent: !s.transparent })),
  setExplode: (v) => set({ explode: Math.min(1, Math.max(0, v)) }),
  toggleExplodePanel: () => set((s) => ({ explodeOpen: !s.explodeOpen, explode: s.explodeOpen ? 0 : s.explode })),
  toggleLabels: () => set((s) => ({ labels: !s.labels })),
  toggleAutoRotate: () => set((s) => ({ autoRotate: !s.autoRotate })),
  setMode: (mode) => set((s) => ({ mode, netTarget: mode === 'net' ? 1 : 0, selectedId: null, explodeOpen: false, explode: 0, fitToken: s.fitToken + 1 })),
  setNetTarget: (v) => set({ netTarget: Math.min(1, Math.max(0, v)) }),
  resetCamera: () => set((s) => ({ fitToken: s.fitToken + 1 })),
  resetForTopic: () => set((s) => ({ ...initial(), fitToken: s.fitToken + 1 })),
}));
