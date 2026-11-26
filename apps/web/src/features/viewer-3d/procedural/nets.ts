/**
 * Unfolding ("yoyilma" / net) animations for geometric solids, ported from
 * legacy/index.html (initNetViewer). Dimensions and colours are unchanged.
 *
 * Fixes vs. legacy:
 * - Legacy created a new WebGLRenderer on every toggle and never disposed it
 *   (WebGL context leak). Here the net is plain scene content rendered by the
 *   single shared viewer canvas, and geometries/materials are disposable.
 * - Legacy mixed two pivot formats; they are normalised to one.
 *
 * Known limitation (inherited): the cone net uses an approximate fold
 * (factor 1.15) rather than an exact developable-surface solution.
 */
import * as THREE from 'three';
import { createSegment, type ModelType } from './generators';

export interface NetPivot {
  pivot: THREE.Object3D;
  axis: 'x' | 'y';
  closed: number;
  open: number;
}

export interface NetModel {
  root: THREE.Group;
  pivots: NetPivot[];
}

export const NET_MODEL_TYPES: ModelType[] = ['pyramid', 'truncated_pyramid', 'cylinder', 'cone', 'prism', 'parallelepiped'];

const edgeMat = () => new THREE.LineBasicMaterial({ color: 0x0f172a });
const faceMat = (color: number, opacity: number) =>
  new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity });
const outline = (g: THREE.BufferGeometry) => new THREE.LineSegments(new THREE.EdgesGeometry(g), edgeMat());

export function applyNetPose(net: NetModel, t: number): void {
  for (const p of net.pivots) {
    p.pivot.rotation[p.axis] = p.closed + (p.open - p.closed) * t;
  }
}

