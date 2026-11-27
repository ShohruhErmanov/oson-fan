/**
 * Molecules, crystal and DNA built from published scientific coordinates (not hand-made shapes):
 *  - PubChem 3D conformers (NCBI, public domain): water CID 962, methane 297, CO2 280, benzene 241
 *    → assets-src/science/{h2o,ch4,co2,benzene}.sdf
 *  - RCSB PDB entry 1BNA (Drew–Dickerson B-DNA dodecamer, X-ray, CC0) → assets-src/science/1bna.pdb
 *  - NaCl rock-salt lattice, a = 5.64 Å; Shannon ionic radii Na⁺ 1.02 Å, Cl⁻ 1.81 Å.
 * Ball-and-stick rendering with glossy materials; colours follow the lesson legend (CPK-like).
 */
import { readFileSync } from 'node:fs';
import { Document, type Material, type Node } from '@gltf-transform/core';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { finalizeAndWrite, sourcePath } from './common';

interface Atom {
  el: string;
  p: THREE.Vector3;
  component: string | null;
}
interface Bond {
  a: number;
  b: number;
  order: number;
}
type Result = { bytes: number; triangles: number };

/** Ball radius (Å) ≈ 0.3 × van der Waals radius, the usual ball-and-stick proportion. */
const BALL: Record<string, number> = { H: 0.33, C: 0.5, N: 0.47, O: 0.46, P: 0.54 };
const ELEMENT_COLOR: Record<string, string> = { H: '#f1f5f9', C: '#1e293b', O: '#dc2626', N: '#2563eb', P: '#f59e0b' };

/** Collects transformed parts and merges them into one mesh per (component, material): few draw calls. */
class Builder {
  readonly doc = new Document();
  private readonly buffer = this.doc.createBuffer();
  private readonly scene = this.doc.createScene('model');
  private readonly parts = new Map<string, { component: string | null; material: Material; geos: THREE.BufferGeometry[] }>();
  private readonly mats = new Map<string, Material>();

  constructor(private readonly detail = 32) {}

  material(hex: string, opts: { roughness?: number; alpha?: number } = {}): Material {
    const key = [hex, opts.roughness ?? 0.32, opts.alpha ?? 1].join('|');
    let m = this.mats.get(key);
    if (!m) {
      const c = new THREE.Color(hex); // three converts the sRGB hex to linear, as glTF factors expect
      m = this.doc.createMaterial(key).setBaseColorFactor([c.r, c.g, c.b, opts.alpha ?? 1]).setRoughnessFactor(opts.roughness ?? 0.32).setMetallicFactor(0);
      if ((opts.alpha ?? 1) < 1) m.setAlphaMode('BLEND');
      this.mats.set(key, m);
    }
    return m;
  }

  add(component: string | null, material: Material, geo: THREE.BufferGeometry) {
    const key = `${component ?? 'part'}|${material.getName()}`;
    let p = this.parts.get(key);
    if (!p) this.parts.set(key, (p = { component, material, geos: [] }));
    p.geos.push(geo);
  }

  sphere(component: string | null, center: THREE.Vector3, r: number, color: string) {
    const g = new THREE.SphereGeometry(r, this.detail, Math.max(8, this.detail / 2));
    g.translate(center.x, center.y, center.z);
    this.add(component, this.material(color), g);
  }

  /** Cylinder between two points. */
  stick(component: string | null, a: THREE.Vector3, b: THREE.Vector3, r: number, color: string) {
    const dir = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r, r, dir.length(), Math.max(10, this.detail / 2), 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
    const mid = a.clone().add(b).multiplyScalar(0.5);
    g.translate(mid.x, mid.y, mid.z);
    this.add(component, this.material(color, { roughness: 0.38 }), g);
  }

  /** One node per lesson component (tagged for the viewer), one merged mesh per material. */
  build(): Document {
    const groups = new Map<string, Node>();
    for (const [key, p] of this.parts) {
      const gKey = p.component ?? 'part';
      let g = groups.get(gKey);
      if (!g) {
        g = this.doc.createNode(p.component ? `cmp__${p.component}` : 'part__structure');
        if (p.component) g.setExtras({ componentId: p.component });
        this.scene.addChild(g);
        groups.set(gKey, g);
      }
      const geo = mergeGeometries(p.geos, false);
      if (!geo) throw new Error(`could not merge ${key}`);
      const acc = (a: THREE.BufferAttribute) => this.doc.createAccessor().setType('VEC3').setArray(new Float32Array(a.array)).setBuffer(this.buffer);
      const prim = this.doc
        .createPrimitive()
        .setAttribute('POSITION', acc(geo.getAttribute('position') as THREE.BufferAttribute))
        .setAttribute('NORMAL', acc(geo.getAttribute('normal') as THREE.BufferAttribute))
        .setIndices(this.doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(geo.getIndex()!.array)).setBuffer(this.buffer))
        .setMaterial(p.material);
      g.addChild(this.doc.createNode(key).setMesh(this.doc.createMesh(key).addPrimitive(prim)));
    }
    return this.doc;
  }
}

