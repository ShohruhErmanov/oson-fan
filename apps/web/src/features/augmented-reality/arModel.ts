import { arModelSchema, type Topic } from '@osonfan/shared';
import type { ModelOption } from '@/features/viewer-3d/variants';

export type ArModel = ReturnType<typeof arModelSchema.parse>;

const scaleByTopic: Record<string, ArModel['scale']> = {
  'quyosh-sistemasi': { min: 0.25, initial: 1, max: 2 },
};

export function resolveArModel(topic: Topic, variant: ModelOption): ArModel | null {
  const result = arModelSchema.safeParse({
    id: `${topic.slug}/${variant.id}`,
    glb: variant.url,
    usdz: variant.url.replace(/\.glb$/, '.usdz'),
    scale: scaleByTopic[topic.slug] ?? { min: 0.25, initial: 1, max: 3 },
    rotation: true,
    explodable: variant.explodable,
    components: topic.components,
  });
  return result.success ? result.data : null;
}

export async function verifyNativeAsset(url: string, usdz: boolean, signal: AbortSignal) {
  const response = await fetch(url, { headers: { Range: 'bytes=0-3' }, signal });
  const reader = response.body?.getReader();
  try {
    if (!response.ok || !reader) throw new Error('AR asset unavailable');
    const expected = usdz ? [80, 75, 3, 4] : [103, 108, 84, 70];
    const header: number[] = [];
    while (header.length < expected.length) {
      const chunk = await reader.read();
      if (chunk.done) break;
      header.push(...chunk.value.subarray(0, expected.length - header.length));
    }
    if (!expected.every((byte, i) => byte === header[i])) throw new Error('Invalid AR asset');
  } finally {
    await reader?.cancel().catch(() => {});
  }
}
