/**
 * AR capability detection. AR is a progressive enhancement: when nothing is
 * supported the student keeps the full 3D lesson and is offered a QR code to
 * open the topic on a phone.
 *
 * - WebXR immersive-ar: Chrome on ARCore-capable Android devices.
 * - Scene Viewer: Android with Google Play Services for AR (needs a public HTTPS model URL).
 * - Quick Look: iOS/iPadOS Safari (model-viewer converts the GLB to USDZ on the fly).
 */
export interface ArSupport {
  webxr: boolean;
  sceneViewer: boolean;
  quickLook: boolean;
  any: boolean;
}

export function isIOS(ua = navigator.userAgent, maxTouchPoints = navigator.maxTouchPoints): boolean {
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);
}

export function isAndroid(ua = navigator.userAgent): boolean {
  return /Android/i.test(ua);
}

export function supportsQuickLook(): boolean {
  try {
    const a = document.createElement('a');
    return Boolean(a.relList?.supports?.('ar'));
  } catch {
    return false;
  }
}

export async function detectArSupport(): Promise<ArSupport> {
  let webxr = false;
  const xr = (navigator as Navigator & { xr?: { isSessionSupported: (m: string) => Promise<boolean> } }).xr;
  if (xr?.isSessionSupported) {
    try {
      webxr = await xr.isSessionSupported('immersive-ar');
    } catch {
      webxr = false;
    }
  }
  const sceneViewer = isAndroid();
  const quickLook = isIOS() && supportsQuickLook();
  return { webxr, sceneViewer, quickLook, any: webxr || sceneViewer || quickLook };
}

/** Absolute HTTPS model URL for external AR viewers. Returns null for blob:/data: URLs, which they cannot open. */
export function absoluteModelUrl(path: string, origin = window.location.origin): string | null {
  if (path.startsWith('blob:') || path.startsWith('data:')) return null;
  return new URL(path, origin).href;
}
