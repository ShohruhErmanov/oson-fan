/**
 * One-off, repeatable migration: extracts the 20 topics from legacy/index.html
 * and writes packages/shared/src/content/topics.json.
 *
 * - Educational text is copied VERBATIM (no rewriting).
 * - `structureHtml` is parsed into structured items (label, color, text) so the
 *   new UI never needs innerHTML. The parser fails loudly if it meets markup
 *   it does not understand, so nothing is silently dropped.
 * - Legend entries become selectable model components. A component's
 *   description is taken from the structure item with the same colour.
 *
 * Usage: node packages/shared/scripts/migrate-legacy.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const html = readFileSync(resolve(root, 'legacy/index.html'), 'utf8');

const start = html.indexOf('const topics = [');
const end = html.indexOf('];', html.indexOf('// --- GEOGRAFIYA (20) ---'));
if (start < 0 || end < 0) throw new Error('topics array not found in legacy/index.html');
const literal = html.slice(start + 'const topics = '.length, end + 1);
// The legacy file is the project's own trusted source; evaluate the literal.
const legacyTopics = new Function(`return ${literal};`)();
if (legacyTopics.length !== 20) throw new Error(`expected 20 topics, got ${legacyTopics.length}`);

/** Stable slugs. NEVER change a published slug: printed QR codes depend on it. */
const SLUGS = {
  1: 'piramida', 2: 'kesik-piramida', 3: 'silindr', 4: 'konus', 5: 'shar-va-sfera',
  6: 'prizma', 7: 'parallelepiped', 8: 'dnk-spirali', 9: 'hayvon-hujayrasi',
  10: 'osimlik-hujayrasi', 11: 'odam-yuragi', 12: 'suv-molekulasi', 13: 'metan',
  14: 'karbonat-angidrid', 15: 'osh-tuzi', 16: 'benzol', 17: 'quyosh-sistemasi',
  18: 'atom-tuzilishi', 19: 'magnit-maydoni', 20: 'yer-qatlamlari',
};

/** Component ids per model, in legend order. Must match the 3D generators. */
const COMPONENT_IDS = {
  pyramid: ['height', 'apothem', 'base_apothem'],
  truncated_pyramid: ['height', 'apothem', 'base_apothem'],
  cylinder: ['height', 'generatrix', 'radius'],
  cone: ['height', 'generatrix', 'radius'],
  sphere: ['radius', 'diameter', 'great_circle'],
  prism: ['height', 'lateral_edge', 'base_side'],
  parallelepiped: ['space_diagonal', 'height', 'base_diagonal'],
  dna: ['backbone', 'adenine', 'thymine', 'guanine', 'cytosine'],
  cell: ['membrane', 'nucleus', 'mitochondria'],
  plant_cell: ['cell_wall', 'vacuole', 'chloroplasts', 'nucleus'],
  heart: ['left_side', 'right_side', 'aorta'],
  molecule_h2o: ['oxygen', 'hydrogen', 'bond'],
  molecule_ch4: ['carbon', 'hydrogen'],
  molecule_co2: ['carbon', 'oxygen', 'double_bond'],
  nacl: ['sodium', 'chloride'],
  benzene: ['carbon', 'hydrogen', 'pi_ring'],
  solar: ['sun', 'inner_planets', 'outer_giants'],
  atom: ['proton', 'neutron', 'electron'],
  magnet: ['north', 'south', 'field_lines'],
  earth_layers: ['crust', 'mantle', 'outer_core', 'inner_core'],
};

/** Exploded view only where pulling parts apart is meaningful. */
const EXPLODABLE = new Set(['cell', 'plant_cell', 'heart', 'molecule_h2o', 'molecule_ch4', 'molecule_co2', 'benzene', 'atom', 'magnet', 'solar']);

/**
 * Where the legacy legend colour differs from the structure-list colour but the
 * text clearly describes the same part, link them explicitly (no new text).
 */
