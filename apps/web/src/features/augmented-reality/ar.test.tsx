import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { absoluteModelUrl, detectArSupport, isAndroid, isIOS } from './arSupport';
import { ArButton } from './ArButton';
import { startDeskPlacement, type DeskState } from './deskPlacement';
import type { ModelViewerElement } from './model-viewer.d';

vi.mock('./deskPlacement', () => ({ startDeskPlacement: vi.fn() }));

vi.mock('@google/model-viewer', () => {
  customElements.define('model-viewer', class extends HTMLElement {
    canActivateAR = true;
    loaded = false;
    iosSrc: string | null = null;
    activateAR = vi.fn(async () => {});
    prepareUSDZ = vi.fn(async () => 'blob:https://osonfan.uz/test-usdz');
  });
  return {};
});

const MODEL = 'https://osonfan.uz/models/heart.glb';

function setMobile(ua: string) {
  vi.stubGlobal('navigator', { userAgent: ua, maxTouchPoints: 5 });
  vi.stubGlobal('isSecureContext', true);
}

function renderButton(modelUrl = MODEL) {
  return render(<ArButton slug="odam-yuragi" title="Odam yuragi" modelUrl={modelUrl} />);
}

function arButton() {
  return screen.getByRole('button', { name: 'Kamera orqali partaga joylashtirish (AR)' });
}

