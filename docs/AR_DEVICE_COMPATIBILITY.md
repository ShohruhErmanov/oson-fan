# AR device compatibility

| Device | Runtime | Placement and gestures | Educational controls |
| --- | --- | --- | --- |
| Supported Android Chrome with ARCore | WebXR with hit testing and DOM overlay | Point at a horizontal surface, confirm the reticle, pinch to scale, drag to rotate and reposition | Select tagged parts by tapping or using the panel, display verified labels and descriptions, and separate approved variants |
| Android with a usable Scene Viewer | Google Scene Viewer | Native placement, rotation and scale depend on the installed viewer and AR services | Inspect labels, explanations and available separation controls in the lesson's 3D companion |
| Supported iPhone or iPad in Safari | Quick Look with a static USDZ | Native camera placement and manipulation | Inspect components in the lesson's 3D companion |
| Desktop or unsupported mobile browser | Lesson 3D viewer | Browser 3D controls | Component explanations and a QR code for opening the same lesson on a supported phone |

Serve the lesson and model files on public HTTPS for phone testing. WebXR can treat localhost as secure for local development. A phone's localhost refers to that phone. Android Scene Viewer and Quick Look need public HTTPS asset URLs. A URL that requires a browser cookie or private preview sign-in may fail in a native viewer.

The capability check is provisional. Camera permission, ARCore installation, browser policy, device support, and the ability to find a suitable surface are confirmed at runtime. A rejected WebXR session can offer Android Scene Viewer. Native viewers manage their own camera interface and interaction.
