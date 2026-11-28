# OSON FAN — Product Requirements

## Vision
Students understand difficult school topics through interactive 3D models and browser-based AR — **no app install**. A QR code in a textbook or on a desk opens the exact lesson in the phone's browser.

Primary language: Uzbek (Latin). Russian and English later (content model is language-ready; UI strings are centralised per feature for future i18n).

## Users and core jobs

| Role | Core jobs | Account needed? |
|---|---|---|
| Student | Scan QR → learn topic in 3D/AR → answer quiz → see progress | **No** for lessons and quizzes (guest, progress on device). Yes to sync progress, badges |
| Teacher | Manage assigned classes, create lessons/quizzes, print QR sheets, assign topics, see results | Yes (created by admin) |
| Admin | Manage users, schools, classes, subjects, topics, models, QR codes; review content; analytics | Yes |

## Non-negotiable requirements
1. QR opens the exact topic directly via a **stable URL** (`/t/<slug>`); legacy `/?mavzu=N` codes keep working.
2. Lessons work **without login**.
3. 3D works on average school Android phones, iPhones, tablets, laptops.
4. AR is a **progressive enhancement**; AR failure never blocks the lesson.
5. Missing/broken models never break the lesson (text + quiz still work).
6. Authorization enforced on the server (RBAC + ownership checks).
7. Collect only necessary personal data; QR analytics are anonymous.
8. Educational content is not silently rewritten; corrections are documented and approved.

## Functional scope by module (status)

| # | Module | Milestone 1 status |
|---|---|---|
| 1 | Subjects | ✅ 5 subjects, browse & filter (static content); DB model ready |
| 2 | Topics | ✅ 20 topics migrated; DB model + public API; admin status change |
| 3 | 3D viewer | ✅ rotate/zoom/pan, reset, fullscreen, auto-rotate, labels, component select/highlight/info, transparency, exploded view, net animation, loading, error fallback |
| 4 | AR | ✅ capability detection, WebXR / Scene Viewer / Quick Look via model-viewer with hosted GLB, fallback dialog with QR. ⚠️ Not verified on real devices |
| 5 | Animations | ⏳ Net animation only. glTF clip playback (play/pause/timeline/speed/steps) — Phase 11 |
| 6 | Virtual lab | ⏳ Phase 11 |
| 7 | QR | ✅ per-topic QR, PNG/SVG download, printable sheet (browser "Save as PDF"). ✅ anonymous per-topic QR opening totals on `/qr`. ⏳ disable/replace |
| 8 | Quiz | ✅ runner with shuffle, feedback, score, retry, mistakes review, time tracking; server-side scoring endpoint. ⏳ other question types, builder |
| 9 | Gamification | ✅ local XP for correct answers. ⏳ badges, streaks, leaderboards |
| 10 | AI assistant | ⏳ Phase 12 (server-side, grounded in approved content, optional) |
| 11 | Teacher dashboard | ⏳ API boundary for classes exists (teacher sees only assigned classes) |
| 12 | Admin dashboard | ⏳ API: list users, change topic status (audited) |

## Quality requirements
- Mobile-first; touch targets ≥ 40 px; works at 360 px width.
- Home page must not download Three.js (verified: Three.js lives in the lazily loaded viewer chunk).
- Respect `prefers-reduced-motion` (auto-rotate off, transitions disabled).
- Accessible: semantic headings, labelled controls, `aria-pressed` toggles, native `<dialog>`, visible focus.

## Out of scope (for now)
Native apps; offline-first PWA (planned later); payments.