async function getViewer(container: HTMLElement) {
  return waitFor(() => {
    const viewer = container.querySelector<ModelViewerElement>('model-viewer');
    expect(viewer).toBeInTheDocument();
    return viewer!;
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('AR capability detection', () => {
  it('reports no AR on a desktop browser without WebXR', async () => {
    expect(await detectArSupport(MODEL)).toMatchObject({ webxr: false, quickLook: false, any: false });
  });

  it('recognises iOS and Android user agents', () => {
    expect(isIOS('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5)).toBe(true);
    expect(isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isIOS('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
    expect(isAndroid('Mozilla/5.0 (Linux; Android 14; SM-A145F)')).toBe(true);
  });

  it('builds absolute model URLs and refuses browser-local URLs', () => {
    expect(absoluteModelUrl('/models/heart.glb', 'https://osonfan.uz')).toBe(MODEL);
    expect(absoluteModelUrl('blob:https://osonfan.uz/123')).toBeNull();
    expect(absoluteModelUrl('data:model/gltf-binary;base64,AA')).toBeNull();
  });

  it('requires HTTPS for Scene Viewer and excludes unsupported Android browsers', async () => {
    setMobile('Android Chrome/135');
    expect((await detectArSupport(MODEL)).sceneViewer).toBe(true);
    expect((await detectArSupport('http://192.168.0.5/models/heart.glb')).sceneViewer).toBe(false);
    expect((await detectArSupport(null)).sceneViewer).toBe(false);
    setMobile('Android Firefox/136');
    expect((await detectArSupport(MODEL)).sceneViewer).toBe(false);
  });
});

describe('ArButton', () => {
  it('explains how to continue on a phone when AR is unavailable', async () => {
    const user = userEvent.setup();
    renderButton();
    await waitFor(() => expect(arButton()).toBeEnabled());
    await user.click(arButton());
    expect(await screen.findByText(/Bu brauzerda AR mavjud emas/)).toBeInTheDocument();
  });

  it('opens Android Scene Viewer without waiting for a local GLB download', async () => {
    setMobile('Android Chrome/135');
    const user = userEvent.setup();
    const { container } = renderButton();
    const viewer = await getViewer(container);
    expect(viewer).toHaveAttribute('ar-modes', 'scene-viewer');
    expect(viewer).toHaveAttribute('reveal', 'manual');
    expect(viewer.loaded).toBe(false);
    await user.click(arButton());
    expect(viewer.activateAR).toHaveBeenCalledOnce();
  });

  it('prepares Quick Look before tapping and releases the old file when switching variants', async () => {
    setMobile('iPhone Safari/605');
    vi.spyOn(DOMTokenList.prototype, 'supports').mockImplementation((token) => token === 'ar');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', class extends URL { static revokeObjectURL = revokeObjectURL; });
    const user = userEvent.setup();
    const { container, rerender } = renderButton();
    const viewer = await getViewer(container);
    expect(viewer).toHaveAttribute('ar-modes', 'quick-look');
    expect(arButton()).toBeDisabled();
    await act(async () => viewer.dispatchEvent(new Event('load')));
    expect(viewer.iosSrc).toBe('blob:https://osonfan.uz/test-usdz');
    await user.click(arButton());
    expect(viewer.activateAR).toHaveBeenCalledOnce();
    rerender(<ArButton slug="odam-yuragi" title="Odam yuragi" modelUrl="/models/real/heart-anatomical.glb" />);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:https://osonfan.uz/test-usdz');
    expect(arButton()).toBeDisabled();
  });

  it('opens a camera session with hit testing and lets the student place and reposition the model', async () => {
    const session = new EventTarget() as XRSession;
    session.end = vi.fn(async () => { session.dispatchEvent(new Event('end')); });
    const requestSession = vi.fn(async () => session);
    setMobile('Android Chrome/135');
    vi.stubGlobal('navigator', { userAgent: 'Android Chrome/135', xr: {
      isSessionSupported: vi.fn(async () => true),
      requestSession,
    } });
    vi.stubGlobal('XRSession', class { requestHitTestSource() {} });
    let showState: (state: DeskState) => void = () => {};
    const place = vi.fn(() => showState('placed'));
    const reposition = vi.fn(() => showState('searching'));
    vi.mocked(startDeskPlacement).mockImplementation((_session, _src, onState) => {
      showState = onState;
      return { place, reposition };
    });

    const user = userEvent.setup();
    renderButton();
    await waitFor(() => expect(arButton()).toBeEnabled());
    await user.click(arButton());
    expect(requestSession).toHaveBeenCalledExactlyOnceWith('immersive-ar', expect.objectContaining({
      requiredFeatures: ['hit-test', 'dom-overlay'],
      domOverlay: { root: expect.any(HTMLDivElement) },
    }));
    expect(startDeskPlacement).toHaveBeenCalledWith(session, MODEL, expect.any(Function), expect.any(Function));

    const confirm = () => screen.getByRole('button', { name: 'Shu yerga qo‘yish' });
    expect(confirm()).toBeDisabled();
    act(() => showState('target'));
    await user.click(confirm());
    expect(place).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent('Model tanlangan joyga qo‘yildi');
    await user.click(screen.getByRole('button', { name: 'Qayta joylashtirish' }));
    expect(reposition).toHaveBeenCalledOnce();
    expect(confirm()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'AR’dan chiqish' }));
    expect(session.end).toHaveBeenCalledOnce();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(arButton()).toBeEnabled();
  });

  it('offers Android Scene Viewer if the browser cannot start hit testing', async () => {
    setMobile('Android Chrome/135');
    vi.stubGlobal('navigator', { userAgent: 'Android Chrome/135', xr: {
      isSessionSupported: vi.fn(async () => true),
      requestSession: vi.fn(async () => { throw new Error('Hit testing unavailable'); }),
    } });
    vi.stubGlobal('XRSession', class { requestHitTestSource() {} });
    const user = userEvent.setup();
    const { container } = renderButton();
    await waitFor(() => expect(arButton()).toBeEnabled());
    await user.click(arButton());
    expect(await screen.findByRole('dialog', { name: 'AR ishga tushmadi' })).toBeInTheDocument();
    const viewer = await getViewer(container);
    expect(viewer).toHaveAttribute('ar-modes', 'scene-viewer');
    await user.click(screen.getByRole('button', { name: 'Yopish' }));
    await user.click(arButton());
    expect(viewer.activateAR).toHaveBeenCalledOnce();
  });
});
