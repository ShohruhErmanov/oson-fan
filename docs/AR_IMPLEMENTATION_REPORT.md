# AR implementation report

- **Audit.** The application already had WebXR desk placement, a shared 3D viewer, native handoff and 20 published lessons. The original Quick Look route generated a temporary USDZ in the browser. Prisma already models lessons and components.
- **Capabilities and assets.** Added Zod-validated per-variant configuration, native range probes, stable USDZ files for the 31 published variants and an exporter. Desktop opens the lesson QR. Native AR offers the lesson companion with an explanation of its interaction limits.
- **WebXR.** Preserved horizontal hit testing and explicit desk placement. Added scale limits, pinch, drag and button rotation, stable tagged-component selection, coherent separation and reset, projected labels and a contextual panel. The overlay provides Uzbek feedback and responsive controls. The service owns and releases its renderer, hit source, assets and network request.
- **Educational data.** Existing topic records and descriptions are reused. Geometry with absent tags or omitted explanations stays subject to the model metadata and the neutral fallback. The original legacy file and QR routing are preserved.

See [AR testing guide](AR_TESTING_GUIDE.md) for verification steps and [device compatibility](AR_DEVICE_COMPATIBILITY.md) for the native interaction limits. Real Android and iPhone camera verification is pending. Actual tracking quality, surface detection in classrooms, and memory headroom on older phones need the hardware checklist.

## Verification by phase

| Phase | Files and result |
| --- | --- |
| A. Audit | Inspected the lesson entry point, WebXR renderer, GLB tags, Quick Look and existing Prisma model structures. No schema migration was required. |
| B. Capability detection | `arSupport.ts` checks secure browser capabilities. Android, iOS, desktop and denied XR launch paths passed in tests. |
| C. Assets and metadata | `schemas.ts`, `arModel.ts`, `public/models/**/*.usdz`, `export-usdz.ts` and Nginx model MIME mappings. All 31 variants resolve and all 31 USDZ archives contain valid stored geometry entries. |
| D. WebXR placement | `deskPlacement.ts` tests reject walls, accept horizontal hits and preserve the placement coordinates between frames. |
| E. Native launch | `ArButton.tsx` checks file headers, handles a missing file, offers retry and hands a stable asset to the native viewer. Chromium intercepted both launch URLs under HTTPS. |
| F. Transforms | `deskModel.ts` and `DeskControls.tsx` tests cover clamp limits, full-cycle rotation, reset and a fixed anchor. Chromium drove the two-touch pinch control. |
| G. Tagged parts | `deskModel.ts` and `prepareModel.ts` verify component ray selection, grouped offsets, highlight restoration and omitted unsupported actions. |
| H. Labels and explanations | `DeskControls.tsx` tests exercise projection, selection, matching text, navigation and the missing-description fallback. |
| I. Overlay | `ArButton.tsx` and `DeskControls.tsx` provide the Uzbek toolbar, progress, focus and exit. Chromium exercised portrait and landscape. |
| J. Cleanup | `deskPlacement.ts` tests verify fetch cancellation and release. Chromium entered and exited twice and observed hit sources cancelled. Physical-device memory profiling is pending. |
| K. End-to-end verification | `test-ar-browser.mjs`, the 93 automated tests, the production frontend build and NestJS compilation using the installed client passed. The standard API build's Prisma engine checksum request returned HTTP 403 in this Cloud environment. No verification bypass was applied. |
| L. Documentation | Architecture, compatibility, metadata, testing guide and this report are under `docs/`. Physical-phone tests and deployment are pending. |
