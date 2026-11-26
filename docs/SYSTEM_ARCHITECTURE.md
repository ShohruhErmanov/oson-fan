# OSON FAN — System Architecture

## Overview

```
            Phone camera scans QR  ──►  https://osonfan.uz/t/<slug>?src=qr
                                                │
                       ┌────────────────────────┴───────────────────────┐
                       │  nginx (static web, SPA fallback, /models cache)│
                       └───────┬───────────────────────────────┬────────┘
                               │ /api/*                         │ /models/*.glb  (public HTTPS,
                               ▼                                ▼  model/gltf-binary — needed by Scene Viewer)
                     NestJS API (apps/api)              Object storage (phase 4: S3-compatible)
                               │
                          PostgreSQL (Prisma)
```

## Monorepo layout (npm workspaces)

```
legacy/index.html            original app, untouched
packages/shared/             @osonfan/shared — single source of truth
  src/content/               20 migrated topics (JSON) + subjects
  src/schemas.ts             Zod schemas (topic, quiz, auth DTOs) — used by web AND api
  src/quiz.ts                scoreQuiz / xpForAttempt / seeded shuffle (pure, tested)
  src/legacy.ts              ?mavzu=N → slug
  scripts/migrate-legacy.mjs repeatable content extraction from legacy/index.html
apps/web/                    React 19 + Vite 7 + Tailwind 4 + R3F
  src/app/                   router, 404
  src/components/            ui kit (button, card, badge, dialog), layout
  src/features/
    subjects/                home, subject page, topic cards
    topics/                  lesson page, audio guide
    viewer-3d/               Viewer3D, ModelScene, NetScene, toolbar, store, procedural/*
    augmented-reality/       capability detection, ArButton (lazy model-viewer)
    quizzes/                 QuizCard
    qr-codes/                QR image, dialog, printable sheet
    student/                 progress page
  src/services/content.ts    content seam (bundled data now, API in phase 4)
  src/stores/                zustand stores (guest progress persisted locally)
  scripts/export-glb.ts      builds public/models/*.glb from the generators
apps/api/                    NestJS 11 + Prisma 6
  prisma/schema.prisma, migrations/, seed.ts
  src/auth, users, subjects, topics, classes, common (guards, pipes, audit), config
docs/
docker-compose.yml, apps/*/Dockerfile, apps/web/nginx.conf
```

## Frontend

- **Routing**: `/` home · `/fan/:subject` · **`/t/:slug` (canonical QR target)** · `/topic/:slug` alias · `/qr` print sheet · `/natijalarim` · `*` 404. `/?mavzu=N` redirects to `/t/<slug>`.
- **Data**: TanStack Query hooks over `contentService`. Today it returns bundled, schema-validated content (works offline, no API needed). Phase 4 swaps the implementation to `GET /api/v1/topics/:slug`; the API returns the same `Topic` contract (verified by `topic.mapper.spec.ts`).
- **State**: Zustand — `viewerStore` (selection, modes, explode, labels), `progressStore` (guest attempts, favourites; `localStorage`).
- **3D viewer**: one R3F `<Canvas>` per lesson (`frameloop="demand"` unless auto-rotating, DPR capped at 1.75). Models load as GLB via `useGLTF`; `prepareModel()` clones materials per mesh, maps meshes to components (glTF `extras.componentId` or node name `cmp__<id>`), precomputes explode offsets and label anchors. This works for both procedural models and future teacher-uploaded GLBs. The net view is procedural scene content in the same canvas. Errors are contained by `ViewerErrorBoundary`; no-WebGL devices get a text fallback.
- **AR**: `detectArSupport()` (WebXR `immersive-ar`, Android, iOS Quick Look). Only then is `@google/model-viewer` imported and mounted invisibly with the absolute HTTPS model URL so `activateAR()` runs inside the user's tap. `ar-status: failed` → help dialog. Otherwise the button opens a QR code to continue on a phone.
- **Code splitting**: home bundle ≈165 KB gzip (React, router, content, QR). Viewer chunk ≈284 KB gzip (Three/R3F) loads only on lesson pages; model-viewer ≈146 KB gzip only on AR-capable devices.

## Backend

- Global guards in order: **Throttler → JwtAuthGuard → RolesGuard**. Routes are private by default; `@Public()` opts out (lessons, subjects, health, auth).
- **Auth**: argon2id password hashes; HS256 access JWT (15 min, `typ: access`); opaque refresh tokens (48 random bytes) stored as SHA-256 hashes, **rotated on every use; reuse of a revoked token revokes all sessions** of that user. Self-registration always creates a `STUDENT`.
- **Validation**: Zod schemas from `@osonfan/shared` via `ZodValidationPipe` (same rules as the web forms); Swagger bodies are generated from the same schemas.
- **Ownership**: teachers reach class data only through `ClassTeacher` assignments (`ClassesService.assertCanManage`).
- **Quiz scoring** is authoritative on the server; public topic responses strip `correct` flags.
- **Hardening**: helmet headers, CORS allow-list, 256 KB JSON body limit, audit log for admin actions, env validated at boot (refuses weak JWT secret), Swagger disabled in production.

## Storage strategy
Binary assets never go into PostgreSQL. `ModelAsset.storageKey` + `publicUrl` point to object storage (or `/models/` for the bundled procedural set). Phase 4 adds an `ObjectStorage` interface (local disk in dev, S3-compatible in prod) with MIME sniffing (glTF magic `glTF`), size limits and checksum.

## Deployment
`docker compose up --build` → Postgres 16, API (runs `prisma migrate deploy` on start), nginx web on :8080. Production must set `VITE_PUBLIC_BASE_URL` to the real HTTPS domain **before printing QR codes**, and serve over HTTPS (required for camera/WebXR and Scene Viewer).
