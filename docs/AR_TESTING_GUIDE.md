# AR testing guide

## Automated checks

Run `npm ci`, `npm test` and `npm run build` from the repository root. The suites cover capability selection, stable asset headers for every variant, metadata, controls, component pick and labels, transform reset, fallback, placement and cleanup. They also cover routing and guest quizzes.

Start `npm run dev:web`. With Node 22+ and Chromium installed, run:

```sh
node apps/web/scripts/test-ar-browser.mjs http://localhost:5173
```

The optional argument can be a test deployment with valid HTTPS. The browser test exercises the desktop QR flow and WebXR from explicitly simulated camera and hit-test data. HTTPS also exercises Quick Look and Scene Viewer launch links from a user gesture. Chromium's native mobile applications and a physical camera are outside this test. Set `AR_BROWSER_CHROMIUM` to select the Chromium binary. If running as root in an isolated test container, set `AR_BROWSER_NO_SANDBOX=1`.

## Manual release checklist

- [ ] Serve the new build over publicly reachable HTTPS. Open a lesson QR URL and verify mobile access to both model formats with the expected MIME types.
- [ ] Android Chrome on an ARCore device. Grant camera access, point first at a wall and then a flat, lit desk. Verify that only the desk enables placement. Confirm and move around the model.
- [ ] Pinch in and out, use scale buttons and reset, drag a full turn, and reset the angle. The same desk point should remain fixed.
- [ ] Use an explodable topic such as the solar system. Toggle labels, tap a marked part, read the matching explanation, navigate the parts, separate, restore and reposition.
- [ ] Switch portrait and landscape, background and foreground the browser, and repeat enter/exit. Confirm the camera closes and the original lesson, quiz and variant remain available.
- [ ] Android Scene Viewer. Verify a native AR-capable device opens the correct selected model and returns to the companion lesson.
- [ ] iPhone/iPad Safari. Verify Quick Look downloads the static USDZ, places it on a flat surface, and returns to the lesson. Try a schematic model and the larger realistic plant cell.
- [ ] Unsupported phone or desktop. Verify the QR is readable and the 3D lesson works. Also try a denied camera permission and an unavailable asset.
