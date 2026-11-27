/**
 * Third-party models to import. The source files are downloaded by hand from Sketchfab
 * (a Sketchfab account is required to download) into assets-src/sketchfab/ — see
 * assets-src/README.md for the exact links. A job is skipped while its file is missing.
 *
 * `rules` map the model's own node/mesh/material names to the lesson's component ids.
 * They are written after running `npm run models:realistic -- --inspect <file>`, because
 * names differ in every model; never guess them.
 */
import type { ComponentRule } from './common';

export interface ImportJob {
  /** File under assets-src/. */
  input: string;
  /** Output file name in public/models/real/. */
  output: string;
  topic: string;
  rules: ComponentRule[];
  maxTriangles: number;
  maxTextureSize: number;
}

export const IMPORT_JOBS: ImportJob[] = [
  {
    // "Realistic Human Heart" by neshallads — CC BY — sketchfab.com/3d-models/3f8072336ce94d18b3d0d055a1ece089
    input: 'sketchfab/heart-external.glb',
    output: 'heart-external.glb',
    topic: 'odam-yuragi',
    rules: [],
    maxTriangles: 60_000,
    maxTextureSize: 2048,
  },
  {
    // "Cardiac Anatomy: Other Half Apical 4 Chamber" by eLearningUMCG — CC BY — sketchfab.com/3d-models/b5cb86ff51504e95a7ed6b4f6cb78700
    input: 'sketchfab/heart-section.glb',
    output: 'heart-section.glb',
    topic: 'odam-yuragi',
    rules: [],
    maxTriangles: 120_000,
    maxTextureSize: 1024,
  },
  {
    // "Animal cell 2.0 - annotated in English" by montanna — CC BY — sketchfab.com/3d-models/0d9f7f4257224975b2ef83a283709b2f
    input: 'sketchfab/animal-cell.glb',
    output: 'animal-cell.glb',
    topic: 'hayvon-hujayrasi',
    rules: [],
    maxTriangles: 150_000,
    maxTextureSize: 1024,
  },
  {
    // "Plant Cell Organelles" by cvallance01 — CC BY — sketchfab.com/3d-models/e61e7bdf8c8449a583b364f05e70289b
    input: 'sketchfab/plant-cell.glb',
    output: 'plant-cell.glb',
    topic: 'osimlik-hujayrasi',
    rules: [],
    maxTriangles: 150_000,
    maxTextureSize: 1024,
  },
  {
    // "DNA" by holoxica — CC BY — sketchfab.com/3d-models/60e95170b37549e3b45ee490b74bb112
    input: 'sketchfab/dna.glb',
    output: 'dna-sketchfab.glb',
    topic: 'dnk-spirali',
    rules: [],
    maxTriangles: 120_000,
    maxTextureSize: 1024,
  },
  {
    // "Earth Core V2" by ipay — CC BY — sketchfab.com/3d-models/6ba6e494d58c4465a45d7df85bffe97b
    input: 'sketchfab/earth-core.glb',
    output: 'earth-core.glb',
    topic: 'yer-qatlamlari',
    rules: [],
    maxTriangles: 120_000,
    maxTextureSize: 2048,
  },
];
