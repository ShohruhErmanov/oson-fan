import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera } from 'three';
import { createDeskModel, clampModelScale } from './deskModel';
import type { ArModel } from './arModel';

const config: ArModel = {
  id: 'sample',
  glb: '/models/heart.glb',
  scale: { min: 0.25, initial: 1, max: 2 },
  rotation: true,
  explodable: true,
  components: [
    { id: 'aorta', name: 'Aorta', description: null, color: '#ff0000' },
    { id: 'right', name: 'O‘ng qism', description: null, color: '#0000ff' },
    { id: 'missing', name: 'Belgilanmagan', description: null, color: '#999999' },
  ],
};

function sample() {
  const scene = new Group();
  const geometry = new BoxGeometry(0.2, 0.2, 0.2);
  const material = new MeshStandardMaterial({ emissiveIntensity: 0.35 });
  for (const [name, x] of [['cmp__aorta', -0.2], ['cmp__right', 0.2]] as const) {
    const group = new Group();
    group.name = name;
    group.position.x = x;
    group.add(new Mesh(geometry, material), new Mesh(geometry, material));
    group.children[1].position.y = 0.15;
    scene.add(group);
  }
  return scene;
}

describe('WebXR model interaction', () => {
  it('clamps scale, preserves the anchor and supports a complete rotation and reset', () => {
    const model = createDeskModel(sample(), config, true);
    model.anchor.position.set(1, -0.6, -2);
    expect(clampModelScale(NaN, config.scale)).toBe(1);
    expect(model.setScale(-3)).toBe(0.25);
    expect(model.setScale(3)).toBe(2);
    model.rotate(2 * Math.PI);
    model.update(0.016);
    expect(model.anchor.scale.toArray()).toEqual([2, 2, 2]);
    expect(model.anchor.rotation.y).toBeCloseTo(Math.PI * 2);
    expect(model.anchor.position.toArray()).toEqual([1, -0.6, -2]);
    model.reset();
    model.update(0.016);
    expect(model.getScale()).toBe(1);
    expect(Math.cos(model.anchor.rotation.y)).toBeCloseTo(1);
    expect(Math.sin(model.anchor.rotation.y)).toBeCloseTo(0);
  });

  it('highlights declared components, separates tagged pieces as groups and restores them', () => {
    const model = createDeskModel(sample(), config, true);
    const [aorta, right] = model.root.children;
    expect(model.parts.map(({ id }) => id)).toEqual(['aorta', 'right']);
    expect(model.select('missing')).toBeNull();
    expect(model.select('aorta')).toBe('aorta');
    expect(model.separate(true)).toBe(true);
    model.update(0.016);
    expect(aorta.children[0].position.x).toBeLessThan(0);
    expect(aorta.children[0].position.x).toBeCloseTo(aorta.children[1].position.x);
    expect(right.children[0].position.x).toBeGreaterThan(0);
    expect((right.children[0] as Mesh).material).toMatchObject({ opacity: 0.12 });
    model.reset();
    model.update(0.016);
    expect(aorta.children[0].position.toArray()).toEqual([0, 0, 0]);
    expect((right.children[0] as Mesh).material).toMatchObject({ opacity: 1, emissiveIntensity: 0.35 });
  });

  it('projects labels from the component position and ray-picks it at that point', () => {
    const model = createDeskModel(sample(), config, true);
    const camera = new PerspectiveCamera(60, 1, 0.01, 20);
    camera.position.z = 1.5;
    camera.updateMatrixWorld(true);
    model.anchor.updateMatrixWorld(true);
    const aorta = model.labelPoint('aorta', camera)!;
    expect(aorta.x).toBeLessThan(0.5);
    expect(model.pick(aorta.x, aorta.y, camera)).toBe('aorta');
    expect(model.labelPoint('missing', camera)).toBeNull();
  });

  it('suppresses exploded view on an unsupported variant', () => {
    const model = createDeskModel(sample(), { ...config, explodable: false }, false);
    expect(model.mayExplode).toBe(false);
    expect(model.separate(true)).toBe(false);
    model.update(0.016);
    expect(model.root.children[0].children[0].position.x).toBe(0);
  });
});
