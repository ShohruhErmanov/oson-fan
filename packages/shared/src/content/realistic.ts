/**
 * Realistic 3D variants made from third-party assets (Sketchfab, NASA, ...).
 *
 * The procedural "schematic" model of every topic stays available: its colours match the
 * legend in the lesson text. A realistic variant is shown first when one exists.
 *
 * Every entry must carry complete attribution — CC BY requires title, author, source link,
 * licence link and a note of changes. Files are produced by `npm run models:realistic`
 * (apps/web/scripts/realistic) and live in apps/web/public/models/real/.
 * A test asserts that every listed file exists, so only add an entry with its file.
 */

export type LicenseId = 'CC-BY-4.0' | 'NASA-media' | 'CC0-1.0' | 'public-domain' | 'facts';

export interface LicenseInfo {
  label: string;
  url: string;
}

export const LICENSES: Record<LicenseId, LicenseInfo> = {
  'CC-BY-4.0': { label: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  'NASA-media': {
    label: 'NASA media (mualliflik huquqisiz)',
    url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
  },
  'CC0-1.0': { label: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  'public-domain': { label: 'Jamoat mulki (AQSH hukumati ishi)', url: 'https://www.ncbi.nlm.nih.gov/home/about/policies/' },
  facts: { label: 'Ilmiy ma’lumot (manba ko‘rsatilgan)', url: 'https://www.wipo.int/copyright/en/' },
};

export interface ModelCredit {
  title: string;
  author: string;
  sourceUrl: string;
  license: LicenseId;
  /** What we changed (CC BY asks for an indication of changes). Uzbek. */
  changes: string;
}

export interface RealisticVariant {
  /** Stable id used in the URL-independent viewer state, e.g. "tashqi". */
  id: string;
  /** Short Uzbek label for the variant switch. */
  label: string;
  /** Public path of the optimised GLB (also used for AR). */
  url: string;
  explodable: boolean;
  credits: ModelCredit[];
}

const NASA_TEXTURES = 'https://github.com/nasa/NASA-3D-Resources/tree/master/Images%20and%20Textures';

const PUBCHEM = (cid: number, name: string): ModelCredit => ({
  title: `${name} — 3D konformer (PubChem CID ${cid})`,
  author: 'PubChem, NCBI (AQSH Milliy tibbiyot kutubxonasi)',
  sourceUrl: `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}#section=3D-Conformer`,
  license: 'public-domain',
  changes: 'Atomlarning haqiqiy 3D koordinatalari asosida shar-va-tayoqcha model qurildi; ranglar dars legendasi bo‘yicha.',
});

const real = (url: string, credits: ModelCredit[], explodable = false): RealisticVariant[] => [
  { id: 'haqiqiy', label: 'Haqiqiy tuzilish', url, explodable, credits },
];

export const REALISTIC_MODELS: Readonly<Record<string, readonly RealisticVariant[]>> = {
  'hayvon-hujayrasi': real('/models/real/animal-cell.glb', [
    {
      title: 'Animal cell - Downloadable',
      author: 'Lauri Purhonen',
      sourceUrl: 'https://sketchfab.com/3d-models/animal-cell-downloadable-ddc40bb0900544959f02d3ff83c32615',
      license: 'CC-BY-4.0',
      changes: 'Model masshtablandi, materiallar glTF standartiga moslandi, geometriya va teksturalar siqildi, ayrim qismlar dars legendasiga bog‘landi.',
    },
  ]),
  'osimlik-hujayrasi': real('/models/real/plant-cell.glb', [
    {
      title: 'Plant Cell Organelles',
      author: 'CVallance',
      sourceUrl: 'https://sketchfab.com/3d-models/plant-cell-organelles-e61e7bdf8c8449a583b364f05e70289b',
      license: 'CC-BY-4.0',
      changes: 'Model masshtablandi, geometriya soddalashtirildi, teksturalar kichraytirildi; yadro, vakuola va xloroplastlar dars legendasiga bog‘landi.',
    },
  ]),
  'suv-molekulasi': real('/models/real/water.glb', [PUBCHEM(962, 'Suv (H₂O)')]),
  metan: real('/models/real/methane.glb', [PUBCHEM(297, 'Metan (CH₄)')]),
  'karbonat-angidrid': real('/models/real/carbon-dioxide.glb', [PUBCHEM(280, 'Karbonat angidrid (CO₂)')]),
  benzol: real('/models/real/benzene.glb', [
    {
      ...PUBCHEM(241, 'Benzol (C₆H₆)'),
      changes:
        'Atomlarning haqiqiy 3D koordinatalari asosida shar-va-tayoqcha model qurildi. π-elektron buluti halqa ustida va ostida shaffof halqa ko‘rinishida shartli tasvirlangan.',
    },
  ]),
  'osh-tuzi': real('/models/real/nacl.glb', [
    {
      title: 'NaCl kristall panjarasi (a = 5,64 Å; Shannon ion radiuslari Na⁺ 1,02 Å, Cl⁻ 1,81 Å)',
      author: 'Kristallografik ma’lumotlar: R. D. Shannon (1976), Acta Cryst. A32, 751',
      sourceUrl: 'https://doi.org/10.1107/S0567739476001551',
      license: 'facts',
      changes: '4×4×4 ionli panjara haqiqiy panjara doimiysi bilan qurildi. Ionlar panjara ko‘rinishi uchun 45 % o‘lchamda.',
    },
  ]),
  'dnk-spirali': real('/models/real/dna.glb', [
    {
      title: 'B-DNK dodekameri — rentgen tuzilishi (PDB 1BNA, Drew–Dickerson)',
      author: 'RCSB Protein Data Bank; H. R. Drew, R. E. Dickerson va boshq. (1981)',
      sourceUrl: 'https://www.rcsb.org/structure/1BNA',
      license: 'CC0-1.0',
      changes: '486 ta atomning haqiqiy koordinatalaridan model qurildi; bog‘lar masofa bo‘yicha aniqlandi; asoslar dars legendasi ranglarida.',
    },
  ]),
  'yer-qatlamlari': real('/models/real/earth-layers.glb', [
    {
      title: 'Blue Marble — Yerning haqiqiy rangdagi xaritasi',
      author: 'NASA Visible Earth (Goddard Space Flight Center)',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Land_ocean_ice_2048.jpg',
      license: 'NASA-media',
      changes: 'Yer shariga qoplandi; 90° li bo‘lak kesib olinib, qatlamlar kesimda ko‘rsatildi.',
    },
    {
      title: 'Qatlam chegaralari — PREM (Preliminary Reference Earth Model)',
      author: 'A. M. Dziewonski, D. L. Anderson (1981)',
      sourceUrl: 'https://doi.org/10.1016/0031-9201(81)90046-7',
      license: 'facts',
      changes: 'Radiuslar haqiqiy masshtabda: po‘stloq ~35 km, mantiya 2890 km gacha, tashqi yadro 3480 km, ichki yadro 1221 km.',
    },
  ]),
  'odam-yuragi': [
    {
      id: 'anatomik',
      label: 'Anatomik',
      url: '/models/real/heart-anatomical.glb',
      explodable: false,
      credits: [
        {
          title: 'BodyParts3D — yurak va yirik qon tomirlari',
          author: 'The Database Center for Life Science (DBCLS), Yaponiya',
          sourceUrl: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html',
          license: 'CC-BY-4.0',
          changes:
            'Haqiqiy inson tanasi ma’lumotlaridan olingan 42 ta qism (yurak devori, kameralar, klapanlar, koronar tomirlar, aorta va undan chiqadigan arteriyalar, o‘pka arteriya va venalari, kovak venalar) bitta modelga yig‘ildi. Yirik tomirlar yurak atrofida kesilgan holda qoldirildi, poligonlar soni kamaytirildi. Yog‘ to‘qimasi koronar tomirlarning haqiqiy joylashuvi bo‘yicha bo‘yaldi, sirtga nam to‘qima yaltirog‘i berildi. “BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International”.',
        },
      ],
    },
  ],
  'quyosh-sistemasi': [
    {
      id: 'nasa',
      label: 'Realistik',
      url: '/models/real/solar-system.glb',
      explodable: true,
      credits: [
        {
      title: 'Blue Marble — Yerning haqiqiy rangdagi xaritasi',
      author: 'NASA Visible Earth (Goddard Space Flight Center)',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Land_ocean_ice_2048.jpg',
      license: 'NASA-media',
      changes: 'Yer sferasiga qoplandi.',
    },
        {
          title: 'Mars, Jupiter — sirt xaritalari (NASA 3D Resources)',
          author: 'NASA (3D Resources)',
          sourceUrl: NASA_TEXTURES,
          license: 'NASA-media',
          changes:
            'Teksturalar 1024 px gacha kichraytirildi va sferalarga qoplandi. O‘lchamlar va masofalar masshtabda emas. Quyosh teksturasiz, nur sochuvchi material bilan berilgan.',
        },
      ],
    },
  ],
};

export function getRealisticVariants(slug: string): readonly RealisticVariant[] {
  return REALISTIC_MODELS[slug] ?? [];
}

/** Every credit once, for the credits page. */
export function allCredits(): Array<ModelCredit & { topicSlug: string; variantLabel: string }> {
  return Object.entries(REALISTIC_MODELS).flatMap(([topicSlug, variants]) =>
    variants.flatMap((v) => v.credits.map((c) => ({ ...c, topicSlug, variantLabel: v.label }))),
  );
}
