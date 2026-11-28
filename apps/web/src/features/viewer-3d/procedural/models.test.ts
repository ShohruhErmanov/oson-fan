import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TOPICS } from '@osonfan/shared';
import { buildModel, componentIdsOf, MODEL_TYPES, type ModelType } from './generators';
import { applyNetPose, buildNet, NET_MODEL_TYPES } from './nets';
import { applyVisualState, prepareModel } from '../prepareModel';

describe('procedural models', () => {
  it('has a generator for every topic model type', () => {
    for (const t of TOPICS) expect(MODEL_TYPES).toContain(t.model.type);
  });

  it('ships triangle meshes and lit materials that survive Quick Look export', () => {
    for (const topic of TOPICS) {
      const glb = readFileSync(resolve(__dirname, '../../../../public', `.${topic.model.url}`));
      const length = glb.readUInt32LE(12);
      const model = JSON.parse(glb.subarray(20, 20 + length).toString()) as {
        extensionsUsed?: string[];
        meshes: { primitives: { mode?: number }[] }[];
      };
      expect(model.extensionsUsed ?? [], topic.slug).not.toContain('KHR_materials_unlit');
      expect(model.meshes.every((mesh) => mesh.primitives.every(({ mode }) => (mode ?? 4) === 4)), topic.slug).toBe(true);
    }
  });

  it('exposes exactly the components the lesson content describes', () => {
    for (const t of TOPICS) {
      const ids = componentIdsOf(buildModel(t.model.type as ModelType));
      expect(ids.sort()).toEqual(t.components.map((c) => c.id).sort());
    }
  });

  it('builds a net with pivots for every topic flagged hasNet', () => {
    for (const t of TOPICS.filter((x) => x.model.hasNet)) {
      expect(NET_MODEL_TYPES).toContain(t.model.type);
      const net = buildNet(t.model.type as ModelType)!;
      expect(net.pivots.length).toBeGreaterThan(0);
      applyNetPose(net, 1);
      for (const p of net.pivots) expect(p.pivot.rotation[p.axis]).toBeCloseTo(p.open);
    }
  });
});

describe('prepareModel / applyVisualState', () => {
  const model = prepareModel(buildModel('cell'));

  it('maps meshes to components and computes label anchors', () => {
    expect(new Set(model.meshes.map((m) => m.componentId))).toEqual(new Set(['membrane', 'nucleus', 'mitochondria']));
    expect(model.componentCenters.get('nucleus')!.length()).toBeLessThan(0.01);
  });

  it('dims non-selected parts and highlights the selected one', () => {
    applyVisualState(model, { selectedId: 'nucleus', hoveredId: null, transparent: false, explode: 0 });
    const nucleus = model.meshes.find((m) => m.componentId === 'nucleus')!;
    const membrane = model.meshes.find((m) => m.componentId === 'membrane')!;
    expect((nucleus.object.material as THREE.MeshStandardMaterial).opacity).toBe(1);
    expect((membrane.object.material as THREE.MeshStandardMaterial).opacity).toBeLessThan(0.2);
  });

  it('explodes outer parts away from the centre and restores them', () => {
    const mito = model.meshes.find((m) => m.componentId === 'mitochondria')!;
    const before = mito.object.position.clone();
    applyVisualState(model, { selectedId: null, hoveredId: null, transparent: false, explode: 1 });
    expect(mito.object.position.distanceTo(before)).toBeGreaterThan(0.1);
    applyVisualState(model, { selectedId: null, hoveredId: null, transparent: false, explode: 0 });
    expect(mito.object.position.distanceTo(before)).toBeLessThan(1e-6);
  });
});
