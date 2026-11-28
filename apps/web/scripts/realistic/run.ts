/**
 * Builds the realistic model variants into public/models/real/.
 *
 *   npm run models:realistic                     build everything whose source files exist
 *   npm run models:realistic -- --inspect FILE   list nodes/meshes/materials of a source GLB
 */
import { basename, resolve } from 'node:path';
import { metalRough } from '@gltf-transform/functions';
import { finalizeAndWrite, getIO, inspect, sourcePath, tagComponents, triangleCount } from './common';
import { IMPORT_JOBS } from './imports';
import { buildBodyParts3DHeart } from './bodyparts3d-heart';
import { buildEarth } from './earth';
import { buildDna, buildMolecules, buildNaCl } from './science';
import { buildSolar } from './solar';

const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;
const args = process.argv.slice(2);

if (args[0] === '--inspect') {
  // npm runs workspace scripts in apps/web; resolve paths against where the command was typed.
  for (const f of args.slice(1)) await inspect(resolve(process.env.INIT_CWD ?? process.cwd(), f));
  process.exit(0);
}

const solar = await buildSolar();
console.log(solar ? `solar-system.glb       ${kb(solar.bytes).padStart(9)}  ${solar.triangles.toLocaleString()} tris` : 'solar-system.glb       skipped (assets-src/nasa/*.jpg missing)');

const heart = await buildBodyParts3DHeart();
console.log(heart ? `heart-anatomical.glb   ${kb(heart.bytes).padStart(9)}  ${heart.triangles.toLocaleString()} tris` : 'heart-anatomical.glb   skipped (assets-src/bodyparts3d*/ missing)');

const report = (name: string, r: { bytes: number; triangles: number } | null) =>
  console.log(r ? `${name.padEnd(22)} ${kb(r.bytes).padStart(9)}  ${r.triangles.toLocaleString()} tris` : `${name.padEnd(22)} skipped (source files missing)`);
for (const [name, r] of Object.entries(await buildMolecules())) report(name, r);
report('nacl.glb', await buildNaCl());
report('dna.glb', await buildDna());
report('earth-layers.glb', await buildEarth());

for (const job of IMPORT_JOBS) {
  const input = sourcePath(job.input);
  if (!input) {
    console.log(`${job.output.padEnd(22)} skipped (assets-src/${job.input} missing)`);
    continue;
  }
  const io = await getIO();
  const doc = await io.read(input);
  const before = triangleCount(doc);
  const tagged = tagComponents(doc, job.rules);
  if (doc.getRoot().listExtensionsUsed().some((extension) => extension.extensionName === 'KHR_materials_pbrSpecularGlossiness')) {
    await doc.transform(metalRough());
  }
  const r = await finalizeAndWrite(doc, job.output, job);
  const tags = [...tagged].map(([id, n]) => `${id}:${n}`).join(' ') || 'no component rules yet';
  console.log(`${job.output.padEnd(22)} ${kb(r.bytes).padStart(9)}  ${before.toLocaleString()} → ${r.triangles.toLocaleString()} tris  [${tags}]  from ${basename(input)}`);
}
