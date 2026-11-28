import { openSync, readSync, closeSync } from 'node:fs';
import { resolve } from 'node:path';
import { arModelSchema, TOPICS } from '@osonfan/shared';
import { expect, it } from 'vitest';
import { modelOptions } from '@/features/viewer-3d/variants';
import { resolveArModel } from './arModel';

function header(path: string) {
  const fd = openSync(resolve(__dirname, '../../../public', `.${path}`), 'r');
  try {
    const data = Buffer.alloc(4);
    readSync(fd, data, 0, data.length, 0);
    return data;
  } finally {
    closeSync(fd);
  }
}

it('resolves validated metadata and served formats for every published variant', () => {
  for (const topic of TOPICS) {
    for (const option of modelOptions(topic)) {
      const config = resolveArModel(topic, option);
      expect(config, `${topic.slug}/${option.id}`).not.toBeNull();
      expect(config!.components).toEqual(topic.components);
      expect(header(config!.glb).toString()).toBe('glTF');
      expect([...header(config!.usdz!)]).toEqual([80, 75, 3, 4]);
    }
  }
});

it('rejects non-public assets, backwards limits and duplicate component IDs', () => {
  const config = resolveArModel(TOPICS[0], modelOptions(TOPICS[0])[0])!;
  expect(arModelSchema.safeParse({ ...config, usdz: 'blob:https://osonfan.uz/model' }).success).toBe(false);
  expect(arModelSchema.safeParse({ ...config, scale: { min: 2, initial: 1, max: 3 } }).success).toBe(false);
  expect(arModelSchema.safeParse({ ...config, components: [config.components[0], config.components[0]] }).success).toBe(false);
});
