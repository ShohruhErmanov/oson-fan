/**
 * Procedural educational models, ported from legacy/index.html (generateScienceGLB)
 * to modern Three.js. Geometry, proportions and colours are kept identical.
 *
 * What changed vs. legacy:
 * - Every selectable part lives in its own group tagged with
 *   `userData.componentId` (and name `cmp__<id>`), so the viewer can select,
 *   highlight, label and explode parts. Non-selectable structure uses `part__<id>`.
 * - These generators run at BUILD time (scripts/export-glb.ts) to produce static
 *   GLB files served over HTTPS. The legacy app generated blob: URLs at runtime,
 *   which native AR viewers (Android Scene Viewer) cannot open.
 *
 * Component ids must match packages/shared/scripts/migrate-legacy.mjs.
 */
import * as THREE from 'three';

export const MODEL_TYPES = [
  'pyramid', 'truncated_pyramid', 'cylinder', 'cone', 'sphere', 'prism', 'parallelepiped',
  'dna', 'cell', 'plant_cell', 'heart',
  'molecule_h2o', 'molecule_ch4', 'molecule_co2', 'nacl', 'benzene',
  'solar', 'atom', 'magnet', 'earth_layers',
] as const;
export type ModelType = (typeof MODEL_TYPES)[number];

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function group(parent: THREE.Object3D, kind: 'cmp' | 'part', id: string): THREE.Group {
  const g = new THREE.Group();
  g.name = `${kind}__${id}`;
  if (kind === 'cmp') g.userData.componentId = id;
  parent.add(g);
  return g;
}

// Shared geometry/material caches: identical parts reuse one buffer, which keeps
// exported GLB files small (the DNA and NaCl models contain hundreds of parts).
const segmentGeoms = new Map<number, THREE.CylinderGeometry>();
const basicMats = new Map<number, THREE.MeshBasicMaterial>();
const sphereGeoms = new Map<string, THREE.SphereGeometry>();

const basic = (color: number) => {
  let m = basicMats.get(color);
  if (!m) basicMats.set(color, (m = new THREE.MeshBasicMaterial({ color })));
  return m;
};

/** Cached full sphere geometry (partial spheres are created directly). */
const sphereGeom = (r: number, w: number, h: number) => {
  const key = `${r}|${w}|${h}`;
  let g = sphereGeoms.get(key);
  if (!g) sphereGeoms.set(key, (g = new THREE.SphereGeometry(r, w, h)));
  return g;
};

/** A cylinder between two points (unit-height geometry scaled to length, shared per radius). */
export function createSegment(p1: THREE.Vector3, p2: THREE.Vector3, radius: number, color: number): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  let geom = segmentGeoms.get(radius);
  if (!geom) segmentGeoms.set(radius, (geom = new THREE.CylinderGeometry(radius, radius, 1, 12)));
  const mesh = new THREE.Mesh(geom, basic(color));
  mesh.scale.set(1, dir.length(), 1);
  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize());
  return mesh;
}

const std = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, ...extra });
const glass = (color: number, opacity: number, roughness: number) =>
  std(color, { transparent: true, opacity, roughness });
const edges = (geom: THREE.BufferGeometry, color = 0x0f172a) =>
  new THREE.LineSegments(new THREE.EdgesGeometry(geom), new THREE.LineBasicMaterial({ color }));
const ring = (r: number, tube: number, color: number, radial = 12, tubular = 48, arc = Math.PI * 2) =>
  new THREE.Mesh(new THREE.TorusGeometry(r, tube, radial, tubular, arc), new THREE.MeshBasicMaterial({ color }));

type Builder = (root: THREE.Group) => void;

