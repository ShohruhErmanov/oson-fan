import { getRealisticVariants, type ModelCredit, type Topic } from '@osonfan/shared';
import { useViewerStore } from './viewerStore';

export const SCHEMATIC_ID = 'sxema';

export interface ModelOption {
  id: string;
  label: string;
  url: string;
  explodable: boolean;
  /** The procedural model: its colours match the lesson legend and it may have a net. */
  schematic: boolean;
  credits: readonly ModelCredit[];
}

/** Realistic variants first (shown by default), then the schematic procedural model. */
export function modelOptions(topic: Topic): ModelOption[] {
  return [
    ...getRealisticVariants(topic.slug).map((v) => ({ ...v, schematic: false })),
    { id: SCHEMATIC_ID, label: 'Sxema', url: topic.model.url, explodable: topic.model.explodable, schematic: true, credits: [] },
  ];
}

export function useActiveModel(topic: Topic): { options: ModelOption[]; active: ModelOption } {
  const variantId = useViewerStore((s) => s.variantId);
  const options = modelOptions(topic);
  return { options, active: options.find((o) => o.id === variantId) ?? options[0] };
}
