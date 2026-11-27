/**
 * Anatomical human heart assembled from BodyParts3D meshes (real human body data,
 * © The Database Center for Life Science, CC BY 4.0 — https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html).
 *
 * Only the needed entries are pulled out of the official archives (HTTP range requests), see
 * fetch-bodyparts3d.sh:
 *   assets-src/bodyparts3d/     ← partof_BP3D_4.0_obj_99.zip  (chamber cavities, aortic valve, pulmonary trunk)
 *   assets-src/bodyparts3d-v3/  ← BodyParts3D_3.0_obj_95.zip  (wall of heart, valves, coronary vessels, great vessels)
 * Both releases share one coordinate system (millimetres, z up, -y anterior).
 *
 * Realism, all derived from the real geometry (no invented shapes):
 *  - great vessels (aortic arch branches, pulmonary arteries and veins, venae cavae, brachiocephalic veins)
 *    are clipped to a sphere around the heart, giving the short stubs seen in anatomy specimens;
 *  - epicardial fat: wall vertices close to the real coronary vessels are tinted fat-yellow (vertex colours),
 *    as in a real heart where coronary vessels run in fat-filled grooves;
 *  - clear-coated tissue materials for the moist surface look.
 * Chambers, valves and papillary muscles are inside and appear in "Shaffof" mode or when a part is selected.
 */
import { readFileSync } from 'node:fs';
import { Document, type Material, type Node } from '@gltf-transform/core';
import { KHRMaterialsClearcoat } from '@gltf-transform/extensions';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { finalizeAndWrite, sourcePath } from './common';

type Component = 'left_side' | 'right_side' | 'aorta' | null;

interface Part {
  file: string;
  name: string;
  component: Component;
  material: keyof typeof MATERIALS;
  /** Clip radius (mm) around the heart centre, for vessels that continue into the body. */
  clip?: number;
}

/** Linear-space colours. clearcoat = moist surface. */
const MATERIALS = {
  myocardium: { color: [1, 1, 1], roughness: 0.55, clearcoat: 0.55, vertexColors: true },
  coronaryArtery: { color: [0.62, 0.05, 0.04], roughness: 0.35, clearcoat: 0.6 },
  cardiacVein: { color: [0.1, 0.09, 0.32], roughness: 0.35, clearcoat: 0.6 },
  aorta: { color: [0.72, 0.36, 0.3], roughness: 0.45, clearcoat: 0.5 },
  artery: { color: [0.62, 0.12, 0.09], roughness: 0.42, clearcoat: 0.5 },
  vein: { color: [0.16, 0.16, 0.42], roughness: 0.42, clearcoat: 0.5 },
  pulmonaryArtery: { color: [0.24, 0.24, 0.55], roughness: 0.42, clearcoat: 0.5 },
  pulmonaryVein: { color: [0.55, 0.12, 0.1], roughness: 0.42, clearcoat: 0.5 },
  chamber: { color: [0.4, 0.07, 0.06], roughness: 0.5, clearcoat: 0.3 },
  valve: { color: [0.86, 0.72, 0.62], roughness: 0.6, clearcoat: 0.2 },
  papillary: { color: [0.42, 0.08, 0.07], roughness: 0.5, clearcoat: 0.3 },
} as const;

const v4 = (id: string) => `bodyparts3d/${id}.obj`;
const v3 = (id: string) => `bodyparts3d-v3/${id}.obj`;

const CORONARY_ARTERIES = ['FMA3802', 'FMA3818', 'FMA3840nsn', 'FMA3862nsn', 'FMA3895', 'FMA4685', 'FMA71669', 'FMA71670', 'FMA76994'];
const CARDIAC_VEINS = ['FMA4706', 'FMA4707', 'FMA4713', 'FMA71567', 'FMA76751'];

