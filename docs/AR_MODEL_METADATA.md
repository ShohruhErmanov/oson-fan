# AR model metadata

`arModelSchema` in the shared package validates the variant ID, public GLB path, optional public USDZ path, ordered positive scale limits, rotation and explode flags, and unique lesson component IDs. `resolveArModel` combines the topic and selected model variant. Default scale limits are 25–300%. The solar-system range ends at 200%. The resolver keeps the original topic content intact.

Components are drawn from the existing lesson's IDs, Uzbek display names, descriptions and colors. Mesh membership is read from actual GLB `extras.componentId` or the authored `cmp__<id>` name on the mesh or an ancestor. Only matching lesson IDs appear as WebXR components. Untagged geometry is rendered with the model and stays stationary during separation.

The XR renderer records each prepared mesh's original local position and material state. Rotation and scale of the mesh hierarchy remain as authored. For variants marked explodable, every mesh in a component receives the same separation vector in model space, converted to that mesh parent's coordinates. The vector is based on the authored component center and model center. The component color supplies the highlight. A model with fewer than two resolved parts omits the separation action. A missing description gets a neutral message. The runtime records the current selection, explosion and label visibility, and resets them on exit.

All 31 shipped GLB variants have adjacent USDZ files. The names match, including the `models/real` subdirectory. Nginx serves GLB as `model/gltf-binary` and USDZ as `model/vnd.usdz+zip`. Both are downloadable assets. Quick Look uses the stable USDZ URL. The development exporter is the only place that uses an intermediate object URL.

To refresh the USDZ assets after changing a GLB, start `npm run dev:web` on localhost, open `/scripts/export-usdz.html` in Chromium and select `apps/web/public/models` as the destination. Review the outputs and preserve attribution for third-party models. The exporter preserves the original GLB.
