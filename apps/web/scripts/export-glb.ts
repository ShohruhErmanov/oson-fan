/**
 * Builds static GLB files for every procedural model into public/models/.
 *
 * Why: AR viewers launched outside the page (Android Scene Viewer) must download
 * the model from a public HTTPS URL. The legacy app produced temporary blob: URLs,
 * which those viewers cannot open. Static files are also cacheable by the browser/CDN.
 *
 * Models are exported at desk scale (~30 cm) so AR placement on a classroom desk
 * looks right with `ar-scale="auto"`. The legacy models were ~2.5 m in AR.
 *
 * Run: npm run models:build -w @osonfan/web
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { buildModel, createSegment, MODEL_TYPES } from '../src/features/viewer-3d/procedural/generators';

/** Desk scale: legacy units (~2.5 across) -> ~0.3 m. */
export const AR_SCALE = 0.12;

// GLTFExporter (binary mode) uses the browser FileReader API; provide a minimal Node shim.
class NodeFileReader {
  result: ArrayBuffer | string | null = null;
  onload: (() => void) | null = null;
  onloadend: (() => void) | null = null;
  private finish(value: ArrayBuffer | string) {
    this.result = value;
    this.onload?.();
    this.onloadend?.();
  }
  readAsArrayBuffer(blob: Blob) {
    void blob.arrayBuffer().then((buf) => this.finish(buf));
  }
  readAsDataURL(blob: Blob) {
    void blob.arrayBuffer().then((buf) =>
      this.finish(`data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(buf).toString('base64')}`),
    );
  }
}
(globalThis as unknown as { FileReader: unknown }).FileReader ??= NodeFileReader;

/**
 * Quick Look's USDZ exporter needs triangle meshes and standard materials.
 * Use thin mesh segments for diagram outlines, and preserve a little of the
 * original unlit appearance with emissive color on diagram details.
 */
function makeArCompatible(model: THREE.Object3D) {
  const materials = new Map<THREE.MeshBasicMaterial, THREE.MeshStandardMaterial>();
  const outlines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>[] = [];
  model.traverse((object) => {
    if (object instanceof THREE.LineSegments) {
      outlines.push(object);
    } else if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshBasicMaterial) {
      const original = object.material;
      let material = materials.get(original);
      if (!material) {
        material = new THREE.MeshStandardMaterial({
          color: original.color,
          emissive: original.color,
          emissiveIntensity: 0.35,
          roughness: 0.9,
          transparent: original.transparent,
          opacity: original.opacity,
          side: original.side,
          depthWrite: original.depthWrite,
          vertexColors: original.vertexColors,
        });
        materials.set(original, material);
      }
      object.material = material;
    }
  });

  for (const line of outlines) {
    const outline = new THREE.Group().copy(line, false);
    const positions = line.geometry.getAttribute('position');
    const material = new THREE.MeshStandardMaterial({ color: line.material.color, roughness: 0.9 });
    const start = new THREE.Vector3();
    const end = new THREE.Vector3();
    for (let index = 0; index < positions.count; index += 2) {
      const segment = createSegment(start.fromBufferAttribute(positions, index), end.fromBufferAttribute(positions, index + 1), 0.008, material.color.getHex());
      segment.material = material;
      outline.add(segment);
    }
    line.parent?.add(outline);
    line.removeFromParent();
  }
}

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../public/models');
mkdirSync(outDir, { recursive: true });

const exporter = new GLTFExporter();
let total = 0;
for (const type of MODEL_TYPES) {
  const scene = new THREE.Scene();
  const model = buildModel(type);
  makeArCompatible(model);
  model.scale.setScalar(AR_SCALE);
  // Rest the model on the floor plane (y = 0) so AR places it on the surface, not half inside it.
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  model.position.y = -box.min.y;
  scene.add(model);
  const result = await exporter.parseAsync(scene, { binary: true });
  const buf = Buffer.from(result as ArrayBuffer);
  writeFileSync(resolve(outDir, `${type}.glb`), buf);
  total += buf.length;
  console.log(`${type.padEnd(18)} ${(buf.length / 1024).toFixed(1).padStart(7)} KB`);
}
console.log(`\n${MODEL_TYPES.length} models, ${(total / 1024).toFixed(1)} KB total -> ${outDir}`);