function readSdf(file: string): { atoms: Atom[]; bonds: Bond[] } {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  const na = parseInt(lines[3].slice(0, 3), 10);
  const nb = parseInt(lines[3].slice(3, 6), 10);
  const atoms = lines.slice(4, 4 + na).map((l) => {
    const [x, y, z, el] = l.trim().split(/\s+/);
    return { el, p: new THREE.Vector3(+x, +y, +z), component: null as string | null };
  });
  const bonds = lines.slice(4 + na, 4 + na + nb).map((l) => ({ a: parseInt(l.slice(0, 3), 10) - 1, b: parseInt(l.slice(3, 6), 10) - 1, order: parseInt(l.slice(6, 9), 10) }));
  return { atoms, bonds };
}

/** Draws bonds; double bonds as two parallel sticks offset in the molecule's plane. */
function drawBonds(b: Builder, atoms: Atom[], bonds: Bond[], component: string | null, color: string) {
  const centroid = atoms.reduce((s, a) => s.add(a.p), new THREE.Vector3()).multiplyScalar(1 / atoms.length);
  for (const bond of bonds) {
    const A = atoms[bond.a].p;
    const B = atoms[bond.b].p;
    if (bond.order < 2) {
      b.stick(component, A, B, 0.11, color);
      continue;
    }
    const axis = B.clone().sub(A).normalize();
    let side = A.clone().add(B).multiplyScalar(0.5).sub(centroid);
    side.sub(axis.clone().multiplyScalar(side.dot(axis)));
    if (side.lengthSq() < 1e-6) side = new THREE.Vector3(0, 0, 1).cross(axis);
    if (side.lengthSq() < 1e-6) side = new THREE.Vector3(0, 1, 0).cross(axis);
    side.normalize().multiplyScalar(0.12);
    b.stick(component, A.clone().add(side), B.clone().add(side), 0.075, color);
    b.stick(component, A.clone().sub(side), B.clone().sub(side), 0.075, color);
  }
}

async function molecule(
  sdf: string,
  out: string,
  componentOf: (el: string) => string | null,
  bondComponent: string | null,
  extra?: (b: Builder, atoms: Atom[]) => void,
): Promise<Result | null> {
  const file = sourcePath(`science/${sdf}`);
  if (!file) return null;
  const { atoms, bonds } = readSdf(file);
  const b = new Builder(48);
  for (const a of atoms) b.sphere(componentOf(a.el), a.p, BALL[a.el] ?? 0.45, ELEMENT_COLOR[a.el] ?? '#94a3b8');
  drawBonds(b, atoms, bonds, bondComponent, '#94a3b8');
  extra?.(b, atoms);
  return finalizeAndWrite(b.build(), out, { maxTriangles: 400_000, maxTextureSize: 1024, sizeM: 0.2 });
}

export async function buildMolecules(): Promise<Record<string, Result | null>> {
  const byElement = (map: Record<string, string>) => (el: string) => map[el] ?? null;
  return {
    'water.glb': await molecule('h2o.sdf', 'water.glb', byElement({ O: 'oxygen', H: 'hydrogen' }), 'bond'),
    'methane.glb': await molecule('ch4.sdf', 'methane.glb', byElement({ C: 'carbon', H: 'hydrogen' }), null),
    'carbon-dioxide.glb': await molecule('co2.sdf', 'carbon-dioxide.glb', byElement({ C: 'carbon', O: 'oxygen' }), 'double_bond'),
    'benzene.glb': await molecule('benzene.sdf', 'benzene.glb', byElement({ C: 'carbon', H: 'hydrogen' }), null, (b, atoms) => {
      // Delocalised π-electron cloud: two translucent rings above and below the carbon ring (standard depiction).
      const carbons = atoms.filter((a) => a.el === 'C');
      const c = carbons.reduce((s, a) => s.add(a.p), new THREE.Vector3()).multiplyScalar(1 / carbons.length);
      const normal = carbons[1].p.clone().sub(carbons[0].p).cross(carbons[2].p.clone().sub(carbons[0].p)).normalize();
      const ringR = carbons[0].p.distanceTo(c);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      for (const s of [1, -1]) {
        const g = new THREE.TorusGeometry(ringR, 0.28, 16, 64);
        g.applyQuaternion(q);
        const p = c.clone().add(normal.clone().multiplyScalar(0.75 * s));
        g.translate(p.x, p.y, p.z);
        b.add('pi_ring', b.material('#2563eb', { alpha: 0.42, roughness: 0.2 }), g);
      }
    }),
  };
}