const builders: Record<ModelType, Builder> = {
  pyramid(root) {
    const R = 1.15, H = 1.75;
    const body = group(root, 'part', 'body');
    const geom = new THREE.ConeGeometry(R, H, 4);
    const mesh = new THREE.Mesh(geom, glass(0x2563eb, 0.45, 0.3));
    mesh.rotation.y = Math.PI / 4;
    const line = edges(geom);
    line.rotation.y = Math.PI / 4;
    body.add(mesh, line);
    const aHalf = R * Math.cos(Math.PI / 4);
    group(root, 'cmp', 'height').add(createSegment(V(0, -H / 2, 0), V(0, H / 2, 0), 0.025, 0xdc2626));
    group(root, 'cmp', 'apothem').add(createSegment(V(0, H / 2, 0), V(0, -H / 2, aHalf), 0.028, 0x16a34a));
    group(root, 'cmp', 'base_apothem').add(createSegment(V(0, -H / 2, 0), V(0, -H / 2, aHalf), 0.022, 0xeab308));
  },

  truncated_pyramid(root) {
    const R1 = 1.25, R2 = 0.65, H = 1.45;
    const body = group(root, 'part', 'body');
    const geom = new THREE.CylinderGeometry(R2, R1, H, 4);
    const mesh = new THREE.Mesh(geom, glass(0x7c3aed, 0.45, 0.3));
    mesh.rotation.y = Math.PI / 4;
    const line = edges(geom);
    line.rotation.y = Math.PI / 4;
    body.add(mesh, line);
    const a1 = R1 * Math.cos(Math.PI / 4);
    const a2 = R2 * Math.cos(Math.PI / 4);
    group(root, 'cmp', 'height').add(createSegment(V(0, -H / 2, 0), V(0, H / 2, 0), 0.025, 0xdc2626));
    group(root, 'cmp', 'apothem').add(createSegment(V(0, H / 2, a2), V(0, -H / 2, a1), 0.028, 0x16a34a));
    group(root, 'cmp', 'base_apothem').add(createSegment(V(0, -H / 2, 0), V(0, -H / 2, a1), 0.022, 0xeab308));
  },

  cylinder(root) {
    const R = 0.85, H = 1.75;
    const body = group(root, 'part', 'body');
    body.add(new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 36), glass(0x0284c7, 0.45, 0.25)));
    [H / 2, -H / 2].forEach((y) => {
      const r = ring(R, 0.018, 0x0f172a);
      r.rotation.x = Math.PI / 2;
      r.position.y = y;
      body.add(r);
    });
    group(root, 'cmp', 'height').add(createSegment(V(0, -H / 2, 0), V(0, H / 2, 0), 0.024, 0xdc2626));
    group(root, 'cmp', 'radius').add(createSegment(V(0, -H / 2, 0), V(R, -H / 2, 0), 0.024, 0xeab308));
    group(root, 'cmp', 'generatrix').add(createSegment(V(R, -H / 2, 0), V(R, H / 2, 0), 0.026, 0x16a34a));
  },

  cone(root) {
    const R = 0.95, H = 1.8;
    const body = group(root, 'part', 'body');
    body.add(new THREE.Mesh(new THREE.ConeGeometry(R, H, 36), glass(0xd97706, 0.45, 0.25)));
    const base = ring(R, 0.018, 0x0f172a);
    base.rotation.x = Math.PI / 2;
    base.position.y = -H / 2;
    body.add(base);
    group(root, 'cmp', 'height').add(createSegment(V(0, -H / 2, 0), V(0, H / 2, 0), 0.024, 0xdc2626));
    group(root, 'cmp', 'radius').add(createSegment(V(0, -H / 2, 0), V(R, -H / 2, 0), 0.024, 0x1d4ed8));
    group(root, 'cmp', 'generatrix').add(createSegment(V(0, H / 2, 0), V(R, -H / 2, 0), 0.026, 0x16a34a));
  },

  sphere(root) {
    const R = 1.15;
    group(root, 'part', 'body').add(new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), glass(0x059669, 0.42, 0.2)));
    const gc = ring(R, 0.02, 0x1e3a8a, 16, 64);
    gc.rotation.x = Math.PI / 2;
    group(root, 'cmp', 'great_circle').add(gc);
    group(root, 'cmp', 'radius').add(createSegment(V(0, 0, 0), V(R, 0, 0), 0.026, 0xeab308));
    group(root, 'cmp', 'diameter').add(createSegment(V(0, -R, 0), V(0, R, 0), 0.022, 0xdc2626));
  },

  prism(root) {
    const R = 1.0, H = 1.75;
    const geom = new THREE.CylinderGeometry(R, R, H, 3);
    group(root, 'part', 'body').add(new THREE.Mesh(geom, glass(0x0d9488, 0.45, 0.3)), edges(geom));
    group(root, 'cmp', 'height').add(createSegment(V(0, -H / 2, 0), V(0, H / 2, 0), 0.025, 0xdc2626));
    group(root, 'cmp', 'lateral_edge').add(createSegment(V(0, -H / 2, R), V(0, H / 2, R), 0.028, 0x16a34a));
    const x3 = R * Math.sin(Math.PI / 3);
    const z3 = -R * Math.cos(Math.PI / 3);
    group(root, 'cmp', 'base_side').add(createSegment(V(-x3, -H / 2, z3), V(x3, -H / 2, z3), 0.025, 0xeab308));
  },

  parallelepiped(root) {
    const a = 1.6, b = 1.25, c = 1.05;
    const geom = new THREE.BoxGeometry(a, b, c);
    group(root, 'part', 'body').add(new THREE.Mesh(geom, glass(0x4f46e5, 0.42, 0.25)), edges(geom));
    group(root, 'cmp', 'space_diagonal').add(createSegment(V(-a / 2, -b / 2, -c / 2), V(a / 2, b / 2, c / 2), 0.026, 0xdc2626));
    group(root, 'cmp', 'base_diagonal').add(createSegment(V(-a / 2, -b / 2, -c / 2), V(a / 2, -b / 2, c / 2), 0.022, 0xeab308));
    group(root, 'cmp', 'height').add(createSegment(V(a / 2, -b / 2, c / 2), V(a / 2, b / 2, c / 2), 0.026, 0x16a34a));
  },

  dna(root) {
    const backbone = group(root, 'cmp', 'backbone');
    const bases = {
      adenine: group(root, 'cmp', 'adenine'),
      thymine: group(root, 'cmp', 'thymine'),
      guanine: group(root, 'cmp', 'guanine'),
      cytosine: group(root, 'cmp', 'cytosine'),
    };
    const matBackbone = std(0x475569, { roughness: 0.3 });
    let prev1: THREE.Vector3 | null = null;
    let prev2: THREE.Vector3 | null = null;
    for (let i = -9; i <= 9; i++) {
      const y = i * 0.15;
      const angle = i * 0.48;
      const p1 = V(Math.cos(angle) * 0.72, y, Math.sin(angle) * 0.72);
      const p2 = V(-Math.cos(angle) * 0.72, y, -Math.sin(angle) * 0.72);
      for (const p of [p1, p2]) {
        const node = new THREE.Mesh(sphereGeom(0.085, 16, 16), matBackbone);
        node.position.copy(p);
        backbone.add(node);
      }
      if (prev1 && prev2) {
        backbone.add(createSegment(prev1, p1, 0.035, 0x64748b), createSegment(prev2, p2, 0.035, 0x64748b));
      }
      prev1 = p1;
      prev2 = p2;
      const mid = V(0, y, 0);
      const isAT = Math.abs(i) % 2 === 0;
      (isAT ? bases.adenine : bases.guanine).add(createSegment(p1, mid, 0.038, isAT ? 0x16a34a : 0x2563eb));
      (isAT ? bases.thymine : bases.cytosine).add(createSegment(mid, p2, 0.038, isAT ? 0xeab308 : 0xdc2626));
    }
  },

  cell(root) {
    group(root, 'cmp', 'membrane').add(new THREE.Mesh(sphereGeom(1.25, 32, 24), glass(0x10b981, 0.35, 0.2)));
    group(root, 'cmp', 'nucleus').add(new THREE.Mesh(sphereGeom(0.45, 24, 24), std(0x7c3aed, { roughness: 0.3 })));
    const mito = group(root, 'cmp', 'mitochondria');
    const mitoMat = std(0xf97316);
    [[0.65, 0.4, 0.3], [-0.7, -0.35, 0.4], [0.2, -0.75, -0.45], [-0.45, 0.6, -0.4]].forEach((p, idx) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 12), mitoMat);
      m.position.set(p[0], p[1], p[2]);
      m.rotation.set(idx, idx * 0.7, 0.5);
      mito.add(m);
    });
  },

  plant_cell(root) {
    const wallGeom = new THREE.BoxGeometry(2.1, 1.45, 1.45);
    group(root, 'cmp', 'cell_wall').add(new THREE.Mesh(wallGeom, glass(0x15803d, 0.32, 0.4)), edges(wallGeom, 0x14532d));
    const vacuole = new THREE.Mesh(sphereGeom(0.55, 24, 24), std(0x38bdf8, { transparent: true, opacity: 0.75 }));
    vacuole.scale.set(1.35, 0.85, 0.85);
    vacuole.position.set(-0.15, 0, 0);
    group(root, 'cmp', 'vacuole').add(vacuole);
    const nucleus = new THREE.Mesh(sphereGeom(0.3, 20, 20), std(0x7c3aed));
    nucleus.position.set(0.68, 0.25, 0.2);
    group(root, 'cmp', 'nucleus').add(nucleus);
    const chloro = group(root, 'cmp', 'chloroplasts');
    const chloroMat = std(0x22c55e);
    [[0.65, -0.35, -0.3], [-0.72, 0.42, 0.35], [-0.68, -0.4, -0.32], [0.1, 0.5, -0.42], [0.2, -0.5, 0.4]].forEach((p, idx) => {
      const ch = new THREE.Mesh(sphereGeom(0.14, 16, 16), chloroMat);
      ch.scale.set(1.5, 0.8, 0.8);
      ch.position.set(p[0], p[1], p[2]);
      ch.rotation.y = idx;
      chloro.add(ch);
    });
  },

  heart(root) {
    const right = new THREE.Mesh(sphereGeom(0.75, 24, 24), std(0x2563eb, { roughness: 0.35 }));
    right.scale.set(0.85, 1.25, 0.85);
    right.position.set(-0.32, -0.1, 0);
    right.rotation.z = -0.22;
    group(root, 'cmp', 'right_side').add(right);
    const left = new THREE.Mesh(sphereGeom(0.82, 24, 24), std(0xdc2626, { roughness: 0.35 }));
    left.scale.set(0.9, 1.35, 0.9);
    left.position.set(0.32, -0.12, 0.05);
    left.rotation.z = 0.22;
    group(root, 'cmp', 'left_side').add(left);
    const aorta = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.14, 16, 32, Math.PI * 1.15), std(0x991b1b));
    aorta.position.set(0.15, 0.82, 0);
    group(root, 'cmp', 'aorta').add(aorta);
    // Legacy model also includes a vein ("kovak vena va o'pka tomiri") that has no legend entry.
    const vena = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.85, 16), std(0x1d4ed8));
    vena.position.set(-0.48, 0.78, -0.1);
    group(root, 'part', 'vena').add(vena);
  },

  molecule_h2o(root) {
    group(root, 'cmp', 'oxygen').add(new THREE.Mesh(sphereGeom(0.55, 32, 32), std(0xdc2626, { roughness: 0.2 })));
    const hydrogen = group(root, 'cmp', 'hydrogen');
    const bond = group(root, 'cmp', 'bond');
    const hMat = std(0xf8fafc, { roughness: 0.2 });
    const halfAngle = (104.5 / 2) * (Math.PI / 180);
    const dist = 1.15;
    [-1, 1].forEach((dir) => {
      const hx = dir * Math.sin(halfAngle) * dist;
      const hy = -Math.cos(halfAngle) * dist;
      const h = new THREE.Mesh(sphereGeom(0.32, 24, 24), hMat);
      h.position.set(hx, hy, 0);
      hydrogen.add(h);
      bond.add(createSegment(V(0, 0, 0), V(hx, hy, 0), 0.065, 0x64748b));
    });
  },

  molecule_ch4(root) {
    group(root, 'cmp', 'carbon').add(new THREE.Mesh(sphereGeom(0.5, 32, 32), std(0x1e293b, { roughness: 0.3 })));
    const hydrogen = group(root, 'cmp', 'hydrogen');
    const bonds = group(root, 'part', 'bonds');
    const hMat = std(0xf8fafc, { roughness: 0.2 });
    [V(0, 1, 0), V(0.9428, -0.3333, 0), V(-0.4714, -0.3333, 0.8165), V(-0.4714, -0.3333, -0.8165)].forEach((d) => {
      const pos = d.clone().multiplyScalar(1.2);
      const h = new THREE.Mesh(sphereGeom(0.28, 24, 24), hMat);
      h.position.copy(pos);
      hydrogen.add(h);
      bonds.add(createSegment(V(0, 0, 0), pos, 0.06, 0x64748b));
    });
  },

  molecule_co2(root) {
    group(root, 'cmp', 'carbon').add(new THREE.Mesh(sphereGeom(0.48, 32, 32), std(0x1e293b)));
    const oxygen = group(root, 'cmp', 'oxygen');
    const bonds = group(root, 'cmp', 'double_bond');
    const oMat = std(0xdc2626);
    [-1.25, 1.25].forEach((x) => {
      const o = new THREE.Mesh(sphereGeom(0.42, 24, 24), oMat);
      o.position.set(x, 0, 0);
      oxygen.add(o);
      [-0.08, 0.08].forEach((z) => bonds.add(createSegment(V(0, 0, z), V(x, 0, z), 0.045, 0x64748b)));
    });
  },

  nacl(root) {
    const na = group(root, 'cmp', 'sodium');
    const cl = group(root, 'cmp', 'chloride');
    const lattice = group(root, 'part', 'lattice');
    const naMat = std(0x7c3aed, { roughness: 0.25 });
    const clMat = std(0x16a34a, { roughness: 0.25 });
    const s = 0.72;
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const isNa = Math.abs(x + y + z) % 2 === 0;
          const ion = new THREE.Mesh(sphereGeom(isNa ? 0.16 : 0.24, 20, 20), isNa ? naMat : clMat);
          ion.position.set(x * s, y * s, z * s);
          (isNa ? na : cl).add(ion);
          const p = V(x * s, y * s, z * s);
          if (x < 1) lattice.add(createSegment(p, V((x + 1) * s, y * s, z * s), 0.018, 0x94a3b8));
          if (y < 1) lattice.add(createSegment(p, V(x * s, (y + 1) * s, z * s), 0.018, 0x94a3b8));
          if (z < 1) lattice.add(createSegment(p, V(x * s, y * s, (z + 1) * s), 0.018, 0x94a3b8));
        }
      }
    }
  },

  benzene(root) {
    const carbon = group(root, 'cmp', 'carbon');
    const hydrogen = group(root, 'cmp', 'hydrogen');
    const bonds = group(root, 'part', 'bonds');
    const cMat = std(0x1e293b);
    const hMat = std(0xf8fafc);
    const rC = 0.85, rH = 1.48;
    const cPos: THREE.Vector3[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3;
      const c = V(Math.cos(ang) * rC, 0, Math.sin(ang) * rC);
      cPos.push(c);
      const cAtom = new THREE.Mesh(sphereGeom(0.24, 24, 24), cMat);
      cAtom.position.copy(c);
      carbon.add(cAtom);
      const h = V(Math.cos(ang) * rH, 0, Math.sin(ang) * rH);
      const hAtom = new THREE.Mesh(sphereGeom(0.16, 20, 20), hMat);
      hAtom.position.copy(h);
      hydrogen.add(hAtom);
      bonds.add(createSegment(c, h, 0.04, 0x64748b));
    }
    for (let i = 0; i < 6; i++) bonds.add(createSegment(cPos[i], cPos[(i + 1) % 6], 0.05, 0x475569));
    const pi = ring(0.55, 0.025, 0x2563eb);
    pi.rotation.x = Math.PI / 2;
    group(root, 'cmp', 'pi_ring').add(pi);
  },

  solar(root) {
    group(root, 'cmp', 'sun').add(new THREE.Mesh(sphereGeom(0.45, 32, 32), new THREE.MeshBasicMaterial({ color: 0xf59e0b })));
    const orbits = group(root, 'part', 'orbits');
    const inner = group(root, 'cmp', 'inner_planets');
    const outer = group(root, 'cmp', 'outer_giants');
    [
      { r: 0.85, size: 0.11, color: 0x3b82f6, angle: 0.5, target: inner },
      { r: 1.25, size: 0.15, color: 0xef4444, angle: 2.3, target: inner },
      { r: 1.65, size: 0.22, color: 0xd97706, angle: 4.1, target: outer },
    ].forEach((p) => {
      const o = ring(p.r, 0.012, 0x94a3b8, 8, 64);
      o.rotation.x = Math.PI / 2;
      orbits.add(o);
      const planet = new THREE.Mesh(new THREE.SphereGeometry(p.size, 24, 24), std(p.color));
      planet.position.set(Math.cos(p.angle) * p.r, 0, Math.sin(p.angle) * p.r);
      p.target.add(planet);
    });
  },

  atom(root) {
    const protons = group(root, 'cmp', 'proton');
    const neutrons = group(root, 'cmp', 'neutron');
    const electrons = group(root, 'cmp', 'electron');
    const orbits = group(root, 'part', 'orbits');
    const pMat = std(0xdc2626);
    const nMat = std(0x64748b);
    const eMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
    [[0.12, 0.1, 0], [-0.12, -0.1, 0.05], [0, 0.12, -0.12], [0.1, -0.12, -0.08], [-0.1, 0.08, 0.12], [0, -0.05, 0.14]].forEach((o, idx) => {
      const n = new THREE.Mesh(sphereGeom(0.15, 16, 16), idx % 2 === 0 ? pMat : nMat);
      n.position.set(o[0], o[1], o[2]);
      (idx % 2 === 0 ? protons : neutrons).add(n);
    });
    [[0.5, 0.2, 0], [-0.5, 0.4, 0.3], [0.1, -0.6, -0.4]].forEach((t, idx) => {
      const r = 1.25;
      // Orbit ring and its electrons share the same tilt; keep the tilt per group.
      const orbitTilt = new THREE.Group();
      orbitTilt.rotation.set(t[0], t[1], t[2]);
      orbitTilt.add(ring(r, 0.014, 0x94a3b8, 10, 64));
      orbits.add(orbitTilt);
      const eTilt = new THREE.Group();
      eTilt.rotation.set(t[0], t[1], t[2]);
      for (const sign of [1, -1]) {
        const e = new THREE.Mesh(sphereGeom(0.08, 16, 16), eMat);
        e.position.set(sign * r * Math.cos(idx), sign * r * Math.sin(idx), 0);
        eTilt.add(e);
      }
      electrons.add(eTilt);
    });
  },

  magnet(root) {
    const north = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.45), std(0x2563eb));
    north.position.set(-0.475, 0, 0);
    group(root, 'cmp', 'north').add(north);
    const south = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.45, 0.45), std(0xdc2626));
    south.position.set(0.475, 0, 0);
    group(root, 'cmp', 'south').add(south);
    const field = group(root, 'cmp', 'field_lines');
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((rotX) => {
      const loop = ring(0.95, 0.015, 0x16a34a, 8, 48, Math.PI);
      loop.scale.set(1.15, 0.75, 1);
      loop.rotation.x = rotX;
      field.add(loop);
    });
  },

  earth_layers(root) {
    const phiLen = Math.PI * 1.5; // a quarter is cut away to show the interior
    group(root, 'cmp', 'inner_core').add(new THREE.Mesh(sphereGeom(0.42, 32, 24), std(0xfef08a, { roughness: 0.2 })));
    group(root, 'cmp', 'outer_core').add(new THREE.Mesh(new THREE.SphereGeometry(0.75, 32, 24, 0, phiLen), std(0xf97316, { side: THREE.DoubleSide })));
    group(root, 'cmp', 'mantle').add(new THREE.Mesh(new THREE.SphereGeometry(1.18, 32, 24, 0, phiLen), std(0xb91c1c, { side: THREE.DoubleSide })));
    const crust = group(root, 'cmp', 'crust');
    crust.add(new THREE.Mesh(new THREE.SphereGeometry(1.32, 32, 24, 0, phiLen), std(0x0284c7, { side: THREE.DoubleSide, roughness: 0.4 })));
    crust.add(new THREE.Mesh(new THREE.SphereGeometry(1.33, 20, 16, 0.4, 1.4, 0.5, 1.1), std(0x16a34a)));
  },
};

export function buildModel(type: ModelType): THREE.Group {
  const root = new THREE.Group();
  root.name = `model__${type}`;
  builders[type](root);
  return root;
}

/** Ids of selectable components a generated model exposes (for consistency tests). */
export function componentIdsOf(model: THREE.Object3D): string[] {
  const ids: string[] = [];
  model.traverse((o) => {
    if (typeof o.userData.componentId === 'string') ids.push(o.userData.componentId);
  });
  return ids;
}