export function buildNet(type: ModelType): NetModel | null {
  const root = new THREE.Group();
  const pivots: NetPivot[] = [];
  const grid = new THREE.GridHelper(6, 12, 0x94a3b8, 0xcbd5e1);
  grid.position.y = -0.75;
  root.add(grid);
  const baseY = -0.74;

  const addX = (pivot: THREE.Object3D, closed: number, open: number) => {
    pivot.rotation.x = closed;
    pivots.push({ pivot, axis: 'x', closed, open });
  };

  switch (type) {
    case 'pyramid': {
      const a = 1.4, h = 1.45, r = a / 2;
      const l = Math.sqrt(h * h + r * r);
      const baseAngle = Math.atan2(h, r);
      const base = new THREE.Mesh(new THREE.PlaneGeometry(a, a), faceMat(0x1e40af, 0.85));
      base.rotation.x = -Math.PI / 2;
      base.position.y = baseY;
      root.add(base);
      const tri = new THREE.Shape();
      tri.moveTo(-a / 2, 0); tri.lineTo(a / 2, 0); tri.lineTo(0, l); tri.closePath();
      const triGeom = new THREE.ShapeGeometry(tri);
      const sideMat = faceMat(0x3b82f6, 0.78);
      [[0, r, 0], [r, 0, Math.PI / 2], [0, -r, Math.PI], [-r, 0, -Math.PI / 2]].forEach(([x, z, rotY]) => {
        const holder = new THREE.Group();
        holder.position.set(x, baseY, z);
        holder.rotation.y = rotY;
        const pivot = new THREE.Group();
        pivot.add(new THREE.Mesh(triGeom, sideMat), outline(triGeom), createSegment(new THREE.Vector3(0, 0, 0.005), new THREE.Vector3(0, l, 0.005), 0.018, 0x16a34a));
        addX(pivot, -(Math.PI / 2 - baseAngle), Math.PI / 2);
        holder.add(pivot);
        root.add(holder);
      });
      break;
    }

    case 'truncated_pyramid': {
      const a1 = 1.5, a2 = 0.8, h = 1.2;
      const dr = (a1 - a2) / 2;
      const l = Math.sqrt(h * h + dr * dr);
      const baseAngle = Math.atan2(h, dr);
      const baseMat = faceMat(0x5b21b6, 0.85);
      const base = new THREE.Mesh(new THREE.PlaneGeometry(a1, a1), baseMat);
      base.rotation.x = -Math.PI / 2;
      base.position.y = baseY;
      root.add(base);
      const trap = new THREE.Shape();
      trap.moveTo(-a1 / 2, 0); trap.lineTo(a1 / 2, 0); trap.lineTo(a2 / 2, l); trap.lineTo(-a2 / 2, l); trap.closePath();
      const trapGeom = new THREE.ShapeGeometry(trap);
      const sideMat = faceMat(0x8b5cf6, 0.78);
      [
        { x: 0, z: a1 / 2, rotY: 0, top: true },
        { x: a1 / 2, z: 0, rotY: Math.PI / 2, top: false },
        { x: 0, z: -a1 / 2, rotY: Math.PI, top: false },
        { x: -a1 / 2, z: 0, rotY: -Math.PI / 2, top: false },
      ].forEach((s) => {
        const holder = new THREE.Group();
        holder.position.set(s.x, baseY, s.z);
        holder.rotation.y = s.rotY;
        const pivot = new THREE.Group();
        pivot.add(new THREE.Mesh(trapGeom, sideMat), outline(trapGeom), createSegment(new THREE.Vector3(0, 0, 0.005), new THREE.Vector3(0, l, 0.005), 0.018, 0x16a34a));
        if (s.top) {
          const topPivot = new THREE.Group();
          topPivot.position.set(0, l, 0);
          const sq = new THREE.Shape();
          sq.moveTo(-a2 / 2, 0); sq.lineTo(a2 / 2, 0); sq.lineTo(a2 / 2, a2); sq.lineTo(-a2 / 2, a2); sq.closePath();
          const topGeom = new THREE.ShapeGeometry(sq);
          topPivot.add(new THREE.Mesh(topGeom, baseMat), outline(topGeom));
          pivot.add(topPivot);
          addX(topPivot, -(Math.PI - baseAngle), 0);
        }
        addX(pivot, -(Math.PI / 2 - baseAngle), Math.PI / 2);
        holder.add(pivot);
        root.add(holder);
      });
      break;
    }

    case 'cylinder': {
      const R = 0.65, H = 1.45, segs = 28;
      const segWidth = (2 * Math.PI * R) / segs;
      const sideMat = faceMat(0x0284c7, 0.78);
      const capMat = faceMat(0x0369a1, 0.85);
      const center = new THREE.Group();
      center.position.set(0, baseY + H / 2, -R);
      root.add(center);
      center.add(new THREE.Mesh(new THREE.PlaneGeometry(segWidth, H), sideMat));
      const step = (2 * Math.PI) / segs;
      const stripGeom = new THREE.PlaneGeometry(segWidth * 1.02, H);
      [-1, 1].forEach((dir) => {
        let parent: THREE.Object3D = center;
        for (let i = 0; i < segs / 2; i++) {
          const pivot = new THREE.Group();
          pivot.position.set(dir * (i === 0 ? segWidth / 2 : segWidth), 0, 0);
          pivot.rotation.y = dir * step;
          const strip = new THREE.Mesh(stripGeom, sideMat);
          strip.position.set(dir * (segWidth / 2), 0, 0);
          pivot.add(strip);
          parent.add(pivot);
          pivots.push({ pivot, axis: 'y', closed: dir * step, open: 0 });
          parent = pivot;
        }
      });
      const circle = new THREE.CircleGeometry(R, 36);
      const bot = new THREE.Group();
      bot.position.set(0, -H / 2, 0);
      const botCircle = new THREE.Mesh(circle, capMat);
      botCircle.position.set(0, R, 0);
      bot.add(botCircle);
      center.add(bot);
      addX(bot, Math.PI / 2, Math.PI);
      const top = new THREE.Group();
      top.position.set(0, H / 2, 0);
      const topCircle = new THREE.Mesh(circle, capMat);
      topCircle.position.set(0, -R, 0);
      top.add(topCircle);
      center.add(top);
      addX(top, -Math.PI / 2, 0);
      break;
    }

    case 'cone': {
      const R = 0.75, H = 1.55, L = Math.sqrt(R * R + H * H), segs = 28;
      const arcStep = (2 * Math.PI * R) / segs;
      const sideMat = faceMat(0xd97706, 0.78);
      const capMat = faceMat(0xb45309, 0.85);
      const sec = new THREE.Shape();
      sec.moveTo(0, 0); sec.lineTo(-arcStep / 2, -L); sec.lineTo(arcStep / 2, -L); sec.closePath();
      const secGeom = new THREE.ShapeGeometry(sec);
      const apex = new THREE.Group();
      apex.position.set(0, baseY + H, 0);
      root.add(apex);
      const tilt = Math.asin(R / L);
      const centerPivot = new THREE.Group();
      centerPivot.add(new THREE.Mesh(secGeom, sideMat));
      apex.add(centerPivot);
      addX(centerPivot, -tilt, -Math.PI / 2 + 0.15);
      const flatStep = arcStep / L;
      const closedStep = (2 * Math.PI) / segs;
      [-1, 1].forEach((dir) => {
        let parent: THREE.Object3D = centerPivot;
        for (let i = 0; i < segs / 2; i++) {
          const p = new THREE.Group();
          p.rotation.z = dir * (flatStep / 2);
          const hinge = new THREE.Group();
          const foldClosed = dir * (closedStep - flatStep) * 1.15;
          hinge.rotation.y = foldClosed;
          const inner = new THREE.Group();
          inner.rotation.z = dir * (flatStep / 2);
          inner.add(new THREE.Mesh(secGeom, sideMat));
          hinge.add(inner);
          p.add(hinge);
          parent.add(p);
          pivots.push({ pivot: hinge, axis: 'y', closed: foldClosed, open: 0 });
          parent = inner;
        }
      });
      const basePivot = new THREE.Group();
      basePivot.position.set(0, -L, 0);
      const baseCircle = new THREE.Mesh(new THREE.CircleGeometry(R, 36), capMat);
      baseCircle.position.set(0, -R, 0);
      basePivot.add(baseCircle);
      centerPivot.add(basePivot);
      addX(basePivot, -(Math.PI / 2 - tilt), 0);
      break;
    }

    case 'prism': {
      const a = 1.35, h = 1.45;
      const triH = (a * Math.sqrt(3)) / 2;
      const rIn = triH / 3;
      const tri = new THREE.Shape();
      tri.moveTo(-a / 2, 0); tri.lineTo(a / 2, 0); tri.lineTo(0, triH); tri.closePath();
      const triGeom = new THREE.ShapeGeometry(tri);
      const baseMat = faceMat(0x0f766e, 0.85);
      const sideMat = faceMat(0x14b8a6, 0.78);
      const bot = new THREE.Mesh(triGeom, baseMat);
      bot.rotation.x = -Math.PI / 2;
      bot.position.set(0, baseY, rIn);
      root.add(bot);
      const rectGeom = new THREE.PlaneGeometry(a, h);
      [
        { x: 0, z: rIn, rotY: 0, top: true },
        { x: a / 4, z: rIn - triH / 2, rotY: (2 * Math.PI) / 3, top: false },
        { x: -a / 4, z: rIn - triH / 2, rotY: -(2 * Math.PI) / 3, top: false },
      ].forEach((s) => {
        const holder = new THREE.Group();
        holder.position.set(s.x, baseY, s.z);
        holder.rotation.y = s.rotY;
        const pivot = new THREE.Group();
        const face = new THREE.Mesh(rectGeom, sideMat);
        face.position.set(0, h / 2, 0);
        const wire = outline(rectGeom);
        wire.position.set(0, h / 2, 0);
        pivot.add(face, wire);
        if (s.top) {
          const topPivot = new THREE.Group();
          topPivot.position.set(0, h, 0);
          topPivot.add(new THREE.Mesh(triGeom, baseMat), outline(triGeom));
          pivot.add(topPivot);
          addX(topPivot, -Math.PI / 2, 0);
        }
        addX(pivot, 0, Math.PI / 2);
        holder.add(pivot);
        root.add(holder);
      });
      break;
    }

    case 'parallelepiped': {
      const a = 1.35, b = 1.15, c = 0.95;
      const baseMat = faceMat(0x3730a3, 0.85);
      const sideMat = faceMat(0x6366f1, 0.78);
      const bot = new THREE.Mesh(new THREE.PlaneGeometry(a, c), baseMat);
      bot.rotation.x = -Math.PI / 2;
      bot.position.y = baseY;
      root.add(bot);
      [
        { x: 0, z: c / 2, rotY: 0, w: a, top: true },
        { x: 0, z: -c / 2, rotY: Math.PI, w: a, top: false },
        { x: a / 2, z: 0, rotY: Math.PI / 2, w: c, top: false },
        { x: -a / 2, z: 0, rotY: -Math.PI / 2, w: c, top: false },
      ].forEach((s) => {
        const holder = new THREE.Group();
        holder.position.set(s.x, baseY, s.z);
        holder.rotation.y = s.rotY;
        const pivot = new THREE.Group();
        const g = new THREE.PlaneGeometry(s.w, b);
        const face = new THREE.Mesh(g, sideMat);
        face.position.set(0, b / 2, 0);
        const wire = outline(g);
        wire.position.set(0, b / 2, 0);
        pivot.add(face, wire);
        if (s.top) {
          const topPivot = new THREE.Group();
          topPivot.position.set(0, b, 0);
          const tg = new THREE.PlaneGeometry(a, c);
          const tMesh = new THREE.Mesh(tg, baseMat);
          tMesh.position.set(0, c / 2, 0);
          const tWire = outline(tg);
          tWire.position.set(0, c / 2, 0);
          topPivot.add(tMesh, tWire);
          pivot.add(topPivot);
          addX(topPivot, -Math.PI / 2, 0);
        }
        addX(pivot, 0, Math.PI / 2);
        holder.add(pivot);
        root.add(holder);
      });
      break;
    }

    default:
      return null;
  }

  return { root, pivots };
}

/** Frees GPU memory for a net that is no longer displayed. */
export function disposeObject(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    mesh.geometry?.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else mat?.dispose();
  });
}
