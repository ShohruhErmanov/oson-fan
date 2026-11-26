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
import { buildModel, MODEL_TYPES } from '../src/features/viewer-3d/procedural/generators';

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

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../public/models');
mkdirSync(outDir, { recursive: true });

const exporter = new GLTFExporter();
let total = 0;
for (const type of MODEL_TYPES) {
  const scene = new THREE.Scene();
  const model = buildModel(type);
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