const PARTS: Part[] = [
  { file: v3('FMA7274'), name: 'wall_of_heart', component: null, material: 'myocardium' },
  ...CORONARY_ARTERIES.map((id): Part => ({ file: v3(id), name: `coronary_artery_${id}`, component: null, material: 'coronaryArtery' })),
  ...CARDIAC_VEINS.map((id): Part => ({ file: v3(id), name: `cardiac_vein_${id}`, component: null, material: 'cardiacVein' })),
  // Great vessels (stubs).
  { file: v3('FMA4720'), name: 'superior_vena_cava', component: null, material: 'vein', clip: 80 },
  { file: v3('FMA10951'), name: 'inferior_vena_cava', component: null, material: 'vein', clip: 72 },
  { file: v3('FMA4751'), name: 'right_brachiocephalic_vein', component: null, material: 'vein', clip: 88 },
  { file: v3('FMA4761'), name: 'left_brachiocephalic_vein', component: null, material: 'vein', clip: 88 },
  { file: v4('FJ2966'), name: 'pulmonary_trunk', component: null, material: 'pulmonaryArtery' },
  { file: v3('FMA66326'), name: 'pulmonary_arteries', component: null, material: 'pulmonaryArtery', clip: 58 },
  { file: v3('FMA66643'), name: 'pulmonary_veins', component: null, material: 'pulmonaryVein', clip: 56 },
  { file: v3('FMA3932nsn'), name: 'brachiocephalic_trunk', component: null, material: 'artery', clip: 115 },
  { file: v3('FMA4058'), name: 'left_common_carotid', component: null, material: 'artery', clip: 115 },
  { file: v3('FMA4694'), name: 'left_subclavian', component: null, material: 'artery', clip: 115 },
  // Aorta (lesson component "aorta").
  { file: v3('FMA3736'), name: 'ascending_aorta', component: 'aorta', material: 'aorta' },
  { file: v3('FMA3768'), name: 'arch_of_aorta', component: 'aorta', material: 'aorta' },
  // Left side: oxygen-rich blood (left atrium + left ventricle, mitral and aortic valves).
  { file: v4('FJ2425'), name: 'left_atrium', component: 'left_side', material: 'chamber' },
  { file: v4('FJ2422'), name: 'left_ventricle', component: 'left_side', material: 'chamber' },
  { file: v3('FMA7235'), name: 'mitral_valve', component: 'left_side', material: 'valve' },
  ...['FJ2426', 'FJ2431', 'FJ2435'].map((id): Part => ({ file: v4(id), name: `aortic_valve_${id}`, component: 'left_side', material: 'valve' })),
  { file: v3('FMA7266'), name: 'lv_papillary_posterior', component: 'left_side', material: 'papillary' },
  { file: v3('FMA9352nsn'), name: 'lv_papillary', component: 'left_side', material: 'papillary' },
  // Right side: oxygen-poor blood (right atrium + right ventricle, tricuspid and pulmonary valves).
  { file: v4('FJ2424'), name: 'right_atrium', component: 'right_side', material: 'chamber' },
  { file: v4('FJ2423'), name: 'right_ventricle', component: 'right_side', material: 'chamber' },
  { file: v3('FMA7234'), name: 'tricuspid_valve', component: 'right_side', material: 'valve' },
  { file: v3('FMA7246'), name: 'pulmonary_valve', component: 'right_side', material: 'valve' },
  ...['FMA7260', 'FMA7261', 'FMA7262'].map((id): Part => ({ file: v3(id), name: `rv_papillary_${id}`, component: 'right_side', material: 'papillary' })),
];

/** Heart centre (wall centroid, mm, source axes); vessel stubs are clipped by distance from it. */
const CENTER_MM = new THREE.Vector3(12.4, -122.1, 1235.7);

