import * as THREE from 'three';

/**
 * Turns a loaded glTF scene into an interactive model:
 * - deep clone with per-mesh material clones (so highlighting one part never
 *   changes another part that shared a material),
 * - each mesh knows the component it belongs to (`userData.componentId` on an ancestor),
 * - precomputed explode offsets and component centres (for labels).
 * Works for procedural models and for any uploaded GLB whose nodes carry
 * `componentId` extras or `cmp__<id>` names.
 */
export interface PreparedMesh {
  object: THREE.Mesh | THREE.LineSegments;
  componentId: string | null;
  basePosition: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  base: { opacity: number; transparent: boolean; color: THREE.Color; emissive: THREE.Color | null; emissiveIntensity: number; depthWrite: boolean };
}

export interface PreparedModel {
  root: THREE.Object3D;
  meshes: PreparedMesh[];
  componentCenters: Map<string, THREE.Vector3>;
  radius: number;
}

export function componentIdOf(obj: THREE.Object3D | null): string | null {
  for (let o = obj; o; o = o.parent) {
    if (typeof o.userData?.componentId === 'string') return o.userData.componentId;
    if (o.name.startsWith('cmp__')) return o.name.slice(5);
  }
  return null;
}

export function prepareModel(source: THREE.Object3D): PreparedModel {
  const root = source.clone(true);
  root.updateMatrixWorld(true);

  const modelBox = new THREE.Box3().setFromObject(root);
  const modelCenter = modelBox.getCenter(new THREE.Vector3());
  const radius = Math.max(modelBox.getSize(new THREE.Vector3()).length() / 2, 1e-3);

  const meshes: PreparedMesh[] = [];
  const componentBoxes = new Map<string, THREE.Box3>();

  root.traverse((o) => {
    const isMesh = (o as THREE.Mesh).isMesh;
    const isLine = (o as THREE.LineSegments).isLine;
    if (!isMesh && !isLine) return;
    const obj = o as THREE.Mesh | THREE.LineSegments;
    // Lines would capture clicks across a wide threshold; only meshes are pickable.
    if (isLine) obj.raycast = () => {};

    const mat = (Array.isArray(obj.material) ? obj.material[0] : obj.material).clone() as THREE.MeshStandardMaterial;
    obj.material = mat;

    const componentId = componentIdOf(obj);
    const box = new THREE.Box3().setFromObject(obj);
    const center = box.getCenter(new THREE.Vector3());
    if (componentId) {
      const cb = componentBoxes.get(componentId);
      if (cb) cb.union(box);
      else componentBoxes.set(componentId, box.clone());
    }

    // Offset (in parent space) that moves this part away from the model centre by its own distance.
    const parent = obj.parent ?? root;
    const dirWorld = center.clone().sub(modelCenter);
    const a = parent.worldToLocal(center.clone());
    const b = parent.worldToLocal(center.clone().add(dirWorld));
    const explodeOffset = b.sub(a);

    meshes.push({
      object: obj,
      componentId,
      basePosition: obj.position.clone(),
      explodeOffset,
      base: {
        opacity: mat.opacity ?? 1,
        transparent: Boolean(mat.transparent),
        color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
        emissive: mat.emissive ? mat.emissive.clone() : null,
        emissiveIntensity: mat.emissiveIntensity ?? 1,
        depthWrite: mat.depthWrite,
      },
    });
  });

  const componentCenters = new Map<string, THREE.Vector3>();
  componentBoxes.forEach((box, id) => componentCenters.set(id, box.getCenter(new THREE.Vector3())));
  return { root, meshes, componentCenters, radius };
}

const WHITE = new THREE.Color(0xffffff);

export interface VisualState {
  selectedId: string | null;
  hoveredId: string | null;
  transparent: boolean;
  explode: number;
  highlightColor?: THREE.Color;
}

/** Applies selection / hover / transparency / explode to a prepared model. Cheap; call on state change. */
export function applyVisualState(model: PreparedModel, s: VisualState): void {
  for (const m of model.meshes) {
    const mat = m.object.material as THREE.MeshStandardMaterial;
    const isSelected = s.selectedId !== null && m.componentId === s.selectedId;
    const isHovered = s.hoveredId !== null && m.componentId === s.hoveredId;

    let opacity = m.base.opacity;
    if (s.transparent) opacity *= 0.35;
    if (s.selectedId !== null && !isSelected) opacity = Math.min(opacity, 0.12);

    const transparent = m.base.transparent || opacity < 1;
    if (mat.transparent !== transparent) {
      mat.transparent = transparent;
      mat.needsUpdate = true;
    }
    mat.opacity = opacity;
    mat.depthWrite = m.base.depthWrite && opacity >= 0.99;

    if (m.base.emissive && mat.emissive) {
      // Selected parts glow in their own colour (a red chamber stays red); the rest fade out.
      mat.emissive.copy(isSelected || isHovered ? s.highlightColor ?? m.base.color : m.base.emissive);
      // Textured (realistic) materials get a lighter tint so the surface detail stays visible.
      const tint = mat.map ? 0.5 : 1;
      mat.emissiveIntensity = isSelected ? 0.45 * tint : isHovered ? 0.35 * tint : m.base.emissiveIntensity;
    } else if (mat.color) {
      mat.color.copy(m.base.color);
      if (isSelected || isHovered) mat.color.lerp(WHITE, 0.25);
    }

    m.object.position.copy(m.basePosition).addScaledVector(m.explodeOffset, s.explode * 0.9);
  }
}
