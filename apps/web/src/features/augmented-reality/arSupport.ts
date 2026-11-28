/** Model-viewer mode selection based on browser capabilities and asset availability. */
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

function supportsQuickLook(): boolean {
  try {
    return document.createElement('a').relList.supports('ar');
  } catch {
    return false;
  }
}

export async function detectArSupport(src: string | null, iosSrc?: string | null): Promise<ArSupport> {
  let webxr = false;
  const xr = navigator.xr;
  const session = (window as Window & { XRSession?: { prototype: XRSession } }).XRSession;
  if (src && window.isSecureContext && xr?.isSessionSupported && session?.prototype.requestHitTestSource) {
    try {
      webxr = await xr.isSessionSupported('immersive-ar');
    } catch {
      // A denied WebXR capability check can still leave the native viewer available.
    }
  }

  const ua = navigator.userAgent;
  const sceneViewer = Boolean(src?.startsWith('https://') && isAndroid(ua) && !/Firefox|OculusBrowser/i.test(ua));
  const quickLook = Boolean(iosSrc?.startsWith('https://') && isIOS() && !/GSA\//.test(ua) && supportsQuickLook());
  return { webxr, sceneViewer, quickLook, any: webxr || sceneViewer || quickLook };
}

/** External viewers cannot resolve browser-local blob/data URLs. */
export function absoluteModelUrl(path: string, origin = window.location.origin): string | null {
  try {
    const url = new URL(path, origin);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}
