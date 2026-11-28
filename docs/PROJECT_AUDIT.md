# OSON FAN — Project Audit (Phase 0)

Date: 2026-11-26 · Auditor: engineering team (AI-assisted) · Scope: the original single-page app.

## 1. What was found

- The `D:\Loyhalar\Oson-fan` folder was **empty** (no git repository). The original app was found at
  `Desktop\index.html` (2,237 lines, 106 KB). It is preserved **byte-for-byte** at
  [`legacy/index.html`](../legacy/index.html) (SHA-256 `92a767ef…ae87f`). Nothing was deleted.
- Credits in the original: *Sayxunobod tumani, 23-maktab* · *«Raqamli avlod qizlari» tanlovi* — kept in the new footer.

### Structure of the original file

| Part | Lines | Content |
|---|---|---|
| CDN scripts | 7–10 | `model-viewer@3.4.0`, `three@r128`, `GLTFExporter`, `OrbitControls` (legacy `examples/js`) |
| CSS | 11–417 | Inline styles, CSS variables (`--primary #1e3a8a`, `--secondary #2563eb`, `--accent #059669`) |
| Markup | 419–518 | Subject filter, topic tabs, viewer (model-viewer + net canvas), info box, quiz box |
| `generateScienceGLB()` | 532–999 | 20 procedural Three.js models → `GLTFExporter` → `blob:` URL |
| Net (unfold) system | 1001–1448 | Second Three.js renderer animating 6 solids into their nets |
| Topic database | 1450–2043 | 20 topic objects (Uzbek content) |
| App logic | 2045–2234 | Tabs, filter, `?mavzu=N`, quiz, speech-synthesis audio guide |

## 2. Features that work (and were preserved)

| Feature | Status in legacy | New implementation |
|---|---|---|
| 20 topics, 5 subjects (7/4/5/3/1) | Works | Migrated verbatim to `packages/shared/src/content/topics.json` by a repeatable script; a test asserts every text exists in the legacy file |
| Procedural 3D models (all 20) | Works | Ported to modern Three.js (`apps/web/src/features/viewer-3d/procedural/generators.ts`), same geometry/colours |
| 360° rotate/zoom (model-viewer) | Works | React Three Fiber viewer with OrbitControls (rotate, zoom, pan, damping) |
| Colour legend | Works (static) | Legend became **selectable components** (highlight, dim others, description panel, 3D labels) |
| Net animation for 6 solids | Works | Ported (`nets.ts`), same dimensions; slider + mode switch |
| `?mavzu=N` deep link | Works | Still works: redirects to stable `/t/<slug>` URLs (test-covered) |
| AR button (model-viewer) | Partially | See §3.1 — rebuilt as progressive enhancement |
| Quiz (1 question/topic) | Works with flaws | Reusable quiz runner; see §3.4 |
| Audio guide (speechSynthesis) | Works with flaws | Rewritten; see §3.5 |

## 3. Bugs and risks found

### 3.1 AR (high)
- Models were created at runtime as **`blob:` URLs**. Android **Scene Viewer** is launched as a separate app via an intent and must download the model from a public HTTPS URL — it cannot read a page's `blob:` URL, so Scene Viewer AR fails. (WebXR inside Chrome can work with blobs, which is why AR sometimes seemed to work.)
- **Scale**: models were ~2.5 m wide in AR (Three.js units = metres), far too big for a desk.
- **Fix**: GLB files are generated at build time (`npm run models:build`) into `apps/web/public/models/*.glb`, served over HTTPS with `model/gltf-binary`, exported at desk scale (~30 cm) and resting on the floor plane. model-viewer is only downloaded on devices that can start AR; elsewhere the AR button shows a QR code to open the lesson on a phone.
- iOS Quick Look relies on model-viewer's on-the-fly USDZ conversion. Line edges (`LineSegments`) do not appear in USDZ. **Not yet tested on real iPhone/Android hardware.**

### 3.2 WebGL context leak (high)
- `initNetViewer()` created a **new `WebGLRenderer` on every toggle and never disposed it**; browsers cap live contexts (~16), after which 3D silently stops. Animation frames were also left running in some paths.
- **Fix**: one shared canvas; net geometry/materials are disposed on unmount.