/** Minimal OBJ reader (v + f). Optionally drops triangles leaving the clip sphere. mm → m, z-up → y-up, anterior → +z. */
function readObj(path: string, opts: { shrink?: number; clip?: number } = {}): THREE.BufferGeometry {
  const src: THREE.Vector3[] = [];
  const idx: number[] = [];
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    if (line.startsWith('v ')) {
      const [, x, y, z] = line.trim().split(/\s+/).map(Number);
      src.push(new THREE.Vector3(x, y, z));
    } else if (line.startsWith('f ')) {
      const vs = line.trim().split(/\s+/).slice(1).map((t) => parseInt(t, 10) - 1);
      for (let i = 1; i + 1 < vs.length; i++) {
        const tri = [vs[0], vs[i], vs[i + 1]];
        if (opts.clip && tri.some((k) => src[k].distanceTo(CENTER_MM) > opts.clip!)) continue;
        idx.push(...tri);
      }
    }
  }
  if (opts.clip) {
    const kept = keepMainPieces(idx); // no spread: large arrays would overflow the call stack
    idx.length = 0;
    for (const k of kept) idx.push(k);
  }
  const pos = src.flatMap((p) => [p.x / 1000, p.z / 1000, -p.y / 1000]);
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo = mergeVertices(geo, 1e-6);
  if (opts.shrink && opts.shrink !== 1) {
    // The 99%-reduced chamber meshes poke slightly through the (finer) wall; pull them in around their centre.
    geo.computeBoundingBox();
    const c = geo.boundingBox!.getCenter(new THREE.Vector3());
    geo.translate(-c.x, -c.y, -c.z).scale(opts.shrink, opts.shrink, opts.shrink).translate(c.x, c.y, c.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** After clipping a vessel tree, drop small disconnected fragments (branches re-entering the sphere). */
function keepMainPieces(idx: number[]): number[] {
  const parent = new Map<number, number>();
  const find = (a: number): number => {
    let r = a;
    while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!;
    parent.set(a, r);
    return r;
  };
  const union = (a: number, b: number) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (let t = 0; t < idx.length; t += 3) {
    for (const v of [idx[t], idx[t + 1], idx[t + 2]]) if (!parent.has(v)) parent.set(v, v);
    union(idx[t], idx[t + 1]);
    union(idx[t + 1], idx[t + 2]);
  }
  const size = new Map<number, number>();
  for (let t = 0; t < idx.length; t += 3) size.set(find(idx[t]), (size.get(find(idx[t])) ?? 0) + 1);
  const largest = Math.max(0, ...size.values());
  const out: number[] = [];
  for (let t = 0; t < idx.length; t += 3) if ((size.get(find(idx[t])) ?? 0) >= largest * 0.15) out.push(idx[t], idx[t + 1], idx[t + 2]);
  return out;
}

/**
 * Epicardial fat and tissue tone as vertex colours on the wall: vertices near the real coronary vessels turn
 * fat-yellow, the rest is myocardium red with a little low-frequency variation.
 */
function paintWall(wall: THREE.BufferGeometry, vessels: THREE.BufferGeometry[]): void {
  const cell = 0.004; // 4 mm grid for nearest-vessel lookups
  const grid = new Map<string, number[]>();
  const pts: number[] = [];
  for (const v of vessels) {
    const a = v.getAttribute('position');
    for (let i = 0; i < a.count; i++) {
      const k = `${Math.floor(a.getX(i) / cell)},${Math.floor(a.getY(i) / cell)},${Math.floor(a.getZ(i) / cell)}`;
      const list = grid.get(k) ?? [];
      list.push(pts.length);
      pts.push(a.getX(i), a.getY(i), a.getZ(i));
      grid.set(k, list);
    }
  }
  const muscle = new THREE.Color(0.43, 0.075, 0.06);
  const muscleDark = new THREE.Color(0.3, 0.045, 0.04);
  const fat = new THREE.Color(0.78, 0.6, 0.28);
  const p = wall.getAttribute('position');
  const colors = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell), gz = Math.floor(z / cell);
    let best = Infinity;
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -2; dy <= 2; dy++)
        for (let dz = -2; dz <= 2; dz++)
          for (const j of grid.get(`${gx + dx},${gy + dy},${gz + dz}`) ?? []) {
            const d = (pts[j] - x) ** 2 + (pts[j + 1] - y) ** 2 + (pts[j + 2] - z) ** 2;
            if (d < best) best = d;
          }
    const d = Math.sqrt(best);
    // Fat along the vessel course: full within 1.2 mm, gone by 3 mm.
    const fatAmount = 1 - THREE.MathUtils.smoothstep(d, 0.0012, 0.003);
    const tone = 0.5 + 0.5 * Math.sin(x * 260 + Math.sin(y * 190) * 2) * Math.cos(z * 230); // gentle variation
    c.copy(muscleDark).lerp(muscle, tone).lerp(fat, fatAmount * 0.75);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  wall.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

export async function buildBodyParts3DHeart(): Promise<{ bytes: number; triangles: number } | null> {
  const files = PARTS.map((p) => sourcePath(p.file));
  if (files.some((f) => !f)) return null;

  const doc = new Document();
  const clearcoatExt = doc.createExtension(KHRMaterialsClearcoat);
  const buffer = doc.createBuffer();
  const scene = doc.createScene('heart');
  const mats = new Map<string, Material>();
  const material = (key: keyof typeof MATERIALS) => {
    let m = mats.get(key);
    if (!m) {
      const spec = MATERIALS[key];
      m = doc.createMaterial(key).setBaseColorFactor([...spec.color, 1]).setRoughnessFactor(spec.roughness).setMetallicFactor(0);
      m.setExtension('KHR_materials_clearcoat', clearcoatExt.createClearcoat().setClearcoatFactor(spec.clearcoat).setClearcoatRoughnessFactor(0.3));
      mats.set(key, m);
    }
    return m;
  };

  const groups = new Map<string, Node>();
  const groupFor = (component: Component) => {
    const key = component ?? 'parts';
    let g = groups.get(key);
    if (!g) {
      g = doc.createNode(component ? `cmp__${component}` : 'part__heart');
      if (component) g.setExtras({ componentId: component });
      scene.addChild(g);
      groups.set(key, g);
    }
    return g;
  };

  const geos = PARTS.map((part, i) => readObj(files[i]!, { shrink: part.material === 'chamber' ? 0.94 : 1, clip: part.clip }));
  const vesselGeos = PARTS.map((p, i) => (p.material === 'coronaryArtery' || p.material === 'cardiacVein' ? geos[i] : null)).filter((g): g is THREE.BufferGeometry => g !== null);
  paintWall(geos[0], vesselGeos);

  PARTS.forEach((part, i) => {
    const geo = geos[i];
    if (!geo.getIndex() || geo.getIndex()!.count === 0) return;
    const acc = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) =>
      doc.createAccessor().setType('VEC3').setArray(new Float32Array(a.array as Float32Array)).setBuffer(buffer);
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', acc(geo.getAttribute('position')))
      .setAttribute('NORMAL', acc(geo.getAttribute('normal')))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(geo.getIndex()!.array)).setBuffer(buffer))
      .setMaterial(material(part.material));
    if (geo.getAttribute('color')) prim.setAttribute('COLOR_0', acc(geo.getAttribute('color')));
    groupFor(part.component).addChild(doc.createNode(part.name).setMesh(doc.createMesh(part.name).addPrimitive(prim)));
  });

  return finalizeAndWrite(doc, 'heart-anatomical.glb', { maxTriangles: 200_000, maxTextureSize: 1024, sizeM: 0.25 });
}
