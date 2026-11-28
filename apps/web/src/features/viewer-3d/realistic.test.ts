import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getTopicBySlug, REALISTIC_MODELS, TOPICS } from '@osonfan/shared';

const publicDir = resolve(__dirname, '../../../public');

/** Reads the JSON chunk of a GLB without three.js (enough to check tags and extensions). */
function glbJson(file: string): { nodes?: Array<{ extras?: { componentId?: string } }>; extensionsRequired?: string[] } {
  const b = readFileSync(file);
  expect(b.readUInt32LE(0)).toBe(0x46546c67); // "glTF"
  const len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
}

describe('realistic model variants', () => {
  const entries = Object.entries(REALISTIC_MODELS).flatMap(([slug, vs]) => vs.map((v) => ({ slug, v })));

  it('point at existing topics and existing files', () => {
    for (const { slug, v } of entries) {
      expect(getTopicBySlug(slug), slug).toBeDefined();
      expect(existsSync(resolve(publicDir, `.${v.url}`)), v.url).toBe(true);
    }
  });

  it('includes both cell variants and preserves the nine schematic-only topics', () => {
    expect(REALISTIC_MODELS['hayvon-hujayrasi']?.[0].url).toBe('/models/real/animal-cell.glb');
    expect(REALISTIC_MODELS['osimlik-hujayrasi']?.[0].url).toBe('/models/real/plant-cell.glb');
    expect(TOPICS.filter((topic) => !REALISTIC_MODELS[topic.slug]).map((topic) => topic.slug)).toEqual([
      'piramida', 'kesik-piramida', 'silindr', 'konus', 'shar-va-sfera', 'prizma', 'parallelepiped',
      'atom-tuzilishi', 'magnit-maydoni',
    ]);
  });

  it('carry complete attribution', () => {
    for (const { v } of entries) {
      expect(v.credits.length).toBeGreaterThan(0);
      for (const c of v.credits) {
        expect(c.title && c.author && c.changes).toBeTruthy();
        expect(c.sourceUrl).toMatch(/^https:\/\//);
      }
    }
  });

  it('tag only component ids that the lesson describes', () => {
    for (const { slug, v } of entries) {
      const known = new Set(getTopicBySlug(slug)!.components.map((c) => c.id));
      const tags = (glbJson(resolve(publicDir, `.${v.url}`)).nodes ?? []).map((n) => n.extras?.componentId).filter(Boolean);
      expect(tags.length, v.url).toBeGreaterThan(0);
      for (const t of tags) expect(known.has(t!), `${v.url}: ${t}`).toBe(true);
    }
  });

  it('ships the Draco decoder the compressed files need', () => {
    const needsDraco = entries.some(({ v }) => glbJson(resolve(publicDir, `.${v.url}`)).extensionsRequired?.includes('KHR_draco_mesh_compression'));
    if (needsDraco) {
      expect(existsSync(resolve(publicDir, 'draco/draco_decoder.wasm'))).toBe(true);
      expect(existsSync(resolve(publicDir, 'draco/draco_wasm_wrapper.js'))).toBe(true);
    }
  });
});