export async function buildNaCl(): Promise<Result | null> {
  const a = 5.64; // Å, rock-salt lattice constant
  const half = a / 2;
  const n = 4; // 4×4×4 ions
  const b = new Builder(32);
  const pos = (i: number, j: number, k: number) => new THREE.Vector3((i - (n - 1) / 2) * half, (j - (n - 1) / 2) * half, (k - (n - 1) / 2) * half);
  // Ionic radii shown at 45 % (at full Shannon size the ions touch and hide the lattice).
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      for (let k = 0; k < n; k++) {
        const na = (i + j + k) % 2 === 0;
        b.sphere(na ? 'sodium' : 'chloride', pos(i, j, k), (na ? 1.02 : 1.81) * 0.45, na ? '#7c3aed' : '#16a34a');
        if (i + 1 < n) b.stick(null, pos(i, j, k), pos(i + 1, j, k), 0.06, '#cbd5e1');
        if (j + 1 < n) b.stick(null, pos(i, j, k), pos(i, j + 1, k), 0.06, '#cbd5e1');
        if (k + 1 < n) b.stick(null, pos(i, j, k), pos(i, j, k + 1), 0.06, '#cbd5e1');
      }
  return finalizeAndWrite(b.build(), 'nacl.glb', { maxTriangles: 400_000, maxTextureSize: 1024, sizeM: 0.24 });
}

const BACKBONE = new Set(['P', 'OP1', 'OP2', 'OP3', 'O1P', 'O2P', "O5'", "C5'", "C4'", "O4'", "C3'", "O3'", "C2'", "C1'"]);
const BASE_COMPONENT: Record<string, string> = { DA: 'adenine', DT: 'thymine', DG: 'guanine', DC: 'cytosine' };
const DNA_COLOR: Record<string, string> = { backbone: '#64748b', adenine: '#16a34a', thymine: '#eab308', guanine: '#2563eb', cytosine: '#dc2626' };

export async function buildDna(): Promise<Result | null> {
  const file = sourcePath('science/1bna.pdb');
  if (!file) return null;
  const atoms: Atom[] = [];
  for (const l of readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!l.startsWith('ATOM')) continue;
    const name = l.slice(12, 16).trim();
    const res = l.slice(17, 20).trim();
    const el = (l.slice(76, 78).trim() || name[0]).toUpperCase();
    const component = BACKBONE.has(name) ? 'backbone' : (BASE_COMPONENT[res] ?? null);
    atoms.push({ el, p: new THREE.Vector3(+l.slice(30, 38), +l.slice(38, 46), +l.slice(46, 54)), component });
  }
  // Orient the helix axis (principal axis of the atom cloud, by power iteration) vertically.
  const c = atoms.reduce((s, a) => s.add(a.p), new THREE.Vector3()).multiplyScalar(1 / atoms.length);
  let axis = new THREE.Vector3(0.3, 0.5, 0.8).normalize();
  for (let it = 0; it < 50; it++) {
    const next = new THREE.Vector3();
    for (const a of atoms) {
      const d = a.p.clone().sub(c);
      next.addScaledVector(d, d.dot(axis));
    }
    axis = next.normalize();
  }
  const q = new THREE.Quaternion().setFromUnitVectors(axis, new THREE.Vector3(0, 1, 0));
  for (const a of atoms) a.p.sub(c).applyQuaternion(q);

  const b = new Builder(16);
  for (const a of atoms) b.sphere(a.component, a.p, a.component === 'backbone' ? 0.42 : 0.36, DNA_COLOR[a.component ?? 'backbone']);
  // Covalent bonds by distance (X-ray files list no bonds for standard residues); heavy atoms only, < 1.9 Å.
  for (let i = 0; i < atoms.length; i++)
    for (let j = i + 1; j < atoms.length; j++) {
      if (atoms[i].p.distanceTo(atoms[j].p) > 1.9) continue;
      const comp = atoms[i].component === atoms[j].component ? atoms[i].component : 'backbone';
      b.stick(comp, atoms[i].p, atoms[j].p, 0.16, DNA_COLOR[comp ?? 'backbone']);
    }
  return finalizeAndWrite(b.build(), 'dna.glb', { maxTriangles: 600_000, maxTextureSize: 1024, sizeM: 0.3 });
}