### 3.3 Performance (medium)
- Two copies of Three.js were loaded (model-viewer's bundled copy + r128 from CDN).
- Every segment/sphere had its own geometry. Exported GLB sizes: DNA 782 KB, NaCl 725 KB (3.5 MB total).
- **Fix**: one Three.js copy (0.183, shared by R3F and model-viewer); shared geometries/materials → **1.47 MB total, DNA 44 KB, NaCl 50 KB**. Three.js is code-split and only loads on lesson pages. Only the current topic's model is downloaded.

### 3.4 Quiz (medium, pedagogical)
- **The correct answer was always option "A"** in all 20 questions, so students could pass without reading.
- Only one question per topic; no review, no retry state, no progress.
- **Fix**: deterministic per-attempt shuffle; multi-question runner, scoring in `packages/shared/src/quiz.ts` (shared with the API), review of mistakes, retry, local XP. Original feedback strings are kept.

### 3.5 Audio guide (low)
- Word highlighting used a fixed 380 ms timer unrelated to the actual speech, highlighted only the description while reading title + description, and silently used a Turkish or Russian voice for Uzbek text.
- **Fix**: highlighting follows `onboundary` events; the student is told when no Uzbek voice is installed.

### 3.6 Security (low today, high once content becomes editable)
- `structureHtml` and legend labels were injected with `innerHTML`. Harmless with hard-coded content, but an XSS vector once teachers edit content.
- CDN scripts without Subresource Integrity (supply-chain risk); `three/examples/js` is removed upstream since r148.
- **Fix**: structure HTML parsed into plain data at migration; React renders text only (no `dangerouslySetInnerHTML` anywhere). All dependencies are bundled from npm with a lockfile.

### 3.7 Architecture / UX (medium)
- Single 2,237-line file mixing data, rendering and UI; global mutable state; index-based deep links (reordering topics would break printed QR codes); hard-coded filter counts; 20 wrapping tab buttons on mobile; emoji-only labels; no ARIA, no focus handling; no loading or error states; fixed viewer height.

## 4. Scientific accuracy review (documented — **no approved text was changed**)

| Topic | Observation | Severity | Suggested action (needs teacher approval) |
|---|---|---|---|
| 18. Atom | The **3D model** shows 3 protons, 3 neutrons and **6 electrons**. A neutral atom has as many electrons as protons (e.g. Li-6: 3p, 3n, 3e). The text itself is correct. | Medium | Change the model to 3 electrons (or 6p/6n/6e, carbon) |
| 5. Shar | Fact: raindrops take a sphere shape. Small droplets are near-spherical; larger falling drops flatten. | Low | Add "kichik tomchilar" |
| 6. Prizma | "7 xil kamalak ranglari": the spectrum is continuous; 7 colours is a convention. | Low | Add "an'anaviy ravishda" |
| 20. Yer | Mantle temperature "~2000°C" is a simplification (≈500–4000 °C with depth). | Low | Optional range |
| 17. Quyosh sistemasi | Model shows 3 planets; legend "Tashqi gigantlar" for the 3rd. Simplified visual; the second (red) planet had no legend entry — it is now grouped under "Ichki sayyoralar". | Low | Consider full 8-planet model |
| 11. Yurak | The model contains a vein (kovak vena) that had no legend entry; kept as a non-selectable part. | Info | Add a legend item + description |
| All geometry quizzes | Re-calculated: all 7 answers are correct (60, 64, 20π, 5, 36π, 60, 7). | — | — |

25 of 62 components have no description in the legacy text (e.g. cylinder radius, DNA bases). These entries now have supplemental explanations in `packages/shared/src/content/component-notes.ts`. The UI still has a fallback for future components without descriptions.

## 5. Reusable assets

- All Uzbek educational content (titles, descriptions, structure items, facts, formulas, quizzes, legends).
- All 20 procedural generators and 6 net builders (ported, not rewritten).
- The colour language of the legend (now component colours).

## 6. What is still not implemented (honest status)

Teacher & admin dashboards, quiz builder, uploads/object storage, assignments, achievements/badges, streaks, leaderboards, AI assistant, virtual labs, glTF animation playback, i18n (ru/en), web login UI, connecting the web app to the API. See [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).