const DESCRIPTION_OVERRIDES = { 'yer-qatlamlari:inner_core': 3 };

const SUBJECTS = {
  Geometriya: 'geometriya', Biologiya: 'biologiya', Kimyo: 'kimyo', Fizika: 'fizika', Geografiya: 'geografiya',
};

const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const stripTags = (s) => {
  const out = s.replace(/<\/?b[^>]*>/g, '').replace(/<\/?strong>/g, '');
  if (/<[a-z/]/i.test(out)) throw new Error(`Unhandled markup: ${out}`);
  return decode(out).replace(/\s+/g, ' ').trim();
};

function parseStructure(structureHtml) {
  const heading = stripTags((structureHtml.match(/<strong>([\s\S]*?)<\/strong>/) || [])[1] || '');
  const items = [...structureHtml.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, li]) => {
    // Leading label: <b style="color:#xxx">Label:</b> or <b>Label:</b>
    const m = li.match(/^\s*<b(?:\s+style="color:(#[0-9a-fA-F]{3,6})")?>([\s\S]*?)<\/b>([\s\S]*)$/);
    if (!m) return { label: null, color: null, text: stripTags(li) };
    let label = stripTags(m[2]);
    let text = stripTags(m[3]);
    if (label.endsWith(':')) label = label.slice(0, -1).trim();
    else if (text.startsWith(':')) text = text.slice(1).trim();
    return { label, color: m[1] ? m[1].toLowerCase() : null, text };
  });
  return { heading, items };
}

const topics = legacyTopics.map((t) => {
  const grade = Number((t.subject.match(/\((\d+)-sinf\)/) || [])[1]);
  if (!grade) throw new Error(`grade not found for topic ${t.id}`);
  const ids = COMPONENT_IDS[t.modelType];
  if (!ids || ids.length !== t.legend.length) throw new Error(`component ids mismatch for ${t.modelType}`);
  const structure = parseStructure(t.structureHtml);
  const components = t.legend.map((l, i) => {
    const color = l.color.toLowerCase();
    const override = DESCRIPTION_OVERRIDES[`${SLUGS[t.id]}:${ids[i]}`];
    const match = override !== undefined ? structure.items[override] : structure.items.find((it) => it.color === color);
    return { id: ids[i], name: l.label, color, description: match ? match.text : null };
  });
  const correct = t.options.filter((o) => o.correct);
  if (correct.length !== 1) throw new Error(`topic ${t.id} must have exactly 1 correct option`);
  return {
    legacyId: t.id,
    slug: SLUGS[t.id],
    subjectSlug: SUBJECTS[t.category],
    grade,
    order: t.id,
    shortName: t.shortName.replace(/^\d+\.\s*/, ''),
    title: t.title,
    subjectLabel: t.subject,
    description: t.desc,
    structure,
    fact: t.fact,
    formula: t.formula,
    model: {
      type: t.modelType,
      url: `/models/${t.modelType}.glb`,
      hasNet: Boolean(t.hasNet),
      explodable: EXPLODABLE.has(t.modelType),
    },
    components,
    quiz: [
      {
        id: `${SLUGS[t.id]}-q1`,
        type: 'single_choice',
        prompt: t.question,
        // Original letters ("A) ") are stripped; the UI shuffles and re-letters
        // options so the correct answer is no longer always "A".
        options: t.options.map((o, i) => ({ id: `o${i + 1}`, text: o.text.replace(/^[A-D]\)\s*/, ''), correct: o.correct })),
        explanation: null,
      },
    ],
    status: 'published',
  };
});

const out = resolve(root, 'packages/shared/src/content/topics.json');
writeFileSync(out, JSON.stringify(topics, null, 2) + '\n', 'utf8');
console.log(`Wrote ${topics.length} topics -> ${out}`);
const missing = topics.flatMap((t) => t.components.filter((c) => !c.description).map((c) => `${t.slug}:${c.id}`));
console.log(`Components without description in legacy text (${missing.length}): ${missing.join(', ')}`);
