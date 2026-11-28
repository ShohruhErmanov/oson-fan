/**
 * Shared glTF pipeline for realistic models (gltf-transform).
 * See .claude/skills/threejs-asset-pipeline for the reasoning behind the pass order.
 *
 * Output choices, made for AR compatibility as much as for size:
 * - Draco geometry (supported by three.js, model-viewer and Android Scene Viewer),
 * - JPEG/PNG textures only (no WebP/KTX2: Scene Viewer / Quick Look support is uneven),
 * - desk scale (~30 cm largest side) resting on y = 0, like the procedural models.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, getBounds, NodeIO, type Mesh, type Node, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, draco, prune, simplify, textureCompress, weld, type SimplifyOptions } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(here, '../../../..');
export const SOURCE_DIR = resolve(REPO_ROOT, 'assets-src');
export const OUT_DIR = resolve(here, '../../public/models/real');

export const DESK_SIZE_M = 0.3;

let ioPromise: Promise<NodeIO> | null = null;
export function getIO(): Promise<NodeIO> {
  ioPromise ??= (async () =>
    new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
      'draco3d.decoder': await draco3d.createDecoderModule(),
      'draco3d.encoder': await draco3d.createEncoderModule(),
    }))();
  return ioPromise;
}

export function triangleCount(doc: Document): number {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const p of mesh.listPrimitives()) {
      if (p.getMode() !== 4) continue; // TRIANGLES
      const idx = p.getIndices();
      n += (idx ? idx.getCount() : (p.getAttribute('POSITION')?.getCount() ?? 0)) / 3;
    }
  }
  return Math.round(n);
}

/** Prints what a source file contains, so component rules can be written against real names. */
export async function inspect(file: string): Promise<void> {
  const io = await getIO();
  const doc = await io.read(file);
  const root = doc.getRoot();
  console.log(`\n${file}`);
  console.log(`  triangles: ${triangleCount(doc).toLocaleString()}  meshes: ${root.listMeshes().length}  materials: ${root.listMaterials().length}  textures: ${root.listTextures().length}`);
  const b = getBounds(root.getDefaultScene() ?? root.listScenes()[0]);
  console.log(`  bounds: min ${b.min.map((v) => v.toFixed(3)).join(', ')}  max ${b.max.map((v) => v.toFixed(3)).join(', ')}`);
  console.log('  materials:', root.listMaterials().map((m) => JSON.stringify(m.getName())).join(', '));
  console.log('  textures:', root.listTextures().map((t) => `${t.getName() || t.getURI()} ${t.getSize()?.join('x')} ${t.getMimeType()}`).join(' | '));
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const mats = mesh.listPrimitives().map((p) => p.getMaterial()?.getName() ?? '∅');
    console.log(`  node ${JSON.stringify(node.getName())} mesh ${JSON.stringify(mesh.getName())} prims ${mesh.listPrimitives().length} mats [${mats.join(', ')}]`);
  }
}

export interface ComponentRule {
  component: string;
  /** Matched against node name, mesh name and material name (any of them). */
  match: RegExp;
}

function ruleFor(rules: ComponentRule[], node: Node, mesh: Mesh, prim: Primitive): string | null {
  const names = [node.getName(), mesh.getName(), prim.getMaterial()?.getName() ?? ''];
  for (const r of rules) if (names.some((n) => r.match.test(n))) return r.component;
  return null;
}

/**
 * Tags nodes with `extras.componentId` (three.js puts extras into userData, which the
 * viewer's prepareModel reads). A mesh whose primitives belong to different components
 * is split into one child node per component so each can be highlighted separately.
 */
export function tagComponents(doc: Document, rules: ComponentRule[]): Map<string, number> {
  const counts = new Map<string, number>();
  if (rules.length === 0) return counts;
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const groups = new Map<string | null, Primitive[]>();
    for (const prim of mesh.listPrimitives()) {
      const id = ruleFor(rules, node, mesh, prim);
      groups.set(id, [...(groups.get(id) ?? []), prim]);
    }
    for (const [id, prims] of groups) if (id) counts.set(id, (counts.get(id) ?? 0) + prims.length);

    if (groups.size === 1) {
      const [id] = groups.keys();
      if (id) node.setExtras({ ...node.getExtras(), componentId: id });
      continue;
    }
    // Split: one child node + mesh per component group; untagged primitives stay on a plain child.
    for (const [id, prims] of groups) {
      const part = doc.createMesh(`${mesh.getName()}__${id ?? 'other'}`);
      prims.forEach((p) => part.addPrimitive(p));
      const child = doc.createNode(`${node.getName()}__${id ?? 'other'}`).setMesh(part);
      if (id) child.setExtras({ componentId: id });
      node.addChild(child);
    }
    node.setMesh(null);
  }
  return counts;
}

export interface FinalizeOptions {
  /** Simplify when the model has more triangles than this. */
  maxTriangles: number;
  maxTextureSize: number;
  sizeM?: number;
  simplification?: Pick<SimplifyOptions, 'error' | 'lockBorder'>;
}

/** Scales to desk size, rests on the floor, simplifies, shrinks textures, Draco-compresses, writes. */
export async function finalizeAndWrite(doc: Document, outName: string, opts: FinalizeOptions): Promise<{ bytes: number; triangles: number }> {
  const io = await getIO();
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  root.setDefaultScene(scene);

  // Wrap everything in one node that normalises scale and position.
  const b = getBounds(scene);
  const size = [0, 1, 2].map((i) => b.max[i] - b.min[i]);
  const scale = (opts.sizeM ?? DESK_SIZE_M) / Math.max(...size, 1e-6);
  const wrapper = doc.createNode('osonfan_root').setScale([scale, scale, scale]).setTranslation([
    -((b.min[0] + b.max[0]) / 2) * scale,
    -b.min[1] * scale,
    -((b.min[2] + b.max[2]) / 2) * scale,
  ]);
  for (const child of scene.listChildren()) {
    scene.removeChild(child);
    wrapper.addChild(child);
  }
  scene.addChild(wrapper);

  await doc.transform(dedup(), prune(), weld());
  const before = triangleCount(doc);
  if (before > opts.maxTriangles) {
    await MeshoptSimplifier.ready;
    await doc.transform(simplify({
      simplifier: MeshoptSimplifier,
      ratio: opts.maxTriangles / before,
      error: 0.002,
      lockBorder: true,
      ...opts.simplification,
    }));
  }
  await doc.transform(
    textureCompress({ encoder: sharp, resize: [opts.maxTextureSize, opts.maxTextureSize], quality: 82 }),
    prune(),
    draco({ method: 'edgebreaker', quantizePosition: 14 }),
  );

  mkdirSync(OUT_DIR, { recursive: true });
  const out = resolve(OUT_DIR, outName);
  const bytes = await io.writeBinary(doc);
  writeFileSync(out, bytes);
  return { bytes: bytes.byteLength, triangles: triangleCount(doc) };
}

export function sourcePath(rel: string): string | null {
  const p = resolve(SOURCE_DIR, rel);
  return existsSync(p) ? p : null;
}
