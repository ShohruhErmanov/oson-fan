# AR architecture

Every published lesson renders an AR action beside the title. The action uses the same active variant as the 3D viewer. QR links, the original topic records, quizzes, and the guest progress store retain their existing interfaces.

## Runtime

- `arSupport.ts` detects secure WebXR, Android Scene Viewer, and Quick Look capability. `arModel.ts` resolves the selected variant against the shared Zod schema.
- `ArButton.tsx` starts WebXR from the user's tap with required hit testing and DOM overlay. Opening Android Scene Viewer or Quick Look uses a companion dialog with an asset check and a second tap for native browser activation.
- `deskPlacement.ts` owns the XR session renderer, surface hit source, model loading and cleanup. The hit pose supplies the reticle and the desk coordinates. Upward-facing surfaces qualify. The user confirms the point before the model becomes visible.
- `deskModel.ts` owns the transforms, highlights, ray picking, label projection and component offsets. `DeskControls.tsx` connects the overlay, pointer gestures, toolbar and educational panel to those operations.
- The lesson's 3D viewer is the companion for native AR. It keeps its component controls, descriptions and variant selection available when the user returns.

## Lifecycle and storage

The browser reuses stable asset URLs and normal HTTP caching. Three.js is shared with the existing web viewer. The immersive renderer is separate and loads only after the XR session starts. It uses original geometry and textures for the duration of the session, with cloned materials for highlighting. Leaving AR stops the XR render loop, cancels the hit source and pending fetch, restores the lesson and releases session-owned GPU resources and decoded images. A late decoder result is discarded and released.

AR metadata is derived at the web boundary from published lesson data and authored GLB tags. NestJS and Prisma already describe the lesson and its model components. The feature adds no database fields, mutations or admin endpoints.
