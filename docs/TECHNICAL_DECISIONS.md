# OSON FAN — Technical Decisions (ADR log)

Versions were chosen for **compatibility**, not novelty (newer majors such as Vite 8, React Router 8, Prisma 7, NestJS 12 and TypeScript 7 existed but were not adopted).

| # | Decision | Why |
|---|---|---|
| 1 | npm workspaces monorepo (`apps/web`, `apps/api`, `packages/shared`) | npm 11 was already installed; no extra tooling. Shared code = one source for content, validation, scoring |
| 2 | Keep `legacy/index.html` untouched; migrate content with a **script** | Guarantees verbatim Uzbek content; re-runnable; a test checks every migrated string exists in the legacy file |
| 3 | Stable slug URLs `/t/<slug>` + legacy `?mavzu=N` redirect | Index-based links break when topics are reordered; already-printed QR codes keep working |
| 4 | React 19.3 + Vite 7.3 + Tailwind 4 | R3F 9.8 requires React `<19.4`; Vite 7 is supported by `@tailwindcss/vite` 4.1 |
| 5 | three **0.183** pinned | `@google/model-viewer` 4.4 peer-requires `three ^0.183`; R3F/drei accept it → a single Three.js copy |
| 6 | R3F for the interactive viewer, model-viewer **only for AR** | R3F gives component picking, explode, labels, nets; model-viewer gives the battle-tested WebXR/Scene Viewer/Quick Look launch |
| 7 | Generate static GLBs at build time | Native AR viewers need public HTTPS URLs (not `blob:`); cacheable; same pipeline as future uploads |
| 8 | Desk scale (0.12 → ~30 cm), resting on y=0 | Correct size/placement for `ar-scale="auto"` on a classroom desk |
| 9 | Shared geometry/material caches in generators | 3.5 MB → 1.47 MB for 20 models |
| 10 | `frameloop="demand"`, DPR ≤ 1.75, lazy viewer chunk | Battery and performance on budget phones |
| 11 | Loading overlay as DOM outside the canvas (not drei `<Html>` in Suspense fallback) | drei `<Html>` as a Suspense fallback triggered a React 19 root-unmount race (observed: `removeChild` crash) |
| 12 | Zod 4 schemas shared by web and API (instead of class-validator DTOs) | One validation definition; Swagger schemas generated via `z.toJSONSchema` |
| 13 | NestJS 11 + Prisma 6.19 | Stable, well-known; Prisma 7 changes the generator/config model |
| 14 | Own `JwtAuthGuard` (no Passport) | Less indirection; explicit `typ: access` check and algorithm pinning |
| 15 | argon2id (19 MiB, t=2) | OWASP-recommended parameters; dummy-hash verify equalises login timing |
| 16 | Opaque, hashed, rotating refresh tokens with reuse detection | Stolen refresh tokens are detectable and revocable; DB leak doesn't expose usable tokens |
| 17 | Bearer tokens (no auth cookies) | CSRF not applicable; CORS allow-list restricts browsers |
| 18 | Guest progress in `localStorage` | Lessons/quizzes need no account; no personal data collected |
| 19 | PDF via browser print | No server PDF service; works offline; teachers already know "Save as PDF" |
| 20 | Jest for API, Vitest for web/shared | Nest DI needs decorator metadata (ts-jest emits it; esbuild/Vitest does not) |
| 21 | No manual Rollup chunks | Manual chunks pulled zustand/scheduler into the Three chunk and made the home page preload Three.js |

### Realistic models (2026-11-27)

| # | Decision | Why |
|---|---|---|
| R1 | **Realistic variants from licensed third-party assets** next to the procedural “Sxema” model (`packages/shared/src/content/realistic.ts`) | The user asked for real-looking models taken from popular online sources, not self-made. Only CC BY or NASA media are used (no NC/ND, so the platform may later be used commercially). The schematic model stays because its colours match the verbatim lesson legend and it has nets/explode |
| R2 | Offline pipeline `npm run models:realistic` (gltf-transform): desk scale, simplify, textures ≤1024–2048 px JPEG/PNG, **Draco** | Draco + JPEG/PNG is the combination that three.js, model-viewer and Android Scene Viewer all read; WebP/KTX2 support in Scene Viewer/Quick Look is uneven. Untested on a real phone yet |
| R3 | Draco decoder self-hosted in `public/draco` (drei and model-viewer both pointed there) | Both libraries default to a Google/jsDelivr CDN; self-hosting removes a third-party runtime dependency |
| R4 | Components mapped by explicit name rules per model (`scripts/realistic/imports.ts`), written after `--inspect` | Every model names its parts differently; guessing would mislabel anatomy. Unmapped models still display, just without selectable parts |
| R5 | Sketchfab sources downloaded by the user, not by the build | Sketchfab requires an authenticated account to download; the AI assistant does not log in with user passwords |
| R6 | Three.js knowledge skills: CloudAI-X/threejs-skills (MIT, markdown only) installed in `.claude/skills` | Reviewed before install: no scripts. freshtechbro/claudedesignskills was not installed (1,000+ files, many Python scripts, mostly libraries we do not use) |
| R7 | Heart “Anatomik” variant built from **BodyParts3D** (real human body data, 34 parts) instead of waiting for Sketchfab | Sketchfab needs the user's login; BodyParts3D is CC BY 4.0 and downloadable without an account. Only heart entries are range-fetched (~12 MB of ~610 MB). The 3.0 wall mesh leaves gaps over the chambers, so chambers use tissue tones, not legend blue/red (the Sxema model keeps legend colours). 3.0 file headers still mention CC BY-SA 2.1 JP; the database's current official licence is CC BY 4.0 |
| R8 | Selection glows in the part's own colour (was a fixed blue) | A selected red chamber turned purple under blue emissive; own-colour glow keeps anatomy colours truthful |
| R9 | Molecules, NaCl, DNA and Earth layers built **from published scientific data** (PubChem 3D conformers, PDB 1BNA X-ray structure, Shannon ionic radii, PREM radii) + NASA Blue Marble | For these topics the “real” object is a measured structure, not an artist's mesh; real coordinates give true bond angles (H₂O 104.5°, CH₄ 109.5°, CO₂ 180°) and true layer proportions. Downloadable without an account. Geometry solids, the Bohr atom and the bar magnet keep their schematic models: they are idealised models by definition |

## Assumptions
- Production domain will be `osonfan.uz` (configurable via `VITE_PUBLIC_BASE_URL`).
- Grade levels are taken from the legacy subject labels (e.g. "Geometriya (10-sinf)").
- Subject descriptions on the home page are new UI copy, not lesson content.
