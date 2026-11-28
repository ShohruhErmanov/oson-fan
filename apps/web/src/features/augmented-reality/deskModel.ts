import * as THREE from 'three';
import { applyVisualState, prepareModel } from '@/features/viewer-3d/prepareModel';
import type { ArModel } from './arModel';

export function clampModelScale(value: number, limits: ArModel['scale']) {
  return Number.isFinite(value) ? THREE.MathUtils.clamp(value, limits.min, limits.max) : limits.initial;
}

export function createDeskModel(source: THREE.Group, config: ArModel, reducedMotion: boolean) {
  const prepared = prepareModel(source);
  const anchor = new THREE.Group();
  anchor.add(prepared.root);
  const parts = config.components.filter((part) => prepared.componentCenters.has(part.id));
  const visibleIds = new Set(parts.map((part) => part.id));
  const mayExplode = config.explodable && parts.length > 1;
  const offsets = new Map<string, THREE.Vector3>();
  const center = new THREE.Box3().setFromObject(prepared.root).getCenter(new THREE.Vector3());
  for (const part of parts) {
    offsets.set(part.id, prepared.componentCenters.get(part.id)!.clone().sub(center));
  }
  for (const mesh of prepared.meshes) {
    const offset = mesh.componentId ? offsets.get(mesh.componentId) : undefined;
    const parent = mesh.object.parent;
    mesh.explodeOffset.set(0, 0, 0);
    if (offset && parent && mayExplode) {
      mesh.explodeOffset.copy(parent.worldToLocal(offset.clone()).sub(parent.worldToLocal(new THREE.Vector3())));
    }
  }

  let scale = config.scale.initial;
  let yaw = 0;
  let selected: string | null = null;
  let highlightColor: THREE.Color | undefined;
  let separated = false;
  let separation = 0;
  let applied = -1;
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector3();
  const cameraPoint = new THREE.Vector3();
  const ndc = new THREE.Vector2();
  anchor.scale.setScalar(scale);

  function select(id: string | null) {
    selected = id && visibleIds.has(id) ? id : null;
    const part = parts.find((entry) => entry.id === selected);
    highlightColor = part ? new THREE.Color(part.color) : undefined;
    applied = -1;
    return selected;
  }

  function resetRotation() {
    yaw = anchor.rotation.y + Math.atan2(-Math.sin(anchor.rotation.y), Math.cos(anchor.rotation.y));
  }

  return {
    anchor, root: prepared.root, parts, mayExplode,
    getScale: () => scale,
    setScale(value: number) { return scale = clampModelScale(value, config.scale); },
    rotate(radians: number) { if (config.rotation && Number.isFinite(radians)) yaw += radians; },
    resetRotation,
    select,
    pick(x: number, y: number, camera: THREE.PerspectiveCamera) {
      ndc.set(x * 2 - 1, 1 - y * 2);
      ray.setFromCamera(ndc, camera);
      const objects = prepared.meshes.filter((mesh) => mesh.object.visible && mesh.componentId && visibleIds.has(mesh.componentId));
      const intersections = ray.intersectObjects(objects.map((mesh) => mesh.object), false);
      return select(objects.find((mesh) => mesh.object === intersections[0]?.object)?.componentId ?? null);
    },
    separate(value: boolean) { return separated = mayExplode && value; },
    reset() {
      scale = config.scale.initial;
      resetRotation();
      separated = false;
      select(null);
    },
    update(delta: number) {
      const approach = (value: number, target: number) => {
        const result = reducedMotion ? target : THREE.MathUtils.damp(value, target, 13, delta);
        return Math.abs(result - target) < 0.001 ? target : result;
      };
      anchor.scale.setScalar(approach(anchor.scale.x, scale));
      anchor.rotation.y = approach(anchor.rotation.y, yaw);
      separation = approach(separation, separated ? 1 : 0);
      if (applied !== separation) {
        applyVisualState(prepared, { selectedId: selected, hoveredId: null, transparent: false, explode: separation, highlightColor });
        applied = separation;
      }
    },
    labelPoint(id: string, camera: THREE.PerspectiveCamera) {
      const origin = prepared.componentCenters.get(id);
      if (!origin) return null;
      point.copy(origin).addScaledVector(offsets.get(id)!, separation * 0.9);
      anchor.localToWorld(point);
      if (cameraPoint.copy(point).applyMatrix4(camera.matrixWorldInverse).z >= 0) return null;
      point.project(camera);
      return point.z >= -1 && point.z <= 1 && Math.abs(point.x) < 0.92 && Math.abs(point.y) < 0.85
        ? { x: (point.x + 1) / 2, y: (1 - point.y) / 2 }
        : null;
    },
  };
}
