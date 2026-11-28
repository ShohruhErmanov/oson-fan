# OSON FAN — Development Roadmap

Legend: ✅ done & verified · 🟡 done, not verified end-to-end · ⏳ planned

## Milestone 1 (this delivery) — Phases 0, 1, 2, 3 (foundation), 5, 6 (foundation), 7 (partial), 8 (partial)
- ✅ Phase 0: audit, docs, legacy preserved, content migrated by script
- ✅ Phase 1: web foundation, design tokens, UI kit, routing, home/subject/topic/progress/QR/404 pages
- ✅ Phase 5: interactive 3D viewer (all features in PRD module 3) — verified in a desktop browser
- 🟡 Phase 6: AR progressive enhancement — logic + fallback tested; **real-device AR untested**
- ✅ Phase 7 (partial): QR per topic, PNG/SVG, printable sheet, legacy QR redirect
- ✅ Phase 8 (partial): quiz runner, local XP/progress, server scoring endpoint
- 🟡 Phase 2/3: API, Prisma schema, migration SQL, seed, auth/RBAC — tested with an in-memory DB fake; **not run against PostgreSQL**
- 🟡 Docker Compose / Dockerfiles / nginx — written, **not built** (Docker daemon unavailable)

## Next: Phase 2b — database integration (recommended next step)
1. Start PostgreSQL (`docker compose up db`), `prisma migrate deploy`, `db:seed`.
2. Add DB integration tests (Testcontainers or a CI Postgres service): register/login, quiz attempt → progress/XP, teacher class scoping with real rows.
3. Switch `apps/web/src/services/content.ts` to the API with bundled content as offline fallback.
4. CI (GitHub Actions): install, typecheck, test, build web, build api, `prisma validate`.

## Phase 3b — accounts in the web app
Login/register screens (React Hook Form + shared Zod schemas), token refresh, upload of guest progress after login, `/natijalarim` from the API.

## Phase 4 — content management
Object storage interface (local/S3), GLB upload with magic-byte + size validation, component mapping UI (pick node → name/colour/description), topic editor with draft → review → publish workflow, audit trail.

## Phase 6b — AR on real hardware
Test matrix (record results in this file):

| Device / browser | Mode | Expectation |
|---|---|---|
| Android 10+ Chrome, ARCore device | WebXR | aim at a horizontal desk surface, confirm the marked point, reposition and exit |
| Android Chrome, no WebXR, ARCore installed | Scene Viewer | opens with HTTPS GLB |
| Android without ARCore | — | fallback dialog, 3D works |
| iPhone/iPad Safari iOS 15+ | Quick Look | Quick Look opens, including outlines and legend parts |
| iOS Chrome / in-app browsers (Telegram) | varies | fallback must appear |
| Desktop | — | QR dialog |
Checklist: public HTTPS domain, direct public GLB requests with `model/gltf-binary` MIME, model places on a desk, and closing AR returns to the lesson. Chromium checks cover the Android launch intent and Quick Look conversion. Camera, tracking, placement and native app handoff still need compatible phones.

## Phase 7b — QR management
`/q/<code>` short links, disable/replace (re-point printed codes), bulk PDF per class. Anonymous per-topic QR opening totals already appear on `/qr`.

## Phase 8b — assessment
Question types: multiple choice, true/false, matching, ordering, fill-in-blank, image, 3D model identification (click the component in the viewer). Difficulty, multiple attempts policy, recommendations.

## Phase 9 — teacher dashboard · Phase 10 — admin dashboard
Classes, students, assignments, class analytics; users/schools/subjects/topics/models/QR, moderation, settings.

## Phase 11 — animations & virtual labs
glTF animation playback (play/pause/replay/timeline/speed/steps) via `ModelAnimation`; labs: geometry dimension sliders with live volume/area (reuses formulas), molecule builder, magnet/circuit simulators — each labelled "o'quv simulyatsiyasi".

## Phase 12 — AI assistant (optional)
Server-side proxy (no keys in the browser), retrieval over approved topic content only, refusal when the answer is not grounded, rate limits, teacher review of flagged answers.

## Phase 13 — hardening & release
Playwright E2E on mobile viewports, Lighthouse budget, PWA/offline caching of viewed topics, Draco/Meshopt compression, error monitoring, backups, production deployment (requires approval).

## Content backlog (needs teacher approval — see PROJECT_AUDIT §4)
Atom model electron count; 25 missing component descriptions; optional wording nuances; full solar system model.
