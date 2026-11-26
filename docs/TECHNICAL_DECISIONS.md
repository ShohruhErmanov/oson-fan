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

## Assumptions
- Production domain will be `osonfan.uz` (configurable via `VITE_PUBLIC_BASE_URL`).
- Grade levels are taken from the legacy subject labels (e.g. "Geometriya (10-sinf)").
- Subject descriptions on the home page are new UI copy, not lesson content.
